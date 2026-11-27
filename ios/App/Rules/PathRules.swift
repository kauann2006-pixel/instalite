import Foundation

// Regras do rules.json, lado Swift. Só Foundation: este arquivo também é compilado
// sozinho no CI (tests/swift/main.swift) para provar que os mesmos padrões funcionam
// em Swift e em JavaScript (shared/early.js tem a mesma lógica de `match`).

struct PathRule: Codable, Equatable {
    var id: String?
    var pattern: String
    /// "reels", "explore", "feed", "suggested", "prompts" ou "always".
    var kind: String
    /// Para onde mandar em vez do redirectPath padrão.
    var redirect: String?
    /// Conta nas estatísticas? Padrão: sim.
    var count: Bool?
    /// Regex no caminho da página ANTERIOR: se casar (e o usuário permitir), esta página
    /// não é bloqueada. Usado para deixar tocar o reel que um amigo mandou na conversa.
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

/// Atalho de "para que você vai abrir?" (Mensagens, Postar...).
struct SiteShortcut: Codable, Equatable, Identifiable {
    var id: String
    var title: String
    var icon: String?
    var path: String?
    /// "create" = o "+" do Instagram.
    var action: String?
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

/// Um site (Instagram, Facebook, X): o que o lado nativo precisa. O resto
/// (seletores, textos) vai intacto para o script da página.
struct SiteRules: Codable, Equatable {
    var name: String
    var hosts: [String]
    var origin: String
    var startPath: String?
    var redirectPath: String?
    var searchPath: String?
    var activityPath: String?
    var activityIcon: String?
    var outLinkHosts: [String]?
    var reelIdPattern: String?
    var blockedPaths: [PathRule]
    var hideSelectors: [HideSelector]
    var feedSelectors: [String]
    var shortcuts: [SiteShortcut]?

    var fallbackPath: String { redirectPath ?? "/" }
    var start: String { startPath ?? "/" }

    func owns(host: String) -> Bool {
        let h = host.lowercased()
        return hosts.contains { h == $0 || h.hasSuffix("." + $0) }
    }

    func url(_ path: String) -> URL? {
        URL(string: origin + (path.hasPrefix("/") ? path : "/" + path))
    }

    var isValid: Bool {
        guard !hosts.isEmpty, URL(string: origin) != nil else { return false }
        if let reelIdPattern, RulesCore.regex(reelIdPattern) == nil { return false }
        return blockedPaths.allSatisfy { rule in
            RulesCore.knownKinds.contains(rule.kind)
                && RulesCore.regex(rule.pattern) != nil
                && (rule.allowFrom.map { RulesCore.regex($0) != nil } ?? true)
        }
    }

    /// A primeira regra que bloqueia `path` (igual a match() em shared/early.js).
    func match(path: String, from: String?, settings: RuleSettings) -> PathRule? {
        for rule in blockedPaths {
            guard settings.enabled(kind: rule.kind), RulesCore.test(rule.pattern, path) else { continue }
            if let allowFrom = rule.allowFrom, settings.allowDmReels, let from, RulesCore.test(allowFrom, from) {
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
            return settings.enabled(kind: rule.kind) && RulesCore.test(rule.pattern, path) && RulesCore.test(allowFrom, from)
        }
    }

    /// ID do reel avulso no caminho (cada site diz como achar).
    func reelID(_ path: String) -> String? {
        guard let reelIdPattern, let re = RulesCore.regex(reelIdPattern),
              let m = re.firstMatch(in: path, range: NSRange(path.startIndex..., in: path)),
              m.numberOfRanges > 1,
              let r = Range(m.range(at: 1), in: path) else { return nil }
        return String(path[r])
    }
}

struct CommonRules: Codable, Equatable {
    /// IDs da App Store dos apps oficiais: links para eles nunca abrem.
    var appStoreIds: [String]?
}

struct RulesCore: Codable, Equatable {
    var version: Int
    var minutesPerBlockedVisit: Double?
    var siteOrder: [String]?
    var common: CommonRules?
    var sites: [String: SiteRules]

    static let knownKinds: Set<String> = ["reels", "explore", "feed", "suggested", "prompts", "always"]

    /// Mesma checagem de scripts/validate-rules.mjs (o essencial).
    var isValid: Bool {
        version >= 1 && !sites.isEmpty && sites.values.allSatisfy(\.isValid)
    }

    /// Os sites na ordem de "siteOrder" (os que faltarem vêm depois, em ordem alfabética).
    var orderedSiteIDs: [String] {
        let order = (siteOrder ?? []).filter { sites[$0] != nil }
        return order + sites.keys.sorted().filter { !order.contains($0) }
    }

    func siteID(forHost host: String) -> String? {
        orderedSiteIDs.first { sites[$0]?.owns(host: host) == true }
    }

    static func regex(_ pattern: String) -> NSRegularExpression? {
        try? NSRegularExpression(pattern: pattern)
    }

    static func test(_ pattern: String, _ string: String) -> Bool {
        guard let re = regex(pattern) else { return false }
        return re.firstMatch(in: string, range: NSRange(string.startIndex..., in: string)) != nil
    }
}
