import { brand } from './brand';

/** The web app manifest. Built from brand.ts so colours and the name live in one place. */
export function manifest() {
  return {
    id: '/app',
    name: brand.name,
    short_name: brand.name,
    description: brand.description,
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    background_color: brand.colors.paper,
    theme_color: brand.themeColor,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

/** Shown by the service worker when a page cannot be fetched. Static text only: no data, no account. */
export function offlineHtml(): string {
  const c = brand.colors;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${brand.name}: offline</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:${c.paper};color:${c.charcoal};font:18px/1.5 system-ui,sans-serif}
main{max-width:30rem;padding:2rem}h1{font:2rem/1.2 Georgia,serif;margin:0 0 1rem}
button{font:inherit;font-weight:600;min-height:48px;padding:0 1.5rem;border:0;border-radius:12px;background:${c.ink};color:#fff}</style></head>
<body><main><h1>You are offline</h1>
<p>${brand.name} needs a connection to show blood requests and your details. Nothing was lost. Try again when you are back online.</p>
<p><button type="button" onclick="location.reload()">Try again</button></p></main></body></html>
`;
}
