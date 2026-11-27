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
    /// Outras redes ligadas (id, nome), para trocar direto pelo menu.
    let otherSites: [(id: String, name: String)]
    let onSwitch: (String) -> Void
    let onHome: () -> Void
    let onSettings: () -> Void

    var body: some View {
        VStack(spacing: 0) {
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
                // Sem cabeçalho nativo (o site já tem o dele): um botão flutuante no
                // canto de baixo à esquerda, acima da barra do site, abre o menu do Calmo.
                .overlay(alignment: .bottomLeading) {
                    menuButton
                        .padding(.leading, 12)
                        .padding(.bottom, siteID == "instagram" && !navigator.igBarVisible ? 12 : 66)
                }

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

    private var menuButton: some View {
        Menu {
            if let remaining {
                Text(remaining)
            }
            Section("Trocar de rede") {
                ForEach(otherSites, id: \.id) { other in
                    Button(other.name) { onSwitch(other.id) }
                }
                Button(action: onHome) {
                    Label("Todas as redes", systemImage: "square.grid.2x2")
                }
            }
            Button(action: onSettings) {
                Label("Ajustes e estatísticas", systemImage: "gearshape")
            }
        } label: {
            Image(systemName: "square.grid.2x2")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(.primary)
                .frame(width: 40, height: 40)
                .background(.ultraThinMaterial, in: Circle())
                .overlay(Circle().strokeBorder(Color.primary.opacity(0.12)))
                .shadow(color: .black.opacity(0.18), radius: 6, y: 2)
        }
        .accessibilityLabel("Menu do \(Config.appName): trocar de rede e ajustes")
    }
}
