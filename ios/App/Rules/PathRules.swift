import Foundation

// Regras de caminho do rules.json, lado Swift. Só Foundation: este arquivo também é
// compilado sozinho no CI (tests/swift/main.swift) para provar que os mesmos padrões
// funcionam em Swift e em JavaScript (shared/early.js tem a mesma lógica de `match`).

struct PathRule: Codable, Equatable {
    var id: String?
    var pattern: String
    /// "reels", "explore", "feed" ou "always".
    var kind: String
    /// Para onde mandar em vez do redirectPath padrão.
    var redirect: String?
    /// Conta nas estatísticas? Padrão: sim.
    var count: Bool?
    /// Regex no caminho da página ANTERIOR: se casar (e o usuário permitir), esta página
    /// não é bloqueada. Usado para deixar tocar o reel que um amigo mandou no Direct.
    var allowFrom: String?
}

/// Item de hideSelectors: texto simples ou { "kind": ..., "selector": ... }.
struct HideSelector: Codable, Equatable {
    var kind: String
    var selector: String

    private enum CodingKeys: String, CodingKey { case kind, selector }

    init(kind: String, selector: String) {
        self.kind = kind
        self.selector = selector
    }

    init(from decoder: Decoder) throws {
        if let text = try? decoder.singleValueContainer().decode(String.self) {
            self.init(kind: "always", selector: text)
            return
        }
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.init(kind: try c.decodeIfPresent(String.self, forKey: .kind) ?? "always",
                  selector: try c.decode(String.self, forKey: .selector))
    }
}

/// Preferências que mudam o casamento de caminhos.
struct RuleSettings: Equatable {
    var blockReels = true
    var blockExplore = true
    var blockFeed = false
    var allowDmReels = true

    func enabled(kind: String) -> Bool {
        switch kind {
        case "reels": return blockReels
        case "explore": return blockExplore
        case "feed": return blockFeed
        default: return true
        }
    }
}

/// O que o lado nativo precisa do rules.json. O resto (seletores, textos) vai
/// intacto para o script da página.
struct RulesCore: Codable, Equatable {
    var version: Int
    var redirectPath: String?
    var searchPath: String?
    var minutesPerBlockedVisit: Double?
    var blockedPaths: [PathRule]
    var hideSelectors: [HideSelector]
    var feedSelectors: [String]

    static let knownKinds: Set<String> = ["reels", "explore", "feed", "always"]

    var fallbackPath: String { redirectPath ?? "/direct/inbox/" }

    /// Mesma checagem de scripts/validate-rules.mjs (o essencial).
    var isValid: Bool {
        guard version >= 1, !blockedPaths.isEmpty else { return false }
        return blockedPaths.allSatisfy { rule in
            Self.knownKinds.contains(rule.kind)
                && Self.regex(rule.pattern) != nil
                && (rule.allowFrom.map { Self.regex($0) != nil } ?? true)
        }
    }

    /// A primeira regra que bloqueia `path` (igual a match() em shared/early.js).
    func match(path: String, from: String?, settings: RuleSettings) -> PathRule? {
        for rule in blockedPaths {
            guard settings.enabled(kind: rule.kind), Self.test(rule.pattern, path) else { continue }
            if let allowFrom = rule.allowFrom, settings.allowDmReels, let from, Self.test(allowFrom, from) {
                continue
            }
            return rule
        }
        return nil
    }

    /// Verdadeiro se `path` só passou porque veio de uma conversa (reel de amigo).
    func isExempt(path: String, from: String?, settings: RuleSettings) -> Bool {
        guard settings.allowDmReels, let from, match(path: path, from: from, settings: settings) == nil else { return false }
        return blockedPaths.contains { rule in
            guard let allowFrom = rule.allowFrom else { return false }
            return settings.enabled(kind: rule.kind) && Self.test(rule.pattern, path) && Self.test(allowFrom, from)
        }
    }

    /// ID de /reel/ID/ ou /usuario/reel/ID/.
    static func reelID(_ path: String) -> String? {
        guard let re = regex("^/(?:[^/]+/)?reel/([^/?#]+)"),
              let m = re.firstMatch(in: path, range: NSRange(path.startIndex..., in: path)),
              let r = Range(m.range(at: 1), in: path) else { return nil }
        return String(path[r])
    }

    static func regex(_ pattern: String) -> NSRegularExpression? {
        try? NSRegularExpression(pattern: pattern)
    }

    static func test(_ pattern: String, _ string: String) -> Bool {
        guard let re = regex(pattern) else { return false }
        return re.firstMatch(in: string, range: NSRange(string.startIndex..., in: string)) != nil
    }
}
