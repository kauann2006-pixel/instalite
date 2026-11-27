import SwiftUI
import UIKit
import WebKit

/// instagram.com num WKWebView, com os mesmos scripts de bloqueio da extensão
/// (shared/early.js no início do documento, shared/blocker.js no fim) e o mesmo
/// bloqueio de caminhos do lado nativo, para carregamentos de página inteira.
/// Arquitetura adaptada de Unreel (MIT) — veja THIRD_PARTY_NOTICES.md.
struct BrowserView: UIViewRepresentable {
    /// {"platform":"ios","rules":{…},"settings":{…}} — o que o script da página lê.
    let configJSON: String
    let rules: RulesCore
    let ruleSettings: RuleSettings
    let navigator: WebNavigator
    let onBlocked: @MainActor (String, Bool) -> Void

    static let origin = "https://www.instagram.com"

    static func url(_ path: String) -> URL {
        URL(string: origin + (path.hasPrefix("/") ? path : "/" + path)) ?? URL(string: origin + "/")!
    }

    func makeCoordinator() -> Coordinator { Coordinator(parent: self) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        // Sessão persistente, só neste aparelho.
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
        webView.load(URLRequest(url: Self.url(rules.fallbackPath)))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        context.coordinator.parent = self
        context.coordinator.installScripts(force: false)
    }

    /// O Instagram entrega o site móvel completo para o Safari; o user agent padrão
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
            // CSS antes de qualquer coisa: Reels não piscam.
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

        private static func isInstagram(_ host: String) -> Bool {
            host == "instagram.com" || host.hasSuffix(".instagram.com")
        }

        /// Hosts que o login pode usar ("Entrar com o Facebook", Central de Contas).
        private static func isLoginHost(_ host: String) -> Bool {
            ["facebook.com", "fb.com", "meta.com"].contains { host == $0 || host.hasSuffix("." + $0) }
        }

        /// l.instagram.com/?u=<destino>: o redirecionador de links externos do Instagram.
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
                // instagram:// e afins: nunca abrir o app oficial. E-mail/telefone, sim.
                if ["mailto", "tel", "sms"].contains(scheme) { UIApplication.shared.open(url) }
                return decisionHandler(.cancel)
            }

            let host = url.host?.lowercased() ?? ""
            if host == "l.instagram.com", let target = Self.unwrapExternal(url) {
                openOutside(target)
                return decisionHandler(.cancel)
            }
            if Self.isInstagram(host) {
                let path = url.path.isEmpty ? "/" : url.path
                if let target = redirectTarget(for: path, from: webView.url?.path) {
                    decisionHandler(.cancel)
                    webView.load(URLRequest(url: BrowserView.url(target)))
                    return
                }
                return decisionHandler(.allow)
            }
            if Self.isLoginHost(host) { return decisionHandler(.allow) }

            // Todo o resto (links da bio, artigos) abre no Safari.
            openOutside(url)
            decisionHandler(.cancel)
        }

        /// Abre no Safari, nunca como link universal de outro app do Instagram.
        private func openOutside(_ url: URL) {
            if let host = url.host?.lowercased(), Self.isInstagram(host) { return }
            UIApplication.shared.open(url, options: [:], completionHandler: nil)
        }

        /// Para onde mandar um carregamento de `path`, ou nil para deixar passar.
        private func redirectTarget(for path: String, from: String?) -> String? {
            if Date() < pausedUntil { return nil }
            let rules = parent.rules, settings = parent.ruleSettings
            let reelID = RulesCore.reelID(path)

            if let session = reelSession {
                if let reelID, reelID == session.id { return nil }
                reelSession = nil
                // Outro reel depois do reel do amigo: volta para a conversa.
                if reelID != nil, settings.blockReels {
                    return guarded(session.origin, kind: "reels", count: true)
                }
            }

            if let rule = rules.match(path: path, from: from, settings: settings) {
                var target = rule.redirect ?? rules.fallbackPath
                if target == path || rules.match(path: target, from: nil, settings: settings) != nil {
                    target = "/direct/inbox/"
                }
                if target == path { return nil }
                return guarded(target, kind: rule.kind, count: rule.count ?? true)
            }

            if let reelID, let from, rules.isExempt(path: path, from: from, settings: settings) {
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

        /// Links com target="_blank" abrem na mesma tela.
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
