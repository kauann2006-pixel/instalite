// Popup: um interruptor por regra (chrome.storage.sync, efeito imediato nas abas
// abertas) + tempo, bloqueios e pop-ups de hoje.
(function () {
  'use strict';
  var DEFAULTS = globalThis.INSTALITE_DEFAULT_SETTINGS;
  var BUNDLED = globalThis.__instaliteDefaultRules;

  var GROUPS = [
    { title: 'Redes', toggles: [
      { key: 'siteInstagram', title: 'Instagram', hint: 'instagram.com' },
      { key: 'siteFacebook', title: 'Facebook', hint: 'facebook.com' },
      { key: 'siteX', title: 'X (Twitter)', hint: 'x.com' }
    ] },
    { title: 'Bloqueios', toggles: [
      { key: 'blockReels', title: 'Bloquear Reels', hint: 'Reels do Instagram e do Facebook, e links para reels' },
      { key: 'blockExplore', title: 'Bloquear Explorar', hint: 'Explorar (Instagram), Watch/Vídeo (Facebook), Em alta (X)' },
      { key: 'searchDirect', title: 'Busca direta', hint: 'Instagram: o ícone de busca abre só a busca', needs: 'blockExplore' },
      { key: 'allowDmReels', title: 'Reels enviados por amigos', hint: 'Assistir o reel da conversa; rolar volta ao chat', needs: 'blockReels' },
      { key: 'hideSuggested', title: 'Sem sugestões e anúncios', hint: 'Sugestões, "quem seguir" e patrocinados no feed', feed: true },
      { key: 'hideFeedReels', title: 'Sem reels no feed', hint: 'Esconde posts que são reels', feed: true },
      { key: 'xFollowing', title: 'X: só "Seguindo"', hint: 'Abre em "Seguindo" e esconde "Para você"', feed: true },
      { key: 'blockFeed', title: 'Bloquear o feed inteiro', hint: 'A página inicial vai para mensagens/notificações' },
      { key: 'blockAppPrompts', title: 'Sem pop-ups "abra o app"', hint: 'Fecha os avisos para baixar ou abrir o app' }
    ] },
    { title: 'Hábitos', toggles: [
      { key: 'grayscale', title: 'Modo cinza', hint: 'Sem cores, a rolagem perde a graça' },
      { key: 'pauseAutoplay', title: 'Vídeo só com toque', hint: 'Nenhum vídeo começa sozinho (stories continuam)' }
    ] }
  ];

  var SITE_NAMES = { instagram: 'Instagram', facebook: 'Facebook', x: 'X' };

  var settings = Object.assign({}, DEFAULTS);
  var box = document.getElementById('toggles');

  function row(t) {
    var el = document.createElement('label');
    el.className = 'row';
    if ((t.needs && !settings[t.needs]) || (t.feed && settings.blockFeed)) el.classList.add('disabled');

    var text = document.createElement('div');
    text.textContent = t.title;
    var small = document.createElement('small');
    small.textContent = t.hint;
    text.appendChild(small);

    var sw = document.createElement('span');
    sw.className = 'switch';
    var input = document.createElement('input');
    input.type = 'checkbox';
    input.role = 'switch';
    input.checked = !!settings[t.key];
    input.setAttribute('aria-label', t.title);
    input.addEventListener('change', function () {
      settings[t.key] = input.checked;
      chrome.storage.sync.set({ settings: settings });
      render();
    });
    sw.appendChild(input);
    sw.appendChild(document.createElement('span'));

    el.appendChild(text);
    el.appendChild(sw);
    return el;
  }

  function render() {
    box.textContent = '';
    GROUPS.forEach(function (g) {
      var h = document.createElement('h2');
      h.className = 'group';
      h.textContent = g.title;
      box.appendChild(h);
      g.toggles.forEach(function (t) { box.appendChild(row(t)); });
    });
  }

  function dayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function minutesText(seconds) {
    var m = Math.floor(seconds / 60);
    if (m < 60) return m + ' min';
    return Math.floor(m / 60) + ' h ' + (m % 60) + ' min';
  }

  function agoText(ts) {
    if (!ts) return 'nunca verificadas';
    var min = Math.round((Date.now() - ts) / 60000);
    return min < 1 ? 'verificadas agora' : 'verificadas há ' + (min < 60 ? min + ' min' : Math.round(min / 60) + ' h');
  }

  function showStats() {
    chrome.storage.local.get(['stats', 'remoteRules', 'rulesCheckedAt', 'rulesError'], function (s) {
      var today = (s.stats || {})[dayKey()] || { seconds: 0, blocks: 0 };
      document.getElementById('time').textContent = minutesText(today.seconds);
      document.getElementById('blocks').textContent = String(today.blocks + (today.prompts || 0));
      var parts = Object.keys(today.sites || {})
        .filter(function (k) { return SITE_NAMES[k] && today.sites[k] >= 60; })
        .map(function (k) { return SITE_NAMES[k] + ' ' + minutesText(today.sites[k]); });
      document.getElementById('bysite').textContent = parts.length
        ? parts.join(' · ') + (today.prompts ? ' · ' + today.prompts + ' pop-ups' : '')
        : (today.prompts ? today.prompts + ' pop-ups bloqueados' : '');
      var remote = s.remoteRules;
      var v = remote && remote.version > BUNDLED.version ? remote.version : BUNDLED.version;
      document.getElementById('rules').textContent =
        'Regras v' + v + ' · ' + (s.rulesError ? s.rulesError : agoText(s.rulesCheckedAt));
    });
  }

  chrome.storage.sync.get('settings', function (s) {
    settings = Object.assign({}, DEFAULTS, s.settings || {});
    render();
  });
  showStats();
  chrome.storage.onChanged.addListener(showStats);

  document.getElementById('refresh').addEventListener('click', function () {
    var btn = this;
    btn.disabled = true;
    btn.textContent = 'Verificando…';
    chrome.runtime.sendMessage({ type: 'refreshRules' }, function (r) {
      btn.disabled = false;
      btn.textContent = 'Verificar agora';
      if (r && r.error) document.getElementById('rules').textContent = r.error;
      else showStats();
    });
  });
})();
