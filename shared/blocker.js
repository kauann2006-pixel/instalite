/*!
 * InstaLite — comportamento do bloqueio (igual no Chrome e no iPhone).
 *
 * Precisa de shared/early.js rodando antes (núcleo + CSS precoce).
 * Chrome: content script no mundo MAIN, document_start.
 * iPhone: WKUserScript .atDocumentEnd.
 *
 * O que faz:
 *  1. Redireciona /reels/ e /explore/ (e o feed, se pedido) para /direct/inbox/.
 *  2. O ícone de busca vai direto para /explore/search/.
 *  3. Reel enviado por amigo pode tocar; ir para outro reel volta para a conversa.
 *     Nessa tela, rolagem, swipe e setas ficam travados.
 *  4. No feed, esconde reels, "Sugestões para você" e patrocinados.
 *  5. Instagram é SPA: intercepta history.pushState/replaceState/popstate e usa
 *     MutationObserver (com uma checagem periódica de segurança).
 *  6. Detecta loop de redirecionamento e para com segurança por 1 minuto.
 *
 * Mensagens para a plataforma: iPhone -> webkit.messageHandlers.instalite;
 * Chrome -> evento 'instalite:msg' no document (detail = JSON em texto).
 *
 * Partes adaptadas de Unreel (https://github.com/leeohwang/Unreel), licença MIT,
 * Copyright (c) 2026 Leo Li. Veja THIRD_PARTY_NOTICES.md.
 */
(function () {
  'use strict';
  if (window.__instalite) return;
  var core = window.__instaliteCore;
  if (!core) return; // early.js não rodou

  var LOOP_LIMIT = 6;          // mais que isto ...
  var LOOP_WINDOW_MS = 15000;  // ... dentro desta janela = loop
  var SAFE_MODE_MS = 60000;    // pausa dos redirecionamentos depois de um loop

  var cfg, rules, settings, compiled, pollMs, pollTimer = null;

  var lastPath = null;
  var redirectingTo = null, redirectDeadline = 0;
  var allowFeedUntil = 0, creating = false;

  // ---------- armazenamento da aba (sobrevive a recarregamentos) ----------
  function sget(k) { try { return sessionStorage.getItem('instalite.' + k); } catch (e) { return null; } }
  function sset(k, v) {
    try {
      if (v == null) sessionStorage.removeItem('instalite.' + k);
      else sessionStorage.setItem('instalite.' + k, v);
    } catch (e) {}
  }
  function sjson(k) { try { return JSON.parse(sget(k) || 'null'); } catch (e) { return null; } }

  var lastAllowedPath = sget('lastAllowed');
  var reel = sjson('reel'); // { id, origin }: reel de amigo aberto agora

  function post(msg) {
    try {
      var h = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.instalite;
      if (h) { h.postMessage(msg); return; }
    } catch (e) {}
    // Chrome: o redirecionamento pode descarregar a página antes de a ponte da
    // extensão existir. Contagens vão para uma "caixa de saída" nesta origem, que a
    // ponte esvazia agora ou na próxima página.
    if (msg.type === 'blocked' || msg.type === 'loop') {
      msg.uid = Date.now() + '-' + Math.random().toString(36).slice(2);
      try {
        var box = JSON.parse(localStorage.getItem('instalite.outbox') || '[]');
        box.push(msg);
        localStorage.setItem('instalite.outbox', JSON.stringify(box.slice(-50)));
      } catch (e) {}
    }
    try { document.dispatchEvent(new CustomEvent('instalite:msg', { detail: JSON.stringify(msg) })); } catch (e) {}
  }

  function load(next) {
    cfg = next || window.__instaliteConfig || {};
    rules = core.rulesOf(cfg);
    settings = core.settingsOf(cfg);
    compiled = core.compile(rules);
    pollMs = cfg.pollMs > 0 ? cfg.pollMs : 500;
  }

  function fallbackPath() { return rules.redirectPath || '/direct/inbox/'; }

  // ---------- modo seguro (loop de redirecionamento) ----------
  function inSafeMode() { return Date.now() < +(sget('safeUntil') || 0); }

  function noteRedirect() {
    var now = Date.now(), list = sjson('redirects') || [];
    list = list.filter(function (t) { return now - t < LOOP_WINDOW_MS; });
    list.push(now);
    sset('redirects', JSON.stringify(list));
    if (list.length > LOOP_LIMIT) { enterSafeMode('loop'); return false; }
    return true;
  }

  function enterSafeMode(why) {
    sset('safeUntil', String(Date.now() + SAFE_MODE_MS));
    sset('redirects', null);
    redirectingTo = null;
    post({ type: 'loop', why: why });
    showBanner();
    setTimeout(function () { hideBanner(); lastPath = null; check(); }, SAFE_MODE_MS + 100);
  }

  function showBanner() {
    if (!document.body) { document.addEventListener('DOMContentLoaded', showBanner, { once: true }); return; }
    if (document.getElementById('instalite-banner')) return;
    var box = document.createElement('div');
    box.id = 'instalite-banner';
    box.setAttribute('role', 'status');
    box.textContent = 'Calmo pausou os redirecionamentos por 1 minuto: detectou um loop. ' +
      'Se isso se repetir, o Instagram mudou o site e as regras precisam de ajuste.';
    var close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'Fechar');
    close.textContent = '×';
    close.addEventListener('click', hideBanner);
    box.appendChild(close);
    document.body.appendChild(box);
  }

  function hideBanner() {
    var b = document.getElementById('instalite-banner');
    if (b) b.remove();
  }

  // ---------- regras de caminho ----------
  function feedAllowed() {
    return creating && (Date.now() < allowFeedUntil || !!document.querySelector('[role="dialog"]'));
  }

  function blockedPath(p) {
    var m = core.match(compiled, p, null, settings, false);
    return !!(m && m.blocked);
  }

  function remember(path) {
    lastAllowedPath = path;
    sset('lastAllowed', path);
  }

  function setReelAttr(on) {
    var root = document.documentElement;
    if (!root) return;
    if (on) root.setAttribute('data-instalite-reel', '');
    else root.removeAttribute('data-instalite-reel');
  }

  function check() {
    var path = location.pathname || '/';
    core.markPath();
    if (redirectingTo) {
      if (Date.now() < redirectDeadline) return;
      redirectingTo = null; // location.replace não aconteceu; tenta de novo
    }
    if (path === lastPath) return;
    lastPath = path;
    if (inSafeMode()) { remember(path); return; }

    var id = core.reelId(path);
    if (reel) {
      if (id && id === reel.id) { setReelAttr(true); remember(path); return; }
      // Outro reel depois do reel do amigo = rolou para o próximo: volta à conversa.
      if (id && settings.blockReels) { leaveReel(); return; }
      endReel();
    }

    var m = core.match(compiled, path, lastAllowedPath, settings, feedAllowed());
    if (m && m.blocked) { redirect(path, m.rule); return; }
    if (m && m.exempt && id) {
      reel = { id: id, origin: lastAllowedPath };
      sset('reel', JSON.stringify(reel));
      reelVideo = null; snapStart = null;
      setReelAttr(true);
      post({ type: 'friendReel', id: id });
    }
    remember(path);
  }

  function redirect(path, rule) {
    var target = rule.redirect || fallbackPath();
    // Nunca redirecionar para o mesmo lugar nem para outra página bloqueada.
    if (target === path || blockedPath(target)) target = '/direct/inbox/';
    if (target === path || blockedPath(target)) { enterSafeMode('target-blocked'); return; }
    if (!noteRedirect()) return;
    redirectingTo = target;
    redirectDeadline = Date.now() + 8000;
    post({ type: 'blocked', kind: rule.kind, id: rule.id || null, path: path, count: rule.count !== false });
    location.replace(target);
  }

  function endReel() {
    reel = null;
    sset('reel', null);
    setReelAttr(false);
    reelVideo = null; snapStart = null;
  }

  function leaveReel() {
    var back = (reel && reel.origin) || fallbackPath();
    endReel();
    post({ type: 'blocked', kind: 'reels', id: 'next-reel', path: location.pathname, count: true });
    lastPath = null;
    if (!noteRedirect()) return;
    navigate(back);
  }

  function onFriendReel() { return !!reel && core.reelId(location.pathname) === reel.id; }

  // ---------- trava de rolagem / swipe / setas no reel do amigo ----------
  function isEditable(el) {
    return !!el && el.nodeType === 1 && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  }

  function snaps(el) {
    var s = getComputedStyle(el).scrollSnapType;
    return !!s && s !== 'none';
  }

  // O alvo rola o "trilho" de reels (documento, ou um contêiner com vídeo/snap)?
  // Listas comuns (comentários) continuam rolando.
  function lockedTarget(t) {
    for (var el = t; el && el.nodeType === 1 && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      var oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
        return !!el.querySelector('video') || snaps(el);
      }
    }
    return true;
  }

  function stop(e) {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
  }

  window.addEventListener('wheel', function (e) {
    if (onFriendReel() && lockedTarget(e.target)) stop(e);
  }, { capture: true, passive: false });

  var touchStart = null;
  window.addEventListener('touchstart', function (e) {
    var t = e.touches && e.touches[0];
    touchStart = t ? { x: t.clientX, y: t.clientY } : null;
  }, { capture: true, passive: true });
  window.addEventListener('touchmove', function (e) {
    var t = e.touches && e.touches[0];
    if (!onFriendReel() || !touchStart || !t) return;
    var dy = Math.abs(t.clientY - touchStart.y), dx = Math.abs(t.clientX - touchStart.x);
    if (dy >= dx && dy > 4 && lockedTarget(e.target)) stop(e);
  }, { capture: true, passive: false });

  var LOCK_KEYS = { ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, PageUp: 1, PageDown: 1 };
  window.addEventListener('keydown', function (e) {
    if (onFriendReel() && LOCK_KEYS[e.key] && !isEditable(e.target)) stop(e);
  }, true);

  // O visualizador de reels pode passar para o próximo sem mudar a URL:
  // um segundo vídeo começando, ou um "snap" de meia tela, também voltam à conversa.
  var reelVideo = null, reelVideoSrc = '', snapStart = null;
  document.addEventListener('play', function (e) {
    var v = e.target;
    if (!v || v.tagName !== 'VIDEO' || !onFriendReel()) return;
    var src = v.currentSrc || v.src || '';
    if (!reelVideo) { reelVideo = v; reelVideoSrc = src; return; }
    if (v === reelVideo && (!src || !reelVideoSrc || src === reelVideoSrc)) return;
    try { v.pause(); } catch (err) {}
    leaveReel();
  }, true);
  document.addEventListener('scroll', function (e) {
    if (!onFriendReel()) return;
    var el = e.target === document ? document.scrollingElement : e.target;
    if (!el || el.nodeType !== 1 || !snaps(el)) return;
    if (!snapStart || snapStart.el !== el) { snapStart = { el: el, top: el.scrollTop, left: el.scrollLeft }; return; }
    var moved = Math.max(Math.abs(el.scrollTop - snapStart.top), Math.abs(el.scrollLeft - snapStart.left));
    if (moved > Math.min(el.clientHeight, innerHeight) * 0.5) leaveReel();
  }, true);

  // Visualizador de reel dentro da conversa (URL continua /direct/t/...): trava o
  // trilho no reel compartilhado e pausa os reels sugeridos que vêm depois.
  var dmSnapStart = typeof WeakMap === 'function' ? new WeakMap() : null, dmBlockedAt = 0;
  document.addEventListener('scroll', function (e) {
    if (!settings.blockReels || !settings.allowDmReels || !dmSnapStart) return;
    if (location.pathname.indexOf('/direct/') !== 0) return;
    var el = e.target;
    if (!el || el.nodeType !== 1 || !el.querySelector('video') || !snaps(el)) return;
    if (/^x\b|inline/.test(getComputedStyle(el).scrollSnapType)) return;
    var item = el.querySelector('[data-reel-type="reshared"]'), home;
    if (item) home = item.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
    else {
      if (!dmSnapStart.has(el)) dmSnapStart.set(el, el.scrollTop);
      home = dmSnapStart.get(el);
    }
    if (Math.abs(el.scrollTop - home) <= el.clientHeight * 0.5) return;
    el.scrollTop = home;
    var vids = el.querySelectorAll('video');
    for (var i = 0; i < vids.length; i++) {
      if (!item || !item.contains(vids[i])) { try { vids[i].pause(); } catch (err) {} }
    }
    var now = Date.now();
    if (now - dmBlockedAt > 2000) { dmBlockedAt = now; post({ type: 'blocked', kind: 'reels', id: 'dm-viewer', count: true }); }
  }, true);
  document.addEventListener('play', function (e) {
    var v = e.target;
    if (!settings.blockReels || !settings.allowDmReels || !v || v.tagName !== 'VIDEO') return;
    if (location.pathname.indexOf('/direct/') !== 0) return;
    var holder = v.closest && v.closest('[data-reel-type]');
    if (holder && holder.getAttribute('data-reel-type') !== 'reshared') { try { v.pause(); } catch (err) {} }
  }, true);

  // ---------- busca direta ----------
  function closestAny(el, sels) {
    if (!el || !el.closest) return null;
    for (var i = 0; i < sels.length; i++) {
      try { var hit = el.closest(sels[i]); if (hit) return hit; } catch (e) {}
    }
    return null;
  }

  document.addEventListener('click', function (e) {
    if (!settings.searchDirect || !settings.blockExplore) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = closestAny(e.target, rules.searchLinkSelectors || []);
    if (!a) return;
    stop(e);
    navigate(rules.searchPath || '/explore/search/');
  }, true);

  // ---------- feed: sugestões, patrocinados ----------
  function unhideMarked() {
    var hidden = document.querySelectorAll('[data-instalite-hidden]');
    for (var i = 0; i < hidden.length; i++) {
      hidden[i].style.removeProperty('display');
      hidden[i].removeAttribute('data-instalite-hidden');
    }
    var seen = document.querySelectorAll('[data-instalite-seen]');
    for (var j = 0; j < seen.length; j++) seen[j].removeAttribute('data-instalite-seen');
  }

  function hideEl(el, why) {
    el.setAttribute('data-instalite-hidden', why);
    el.style.setProperty('display', 'none', 'important');
  }

  function isMarker(el, markers) {
    return el.childElementCount === 0 && markers.indexOf((el.textContent || '').trim()) !== -1;
  }

  var lastMarkScan = 0;
  function hideMarkedPosts() {
    if (!settings.hideSuggested || settings.blockFeed || location.pathname !== '/') return;
    var markers = rules.feedTextMarkers || [];
    if (!markers.length) return;
    var now = Date.now();
    if (now - lastMarkScan < 250) { scheduleSoon(); return; }
    lastMarkScan = now;

    // Posts sugeridos/patrocinados: o Instagram só os marca com texto.
    var posts = document.querySelectorAll('article:not([data-instalite-seen])');
    for (var i = 0; i < posts.length; i++) {
      var p = posts[i], leaves = p.querySelectorAll('span, a, h2, h3, h4');
      for (var j = 0; j < leaves.length; j++) {
        if (isMarker(leaves[j], markers)) { hideEl(p, 'suggested'); break; }
      }
      // O Instagram preenche o post depois de criá-lo: só marca como visto quando carregou.
      if (leaves.length > 3) p.setAttribute('data-instalite-seen', '');
    }

    // Blocos "Sugestões para você" (contas, reels sugeridos) fora dos posts:
    // sobe a partir do título até o maior bloco que não contém posts.
    var main = document.querySelector('main');
    if (!main) return;
    var heads = main.querySelectorAll('h2, h3, h4, span');
    for (var k = 0; k < heads.length; k++) {
      var h = heads[k];
      if (!isMarker(h, markers) || (h.closest && h.closest('article'))) continue;
      var block = h;
      while (block.parentElement && block.parentElement !== main && !block.parentElement.querySelector('article')) {
        block = block.parentElement;
      }
      if (block !== main && !block.hasAttribute('data-instalite-hidden')) hideEl(block, 'suggested-block');
    }
  }

  // ---------- barra inferior do Instagram (só iPhone) ----------
  // O app nativo mostra a própria barra onde o Instagram não mostra (inbox, conversas).
  function igBarOnScreen() {
    var sels = rules.igBarLinks || [];
    if (!sels.length || !document.body) return false;
    var links;
    try { links = document.querySelectorAll(sels.join(',')); } catch (e) { return false; }
    for (var i = 0; i < links.length; i++) {
      if (!links[i].getClientRects().length) continue;
      for (var el = links[i].parentElement; el && el !== document.body; el = el.parentElement) {
        if (getComputedStyle(el).position !== 'fixed') continue;
        var r = el.getBoundingClientRect();
        if (r.height > 0 && r.height <= 120 && r.bottom >= innerHeight - 4) return true;
        break;
      }
    }
    return false;
  }
  var igBarReported = null, igBarGoneTimer = null;
  function reportIgBar() {
    if (cfg.platform !== 'ios') return;
    if (igBarOnScreen()) {
      clearTimeout(igBarGoneTimer); igBarGoneTimer = null;
      if (igBarReported !== true) { igBarReported = true; post({ type: 'igBar', visible: true }); }
    } else if (igBarReported !== false && !igBarGoneTimer) {
      igBarGoneTimer = setTimeout(function () {
        igBarGoneTimer = null;
        if (!igBarOnScreen()) { igBarReported = false; post({ type: 'igBar', visible: false }); }
      }, 600);
    }
  }

  // ---------- navegação rápida (sem recarregar o site inteiro) ----------
  function navigate(path) {
    if (location.pathname === path) return 'same';
    var link = null;
    try { link = document.querySelector('a[href="' + String(path).replace(/["\\]/g, '') + '"]'); } catch (e) {}
    if (link) { link.click(); return 'spa'; }
    // Sem link na página: o roteador do Instagram escuta popstate.
    try {
      history.pushState({}, '', path);
      var changed = false;
      var mo = new MutationObserver(function () { changed = true; mo.disconnect(); });
      mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
      dispatchEvent(new PopStateEvent('popstate', { state: {} }));
      setTimeout(function () {
        mo.disconnect();
        if (!changed) location.assign(path);
      }, 3000);
      return 'spa-pop';
    } catch (e) {
      location.assign(path);
      return 'load';
    }
  }

  // Perfil do próprio usuário (o site não tem "/me"). O HTML traz os dados de quem
  // está logado: o "username" mais perto do id do cookie ds_user_id é o dele.
  function ownUsername() {
    var uid = (document.cookie.match(/(?:^|;\s*)ds_user_id=(\d+)/) || [])[1];
    if (uid) {
      var html = document.documentElement.innerHTML;
      var ids = [], m, re = new RegExp('"id":"' + uid + '"', 'g');
      while ((m = re.exec(html))) ids.push(m.index);
      var best = null, bestDist = 2000, ure = /"username":"([A-Za-z0-9._]{1,30})"/g;
      while ((m = ure.exec(html))) {
        for (var i = 0; i < ids.length; i++) {
          var d = Math.abs(ids[i] - m.index);
          if (d < bestDist) { bestDist = d; best = m[1]; }
        }
      }
      if (best) return best;
    }
    return null;
  }

  function goProfile() {
    var name = null;
    try { name = ownUsername(); } catch (e) {}
    return navigate(name ? '/' + encodeURIComponent(name) + '/' : '/accounts/edit/');
  }

  // ---------- "+" (postar) no iPhone ----------
  // No site móvel o "+" só existe no topo do feed. Com o feed bloqueado, libera o
  // feed por alguns segundos (escondido), toca no "+" e deixa o Instagram seguir.
  function tap(el) {
    var r = el.getBoundingClientRect();
    var o = { bubbles: true, cancelable: true, composed: true, view: window, button: 0, buttons: 1,
      clientX: r.left + r.width / 2, clientY: r.top + r.height / 2,
      pointerId: 1, pointerType: 'touch', isPrimary: true };
    var Ptr = window.PointerEvent || MouseEvent;
    el.dispatchEvent(new Ptr('pointerdown', o));
    el.dispatchEvent(new MouseEvent('mousedown', o));
    o.buttons = 0;
    el.dispatchEvent(new Ptr('pointerup', o));
    el.dispatchEvent(new MouseEvent('mouseup', o));
    el.dispatchEvent(new MouseEvent('click', o));
  }

  function createButton() {
    var sels = rules.createSelectors || [];
    for (var i = 0; i < sels.length; i++) {
      try { var el = document.querySelector(sels[i]); if (el) return el; } catch (e) {}
    }
    return null;
  }

  function setCreating(on) {
    creating = on;
    var root = document.documentElement;
    if (on) root.setAttribute('data-instalite-creating', '');
    else root.removeAttribute('data-instalite-creating');
  }

  function openCreate() {
    var direct = createButton();
    if (direct) { tap(direct); return 'opened'; }
    setCreating(true);
    allowFeedUntil = Date.now() + 15000;
    lastPath = null;
    navigate('/');
    var tapped = false;
    function finish(ok) {
      setCreating(false);
      allowFeedUntil = 0;
      post({ type: 'create', ok: ok });
      lastPath = null;
      check();
    }
    (function poll() {
      // Saiu do feed depois do toque = o editor do Instagram abriu (ou o usuário foi embora).
      if (tapped && location.pathname !== '/') return finish(true);
      if (!tapped) {
        var b = createButton();
        if (b) {
          tapped = true;
          // Tempo para escolher Post/Story e a foto no seletor do iPhone.
          allowFeedUntil = Date.now() + 60000;
          setTimeout(function () { tap(b); }, 600);
        }
      }
      if (Date.now() < allowFeedUntil || (tapped && document.querySelector('[role="dialog"]'))) {
        setTimeout(poll, 250);
        return;
      }
      finish(false);
    })();
    return 'started';
  }

  // ---------- SPA: history + MutationObserver ----------
  ['pushState', 'replaceState'].forEach(function (name) {
    var original = history[name];
    if (typeof original !== 'function') return;
    history[name] = function () {
      var result = original.apply(this, arguments);
      setTimeout(check, 0);
      return result;
    };
  });
  window.addEventListener('popstate', function () { check(); });

  var queued = false;
  function work() {
    queued = false;
    core.ensureStyle();
    core.markPath();
    hideMarkedPosts();
    reportIgBar();
  }
  function schedule() {
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || setTimeout)(work);
  }
  var soonTimer = null;
  function scheduleSoon() {
    if (soonTimer) return;
    soonTimer = setTimeout(function () { soonTimer = null; schedule(); }, 260);
  }

  new MutationObserver(schedule).observe(document, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', function () { core.applyCSS(cfg); schedule(); });

  function restartPoll() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(function () { check(); schedule(); }, pollMs);
  }

  function configure(next) {
    var hadSuggested = settings && settings.hideSuggested && !settings.blockFeed;
    load(next);
    window.__instaliteConfig = cfg;
    core.applyCSS(cfg);
    if (hadSuggested && (!settings.hideSuggested || settings.blockFeed)) unhideMarked();
    if (!settings.blockReels) endReel();
    lastPath = null;
    restartPoll();
    check();
    schedule();
  }

  // Chrome: a ponte da extensão manda a configuração por evento.
  document.addEventListener('instalite:config', function (e) {
    try { configure(JSON.parse(e.detail)); } catch (err) {}
  });

  window.__instalite = {
    configure: configure,
    navigate: navigate,
    goProfile: goProfile,
    openCreate: openCreate,
    state: function () {
      return { path: location.pathname, reel: reel, lastAllowedPath: lastAllowedPath,
        safeMode: inSafeMode(), settings: settings, rulesVersion: rules.version };
    }
  };

  load(window.__instaliteConfig);
  restartPoll();
  if (inSafeMode()) showBanner();
  check();
  schedule();
  try { document.dispatchEvent(new CustomEvent('instalite:ready')); } catch (e) {}
})();
