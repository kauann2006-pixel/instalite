import SwiftUI

/// Escolha da rede, uma tela por rede (os web views ficam vivos ao trocar), pausa
/// antes de abrir, lembretes, limite diário e horário de descanso.
struct RootView: View {
    @EnvironmentObject private var stats: StatsStore
    @EnvironmentObject private var settings: AppSettings
    @EnvironmentObject private var rulesStore: RulesStore
    @Environment(\.scenePhase) private var scenePhase

    @StateObject private var sessions = SiteSessions()
    /// Rede na tela agora (nil = tela de escolha).
    @State private var activeSite: String?
    /// Redes já abertas nesta sessão (os web views continuam vivos).
    @State private var openedSites: [String] = []
    @State private var pending: PendingOpen?
    @State private var showSettings = false
    @State private var limitExtendedUntil: Date?
    @State private var quietExtendedUntil: Date?
    @State private var now = Date()
    @State private var ticks = 0
    @State private var sessionSeconds = 0
    @State private var reminder: String?
    @State private var backgroundedAt: Date?
    @State private var didStart = false

    struct PendingOpen: Hashable {
        var site: String
        var resuming: Bool
        var url: URL?
    }

    private let tick = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    private var core: RulesCore { rulesStore.core }

    private var enabledSites: [String] {
        core.orderedSiteIDs.filter { settings.isEnabled(site: $0) }
    }

    /// A rede ativa, se ela ainda existir e estiver ligada.
    private var visibleSite: String? {
        guard let activeSite, core.sites[activeSite] != nil, settings.isEnabled(site: activeSite) else { return nil }
        return activeSite
    }

    private var limitReached: Bool {
        guard settings.dailyLimitMinutes > 0,
              stats.today.secondsUsed >= settings.dailyLimitMinutes * 60 else { return false }
        if let limitExtendedUntil, limitExtendedUntil > now { return false }
        return true
    }

    private var quietNow: Bool {
        guard settings.inQuietHours(now) else { return false }
        if let quietExtendedUntil, quietExtendedUntil > now { return false }
        return true
    }

    /// Regras + preferências, como o script da página lê (o script descobre a rede pelo endereço).
    private var configJSON: String {
        let settingsData = (try? JSONSerialization.data(withJSONObject: settings.pageSettings, options: [.sortedKeys])) ?? Data("{}".utf8)
        return "{\"platform\":\"ios\",\"rules\":\(rulesStore.json),\"settings\":\(String(decoding: settingsData, as: UTF8.self))}"
    }

    private var remainingText: String? {
        guard settings.dailyLimitMinutes > 0 else { return nil }
        let left = max(0, settings.dailyLimitMinutes * 60 - stats.today.secondsUsed)
        return left == 0 ? "Limite atingido" : "\(Int((Double(left) / 60).rounded(.up))) min restantes"
    }

    var body: some View {
        ZStack {
            ForEach(openedSites, id: \.self) { id in
                if let site = core.sites[id], settings.isEnabled(site: id) {
                    SiteScreen(
                        siteID: id, site: site, rules: core, configJSON: configJSON,
                        ruleSettings: settings.ruleSettings,
                        navigator: sessions.navigator(for: id, site: site),
                        showHome: !settings.blockFeed, remaining: remainingText,
                        isSiteEnabled: { settings.isEnabled(site: $0) },
                        onBlocked: { kind, counts in if counts { stats.record(kind: kind) } },
                        onPrompt: { stats.recordPrompt() },
                        onOpenSite: { other, url in open(other, url: url) },
                        otherSites: enabledSites.filter { $0 != id }.compactMap { other in
                            core.sites[other].map { (id: other, name: $0.name) }
                        },
                        onSwitch: { requestOpen($0) },
                        onHome: goHome,
                        onSettings: { showSettings = true })
                    .opacity(visibleSite == id ? 1 : 0)
                    .allowsHitTesting(visibleSite == id)
                    .accessibilityHidden(visibleSite != id)
                }
            }

            if visibleSite == nil {
                ChooserView(
                    items: enabledSites.compactMap { id in
                        core.sites[id].map { ChooserView.Item(id: id, name: $0.name, seconds: stats.today.seconds(site: id)) }
                    },
                    blockedToday: stats.today.totalBlocked,
                    promptsToday: stats.today.prompts,
                    onPick: { requestOpen($0) },
                    onSettings: { showSettings = true })
                .transition(.opacity)
            }

            if let pending, let site = core.sites[pending.site] {
                PauseView(siteID: pending.site, siteName: site.name, seconds: settings.pauseSeconds,
                          shortcuts: site.shortcuts ?? [], resuming: pending.resuming,
                          onOpen: { shortcut in open(pending.site, shortcut: shortcut, url: pending.url) },
                          onGiveUp: giveUp)
                .id(pending)
                .transition(.opacity)
            }

            if limitReached {
                LimitReachedView(message: "Você usou seus \(settings.dailyLimitMinutes) minutos de hoje. O limite volta à meia-noite.") {
                    stats.recordLimitExtension()
                    limitExtendedUntil = Date().addingTimeInterval(5 * 60)
                }
                .transition(.opacity)
            } else if quietNow {
                LimitReachedView(icon: "moon.zzz.fill", title: "Hora de descansar",
                                 message: "As redes ficam fechadas das \(settings.quietStart)h às \(settings.quietEnd)h.") {
                    stats.recordLimitExtension()
                    quietExtendedUntil = Date().addingTimeInterval(5 * 60)
                }
                .transition(.opacity)
            }

            if let reminder {
                VStack {
                    HStack(spacing: 12) {
                        Image(systemName: "hourglass")
                        Text(reminder).font(.subheadline)
                        Spacer(minLength: 4)
                        Button("Sair") {
                            self.reminder = nil
                            goHome()
                        }
                        .font(.subheadline.bold())
                    }
                    .padding(14)
                    .background(.thickMaterial, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                    .shadow(radius: 8, y: 4)
                    .padding(.horizontal, 12)
                    .padding(.top, 50)
                    Spacer()
                }
                .transition(.move(edge: .top).combined(with: .opacity))
            }
        }
        .grayscale(settings.grayscale ? 1 : 0)
        .animation(.easeInOut(duration: 0.2), value: visibleSite)
        .animation(.easeInOut, value: limitReached)
        .animation(.easeInOut, value: quietNow)
        .animation(.easeInOut, value: reminder)
        .onAppear(perform: startIfNeeded)
        .onChange(of: limitReached) { _, reached in
            if reached { pauseAllMedia() }
        }
        .onChange(of: quietNow) { _, quiet in
            if quiet { pauseAllMedia() }
        }
        .onReceive(tick, perform: onTick)
        .onChange(of: scenePhase) { _, phase in
            switch phase {
            case .background:
                backgroundedAt = Date()
                stats.save()
            case .active:
                if let backgroundedAt, Date().timeIntervalSince(backgroundedAt) >= 60 { cameBack() }
                backgroundedAt = nil
            default:
                stats.save()
            }
        }
        .sheet(isPresented: $showSettings) {
            SettingsView(onSignOut: signOutAll)
        }
    }

    // MARK: Abrir e trocar de rede

    private func startIfNeeded() {
        guard !didStart else { return }
        didStart = true
        let start = settings.startSite
        if start != "ask", enabledSites.contains(start) { requestOpen(start) }
    }

    /// Abre uma rede, passando pela pausa se ela estiver ligada.
    private func requestOpen(_ id: String) {
        guard core.sites[id] != nil else { return }
        if settings.pauseSeconds > 0 {
            pending = PendingOpen(site: id, resuming: openedSites.contains(id), url: nil)
        } else {
            open(id)
        }
    }

    private func open(_ id: String, shortcut: SiteShortcut? = nil, url: URL? = nil) {
        pending = nil
        guard let site = core.sites[id] else { return }
        if let current = activeSite, current != id { sessions.existing(current)?.pauseMedia() }
        let navigator = sessions.navigator(for: id, site: site)
        if openedSites.contains(id) {
            if let url { navigator.open(url) } else if let shortcut { navigator.perform(shortcut) }
        } else {
            // O web view ainda não existe: ele nasce já no lugar certo.
            if let url {
                navigator.initialURL = url
            } else if let path = shortcut?.path {
                navigator.initialURL = site.url(path)
            } else if let shortcut {
                navigator.perform(shortcut)
            }
            openedSites.append(id)
        }
        if activeSite != id { sessionSeconds = 0 }
        activeSite = id
    }

    private func goHome() {
        if let activeSite { sessions.existing(activeSite)?.pauseMedia() }
        activeSite = nil
        reminder = nil
    }

    private func giveUp() {
        stats.recordAbandon()
        pending = nil
        goHome()
    }

    /// Voltou ao app depois de pelo menos 1 minuto fora.
    private func cameBack() {
        sessionSeconds = 0
        if settings.startSite == "ask" {
            goHome()
        } else if settings.pauseSeconds > 0, let visibleSite {
            pending = PendingOpen(site: visibleSite, resuming: true, url: nil)
        }
    }

    private func pauseAllMedia() {
        sessions.all.forEach { $0.pauseMedia() }
    }

    private func signOutAll() {
        WebNavigator.clearAllData {
            sessions.all.forEach { $0.reloadStart() }
        }
    }

    // MARK: Relógio

    private func onTick(_ date: Date) {
        now = date
        guard scenePhase == .active else { return }
        if let id = visibleSite, pending == nil, !limitReached, !quietNow {
            stats.addUsage(seconds: 1, site: id)
            sessionSeconds += 1
            let every = settings.reminderMinutes * 60
            if every > 0, sessionSeconds % every == 0 {
                let name = core.sites[id]?.name ?? "app"
                reminder = "Você está há \(sessionSeconds / 60) min no \(name)."
                Task {
                    try? await Task.sleep(nanoseconds: 12_000_000_000)
                    reminder = nil
                }
            }
        }
        ticks += 1
        // Enquanto o app fica aberto, confere as regras (a própria loja limita a 1x/hora).
        if ticks % 300 == 0 { Task { await rulesStore.refreshIfNeeded() } }
    }
}
