import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mock } from './mock-api';

// Automated WCAG 2.1 A/AA checks (axe-core). They catch contrast, names, labels and landmark mistakes,
// not everything: keyboard order and screen-reader wording are checked by hand (docs/ACCESSIBILITY.md).
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function audit(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  expect(summary, label).toEqual([]);
}

for (const [name, size] of [['laptop', { width: 1280, height: 800 }], ['phone', { width: 375, height: 800 }]] as const) {
  test.describe(name, () => {
    test.use({ viewport: size });

    test('home', async ({ page }) => { await page.goto('/'); await page.waitForTimeout(600); await audit(page, 'home'); });
    test('privacy', async ({ page }) => { await page.goto('/privacy'); await expect(page.getByRole('heading', { name: 'Privacy and safety' })).toBeVisible(); await audit(page, 'privacy'); });
    test('demo', async ({ page }) => { await page.goto('/demo'); await page.waitForTimeout(500); await audit(page, 'demo'); });

    test('app: register form and dashboard', async ({ page }) => {
      await mock(page, { admin: false, registered: false });
      await page.goto('/app');
      await expect(page.getByRole('heading', { name: 'Register as a donor' })).toBeVisible();
      await audit(page, 'register');
      await page.unrouteAll();
      await mock(page, { admin: false, registered: true });
      await page.goto('/app');
      await expect(page.getByText('Blood request: tap to view')).toBeVisible();
      await audit(page, 'dashboard');
    });

    test('coordinator tabs', async ({ page }) => {
      await mock(page, { admin: true, registered: true });
      await page.goto('/admin');
      await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
      for (const tab of ['Dashboard', 'Donors', 'New request', 'Requests', 'Import and export', 'Settings', 'Activity']) {
        await page.getByRole('button', { name: tab, exact: true }).click();
        await page.waitForTimeout(250);
        if (tab === 'New request') { await page.getByRole('button', { name: 'Find donors' }).click(); await page.waitForTimeout(250); }
        await audit(page, tab);
      }
    });
  });
}

test('the checker itself works: it flags an image with no text alternative and low contrast', async ({ page }) => {
  await page.setContent('<main><img src="x.png"><p style="color:#bbb;background:#fff">low contrast text</p></main>');
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => v.id)).toEqual(expect.arrayContaining(['image-alt', 'color-contrast']));
});
