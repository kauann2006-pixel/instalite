// A extensão do Chrome de verdade (Manifest V3), carregada num Chromium,
// contra o instagram.com falso.
import { test as base, expect, chromium } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveFake, BASE, SITES } from './harness.js';

const extPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'chrome-extension');
const INBOX = '/direct/inbox/';

const test = base.extend({
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      headless: true,
      args: [`--disable-extensions-except=${extPath}`, `--load-extension=${extPath}`],
    });
    await serveFake(context);
    await use(context);
    await context.close();
  },
  worker: async ({ context }, use) => {
    let [sw] = context.serviceWorkers();
    if (!sw) sw = await context.waitForEvent('serviceworker');
    await use(sw);
  },
});

const pathOf = (page) => new URL(page.url()).pathname;
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

test('bloqueia /reels/ e conta no service worker', async ({ context, worker }) => {
  const page = await context.newPage();
  await page.goto(BASE + '/reels/');
  await page.waitForURL('**' + INBOX, { timeout: 5000 });
  await expect
    .poll(async () => (await worker.evaluate(() => chrome.storage.local.get('stats'))).stats?.[today()]?.blocks ?? 0)
    .toBe(1);
});

test('esconde links e a busca vai direto para a busca', async ({ context }) => {
  const page = await context.newPage();
  await page.goto(BASE + INBOX);
  await page.waitForTimeout(800);
  const hidden = await page.evaluate(() =>
    ['tab-reels', 'reels-side', 'explore-desktop', 'tab-search'].map((id) => getComputedStyle(document.getElementById(id)).display === 'none' || getComputedStyle(document.getElementById(id).parentElement).display === 'none'),
  );
  expect(hidden).toEqual([true, true, true, false]);
  await page.click('#tab-search');
  await page.waitForTimeout(500);
  expect(pathOf(page)).toBe('/explore/search/');
});

test('reel de amigo toca; o próximo volta para a conversa', async ({ context }) => {
  const page = await context.newPage();
  await page.goto(BASE + '/direct/t/123/');
  await page.waitForTimeout(600);
  await page.click('#dm-reel');
  await page.waitForTimeout(600);
  expect(pathOf(page)).toBe('/reel/AAA/');
  await page.evaluate(() => document.getElementById('next-reel').click());
  await page.waitForTimeout(800);
  expect(pathOf(page)).toBe('/direct/t/123/');
});

test('popup: interruptor tem efeito imediato na aba aberta', async ({ context, worker }) => {
  const page = await context.newPage();
  await page.goto(BASE + '/');
  await page.waitForTimeout(800);
  expect(pathOf(page)).toBe('/');

  const extId = new URL(worker.url()).host;
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extId}/popup/popup.html`);
  await expect(popup.locator('.row')).toHaveCount(14);
  await expect(popup.locator('#rules')).toContainText('Regras v');
  await popup.getByRole('switch', { name: 'Bloquear o feed inteiro' }).check({ force: true });
  await expect
    .poll(async () => (await worker.evaluate(() => chrome.storage.sync.get('settings'))).settings?.blockFeed)
    .toBe(true);

  await page.waitForURL('**' + INBOX, { timeout: 5000 });
});

test('mede tempo só com a aba ativa e visível', async ({ context, worker }) => {
  const page = await context.newPage();
  await page.goto(BASE + INBOX);
  await page.bringToFront();
  // Força "visível + com foco" no Chromium sem janela.
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true });
  });
  await page.waitForTimeout(500);
  const focused = await page.evaluate(() => document.hasFocus());
  test.skip(!focused, 'Chromium sem janela não deu foco à aba; teste manual no README.');
  await page.waitForTimeout(16000);
  const secs = (await worker.evaluate(() => chrome.storage.local.get('stats'))).stats?.[today()]?.seconds ?? 0;
  expect(secs).toBeGreaterThanOrEqual(10);
});

test('Facebook e X: a extensão bloqueia e mede por rede', async ({ context, worker }) => {
  await serveFake(context, { site: 'facebook' });
  await serveFake(context, { site: 'x' });
  const fb = await context.newPage();
  await fb.goto(SITES.facebook.base + '/watch/');
  await fb.waitForURL('**/notifications/', { timeout: 5000 });
  const x = await context.newPage();
  await x.goto(SITES.x.base + '/explore/tabs/trending');
  await x.waitForURL(SITES.x.base + '/explore', { timeout: 5000 });
  await expect
    .poll(async () => (await worker.evaluate(() => chrome.storage.local.get('stats'))).stats?.[today()]?.blocks ?? 0)
    .toBeGreaterThanOrEqual(2);
});
