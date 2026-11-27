// Ponte da extensão (mundo isolado do content script).
// - Lê preferências (chrome.storage.sync) e regras baixadas (chrome.storage.local)
//   e as entrega ao script de bloqueio (mundo MAIN) por evento. Efeito imediato.
// - Repassa contagens de bloqueio ao service worker.
// - Mede o tempo no Instagram: só conta quando a aba está ativa, visível e com foco.
// Nada sai do seu computador.
(function () {
  'use strict';
  var BUNDLED = globalThis.__instaliteDefaultRules;
  var DEFAULTS = globalThis.INSTALITE_DEFAULT_SETTINGS;
  var current = null;

  // Promessa que resolve quando o service worker confirma; rejeita se não chegou.
  function safeSend(msg) {
    try {
      return Promise.resolve(chrome.runtime.sendMessage(msg));
    } catch (e) { /* extensão recarregada: tenta de novo na próxima página */
      return Promise.reject(e);
    }
  }

  function bestRules(remote) {
    return remote && remote.sites && typeof remote.sites === 'object' && (remote.version | 0) > (BUNDLED.version | 0) ? remote : BUNDLED;
  }

  // Qual site é esta aba (instagram, facebook, x), para o tempo por rede.
  function siteHere() {
    var host = location.hostname.toLowerCase(), sites = (BUNDLED && BUNDLED.sites) || {};
    for (var id in sites) {
      var hosts = sites[id].hosts || [];
      for (var i = 0; i < hosts.length; i++) {
        var h = hosts[i];
        if (host === h || host.slice(-(h.length + 1)) === '.' + h) return id;
      }
    }
    return 'other';
  }
  var SITE = siteHere();

  function send() {
    if (!current) return;
    var text = JSON.stringify(current);
    try { localStorage.setItem('instalite.config', text); } catch (e) {}
    document.dispatchEvent(new CustomEvent('instalite:config', { detail: text }));
  }

  function reload() {
    Promise.all([chrome.storage.sync.get('settings'), chrome.storage.local.get('remoteRules')])
      .then(function (r) {
        current = {
          platform: 'chrome',
          rules: bestRules(r[1].remoteRules),
          settings: Object.assign({}, DEFAULTS, r[0].settings || {})
        };
        send();
      })
      .catch(function () {});
  }

  reload();
  chrome.storage.onChanged.addListener(function (changes, area) {
    if ((area === 'sync' && changes.settings) || (area === 'local' && changes.remoteRules)) reload();
  });
  // O script de bloqueio avisa quando está pronto (caso tenha carregado depois).
  document.addEventListener('instalite:ready', send);

  // Contagens: o script de bloqueio as deixa numa caixa de saída (localStorage),
  // porque o redirecionamento pode acontecer antes desta ponte carregar.
  // Um item só sai da caixa depois que o service worker confirma o recebimento:
  // se a página for descarregada no meio (redirecionamento), a próxima reenvia.
  var draining = false;
  function readOutbox() {
    try { return JSON.parse(localStorage.getItem('instalite.outbox') || '[]'); } catch (e) { return []; }
  }
  function forward(m) {
    if (m && m.type === 'blocked' && m.count) return safeSend({ type: 'blocked', kind: String(m.kind || ''), site: SITE });
    if (m && m.type === 'loop') return safeSend({ type: 'loop' });
    if (m && m.type === 'prompt') return safeSend({ type: 'prompt', site: SITE });
    return Promise.resolve();
  }
  function drainOutbox() {
    if (draining) return;
    var box = readOutbox();
    if (!box.length) return;
    draining = true;
    var sent = box.map(function (m) { return m && m.uid; });
    Promise.all(box.map(forward)).then(function () {
      var rest = readOutbox().filter(function (m) { return sent.indexOf(m && m.uid) === -1; });
      try {
        if (rest.length) localStorage.setItem('instalite.outbox', JSON.stringify(rest));
        else localStorage.removeItem('instalite.outbox');
      } catch (e) {}
      draining = false;
      if (rest.length) drainOutbox();
    }, function () { draining = false; });
  }
  drainOutbox();
  document.addEventListener('instalite:msg', drainOutbox);

  // ---------- tempo gasto hoje ----------
  var pending = 0;
  function flush() {
    if (!pending) return;
    var n = pending;
    pending = 0;
    safeSend({ type: 'usage', seconds: n, site: SITE }).catch(function () {});
  }
  setInterval(function () {
    if (document.visibilityState === 'visible' && document.hasFocus()) pending++;
    if (pending >= 15) flush();
  }, 1000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') flush();
  });
  window.addEventListener('pagehide', flush);
  window.addEventListener('blur', flush);
})();
