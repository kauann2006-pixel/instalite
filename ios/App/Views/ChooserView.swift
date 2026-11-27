import SwiftUI

/// Tela inicial: "O que você vai abrir?" — uma linha por rede, com o tempo de hoje.
struct ChooserView: View {
    struct Item: Identifiable {
        let id: String
        let name: String
        let seconds: Int
    }

    let items: [Item]
    let blockedToday: Int
    let promptsToday: Int
    let onPick: (String) -> Void
    let onSettings: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                Text(Config.appName)
                    .font(.system(size: 34, weight: .bold, design: .rounded))
                Spacer()
                Button(action: onSettings) {
                    Image(systemName: "gearshape")
                        .font(.system(size: 22))
                }
                .accessibilityLabel("Ajustes e estatísticas")
            }
            .padding(.bottom, 2)
            Text("O que você vai abrir?")
                .font(.title3)
                .foregroundStyle(.secondary)
                .padding(.bottom, 8)

            if items.isEmpty {
                Text("Nenhuma rede ligada. Ligue uma em Ajustes.")
                    .foregroundStyle(.secondary)
            }
            ForEach(items) { item in
                Button { onPick(item.id) } label: {
                    HStack(spacing: 16) {
                        SiteBadge(id: item.id, name: item.name)
                            .frame(width: 50, height: 50)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(item.name)
                                .font(.headline)
                            Text(item.seconds >= 60 ? "\(minutesText(item.seconds)) hoje" : "Ainda não usado hoje")
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                        }
                        Spacer()
                        Image(systemName: "chevron.right")
                            .foregroundStyle(.tertiary)
                    }
                    .padding(14)
                    .background(RoundedRectangle(cornerRadius: 18, style: .continuous)
                        .fill(Color(uiColor: .secondarySystemBackground)))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }

            Spacer()
            if blockedToday + promptsToday > 0 {
                Label("Hoje: \(blockedToday) bloqueios · \(promptsToday) pop-ups fechados", systemImage: "shield.lefthalf.filled")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
        }
        .padding(20)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(Color(uiColor: .systemBackground).ignoresSafeArea())
    }

    private func minutesText(_ seconds: Int) -> String {
        let m = seconds / 60
        return m < 60 ? "\(m) min" : "\(m / 60) h \(m % 60) min"
    }
}

/// Círculo colorido com a inicial da rede (sem logotipos das marcas).
struct SiteBadge: View {
    let id: String
    let name: String

    var body: some View {
        ZStack {
            Circle().fill(color.gradient)
            Text(String(name.prefix(1)))
                .font(.system(size: 22, weight: .bold, design: .rounded))
                .foregroundStyle(.white)
        }
    }

    private var color: Color {
        switch id {
        case "instagram": return .pink
        case "facebook": return .blue
        case "x": return .gray
        default: return .accentColor
        }
    }
}
