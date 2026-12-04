# InstaLite

Use **Instagram, Facebook e X** sem Reels, sem Explorar/Em alta, sem feed infinito e
sem os pop-ups "abra o app", mantendo mensagens, Stories, perfis, busca e postagem.
Duas partes com as **mesmas regras**:

- **Extensão do Chrome** (Manifest V3), para o computador.
- **App de iPhone** (SwiftUI + WKWebView), chamado **Calmo**.

Tudo roda no seu aparelho. Sem servidor, sem conta própria, sem analytics.

> Calmo/InstaLite não é afiliado, endossado nem patrocinado pela Meta (Instagram, Facebook) nem pela X Corp.
> Arquitetura baseada no [Unreel](https://github.com/leeohwang/Unreel) (MIT) — veja
> [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## O que é bloqueado

| Regra | Comportamento |
|---|---|
| Reels e Explorar | `/reels/`, `/explore/`, reels de perfis → vão para `/direct/inbox/`; os links somem. |
| Busca | O ícone de busca vai direto para `/explore/search/`, sem a grade do Explorar. |
| Reel enviado por amigo | Abre a partir de uma conversa e toca. O ID fica guardado; se a URL virar **outro** `/reel/`, volta para a conversa. Rolagem, swipe e setas ficam travados nessa tela. |
| Feed | Esconde reels, "Sugestões para você" e patrocinados. Opção de bloquear o feed inteiro. |
| Facebook | Reels (`/reel/`) e Watch/Vídeo (`/watch/`) vão para as notificações; reel ou vídeo aberto a partir de uma conversa toca. No feed: sem patrocinados, "Reels e vídeos curtos" e sugestões. |
| X | Abre em **Seguindo** (some o "Para você"); Buscar mostra só a caixa de busca, sem Em alta; anúncios e "Quem seguir" somem. |
| Pop-ups "abra o app" | Janelas "use o app", "ativar notificações", "salvar login" são escondidas (o Calmo nunca clica por você, para o site não achar que é um robô); botões e faixas "Abrir o app" somem; links `instagram://`, `fb://`, `twitter://` e da App Store para os apps oficiais nunca abrem. |
| Hábitos | Modo cinza; vídeo só com toque (extensão); no app: pausa antes de abrir, aviso de tempo, limite diário e horário de descanso. |
| SPA | CSS injetado antes da página desenhar (nada pisca); depois o script observa `history.pushState`/`replaceState`/`popstate` + `MutationObserver`. |
| Segurança | Mais de 6 redirecionamentos em 15 s = loop: para por 1 minuto e avisa. Nunca redireciona para uma página também bloqueada. |

Reels ficam **sempre** bloqueados (sem interruptor, inclusive os reels do feed). As outras regras têm um interruptor (popup da extensão / Ajustes do app).

## Estrutura

```
shared/            rules.json + script de bloqueio (early.js = CSS precoce, blocker.js = comportamento)
chrome-extension/  extensão MV3 (shared/ aqui dentro é cópia gerada por `npm run sync`)
ios/               app SwiftUI (XcodeGen: project.yml; project-screentime.yml = opcional)
tests/             Playwright (Instagram, Facebook e X falsos + extensão real) e checagem Swift das regras
docs/              instalação do iPhone, conserto, formato das regras, Screen Time
scripts/           sync, validação, ícones, site do GitHub Pages
.github/workflows/ testes, build do .ipa (macOS) e publicação das regras (Pages)
```

---

## 1. Publicar no GitHub (necessário para as regras atualizarem sozinhas)

1. Crie um repositório chamado `instalite` no GitHub (público é o mais simples).
2. Troque `SEU-USUARIO` pelo seu usuário em **dois** arquivos:
   - `chrome-extension/src/config.js`
   - `ios/App/Config.swift`
3. Envie a pasta:
   ```powershell
   git init -b main
   ```
   ```powershell
   git add .
   ```
   ```powershell
   git commit -m "InstaLite"
   ```
   ```powershell
   git remote add origin https://github.com/kauann2006-pixel/instalite.git
   ```
   ```powershell
   git push -u origin main
   ```
4. No GitHub: **Settings > Pages > Source: GitHub Actions**. Depois rode
   **Actions > "Publicar regras (Pages)" > Run workflow**.
5. Confira `https://kauann2006-pixel.github.io/instalite/rules.json` no navegador.

Sem isso tudo funciona do mesmo jeito, só que com as regras embutidas (sem
atualização automática).

**Como a atualização funciona:** a extensão (via `chrome.alarms`) e o iPhone (ao abrir o
app e a cada 5 min de uso) checam o arquivo **no máximo uma vez por hora** e só trocam se
a `version` for maior e o arquivo for válido. A cópia embutida é sempre o fallback.

---

## 2. Extensão do Chrome

1. Baixe/clone este repositório.
2. Abra `chrome://extensions`, ligue o **Modo do desenvolvedor** (canto superior direito).
3. **Carregar sem compactação** > escolha a pasta `chrome-extension`.
4. Fixe o ícone (quebra-cabeça > alfinete). Abra o Instagram.

No popup: os interruptores (salvos em `chrome.storage.sync`, valem na hora nas abas
abertas), o **tempo no Instagram hoje** (só conta com a aba ativa, visível e com foco),
os bloqueios de hoje e a versão das regras ("Verificar agora" força a busca).

Depois de editar `shared/`, rode `npm run sync` e clique em **Recarregar** na extensão.

---

## 3. App de iPhone (Calmo)

Resumo — passo a passo detalhado e problemas comuns em
**[docs/INSTALAR-IPHONE.md](docs/INSTALAR-IPHONE.md)**.

### (a) Xcode + conta Apple grátis (precisa de um Mac)

`brew install xcodegen` → `cd ios && xcodegen generate` → abra `Calmo.xcodeproj` →
escolha seu Apple ID em *Signing* → **Run** no iPhone. **Expira em 7 dias**; depois é
preciso rodar de novo pelo Xcode.

### (b) GitHub Actions + SideStore (sem Mac) — recomendado

1. O workflow **"iOS (.ipa)"** (`.github/workflows/ios.yml`) compila num Mac da nuvem do
   GitHub, sem assinatura, e publica `Calmo.ipa` numa Release `ios-<número>`. Roda a cada
   push em `ios/` ou `shared/`, ou manualmente em Actions > Run workflow.
2. Instale o **SideStore** no iPhone uma vez (guia oficial: https://docs.sidestore.io;
   o computador pode ser Windows).
3. No SideStore: adicione a fonte `https://kauann2006-pixel.github.io/instalite/source.json`
   (atualizações automáticas) ou instale o `.ipa` baixado da Release.
4. O SideStore assina com seu Apple ID grátis e **renova sozinho** antes dos 7 dias.

### No app

- **Tela de escolha**: ao abrir, "O que você vai abrir?" — Instagram, Facebook ou X, com
  o tempo de hoje de cada um. Em Ajustes dá para abrir uma rede direto. Voltar ao app
  depois de 1 minuto fora mostra a escolha de novo. Sem cabeçalho extra: o botão ⊞
  flutuante (canto de baixo, à esquerda) troca de rede e abre os Ajustes (cada rede
  continua aberta onde você parou).
- Sites móveis completos (user agent do Safari); login normal, sessões só no aparelho.
- O mesmo script da extensão é injetado (`early.js` em `atDocumentStart`, `blocker.js` em
  `atDocumentEnd`), e o lado nativo bloqueia os mesmos caminhos em `decidePolicyFor`.
- Links externos abrem no Safari; um link de uma rede para outra abre a outra **dentro do
  Calmo**; os apps oficiais e a página deles na App Store **nunca** abrem.
- Barra inferior nativa no Instagram (Início, Busca, Criar, Mensagens, Perfil — sem Reels)
  onde o Instagram esconde a dele (Direct e conversas).
- **Pausa antes de abrir** (opcional, como o one sec): alguns segundos respirando e
  "para que você vai abrir?", com atalhos (Mensagens, Postar, Buscar, Notificações) ou
  "Desistir".
- **Aviso de tempo** a cada N minutos seguidos, **modo cinza** e **horário de descanso**
  (as redes fecham à noite, com "Mais 5 minutos").
- Estatísticas locais: bloqueios e pop-ups de hoje, tempo por rede, gráfico de 7 dias,
  tempo economizado estimado, quantas vezes você desistiu de abrir.
- Limite diário opcional (soma das redes) com **"Chega por hoje"** e **"Mais 5 minutos"**.
- Bloqueio do app oficial por Screen Time: **opcional e desligado**, fora do build
  padrão. Exige conta paga — tabela completa em [docs/SCREEN-TIME.md](docs/SCREEN-TIME.md).
  **Se você já bloqueia o app oficial com o Opal, não precisa disso.** No Opal, bloqueie
  só o *app* Instagram, não o site `instagram.com` (o bloqueio de sites pode travar o
  Calmo junto). Detalhes em [docs/SCREEN-TIME.md](docs/SCREEN-TIME.md#opal-ou-outro-app-de-bloqueio).

---

## 4. Testes

```powershell
npm install
```
```powershell
npx playwright install chromium
```
```powershell
npm test
```

- `tests/blocker.spec.js` — Instagram falso (com roteador de SPA): cada
  redirecionamento (carregamento completo, `pushState`, `replaceState`, `popstate`),
  links escondidos, CSS presente antes do `<body>`, busca direta, regra do reel de amigo
  (ID guardado, volta à conversa, trava de rolagem/swipe/setas), feed, loop.
- `tests/extension.spec.js` — a **extensão real** carregada no Chromium: bloqueio,
  contagem, popup com efeito imediato, tempo de uso.
- `tests/rules.spec.js` — validação do `rules.json`, cópias sincronizadas, padrões iguais.
- No GitHub (macOS), `tests/swift/main.swift` roda os **mesmos casos** de
  `tests/fixtures/path-cases.json` com o `PathRules.swift` do app, provando que as regex
  funcionam igual em Swift e JavaScript.

---

## 5. Como consertar quando o Instagram mudar o site

Passo a passo completo em **[docs/CONSERTAR.md](docs/CONSERTAR.md)**. Resumo:

1. **Anote** o caminho da URL que escapou e o que apareceu.
2. **Inspecione** no Chrome (F12; o ícone de celular simula o iPhone). Procure `href` e
   `aria-label` — **nunca** classes como `x1n2onr6`. Teste no Console:
   `document.querySelectorAll('a[href="/reels/"]')`.
3. **Edite `shared/rules.json`**: caminho → `blockedPaths`; link/ícone → `hideSelectors`;
   feed → `feedTextMarkers`/`feedReelSelectors`; busca → `searchLinkSelectors`;
   "+" → `createSelectors`. Formato em [docs/REGRAS.md](docs/REGRAS.md).
4. **Aumente `version`**.
5. **Teste**: `npm run sync` e `npm test` (o validador recusa regex não portável e
   seletores com classe). Recarregue a extensão e confira no Instagram.
6. **Publique**: `git push`. O workflow valida e publica no Pages; em até 1 hora (ou já,
   com "Verificar agora") a extensão e o iPhone usam a versão nova. Arquivo inválido é
   ignorado pelos aparelhos.

Só mudanças de **comportamento** (em `shared/blocker.js`) exigem reinstalar: recarregar a
extensão e, no iPhone, atualizar pelo SideStore (o push já gera o `.ipa` novo).

---

## 6. O que tem mais chance de quebrar

1. **Seletores e textos** (`hideSelectors`, `feedTextMarkers`, `createSelectors`) — o
   Instagram muda a marcação e os textos (e cada idioma tem o seu). Conserto: rules.json.
2. **Sugestões/patrocinados no feed** — só são reconhecidos pelo texto; se o Instagram
   trocar a frase ou desenhar o texto de outro jeito, eles voltam.
3. **Reel de amigo no Direct** — no iPhone ele abre num visualizador dentro da conversa
   (marcado com `data-reel-type`, herdado do Unreel). Se isso mudar, rolar pode levar a
   reels sugeridos. A detecção por "segundo vídeo" e por rolagem com *snap* é a rede de
   segurança.
4. **Barra inferior e "+" do iPhone** — dependem de achar a barra do Instagram e o botão
   "Nova publicação". Se sumirem, a barra nativa aparece sempre / o "+" avisa que falhou.
5. **Build do iPhone no GitHub** — o runner `macos-15` troca de versão do Xcode; um
   Xcode novo pode exigir pequenos ajustes no Swift.
6. **SideStore** — depende de VPN local e do esquema de assinatura grátis da Apple, que
   já mudou antes. Siga sempre o guia oficial.
7. **Login no web view** — as redes podem passar a exigir o app para algumas
   verificações de segurança; nesse caso, faça a verificação pelo navegador do iPhone.
8. **Facebook e X** — as regras deles foram escritas sem acesso a uma conta logada:
   caminhos (`/reel/`, `/watch/`, `/explore/tabs/`), `data-testid` do X e os textos de
   anúncio ("Patrocinado", "Anúncio") são os conhecidos hoje e devem precisar de ajuste
   no primeiro uso. Mensagens do Facebook no site móvel podem empurrar para o Messenger.
9. **Pop-ups "abra o app"** — reconhecidos pelo texto (pt, en, es). Um pop-up com frase
   nova escapa até a frase entrar em `common.appPromptMarkers`.

Nenhum destes foi testado contra os sites de verdade aqui: os testes usam Instagram,
Facebook e X simulados. O primeiro uso real é o teste que importa — mande um print do
que escapar.

---

## 7. O que você precisa fazer manualmente

- [x] Trocar `SEU-USUARIO` em `chrome-extension/src/config.js` e `ios/App/Config.swift`.
- [x] Criar o repositório, dar push e ativar **Pages > GitHub Actions**.
- [ ] (iPhone) Trocar `com.seunome` em `ios/project.yml` se for usar o Xcode.
- [ ] Rodar o workflow "iOS (.ipa)" e conferir se o build passou (eu não tenho Mac para
      compilar o Swift aqui — esse é o primeiro teste real do código Swift).
- [ ] Instalar o SideStore no iPhone (uma vez, com computador e cabo).
- [ ] Instalar a extensão em `chrome://extensions`.
- [ ] Usar com o Instagram de verdade e ajustar `rules.json` onde algo escapar.
- [ ] (Opcional) Screen Time: conta paga + `project-screentime.yml` + trocar App Group.

## Licença

MIT — veja [LICENSE](LICENSE) e [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
