import Charts
import SwiftUI

/// Estatísticas locais: bloqueios de hoje, gráfico de 7 dias, tempo economizado estimado.
struct StatsView: View {
    @EnvironmentObject private var stats: StatsStore
    @EnvironmentObject private var rulesStore: RulesStore

    private var minutesPerVisit: Double { rulesStore.core.minutesPerBlockedVisit ?? 2 }

    var body: some View {
        List {
            Section {
                VStack(alignment: .leading, spacing: 6) {
                    Text("\(stats.today.totalBlocked)")
                        .font(.system(size: 56, weight: .bold, design: .rounded))
                        .monospacedDigit()
                    Text("bloqueios hoje (Reels e Explorar)")
                        .foregroundStyle(.secondary)
                }
                .padding(.vertical, 8)
                LabeledContent("Tempo economizado (estimativa)", value: minutesText(saved(stats.today.totalBlocked)))
                LabeledContent("Tempo no app hoje", value: minutesText(stats.today.secondsUsed / 60))
                if stats.today.limitExtensions > 0 {
                    LabeledContent("\"Mais 5 minutos\" hoje", value: "\(stats.today.limitExtensions)")
                }
            } footer: {
                Text("A estimativa supõe que cada visita bloqueada custaria uns \(Int(minutesPerVisit)) minutos de rolagem.")
            }

            Section("Últimos 7 dias") {
                Chart(stats.recentDays(7)) { item in
                    BarMark(
                        x: .value("Dia", item.date, unit: .day),
                        y: .value("Bloqueios", item.stats.totalBlocked)
                    )
                    .foregroundStyle(Color.accentColor)
                }
                .chartXAxis {
                    AxisMarks(values: .stride(by: .day)) { _ in
                        AxisValueLabel(format: .dateTime.weekday(.narrow))
                    }
                }
                .frame(height: 160)
                .padding(.vertical, 8)
            }

            Section {
                LabeledContent("Bloqueios no total", value: "\(stats.allTimeBlocked)")
                LabeledContent("Tempo economizado no total", value: minutesText(saved(stats.allTimeBlocked)))
            } footer: {
                Text("Estes números ficam só neste iPhone.")
            }
        }
        .navigationTitle("Estatísticas")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func saved(_ blocked: Int) -> Int { Int(Double(blocked) * minutesPerVisit) }

    private func minutesText(_ minutes: Int) -> String {
        minutes < 60 ? "\(minutes) min" : "\(minutes / 60) h \(minutes % 60) min"
    }
}
