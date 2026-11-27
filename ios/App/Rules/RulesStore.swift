import Foundation

/// Carrega as regras: a cópia embutida no app (fallback) ou uma versão mais nova
/// baixada do GitHub Pages. Busca no máximo uma vez por hora e só troca se a
/// `version` for maior e o arquivo for válido.
@MainActor
final class RulesStore: ObservableObject {
    @Published private(set) var core: RulesCore
    /// O JSON das regras, como o script da página recebe.
    @Published private(set) var json: String
    @Published private(set) var lastCheck: Date?
    @Published private(set) var lastError: String?

    private static let lastCheckKey = "rules.lastCheck"

    init() {
        let best = Self.loadBest()
        core = best.core
        json = best.json
        let t = UserDefaults.standard.double(forKey: Self.lastCheckKey)
        lastCheck = t > 0 ? Date(timeIntervalSince1970: t) : nil
    }

    private static var cacheURL: URL {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir.appendingPathComponent("rules.json")
    }

    /// Decodifica, valida e normaliza (o JSON vira objeto e volta a texto, para
    /// garantir que é só dado antes de ir para o JavaScript).
    private static func parse(_ data: Data) -> (core: RulesCore, json: String)? {
        guard let core = try? JSONDecoder().decode(RulesCore.self, from: data), core.isValid,
              let object = try? JSONSerialization.jsonObject(with: data),
              object is [String: Any],
              let normalized = try? JSONSerialization.data(withJSONObject: object, options: [.sortedKeys])
        else { return nil }
        return (core, String(decoding: normalized, as: UTF8.self))
    }

    private static func loadBest() -> (core: RulesCore, json: String) {
        guard let url = Bundle.main.url(forResource: "rules", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let bundled = parse(data) else {
            fatalError("rules.json embutido está faltando ou é inválido")
        }
        if let data = try? Data(contentsOf: cacheURL), let cached = parse(data),
           cached.core.version > bundled.core.version {
            return cached
        }
        return bundled
    }

    var hasRemoteURL: Bool { !Config.rulesURL.absoluteString.contains("SEU-USUARIO") }

    func refreshIfNeeded(force: Bool = false) async {
        if !force, let lastCheck, Date().timeIntervalSince(lastCheck) < Config.rulesRefreshInterval { return }
        guard hasRemoteURL else {
            lastError = "Endereço das regras não configurado (Config.swift)."
            return
        }
        let now = Date()
        lastCheck = now
        UserDefaults.standard.set(now.timeIntervalSince1970, forKey: Self.lastCheckKey)

        var request = URLRequest(url: Config.rulesURL)
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.timeoutInterval = 15
        guard let (data, response) = try? await URLSession.shared.data(for: request) else {
            lastError = "Sem conexão para verificar as regras."
            return
        }
        guard (response as? HTTPURLResponse)?.statusCode == 200 else {
            lastError = "Servidor de regras respondeu \((response as? HTTPURLResponse)?.statusCode ?? 0)."
            return
        }
        guard let remote = Self.parse(data) else {
            lastError = "O rules.json publicado é inválido; mantendo v\(core.version)."
            return
        }
        lastError = nil
        guard remote.core.version > core.version else { return }
        try? data.write(to: Self.cacheURL, options: .atomic)
        core = remote.core
        json = remote.json
    }
}
