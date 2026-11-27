import SwiftUI
import WebKit

/// Deixa a interface nativa (barra inferior, topo) comandar o web view e saber onde ele está.
@MainActor
final class WebNavigator: ObservableObject {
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

    private weak var webView: WKWebView?
    private var queuedPath: String?
    private var observations: [NSKeyValueObservation] = []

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
                guard webView.url?.host?.hasSuffix("instagram.com") == true,
                      let color = webView.underPageBackgroundColor else { return }
                Task { @MainActor in self?.pageBackground = Color(uiColor: color) }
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
        webView.evaluateJavaScript("window.__instalite ? window.__instalite.navigate(\(literal)) : 'none'") { result, _ in
            let value = result as? String
            if value == nil || value == "none" {
                webView.load(URLRequest(url: BrowserView.url(path)))
            }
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
        webView?.evaluateJavaScript("window.__instalite ? window.__instalite.openCreate() : 'none'") { [weak self] result, _ in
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

    func pauseMedia() {
        webView?.evaluateJavaScript("document.querySelectorAll('video,audio').forEach(function(m){try{m.pause()}catch(e){}});")
    }

    func pageFinishedLoading() {
        if let path = queuedPath {
            queuedPath = nil
            go(path)
        }
    }

    /// Sai da conta: apaga cookies e dados do site guardados neste iPhone.
    func signOutAndClear() {
        let store = WKWebsiteDataStore.default()
        store.removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast) { [weak self] in
            Task { @MainActor in
                self?.webView?.load(URLRequest(url: BrowserView.url("/accounts/login/")))
            }
        }
    }
}

extension UIColor {
    /// Fundo do Instagram, usado até a página informar o dela.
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
