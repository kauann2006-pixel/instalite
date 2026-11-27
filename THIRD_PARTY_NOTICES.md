# Avisos de terceiros

## Unreel

O InstaLite usa a arquitetura do projeto [Unreel](https://github.com/leeohwang/Unreel)
e adapta trechos do código dele:

- `shared/blocker.js`: trava do visualizador de reels no Direct, detecção da barra
  inferior do Instagram, navegação pelo roteador da página, descoberta do próprio perfil,
  toque sintético no botão de criar.
- `ios/App/Web/BrowserView.swift`, `WebNavigator.swift`, `Views/RootView.swift`,
  `Views/TabBar.swift`, `Stats/StatsStore.swift`, `Views/StatsView.swift`:
  estrutura do web view, política de navegação, barra nativa e estatísticas.
- `ios/ScreenTime/`: bloqueio do app oficial com FamilyControls/ManagedSettings.

Licença do Unreel:

```
MIT License

Copyright (c) 2026 Leo Li

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Marcas

O InstaLite / Calmo não é afiliado, endossado nem patrocinado pelo Instagram ou pela
Meta. Instagram é marca registrada da Meta Platforms, Inc.
