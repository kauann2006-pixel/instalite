# Formato do `shared/rules.json` (versão 2: várias redes)

Um arquivo só para a extensão e o app de iPhone. Cada rede (Instagram, Facebook, X)
fica em `sites`; o script descobre qual usar pelo endereço da página (`hosts`).

```jsonc
{
  "version": 2,                    // aumente a cada mudança: só versão MAIOR é aceita
  "minutesPerBlockedVisit": 2,     // estimativa de "tempo economizado"
  "siteOrder": ["instagram", "facebook", "x"],   // ordem na tela de escolha do app
  "common": {                      // vale para todas as redes
    "appLinkSelectors": [...],     // links para o app/App Store (escondidos)
    "promptContainerSelectors": [...], // onde procurar pop-ups ([role="dialog"]...)
    "appPromptMarkers": [...],     // textos de pop-up "abra o app" (minúsculas, trecho)
    "appButtonTexts": [...],       // botões "Abrir o app" soltos (minúsculas, texto exato)
    "dismissTexts": [...],         // reservado (o Calmo não clica em botões, só esconde)
    "appStoreIds": [...]           // apps oficiais na App Store: links nunca abrem (iPhone)
  },
  "sites": {
    "instagram": {
      "name": "Instagram",
      "hosts": ["instagram.com"],  // inclui subdomínios (www., m.)
      "origin": "https://www.instagram.com",   // onde o app abre a rede
      "startPath": "/direct/inbox/",            // primeira página no app
      "redirectPath": "/direct/inbox/",         // para onde vai o que é bloqueado
      "searchPath": "/explore/search/",
      "activityPath": "/accounts/activity/", "activityIcon": "heart", // botão do topo no app
      "outLinkHosts": ["l.instagram.com"],     // redirecionador de links externos (?u=)
      "reelIdPattern": "^/(?:[^/]+/)?reel/([^/?#]+)", // grupo 1 = id do reel
      "dmPathPrefix": "/direct/",               // conversas (reels de amigos ficam liberados aqui)
      "feedPaths": ["/"],                       // onde o feed aparece
      "postSelectors": ["article"],             // cada post do feed
      "blockedPaths": [...], "hideSelectors": [...], "feedSelectors": [...],
      "reelLinkSelectors": [...], "feedReelSelectors": [...], "feedTextMarkers": [...],
      "shortcuts": [ { "id": "messages", "title": "Mensagens", "icon": "paperplane", "path": "/direct/inbox/" } ]
    },
    "facebook": { ... },
    "x": { ..., "preferTab": { "paths": ["/home"], "setting": "xFollowing",
                               "preferTexts": ["seguindo", ...], "hideTexts": ["para você", ...] } }
  }
}
```

## `blockedPaths`

```json
{ "id": "friend-reel", "pattern": "^/([^/]+/)?reel/[^/]+", "kind": "reels", "allowFrom": "^/direct/" }
```

- `pattern`: regex no **caminho** da URL (sem domínio). Sempre comece com `^`.
  Use só regex simples (sem `(?<nome>)`, `\p{}`, `(?i)`): o iPhone usa o motor do
  Swift e o validador recusa o que não é igual nos dois.
- `kind`: `reels`, `explore`, `feed` (só com "bloquear o feed"), `suggested`, `prompts`
  ou `always`. Cada tipo é ligado por um interruptor.
- `allowFrom` (opcional): se a página anterior casar, a página passa (reel ou vídeo de
  amigo aberto numa conversa).
- `redirect` (opcional): destino próprio; senão vai para `redirectPath` do site.
- `count: false`: não conta nas estatísticas.

## `hideSelectors`

`"seletor"` ou `{ "kind": "reels", "selector": "..." }`. Só `href`, `aria-label`,
`role`, `data-testid` e outros atributos estáveis — **nunca classes** (o validador recusa).

## Onde cada coisa é aplicada

| Campo | Extensão | iPhone |
|---|---|---|
| `blockedPaths` | script da página | script + nativo (`decidePolicyFor`) |
| seletores, textos, pop-ups, `preferTab` | script da página | script da página |
| `origin`, `startPath`, `shortcuts`, `activityPath`, `appStoreIds` | — | nativo |

Depois de editar: `npm run sync` e `npm test`.
