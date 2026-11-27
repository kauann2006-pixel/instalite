import Foundation

/// Preferências do usuário (só no aparelho). Os padrões são os mesmos de
/// DEFAULT_SETTINGS em shared/early.js.
@MainActor
final class AppSettings: ObservableObject {
    private let defaults = UserDefaults.standard

    @Published var blockReels: Bool { didSet { defaults.set(blockReels, forKey: Keys.blockReels) } }
    @Published var blockExplore: Bool { didSet { defaults.set(blockExplore, forKey: Keys.blockExplore) } }
    @Published var searchDirect: Bool { didSet { defaults.set(searchDirect, forKey: Keys.searchDirect) } }
    @Published var allowDmReels: Bool { didSet { defaults.set(allowDmReels, forKey: Keys.allowDmReels) } }
    @Published var hideSuggested: Bool { didSet { defaults.set(hideSuggested, forKey: Keys.hideSuggested) } }
    @Published var hideFeedReels: Bool { didSet { defaults.set(hideFeedReels, forKey: Keys.hideFeedReels) } }
    @Published var blockFeed: Bool { didSet { defaults.set(blockFeed, forKey: Keys.blockFeed) } }
    /// Minutos por dia antes da tela "chega por hoje". 0 = sem limite.
    @Published var dailyLimitMinutes: Int { didSet { defaults.set(dailyLimitMinutes, forKey: Keys.dailyLimit) } }

    init() {
        func bool(_ key: String, _ fallback: Bool) -> Bool { UserDefaults.standard.object(forKey: key) as? Bool ?? fallback }
        blockReels = bool(Keys.blockReels, true)
        blockExplore = bool(Keys.blockExplore, true)
        searchDirect = bool(Keys.searchDirect, true)
        allowDmReels = bool(Keys.allowDmReels, true)
        hideSuggested = bool(Keys.hideSuggested, true)
        hideFeedReels = bool(Keys.hideFeedReels, true)
        blockFeed = bool(Keys.blockFeed, false)
        dailyLimitMinutes = UserDefaults.standard.object(forKey: Keys.dailyLimit) as? Int ?? 0
    }

    /// O que vai para o script da página (mesmas chaves do popup da extensão).
    var pageSettings: [String: Bool] {
        [
            "blockReels": blockReels,
            "blockExplore": blockExplore,
            "searchDirect": searchDirect,
            "allowDmReels": allowDmReels,
            "hideSuggested": hideSuggested,
            "hideFeedReels": hideFeedReels,
            "blockFeed": blockFeed,
        ]
    }

    var ruleSettings: RuleSettings {
        RuleSettings(blockReels: blockReels, blockExplore: blockExplore, blockFeed: blockFeed, allowDmReels: allowDmReels)
    }

    enum Keys {
        static let blockReels = "blockReels"
        static let blockExplore = "blockExplore"
        static let searchDirect = "searchDirect"
        static let allowDmReels = "allowDmReels"
        static let hideSuggested = "hideSuggested"
        static let hideFeedReels = "hideFeedReels"
        static let blockFeed = "blockFeed"
        static let dailyLimit = "dailyLimitMinutes"
    }
}
