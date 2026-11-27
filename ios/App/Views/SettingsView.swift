import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var settings: AppSettings
    @EnvironmentObject private var rulesStore: RulesStore
    @Environment(\.dismiss) private var dismiss
    @ObservedObject var navigator: WebNavigator
    @State private var confirmSignOut = false
    @State private var checking = false

    private let limitOptions = [0, 15, 30, 45, 60, 90, 120]

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    NavigationLink {
                        StatsView()
                    } label: {
                        Label("Estatísticas", systemImage: "chart.bar")
                    }
                }

                Section {
                    Toggle("Bloquear Reels", isOn: $settings.blockReels)
                    Toggle("Bloquear Explorar", isOn: $settings.blockExplore)
                    Toggle("Busca direta (sem a grade)", isOn: $settings.searchDirect)
                        .disabled(!settings.blockExplore)
                    Toggle("Reels enviados por amigos", isOn: $settings.allowDmReels)
                        .disabled(!settings.blockReels)
                    Toggle("Bloquear o feed inteiro", isOn: $settings.blockFeed)
                    Toggle("Esconder sugestões e patrocinados", isOn: $settings.hideSuggested)
                        .disabled(settings.blockFeed)
                    Toggle("Esconder reels no feed", isOn: $settings.hideFeedReels)
                        .disabled(settings.blockFeed)
                } header: {
                    Text("Bloqueios")
                } footer: {
                    Text("Reel de amigo: abre a partir de uma conversa; rolar para o próximo volta ao chat.")
                }

                Section {
                    Picker("Limite diário", selection: $settings.dailyLimitMinutes) {
                        ForEach(limitOptions, id: \.self) { m in
                            Text(m == 0 ? "Desligado" : "\(m) min").tag(m)
                        }
                    }
                } footer: {
                    Text("Ao chegar no limite aparece \"Chega por hoje\", com a opção \"Mais 5 minutos\".")
                }

                Section {
                    LabeledContent("Versão das regras", value: "v\(rulesStore.core.version)")
                    if let last = rulesStore.lastCheck {
                        LabeledContent("Última verificação", value: last.formatted(date: .abbreviated, time: .shortened))
                    }
                    if let error = rulesStore.lastError {
                        Text(error).font(.footnote).foregroundStyle(.secondary)
                    }
                    Button(checking ? "Verificando…" : "Verificar regras agora") {
                        checking = true
                        Task {
                            await rulesStore.refreshIfNeeded(force: true)
                            checking = false
                        }
                    }
                    .disabled(checking)
                } header: {
                    Text("Regras")
                } footer: {
                    Text("Quando o Instagram muda o site, as regras novas chegam pelo GitHub Pages, sem reinstalar o app.")
                }

                ScreenTimeSettingsSection()

                Section {
                    Button("Sair e apagar dados do Instagram deste iPhone", role: .destructive) {
                        confirmSignOut = true
                    }
                } footer: {
                    Text("Sua sessão fica só neste aparelho, dentro do app.")
                }

                Section {
                    Text("\(Config.appName) não é afiliado, endossado nem patrocinado pelo Instagram ou pela Meta. Instagram é marca da Meta Platforms, Inc.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Ajustes")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("OK") { dismiss() }
                }
            }
            .confirmationDialog("Sair da conta neste iPhone?", isPresented: $confirmSignOut, titleVisibility: .visible) {
                Button("Sair e apagar", role: .destructive) {
                    navigator.signOutAndClear()
                    dismiss()
                }
            }
        }
    }
}
