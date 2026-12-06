import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { brand } from '../src/config/brand';
import { manifest, offlineHtml } from '../src/config/pwa';

const source = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
type Handler = (e: Record<string, unknown>) => void;

/** Runs the real sw.js with a fake worker scope. Records cache writes, notifications and responses. */
function load() {
  const listeners: Record<string, Handler> = {};
  const puts: string[] = [];
  const shown: { title: string; options: Record<string, unknown> }[] = [];
  const store = new Map<string, unknown>();
  const cache = {
    add: async (u: string) => { store.set(u, 'offline'); },
    match: async (r: string | { url: string }) => store.get(typeof r === 'string' ? r : new URL(r.url).pathname),
    put: async (r: { url: string }) => { puts.push(new URL(r.url).pathname); store.set(new URL(r.url).pathname, 'cached'); },
  };
  const scope = {
    location: { origin: 'https://app.test' },
    addEventListener: (type: string, fn: Handler) => { listeners[type] = fn; },
    skipWaiting: async () => {}, clients: { claim: async () => {}, matchAll: async () => [], openWindow: async () => {} },
    registration: { showNotification: async (title: string, options: Record<string, unknown>) => { shown.push({ title, options }); } },
  };
  const net: string[] = [];
  const ctx = vm.createContext({
    self: scope, URL, Promise, Object, JSON,
    caches: { open: async () => cache, match: async (u: string) => store.get(u), keys: async () => [], delete: async () => true },
    fetch: async (r: { url: string }) => { net.push(new URL(r.url).pathname); return { ok: true, type: 'basic', clone() { return this; } }; },
  });
  vm.runInContext(source, ctx);
  const fetchEvent = (url: string, method = 'GET', mode = 'cors') => {
    let responded: Promise<unknown> | null = null;
    listeners.fetch!({ request: { url, method, mode }, respondWith: (p: Promise<unknown>) => { responded = p; } });
    return { handled: responded !== null, done: async () => { await responded; } };
  };
  const pushEvent = async (data: unknown, unreadable = false) => {
    let waited: Promise<unknown> = Promise.resolve();
    listeners.push!({
      data: unreadable ? { json: () => { throw new Error('not json'); } } : data === undefined ? null : { json: () => data },
      waitUntil: (p: Promise<unknown>) => { waited = p; },
    });
    await waited;
  };
  return { fetchEvent, pushEvent, puts, shown, net };
}

describe('service worker: never touches the API', () => {
  it.each([
    ['GET', 'https://app.test/api/me'],
    ['GET', 'https://app.test/api/inbox'],
    ['GET', 'https://app.test/api/admin/export.csv'],
    ['POST', 'https://app.test/api/donor'],
    ['GET', 'https://other.example/anything.js'],
    ['POST', 'https://app.test/assets/x.js'],
  ])('%s %s is left to the browser', async (method, url) => {
    const sw = load();
    const e = sw.fetchEvent(url, method);
    expect(e.handled).toBe(false);
    expect(sw.puts).toEqual([]);
    expect(sw.net).toEqual([]);
  });

  it.each(['https://app.test/favicon.svg', 'https://app.test/manifest.webmanifest', 'https://app.test/icons/icon-192.png', 'https://app.test/sw.js'])('%s is not cached (it can change without a new file name)', (url) => {
    const sw = load();
    expect(sw.fetchEvent(url).handled).toBe(false);
  });

  it('caches build-hashed files and fonts, filling the cache on first use', async () => {
    const sw = load();
    const e = sw.fetchEvent('https://app.test/assets/index-abc123.js');
    expect(e.handled).toBe(true);
    await e.done();
    expect(sw.puts).toEqual(['/assets/index-abc123.js']);
    const f = sw.fetchEvent('https://app.test/fonts/young-serif-latin-400.woff2');
    expect(f.handled).toBe(true);
  });

  it('navigations go to the network, with the offline page as the fallback', async () => {
    const sw = load();
    const e = sw.fetchEvent('https://app.test/app', 'GET', 'navigate');
    expect(e.handled).toBe(true);
    await e.done();
    expect(sw.puts).toEqual([]); // pages are not stored
    expect(sw.net).toEqual(['/app']);
  });
});

describe('service worker: push notifications', () => {
  it.each([
    ['request', 'Blood request: tap to view'],
    ['closed', 'Request closed'],
    ['thanks', 'Thank you for donating'],
    ['eligible', 'You can donate again'],
  ])('kind %s shows "%s"', async (k, text) => {
    const sw = load();
    await sw.pushEvent({ k });
    expect(sw.shown).toHaveLength(1);
    expect(sw.shown[0]!.title).toBe('DonorLink');
    expect(sw.shown[0]!.options.body).toBe(text);
    expect(sw.shown[0]!.options.data).toEqual({ url: '/app' });
  });

  it.each([[{ k: 'blood-group-O-negative' }], [{ k: 5 }], [{}], [undefined], ['hello']])('a message it does not understand (%j) still shows a neutral line', async (data) => {
    const sw = load();
    await sw.pushEvent(data);
    expect(sw.shown[0]!.options.body).toBe('Open DonorLink');
  });

  it('shows the neutral line when the payload cannot be read at all', async () => {
    const sw = load();
    await sw.pushEvent(null, true);
    expect(sw.shown[0]!.options.body).toBe('Open DonorLink');
  });

  it('never puts anything but its own fixed words on screen, whatever the payload says', async () => {
    const sw = load();
    await sw.pushEvent({ k: 'request', bloodGroup: 'O-', place: 'Hostel A', name: 'Asha' });
    expect(JSON.stringify(sw.shown)).not.toMatch(/O-|Hostel|Asha/);
  });
});

describe('manifest and offline page', () => {
  it('is installable and takes its colours and name from brand.ts', () => {
    const m = manifest();
    expect(m.name).toBe(brand.name);
    expect(m.display).toBe('standalone');
    expect(m.start_url).toBe('/app');
    expect(m.theme_color).toBe(brand.themeColor);
    expect(m.background_color).toBe(brand.colors.paper);
    expect(m.icons.map((i) => `${i.sizes}:${i.purpose}`)).toEqual(['192x192:any', '512x512:any', '512x512:maskable']);
    for (const i of m.icons) expect(() => readFileSync(new URL(`../public${i.src}`, import.meta.url))).not.toThrow();
  });

  it('offline page is static and carries no data', () => {
    const html = offlineHtml();
    expect(html).toContain('You are offline');
    expect(html).not.toMatch(/fetch\(|\/api\//);
  });
});
