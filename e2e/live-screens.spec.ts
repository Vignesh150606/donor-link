import { expect, test, type Page } from '@playwright/test';

// The network is mocked inside the test only, so these screens render signed in without Google.
// This checks the screens do not crash on real-shaped data. The server rules are tested in tests/worker.test.ts.
const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

const donor = {
  name: 'Asha', phone: '+919876543210', bloodGroup: 'B+', sex: 'female', area: 'Hostel A', department: 'CSE', year: 2, lastDonationOn: null, verifiedLastOn: null,
  status: { kind: 'eligible' }, state: 'active', consents: { contact: true, notify: false }, unavailableUntil: null,
};
const config = { areas: ['Hostel A', 'Hostel B'], minWeightKg: 45, adminContact: '' };
const card = { id: 1, name: 'Asha', phone: '+919876543210', bloodGroup: 'B+', area: 'Hostel A', department: 'CSE', year: 2, state: 'active', status: { kind: 'eligible' }, consentContact: true, pushReachable: false, lastDonationOn: null, verifiedLastOn: null };
const settings = { liveMode: true, minWeightKg: 45, areas: ['Hostel A'], lowStockThreshold: 3, quietStartHour: 22, quietEndHour: 7, contactCapHours: 72, adminContact: '', sendChunk: 10, intervals: { male: { months: 3, days: 90 }, female: { months: 4, days: 120 }, unspecified: { months: 4, days: 120 } } };

async function mock(page: Page, opts: { admin: boolean; registered: boolean }) {
  let answered: string | null = null;
  let registered = opts.registered;
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;
    const method = route.request().method();
    if (p === '/api/me') return route.fulfill(json({ user: { name: 'Asha', email: 'asha@college.example' }, isAdmin: opts.admin, donor: registered ? donor : null, config }));
    if (p === '/api/donor' && method === 'POST') { registered = true; return route.fulfill(json({ ok: true }, 201)); }
    if (p === '/api/inbox') return route.fulfill(json({ items: [{ id: 1, kind: 'request', created_at: '', read_at: null, request_id: 7, group_needed: 'B+', units: 2, urgency: 'routine', place: 'Hostel A', needed_by: null, contact_name: 'Coordinator', contact_phone: '+919000000000', note: '', request_status: 'open', response: answered, donated_at: null }] }));
    if (p === '/api/requests/7/respond') { answered = (route.request().postDataJSON() as { response: string }).response; return route.fulfill(json({ ok: true })); }
    if (p === '/api/admin/stats') return route.fulfill(json({ total: 3, eligible: 2, cooling: 1, unavailable: 0, unconfirmed: 0, noGroup: 0, readyByGroup: { 'O-': 0, 'O+': 1, 'A-': 0, 'A+': 0, 'B-': 0, 'B+': 1, 'AB-': 0, 'AB+': 0 }, lowStock: ['O-'], threshold: 3, openRequests: 1, recentDonations: [{ donated_on: '2026-12-10', kind: 'camp' }] }));
    if (p === '/api/admin/report') return route.fulfill(json({ month: '2026-12', donations: 1, requests: 1, sent: 2, answered: 1, yes: 1, responseRate: 50 }));
    if (p === '/api/admin/health') return route.fulfill(json({ live: true, rows: { donors: 3 }, adminActionsToday: 4, freePlanNote: 'Free plan note.' }));
    if (p === '/api/admin/donors/search') return route.fulfill(json({ donors: [card], nextCursor: null }));
    if (p === '/api/admin/settings') return route.fulfill(json({ settings }));
    if (p === '/api/admin/requests' && method === 'GET') return route.fulfill(json({ requests: [{ id: 7, group_needed: 'B+', units: 2, urgency: 'routine', place: 'Hostel A', status: 'open', created_at: '', sent: 2, yes: 1, donated: 0 }] }));
    if (p === '/api/admin/requests/7') return route.fulfill(json({ request: { status: 'open', group_needed: 'B+', urgency: 'routine', place: 'Hostel A', contact_name: 'C', contact_phone: '+919000000000' }, recipients: [{ donor_id: 1, name: 'Asha', phone: '+919876543210', blood_group: 'B+', response: 'yes', donated_at: null }] }));
    if (p === '/api/admin/requests/preview') return route.fulfill(json({ ranked: [{ ...card, rank: 1, reasons: ['Exact match (B+)'] }], notAvailable: [{ ...card, id: 2, name: 'Rahul', status: { kind: 'cooling_down', eligibleFrom: '2027-02-03' } }], leftOutByContactCap: 0, quietHours: false, sendChunk: 10 }));
    if (p === '/api/admin/audit') return route.fulfill(json({ entries: [{ id: 1, at: '2026-12-13T06:00:00.000Z', action: 'request_sent', target_type: 'request', target_id: '7', detail: '2 donors' }], nextCursor: null }));
    return route.fulfill(json({ error: 'unmocked', message: p }, 404));
  });
}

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
