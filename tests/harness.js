// Monta uma página do "instagram.com" falso com o script de bloqueio injetado
// do mesmo jeito que o iPhone faz: early.js no início do documento (com a
// configuração na frente) e blocker.js no fim (DOMContentLoaded).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FAKE_PAGE } from './fake-instagram.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const read = (p) => readFileSync(join(root, p), 'utf8');
export const RULES = JSON.parse(read('shared/rules.json'));
const EARLY = read('shared/early.js');
const BLOCKER = read('shared/blocker.js');

export const BASE = 'https://www.instagram.com';

/** Serve o site falso para todas as URLs do Instagram. */
export async function serveFake(target, { slowPath } = {}) {
  await target.route(`${BASE}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (slowPath && path === slowPath) await new Promise((r) => setTimeout(r, 2500));
    await route.fulfill({ contentType: 'text/html; charset=utf-8', body: FAKE_PAGE });
  });
}

/**
 * Página com o bloqueio "estilo iPhone".
 * opts.settings: preferências; opts.pollMs: intervalo da checagem de segurança;
 * opts.fight: o site falso briga com o redirecionamento (teste de loop);
 * opts.earlyOnly: só o CSS precoce, sem blocker.js.
 */
export async function makePage(context, opts = {}) {
  const page = await context.newPage();
  page.msgs = [];
  await page.exposeFunction('__record', (m) => page.msgs.push(m));
  await serveFake(page, opts);
  const cfg = { platform: 'ios', rules: RULES, settings: opts.settings || {}, pollMs: opts.pollMs || 0 };
  const blockerAtEnd = opts.earlyOnly
    ? ''
    : `document.addEventListener('DOMContentLoaded', function () { (0, eval)(${JSON.stringify(BLOCKER)}); });`;
  await page.addInitScript(
    `window.webkit = { messageHandlers: { instalite: { postMessage: function (m) { window.__record(m); } } } };
     ${opts.fight ? 'window.__fight = true;' : ''}
     window.__instaliteConfig = ${JSON.stringify(cfg)};
     ${EARLY}
     ${blockerAtEnd}`,
  );
  return page;
}

export const pathOf = (page) => new URL(page.url()).pathname;
export const settle = (page, ms = 700) => page.waitForTimeout(ms);
export const blocks = (page) => page.msgs.filter((m) => m.type === 'blocked');
export const isHidden = (page, sel) =>
  page.$eval(sel, (el) => {
    for (let e = el; e; e = e.parentElement) if (getComputedStyle(e).display === 'none') return true;
    return false;
  });
