import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var settings: AppSettings
    @EnvironmentObject private var rulesStore: RulesStore
    @Environment(\.dismiss) private var dismiss
    let onSignOut: () -> Void
    @State private var confirmSignOut = false
    @State private var checking = false

    private let limitOptions = [0, 15, 30, 45, 60, 90, 120]
    private let pauseOptions = [0, 3, 5, 10, 15]
    private let reminderOptions = [0, 5, 10, 15, 20, 30]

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
                    ForEach(rulesStore.core.orderedSiteIDs, id: \.self) { id in
                        if let site = rulesStore.core.sites[id] {
                            Toggle(isOn: Binding(get: { settings.isEnabled(site: id) },
                                                 set: { settings.setEnabled($0, site: id) })) {
                                Label {
                                    Text(site.name)
                                } icon: {
                                    SiteBadge(id: id, name: site.name).frame(width: 26, height: 26)
                                }
                            }
                        }
                    }
                    Picker("Ao abrir o \(Config.appName)", selection: $settings.startSite) {
                        Text("Perguntar qual rede").tag("ask")
                        ForEach(rulesStore.core.orderedSiteIDs, id: \.self) { id in
                            if let site = rulesStore.core.sites[id] {
                                Text("Abrir o \(site.name)").tag(id)
                            }
                        }
                    }
                } header: {
                    Text("Redes")
                } footer: {
                    Text("\"Perguntar\" mostra a tela de escolha toda vez que você abre o app (ou volta depois de 1 minuto fora).")
                }

                Section {
                    Toggle("Bloquear Reels", isOn: $settings.blockReels)
                    Toggle("Bloquear Explorar, Watch e Em alta", isOn: $settings.blockExplore)
                    Toggle("Busca direta no Instagram", isOn: $settings.searchDirect)
                        .disabled(!settings.blockExplore)
                    Toggle("Reels enviados por amigos", isOn: $settings.allowDmReels)
                        .disabled(!settings.blockReels)
                    Toggle("Bloquear o feed inteiro", isOn: $settings.blockFeed)
                    Toggle("Esconder sugestões e anúncios", isOn: $settings.hideSuggested)
                        .disabled(settings.blockFeed)
                    Toggle("Esconder reels no feed", isOn: $settings.hideFeedReels)
                        .disabled(settings.blockFeed)
                    Toggle("X: só \"Seguindo\"", isOn: $settings.xFollowing)
                        .disabled(settings.blockFeed)
                    Toggle("Bloquear pop-ups \"abra o app\"", isOn: $settings.blockAppPrompts)
                } header: {
                    Text("Bloqueios")
                } footer: {
                    Text("Valem nas três redes. Reel de amigo: abre a partir de uma conversa; rolar para o próximo volta ao chat. Links para o app oficial e para a App Store nunca abrem.")
                }

                Section {
                    Picker("Pausa antes de abrir", selection: $settings.pauseSeconds) {
                        ForEach(pauseOptions, id: \.self) { s in
                            Text(s == 0 ? "Desligada" : "\(s) segundos").tag(s)
                        }
                    }
                    Picker("Aviso de tempo", selection: $settings.reminderMinutes) {
                        ForEach(reminderOptions, id: \.self) { m in
                            Text(m == 0 ? "Desligado" : "A cada \(m) min").tag(m)
                        }
                    }
                    Picker("Limite diário", selection: $settings.dailyLimitMinutes) {
                        ForEach(limitOptions, id: \.self) { m in
                            Text(m == 0 ? "Desligado" : "\(m) min").tag(m)
                        }
                    }
                    Toggle("Modo cinza", isOn: $settings.grayscale)
                    Toggle("Horário de descanso", isOn: $settings.quietEnabled)
                    if settings.quietEnabled {
                        Picker("Começa", selection: $settings.quietStart) {
                            ForEach(0..<24, id: \.self) { h in Text("\(h)h").tag(h) }
                        }
                        Picker("Termina", selection: $settings.quietEnd) {
                            ForEach(0..<24, id: \.self) { h in Text("\(h)h").tag(h) }
                        }
                    }
                } header: {
                    Text("Hábitos")
                } footer: {
                    Text("Pausa: alguns segundos respirando e a pergunta \"para quê?\", com atalhos para mensagens, postar e busca. O limite diário soma as três redes; ao chegar nele aparece \"Chega por hoje\", com \"Mais 5 minutos\".")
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
                    Text("Quando um site muda, as regras novas chegam pelo GitHub Pages, sem reinstalar o app.")
                }

                ScreenTimeSettingsSection()

                Section {
                    Button("Sair e apagar os dados das redes deste iPhone", role: .destructive) {
                        confirmSignOut = true
                    }
                } footer: {
                    Text("Suas sessões ficam só neste aparelho, dentro do app.")
                }

                Section {
                    Text("\(Config.appName) não é afiliado, endossado nem patrocinado pela Meta (Instagram, Facebook) nem pela X Corp. As marcas pertencem aos seus donos.")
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
            .confirmationDialog("Sair das contas neste iPhone?", isPresented: $confirmSignOut, titleVisibility: .visible) {
                Button("Sair e apagar", role: .destructive) {
                    onSignOut()
                    dismiss()
                }
            }
        }
    }
}
