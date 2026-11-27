// GERADO por scripts/sync-shared.mjs a partir de shared/rules.json. Não edite.
globalThis.__instaliteDefaultRules = {
  "version": 2,
  "minutesPerBlockedVisit": 2,
  "siteOrder": [
    "instagram",
    "facebook",
    "x"
  ],
  "common": {
    "appLinkSelectors": [
      "a[href^=\"instagram:\"]",
      "a[href^=\"fb:\"]",
      "a[href^=\"fb-messenger:\"]",
      "a[href^=\"twitter:\"]",
      "a[href^=\"itms\"]",
      "a[href*=\"apps.apple.com\"]:not(article a):not([role=\"article\"] a):not([data-testid=\"tweetText\"] a)",
      "a[href*=\"itunes.apple.com\"]:not(article a):not([role=\"article\"] a)",
      "a[href*=\"play.google.com/store\"]:not(article a):not([role=\"article\"] a)"
    ],
    "promptContainerSelectors": [
      "[role=\"dialog\"]",
      "[role=\"alertdialog\"]",
      "[aria-modal=\"true\"]",
      "[data-testid=\"sheetDialog\"]"
    ],
    "appPromptMarkers": [
      "open app",
      "open the app",
      "get the app",
      "use the app",
      "download the app",
      "switch to the app",
      "better on the app",
      "better in the app",
      "open in app",
      "open in the app",
      "app for a better experience",
      "turn on notifications",
      "save your login info",
      "add to home screen",
      "abrir app",
      "abrir o app",
      "abrir aplicativo",
      "abrir o aplicativo",
      "abrir no app",
      "abrir no aplicativo",
      "obter o app",
      "baixar o app",
      "baixe o app",
      "usar o app",
      "use o app",
      "mude para o app",
      "melhor no app",
      "melhor no aplicativo",
      "ativar notificações",
      "ative as notificações",
      "salvar suas informações de login",
      "salvar informações de login",
      "adicionar à tela de início",
      "abrir la app",
      "obtener la app",
      "descargar la app",
      "usar la app",
      "en la app",
      "activar notificaciones",
      "guardar tu información de inicio de sesión"
    ],
    "appButtonTexts": [
      "open app",
      "open the app",
      "open in app",
      "get the app",
      "get app",
      "use the app",
      "use app",
      "download the app",
      "switch to the app",
      "abrir app",
      "abrir o app",
      "abrir aplicativo",
      "abrir no app",
      "obter o app",
      "obter app",
      "baixar o app",
      "baixar app",
      "usar o app",
      "usar app",
      "mudar para o app",
      "ver no app",
      "abrir la app",
      "abrir en la app",
      "obtener la app",
      "descargar la app",
      "usar la app"
    ],
    "dismissTexts": [
      "not now",
      "not now.",
      "no thanks",
      "close",
      "dismiss",
      "cancel",
      "maybe later",
      "continue on web",
      "continue in browser",
      "stay on web",
      "use the website",
      "agora não",
      "não agora",
      "não, obrigado",
      "fechar",
      "cancelar",
      "depois",
      "continuar na web",
      "continuar no navegador",
      "continuar no site",
      "ficar no navegador",
      "ahora no",
      "no, gracias",
      "cerrar",
      "continuar en el navegador"
    ],
    "appStoreIds": [
      "389801252",
      "284882215",
      "454638411",
      "333903271",
      "6446901002"
    ]
  },
  "sites": {
    "instagram": {
      "name": "Instagram",
      "hosts": [
        "instagram.com"
      ],
      "origin": "https://www.instagram.com",
      "startPath": "/direct/inbox/",
      "redirectPath": "/direct/inbox/",
      "searchPath": "/explore/search/",
      "activityPath": "/accounts/activity/",
      "activityIcon": "heart",
      "outLinkHosts": [
        "l.instagram.com"
      ],
      "reelIdPattern": "^/(?:[^/]+/)?reel/([^/?#]+)",
      "dmPathPrefix": "/direct/",
      "dmReelViewer": true,
      "feedPaths": [
        "/"
      ],
      "postSelectors": [
        "article"
      ],
      "autoplayAllowPattern": "^/stories/",
      "blockedPaths": [
        {
          "id": "friend-reel",
          "pattern": "^/([^/]+/)?reel/[^/]+",
          "kind": "reels",
          "allowFrom": "^/direct/"
        },
        {
          "id": "reels-tab",
          "pattern": "^/reels(/|$)",
          "kind": "reels"
        },
        {
          "id": "profile-reels",
          "pattern": "^/[^/]+/reels/?$",
          "kind": "reels"
        },
        {
          "id": "explore-grid",
          "pattern": "^/explore/?$",
          "kind": "explore"
        },
        {
          "id": "explore-pages",
          "pattern": "^/explore/(?!search)",
          "kind": "explore"
        },
        {
          "id": "home-feed",
          "pattern": "^/?$",
          "kind": "feed",
          "count": false
        }
      ],
      "hideSelectors": [
        {
          "kind": "reels",
          "selector": "a[href=\"/reels/\"]"
        },
        {
          "kind": "reels",
          "selector": "a[href^=\"/reels/\"]"
        },
        {
          "kind": "reels",
          "selector": "a[href$=\"/reels/\"]"
        },
        {
          "kind": "reels",
          "selector": "a:has(svg[aria-label=\"Reels\"])"
        },
        {
          "kind": "reels",
          "selector": "div:has(> a[href=\"/reels/\"]):not(:has(a:not([href^=\"/reels\"])))"
        },
        {
          "kind": "explore",
          "selector": "a[href=\"/explore/\"]:has(svg[aria-label=\"Explore\"])"
        },
        {
          "kind": "explore",
          "selector": "a[href=\"/explore/\"]:has(svg[aria-label=\"Explorar\"])"
        },
        {
          "kind": "explore",
          "selector": "div:has(> a[href=\"/explore/\"]:has(svg:is([aria-label=\"Explore\"], [aria-label=\"Explorar\"]))):not(:has(a:not([href=\"/explore/\"])))"
        }
      ],
      "feedSelectors": [
        "a[href=\"/\"]",
        "div:has(> a[href=\"/\"]):not(:has(a:not([href=\"/\"])))"
      ],
      "reelLinkSelectors": [
        "a[href*=\"/reel/\"]"
      ],
      "feedReelSelectors": [
        "article:has(a[href*=\"/reel/\"])"
      ],
      "feedTextMarkers": [
        "Suggested for you",
        "Suggested posts",
        "Suggested reels",
        "Sponsored",
        "Sugestões para você",
        "Publicações sugeridas",
        "Posts sugeridos",
        "Reels sugeridos",
        "Patrocinado",
        "Sugerencias para ti",
        "Publicaciones sugeridas",
        "Reels sugeridos para ti",
        "Publicidad"
      ],
      "searchLinkSelectors": [
        "a[href=\"/explore/\"]"
      ],
      "createSelectors": [
        "a:has(svg[aria-label=\"New post\"])",
        "[role=\"button\"]:has(svg[aria-label=\"New post\"])",
        "a:has(svg[aria-label=\"Nova publicação\"])",
        "[role=\"button\"]:has(svg[aria-label=\"Nova publicação\"])",
        "a:has(svg[aria-label=\"Nueva publicación\"])",
        "[role=\"button\"]:has(svg[aria-label=\"Nueva publicación\"])"
      ],
      "igBarLinks": [
        "a[href=\"/explore/\"]",
        "a[href=\"/direct/inbox/\"]"
      ],
      "dmReelViewerCSS": "[data-reel-type=\"suggested\"] { visibility: hidden !important; pointer-events: none !important; }\n:has(> div > [data-reel-type=\"reshared\"]) { overflow: hidden !important; }",
      "shortcuts": [
        {
          "id": "messages",
          "title": "Mensagens",
          "icon": "paperplane",
          "path": "/direct/inbox/"
        },
        {
          "id": "create",
          "title": "Postar",
          "icon": "plus.app",
          "action": "create"
        },
        {
          "id": "search",
          "title": "Buscar alguém",
          "icon": "magnifyingglass",
          "path": "/explore/search/"
        },
        {
          "id": "activity",
          "title": "Notificações",
          "icon": "heart",
          "path": "/accounts/activity/"
        }
      ],
      "extraCSS": ""
    },
    "facebook": {
      "name": "Facebook",
      "hosts": [
        "facebook.com",
        "fb.com",
        "messenger.com"
      ],
      "origin": "https://m.facebook.com",
      "startPath": "/",
      "redirectPath": "/notifications/",
      "searchPath": "/search/",
      "activityPath": "/notifications/",
      "activityIcon": "bell",
      "outLinkHosts": [
        "l.facebook.com",
        "lm.facebook.com"
      ],
      "reelIdPattern": "^/reel/([0-9]+)",
      "dmPathPrefix": "/messages/",
      "feedPaths": [
        "/",
        "/home.php"
      ],
      "postSelectors": [
        "[role=\"article\"]",
        "article"
      ],
      "autoplayAllowPattern": "^/stories/",
      "blockedPaths": [
        {
          "id": "fb-friend-reel",
          "pattern": "^/reel/[0-9]+",
          "kind": "reels",
          "allowFrom": "^/messages/"
        },
        {
          "id": "fb-reels-tab",
          "pattern": "^/reels?/?$",
          "kind": "reels"
        },
        {
          "id": "fb-watch",
          "pattern": "^/watch(/|$)",
          "kind": "explore",
          "allowFrom": "^/messages/"
        },
        {
          "id": "fb-home",
          "pattern": "^/(home\\.php)?$",
          "kind": "feed",
          "count": false
        }
      ],
      "hideSelectors": [
        {
          "kind": "reels",
          "selector": "a[href=\"/reel/\"]"
        },
        {
          "kind": "reels",
          "selector": "a[href^=\"/reel/?\"]"
        },
        {
          "kind": "reels",
          "selector": "a[href=\"/reels/\"]"
        },
        {
          "kind": "reels",
          "selector": "a[aria-label=\"Reels\"]"
        },
        {
          "kind": "reels",
          "selector": "[role=\"button\"][aria-label=\"Reels\"]"
        },
        {
          "kind": "explore",
          "selector": "a[href=\"/watch/\"]"
        },
        {
          "kind": "explore",
          "selector": "a[href=\"/watch\"]"
        },
        {
          "kind": "explore",
          "selector": "a[href^=\"/watch/?ref\"]"
        },
        {
          "kind": "explore",
          "selector": "a[aria-label=\"Watch\"]"
        },
        {
          "kind": "explore",
          "selector": "a[aria-label=\"Vídeo\"]"
        },
        {
          "kind": "explore",
          "selector": "a[aria-label=\"Video\"]"
        },
        {
          "kind": "explore",
          "selector": "[role=\"button\"][aria-label=\"Vídeo\"]"
        },
        {
          "kind": "explore",
          "selector": "[role=\"button\"][aria-label=\"Video\"]"
        }
      ],
      "feedSelectors": [
        "a[href=\"/\"][role=\"link\"]",
        "a[href=\"/home.php\"]"
      ],
      "reelLinkSelectors": [
        "a[href^=\"/reel/\"]"
      ],
      "feedReelSelectors": [
        "[role=\"article\"]:has(a[href^=\"/reel/\"])",
        "article:has(a[href^=\"/reel/\"])"
      ],
      "feedTextMarkers": [
        "Sponsored",
        "Suggested for you",
        "Reels and short videos",
        "People you may know",
        "Patrocinado",
        "Patrocinada",
        "Sugestões para você",
        "Reels e vídeos curtos",
        "Pessoas que talvez você conheça",
        "Publicidad",
        "Sugerencias para ti",
        "Reels y videos cortos",
        "Personas que quizás conozcas"
      ],
      "shortcuts": [
        {
          "id": "messages",
          "title": "Mensagens",
          "icon": "message",
          "path": "/messages/"
        },
        {
          "id": "activity",
          "title": "Notificações",
          "icon": "bell",
          "path": "/notifications/"
        },
        {
          "id": "groups",
          "title": "Grupos",
          "icon": "person.3",
          "path": "/groups/"
        },
        {
          "id": "search",
          "title": "Buscar alguém",
          "icon": "magnifyingglass",
          "path": "/search/"
        }
      ],
      "extraCSS": ""
    },
    "x": {
      "name": "X",
      "hosts": [
        "x.com",
        "twitter.com"
      ],
      "origin": "https://x.com",
      "startPath": "/home",
      "redirectPath": "/notifications",
      "searchPath": "/explore",
      "activityPath": "/notifications",
      "activityIcon": "bell",
      "outLinkHosts": [],
      "feedPaths": [
        "/home"
      ],
      "postSelectors": [
        "[data-testid=\"cellInnerDiv\"]"
      ],
      "blockedPaths": [
        {
          "id": "x-explore-tabs",
          "pattern": "^/explore/tabs/",
          "kind": "explore",
          "redirect": "/explore"
        },
        {
          "id": "x-trends",
          "pattern": "^/i/trends",
          "kind": "explore",
          "redirect": "/explore"
        },
        {
          "id": "x-home",
          "pattern": "^/(home)?$",
          "kind": "feed",
          "count": false
        }
      ],
      "hideSelectors": [
        {
          "kind": "explore",
          "selector": "[data-testid=\"trend\"]"
        },
        {
          "kind": "explore",
          "selector": "html[data-instalite-path^=\"/explore\"] [data-testid=\"primaryColumn\"] section:not(:has(input))"
        },
        {
          "kind": "explore",
          "selector": "html[data-instalite-path^=\"/explore\"] [data-testid=\"primaryColumn\"] [role=\"tablist\"]"
        },
        {
          "kind": "explore",
          "selector": "[data-testid=\"sidebarColumn\"] section:has([data-testid=\"trend\"])"
        },
        {
          "kind": "suggested",
          "selector": "[data-testid=\"sidebarColumn\"] aside"
        },
        {
          "kind": "suggested",
          "selector": "html[data-instalite-path=\"/home\"] [data-testid=\"cellInnerDiv\"]:has([data-testid=\"UserCell\"])"
        }
      ],
      "feedSelectors": [
        "a[href=\"/home\"]",
        "[data-testid=\"AppTabBar_Home_Link\"]"
      ],
      "feedTextMarkers": [
        "Ad",
        "Promoted",
        "Who to follow",
        "You might like",
        "Anúncio",
        "Promovido",
        "Quem seguir",
        "Você pode gostar",
        "Anuncio",
        "Promocionado",
        "A quién seguir",
        "Te podría gustar"
      ],
      "preferTab": {
        "paths": [
          "/home"
        ],
        "tabSelector": "[role=\"tab\"]",
        "setting": "xFollowing",
        "preferTexts": [
          "following",
          "seguindo",
          "siguiendo"
        ],
        "hideTexts": [
          "for you",
          "para você",
          "para ti"
        ]
      },
      "shortcuts": [
        {
          "id": "messages",
          "title": "Mensagens",
          "icon": "envelope",
          "path": "/messages"
        },
        {
          "id": "activity",
          "title": "Notificações",
          "icon": "bell",
          "path": "/notifications"
        },
        {
          "id": "create",
          "title": "Postar",
          "icon": "square.and.pencil",
          "path": "/compose/post"
        },
        {
          "id": "search",
          "title": "Buscar",
          "icon": "magnifyingglass",
          "path": "/explore"
        }
      ],
      "extraCSS": ""
    }
  }
};
