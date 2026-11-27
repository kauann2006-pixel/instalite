import SwiftUI

/// Tela de parada ("Chega por hoje", "Hora de descansar"), com a válvula de escape
/// "mais 5 minutos" (contada nas estatísticas).
struct LimitReachedView: View {
    var icon = "sunset.fill"
    var title = "Chega por hoje"
    let message: String
    let onExtend: () -> Void

    var body: some View {
        VStack(spacing: 20) {
            Image(systemName: icon)
                .font(.system(size: 56))
                .foregroundStyle(.tint)
            Text(title)
                .font(.title.bold())
            Text(message)
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
            Button("Mais 5 minutos", action: onExtend)
                .buttonStyle(.bordered)
                .padding(.top, 8)
        }
        .padding(32)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(.regularMaterial)
    }
}
