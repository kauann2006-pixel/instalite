import Charts
import SwiftUI

/// Estatísticas locais: bloqueios de hoje, tempo por rede, gráfico de 7 dias,
/// tempo economizado estimado.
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
                    Text("bloqueios hoje (Reels, Explorar, Watch, Em alta)")
                        .foregroundStyle(.secondary)
                }
                .padding(.vertical, 8)
                LabeledContent("Pop-ups \"abra o app\" fechados", value: "\(stats.today.prompts)")
                LabeledContent("Tempo economizado (estimativa)", value: minutesText(saved(stats.today.totalBlocked)))
                if stats.today.limitExtensions > 0 {
                    LabeledContent("\"Mais 5 minutos\" hoje", value: "\(stats.today.limitExtensions)")
                }
                if stats.today.abandoned > 0 {
                    LabeledContent("Desistiu de abrir", value: "\(stats.today.abandoned)x")
                }
            } footer: {
                Text("A estimativa supõe que cada visita bloqueada custaria uns \(Int(minutesPerVisit)) minutos de rolagem.")
            }

            Section("Tempo hoje") {
                LabeledContent("Total", value: minutesText(stats.today.secondsUsed / 60))
                ForEach(rulesStore.core.orderedSiteIDs, id: \.self) { id in
                    let seconds = stats.today.seconds(site: id)
                    if seconds >= 60, let site = rulesStore.core.sites[id] {
                        LabeledContent(site.name, value: minutesText(seconds / 60))
                    }
                }
            }

            Section("Últimos 7 dias") {
                Chart(stats.recentDays(7)) { item in
                    BarMark(
                        x: .value("Dia", item.date, unit: .day),
                        y: .value("Minutos", item.stats.secondsUsed / 60)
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
                Text("Minutos por dia nas redes")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }

            Section {
                LabeledContent("Bloqueios no total", value: "\(stats.allTimeBlocked)")
                LabeledContent("Pop-ups fechados no total", value: "\(stats.allTimePrompts)")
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
