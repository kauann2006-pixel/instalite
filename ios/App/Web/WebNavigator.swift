import SwiftUI
import WebKit

/// Deixa a interface nativa (barra inferior, topo) comandar o web view de UMA rede
/// e saber onde ele está. Cada rede (Instagram, Facebook, X) tem o seu.
@MainActor
final class WebNavigator: ObservableObject {
    let siteID: String
    private(set) var site: SiteRules

    @Published private(set) var currentPath = "/"
    @Published private(set) var isLoading = false
    @Published private(set) var progress: Double = 0
    /// A barra inferior do próprio Instagram está na tela? (informado pelo script)
    /// O app só mostra a barra dele quando a do Instagram não aparece (Direct, conversas).
    @Published var igBarVisible = false
    /// Última aba tocada, para páginas que nenhuma aba reconhece (ex.: o próprio perfil).
    @Published var lastTappedTab: String?
    /// Cor de fundo da página, para o topo e as bordas combinarem com ela.
    @Published private(set) var pageBackground = Color(uiColor: .pageFallback)
    /// O script detectou loop de redirecionamento e pausou por 1 minuto.
    @Published var loopDetected = false
    /// O "+" (postar) não encontrou o botão do Instagram.
    @Published var createFailed = false

    /// O que carregar quando o web view nascer (atalho ou link vindo de outra rede).
    var initialURL: URL?
    private weak var webView: WKWebView?
    private var queuedPath: String?
    private var queuedCreate = false
    private var observations: [NSKeyValueObservation] = []

    init(siteID: String, site: SiteRules) {
        self.siteID = siteID
        self.site = site
    }

    func update(site: SiteRules) {
        if site != self.site { self.site = site }
    }

    func url(_ path: String) -> URL {
        site.url(path) ?? URL(string: site.origin) ?? URL(string: "https://www.instagram.com/")!
    }

    func attach(_ webView: WKWebView) {
        self.webView = webView
        observations = [
            // WKWebView.url também muda em navegações internas (pushState).
            webView.observe(\.url, options: [.initial, .new]) { [weak self] webView, _ in
                let path = webView.url?.path ?? "/"
                Task { @MainActor in self?.currentPath = path.isEmpty ? "/" : path }
            },
            webView.observe(\.isLoading, options: [.initial, .new]) { [weak self] webView, _ in
                let loading = webView.isLoading
                Task { @MainActor in self?.isLoading = loading }
            },
            webView.observe(\.estimatedProgress, options: [.new]) { [weak self] webView, _ in
                let value = webView.estimatedProgress
                Task { @MainActor in self?.progress = value }
            },
            webView.observe(\.underPageBackgroundColor, options: [.new]) { [weak self] webView, _ in
                let host = webView.url?.host ?? ""
                guard let color = webView.underPageBackgroundColor else { return }
                Task { @MainActor in
                    guard let self, self.site.owns(host: host) else { return }
                    self.pageBackground = Color(uiColor: color)
                }
            },
        ]
    }

    /// Navega dentro da página quando dá (rápido); senão carrega a URL.
    func go(_ path: String) {
        guard let webView else {
            queuedPath = path
            return
        }
        let literal = (try? String(decoding: JSONEncoder().encode(path), as: UTF8.self)) ?? "\"/\""
        let target = url(path)
        webView.evaluateJavaScript("window.__instalite ? window.__instalite.navigate(\(literal)) : 'none'") { result, _ in
            let value = result as? String
            if value == nil || value == "none" {
                webView.load(URLRequest(url: target))
            }
        }
    }

    /// Abre um endereço completo (link vindo de outra rede).
    func open(_ url: URL) {
        guard let webView else {
            initialURL = url
            return
        }
        webView.load(URLRequest(url: url))
    }

    /// Atalho escolhido na pausa ("Mensagens", "Postar"...).
    func perform(_ shortcut: SiteShortcut) {
        if shortcut.action == "create" {
            openCreate()
        } else if let path = shortcut.path {
            go(path)
        }
    }

    func goProfile() {
        webView?.evaluateJavaScript("window.__instalite ? window.__instalite.goProfile() : 'none'") { [weak self] result, _ in
            if (result as? String) == nil || (result as? String) == "none" {
                Task { @MainActor in self?.go("/accounts/edit/") }
            }
        }
    }

    /// Abre o "+" do próprio Instagram (Post / Story). O Instagram cuida do resto:
    /// seletor de fotos do iPhone, editor e o botão Compartilhar.
    func openCreate() {
        guard let webView, !webView.isLoading else {
            queuedCreate = true
            return
        }
        webView.evaluateJavaScript("window.__instalite ? window.__instalite.openCreate() : 'none'") { [weak self] result, _ in
            if (result as? String) == nil || (result as? String) == "none" {
                Task { @MainActor in self?.createFailed = true }
            }
        }
    }

    func createFinished(ok: Bool) {
        if !ok { createFailed = true }
    }

    func reload() {
        webView?.reload()
    }

    /// Volta para a página inicial da rede (depois de sair da conta, por exemplo).
    func reloadStart() {
        webView?.load(URLRequest(url: url(site.start)))
    }

    func pauseMedia() {
        webView?.evaluateJavaScript("document.querySelectorAll('video,audio').forEach(function(m){try{m.pause()}catch(e){}});")
    }

    func pageFinishedLoading() {
        if let path = queuedPath {
            queuedPath = nil
            go(path)
        }
        if queuedCreate {
            queuedCreate = false
            // O Instagram termina de montar a página um pouco depois do "load".
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { [weak self] in self?.openCreate() }
        }
    }

    /// Sai das contas: apaga cookies e dados de todos os sites guardados neste iPhone.
    static func clearAllData(then done: @escaping @MainActor () -> Void) {
        let store = WKWebsiteDataStore.default()
        store.removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast) {
            Task { @MainActor in done() }
        }
    }
}

/// Um navegador por rede, criado na primeira vez que ela é aberta.
@MainActor
final class SiteSessions: ObservableObject {
    private var navigators: [String: WebNavigator] = [:]

    func navigator(for id: String, site: SiteRules) -> WebNavigator {
        if let existing = navigators[id] {
            existing.update(site: site)
            return existing
        }
        let created = WebNavigator(siteID: id, site: site)
        navigators[id] = created
        return created
    }

    func existing(_ id: String) -> WebNavigator? { navigators[id] }

    var all: [WebNavigator] { Array(navigators.values) }
}

extension UIColor {
    /// Fundo das redes, usado até a página informar o dela.
    static let pageFallback = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 12 / 255, green: 16 / 255, blue: 20 / 255, alpha: 1)
            : .white
    }

    static let pageSeparator = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(white: 54 / 255, alpha: 1)
            : UIColor(white: 219 / 255, alpha: 1)
    }
}
