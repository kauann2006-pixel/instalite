import SwiftUI

/// A tela de uma rede: topo nativo, o site no web view e (só no Instagram) a barra
/// inferior sem Reels onde o próprio Instagram não mostra a dele.
struct SiteScreen: View {
    let siteID: String
    let site: SiteRules
    let rules: RulesCore
    let configJSON: String
    let ruleSettings: RuleSettings
    @ObservedObject var navigator: WebNavigator
    let showHome: Bool
    let remaining: String?
    let isSiteEnabled: @MainActor (String) -> Bool
    let onBlocked: @MainActor (String, Bool) -> Void
    let onPrompt: @MainActor () -> Void
    let onOpenSite: @MainActor (String, URL) -> Void
    let onHome: () -> Void
    let onSettings: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            topBar
            BrowserView(siteID: siteID, site: site, rules: rules, configJSON: configJSON, ruleSettings: ruleSettings,
                        navigator: navigator, isSiteEnabled: isSiteEnabled, onBlocked: onBlocked,
                        onPrompt: onPrompt, onOpenSite: onOpenSite)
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
            if siteID == "instagram" && !navigator.igBarVisible {
                Rectangle()
                    .fill(Color(uiColor: .pageSeparator))
                    .frame(height: 1)
                TabBar(navigator: navigator, showHome: showHome)
            }
        }
        .background(navigator.pageBackground.ignoresSafeArea())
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

    private var topBar: some View {
        HStack(spacing: 18) {
            Button(action: onHome) {
                Image(systemName: "square.grid.2x2")
                    .font(.system(size: 20))
            }
            .accessibilityLabel("Trocar de rede")
            Text(site.name)
                .font(.system(size: 20, weight: .semibold, design: .rounded))
            Spacer()
            if let remaining {
                Text(remaining)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
            }
            if let activity = site.activityPath {
                let icon = site.activityIcon ?? "bell"
                Button {
                    navigator.lastTappedTab = "activity"
                    navigator.go(activity)
                } label: {
                    Image(systemName: isOn(activity) ? icon + ".fill" : icon)
                        .font(.system(size: 21))
                }
                .accessibilityLabel("Notificações")
            }
            Button(action: onSettings) {
                Image(systemName: "line.3.horizontal")
                    .font(.system(size: 21))
            }
            .accessibilityLabel("Ajustes e estatísticas")
        }
        .foregroundStyle(.primary)
        .padding(.horizontal, 16)
        .frame(height: 44)
    }

    private func isOn(_ activity: String) -> Bool {
        let path = navigator.currentPath
        return path.hasPrefix(activity) || (siteID == "instagram" && path.hasPrefix("/notifications"))
    }
}
