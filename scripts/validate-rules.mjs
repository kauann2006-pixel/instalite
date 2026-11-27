// Validação de rules.json, usada por sync-shared.mjs, make-site.mjs e pelos testes.
// A extensão (background.js) e o iPhone (PathRules.swift) fazem a mesma checagem
// antes de aceitar uma versão baixada.

const KINDS = new Set(['reels', 'explore', 'feed', 'always']);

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

export function validateRules(rules) {
  const p = [];
  if (!rules || typeof rules !== 'object') return ['não é um objeto JSON'];
  if (!Number.isInteger(rules.version) || rules.version < 1) p.push('"version" precisa ser inteiro >= 1');
  if (!Array.isArray(rules.blockedPaths) || !rules.blockedPaths.length) p.push('"blockedPaths" precisa ser uma lista não vazia');
  for (const [i, r] of (rules.blockedPaths || []).entries()) {
    const where = `blockedPaths[${i}]${r && r.id ? ' (' + r.id + ')' : ''}`;
    if (!r || typeof r.pattern !== 'string') { p.push(where + ': falta "pattern"'); continue; }
    if (!KINDS.has(r.kind)) p.push(`${where}: "kind" deve ser um de ${[...KINDS].join(', ')}`);
    for (const key of ['pattern', 'allowFrom']) {
      if (r[key] === undefined) continue;
      if (typeof r[key] !== 'string') { p.push(`${where}: "${key}" precisa ser texto`); continue; }
      try { new RegExp(r[key]); } catch (e) { p.push(`${where}: "${key}" não é regex válida (${e.message})`); }
      if (!r[key].startsWith('^')) p.push(`${where}: "${key}" deve começar com ^ (casa com o caminho inteiro)`);
      for (const [re, what] of NOT_PORTABLE) if (re.test(r[key])) p.push(`${where}: "${key}" usa ${what}, que não é igual em Swift e JavaScript`);
    }
    if (r.redirect !== undefined && (typeof r.redirect !== 'string' || !r.redirect.startsWith('/'))) p.push(where + ': "redirect" deve começar com /');
    if (r.count !== undefined && typeof r.count !== 'boolean') p.push(where + ': "count" deve ser true/false');
  }
  if (!Array.isArray(rules.hideSelectors)) p.push('"hideSelectors" precisa ser uma lista');
  for (const [i, e] of (rules.hideSelectors || []).entries()) {
    const ok = typeof e === 'string' || (e && typeof e.selector === 'string' && (e.kind === undefined || KINDS.has(e.kind)));
    if (!ok) p.push(`hideSelectors[${i}]: use "seletor" ou { "kind": "reels|explore|feed|always", "selector": "..." }`);
  }
  if (!Array.isArray(rules.feedSelectors)) p.push('"feedSelectors" precisa ser uma lista');
  for (const key of ['feedSelectors', 'reelLinkSelectors', 'feedReelSelectors', 'feedTextMarkers', 'searchLinkSelectors', 'createSelectors', 'igBarLinks']) {
    if (rules[key] !== undefined && !(Array.isArray(rules[key]) && rules[key].every((x) => typeof x === 'string'))) p.push(`"${key}" precisa ser lista de textos`);
  }
  // Seletores devem usar href / aria-label / atributos estáveis, nunca classes geradas.
  const allSelectors = [
    ...(rules.hideSelectors || []).map((e) => (typeof e === 'string' ? e : e && e.selector)),
    ...(rules.feedSelectors || []), ...(rules.reelLinkSelectors || []), ...(rules.feedReelSelectors || []),
    ...(rules.searchLinkSelectors || []), ...(rules.createSelectors || []), ...(rules.igBarLinks || []),
  ].filter((s) => typeof s === 'string');
  for (const s of allSelectors) {
    const outsideQuotes = s.replace(/"[^"]*"|'[^']*'/g, '""');
    if (/\.[A-Za-z_-]/.test(outsideQuotes) || /\[class/.test(outsideQuotes)) p.push(`seletor usa classe (instável): ${s}`);
  }
  for (const key of ['redirectPath', 'searchPath']) {
    if (rules[key] !== undefined && (typeof rules[key] !== 'string' || !rules[key].startsWith('/'))) p.push(`"${key}" deve começar com /`);
  }
  return p;
}
