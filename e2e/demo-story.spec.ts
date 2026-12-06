import { expect, test } from '@playwright/test';

// The story, start to finish: a new donor registers, a coordinator asks for B+ blood, the donor sees
// a content-free notification and says yes, the coordinator records the donation, and the donor
// starts their waiting time.
test('registration to marked donation', async ({ page }) => {
  // The home page leads into the app; the practice demo is reached from inside the app (/demo is also a direct address).
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Open the app' }).first()).toHaveAttribute('href', '/app');
  await page.goto('/demo');
  await expect(page.getByRole('note')).toContainText('fictional');

  // 1. Zoya registers: B+, Hostel A, last donated long ago, all three choices on.
  await page.getByRole('button', { name: 'Register as a donor' }).click();
  await page.getByLabel('Name').fill('Zoya');
  await page.getByLabel('Blood group').selectOption('B+');
  await page.getByLabel('Sex (only used to pick your waiting time)').selectOption('female');
  await page.getByLabel('Area').selectOption('Hostel A');
  const longAgo = new Date(Date.now() - 300 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel('Last donation').fill(longAgo);
  // Registration needs the first choice.
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('agree to us keeping these details');
  await page.getByLabel(/Keep my details/).check();
  await page.getByLabel(/Let coordinators ask me/).check();
  await page.getByLabel(/Send me notifications/).check();
  await page.getByRole('button', { name: 'Register', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Zoya (fictional)' })).toBeVisible();
  await expect(page.getByText('Ready to donate')).toBeVisible();

  // 2. The coordinator builds a B+ request for Hostel A and sends it to the top 6.
  await page.getByLabel('View as').selectOption('coordinator');
  await page.getByRole('button', { name: 'Select the top 6' }).click();
  // Rahul is in his waiting time: listed as not available, with no checkbox.
  await expect(page.getByRole('heading', { name: /Not available/ })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Rahul (fictional)' }).filter({ hasText: 'Cooling down until' }).first()).toBeVisible();
  await expect(page.getByLabel('Select Rahul (fictional)')).toHaveCount(0);
  await expect(page.getByLabel('Select Zoya (fictional)')).toBeChecked();
  await page.getByRole('button', { name: 'Send to 6 donors' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Request sent to 6 donors' })).toBeVisible();

  // 3. Zoya opens her phone. The lock screen is content-free; details appear inside the app.
  await page.getByLabel('View as').selectOption('d25');
  const note = page.getByRole('listitem').filter({ hasText: 'On the lock screen' }).first();
  await expect(note.getByText('Blood request: tap to view')).toBeVisible();
  await note.getByRole('button', { name: 'Yes, I can come' }).click();
  await expect(note.getByRole('button', { name: 'Yes, I can come' })).toHaveAttribute('aria-pressed', 'true');

  // 4. The coordinator marks the donation.
  await page.getByLabel('View as').selectOption('coordinator');
  await page.getByRole('button', { name: 'Mark donated' }).click();
  await expect(page.getByText(/Donated \d+ \w+ \d{4}/)).toBeVisible();

  // 5. Zoya is now cooling down and got a thank-you.
  await page.getByLabel('View as').selectOption('d25');
  await expect(page.getByText(/Cooling down until/).first()).toBeVisible();
  await expect(page.getByText('Thank you for donating')).toBeVisible();

  // 6. Reset puts everything back.
  await page.getByRole('button', { name: 'Reset demo' }).click();
  await expect(page.getByRole('option', { name: 'Zoya (fictional)' })).toHaveCount(0);
});

test('demo has no horizontal scroll on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/demo');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
