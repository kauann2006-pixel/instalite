import SwiftUI
import UIKit
import WebKit

/// Uma rede (Instagram, Facebook ou X) num WKWebView, com os mesmos scripts de
/// bloqueio da extensão (shared/early.js no início do documento, shared/blocker.js
/// no fim) e o mesmo bloqueio de caminhos do lado nativo, para carregamentos de
/// página inteira. Arquitetura adaptada de Unreel (MIT) — veja THIRD_PARTY_NOTICES.md.
struct BrowserView: UIViewRepresentable {
    let siteID: String
    let site: SiteRules
    let rules: RulesCore
    /// {"platform":"ios","rules":{…},"settings":{…}} — o que o script da página lê.
    let configJSON: String
    let ruleSettings: RuleSettings
    let navigator: WebNavigator
    let isSiteEnabled: @MainActor (String) -> Bool
    let onBlocked: @MainActor (String, Bool) -> Void
    let onPrompt: @MainActor () -> Void
    /// Link para outra rede do Calmo: abre lá, dentro do app.
    let onOpenSite: @MainActor (String, URL) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(parent: self) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        // Sessão persistente, só neste aparelho (as redes compartilham o mesmo cofre).
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        // Nenhum vídeo começa sozinho.
        config.mediaTypesRequiringUserActionForPlayback = .all

        let content = WKUserContentController()
        content.add(WeakScriptHandler(context.coordinator), name: "instalite")
        config.userContentController = content

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.customUserAgent = Self.safariUserAgent
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.allowsLinkPreview = false
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear

        let refresh = UIRefreshControl()
        refresh.addTarget(context.coordinator, action: #selector(Coordinator.pullToRefresh(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refresh

        context.coordinator.webView = webView
        navigator.attach(webView)
        context.coordinator.installScripts(force: true)
        let first = navigator.initialURL ?? navigator.url(site.start)
        navigator.initialURL = nil
        webView.load(URLRequest(url: first))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.parent = self
        context.coordinator.installScripts(force: false)
    }

    /// Os sites entregam a versão móvel completa para o Safari; o user agent padrão
    /// do WKWebView recebe uma versão pior.
    static var safariUserAgent: String {
        let parts = UIDevice.current.systemVersion.split(separator: ".").map(String.init)
        let major = parts.first ?? "18"
        let minor = parts.count > 1 ? parts[1] : "0"
        let os = parts.joined(separator: "_")
        return "Mozilla/5.0 (iPhone; CPU iPhone OS \(os) like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/\(major).\(minor) Mobile/15E148 Safari/604.1"
    }

    @MainActor
    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        var parent: BrowserView
        weak var webView: WKWebView?
        private var installedConfig = ""

        /// Reel de amigo aberto por carregamento completo: (id, conversa de origem).
        private var reelSession: (id: String, origin: String)?
        private var redirectTimes: [Date] = []
        private var pausedUntil = Date.distantPast

        private static func bundled(_ name: String) -> String {
            guard let url = Bundle.main.url(forResource: name, withExtension: "js"),
                  let source = try? String(contentsOf: url, encoding: .utf8) else {
                fatalError("\(name).js não está no app (veja ios/project.yml)")
            }
            return source
        }
        private static let earlySource = bundled("early")
        private static let blockerSource = bundled("blocker")

        init(parent: BrowserView) { self.parent = parent }

        /// (Re)instala os scripts quando regras ou preferências mudam e aplica na página aberta.
        func installScripts(force: Bool) {
            guard let webView else { return }
            let json = parent.configJSON
            guard force || json != installedConfig else { return }
            installedConfig = json
            let content = webView.configuration.userContentController
            content.removeAllUserScripts()
            // CSS antes de qualquer coisa: Reels e pop-ups não piscam.
            content.addUserScript(WKUserScript(
                source: "window.__instaliteConfig = \(json);\n" + Self.earlySource,
                injectionTime: .atDocumentStart,
                forMainFrameOnly: true))
            // Comportamento (redirecionamentos, observer, history) no fim do documento.
            content.addUserScript(WKUserScript(
                source: Self.blockerSource,
                injectionTime: .atDocumentEnd,
                forMainFrameOnly: true))
            if !force {
                webView.evaluateJavaScript("window.__instalite && window.__instalite.configure(\(json));")
            }
        }

        @objc func pullToRefresh(_ control: UIRefreshControl) {
            webView?.reload()
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { control.endRefreshing() }
        }

        // MARK: Mensagens do script da página

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let body = message.body as? [String: Any] else { return }
            switch body["type"] as? String {
            case "blocked":
                parent.onBlocked(body["kind"] as? String ?? "reels", body["count"] as? Bool ?? true)
            case "prompt":
                parent.onPrompt()
            case "igBar":
                parent.navigator.igBarVisible = body["visible"] as? Bool ?? false
            case "loop":
                parent.navigator.loopDetected = true
            case "create":
                parent.navigator.createFinished(ok: body["ok"] as? Bool ?? false)
            default:
                break
            }
        }

        // MARK: Navegações de página inteira

        /// Esquemas dos apps oficiais (e da App Store): nunca abrem.
        private static let appSchemes: Set<String> = [
            "instagram", "instagram-stories", "fb", "fb-messenger", "fbapi", "twitter", "x",
            "barcelona", "itms", "itms-apps", "itms-appss", "itmss",
        ]

        /// Hosts de conta da Meta que o login pode usar.
        private static func isLoginHost(_ host: String) -> Bool {
            ["meta.com", "accountscenter.instagram.com"].contains { host == $0 || host.hasSuffix("." + $0) }
        }

        /// Login, verificação, "Entrar com o Facebook": fica no mesmo web view.
        private static func isAuthFlow(_ url: URL) -> Bool {
            let text = (url.path + "?" + (url.query ?? "")).lowercased()
            return ["login", "oauth", "dialog", "checkpoint", "two_step", "auth", "recover", "consent", "sso", "confirm"]
                .contains { text.contains($0) }
        }

        /// Link da App Store para um app oficial (Instagram, Facebook, Messenger, X, Threads)?
        private func isOfficialAppStoreLink(_ url: URL) -> Bool {
            let text = url.absoluteString.lowercased()
            if (parent.rules.common?.appStoreIds ?? []).contains(where: { text.contains("id" + $0) }) { return true }
            return ["instagram", "facebook", "messenger", "threads", "twitter", "x-corp"].contains { text.contains($0) }
        }

        /// l.instagram.com/?u=<destino> e l.facebook.com/l.php?u=<destino>: redirecionadores de links externos.
        private static func unwrapExternal(_ url: URL) -> URL? {
            guard let value = URLComponents(url: url, resolvingAgainstBaseURL: false)?
                .queryItems?.first(where: { $0.name == "u" })?.value,
                  let target = URL(string: value),
                  let scheme = target.scheme?.lowercased(), scheme == "http" || scheme == "https" else { return nil }
            return target
        }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url else { return decisionHandler(.allow) }
            // Só a página principal é policiada (iframes de anúncio/embeds ficam como estão).
            if let frame = action.targetFrame, !frame.isMainFrame { return decisionHandler(.allow) }

            let scheme = url.scheme?.lowercased() ?? ""
            if ["about", "blob", "data"].contains(scheme) { return decisionHandler(.allow) }
            guard scheme == "http" || scheme == "https" else {
                // instagram://, fb://, twitter://, App Store: nunca abrir o app oficial.
                if ["mailto", "tel", "sms"].contains(scheme) {
                    UIApplication.shared.open(url)
                } else if Self.appSchemes.contains(scheme) {
                    parent.onPrompt()
                }
                return decisionHandler(.cancel)
            }

            let host = url.host?.lowercased() ?? ""
            if host == "apps.apple.com" || host == "itunes.apple.com" {
                if isOfficialAppStoreLink(url) { parent.onPrompt() } else { openOutside(url) }
                return decisionHandler(.cancel)
            }
            if (parent.site.outLinkHosts ?? []).contains(host), let target = Self.unwrapExternal(url) {
                route(target)
                return decisionHandler(.cancel)
            }
            if parent.site.owns(host: host) {
                let path = url.path.isEmpty ? "/" : url.path
                if let target = redirectTarget(for: path, from: webView.url?.path) {
                    decisionHandler(.cancel)
                    webView.load(URLRequest(url: parent.navigator.url(target)))
                    return
                }
                return decisionHandler(.allow)
            }
            if let other = parent.rules.siteID(forHost: host) {
                // Login e redirecionamentos ficam aqui; um link tocado para outra rede
                // abre a outra rede, dentro do Calmo (nunca o app oficial).
                if action.navigationType != .linkActivated || Self.isAuthFlow(url) || !parent.isSiteEnabled(other) {
                    return decisionHandler(.allow)
                }
                parent.onOpenSite(other, url)
                return decisionHandler(.cancel)
            }
            if Self.isLoginHost(host) { return decisionHandler(.allow) }

            // Todo o resto (links da bio, artigos) abre no Safari.
            openOutside(url)
            decisionHandler(.cancel)
        }

        /// Destino de um link externo: outra rede do Calmo ou o Safari.
        private func route(_ target: URL) {
            let host = target.host?.lowercased() ?? ""
            if let other = parent.rules.siteID(forHost: host), parent.isSiteEnabled(other) {
                if other == parent.siteID { webView?.load(URLRequest(url: target)) } else { parent.onOpenSite(other, target) }
                return
            }
            openOutside(target)
        }

        /// Abre no Safari, nunca como link universal de um app de rede social.
        private func openOutside(_ url: URL) {
            if let host = url.host?.lowercased(), parent.rules.siteID(forHost: host) != nil { return }
            UIApplication.shared.open(url, options: [:], completionHandler: nil)
        }

        /// Para onde mandar um carregamento de `path`, ou nil para deixar passar.
        private func redirectTarget(for path: String, from: String?) -> String? {
            if Date() < pausedUntil || !parent.isSiteEnabled(parent.siteID) { return nil }
            let site = parent.site, settings = parent.ruleSettings
            let reelID = site.reelID(path)

            if let session = reelSession {
                if let reelID, reelID == session.id { return nil }
                reelSession = nil
                // Outro reel depois do reel do amigo: volta para a conversa.
                if reelID != nil, settings.blockReels {
                    return guarded(session.origin, kind: "reels", count: true)
                }
            }

            if let rule = site.match(path: path, from: from, settings: settings) {
                let options = [rule.redirect, site.fallbackPath, site.start].compactMap { $0 }
                guard let target = options.first(where: { $0 != path && site.match(path: $0, from: nil, settings: settings) == nil }) else {
                    return nil
                }
                return guarded(target, kind: rule.kind, count: rule.count ?? true)
            }

            if let reelID, let from, site.isExempt(path: path, from: from, settings: settings) {
                reelSession = (reelID, from)
            }
            return nil
        }

        /// Conta o redirecionamento e detecta loop: mais de 6 em 15 s pausa os
        /// bloqueios nativos por 1 minuto (o script da página faz o mesmo).
        private func guarded(_ target: String, kind: String, count: Bool) -> String? {
            let now = Date()
            redirectTimes = redirectTimes.filter { now.timeIntervalSince($0) < 15 } + [now]
            if redirectTimes.count > 6 {
                redirectTimes = []
                pausedUntil = now.addingTimeInterval(60)
                parent.navigator.loopDetected = true
                return nil
            }
            parent.onBlocked(kind, count)
            return target
        }

        /// Links com target="_blank" abrem na mesma tela (passando pelas mesmas regras).
        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if action.targetFrame == nil { webView.load(action.request) }
            return nil
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            parent.navigator.pageFinishedLoading()
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
        }
    }
}

/// Evita o ciclo de retenção que o WKUserContentController cria com o handler.
@MainActor
private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}
