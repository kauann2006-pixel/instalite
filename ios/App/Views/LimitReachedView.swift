import SwiftUI

/// Tela "chega por hoje", com a válvula de escape "mais 5 minutos" (contada nas estatísticas).
struct LimitReachedView: View {
    let minutes: Int
    let onExtend: () -> Void

    var body: some View {
        VStack(spacing: 20) {
            Image(systemName: "sunset.fill")
                .font(.system(size: 56))
                .foregroundStyle(.tint)
            Text("Chega por hoje")
                .font(.title.bold())
            Text("Você usou seus \(minutes) minutos de hoje. O limite volta à meia-noite.")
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
