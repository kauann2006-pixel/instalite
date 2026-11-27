// Um "instagram.com" falso, servido pelo Playwright (page.route), com um mini
// roteador de SPA: links internos usam history.pushState e a página se redesenha,
// como o site de verdade. A marcação imita o que importa para as regras:
// href e aria-label (nada de classes geradas).

export const FAKE_PAGE = String.raw`<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Instagram (falso)</title>
<style>
  body { margin: 0; font: 14px sans-serif; }
  #bar { position: fixed; left: 0; right: 0; bottom: 0; height: 50px; display: flex; background: #fff; }
  #bar > div { flex: 1; }
  #comments { height: 80px; overflow-y: auto; }
  #comments p { height: 40px; margin: 0; }
  #rail { height: 300px; overflow-y: auto; scroll-snap-type: y mandatory; }
  #rail > div { height: 300px; scroll-snap-align: start; }
</style></head>
<body>
<nav id="side" aria-label="Navegação">
  <a id="logo" href="/"><svg aria-label="Instagram"></svg></a>
  <div><a id="explore-desktop" href="/explore/"><svg aria-label="Explorar"></svg>Explorar</a></div>
  <div><a id="reels-side" href="/reels/"><svg aria-label="Reels"></svg>Reels</a></div>
  <a id="create" href="#" role="link"><svg aria-label="Nova publicação"></svg></a>
</nav>
<div id="root"></div>
<div id="bar">
  <div><a id="tab-home" href="/"><svg aria-label="Página inicial"></svg></a></div>
  <div><a id="tab-search" href="/explore/"><svg aria-label="Pesquisar"></svg></a></div>
  <div><a id="tab-reels" href="/reels/"><svg aria-label="Reels"></svg></a></div>
  <div><a id="tab-dm" href="/direct/inbox/"><svg aria-label="Direct"></svg></a></div>
  <div><a id="tab-profile" href="/someone/"><svg aria-label="Perfil"></svg></a></div>
</div>
<script>
(function () {
  var root = document.getElementById('root');
  var views = {
    feed: '<main>' +
      '<article id="p-normal"><span>amigo</span><span>a</span><span>b</span><span>foto do amigo</span></article>' +
      '<article id="p-suggested"><span>x</span><span>y</span><span>z</span><span>Sugestões para você</span></article>' +
      '<article id="p-sponsored"><span>x</span><span>y</span><a href="https://loja.example/">Patrocinado</a><span>w</span></article>' +
      '<article id="p-reel"><span>x</span><a href="/reel/qqq/">reel</a></article>' +
      '<div id="sugg-block"><div><h4>Sugestões para você</h4></div><div><button>Seguir</button></div></div>' +
      '</main>',
    inbox: '<main id="inbox"><a id="thread" href="/direct/t/123/">Conversa com amigo</a></main>',
    thread: '<main id="thread-view"><a id="dm-reel" href="/reel/AAA/">reel do amigo</a>' +
      '<a id="dm-reel-user" href="/amigo/reel/CCC/">outro reel</a></main>',
    reel: function (id) {
      return '<main id="reel-view" data-reel="' + id + '"><video id="reel-video"></video>' +
        '<div id="comments">' + '<p>comentário</p>'.repeat(6) + '</div>' +
        '<div id="rail"><div><video></video></div><div><video></video></div></div>' +
        '<a id="next-reel" href="/reel/BBB/">próximo reel</a></main>';
    },
    profile: '<main id="profile"><a id="profile-reels-tab" href="/someone/reels/">Reels</a>' +
      '<a id="profile-post" href="/p/abc/">post</a><a id="profile-reel" href="/someone/reel/zzz/">reel</a></main>',
    other: function (p) { return '<main id="page" data-path="' + p + '">página ' + p + '</main>'; }
  };
  function render() {
    var p = location.pathname, m;
    if (p === '/') root.innerHTML = views.feed;
    else if (p === '/direct/inbox/') root.innerHTML = views.inbox;
    else if (/^\/direct\/t\//.test(p)) root.innerHTML = views.thread;
    else if ((m = /^\/(?:[^/]+\/)?reel\/([^/]+)/.exec(p))) root.innerHTML = views.reel(m[1]);
    else if (p === '/someone/') root.innerHTML = views.profile;
    else root.innerHTML = views.other(p);
    // O "Instagram" briga com o bloqueio (teste de loop): volta para /explore/.
    if (window.__fight && p === '/direct/inbox/') setTimeout(function () { history.replaceState({}, '', '/explore/'); }, 30);
  }
  // Roteador: escuta na raiz do documento (fase de bolha), como o React.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="/"]');
    if (!a || e.defaultPrevented) return;
    e.preventDefault();
    history.pushState({}, '', a.getAttribute('href'));
    render();
  });
  window.addEventListener('popstate', render);
  render();
})();
</script>
</body></html>`;
