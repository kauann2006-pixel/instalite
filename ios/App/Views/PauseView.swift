import SwiftUI

/// Pausa antes de abrir uma rede: alguns segundos respirando e depois a pergunta
/// "para que você vai abrir?", com atalhos direto para o que importa.
struct PauseView: View {
    let siteID: String
    let siteName: String
    let seconds: Int
    let shortcuts: [SiteShortcut]
    let resuming: Bool
    let onOpen: (SiteShortcut?) -> Void
    let onGiveUp: () -> Void

    @State private var remaining: Int
    @State private var breathe = false

    init(siteID: String, siteName: String, seconds: Int, shortcuts: [SiteShortcut], resuming: Bool,
         onOpen: @escaping (SiteShortcut?) -> Void, onGiveUp: @escaping () -> Void) {
        self.siteID = siteID
        self.siteName = siteName
        self.seconds = seconds
        self.shortcuts = shortcuts
        self.resuming = resuming
        self.onOpen = onOpen
        self.onGiveUp = onGiveUp
        _remaining = State(initialValue: max(0, seconds))
    }

    var body: some View {
        VStack(spacing: 22) {
            Spacer()
            ZStack {
                Circle()
                    .fill(Color.accentColor.opacity(0.18))
                    .scaleEffect(breathe ? 1 : 0.55)
                    .animation(.easeInOut(duration: 3).repeatForever(autoreverses: true), value: breathe)
                if remaining > 0 {
                    Text("\(remaining)")
                        .font(.system(size: 44, weight: .semibold, design: .rounded))
                        .monospacedDigit()
                } else {
                    SiteBadge(id: siteID, name: siteName)
                        .frame(width: 64, height: 64)
                }
            }
            .frame(width: 170, height: 170)

            Text(remaining > 0 ? "Respire fundo" : "Para que você vai abrir o \(siteName)?")
                .font(.title2.bold())
                .multilineTextAlignment(.center)

            if remaining == 0 {
                VStack(spacing: 10) {
                    ForEach(shortcuts) { shortcut in
                        Button { onOpen(shortcut) } label: {
                            Label(shortcut.title, systemImage: shortcut.icon ?? "arrow.right")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.bordered)
                        .controlSize(.large)
                    }
                    Button { onOpen(nil) } label: {
                        Text(resuming ? "Continuar de onde parei" : "Só abrir")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.borderedProminent)
                    .controlSize(.large)
                }
                .transition(.opacity)
            }
            Spacer()
            Button("Desistir, não preciso agora", action: onGiveUp)
                .foregroundStyle(.secondary)
        }
        .padding(28)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(uiColor: .systemBackground).ignoresSafeArea())
        .animation(.easeInOut, value: remaining == 0)
        .onAppear { breathe = true }
        .task {
            while remaining > 0 {
                try? await Task.sleep(nanoseconds: 1_000_000_000)
                if Task.isCancelled { return }
                remaining -= 1
            }
        }
    }
}
