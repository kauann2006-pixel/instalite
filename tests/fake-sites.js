// "facebook.com" e "x.com" falsos, no mesmo esquema do instagram.com falso:
// mini roteador de SPA (pushState) e marcação só com href / aria-label / data-testid.

const ROUTER = String.raw`
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="/"]');
    if (!a || e.defaultPrevented) return;
    e.preventDefault();
    history.pushState({}, '', a.getAttribute('href'));
    render();
  });
  window.addEventListener('popstate', render);
  render();`;

export const FAKE_FACEBOOK = String.raw`<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Facebook (falso)</title>
<style>
  body { margin: 0; font: 14px sans-serif; }
  #banner { position: fixed; left: 0; right: 0; bottom: 0; height: 56px; background: #eee; }
</style></head>
<body>
<nav id="nav">
  <a id="fb-home" href="/" role="link" aria-label="Página inicial">Início</a>
  <a id="fb-reels" href="/reel/?s=tab" aria-label="Reels">Reels</a>
  <a id="fb-watch" href="/watch/?ref=tab" aria-label="Vídeo">Vídeo</a>
  <a id="fb-msgs" href="/messages/">Mensagens</a>
  <a id="fb-notif" href="/notifications/">Notificações</a>
</nav>
<div id="root"></div>
<div id="banner"><span>Use o app do Facebook</span><a id="open-app" href="fb://feed">Abrir app</a></div>
<script>
(function () {
  var root = document.getElementById('root');
  function render() {
    var p = location.pathname;
    if (p === '/' || p === '/home.php') {
      root.innerHTML = '<main>' +
        '<div role="article" id="post-ok"><span>amigo</span><span>a</span><span>b</span><span>foto da viagem</span></div>' +
        '<div role="article" id="post-ad"><span>loja</span><span>a</span><a href="/ads/">Patrocinado</a><span>c</span></div>' +
        '<div role="article" id="post-reels"><span>x</span><span>y</span><span>z</span><span>Reels e vídeos curtos</span></div>' +
        '<div role="article" id="post-reel"><span>x</span><a href="/reel/555/">reel</a></div>' +
        '</main>';
    } else if (/^\/messages\//.test(p)) {
      root.innerHTML = '<main id="msgs"><a id="msg-reel" href="/reel/777/">reel do amigo</a></main>';
    } else {
      root.innerHTML = '<main id="page" data-path="' + p + '">página ' + p + '</main>';
    }
    if (window.__fbDialog && p === '/') {
      var d = document.createElement('div');
      d.setAttribute('role', 'dialog');
      d.id = 'app-dialog';
      d.innerHTML = '<p>O Facebook é melhor no app. Abrir o app?</p><div role="button" id="not-now">Agora não</div>';
      d.querySelector('#not-now').addEventListener('click', function () { d.remove(); window.__dismissed = true; });
      document.body.appendChild(d);
    }
  }
  ${ROUTER}
})();
</script>
</body></html>`;

export const FAKE_X = String.raw`<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>X (falso)</title>
<style>body { margin: 0; font: 14px sans-serif; }</style></head>
<body>
<nav>
  <a id="x-home" href="/home" data-testid="AppTabBar_Home_Link">Início</a>
  <a id="x-explore" href="/explore">Buscar</a>
  <a id="x-msgs" href="/messages">Mensagens</a>
</nav>
<div data-testid="primaryColumn" id="root"></div>
<div data-testid="sidebarColumn"><section id="trends"><div data-testid="trend">#assunto</div></section><aside id="wtf">Quem seguir</aside></div>
<script>
(function () {
  var root = document.getElementById('root');
  function render() {
    var p = location.pathname;
    if (p === '/home') {
      var selected = window.__tab || 'foryou';
      root.innerHTML = '<main><div role="tablist">' +
        '<a role="tab" id="tab-foryou" href="/home" aria-selected="' + (selected === 'foryou') + '"><span>Para você</span></a>' +
        '<a role="tab" id="tab-following" href="/home" aria-selected="' + (selected === 'following') + '"><span>Seguindo</span></a>' +
        '</div>' +
        '<div data-testid="cellInnerDiv" id="cell-ok"><article data-testid="tweet"><span>a</span><span>b</span><span>c</span><span>bom dia</span></article></div>' +
        '<div data-testid="cellInnerDiv" id="cell-ad"><article data-testid="tweet"><span>a</span><span>b</span><span>c</span><span>Anúncio</span></article></div>' +
        '<div data-testid="cellInnerDiv" id="cell-wtf"><span>a</span><span>b</span><span>c</span><h2><span>Quem seguir</span></h2></div>' +
        '<div data-testid="cellInnerDiv" id="cell-user"><div data-testid="UserCell">@alguem</div></div>' +
        '</main>';
      root.querySelector('#tab-following').addEventListener('click', function (e) { e.preventDefault(); window.__tab = 'following'; render(); });
    } else if (p === '/explore') {
      root.innerHTML = '<main id="explore"><form role="search"><input id="search-input" placeholder="Buscar"></form>' +
        '<div role="tablist" id="explore-tabs"><a role="tab" href="/explore/tabs/trending">Em alta</a></div>' +
        '<section id="explore-content"><div data-testid="trend">#viral</div></section></main>';
    } else {
      root.innerHTML = '<main id="page" data-path="' + p + '">página ' + p + '</main>';
    }
  }
  ${ROUTER}
})();
</script>
</body></html>`;
