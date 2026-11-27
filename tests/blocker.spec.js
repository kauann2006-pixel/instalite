// Testes do script de bloqueio (shared/early.js + shared/blocker.js) num
// instagram.com falso. Injeção igual à do iPhone; a extensão real é testada em
// extension.spec.js.
import { test, expect } from '@playwright/test';
import { makePage, pathOf, settle, blocks, isHidden, BASE } from './harness.js';

const INBOX = '/direct/inbox/';

test.describe('CSS precoce', () => {
  test('o estilo existe antes do Instagram desenhar e esconde os links', async ({ context }) => {
    const page = await makePage(context, { earlyOnly: true });
    // No instante em que o <body> nasce (antes de qualquer link ser desenhado),
    // o estilo já precisa estar no documento.
    await page.addInitScript(() => {
      window.__styleWhenBodyAppeared = null;
      new MutationObserver((_, mo) => {
        if (!document.body) return;
        mo.disconnect();
        window.__styleWhenBodyAppeared = !!document.getElementById('instalite-style');
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto(BASE + '/someone/');
    expect(await page.evaluate(() => window.__styleWhenBodyAppeared)).toBe(true);
    for (const id of ['reels-side', 'tab-reels', 'explore-desktop', 'profile-reels-tab', 'profile-reel']) {
      expect(await isHidden(page, '#' + id), id + ' escondido').toBe(true);
    }
    for (const id of ['tab-search', 'tab-dm', 'tab-home', 'profile-post']) {
      expect(await isHidden(page, '#' + id), id + ' visível').toBe(false);
    }
  });
});

test.describe('redirecionamentos', () => {
  for (const path of ['/reels/', '/reels/C1abc/', '/explore/', '/explore/tags/gatos/', '/someone/reels/', '/reel/xyz/']) {
    test(`${path} vai para o Direct`, async ({ context }) => {
      const page = await makePage(context);
      await page.goto(BASE + path);
      await settle(page);
      expect(pathOf(page)).toBe(INBOX);
      const b = blocks(page);
      expect(b.length).toBe(1);
      expect(b[0].count).toBe(true);
    });
  }

  test('páginas permitidas continuam abertas', async ({ context }) => {
    const page = await makePage(context);
    for (const path of ['/direct/t/123/', '/someone/', '/p/abc/', '/stories/someone/1/', '/explore/search/', '/', '/accounts/edit/']) {
      await page.goto(BASE + path);
      await settle(page);
      expect(pathOf(page), path).toBe(path);
    }
    expect(blocks(page).length).toBe(0);
  });

  test('SPA: pushState é interceptado (sem depender da checagem periódica)', async ({ context }) => {
    const page = await makePage(context, { pollMs: 60000 });
    await page.goto(BASE + '/someone/');
    await settle(page, 300);
    await page.evaluate(() => history.pushState({}, '', '/reels/'));
    await page.waitForURL('**' + INBOX, { timeout: 3000 });
  });

  test('SPA: replaceState é interceptado', async ({ context }) => {
    const page = await makePage(context, { pollMs: 60000 });
    await page.goto(BASE + '/someone/');
    await settle(page, 300);
    await page.evaluate(() => history.replaceState({}, '', '/explore/'));
    await page.waitForURL('**' + INBOX, { timeout: 3000 });
  });

  test('SPA: popstate (voltar/avançar) é interceptado', async ({ context }) => {
    const page = await makePage(context, { pollMs: 60000 });
    await page.goto(BASE + '/someone/');
    await settle(page, 300);
    // Muda a URL "por fora" do patch (como um voltar do navegador)...
    await page.evaluate(() => History.prototype.pushState.call(history, {}, '', '/reels/'));
    await page.waitForTimeout(400);
    expect(pathOf(page)).toBe('/reels/'); // ...nada acontece sem o evento
    await page.evaluate(() => dispatchEvent(new PopStateEvent('popstate')));
    await page.waitForURL('**' + INBOX, { timeout: 3000 });
  });

  test('a checagem periódica pega mudanças que escapam dos eventos', async ({ context }) => {
    const page = await makePage(context, { pollMs: 200 });
    await page.goto(BASE + '/someone/');
    await settle(page, 300);
    await page.evaluate(() => History.prototype.pushState.call(history, {}, '', '/explore/tags/x/'));
    await page.waitForURL('**' + INBOX, { timeout: 3000 });
  });

  test('redirecionamento lento conta uma vez só', async ({ context }) => {
    const page = await makePage(context, { slowPath: INBOX });
    await page.goto(BASE + '/reels/');
    await page.waitForTimeout(3500);
    expect(pathOf(page)).toBe(INBOX);
    expect(blocks(page).length).toBe(1);
  });
});

test.describe('links escondidos', () => {
  test('Reels e Explorar somem; busca, Direct e início ficam', async ({ context }) => {
    const page = await makePage(context);
    await page.goto(BASE + INBOX);
    await settle(page);
    for (const id of ['reels-side', 'tab-reels', 'explore-desktop']) expect(await isHidden(page, '#' + id), id).toBe(true);
    for (const id of ['tab-search', 'tab-dm', 'tab-home', 'tab-profile', 'logo']) expect(await isHidden(page, '#' + id), id).toBe(false);
  });

  test('com o feed bloqueado, os links para o início também somem', async ({ context }) => {
    const page = await makePage(context, { settings: { blockFeed: true } });
    await page.goto(BASE + INBOX);
    await settle(page);
    for (const id of ['tab-home', 'logo']) expect(await isHidden(page, '#' + id), id).toBe(true);
  });

  test('Explorar desligado aparece; Reels continuam bloqueados (sem interruptor)', async ({ context }) => {
    const page = await makePage(context, { settings: { blockReels: false, hideFeedReels: false, blockExplore: false } });
    await page.goto(BASE + '/someone/');
    await settle(page);
    expect(await isHidden(page, '#explore-desktop')).toBe(false);
    for (const id of ['reels-side', 'tab-reels', 'profile-reels-tab', 'profile-reel']) {
      expect(await isHidden(page, '#' + id), id).toBe(true);
    }
    await page.goto(BASE + '/reels/');
    await settle(page);
    expect(pathOf(page)).toBe(INBOX);
  });
});

test.describe('busca direta', () => {
  test('o ícone de busca abre /explore/search/ sem passar pela grade', async ({ context }) => {
    const page = await makePage(context);
    await page.goto(BASE + INBOX);
    await settle(page);
    await page.click('#tab-search');
    await settle(page);
    expect(pathOf(page)).toBe('/explore/search/');
    expect(blocks(page).length).toBe(0);
  });

  test('com "busca direta" desligada, a grade é bloqueada', async ({ context }) => {
    const page = await makePage(context, { settings: { searchDirect: false } });
    await page.goto(BASE + INBOX);
    await settle(page);
    await page.click('#tab-search');
    await settle(page);
    expect(pathOf(page)).toBe(INBOX);
    expect(blocks(page).map((b) => b.kind)).toEqual(['explore']);
  });
});

test.describe('reel enviado por amigo', () => {
  async function openFriendReel(context, opts) {
    const page = await makePage(context, opts);
    await page.goto(BASE + '/direct/t/123/');
    await settle(page);
    expect(await isHidden(page, '#dm-reel'), 'link do reel visível na conversa').toBe(false);
    await page.click('#dm-reel');
    await settle(page);
    return page;
  }

  test('pode assistir; o ID e a conversa de origem ficam guardados', async ({ context }) => {
    const page = await openFriendReel(context);
    expect(pathOf(page)).toBe('/reel/AAA/');
    const state = await page.evaluate(() => window.__instalite.state());
    expect(state.reel).toEqual({ id: 'AAA', origin: '/direct/t/123/' });
    expect(page.msgs.some((m) => m.type === 'friendReel' && m.id === 'AAA')).toBe(true);
    expect(blocks(page).length).toBe(0);
  });

  test('rolar para outro reel volta para a conversa', async ({ context }) => {
    const page = await openFriendReel(context);
    await page.evaluate(() => document.getElementById('next-reel').click()); // vai para /reel/BBB/
    await settle(page);
    expect(pathOf(page)).toBe('/direct/t/123/');
    expect(blocks(page).map((b) => b.id)).toEqual(['next-reel']);
    expect((await page.evaluate(() => window.__instalite.state())).reel).toBe(null);
  });

  test('um segundo vídeo tocando (sem mudar a URL) também volta', async ({ context }) => {
    const page = await openFriendReel(context);
    await page.evaluate(() => {
      const vids = document.querySelectorAll('video');
      vids[0].dispatchEvent(new Event('play'));
      vids[1].dispatchEvent(new Event('play'));
    });
    await settle(page);
    expect(pathOf(page)).toBe('/direct/t/123/');
  });

  test('rolagem, swipe e setas ficam travados; a lista de comentários rola', async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: true });
    const page = await openFriendReel(context);
    const r = await page.evaluate(() => {
      const fire = (el, ev) => { el.dispatchEvent(ev); return ev.defaultPrevented; };
      const video = document.getElementById('reel-video');
      const comment = document.querySelector('#comments p');
      const t = (y) => new Touch({ identifier: 1, target: video, clientX: 50, clientY: y });
      fire(video, new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [t(300)] }));
      return {
        wheelOnVideo: fire(video, new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 400 })),
        wheelOnComments: fire(comment, new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40 })),
        arrowDown: fire(document.body, new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })),
        pageDown: fire(document.body, new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true })),
        swipeUp: fire(video, new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [t(100)] })),
        letterKey: fire(document.body, new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true })),
      };
    });
    expect(r).toEqual({ wheelOnVideo: true, wheelOnComments: false, arrowDown: true, pageDown: true, swipeUp: true, letterKey: false });

    // Fora do reel do amigo, nada é travado.
    await page.goto(BASE + '/someone/');
    await settle(page);
    const free = await page.evaluate(() => {
      const ev = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
      document.body.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    expect(free).toBe(false);
    await context.close();
  });

  test('o reel continua liberado depois de recarregar a página', async ({ context }) => {
    const page = await openFriendReel(context);
    await page.reload();
    await settle(page);
    expect(pathOf(page)).toBe('/reel/AAA/');
  });

  test('reel aberto fora do Direct é bloqueado', async ({ context }) => {
    const page = await makePage(context);
    await page.goto(BASE + '/someone/');
    await settle(page);
    await page.evaluate(() => document.getElementById('profile-reel').click());
    await settle(page);
    expect(pathOf(page)).toBe(INBOX);
  });

  test('com "reels de amigos" desligado, até o do Direct é bloqueado', async ({ context }) => {
    const page = await makePage(context, { settings: { allowDmReels: false } });
    await page.goto(BASE + '/direct/t/123/');
    await settle(page);
    expect(await isHidden(page, '#dm-reel')).toBe(true);
    await page.evaluate(() => document.getElementById('dm-reel').click());
    await settle(page);
    expect(pathOf(page)).toBe(INBOX);
  });
});

test.describe('feed', () => {
  test('esconde reels, "Sugestões para você" e patrocinados', async ({ context }) => {
    const page = await makePage(context);
    await page.goto(BASE + '/');
    await settle(page);
    expect(pathOf(page)).toBe('/');
    expect(await isHidden(page, '#p-normal')).toBe(false);
    for (const id of ['p-suggested', 'p-sponsored', 'p-reel', 'sugg-block']) expect(await isHidden(page, '#' + id), id).toBe(true);
  });

  test('com as sugestões liberadas, o feed aparece (menos os reels)', async ({ context }) => {
    const page = await makePage(context, { settings: { hideSuggested: false, hideFeedReels: false } });
    await page.goto(BASE + '/');
    await settle(page);
    for (const id of ['p-normal', 'p-suggested', 'p-sponsored', 'sugg-block']) expect(await isHidden(page, '#' + id), id).toBe(false);
    expect(await isHidden(page, '#p-reel')).toBe(true);
  });

  test('desligar o filtro com a página aberta mostra os posts de volta', async ({ context }) => {
    const page = await makePage(context);
    await page.goto(BASE + '/');
    await settle(page);
    expect(await isHidden(page, '#p-suggested')).toBe(true);
    await page.evaluate(() => window.__instalite.configure(Object.assign({}, window.__instaliteConfig, { settings: { hideSuggested: false } })));
    await settle(page, 300);
    expect(await isHidden(page, '#p-suggested')).toBe(false);
  });

  test('bloquear o feed inteiro manda para o Direct (sem contar como bloqueio)', async ({ context }) => {
    const page = await makePage(context, { settings: { blockFeed: true } });
    await page.goto(BASE + '/');
    await settle(page);
    expect(pathOf(page)).toBe(INBOX);
    expect(blocks(page)[0]).toMatchObject({ kind: 'feed', count: false });
  });
});

test.describe('segurança', () => {
  test('loop de redirecionamento: para, avisa e pausa por 1 minuto', async ({ context }) => {
    const page = await makePage(context, { fight: true });
    await page.goto(BASE + '/reels/');
    await expect.poll(() => page.msgs.some((m) => m.type === 'loop'), { timeout: 20000 }).toBe(true);
    await settle(page, 1500);
    const before = blocks(page).length;
    await settle(page, 1500);
    expect(blocks(page).length, 'parou de redirecionar').toBe(before);
    expect(before).toBeLessThanOrEqual(7);
    await expect(page.locator('#instalite-banner')).toBeVisible();
    expect((await page.evaluate(() => window.__instalite.state())).safeMode).toBe(true);
  });

  test('nunca redireciona para uma página também bloqueada', async ({ context }) => {
    const page = await makePage(context);
    await page.goto(BASE + '/someone/');
    await settle(page, 300);
    // Regras "quebradas": o destino padrão é o próprio /reels/.
    await page.evaluate(() => {
      const cfg = JSON.parse(JSON.stringify(window.__instaliteConfig));
      cfg.rules.sites.instagram.redirectPath = '/reels/';
      window.__instalite.configure(cfg);
      history.pushState({}, '', '/reels/');
    });
    await settle(page);
    expect(pathOf(page)).toBe(INBOX);
  });
});

test.describe('configuração e app', () => {
  test('mudança de preferência vale na hora (configure)', async ({ context }) => {
    const page = await makePage(context);
    await page.goto(BASE + '/');
    await settle(page);
    expect(pathOf(page)).toBe('/');
    await page.evaluate(() => window.__instalite.configure(Object.assign({}, window.__instaliteConfig, { settings: { blockFeed: true } })));
    await settle(page);
    expect(pathOf(page)).toBe(INBOX);
  });

  test('mudança de preferência por evento (caminho da extensão)', async ({ context }) => {
    const page = await makePage(context);
    await page.goto(BASE + '/');
    await settle(page);
    await page.evaluate(() => {
      const cfg = Object.assign({}, window.__instaliteConfig, { settings: { blockFeed: true } });
      document.dispatchEvent(new CustomEvent('instalite:config', { detail: JSON.stringify(cfg) }));
    });
    await settle(page);
    expect(pathOf(page)).toBe(INBOX);
  });

  test('avisa o app quando a barra do Instagram some (Direct) e volta', async ({ context }) => {
    const page = await makePage(context);
    await page.goto(BASE + '/someone/');
    await settle(page);
    expect(page.msgs.some((m) => m.type === 'igBar' && m.visible === true)).toBe(true);
    page.msgs = [];
    await page.evaluate(() => document.getElementById('bar').remove());
    await page.waitForTimeout(300);
    expect(page.msgs.some((m) => m.type === 'igBar'), 'ausência curta não é avisada').toBe(false);
    await page.waitForTimeout(700);
    expect(page.msgs.some((m) => m.type === 'igBar' && m.visible === false)).toBe(true);
  });

  test('navegação nativa usa o roteador da página (sem recarregar)', async ({ context }) => {
    const page = await makePage(context);
    await page.goto(BASE + INBOX);
    await settle(page);
    await page.evaluate(() => { window.__sameDocument = true; });
    expect(await page.evaluate(() => window.__instalite.navigate('/someone/'))).toBe('spa');
    await settle(page, 300);
    expect(pathOf(page)).toBe('/someone/');
    expect(await page.evaluate(() => window.__sameDocument)).toBe(true);
  });

  test('"+" toca no botão de criar do Instagram', async ({ context }) => {
    const page = await makePage(context);
    await page.goto(BASE + INBOX);
    await settle(page);
    await page.evaluate(() => {
      window.__tapped = 0;
      document.getElementById('create').addEventListener('click', (e) => { e.preventDefault(); window.__tapped++; });
    });
    expect(await page.evaluate(() => window.__instalite.openCreate())).toBe('opened');
    expect(await page.evaluate(() => window.__tapped)).toBe(1);
  });
});
