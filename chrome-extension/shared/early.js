/*!
 * InstaLite — parte "precoce" do bloqueio.
 *
 * Roda ANTES do Instagram desenhar a página (Chrome: document_start; iPhone:
 * WKUserScript .atDocumentStart). Monta o CSS a partir de rules.json + preferências
 * e o injeta na hora, para que Reels e Explorar não pisquem na tela.
 *
 * Também guarda o "núcleo" compartilhado (preferências padrão, casamento de
 * caminhos, montagem do CSS), usado por blocker.js nas duas plataformas.
 *
 * Entrada: window.__instaliteConfig = { platform, rules, settings }
 *   (se faltar, usa window.__instaliteDefaultRules e as preferências padrão).
 *
 * Ideias adaptadas de Unreel (https://github.com/leeohwang/Unreel), licença MIT,
 * Copyright (c) 2026 Leo Li. Veja THIRD_PARTY_NOTICES.md.
 */
(function () {
  'use strict';

  if (window.__instaliteCore) {
    window.__instaliteCore.applyCSS(window.__instaliteConfig);
    return;
  }

  // Mantenha igual a chrome-extension/src/defaults.js e ios/App/AppSettings.swift
  // (o teste tests/rules.spec.js confere a extensão).
  var DEFAULT_SETTINGS = {
    blockReels: true,     // /reels/, aba de reels dos perfis, reels avulsos
    blockExplore: true,   // grade do Explorar e páginas /explore/...
    searchDirect: true,   // ícone de busca vai direto para /explore/search/
    allowDmReels: true,   // reel enviado por amigo numa conversa pode tocar
    hideSuggested: true,  // feed: "Sugestões para você" e patrocinados
    hideFeedReels: true,  // feed: posts que são reels
    blockFeed: false      // bloquear o feed inteiro (vai para o Direct)
  };

  function settingsOf(cfg) {
    var given = (cfg && cfg.settings) || {}, out = {};
    for (var k in DEFAULT_SETTINGS) {
      out[k] = typeof given[k] === 'boolean' ? given[k] : DEFAULT_SETTINGS[k];
    }
    return out;
  }

  // As regras recebidas, ou as embutidas se forem mais novas / se faltarem.
  function rulesOf(cfg) {
    var given = cfg && cfg.rules, bundled = window.__instaliteDefaultRules;
    if (!given || typeof given !== 'object' || !Array.isArray(given.blockedPaths)) return bundled || {};
    if (bundled && (bundled.version | 0) > (given.version | 0)) return bundled;
    return given;
  }

  // Qual preferência liga cada "kind" de regra. Desconhecido = sempre ligado
  // (o lado Swift, PathRules.swift, faz igual).
  function kindEnabled(kind, s) {
    switch (kind) {
      case 'reels': return s.blockReels;
      case 'explore': return s.blockExplore;
      case 'feed': return s.blockFeed;
      default: return true;
    }
  }

  function compile(rules) {
    var out = [];
    ((rules && rules.blockedPaths) || []).forEach(function (r) {
      if (!r || typeof r.pattern !== 'string') return;
      try {
        out.push({
          rule: r,
          re: new RegExp(r.pattern),
          allowRe: typeof r.allowFrom === 'string' ? new RegExp(r.allowFrom) : null
        });
      } catch (e) { /* regex inválida: ignorada (os testes pegam antes) */ }
    });
    return out;
  }

  /**
   * A primeira regra que bloqueia `path`. Igual a RulesCore.match em Swift:
   *  - regras de um tipo desligado são puladas;
   *  - uma regra com allowFrom é pulada quando o usuário permite reels de amigos
   *    e a página anterior (fromPath) casa com allowFrom (ex.: veio de /direct/).
   * Retorna { blocked: true, rule } | { blocked: false, exempt: rule } | null.
   */
  function match(compiled, path, fromPath, s, allowFeed) {
    var exempt = null;
    for (var i = 0; i < compiled.length; i++) {
      var c = compiled[i], r = c.rule;
      if (!kindEnabled(r.kind, s)) continue;
      if (r.kind === 'feed' && allowFeed) continue;
      if (!c.re.test(path)) continue;
      if (c.allowRe && s.allowDmReels && fromPath && c.allowRe.test(fromPath)) {
        exempt = exempt || r;
        continue;
      }
      return { blocked: true, rule: r };
    }
    return exempt ? { blocked: false, exempt: exempt } : null;
  }

  // ID de um reel avulso: /reel/ID/ ou /usuario/reel/ID/.
  function reelId(path) {
    var m = /^\/(?:[^/]+\/)?reel\/([^/?#]+)/.exec(path || '');
    return m ? m[1] : null;
  }

  function entryOf(e) {
    if (typeof e === 'string') return { kind: 'always', selector: e };
    if (e && typeof e.selector === 'string') return { kind: e.kind || 'always', selector: e.selector };
    return null;
  }

  var BANNER_CSS =
    '#instalite-banner { position: fixed; left: 12px; right: 12px; bottom: 76px; z-index: 2147483647;' +
    ' background: #1f2937; color: #fff; font: 14px/1.35 -apple-system, system-ui, sans-serif;' +
    ' padding: 10px 40px 10px 14px; border-radius: 12px; box-shadow: 0 6px 24px rgba(0,0,0,.3); }\n' +
    '#instalite-banner button { position: absolute; top: 6px; right: 8px; background: none; border: 0;' +
    ' color: #fff; font-size: 18px; cursor: pointer; }';

  function buildCSS(cfg) {
    var r = rulesOf(cfg), s = settingsOf(cfg), hide = [];
    (r.hideSelectors || []).forEach(function (e) {
      e = entryOf(e);
      if (e && kindEnabled(e.kind, s)) hide.push(e.selector);
    });
    if (s.blockFeed) {
      (r.feedSelectors || []).forEach(function (x) { if (typeof x === 'string') hide.push(x); });
    } else if (s.hideFeedReels) {
      (r.feedReelSelectors || []).forEach(function (x) {
        if (typeof x === 'string') hide.push('html[data-instalite-path="/"] ' + x);
      });
    }
    if (s.blockReels) {
      (r.reelLinkSelectors || []).forEach(function (x) {
        if (typeof x !== 'string') return;
        // Reels de amigos: links mantidos dentro das conversas e no próprio reel aberto.
        hide.push(s.allowDmReels
          ? 'html:not([data-instalite-path^="/direct/"]):not([data-instalite-reel]) ' + x
          : x);
      });
    }
    // Uma regra por seletor: se o navegador não entender um, só ele é descartado.
    var css = hide.map(function (x) { return x + ' { display: none !important; }'; }).join('\n');
    if (s.blockReels && s.allowDmReels && typeof r.dmReelViewerCSS === 'string') css += '\n' + r.dmReelViewerCSS;
    // Enquanto o app abre o "+" do Instagram (que fica no feed), o feed não aparece.
    css += '\nhtml[data-instalite-creating] main { visibility: hidden !important; }\n' + BANNER_CSS;
    if (typeof r.extraCSS === 'string' && r.extraCSS) css += '\n' + r.extraCSS;
    return css;
  }

  var styleEl = null, waitingForRoot = false;

  function ensureStyle() {
    if (!styleEl) return;
    var parent = document.head || document.documentElement;
    if (!parent) {
      // Bem no começo o <html> pode ainda não existir: entra assim que ele aparecer,
      // antes de qualquer conteúdo do <body>.
      if (waitingForRoot) return;
      waitingForRoot = true;
      new MutationObserver(function (_, mo) {
        if (!document.documentElement) return;
        mo.disconnect();
        waitingForRoot = false;
        ensureStyle();
        markPath();
      }).observe(document, { childList: true });
      return;
    }
    if (styleEl.parentNode !== parent) parent.appendChild(styleEl);
  }

  function markPath() {
    var root = document.documentElement, path = location.pathname || '/';
    if (root && root.getAttribute('data-instalite-path') !== path) root.setAttribute('data-instalite-path', path);
  }

  function applyCSS(cfg) {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'instalite-style';
    }
    var text = buildCSS(cfg || window.__instaliteConfig || {});
    if (styleEl.textContent !== text) styleEl.textContent = text;
    ensureStyle();
    markPath();
  }

  window.__instaliteCore = {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    settingsOf: settingsOf,
    rulesOf: rulesOf,
    kindEnabled: kindEnabled,
    compile: compile,
    match: match,
    reelId: reelId,
    buildCSS: buildCSS,
    applyCSS: applyCSS,
    ensureStyle: ensureStyle,
    markPath: markPath
  };

  applyCSS(window.__instaliteConfig);
})();
