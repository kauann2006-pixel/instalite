# Instalar o Calmo no iPhone (sem ter um Mac)

O app é um projeto Xcode. Sem Mac, a compilação acontece num Mac da nuvem do GitHub
(GitHub Actions) e a instalação é feita pelo **SideStore**, que assina o app no próprio
iPhone com o seu Apple ID grátis e renova a assinatura sozinho a cada 7 dias.

## As duas opções

| | (a) Xcode + conta Apple grátis | (b) GitHub Actions + SideStore |
|---|---|---|
| Precisa de Mac | Sim (seu ou emprestado, toda vez que expirar) | Só de um computador (Windows serve) na instalação inicial do SideStore |
| Validade | 7 dias; depois o app não abre até reinstalar pelo Xcode | 7 dias, mas o SideStore renova sozinho pelo iPhone |
| Atualizações do app | Rodar de novo pelo Xcode | Nova Release no GitHub → atualizar no SideStore |
| Screen Time (bloquear o app oficial) | Não (precisa de conta paga) | Não |

As **regras** (o que é bloqueado) se atualizam sozinhas pelo GitHub Pages nas duas
opções; não precisa reinstalar o app quando o Instagram muda o site.

---

## Opção (a): Xcode com conta Apple grátis

1. No Mac: instale o Xcode (App Store) e o XcodeGen (`brew install xcodegen`).
2. No Terminal, dentro da pasta `ios/`: `xcodegen generate`. Abra `Calmo.xcodeproj`.
3. Em **Signing & Capabilities**, escolha seu Apple ID em *Team* (adicione em
   Xcode > Settings > Accounts). Se o identificador `com.seunome.calmo` der conflito,
   troque `seunome` em `project.yml` e rode `xcodegen generate` de novo.
4. Ligue o iPhone no cabo, selecione-o no topo do Xcode e clique em **Run**.
5. Primeira vez, no iPhone: **Ajustes > Privacidade e Segurança > Modo de
   Desenvolvedor** (ligar e reiniciar) e **Ajustes > Geral > VPN e Gerenciamento de
   Dispositivos** > confiar no seu certificado.
6. Depois de 7 dias o app para de abrir. Repita o passo 4 (os dados do app ficam).

Limites da conta grátis: 3 apps instalados por vez com perfil grátis e até 10 App IDs
novos por semana.

---

## Opção (b): GitHub Actions + SideStore (recomendada)

### 1. Gerar o `.ipa` no GitHub

1. Crie um repositório no GitHub (pode ser público ou privado) e envie esta pasta
   (veja "Publicar no GitHub" no README).
2. Aba **Actions** > workflow **"iOS (.ipa)"** > **Run workflow** (ele também roda
   sozinho a cada push que mexe em `ios/` ou `shared/`).
3. Leva uns 10 minutos. No fim:
   - aparece uma **Release** `ios-<número>` com o arquivo `Calmo.ipa`;
   - e o artefato `Calmo-ipa` na página da execução.

O `.ipa` sai **sem assinatura**; quem assina é o SideStore, no seu iPhone.

> Repositório privado: o link da Release só funciona logado. Para o SideStore baixar
> sozinho (fonte/atualizações), o repositório precisa ser público. Se preferir privado,
> baixe o `.ipa` no iPhone pelo navegador logado no GitHub e abra pelo app Arquivos.

### 2. Instalar o SideStore (uma vez)

Siga o guia oficial em **https://docs.sidestore.io** (muda com frequência, então
confie nele mais do que neste resumo). Em linhas gerais:

1. No computador (Windows serve), use o instalador que o guia indicar (os nomes
   mudam; em 2025 era o *iloader*) com o iPhone no cabo, entrando com seu Apple ID.
   Ele instala o SideStore e gera o **arquivo de pareamento** do aparelho.
2. No iPhone: confie no certificado (Ajustes > Geral > VPN e Gerenciamento de
   Dispositivos) e ligue o **Modo de Desenvolvedor**.
3. Instale o app de VPN local indicado no guia (ex.: *LocalDevVPN*/*StosVPN*). É ele
   que permite ao SideStore assinar e renovar apps sem computador.
4. Abra o SideStore, entre com o Apple ID e importe o arquivo de pareamento se pedir.

Use um Apple ID secundário se preferir; o SideStore só usa a conta para gerar o
certificado de desenvolvedor grátis.

### 3. Instalar o Calmo pelo SideStore

**Jeito 1 — fonte (recebe atualizações):** no SideStore > **Sources** > **+** e cole
`https://kauann2006-pixel.github.io/instalite/source.json`. Instale o Calmo pela fonte.
(O `source.json` é publicado pelo workflow do Pages depois do primeiro build.)

**Jeito 2 — arquivo:** abra a Release no Safari do iPhone, baixe `Calmo.ipa`, depois
SideStore > **My Apps** > **+** e escolha o arquivo.

### 4. Renovação automática

O SideStore renova os apps antes dos 7 dias, em segundo plano, desde que:
- o app de VPN local esteja instalado (ele liga sozinho quando precisa, ou abra-o);
- a **Atualização em segundo plano** do SideStore esteja ligada (Ajustes > Geral);
- você abra o SideStore de vez em quando (uma vez por semana é suficiente).

Se o Calmo expirar mesmo assim, abra o SideStore > My Apps > **Refresh All**.

### 5. Atualizar o app

Cada push em `ios/` ou `shared/` gera uma Release nova. Pela fonte, aparece como
atualização no SideStore; pelo arquivo, repita o passo 3.

---

## Problemas comuns

- **"Unable to install / maximum apps"**: a conta grátis permite 3 apps assinados
  (o próprio SideStore conta como um). Remova outro app do SideStore.
- **O build falhou no GitHub**: abra a execução em Actions; o passo "Log do Xcode"
  mostra o erro. Normalmente é versão do Xcode do runner — veja o README.
- **O login do Instagram não abre / pede para abrir o app**: o Calmo nunca abre o app
  oficial. Entre com usuário e senha na tela web; códigos de 2 fatores funcionam.
