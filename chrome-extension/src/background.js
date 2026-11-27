// Service worker da extensão.
// - Baixa rules.json do GitHub Pages no máximo 1x por hora e só guarda se a
//   "version" for maior que a atual (e o arquivo for válido).
// - Soma tempo e bloqueios do dia (chrome.storage.local). Sem analytics.
importScripts('/shared/rules.js', '/src/config.js', '/src/defaults.js');

var BUNDLED = globalThis.__instaliteDefaultRules;
var HOUR_MS = (globalThis.INSTALITE_RULES_INTERVAL_MIN || 60) * 60 * 1000;
var KINDS = { reels: 1, explore: 1, feed: 1, suggested: 1, prompts: 1, always: 1 };

function dayKey(d) {
  d = d || new Date();
  var m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + m + '-' + day;
}

// Mesma checagem de scripts/validate-rules.mjs (o essencial).
function validRules(r) {
  if (!r || typeof r !== 'object' || !Number.isInteger(r.version) || r.version < 1) return false;
  if (!r.sites || typeof r.sites !== 'object' || !Object.keys(r.sites).length) return false;
  return Object.keys(r.sites).every(function (id) {
    var s = r.sites[id];
    if (!s || !Array.isArray(s.hosts) || !s.hosts.length || !Array.isArray(s.blockedPaths)) return false;
    if (!Array.isArray(s.hideSelectors) || !Array.isArray(s.feedSelectors)) return false;
    return s.blockedPaths.every(function (p) {
      if (!p || typeof p.pattern !== 'string' || !KINDS[p.kind]) return false;
      try {
        new RegExp(p.pattern);
        if (p.allowFrom !== undefined) new RegExp(p.allowFrom);
      } catch (e) { return false; }
      return true;
    });
  });
}

async function currentVersion() {
  var s = await chrome.storage.local.get('remoteRules');
  var remote = s.remoteRules;
  return Math.max(BUNDLED.version | 0, remote ? remote.version | 0 : 0);
}

async function fetchRules(force) {
  var s = await chrome.storage.local.get('rulesCheckedAt');
  var now = Date.now();
  if (!force && s.rulesCheckedAt && now - s.rulesCheckedAt < HOUR_MS) return { skipped: true };
  await chrome.storage.local.set({ rulesCheckedAt: now });
  var url = globalThis.INSTALITE_RULES_URL;
  if (!url || url.indexOf('SEU-USUARIO') !== -1) return { error: 'Endereço das regras não configurado (src/config.js).' };
  try {
    var res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return { error: 'HTTP ' + res.status };
    var rules = await res.json();
    if (!validRules(rules)) {
      await chrome.storage.local.set({ rulesError: 'Arquivo baixado inválido (v' + (rules && rules.version) + ')' });
      return { error: 'Arquivo de regras inválido' };
    }
    var have = await currentVersion();
    if (rules.version <= have) { await chrome.storage.local.remove('rulesError'); return { upToDate: true, version: have }; }
    await chrome.storage.local.set({ remoteRules: rules });
    await chrome.storage.local.remove('rulesError');
    return { updated: true, version: rules.version };
  } catch (e) {
    return { error: String(e && e.message || e) };
  }
}

// Gravações em fila: duas mensagens seguidas não se sobrescrevem.
var queue = Promise.resolve();
function updateToday(change) {
  queue = queue.then(async function () {
    var s = await chrome.storage.local.get('stats');
    var stats = s.stats || {}, key = dayKey();
    var day = stats[key] || { seconds: 0, blocks: 0, reels: 0, explore: 0, loops: 0 };
    day.prompts = day.prompts || 0;
    day.sites = day.sites || {};
    change(day);
    stats[key] = day;
    // Guarda só os últimos 30 dias.
    var keys = Object.keys(stats).sort();
    while (keys.length > 30) delete stats[keys.shift()];
    await chrome.storage.local.set({ stats: stats });
  }).catch(function () {});
  return queue;
}

chrome.runtime.onMessage.addListener(function (msg, sender, reply) {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'usage') {
    var n = Math.max(0, Math.min(120, msg.seconds | 0));
    var site = /^[a-z]{1,20}$/.test(msg.site || '') ? msg.site : 'other';
    updateToday(function (d) {
      d.seconds += n;
      d.sites[site] = (d.sites[site] || 0) + n;
    });
  } else if (msg.type === 'prompt') {
    updateToday(function (d) { d.prompts += 1; });
  } else if (msg.type === 'blocked') {
    updateToday(function (d) {
      d.blocks += 1;
      if (msg.kind === 'reels') d.reels += 1;
      if (msg.kind === 'explore') d.explore += 1;
    });
  } else if (msg.type === 'loop') {
    updateToday(function (d) { d.loops += 1; });
  } else if (msg.type === 'refreshRules') {
    fetchRules(true).then(reply);
    return true; // resposta assíncrona
  }
  // Confirmação: a ponte só tira o item da caixa de saída depois disto.
  reply({ ok: true });
});

function ensureAlarm() {
  chrome.alarms.get('rules', function (a) {
    if (!a) chrome.alarms.create('rules', { periodInMinutes: globalThis.INSTALITE_RULES_INTERVAL_MIN || 60, delayInMinutes: 1 });
  });
}

chrome.runtime.onInstalled.addListener(async function () {
  var s = await chrome.storage.sync.get('settings');
  if (!s.settings) await chrome.storage.sync.set({ settings: Object.assign({}, globalThis.INSTALITE_DEFAULT_SETTINGS) });
  ensureAlarm();
  fetchRules(false);
});
chrome.runtime.onStartup.addListener(function () { ensureAlarm(); fetchRules(false); });
chrome.alarms.onAlarm.addListener(function (a) { if (a.name === 'rules') fetchRules(false); });
