import { expect, test } from '@playwright/test';

// Needs the built app (the service worker is registered in production builds only): $env:PW_PREVIEW = '1'
test.skip(!process.env.PW_PREVIEW, 'service worker is registered only in the built app');

test('installable manifest, service worker, offline page, and no API in the cache', async ({ page, context }) => {
  await page.goto('/');
  const manifest = await page.evaluate(() => fetch('/manifest.webmanifest').then((r) => r.json()));
  expect(manifest).toMatchObject({ name: 'DonorLink', display: 'standalone', start_url: '/app' });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload(); // the worker now controls the page
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  // An API call, a static file and then a look inside the cache.
  await page.evaluate(() => fetch('/api/me').catch(() => null));
  await page.evaluate(() => fetch('/favicon.svg'));
  const cached = await page.evaluate(async () => {
    const out: string[] = [];
    for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) out.push(new URL(r.url).pathname);
    return out;
  });
  expect(cached).toContain('/offline/');
  expect(cached.filter((p) => p.startsWith('/api/'))).toEqual([]);

  await context.setOffline(true);
  await page.goto('/app').catch(() => null);
  await expect(page.getByRole('heading', { name: 'You are offline' })).toBeVisible();
  await context.setOffline(false);
});
