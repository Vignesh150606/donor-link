/* DonorLink service worker.
   1. Caches build-hashed static files only. It never touches /api/*, so a donor's data is never stored by the worker.
   2. Shows a notification when a push arrives. The push carries only a kind code; the wording lives here. */
const STATIC = 'donorlink-static-v2';
// A folder, not offline.html: Cloudflare redirects /offline.html to /offline, and a redirect cannot be served as a page.
const OFFLINE = '/offline/';
const TEXT = {
  request: 'Blood request: tap to view',
  closed: 'Request closed',
  thanks: 'Thank you for donating',
  eligible: 'You can donate again',
};
const NEUTRAL = 'Open DonorLink';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.add(OFFLINE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((n) => n !== STATIC).map((n) => caches.delete(n)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // Not ours to handle: other methods, other sites, and every API call. The browser deals with these normally.
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    // Pages: always try the network (so the app is never stale), show the offline page if that fails.
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
    return;
  }
  // Only files whose name never changes content: hashed scripts and styles in /assets/ and the fonts.
  // Everything else (icons, manifest, favicon) goes to the browser, so a later change always reaches people.
  if (!url.pathname.startsWith('/assets/') && !url.pathname.startsWith('/fonts/')) return;
  event.respondWith(
    caches.open(STATIC).then((cache) =>
      cache.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') cache.put(req, res.clone());
        return res;
      })),
    ),
  );
});

self.addEventListener('push', (event) => {
  let kind = null;
  try { const d = event.data && event.data.json(); if (d && typeof d.k === 'string') kind = d.k; } catch { /* not ours: show the neutral line */ }
  const body = (kind && Object.prototype.hasOwnProperty.call(TEXT, kind) && TEXT[kind]) || NEUTRAL;
  // A notification must always be shown (userVisibleOnly), even for an unreadable message.
  event.waitUntil(self.registration.showNotification('DonorLink', {
    body, tag: kind || 'donorlink', icon: '/icons/icon-192.png', badge: '/icons/badge-72.png', data: { url: '/app' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const open = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) return open.focus().then(() => ('navigate' in open ? open.navigate('/app') : undefined));
      return self.clients.openWindow('/app');
    }),
  );
});
