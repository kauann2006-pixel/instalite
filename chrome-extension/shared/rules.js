// GERADO por scripts/sync-shared.mjs a partir de shared/rules.json. Não edite.
globalThis.__instaliteDefaultRules = {
  "version": 1,
  "redirectPath": "/direct/inbox/",
  "searchPath": "/explore/search/",
  "minutesPerBlockedVisit": 2,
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
  "extraCSS": ""
};
