// Facebook e X (falsos), pop-ups "abra o app" e as opções novas.
import { test, expect } from '@playwright/test';
import { makePage, pathOf, settle, blocks, isHidden, BASE, SITES } from './harness.js';

const FB = SITES.facebook.base;
const X = SITES.x.base;

test.describe('Facebook', () => {
  test('esconde Reels e Vídeo, mantém mensagens e notificações', async ({ context }) => {
    const page = await makePage(context, { site: 'facebook' });
    await page.goto(FB + '/');
    await settle(page);
    expect(await isHidden(page, '#fb-reels')).toBe(true);
    expect(await isHidden(page, '#fb-watch')).toBe(true);
    expect(await isHidden(page, '#fb-msgs')).toBe(false);
    expect(await isHidden(page, '#fb-notif')).toBe(false);
  });

  for (const path of ['/reel/', '/reels/', '/watch/', '/reel/123/']) {
    test(`${path} vai para as notificações`, async ({ context }) => {
      const page = await makePage(context, { site: 'facebook' });
      await page.goto(FB + path);
      await settle(page);
      expect(pathOf(page)).toBe('/notifications/');
      expect(blocks(page)[0].site).toBe('facebook');
    });
  }

  test('reel mandado numa conversa toca; o feed esconde anúncios e reels', async ({ context }) => {
    const page = await makePage(context, { site: 'facebook' });
    await page.goto(FB + '/messages/t/1/');
    await settle(page, 400);
    await page.click('#msg-reel');
    await settle(page);
    expect(pathOf(page)).toBe('/reel/777/');

    await page.goto(FB + '/');
    await settle(page);
    expect(await isHidden(page, '#post-ok')).toBe(false);
    expect(await isHidden(page, '#post-ad')).toBe(true);
    expect(await isHidden(page, '#post-reels')).toBe(true);
    expect(await isHidden(page, '#post-reel')).toBe(true);
  });

  test('pop-up "abrir o app" some sem nenhum clique automático, e a faixa também', async ({ context }) => {
    const page = await makePage(context, { site: 'facebook', init: 'window.__fbDialog = true;' });
    await page.goto(FB + '/');
    await settle(page, 1200);
    expect(await page.evaluate(() => window.__dismissed)).toBeUndefined();
    expect(await isHidden(page, '#app-dialog')).toBe(true);
    expect(await isHidden(page, '#banner')).toBe(true);
    expect(page.msgs.some((m) => m.type === 'prompt')).toBe(true);
  });

  test('com os pop-ups liberados, nada é fechado', async ({ context }) => {
    const page = await makePage(context, { site: 'facebook', init: 'window.__fbDialog = true;', settings: { blockAppPrompts: false } });
    await page.goto(FB + '/');
    await settle(page, 1200);
    expect(await isHidden(page, '#app-dialog')).toBe(false);
    expect(await isHidden(page, '#banner')).toBe(false);
  });

  test('site desligado: nada é bloqueado', async ({ context }) => {
    const page = await makePage(context, { site: 'facebook', settings: { siteFacebook: false } });
    await page.goto(FB + '/watch/');
    await settle(page);
    expect(pathOf(page)).toBe('/watch/');
    expect(await isHidden(page, '#fb-reels')).toBe(false);
  });
});

test.describe('X', () => {
  test('abre em "Seguindo" e esconde "Para você", anúncios e "Quem seguir"', async ({ context }) => {
    const page = await makePage(context, { site: 'x' });
    await page.goto(X + '/home');
    await settle(page, 1200);
    expect(await page.getAttribute('#tab-following', 'aria-selected')).toBe('true');
    expect(await isHidden(page, '#tab-foryou')).toBe(true);
    expect(await isHidden(page, '#cell-ok')).toBe(false);
    expect(await isHidden(page, '#cell-ad')).toBe(true);
    expect(await isHidden(page, '#cell-wtf')).toBe(true);
    expect(await isHidden(page, '#cell-user')).toBe(true);
    expect(await isHidden(page, '#trends')).toBe(true);
    expect(await isHidden(page, '#wtf')).toBe(true);
  });

  test('"Para você" continua se a opção estiver desligada', async ({ context }) => {
    const page = await makePage(context, { site: 'x', settings: { xFollowing: false } });
    await page.goto(X + '/home');
    await settle(page, 1000);
    expect(await page.getAttribute('#tab-foryou', 'aria-selected')).toBe('true');
    expect(await isHidden(page, '#tab-foryou')).toBe(false);
  });

  test('Buscar mostra só a caixa de busca; abas de Em alta voltam para a busca', async ({ context }) => {
    const page = await makePage(context, { site: 'x' });
    await page.goto(X + '/explore');
    await settle(page);
    expect(await isHidden(page, '#search-input')).toBe(false);
    expect(await isHidden(page, '#explore-content')).toBe(true);
    expect(await isHidden(page, '#explore-tabs')).toBe(true);

    await page.goto(X + '/explore/tabs/trending');
    await settle(page);
    expect(pathOf(page)).toBe('/explore');
  });

  test('feed bloqueado vai para as notificações', async ({ context }) => {
    const page = await makePage(context, { site: 'x', settings: { blockFeed: true } });
    await page.goto(X + '/home');
    await settle(page);
    expect(pathOf(page)).toBe('/notifications');
  });
});

test.describe('opções gerais', () => {
  test('modo cinza', async ({ context }) => {
    const page = await makePage(context, { settings: { grayscale: true } });
    await page.goto(BASE + '/someone/');
    await settle(page, 300);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).filter)).toContain('grayscale');
  });

  test('Instagram: diálogo de notificações some sem clicar em nada', async ({ context }) => {
    const page = await makePage(context, {
      init: `document.addEventListener('DOMContentLoaded', function () {
        var d = document.createElement('div');
        d.setAttribute('role', 'dialog'); d.id = 'notif';
        d.innerHTML = '<h2>Ativar notificações</h2><button id="later">Agora não</button><button>Ativar</button>';
        d.querySelector('#later').addEventListener('click', function () { window.__clicked = true; });
        document.body.appendChild(d);
      });`,
    });
    await page.goto(BASE + '/direct/inbox/');
    await settle(page, 1000);
    expect(await isHidden(page, '#notif')).toBe(true);
    expect(await page.evaluate(() => window.__clicked)).toBeUndefined();
  });

  test('um diálogo comum (sem "app") não é mexido', async ({ context }) => {
    const page = await makePage(context, {
      init: `document.addEventListener('DOMContentLoaded', function () {
        var d = document.createElement('div');
        d.setAttribute('role', 'dialog'); d.id = 'share';
        d.innerHTML = '<h2>Compartilhar</h2><button>Cancelar</button>';
        document.body.appendChild(d);
      });`,
    });
    await page.goto(BASE + '/direct/inbox/');
    await settle(page, 1000);
    expect(await page.$('#share')).not.toBeNull();
    expect(await isHidden(page, '#share')).toBe(false);
  });
});
