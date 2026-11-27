import Foundation

/// Valores para preencher uma vez.
enum Config {
    /// Onde o app busca a versão nova de rules.json (GitHub Pages do seu repositório).
    /// Troque SEU-USUARIO pelo seu usuário do GitHub. O mesmo endereço fica em
    /// chrome-extension/src/config.js.
    static let rulesURL = URL(string: "https://kauann2006-pixel.github.io/instalite/rules.json")!

    /// No máximo uma busca por hora.
    static let rulesRefreshInterval: TimeInterval = 60 * 60

    static let appName = "Calmo"
}
