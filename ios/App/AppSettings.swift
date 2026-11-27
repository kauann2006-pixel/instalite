import Foundation

/// Preferências do usuário (só no aparelho). Os padrões das chaves que vão para a
/// página são os mesmos de DEFAULT_SETTINGS em shared/early.js (o teste confere).
@MainActor
final class AppSettings: ObservableObject {
    private let defaults = UserDefaults.standard

    // Redes que aparecem no Calmo.
    @Published var siteInstagram: Bool { didSet { defaults.set(siteInstagram, forKey: Keys.siteInstagram) } }
    @Published var siteFacebook: Bool { didSet { defaults.set(siteFacebook, forKey: Keys.siteFacebook) } }
    @Published var siteX: Bool { didSet { defaults.set(siteX, forKey: Keys.siteX) } }

    // Bloqueios (valem nas três redes, cada uma do seu jeito).
    @Published var blockReels: Bool { didSet { defaults.set(blockReels, forKey: Keys.blockReels) } }
    @Published var blockExplore: Bool { didSet { defaults.set(blockExplore, forKey: Keys.blockExplore) } }
    @Published var searchDirect: Bool { didSet { defaults.set(searchDirect, forKey: Keys.searchDirect) } }
    @Published var allowDmReels: Bool { didSet { defaults.set(allowDmReels, forKey: Keys.allowDmReels) } }
    @Published var hideSuggested: Bool { didSet { defaults.set(hideSuggested, forKey: Keys.hideSuggested) } }
    @Published var hideFeedReels: Bool { didSet { defaults.set(hideFeedReels, forKey: Keys.hideFeedReels) } }
    @Published var blockFeed: Bool { didSet { defaults.set(blockFeed, forKey: Keys.blockFeed) } }
    @Published var xFollowing: Bool { didSet { defaults.set(xFollowing, forKey: Keys.xFollowing) } }
    @Published var blockAppPrompts: Bool { didSet { defaults.set(blockAppPrompts, forKey: Keys.blockAppPrompts) } }
    @Published var grayscale: Bool { didSet { defaults.set(grayscale, forKey: Keys.grayscale) } }
    @Published var pauseAutoplay: Bool { didSet { defaults.set(pauseAutoplay, forKey: Keys.pauseAutoplay) } }

    // Hábitos (só no app).
    /// Minutos por dia antes da tela "chega por hoje". 0 = sem limite.
    @Published var dailyLimitMinutes: Int { didSet { defaults.set(dailyLimitMinutes, forKey: Keys.dailyLimit) } }
    /// "ask" = escolher a rede toda vez que abre; ou o id da rede para abrir direto.
    @Published var startSite: String { didSet { defaults.set(startSite, forKey: Keys.startSite) } }
    /// Segundos de "respira" antes de abrir uma rede. 0 = desligado.
    @Published var pauseSeconds: Int { didSet { defaults.set(pauseSeconds, forKey: Keys.pauseSeconds) } }
    /// Aviso a cada N minutos seguidos numa rede. 0 = desligado.
    @Published var reminderMinutes: Int { didSet { defaults.set(reminderMinutes, forKey: Keys.reminderMinutes) } }
    /// Horário de descanso: as redes ficam fechadas entre quietStart e quietEnd (horas).
    @Published var quietEnabled: Bool { didSet { defaults.set(quietEnabled, forKey: Keys.quietEnabled) } }
    @Published var quietStart: Int { didSet { defaults.set(quietStart, forKey: Keys.quietStart) } }
    @Published var quietEnd: Int { didSet { defaults.set(quietEnd, forKey: Keys.quietEnd) } }

    init() {
        func bool(_ key: String, _ fallback: Bool) -> Bool { UserDefaults.standard.object(forKey: key) as? Bool ?? fallback }
        func int(_ key: String, _ fallback: Int) -> Int { UserDefaults.standard.object(forKey: key) as? Int ?? fallback }
        siteInstagram = bool(Keys.siteInstagram, true)
        siteFacebook = bool(Keys.siteFacebook, true)
        siteX = bool(Keys.siteX, true)
        blockReels = bool(Keys.blockReels, true)
        blockExplore = bool(Keys.blockExplore, true)
        searchDirect = bool(Keys.searchDirect, true)
        allowDmReels = bool(Keys.allowDmReels, true)
        hideSuggested = bool(Keys.hideSuggested, true)
        hideFeedReels = bool(Keys.hideFeedReels, true)
        blockFeed = bool(Keys.blockFeed, false)
        xFollowing = bool(Keys.xFollowing, true)
        blockAppPrompts = bool(Keys.blockAppPrompts, true)
        grayscale = bool(Keys.grayscale, false)
        pauseAutoplay = bool(Keys.pauseAutoplay, false)
        dailyLimitMinutes = int(Keys.dailyLimit, 0)
        startSite = UserDefaults.standard.string(forKey: Keys.startSite) ?? "ask"
        pauseSeconds = int(Keys.pauseSeconds, 0)
        reminderMinutes = int(Keys.reminderMinutes, 0)
        quietEnabled = bool(Keys.quietEnabled, false)
        quietStart = int(Keys.quietStart, 23)
        quietEnd = int(Keys.quietEnd, 7)
    }

    /// O que vai para o script da página (mesmas chaves do popup da extensão).
    var pageSettings: [String: Bool] {
        [
            "siteInstagram": siteInstagram,
            "siteFacebook": siteFacebook,
            "siteX": siteX,
            "blockReels": blockReels,
            "blockExplore": blockExplore,
            "searchDirect": searchDirect,
            "allowDmReels": allowDmReels,
            "hideSuggested": hideSuggested,
            "hideFeedReels": hideFeedReels,
            "blockFeed": blockFeed,
            "xFollowing": xFollowing,
            "blockAppPrompts": blockAppPrompts,
            "grayscale": grayscale,
            "pauseAutoplay": pauseAutoplay,
        ]
    }

    var ruleSettings: RuleSettings {
        RuleSettings(blockReels: blockReels, blockExplore: blockExplore, blockFeed: blockFeed, allowDmReels: allowDmReels)
    }

    func isEnabled(site id: String) -> Bool {
        switch id {
        case "instagram": return siteInstagram
        case "facebook": return siteFacebook
        case "x": return siteX
        default: return true
        }
    }

    func setEnabled(_ on: Bool, site id: String) {
        switch id {
        case "instagram": siteInstagram = on
        case "facebook": siteFacebook = on
        case "x": siteX = on
        default: break
        }
    }

    /// Agora está no horário de descanso?
    func inQuietHours(_ date: Date = Date()) -> Bool {
        guard quietEnabled, quietStart != quietEnd else { return false }
        let hour = Calendar.current.component(.hour, from: date)
        return quietStart < quietEnd
            ? (hour >= quietStart && hour < quietEnd)
            : (hour >= quietStart || hour < quietEnd)
    }

    enum Keys {
        static let siteInstagram = "siteInstagram"
        static let siteFacebook = "siteFacebook"
        static let siteX = "siteX"
        static let blockReels = "blockReels"
        static let blockExplore = "blockExplore"
        static let searchDirect = "searchDirect"
        static let allowDmReels = "allowDmReels"
        static let hideSuggested = "hideSuggested"
        static let hideFeedReels = "hideFeedReels"
        static let blockFeed = "blockFeed"
        static let xFollowing = "xFollowing"
        static let blockAppPrompts = "blockAppPrompts"
        static let grayscale = "grayscale"
        static let pauseAutoplay = "pauseAutoplay"
        static let dailyLimit = "dailyLimitMinutes"
        static let startSite = "startSite"
        static let pauseSeconds = "pauseSeconds"
        static let reminderMinutes = "reminderMinutes"
        static let quietEnabled = "quietEnabled"
        static let quietStart = "quietStart"
        static let quietEnd = "quietEnd"
    }
}
