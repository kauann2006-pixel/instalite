import SwiftUI

#if SCREEN_TIME
import FamilyControls

/// Bloqueio OPCIONAL do app oficial do Instagram com Screen Time (FamilyControls /
/// ManagedSettings). Só existe quando o projeto é gerado com project-screentime.yml.
/// Desligado por padrão. Veja docs/SCREEN-TIME.md para o que exige conta paga.
struct ScreenTimeSettingsSection: View {
    @StateObject private var lock = LockModel()

    var body: some View {
        Section {
            Toggle("Bloquear o app oficial", isOn: Binding(
                get: { lock.enabled },
                set: { on in
                    if on { Task { await lock.turnOn() } } else { lock.turnOff() }
                }))
            if lock.enabled {
                Button(lock.hasApps ? "Trocar apps bloqueados" : "Escolher o Instagram") { lock.showPicker = true }
            }
            if let error = lock.errorText {
                Text(error).font(.footnote).foregroundStyle(.secondary)
            }
        } header: {
            Text("Screen Time")
        } footer: {
            Text("O app oficial continua mandando notificações, mas ao abrir aparece um escudo. Exige conta paga de desenvolvedor.")
        }
        .familyActivityPicker(isPresented: $lock.showPicker, selection: $lock.selection)
    }
}
#else
/// Build padrão (conta Apple gratuita / SideStore): sem Screen Time.
struct ScreenTimeSettingsSection: View {
    var body: some View {
        Section {
            Text("Esta versão foi gerada sem o bloqueio por Screen Time, que exige conta paga de desenvolvedor da Apple. Veja docs/SCREEN-TIME.md.")
                .font(.footnote)
                .foregroundStyle(.secondary)
        } header: {
            Text("Bloquear o app oficial")
        }
    }
}
#endif
