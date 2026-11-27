# Como consertar quando o Instagram, o Facebook ou o X mudarem o site

As redes mudam as páginas com frequência. Quase sempre o conserto é editar
**`shared/rules.json`** — sem reinstalar nada: o iPhone e a extensão baixam a versão
nova do GitHub Pages (no máximo uma vez por hora) e usam se a `version` for maior.

## 1. Descubra o que escapou

Anote **a rede**, **o caminho da URL** (o que vem depois de `instagram.com`, `facebook.com` ou `x.com`) e **o que apareceu**.
Cada rede tem a sua parte em `sites` (`sites.instagram`, `sites.facebook`, `sites.x`).

- Um Reel/Explorar abriu? → problema de **caminho** (`blockedPaths`).
- Apareceu um link/ícone que devia sumir? → problema de **seletor** (`hideSelectors`,
  `feedSelectors`, `reelLinkSelectors`).
- Sugestões/patrocinados voltaram ao feed? → **texto** (`feedTextMarkers`) ou
  `feedReelSelectors`.
- A busca abre a grade? → `searchLinkSelectors`.
- O "+" do app não abre o editor? → `createSelectors`.
- Um pop-up "abra o app" escapou? → copie o texto dele (em minúsculas) para
  `common.appPromptMarkers`; o botão de fechar vai em `common.dismissTexts`; um
  botão "Abrir o app" solto vai em `common.appButtonTexts`.
- X abriu em "Para você"? → textos das abas em `sites.x.preferTab`.
- O app mostra "Bloqueios pausados" (loop)? → uma regra está brigando com o site;
  veja o passo 5.

## 2. Inspecione a página no computador

1. Abra a rede no Chrome, logado (`https://www.instagram.com`, `https://m.facebook.com`, `https://x.com`).
2. Para ver o site **como no iPhone**: F12 > ícone de celular (Toggle device toolbar) >
   escolha um iPhone e recarregue.
3. Clique com o botão direito no elemento que escapou > **Inspecionar**.
4. Procure atributos **estáveis**: `href="/reels/"`, `aria-label="Reels"`,
   `role="..."`. **Nunca** use classes como `x1n2onr6` — elas mudam a cada versão.
5. Teste o seletor no Console antes de usar:
   ```js
   document.querySelectorAll('a[href="/reels/"]')
   ```
   Deve achar o elemento certo, e nada além dele.
6. Para checar um caminho: no Console, `location.pathname`.

Dica: desative a extensão para ver a página original enquanto investiga
(`chrome://extensions`).

## 3. Edite `shared/rules.json`

Formato (detalhes em [REGRAS.md](REGRAS.md)):

```jsonc
{
  "version": 3,                          // SEMPRE aumente
  "sites": {
    "instagram": {
      "blockedPaths": [
        { "id": "reels-tab", "pattern": "^/reels(/|$)", "kind": "reels" }
      ],
      "hideSelectors": [
        { "kind": "reels", "selector": "a[href=\"/reels/\"]" }
      ]
    }
  }
}
```

Regras de ouro:
- `pattern` é regex no **caminho** e deve começar com `^`. Use só o básico
  (`^ $ [^/]+ ( | ) ? (?!...)`), que funciona igual em Swift e JavaScript. Nada de
  `(?<nome>...)`, `\p{...}` ou `(?i)`.
- Em JSON, aspas dentro do seletor viram `\"`.
- Prefira **adicionar** um seletor novo a apagar o antigo (o site pode voltar).
- Para textos (`feedTextMarkers`), copie o texto exato, em cada idioma que você usa.

## 4. Teste no computador

```powershell
npm install
npx playwright install chromium
npm run sync
npm test
```

`npm run sync` copia as regras para a extensão; `npm test` valida o arquivo (regex,
seletores sem classes) e roda os testes num Instagram falso. Se mudou um
comportamento, acrescente um caso em `tests/fixtures/path-cases.json` (vale para
JavaScript e Swift).

Para testar no Chrome de verdade: `chrome://extensions` > **Recarregar** a extensão
(ela usa a cópia embutida) e recarregue a aba do Instagram.

## 5. Loop de redirecionamento

Se aparecer o aviso "pausou os redirecionamentos" (ou o alerta no iPhone): mais de 6
redirecionamentos em 15 s. O bloqueio para por 1 minuto para não travar. Causas comuns:
- o destino (`redirectPath`, `redirect`) também casa com alguma regra;
- o Instagram passou a redirecionar uma página permitida (ex.: o Direct) para uma
  bloqueada. Ajuste o `pattern` para não pegar o caminho intermediário.

## 6. Publique

1. Aumente `version`.
2. `git commit` e `git push` para `main`.
3. O workflow **"Publicar regras (Pages)"** valida e publica
   `https://kauann2006-pixel.github.io/instalite/rules.json`.
4. Em até 1 hora (ou na hora: popup > **Verificar agora**; iPhone > Ajustes >
   **Verificar regras agora**) tudo passa a usar a versão nova.

Se o arquivo publicado for inválido, os aparelhos **ignoram** e continuam com a versão
que já tinham (e o workflow nem publica).

## 7. Quando não dá para resolver só com rules.json

Mudanças de comportamento (não de seletor) exigem mexer em `shared/blocker.js`:
- **Extensão**: `npm run sync`, recarregar a extensão. Publicar na Chrome Web Store
  (se for o caso) exige nova versão no `manifest.json`.
- **iPhone**: um push em `shared/` gera um `.ipa` novo (workflow "iOS (.ipa)");
  atualize pelo SideStore.
