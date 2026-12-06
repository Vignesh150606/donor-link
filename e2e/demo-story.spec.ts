import { expect, test } from '@playwright/test';

// The story: a coordinator asks for B+ blood, a donor sees a content-free notification and says yes,
// the coordinator records the donation, and the donor starts their waiting time.
test('coordinator sends a request, donor answers, donation starts the waiting time', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Try the demo' }).first().click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole('note')).toContainText('fictional');

  // Coordinator builds a B+ request for Hostel A and sends it to the top 6.
  await page.getByRole('button', { name: 'Select the top 6' }).click();
  // Rahul is in his waiting time: listed as not available, with no checkbox.
  await expect(page.getByRole('heading', { name: /Not available/ })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Rahul (fictional)' }).filter({ hasText: 'Cooling down until' }).first()).toBeVisible();
  await expect(page.getByLabel('Select Rahul (fictional)')).toHaveCount(0);
  await page.getByRole('button', { name: 'Send to 6 donors' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Request sent to 6 donors' })).toBeVisible();

  // Asha opens her phone. The lock screen is content-free; details appear inside the app.
  await page.getByLabel('View as').selectOption('d01');
  const note = page.getByRole('listitem').filter({ hasText: 'On the lock screen' }).first();
  await expect(note.getByText('Blood request: tap to view')).toBeVisible();
  await note.getByRole('button', { name: 'Yes, I can come' }).click();
  await expect(note.getByRole('button', { name: 'Yes, I can come' })).toHaveAttribute('aria-pressed', 'true');

  // Coordinator marks the donation.
  await page.getByLabel('View as').selectOption('coordinator');
  await page.getByRole('button', { name: 'Mark donated' }).click();
  await expect(page.getByText(/Donated \d+ \w+ \d{4}/)).toBeVisible();

  // Asha is now cooling down and no longer rankable for the next request.
  await page.getByLabel('View as').selectOption('d01');
  await expect(page.getByText(/Cooling down until/).first()).toBeVisible();
  await expect(page.getByText('Thank you for donating')).toBeVisible();
});

test('demo has no horizontal scroll on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/demo');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
