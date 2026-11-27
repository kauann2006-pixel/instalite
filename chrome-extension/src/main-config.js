// Mundo MAIN, document_start: o CSS precisa de uma configuração JÁ, antes de
// chrome.storage responder (que é assíncrono). Usa a última configuração que a
// ponte (bridge.js) guardou nesta origem, ou as regras embutidas na primeira vez.
// Logo depois a ponte manda a configuração atual e tudo é reaplicado.
(function () {
  var cfg = null;
  try { cfg = JSON.parse(localStorage.getItem('instalite.config') || 'null'); } catch (e) {}
  var bundled = window.__instaliteDefaultRules;
  if (!cfg || typeof cfg !== 'object') cfg = { settings: {} };
  if (bundled && (!cfg.rules || !cfg.rules.sites || (cfg.rules.version | 0) < (bundled.version | 0))) cfg.rules = bundled;
  cfg.platform = 'chrome';
  window.__instaliteConfig = cfg;
})();
