/*!
 * InstaLite / Calmo — parte "precoce" do bloqueio.
 *
 * Roda ANTES do site desenhar a página (Chrome: document_start; iPhone:
 * WKUserScript .atDocumentStart). Descobre o site pelo endereço (Instagram,
 * Facebook ou X), monta o CSS a partir de rules.json + preferências e o injeta na
 * hora, para que Reels, Explorar e pop-ups "abra o app" não pisquem na tela.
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
  // (o teste tests/rules.spec.js confere os dois).
  var DEFAULT_SETTINGS = {
    siteInstagram: true,   // Calmo cuida do Instagram
    siteFacebook: true,    // ... do Facebook
    siteX: true,           // ... do X (Twitter)
    blockReels: true,      // Reels (aba, perfis, links) e vídeos curtos do Facebook
    blockExplore: true,    // Explorar do Instagram, Watch/Vídeo do Facebook, Em alta do X
    searchDirect: true,    // Instagram: ícone de busca vai direto para /explore/search/
    allowDmReels: true,    // reel enviado por amigo numa conversa pode tocar
    hideSuggested: true,   // feed: sugestões, "quem seguir" e patrocinados
    hideFeedReels: true,   // feed: posts que são reels
    blockFeed: false,      // bloquear o feed inteiro
    xFollowing: true,      // X: abre em "Seguindo" e esconde "Para você"
    blockAppPrompts: true, // esconde/fecha os pop-ups "abra o app"
    grayscale: false,      // modo cinza (cores apagadas tiram a graça da rolagem)
    pauseAutoplay: false   // vídeo só toca quando você toca nele
  };

  // Sem interruptor: Reels ficam sempre bloqueados (no site e no feed), mesmo que
  // uma preferência antiga diga o contrário.
  var LOCKED_SETTINGS = { blockReels: true, hideFeedReels: true };

  var SITE_SETTING = { instagram: 'siteInstagram', facebook: 'siteFacebook', x: 'siteX' };

  function settingsOf(cfg) {
    var given = (cfg && cfg.settings) || {}, out = {};
    for (var k in DEFAULT_SETTINGS) {
      if (LOCKED_SETTINGS.hasOwnProperty(k)) out[k] = LOCKED_SETTINGS[k];
      else out[k] = typeof given[k] === 'boolean' ? given[k] : DEFAULT_SETTINGS[k];
    }
    return out;
  }

  function validShape(r) {
    return !!r && typeof r === 'object' && !!r.sites && typeof r.sites === 'object';
  }

  // As regras recebidas, ou as embutidas se forem mais novas / se faltarem.
  function rulesOf(cfg) {
    var given = cfg && cfg.rules, bundled = window.__instaliteDefaultRules;
    if (!validShape(given)) return validShape(bundled) ? bundled : { sites: {} };
    if (validShape(bundled) && (bundled.version | 0) > (given.version | 0)) return bundled;
    return given;
  }

  function hostMatches(host, h) {
    host = String(host || '').toLowerCase();
    return host === h || host.slice(-(h.length + 1)) === '.' + h;
  }

  // Qual site (das regras) é este endereço. { id, site } ou { id: null, site: null }.
  function siteOf(rules, host) {
    var sites = (rules && rules.sites) || {};
    for (var id in sites) {
      var hosts = (sites[id] && sites[id].hosts) || [];
      for (var i = 0; i < hosts.length; i++) {
        if (hostMatches(host, hosts[i])) return { id: id, site: sites[id] };
      }
    }
    return { id: null, site: null };
  }

  function siteEnabled(id, s) {
    var key = SITE_SETTING[id];
    return !key || s[key] !== false;
  }

  // Qual preferência liga cada "kind" de regra. Desconhecido = sempre ligado
  // (o lado Swift, PathRules.swift, faz igual).
  function kindEnabled(kind, s) {
    switch (kind) {
      case 'reels': return s.blockReels;
      case 'explore': return s.blockExplore;
      case 'feed': return s.blockFeed;
      case 'suggested': return s.hideSuggested;
      case 'prompts': return s.blockAppPrompts;
      default: return true;
    }
  }

  function compile(site) {
    var out = [];
    ((site && site.blockedPaths) || []).forEach(function (r) {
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
   * A primeira regra que bloqueia `path`. Igual a SiteRules.match em Swift:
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

  // ID de um reel avulso (cada site diz como achar: reelIdPattern).
  var reelReCache = {};
  function reelId(site, path) {
    var src = site && site.reelIdPattern;
    if (!src) return null;
    var re = reelReCache[src];
    if (re === undefined) {
      try { re = new RegExp(src); } catch (e) { re = null; }
      reelReCache[src] = re;
    }
    var m = re && re.exec(path || '');
    return m ? m[1] : null;
  }

  function entryOf(e) {
    if (typeof e === 'string') return { kind: 'always', selector: e };
    if (e && typeof e.selector === 'string') return { kind: e.kind || 'always', selector: e.selector };
    return null;
  }

  function strings(list) {
    return (list || []).filter(function (x) { return typeof x === 'string'; });
  }

  // Seletor CSS que só vale nas páginas do feed deste site.
  function onPaths(paths, sel) {
    var heads = strings(paths).map(function (p) { return 'html[data-instalite-path="' + p.replace(/["\\]/g, '') + '"]'; });
    if (!heads.length) return null;
    return (heads.length === 1 ? heads[0] : ':is(' + heads.join(', ') + ')') + ' ' + sel;
  }

  var BANNER_CSS =
    '#instalite-banner { position: fixed; left: 12px; right: 12px; bottom: 76px; z-index: 2147483647;' +
    ' background: #1f2937; color: #fff; font: 14px/1.35 -apple-system, system-ui, sans-serif;' +
    ' padding: 10px 40px 10px 14px; border-radius: 12px; box-shadow: 0 6px 24px rgba(0,0,0,.3); }\n' +
    '#instalite-banner button { position: absolute; top: 6px; right: 8px; background: none; border: 0;' +
    ' color: #fff; font-size: 18px; cursor: pointer; }';

  function buildCSS(cfg) {
    var r = rulesOf(cfg), s = settingsOf(cfg);
    var info = siteOf(r, location.hostname), site = info.site;
    if (!site || !siteEnabled(info.id, s)) return '';
    var common = r.common || {}, hide = [];
    (site.hideSelectors || []).forEach(function (e) {
      e = entryOf(e);
      if (e && kindEnabled(e.kind, s)) hide.push(e.selector);
    });
    if (s.blockFeed) {
      strings(site.feedSelectors).forEach(function (x) { hide.push(x); });
    } else if (s.hideFeedReels) {
      strings(site.feedReelSelectors).forEach(function (x) {
        var scoped = onPaths(site.feedPaths, x);
        if (scoped) hide.push(scoped);
      });
    }
    if (s.blockReels) {
      var dm = site.dmPathPrefix;
      strings(site.reelLinkSelectors).forEach(function (x) {
        // Reels de amigos: links mantidos dentro das conversas e no próprio reel aberto.
        hide.push(s.allowDmReels && dm
          ? 'html:not([data-instalite-path^="' + dm.replace(/["\\]/g, '') + '"]):not([data-instalite-reel]) ' + x
          : x);
      });
    }
    if (s.blockAppPrompts) {
      strings(common.appLinkSelectors).forEach(function (x) { hide.push(x); });
      hide.push('[data-instalite-prompt]');
    }
    // Uma regra por seletor: se o navegador não entender um, só ele é descartado.
    var css = hide.map(function (x) { return x + ' { display: none !important; }'; }).join('\n');
    if (s.blockReels && s.allowDmReels && typeof site.dmReelViewerCSS === 'string') css += '\n' + site.dmReelViewerCSS;
    // Enquanto o app abre o "+" do Instagram (que fica no feed), o feed não aparece.
    css += '\nhtml[data-instalite-creating] main { visibility: hidden !important; }\n' + BANNER_CSS;
    if (s.grayscale) css += '\nhtml { filter: grayscale(1) !important; }';
    if (typeof site.extraCSS === 'string' && site.extraCSS) css += '\n' + site.extraCSS;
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
    siteOf: siteOf,
    siteEnabled: siteEnabled,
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
