# Bloquear o app oficial com Screen Time (opcional, desligado)

O Calmo pode, opcionalmente, travar o **app oficial** do Instagram usando as APIs de
Screen Time da Apple (FamilyControls + ManagedSettings). O app oficial continua
recebendo notificações, mas ao abri-lo aparece um escudo "Bloqueado pelo Calmo".

Isso fica **fora** do build padrão: o `project.yml` normal não tem o entitlement, para
o app funcionar com conta grátis e SideStore. Para incluir:

```bash
cd ios
xcodegen generate --spec project-screentime.yml
```

(ou no GitHub: Actions > "iOS (.ipa)" > Run workflow > marque `screen_time`).
Mesmo incluído, ele começa desligado: Ajustes > Screen Time > "Bloquear o app oficial".

## O que funciona com cada conta

| | Conta Apple grátis | Programa de Desenvolvedor pago (US$ 99/ano) | Paga + aprovação da Apple |
|---|---|---|---|
| Calmo sem Screen Time (web view, bloqueios, estatísticas, limite diário) | ✅ (Xcode, 7 dias; ou SideStore) | ✅ | ✅ |
| Compilar o projeto com Screen Time | ❌ o Xcode não gera perfil com `family-controls` para Personal Team | ✅ (entitlement *Family Controls (Development)*) | ✅ |
| Usar o bloqueio no **seu** iPhone instalado pelo Xcode | ❌ | ✅ build de desenvolvimento | ✅ |
| Usar o bloqueio via **SideStore** | ❌ o SideStore assina com certificado grátis e descarta o entitlement; a autorização falha | ❌ (mesmo motivo) | ❌ |
| TestFlight / App Store / distribuir para outras pessoas | ❌ | ❌ | ✅ depois de pedir o *Family Controls (Distribution)* em developer.apple.com/contact/request/family-controls-distribution (pode levar semanas) |

Resumo: **sem conta paga, o Screen Time não funciona**. Com conta paga, funciona no
seu iPhone instalando pelo Xcode (de um Mac); para outras pessoas, precisa da aprovação.

## Antes de compilar com Screen Time

- Troque `group.com.seunome.calmo` (App Group) em `project-screentime.yml` **e** em
  `ScreenTime/Shared/LockStore.swift`, e os bundle IDs `com.seunome.*`.
- No portal da Apple (ou deixando o Xcode gerenciar), habilite **Family Controls** e
  **App Groups** para o app e para as duas extensões (`.shield`, `.shieldaction`).

## Alternativa sem conta paga

### Opal (ou outro app de bloqueio)

O Opal já usa as mesmas APIs de Screen Time, então com ele você **não precisa** desta
parte. Para ele não travar o Calmo junto:

- Bloqueie só o **app** Instagram, **não** o site `instagram.com`. O bloqueio de sites
  do Screen Time pode valer também dentro de web views, e o Calmo é um web view do
  instagram.com.
- Bloquear a categoria **Redes Sociais** inteira não pega o Calmo, que se declara
  **Produtividade** (`LSApplicationCategoryType` em `ios/project.yml`). Mantenha assim.
- Não coloque o Calmo na lista de bloqueio. Se quiser limitar o tempo nele, use o limite
  diário do próprio Calmo ou um limite do Opal só para ele.
- Links do Instagram abertos fora do Calmo (WhatsApp, e-mail) tentam abrir o app oficial
  e caem no escudo do Opal. É esperado: copie o link e abra no Calmo.

### Tempo de Uso do iPhone

Use o próprio Tempo de Uso do iPhone: Ajustes > Tempo de Uso > Limites de Apps >
Instagram > 1 minuto, e coloque um código que outra pessoa guarde. Ou simplesmente
apague o app oficial: o Calmo faz tudo que importa (Direct, Stories, postagem).
