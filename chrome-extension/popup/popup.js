// Popup: um interruptor por regra (chrome.storage.sync, efeito imediato nas abas
// abertas) + tempo e bloqueios de hoje.
(function () {
  'use strict';
  var DEFAULTS = globalThis.INSTALITE_DEFAULT_SETTINGS;
  var BUNDLED = globalThis.__instaliteDefaultRules;

  var TOGGLES = [
    { key: 'blockReels', title: 'Bloquear Reels', hint: 'Aba Reels, reels dos perfis e links para reels' },
    { key: 'blockExplore', title: 'Bloquear Explorar', hint: 'A grade de vídeos e páginas do Explorar' },
    { key: 'searchDirect', title: 'Busca direta', hint: 'O ícone de busca abre só a busca', needs: 'blockExplore' },
    { key: 'allowDmReels', title: 'Reels enviados por amigos', hint: 'Assistir o reel da conversa; rolar volta ao chat', needs: 'blockReels' },
    { key: 'hideSuggested', title: 'Sem sugestões e patrocinados', hint: '"Sugestões para você" e anúncios no feed' },
    { key: 'hideFeedReels', title: 'Sem reels no feed', hint: 'Esconde posts que são reels' },
    { key: 'blockFeed', title: 'Bloquear o feed inteiro', hint: 'A página inicial vai direto para o Direct' }
  ];

  var settings = Object.assign({}, DEFAULTS);
  var box = document.getElementById('toggles');

  function render() {
    box.textContent = '';
    TOGGLES.forEach(function (t) {
      var row = document.createElement('label');
      row.className = 'row';
      var off = t.needs && !settings[t.needs];
      var feedOff = (t.key === 'hideSuggested' || t.key === 'hideFeedReels') && settings.blockFeed;
      if (off || feedOff) row.classList.add('disabled');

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

      row.appendChild(text);
      row.appendChild(sw);
      box.appendChild(row);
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
      document.getElementById('blocks').textContent = String(today.blocks);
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
