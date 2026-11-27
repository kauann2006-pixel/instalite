import FamilyControls
import Foundation
import ManagedSettings

/// Bloqueio do app oficial com Screen Time, compartilhado entre o app e as extensões
/// (tela do escudo e botão do escudo) por um App Group.
///
/// O usuário escolhe os apps no FamilyActivityPicker da Apple; o app só vê tokens
/// opacos, nunca quais apps são. O domínio instagram.com NÃO é bloqueado de propósito:
/// isso bloquearia também o web view do Calmo.
/// Adaptado de Unreel (MIT) — veja THIRD_PARTY_NOTICES.md.
enum LockStore {
    /// Troque junto com o App Group em project-screentime.yml.
    static let appGroup = "group.com.seunome.calmo"

    static var defaults: UserDefaults { UserDefaults(suiteName: appGroup) ?? .standard }
    private static let store = ManagedSettingsStore(named: ManagedSettingsStore.Name("calmo"))

    static var isEnabled: Bool {
        get { defaults.bool(forKey: "lock.enabled") }
        set { defaults.set(newValue, forKey: "lock.enabled") }
    }

    static var selection: FamilyActivitySelection? {
        get {
            defaults.data(forKey: "lock.selection")
                .flatMap { try? JSONDecoder().decode(FamilyActivitySelection.self, from: $0) }
        }
        set { defaults.set(newValue.flatMap { try? JSONEncoder().encode($0) }, forKey: "lock.selection") }
    }

    static func applyShield() {
        guard isEnabled, let selection else { return clearShield() }
        store.shield.applications = selection.applicationTokens.isEmpty ? nil : selection.applicationTokens
        store.shield.applicationCategories = selection.categoryTokens.isEmpty
            ? nil : .specific(selection.categoryTokens)
    }

    static func clearShield() {
        store.shield.applications = nil
        store.shield.applicationCategories = nil
    }
}
