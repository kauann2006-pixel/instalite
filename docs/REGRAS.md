# Formato do `shared/rules.json`

Um arquivo só, lido pela extensão (JavaScript) e pelo iPhone (Swift + o mesmo
JavaScript dentro do web view). O app só aceita uma versão baixada se ela for válida
**e** tiver `version` maior que a atual. Sempre há uma cópia embutida como fallback.

| Campo | Tipo | Para quê |
|---|---|---|
| `version` | inteiro ≥ 1 | Aumente a cada mudança. |
| `redirectPath` | caminho | Para onde mandar o que é bloqueado. Padrão `/direct/inbox/`. |
| `searchPath` | caminho | Para onde o ícone de busca leva. Padrão `/explore/search/`. |
| `minutesPerBlockedVisit` | número | Usado na estimativa de "tempo economizado". |
| `blockedPaths` | lista | Regras de caminho (abaixo). A **primeira** que casar vale. |
| `hideSelectors` | lista | CSS escondido em todo lugar. Texto, ou `{ "kind", "selector" }`. O `kind` liga o seletor à preferência: `reels`, `explore`, `feed` ou `always`. |
| `feedSelectors` | lista de textos | CSS escondido **só** quando o feed inteiro está bloqueado (links para o início). |
| `reelLinkSelectors` | lista de textos | Links para reels avulsos. Escondidos em todo lugar, menos nas conversas (se "reels de amigos" estiver ligado). |
| `feedReelSelectors` | lista de textos | Posts do feed que são reels (aplicados só em `/`). |
| `feedTextMarkers` | lista de textos | Textos exatos que marcam post sugerido/patrocinado e blocos "Sugestões para você". Um por idioma. |
| `searchLinkSelectors` | lista de textos | O link do ícone de busca (clicar vai para `searchPath`). |
| `createSelectors` | lista de textos | O botão "+"/Nova publicação (usado pelo "+" do app de iPhone). |
| `igBarLinks` | lista de textos | Links que existem na barra inferior do Instagram (para o app saber se ela está na tela). |
| `dmReelViewerCSS` | texto CSS | CSS extra do visualizador de reels dentro da conversa. |
| `extraCSS` | texto CSS | Ajustes cosméticos. O `<html>` recebe `data-instalite-path="/caminho/"` para mirar uma página. |

## `blockedPaths`

```json
{ "id": "friend-reel", "pattern": "^/([^/]+/)?reel/[^/]+", "kind": "reels", "allowFrom": "^/direct/" }
```

- `id`: nome (aparece nos testes e nas mensagens).
- `pattern`: regex no caminho da URL. Comece com `^`. Só recursos comuns a Swift
  (NSRegularExpression) e JavaScript; o validador recusa os que diferem.
- `kind`: `reels` | `explore` | `feed` | `always` — qual interruptor liga a regra.
- `redirect` (opcional): destino próprio em vez de `redirectPath`.
- `count` (opcional, padrão `true`): conta nas estatísticas?
- `allowFrom` (opcional): regex no caminho da página **anterior**. Se casar (e "reels
  de amigos" estiver ligado), a página passa. É assim que o reel enviado no Direct toca.
  Depois de aberto, o ID fica guardado; outro `/reel/<ID>` volta para a conversa.

## Onde cada coisa é aplicada

| | Extensão | iPhone |
|---|---|---|
| CSS (`hideSelectors` etc.) | `early.js` em `document_start` | `early.js` em `.atDocumentStart` |
| Redirecionamento em navegação interna (SPA) | `blocker.js` | `blocker.js` (`.atDocumentEnd`) |
| Redirecionamento em carregamento completo | `blocker.js` | `decidePolicyFor` (Swift) + `blocker.js` |
