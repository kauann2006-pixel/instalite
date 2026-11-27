// rules.json: validade, compatibilidade Swift/JS (mesmos casos de tests/swift/main.swift)
// e sincronia entre /shared, a extensão e os padrões de preferências.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { validateRules } from '../scripts/validate-rules.mjs';
import { makePage, read, RULES, BASE } from './harness.js';

const CASES = JSON.parse(read('tests/fixtures/path-cases.json'));

test('rules.json é válido', () => {
  expect(validateRules(RULES)).toEqual([]);
});

test('o validador pega erros comuns', () => {
  const bad = JSON.parse(JSON.stringify(RULES));
  bad.version = '2';
  bad.sites.instagram.blockedPaths.push({ pattern: '(?<nome>x)', kind: 'reels' });
  bad.sites.instagram.blockedPaths.push({ pattern: '^/[', kind: 'reels' });
  bad.sites.facebook.hideSelectors.push({ kind: 'reels', selector: 'div.x1abc' });
  bad.sites.x.origin = 'x.com';
  bad.common.dismissTexts.push('Agora Não');
  const problems = validateRules(bad).join('\n');
  expect(problems).toContain('version');
  expect(problems).toContain('grupo nomeado');
  expect(problems).toContain('não é regex válida');
  expect(problems).toContain('classe');
  expect(problems).toContain('origin');
  expect(problems).toContain('minúsculas');
});

test('cada caminho dá o mesmo resultado esperado no Swift (casos compartilhados)', async ({ context }) => {
  const page = await makePage(context, { earlyOnly: true });
  await page.goto(BASE + '/someone/');
  const results = await page.evaluate((cases) => {
    const core = window.__instaliteCore;
    const rules = window.__instaliteConfig.rules;
    return cases.map((c) => {
      const site = rules.sites[c.site || 'instagram'];
      const s = core.settingsOf({ settings: c.settings || {} });
      const m = core.match(core.compile(site), c.path, c.from || null, s, false);
      return { path: c.path, from: c.from, got: m && m.blocked ? m.rule.id : null, exempt: !!(m && m.exempt) };
    });
  }, CASES);
  results.forEach((r, i) => {
    expect(r.got, `${CASES[i].site || 'instagram'} ${r.path} vindo de ${r.from || '-'}`).toBe(CASES[i].expect);
    expect(r.exempt, `${r.path} exempt`).toBe(!!CASES[i].exempt);
  });
});

test('as cópias da extensão estão iguais a /shared', () => {
  execFileSync(process.execPath, ['scripts/sync-shared.mjs', '--check'], { stdio: 'pipe' });
});

test('preferências padrão iguais em early.js, na extensão e no iPhone', () => {
  const fromEarly = /var DEFAULT_SETTINGS = (\{[\s\S]*?\});/.exec(read('shared/early.js'))[1];
  const early = Function('return ' + fromEarly)();
  const ext = Function('globalThis.INSTALITE_DEFAULT_SETTINGS = undefined;' + read('chrome-extension/src/defaults.js') + '; return globalThis.INSTALITE_DEFAULT_SETTINGS;')();
  expect(ext).toEqual(early);
  const swift = read('ios/App/AppSettings.swift');
  const locked = Function('return ' + /var LOCKED_SETTINGS = (\{[\s\S]*?\});/.exec(read('shared/early.js'))[1])();
  for (const [key, value] of Object.entries(early)) {
    if (key in locked) {
      expect(swift, `AppSettings.swift: ${key} travado`).toContain(`let ${key} = ${locked[key]}`);
    } else {
      expect(swift, `AppSettings.swift: ${key}`).toContain(`bool(Keys.${key}, ${value})`);
    }
    expect(swift, `AppSettings.swift pageSettings: ${key}`).toContain(`"${key}": ${key}`);
  }
});

test('todo host da extensão pertence a um site das regras', () => {
  const manifest = JSON.parse(read('chrome-extension/manifest.json'));
  const hosts = manifest.content_scripts[0].matches.map((m) => new URL(m.replace('/*', '/')).hostname);
  const known = Object.values(RULES.sites).flatMap((s) => s.hosts);
  for (const h of hosts) {
    expect(known.some((k) => h === k || h.endsWith('.' + k)), h).toBe(true);
  }
});
