// Validação de rules.json (formato 2: vários sites), usada por sync-shared.mjs,
// make-site.mjs e pelos testes. A extensão (background.js) e o iPhone
// (PathRules.swift) fazem a mesma checagem antes de aceitar uma versão baixada.

const KINDS = new Set(['reels', 'explore', 'feed', 'suggested', 'prompts', 'always']);

// Recursos de regex que o JavaScript aceita mas o NSRegularExpression (ICU) do Swift
// interpreta diferente, ou vice-versa. Mantenha os padrões simples.
const NOT_PORTABLE = [
  [/\(\?<[A-Za-z]/, 'grupo nomeado (?<nome>...)'],
  [/\\[pP]\{/, 'classe Unicode \\p{...}'],
  [/\\k</, 'referência nomeada \\k<...>'],
  [/\[\^?\]/, 'classe vazia [] ou [^]'],
  [/\(\?[imsx-]+[):]/, 'flags embutidas (?i)'],
  [/\$\{/, 'interpolação ${'],
];

const STRING_LISTS = [
  'hosts', 'feedPaths', 'postSelectors', 'outLinkHosts', 'feedSelectors', 'reelLinkSelectors',
  'feedReelSelectors', 'feedTextMarkers', 'searchLinkSelectors', 'createSelectors', 'igBarLinks',
];
const SELECTOR_LISTS = [
  'postSelectors', 'feedSelectors', 'reelLinkSelectors', 'feedReelSelectors', 'searchLinkSelectors',
  'createSelectors', 'igBarLinks',
];
const COMMON_LISTS = ['appLinkSelectors', 'promptContainerSelectors', 'appPromptMarkers', 'appButtonTexts', 'dismissTexts', 'appStoreIds'];

function checkRegex(p, where, key, value) {
  if (typeof value !== 'string') { p.push(`${where}: "${key}" precisa ser texto`); return; }
  try { new RegExp(value); } catch (e) { p.push(`${where}: "${key}" não é regex válida (${e.message})`); }
  if (!value.startsWith('^')) p.push(`${where}: "${key}" deve começar com ^ (casa com o caminho inteiro)`);
  for (const [re, what] of NOT_PORTABLE) if (re.test(value)) p.push(`${where}: "${key}" usa ${what}, que não é igual em Swift e JavaScript`);
}

// Seletores devem usar href / aria-label / atributos estáveis, nunca classes geradas.
function checkSelector(p, s) {
  if (typeof s !== 'string') return;
  const outsideQuotes = s.replace(/"[^"]*"|'[^']*'/g, '""');
  if (/\.[A-Za-z_-]/.test(outsideQuotes) || /\[class/.test(outsideQuotes)) p.push(`seletor usa classe (instável): ${s}`);
}

function validateSite(p, id, site) {
  const at = `sites.${id}`;
  if (!site || typeof site !== 'object') { p.push(`${at}: precisa ser um objeto`); return; }
  if (typeof site.name !== 'string' || !site.name) p.push(`${at}: falta "name"`);
  if (!Array.isArray(site.hosts) || !site.hosts.length) p.push(`${at}: "hosts" precisa ser uma lista não vazia`);
  if (typeof site.origin !== 'string' || !/^https:\/\/[^/]+$/.test(site.origin)) p.push(`${at}: "origin" deve ser https://host (sem / no fim)`);
  if (!Array.isArray(site.blockedPaths)) p.push(`${at}: "blockedPaths" precisa ser uma lista`);
  for (const [i, r] of (site.blockedPaths || []).entries()) {
    const where = `${at}.blockedPaths[${i}]${r && r.id ? ' (' + r.id + ')' : ''}`;
    if (!r || typeof r.pattern !== 'string') { p.push(where + ': falta "pattern"'); continue; }
    if (!KINDS.has(r.kind)) p.push(`${where}: "kind" deve ser um de ${[...KINDS].join(', ')}`);
    checkRegex(p, where, 'pattern', r.pattern);
    if (r.allowFrom !== undefined) checkRegex(p, where, 'allowFrom', r.allowFrom);
    if (r.redirect !== undefined && (typeof r.redirect !== 'string' || !r.redirect.startsWith('/'))) p.push(where + ': "redirect" deve começar com /');
    if (r.count !== undefined && typeof r.count !== 'boolean') p.push(where + ': "count" deve ser true/false');
  }
  for (const key of ['reelIdPattern', 'autoplayAllowPattern']) {
    if (site[key] !== undefined) checkRegex(p, at, key, site[key]);
  }
  if (!Array.isArray(site.hideSelectors)) p.push(`${at}: "hideSelectors" precisa ser uma lista`);
  for (const [i, e] of (site.hideSelectors || []).entries()) {
    const ok = typeof e === 'string' || (e && typeof e.selector === 'string' && (e.kind === undefined || KINDS.has(e.kind)));
    if (!ok) p.push(`${at}.hideSelectors[${i}]: use "seletor" ou { "kind": "${[...KINDS].join('|')}", "selector": "..." }`);
    checkSelector(p, typeof e === 'string' ? e : e && e.selector);
  }
  if (!Array.isArray(site.feedSelectors)) p.push(`${at}: "feedSelectors" precisa ser uma lista`);
  for (const key of STRING_LISTS) {
    if (site[key] !== undefined && !(Array.isArray(site[key]) && site[key].every((x) => typeof x === 'string'))) p.push(`${at}: "${key}" precisa ser lista de textos`);
  }
  for (const key of SELECTOR_LISTS) for (const s of site[key] || []) checkSelector(p, s);
  for (const key of ['startPath', 'redirectPath', 'searchPath', 'activityPath', 'dmPathPrefix']) {
    if (site[key] !== undefined && (typeof site[key] !== 'string' || !site[key].startsWith('/'))) p.push(`${at}: "${key}" deve começar com /`);
  }
  for (const [i, s] of (site.shortcuts || []).entries()) {
    if (!s || typeof s.id !== 'string' || typeof s.title !== 'string' || (typeof s.path !== 'string' && typeof s.action !== 'string')) {
      p.push(`${at}.shortcuts[${i}]: precisa de "id", "title" e "path" (ou "action")`);
    } else if (s.path !== undefined && !s.path.startsWith('/')) p.push(`${at}.shortcuts[${i}]: "path" deve começar com /`);
  }
  if (site.preferTab !== undefined) {
    const t = site.preferTab;
    if (!t || !Array.isArray(t.paths) || !Array.isArray(t.preferTexts) || typeof t.setting !== 'string') p.push(`${at}: "preferTab" precisa de "paths", "preferTexts" e "setting"`);
    else checkSelector(p, t.tabSelector);
  }
}

export function validateRules(rules) {
  const p = [];
  if (!rules || typeof rules !== 'object') return ['não é um objeto JSON'];
  if (!Number.isInteger(rules.version) || rules.version < 1) p.push('"version" precisa ser inteiro >= 1');
  if (!rules.sites || typeof rules.sites !== 'object' || !Object.keys(rules.sites).length) {
    p.push('"sites" precisa ser um objeto com pelo menos um site');
  } else {
    for (const [id, site] of Object.entries(rules.sites)) validateSite(p, id, site);
  }
  if (rules.siteOrder !== undefined && !(Array.isArray(rules.siteOrder) && rules.siteOrder.every((x) => rules.sites && rules.sites[x]))) {
    p.push('"siteOrder" precisa listar só sites que existem em "sites"');
  }
  const common = rules.common || {};
  for (const key of COMMON_LISTS) {
    if (common[key] !== undefined && !(Array.isArray(common[key]) && common[key].every((x) => typeof x === 'string'))) p.push(`common: "${key}" precisa ser lista de textos`);
  }
  for (const key of ['appLinkSelectors', 'promptContainerSelectors']) for (const s of common[key] || []) checkSelector(p, s);
  for (const key of ['appPromptMarkers', 'appButtonTexts', 'dismissTexts']) {
    for (const s of common[key] || []) if (s !== s.toLowerCase()) p.push(`common.${key}: "${s}" deve estar em minúsculas`);
  }
  return p;
}
