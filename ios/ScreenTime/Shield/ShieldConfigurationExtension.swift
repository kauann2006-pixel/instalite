import ManagedSettings
import ManagedSettingsUI
import UIKit

/// A tela que aparece quando alguém abre o app oficial bloqueado.
final class ShieldConfigurationExtension: ShieldConfigurationDataSource {
    override func configuration(shielding application: Application) -> ShieldConfiguration {
        shield()
    }

    override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration {
        shield()
    }

    private func shield() -> ShieldConfiguration {
        ShieldConfiguration(
            backgroundBlurStyle: .systemThickMaterial,
            icon: UIImage(systemName: "sunrise.fill")?.withTintColor(.label, renderingMode: .alwaysOriginal),
            title: .init(text: "Bloqueado pelo Calmo", color: .label),
            subtitle: .init(text: "Suas mensagens estão no Calmo, sem os Reels.", color: .secondaryLabel),
            primaryButtonLabel: .init(text: "Fechar", color: .white),
            primaryButtonBackgroundColor: UIColor(red: 47 / 255, green: 111 / 255, blue: 94 / 255, alpha: 1))
    }
}
