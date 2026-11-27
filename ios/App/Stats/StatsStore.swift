import Foundation

struct DayStats: Codable, Equatable {
    var reelsBlocked = 0
    var exploreBlocked = 0
    var otherBlocked = 0
    var secondsUsed = 0
    var limitExtensions = 0
    // Campos novos são opcionais: dias gravados por versões antigas continuam lendo.
    var promptsBlocked: Int?
    var secondsBySite: [String: Int]?
    /// Vezes que a pausa antes de abrir terminou em "Desistir".
    var opensAbandoned: Int?

    var totalBlocked: Int { reelsBlocked + exploreBlocked + otherBlocked }
    var prompts: Int { promptsBlocked ?? 0 }
    var abandoned: Int { opensAbandoned ?? 0 }
    func seconds(site: String) -> Int { secondsBySite?[site] ?? 0 }
}

struct DayEntry: Identifiable {
    let date: Date
    let stats: DayStats
    var id: Date { date }
}

/// Estatísticas por dia, guardadas só no iPhone (UserDefaults).
@MainActor
final class StatsStore: ObservableObject {
    @Published private(set) var days: [String: DayStats] = [:]

    private let storageKey = "dailyStats.v1"
    private var pendingSave = false

    init() {
        if let data = UserDefaults.standard.data(forKey: storageKey),
           let decoded = try? JSONDecoder().decode([String: DayStats].self, from: data) {
            days = decoded
        }
    }

    private static let dayFormatter: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = .autoupdatingCurrent
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    static func key(for date: Date) -> String { dayFormatter.string(from: date) }

    var today: DayStats { days[Self.key(for: Date())] ?? DayStats() }

    var allTimeBlocked: Int { days.values.reduce(0) { $0 + $1.totalBlocked } }
    var allTimePrompts: Int { days.values.reduce(0) { $0 + $1.prompts } }

    /// Os últimos `count` dias, incluindo hoje, do mais antigo ao mais novo.
    func recentDays(_ count: Int = 7) -> [DayEntry] {
        let cal = Calendar.current
        let start = cal.startOfDay(for: Date())
        return (0..<count).reversed().compactMap { offset in
            guard let date = cal.date(byAdding: .day, value: -offset, to: start) else { return nil }
            return DayEntry(date: date, stats: days[Self.key(for: date)] ?? DayStats())
        }
    }

    func record(kind: String) {
        update {
            switch kind {
            case "reels": $0.reelsBlocked += 1
            case "explore": $0.exploreBlocked += 1
            default: $0.otherBlocked += 1
            }
        }
    }

    func recordPrompt() { update { $0.promptsBlocked = $0.prompts + 1 } }

    func recordAbandon() { update { $0.opensAbandoned = $0.abandoned + 1 } }

    func addUsage(seconds: Int, site: String) {
        update {
            $0.secondsUsed += seconds
            var bySite = $0.secondsBySite ?? [:]
            bySite[site, default: 0] += seconds
            $0.secondsBySite = bySite
        }
    }

    func recordLimitExtension() { update { $0.limitExtensions += 1 } }

    private func update(_ change: (inout DayStats) -> Void) {
        let key = Self.key(for: Date())
        var day = days[key] ?? DayStats()
        change(&day)
        days[key] = day
        scheduleSave()
    }

    private func scheduleSave() {
        guard !pendingSave else { return }
        pendingSave = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 5) { [weak self] in
            self?.save()
        }
    }

    func save() {
        pendingSave = false
        let cutoff = Self.key(for: Calendar.current.date(byAdding: .day, value: -90, to: Date()) ?? Date())
        days = days.filter { $0.key >= cutoff }
        if let data = try? JSONEncoder().encode(days) {
            UserDefaults.standard.set(data, forKey: storageKey)
        }
    }
}
