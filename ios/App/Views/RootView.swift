import SwiftUI

struct RootView: View {
    @EnvironmentObject private var stats: StatsStore
    @EnvironmentObject private var settings: AppSettings
    @EnvironmentObject private var rulesStore: RulesStore
    @Environment(\.scenePhase) private var scenePhase

    @StateObject private var navigator = WebNavigator()
    @State private var showSettings = false
    @State private var extendedUntil: Date?
    @State private var now = Date()
    @State private var ticks = 0

    private let tick = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    private var limitReached: Bool {
        guard settings.dailyLimitMinutes > 0,
              stats.today.secondsUsed >= settings.dailyLimitMinutes * 60 else { return false }
        if let extendedUntil, extendedUntil > now { return false }
        return true
    }

    /// Regras + preferências, como o script da página lê.
    private var configJSON: String {
        let settingsData = (try? JSONSerialization.data(withJSONObject: settings.pageSettings, options: [.sortedKeys])) ?? Data("{}".utf8)
        return "{\"platform\":\"ios\",\"rules\":\(rulesStore.json),\"settings\":\(String(decoding: settingsData, as: UTF8.self))}"
    }

    var body: some View {
        VStack(spacing: 0) {
            topBar
            BrowserView(configJSON: configJSON, rules: rulesStore.core, ruleSettings: settings.ruleSettings,
                        navigator: navigator) { kind, counts in
                if counts { stats.record(kind: kind) }
            }
            .overlay(alignment: .top) {
                if navigator.isLoading {
                    GeometryReader { geo in
                        Rectangle()
                            .fill(Color.primary.opacity(0.35))
                            .frame(width: geo.size.width * max(0.05, navigator.progress), height: 2)
                            .animation(.linear(duration: 0.2), value: navigator.progress)
                    }
                    .frame(height: 2)
                    .transition(.opacity)
                }
            }
            .animation(.easeInOut(duration: 0.2), value: navigator.isLoading)

            // A barra do Instagram (sem Reels) é a navegação principal. Onde ela
            // não aparece (Direct e conversas), entra a nossa.
            if !navigator.igBarVisible {
                Rectangle()
                    .fill(Color(uiColor: .pageSeparator))
                    .frame(height: 1)
                TabBar(navigator: navigator, showHome: !settings.blockFeed)
            }
        }
        .background(navigator.pageBackground.ignoresSafeArea())
        .overlay {
            if limitReached {
                LimitReachedView(minutes: settings.dailyLimitMinutes) {
                    stats.recordLimitExtension()
                    extendedUntil = Date().addingTimeInterval(5 * 60)
                }
                .transition(.opacity)
            }
        }
        .animation(.easeInOut, value: limitReached)
        .onChange(of: limitReached) { _, reached in
            if reached { navigator.pauseMedia() }
        }
        .onReceive(tick) { date in
            now = date
            guard scenePhase == .active else { return }
            if !limitReached { stats.addUsage(seconds: 1) }
            ticks += 1
            // Enquanto o app fica aberto, confere as regras (a própria loja limita a 1x/hora).
            if ticks % 300 == 0 { Task { await rulesStore.refreshIfNeeded() } }
        }
        .onChange(of: scenePhase) { _, phase in
            if phase != .active { stats.save() }
        }
        .sheet(isPresented: $showSettings) {
            SettingsView(navigator: navigator)
        }
        .alert("Não deu para abrir o \"+\" do Instagram", isPresented: $navigator.createFailed) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("O Instagram pode ter mudado a página. Tente de novo; se continuar, ajuste \"createSelectors\" no rules.json.")
        }
        .alert("Bloqueios pausados por 1 minuto", isPresented: $navigator.loopDetected) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("O app detectou um loop de redirecionamento e parou para não travar. Se repetir, as regras precisam de ajuste (veja o README).")
        }
    }

    /// Como o topo do Instagram: nome à esquerda, ícones à direita.
    private var topBar: some View {
        HStack(spacing: 20) {
            Text(Config.appName)
                .font(.system(size: 24, weight: .semibold, design: .serif))
                .italic()
            Spacer()
            if settings.dailyLimitMinutes > 0 {
                remainingText
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
            }
            Button {
                navigator.lastTappedTab = "activity"
                navigator.go("/accounts/activity/")
            } label: {
                Image(systemName: isOnActivity ? "heart.fill" : "heart")
                    .font(.system(size: 22))
            }
            .accessibilityLabel("Atividade")
            Button { showSettings = true } label: {
                Image(systemName: "line.3.horizontal")
                    .font(.system(size: 22))
            }
            .accessibilityLabel("Ajustes e estatísticas")
        }
        .foregroundStyle(.primary)
        .padding(.horizontal, 16)
        .frame(height: 44)
    }

    private var isOnActivity: Bool {
        navigator.currentPath.hasPrefix("/notifications") || navigator.currentPath.hasPrefix("/accounts/activity")
    }

    private var remainingText: Text {
        let left = max(0, settings.dailyLimitMinutes * 60 - stats.today.secondsUsed)
        let minutes = Int((Double(left) / 60).rounded(.up))
        return left == 0 ? Text("Limite atingido") : Text("\(minutes) min restantes")
    }
}
