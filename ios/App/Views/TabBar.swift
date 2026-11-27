import SwiftUI

/// Barra inferior nativa com os ícones do Instagram, sem Reels. Aparece só onde o
/// Instagram esconde a dele (Direct e conversas), para sempre haver uma saída.
struct TabBar: View {
    @ObservedObject var navigator: WebNavigator
    let showHome: Bool

    private struct Tab: Identifiable {
        let id: String
        let title: String
        let icon: String
        let matches: (String) -> Bool
        let action: (WebNavigator) -> Void
    }

    private var tabs: [Tab] {
        var list: [Tab] = []
        if showHome {
            list.append(Tab(id: "home", title: "Início", icon: "house", matches: { $0 == "/" }, action: { $0.go("/") }))
        }
        list += [
            Tab(id: "search", title: "Busca", icon: "magnifyingglass",
                matches: { $0.hasPrefix("/explore") }, action: { $0.go("/explore/search/") }),
            Tab(id: "create", title: "Criar", icon: "plus.app",
                matches: { $0.hasPrefix("/create") }, action: { $0.openCreate() }),
            Tab(id: "dm", title: "Mensagens", icon: "paperplane",
                matches: { $0.hasPrefix("/direct") }, action: { $0.go("/direct/inbox/") }),
            Tab(id: "profile", title: "Perfil", icon: "person.crop.circle",
                matches: { _ in false }, action: { $0.goProfile() }),
        ]
        return list
    }

    var body: some View {
        HStack {
            let selectedID = tabs.first { $0.matches(navigator.currentPath) }?.id ?? navigator.lastTappedTab
            ForEach(tabs) { tab in
                let selected = tab.id == selectedID
                Button {
                    navigator.lastTappedTab = tab.id
                    tab.action(navigator)
                } label: {
                    Image(systemName: selected && tab.id != "search" ? tab.icon + ".fill" : tab.icon)
                        .font(.system(size: 22, weight: .regular))
                        .frame(maxWidth: .infinity, minHeight: 49)
                        .foregroundStyle(Color.primary)
                }
                .accessibilityLabel(Text(tab.title))
            }
        }
        .background(navigator.pageBackground)
    }
}
