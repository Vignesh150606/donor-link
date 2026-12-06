import { expect, test } from '@playwright/test';
import { mock } from './mock-api';

test('donor: register, see a request, answer yes', async ({ page }) => {
  await mock(page, { admin: false, registered: false });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/app');
  await page.getByLabel('Mobile number').fill('9876543210');
  for (const t of [/I am 18/, /I weigh at least 45 kg/, /doctor decides/, /Keep my details/, /Let coordinators contact me/]) await page.getByLabel(t).check();
  await page.getByRole('button', { name: 'Register' }).click();
  await expect(page.getByRole('heading', { name: 'Asha' })).toBeVisible();
  await expect(page.getByText('Blood request: tap to view')).toBeVisible();
  await expect(page.getByText('Phone alerts are not set up yet')).toBeVisible();
  await page.getByRole('button', { name: 'Yes, I can come' }).click();
  await expect(page.getByRole('button', { name: 'Yes, I can come' })).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('coordinator: every tab renders', async ({ page }) => {
  await mock(page, { admin: true, registered: true });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
  for (const [tab, heading] of [['Donors', 'Donors'], ['New request', 'New request'], ['Requests', 'Requests'], ['Import and export', 'Import and export'], ['Settings', 'Settings'], ['Activity', 'Activity']] as const) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'New request', exact: true }).click();
  await page.getByRole('button', { name: 'Find donors' }).click();
  await expect(page.getByRole('heading', { name: /Not available/ })).toBeVisible();
  await page.getByRole('button', { name: 'Requests', exact: true }).click();
  await page.getByRole('button', { name: /2 units/ }).click();
  await expect(page.getByRole('button', { name: 'Mark donated' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a non-coordinator is told this page is for coordinators', async ({ page }) => {
  await mock(page, { admin: false, registered: true });
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Coordinators only' })).toBeVisible();
});

for (const [name, path, admin] of [['donor page', '/app', false], ['coordinator page', '/admin', true]] as const) {
  test(`${name} fits a 375px phone with no sideways scroll, and every coordinator tab is reachable`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await mock(page, { admin, registered: true });
    await page.goto(path);
    await expect(page.getByRole('heading').first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    if (admin) {
      for (const tab of ['Dashboard', 'Donors', 'New request', 'Requests', 'Import and export', 'Settings', 'Activity']) {
        const box = await page.getByRole('button', { name: tab, exact: true }).boundingBox();
        expect(box, tab).not.toBeNull();
        expect(box!.x + box!.width, tab).toBeLessThanOrEqual(375);
      }
    }
  });
}

test('signed-out app page leads to the practice demo', async ({ page }) => {
  await page.route('**/api/**', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"Sign in first"}' }));
  await page.goto('/app');
  await expect(page.getByRole('heading', { name: 'Sign in with Google' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Try the practice demo' })).toHaveAttribute('href', '/demo');
});
