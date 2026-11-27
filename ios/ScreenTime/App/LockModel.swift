import FamilyControls
import SwiftUI

/// Lado dos Ajustes do bloqueio por Screen Time (veja Shared/LockStore.swift).
@MainActor
final class LockModel: ObservableObject {
    @Published private(set) var enabled = LockStore.isEnabled
    @Published var selection = LockStore.selection ?? FamilyActivitySelection() {
        didSet {
            LockStore.selection = selection
            LockStore.applyShield()
        }
    }
    @Published var showPicker = false
    @Published var errorText: String?

    var hasApps: Bool { !selection.applicationTokens.isEmpty || !selection.categoryTokens.isEmpty }

    /// Pede acesso ao Screen Time (Face ID / código) e abre o seletor de apps.
    func turnOn() async {
        do {
            try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
        } catch {
            errorText = "O acesso ao Screen Time não foi permitido. Sem o entitlement Family Controls (conta paga), isto sempre falha."
            return
        }
        errorText = nil
        LockStore.isEnabled = true
        enabled = true
        if hasApps { LockStore.applyShield() } else { showPicker = true }
    }

    func turnOff() {
        LockStore.isEnabled = false
        enabled = false
        LockStore.clearShield()
    }
}
