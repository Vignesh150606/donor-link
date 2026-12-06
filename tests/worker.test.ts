import { describe, expect, it } from 'vitest';
import { addDays } from '../src/domain';
import { ADMIN, CLIENT_ID, DOMAIN, harness, signToken } from './helpers/worker';

const TODAY = '2026-12-13';
const ago = (days: number) => addDays(TODAY, -days);
const request = { groupNeeded: 'B+', units: 2, urgency: 'routine', place: 'Hostel A', contactName: 'Coordinator', contactPhone: '9876543210', note: '' };

async function setup() {
  const h = harness();
  const admin = await h.login(ADMIN);
  return { h, admin };
}

describe('sign-in', () => {
  it('accepts a valid college token and reports admin status from the allow-list', async () => {
    const { h, admin } = await setup();
    const me = await h.json('GET', '/api/me', { cookie: admin });
    expect(me.status).toBe(200);
    expect(me.data.isAdmin).toBe(true);
    const student = await h.login('priya@college.example');
    expect((await h.json('GET', '/api/me', { cookie: student })).data.isAdmin).toBe(false);
  });

  it.each([
    ['wrong audience', { aud: 'someone-else' }],
    ['expired token', { exp: Math.floor(NOW() / 1000) - 10 }],
    ['wrong nonce', { nonce: 'not-the-one' }],
    ['unverified email', { email_verified: false }],
    ['other email domain', { email: 'x@gmail.com', hd: undefined }],
    ['hosted-domain claim missing', { hd: undefined }],
    ['wrong issuer', { iss: 'https://evil.example' }],
  ])('rejects %s', async (_name, claims) => {
    const h = harness();
    await expect(h.login('priya@college.example', { claims })).rejects.toThrow(/login failed: 401/);
  });

  it('rejects a token with a tampered signature and a missing nonce cookie', async () => {
    const h = harness();
    const nonce = ((await (await h.call('GET', '/api/auth/nonce')).json()) as { nonce: string }).nonce;
    const iat = Math.floor(NOW() / 1000);
    const claims = { iss: 'accounts.google.com', aud: CLIENT_ID, sub: 's', email: `a@${DOMAIN}`, email_verified: true, hd: DOMAIN, nonce, iat, exp: iat + 600 };
    const bad = await signToken(claims, { tamper: true });
    expect((await h.call('POST', '/api/auth/google', { body: { credential: bad }, cookie: `__Host-dl_nonce=${nonce}` })).status).toBe(401);
    const good = await signToken(claims);
    expect((await h.call('POST', '/api/auth/google', { body: { credential: good } })).status).toBe(401); // no nonce cookie
    expect((await h.call('POST', '/api/auth/google', { body: { credential: good }, cookie: `__Host-dl_nonce=${nonce}` })).status).toBe(200);
  });

  it('stores only a hash of the session token', async () => {
    const { h, admin } = await setup();
    const token = admin.split('=')[1]!;
    const rows = await h.env.DB.prepare('SELECT token_hash FROM sessions').all<{ token_hash: string }>();
    expect(rows.results.some((r) => r.token_hash === token)).toBe(false);
    expect(rows.results[0]!.token_hash).toHaveLength(64);
  });

  it('refuses writes without the custom header or from another origin, and signed-out requests', async () => {
    const { h, admin } = await setup();
    expect((await h.call('POST', '/api/inbox/read', { cookie: admin, headers: { 'X-DonorLink': '0' } })).status).toBe(403);
    expect((await h.call('POST', '/api/inbox/read', { cookie: admin, headers: { Origin: 'https://evil.example' } })).status).toBe(403);
    expect((await h.call('POST', '/api/inbox/read', { cookie: admin, headers: { Origin: 'https://app.test' } })).status).toBe(200);
    expect((await h.call('GET', '/api/me')).status).toBe(401);
  });

  it('logout ends the session; a blocked user loses access on the next request', async () => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example');
    expect((await h.json('GET', '/api/me', { cookie: a.cookie })).status).toBe(200);
    expect((await h.json('POST', `/api/admin/donors/${a.id}/block`, { cookie: admin, body: { blocked: true } })).status).toBe(200);
    expect((await h.json('GET', '/api/me', { cookie: a.cookie })).status).toBe(401);
    const out = await h.donor('ravi@college.example');
    await h.call('POST', '/api/auth/logout', { cookie: out.cookie, body: {} });
    expect((await h.json('GET', '/api/me', { cookie: out.cookie })).status).toBe(401);
  });

  it('removing an email from ADMIN_EMAILS removes admin access on the next request', async () => {
    const { h, admin } = await setup();
    expect((await h.json('GET', '/api/admin/stats', { cookie: admin })).status).toBe(200);
    h.env.ADMIN_EMAILS = '';
    expect((await h.json('GET', '/api/admin/stats', { cookie: admin })).status).toBe(403);
  });
});

function NOW() { return Date.UTC(2026, 11, 13, 6, 0, 0); }

describe('registration', () => {
  const valid = { name: 'Asha', phone: '98765 43210', bloodGroup: 'B+', sex: 'female', area: 'Hostel A', department: 'CSE', year: 2, lastDonationOn: '', declarations: { over18: true, weight: true, doctorDecides: true }, consents: { store: true, contact: true, notify: false } };

  it('registers a donor and shows their own status', async () => {
    const { h } = await setup();
    const cookie = await h.login('asha@college.example');
    expect((await h.json('POST', '/api/donor', { cookie, body: valid })).status).toBe(201);
    const me = await h.json('GET', '/api/me', { cookie });
    expect(me.data.donor.phone).toBe('+919876543210');
    expect(me.data.donor.status).toEqual({ kind: 'never_donated' });
    expect(me.data.donor.consents).toEqual({ contact: true, notify: false });
  });

  it.each([
    ['a bad phone number', { phone: '12345' }, /10-digit/],
    ['an unknown blood group', { bloodGroup: 'Z+' }, /blood group/],
    ['a future last donation', { lastDonationOn: '2026-12-14' }, /future/],
    ['an impossible date', { lastDonationOn: '2026-02-30' }, /real calendar date/],
    ['an area not on the list', { area: 'Moon base' }, /area/],
    ['a missing declaration', { declarations: { over18: true, weight: false, doctorDecides: true } }, /confirm all three/],
    ['no consent to be contacted', { consents: { store: true, contact: false } }, /agree/],
    ['no consent to store', { consents: { store: false, contact: true } }, /agree/],
  ])('refuses %s', async (_n, patch, message) => {
    const { h } = await setup();
    const cookie = await h.login('asha@college.example');
    const res = await h.json('POST', '/api/donor', { cookie, body: { ...valid, ...patch } });
    expect(res.status).toBe(400);
    expect(res.data.message).toMatch(message);
    expect((await h.json('GET', '/api/me', { cookie })).data.donor).toBeNull();
  });

  it('does not let a second account use the same phone, and does not say whose it is', async () => {
    const { h } = await setup();
    await h.donor('asha@college.example', { phone: '9811111111' });
    const cookie = await h.login('ravi@college.example');
    const res = await h.json('POST', '/api/donor', { cookie, body: { ...valid, phone: '9811111111' } });
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.data)).not.toMatch(/asha/i);
  });

  it('knows the waiting time from a self-reported date', async () => {
    const { h } = await setup();
    const a = await h.donor('asha@college.example', { sex: 'female', lastDonationOn: ago(40) });
    const me = await h.json('GET', '/api/me', { cookie: a.cookie });
    expect(me.data.donor.status).toEqual({ kind: 'cooling_down', eligibleFrom: '2027-03-03' }); // 3 Nov + 4 months = 3 Mar; + 120 days = 3 Mar too
  });
});

describe('who can see what', () => {
  it('a donor cannot use any admin endpoint', async () => {
    const { h } = await setup();
    const a = await h.donor('asha@college.example');
    for (const [m, p] of [['POST', '/api/admin/donors/search'], ['GET', '/api/admin/stats'], ['GET', '/api/admin/export.csv'], ['GET', '/api/admin/audit'], ['GET', '/api/admin/settings'], ['POST', '/api/admin/requests/preview'], ['POST', '/api/admin/import']] as const) {
      expect((await h.call(m, p, { cookie: a.cookie, body: m === 'POST' ? {} : undefined })).status, `${m} ${p}`).toBe(403);
    }
  });

  it('only admins see phone numbers; donors never see other donors', async () => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example');
    const b = await h.donor('ravi@college.example');
    const list = await h.json('POST', '/api/admin/donors/search', { cookie: admin, body: {} });
    expect(list.data.donors).toHaveLength(2);
    expect(list.data.donors[0].phone).toMatch(/^\+91\d{10}$/);
    const mine = await h.json('GET', '/api/me', { cookie: a.cookie });
    expect(JSON.stringify(mine.data)).not.toContain('ravi');
    const bPhone = list.data.donors.find((d: { id: number }) => d.id === b.id).phone;
    expect(JSON.stringify(mine.data)).not.toContain(bPhone);
  });

  it('a donor sees only requests that were sent to them and cannot answer others', async () => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example');
    const b = await h.donor('ravi@college.example');
    const sent = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id] } });
    expect(sent.status).toBe(201);
    expect((await h.json('GET', '/api/inbox', { cookie: a.cookie })).data.items).toHaveLength(1);
    expect((await h.json('GET', '/api/inbox', { cookie: b.cookie })).data.items).toHaveLength(0);
    expect((await h.json('POST', `/api/requests/${sent.data.requestId}/respond`, { cookie: b.cookie, body: { response: 'yes' } })).status).toBe(404);
  });
});

describe('requests, cooling-down and caps (enforced on the server)', () => {
  it('ranks, and lists cooling-down donors as not available', async () => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example', { sex: 'female', lastDonationOn: ago(220) });
    const r = await h.donor('rahul@college.example', { bloodGroup: 'O+', lastDonationOn: ago(40) });
    const pre = await h.json('POST', '/api/admin/requests/preview', { cookie: admin, body: request });
    expect(pre.data.ranked.map((d: { id: number }) => d.id)).toEqual([a.id]);
    expect(pre.data.notAvailable.map((d: { id: number }) => d.id)).toEqual([r.id]);
    expect(pre.data.notAvailable[0].status.kind).toBe('cooling_down');
  });

  it('refuses to send to a cooling-down donor even if the client asks, and creates nothing', async () => {
    const { h, admin } = await setup();
    const r = await h.donor('rahul@college.example', { lastDonationOn: ago(40) });
    const res = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [r.id] } });
    expect(res.status).toBe(409);
    expect(res.data.error).toBe('nobody_to_send');
    expect((await h.json('GET', '/api/admin/requests', { cookie: admin })).data.requests).toHaveLength(0);
    expect((await h.json('GET', '/api/inbox', { cookie: r.cookie })).data.items).toHaveLength(0);
  });

  it('sends to the eligible donors in a mixed selection and reports who was skipped', async () => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example', { lastDonationOn: ago(220) });
    const r = await h.donor('rahul@college.example', { lastDonationOn: ago(40) });
    const res = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id, r.id] } });
    expect(res.data.sent).toEqual([a.id]);
    expect(res.data.skipped).toEqual([r.id]);
  });

  it.each([
    ['no consent to be contacted', async (h: ReturnType<typeof harness>, cookie: string) => { await h.json('POST', '/api/donor/consents', { cookie, body: { contact: false } }); }],
    ['unavailable', async (h: ReturnType<typeof harness>, cookie: string) => { await h.json('POST', '/api/donor/unavailable', { cookie, body: { days: 10 } }); }],
  ])('never sends to a donor who is %s', async (_n, act) => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example');
    await act(h, a.cookie);
    const res = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id] } });
    expect(res.status).toBe(409);
  });

  it('never sends to blocked, imported-unconfirmed or unknown-group donors', async () => {
    const { h, admin } = await setup();
    const blocked = await h.donor('bala@college.example');
    await h.json('POST', `/api/admin/donors/${blocked.id}/block`, { cookie: admin, body: { blocked: true } });
    const unknown = await h.donor('uma@college.example', { bloodGroup: null });
    const imp = await h.json('POST', '/api/admin/import', { cookie: admin, body: { csv: 'name,phone,blood_group\nImran,9822222222,B+', commit: true, attested: true } });
    expect(imp.data.imported).toBe(1);
    const row = await h.env.DB.prepare("SELECT id FROM donors WHERE state = 'imported_unconfirmed'").first<{ id: number }>();
    const res = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [blocked.id, unknown.id, row!.id] } });
    expect(res.status).toBe(409);
  });

  it('does not ask the same donor twice within the contact cap, unless critical and confirmed', async () => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example', { lastDonationOn: ago(220) });
    expect((await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id] } })).status).toBe(201);
    h.clock.now = new Date(h.clock.now.getTime() + 3_600_000); // one hour later
    const again = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id] } });
    expect(again.status).toBe(409);
    const critical = { ...request, urgency: 'critical', donorIds: [a.id] };
    expect((await h.json('POST', '/api/admin/requests', { cookie: admin, body: critical })).status).toBe(409); // not confirmed
    const ok = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...critical, criticalConfirmed: true } });
    expect(ok.status).toBe(201);
    expect(ok.data.sent).toEqual([a.id]);
    // After 72 hours a routine request works again.
    h.clock.now = new Date(h.clock.now.getTime() + 73 * 3_600_000);
    expect((await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id] } })).status).toBe(201);
  });

  it('keeps a cooling-down donor out even for a confirmed critical request', async () => {
    const { h, admin } = await setup();
    const r = await h.donor('rahul@college.example', { lastDonationOn: ago(40) });
    const res = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, urgency: 'critical', criticalConfirmed: true, donorIds: [r.id] } });
    expect(res.status).toBe(409);
  });

  it('blocks non-critical sends in quiet hours and asks for confirmation on critical ones', async () => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example');
    h.clock.now = new Date(Date.UTC(2026, 11, 13, 17, 30)); // 23:00 IST
    const routine = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id] } });
    expect(routine.data.error).toBe('quiet_hours');
    const crit = { ...request, urgency: 'critical', donorIds: [a.id] };
    expect((await h.json('POST', '/api/admin/requests', { cookie: admin, body: crit })).data.error).toBe('confirm_critical');
    expect((await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...crit, criticalConfirmed: true } })).status).toBe(201);
  });

  it('limits one send to the chunk size and validates the request', async () => {
    const { h, admin } = await setup();
    const ids = Array.from({ length: 11 }, (_, i) => i + 1);
    expect((await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: ids } })).data.error).toBe('too_many');
    const bad = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, units: 0, donorIds: [1] } });
    expect(bad.status).toBe(400);
    expect((await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, note: 'x'.repeat(141), donorIds: [1] } })).status).toBe(400);
    expect((await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, contactPhone: '123', donorIds: [1] } })).status).toBe(400);
  });
});

describe('responses, donations and closing', () => {
  async function sent() {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example', { sex: 'female', lastDonationOn: ago(220) });
    const b = await h.donor('ravi@college.example', { lastDonationOn: ago(200) });
    const res = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id, b.id] } });
    return { h, admin, a, b, id: res.data.requestId as number };
  }

  it('records a donor response and shows it to the admin', async () => {
    const { h, admin, a, id } = await sent();
    expect((await h.json('POST', `/api/requests/${id}/respond`, { cookie: a.cookie, body: { response: 'yes' } })).status).toBe(200);
    const detail = await h.json('GET', `/api/admin/requests/${id}`, { cookie: admin });
    expect(detail.data.recipients.find((r: { donor_id: number }) => r.donor_id === a.id).response).toBe('yes');
    expect((await h.json('POST', `/api/requests/${id}/respond`, { cookie: a.cookie, body: { response: 'maybe' } })).status).toBe(400);
  });

  it('keeps one row and a valid answer when two answers arrive at the same moment', async () => {
    const { h, a, id } = await sent();
    const results = await Promise.all([
      h.json('POST', `/api/requests/${id}/respond`, { cookie: a.cookie, body: { response: 'yes' } }),
      h.json('POST', `/api/requests/${id}/respond`, { cookie: a.cookie, body: { response: 'no' } }),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    const rows = await h.env.DB.prepare('SELECT response FROM request_recipients WHERE request_id = ? AND donor_id = ?').bind(id, a.id).all<{ response: string }>();
    expect(rows.results).toHaveLength(1);
    expect(['yes', 'no']).toContain(rows.results[0]!.response);
  });

  it('records a donation once even if two coordinators press the button together, and starts the waiting time', async () => {
    const { h, admin, a, id } = await sent();
    const body = { donorIds: [a.id], donatedOn: TODAY, kind: 'emergency', requestId: id };
    const both = await Promise.all([h.json('POST', '/api/admin/donations', { cookie: admin, body }), h.json('POST', '/api/admin/donations', { cookie: admin, body })]);
    expect(both.every((r) => r.status === 200)).toBe(true);
    const n = await h.env.DB.prepare('SELECT COUNT(*) AS n FROM donations WHERE donor_id = ?').bind(a.id).first<{ n: number }>();
    expect(n!.n).toBe(1);
    const me = await h.json('GET', '/api/me', { cookie: a.cookie });
    expect(me.data.donor.status).toEqual({ kind: 'cooling_down', eligibleFrom: '2027-04-13' }); // woman: 4 months
    expect(me.data.donor.verifiedLastOn).toBe(TODAY);
    const inbox = await h.json('GET', '/api/inbox', { cookie: a.cookie });
    expect(inbox.data.items.map((i: { kind: string }) => i.kind)).toContain('thanks');
    // They are now out of the next ranking.
    const pre = await h.json('POST', '/api/admin/requests/preview', { cookie: admin, body: request });
    expect(pre.data.notAvailable.map((d: { id: number }) => d.id)).toContain(a.id);
  });

  it('camp mode records many donors for one date and rejects future dates', async () => {
    const { h, admin, a, b } = await sent();
    expect((await h.json('POST', '/api/admin/donations', { cookie: admin, body: { donorIds: [a.id, b.id], donatedOn: '2026-12-14', kind: 'camp' } })).status).toBe(400);
    const ok = await h.json('POST', '/api/admin/donations', { cookie: admin, body: { donorIds: [a.id, b.id], donatedOn: '2026-12-10', kind: 'camp' } });
    expect(ok.data).toEqual({ recorded: 2, alreadyRecorded: 0 });
    const again = await h.json('POST', '/api/admin/donations', { cookie: admin, body: { donorIds: [a.id, b.id], donatedOn: '2026-12-10', kind: 'camp' } });
    expect(again.data).toEqual({ recorded: 0, alreadyRecorded: 2 });
  });

  it('uses the later of the self-reported and verified dates', async () => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example', { lastDonationOn: ago(300) });
    await h.json('POST', '/api/admin/donations', { cookie: admin, body: { donorIds: [a.id], donatedOn: ago(10), kind: 'camp' } });
    expect((await h.json('GET', '/api/me', { cookie: a.cookie })).data.donor.status.kind).toBe('cooling_down');
    // An older verified date never makes a donor eligible sooner.
    await h.json('POST', '/api/admin/donations', { cookie: admin, body: { donorIds: [a.id], donatedOn: ago(250), kind: 'hospital' } });
    expect((await h.json('GET', '/api/me', { cookie: a.cookie })).data.donor.verifiedLastOn).toBe(ago(10));
  });

  it('closing a request tells donors who did not donate, and blocks later answers', async () => {
    const { h, admin, a, b, id } = await sent();
    await h.json('POST', '/api/admin/donations', { cookie: admin, body: { donorIds: [a.id], donatedOn: TODAY, kind: 'emergency', requestId: id } });
    expect((await h.json('POST', `/api/admin/requests/${id}/close`, { cookie: admin, body: { status: 'fulfilled' } })).status).toBe(200);
    expect((await h.json('POST', `/api/admin/requests/${id}/close`, { cookie: admin, body: { status: 'cancelled' } })).status).toBe(409);
    const kinds = async (c: string) => (await h.json('GET', '/api/inbox', { cookie: c })).data.items.map((i: { kind: string }) => i.kind);
    expect(await kinds(b.cookie)).toContain('closed');
    expect(await kinds(a.cookie)).not.toContain('closed');
    const late = await h.json('POST', `/api/requests/${id}/respond`, { cookie: b.cookie, body: { response: 'yes' } });
    expect(late.status).toBe(409);
  });

  it('a donor sees the coordinator contact but never the patient or another donor', async () => {
    const { h, a } = await sent();
    const item = (await h.json('GET', '/api/inbox', { cookie: a.cookie })).data.items[0];
    expect(item.contact_phone).toBe('+919876543210');
    expect(Object.keys(item).sort()).toEqual(['contact_name', 'contact_phone', 'created_at', 'donated_at', 'group_needed', 'id', 'kind', 'needed_by', 'note', 'place', 'read_at', 'request_id', 'request_status', 'response', 'units', 'urgency']);
  });
});

describe('consent withdrawal and deletion', () => {
  it('withdrawing consent to be contacted stops requests at once, and can be given back', async () => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example');
    await h.json('POST', '/api/donor/consents', { cookie: a.cookie, body: { contact: false } });
    const pre = await h.json('POST', '/api/admin/requests/preview', { cookie: admin, body: request });
    expect(pre.data.ranked).toHaveLength(0);
    await h.json('POST', '/api/donor/consents', { cookie: a.cookie, body: { contact: true } });
    expect((await h.json('POST', '/api/admin/requests/preview', { cookie: admin, body: request })).data.ranked).toHaveLength(1);
  });

  it('"delete my data" removes the donor, their history and their account, and ends the session', async () => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example', { name: 'Asha Unique' });
    await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id] } });
    await h.json('POST', '/api/admin/donations', { cookie: admin, body: { donorIds: [a.id], donatedOn: ago(5), kind: 'camp' } });
    expect((await h.json('DELETE', '/api/donor', { cookie: a.cookie })).status).toBe(200);
    for (const t of ['donors', 'donations', 'request_recipients', 'notifications_inbox', 'push_subscriptions']) {
      expect((await h.env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first<{ n: number }>())!.n, t).toBe(0);
    }
    expect(await h.env.DB.prepare("SELECT id FROM users WHERE email = 'asha@college.example'").first()).toBeNull();
    expect((await h.json('GET', '/api/me', { cookie: a.cookie })).status).toBe(401);
    const log = JSON.stringify((await h.env.DB.prepare('SELECT * FROM audit_log').all()).results);
    expect(log).not.toContain('Asha');
    expect(log).toContain('donor_deleted');
  });

  it('an admin can delete a donor, and it is audited', async () => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example');
    expect((await h.json('DELETE', `/api/admin/donors/${a.id}`, { cookie: admin })).status).toBe(200);
    expect((await h.json('POST', '/api/admin/donors/search', { cookie: admin, body: {} })).data.donors).toHaveLength(0);
    const audit = await h.json('GET', '/api/admin/audit', { cookie: admin });
    expect(audit.data.entries[0].action).toBe('donor_deleted');
  });
});

describe('CSV import and export', () => {
  it('a claimed imported record becomes active and shows in Activity as import_confirmed (D-31)', async () => {
    const { h, admin } = await setup();
    await h.json('POST', '/api/admin/import', { cookie: admin, body: { csv: 'name,phone,blood_group\nImran,9822222222,B+', commit: true, attested: true } });
    const cookie = await h.login('imran@college.example');
    const res = await h.json('POST', '/api/donor', {
      cookie,
      body: { name: 'Imran', phone: '9822222222', bloodGroup: 'B+', sex: 'male', area: 'Hostel A', department: 'CSE', year: 2, lastDonationOn: '', declarations: { over18: true, weight: true, doctorDecides: true }, consents: { store: true, contact: true, notify: false } },
    });
    expect([200, 201]).toContain(res.status);
    const row = await h.env.DB.prepare("SELECT state FROM donors WHERE phone = '+919822222222' OR phone = '9822222222'").first<{ state: string }>();
    expect(row?.state).toBe('active');
    const audit = await h.json('GET', '/api/admin/audit', { cookie: admin });
    expect(audit.data.entries[0].action).toBe('import_confirmed');
  });

  const csv = 'name,phone,blood_group,sex,area,year,last_donation_date\nAnil,98100 00001,O+,male,Hostel A,2,\nBad Phone,123,A+,,,,\nAnil Again,9810000001,O+,,,,\nBeth,9810000002,Z+,,,,\nCara,9810000003,AB-,female,Moon,,\nDev,9810000004,,,,,2026-12-20';

  it('previews every row with its error and imports nothing without a commit', async () => {
    const { h, admin } = await setup();
    const res = await h.json('POST', '/api/admin/import', { cookie: admin, body: { csv } });
    expect(res.data.valid).toBe(1);
    expect(res.data.imported).toBe(0);
    const errors = Object.fromEntries(res.data.rows.map((r: { line: number; errors: string[] }) => [r.line, r.errors.join('; ')]));
    expect(errors[2]).toBe('');
    expect(errors[3]).toMatch(/phone is not a valid/);
    expect(errors[4]).toMatch(/appears twice/);
    expect(errors[5]).toMatch(/blood_group is not valid/);
    expect(errors[6]).toMatch(/area is not in the area list/);
    expect(errors[7]).toMatch(/not in the future/);
    expect((await h.env.DB.prepare('SELECT COUNT(*) AS n FROM donors').first<{ n: number }>())!.n).toBe(0);
  });

  it('needs the consent attestation to commit, then keeps imported donors out of every request', async () => {
    const { h, admin } = await setup();
    expect((await h.json('POST', '/api/admin/import', { cookie: admin, body: { csv, commit: true } })).data.error).toBe('attestation');
    const ok = await h.json('POST', '/api/admin/import', { cookie: admin, body: { csv, commit: true, attested: true } });
    expect(ok.data.imported).toBe(1);
    const pre = await h.json('POST', '/api/admin/requests/preview', { cookie: admin, body: { ...request, groupNeeded: 'O+' } });
    expect(pre.data.ranked).toHaveLength(0);
    // The duplicate is caught on a second import.
    const second = await h.json('POST', '/api/admin/import', { cookie: admin, body: { csv: 'name,phone\nAnil,9810000001' } });
    expect(second.data.rows[0].errors.join()).toMatch(/already registered/);
  });

  it('an imported donor becomes active only after signing in and giving consent', async () => {
    const { h, admin } = await setup();
    await h.json('POST', '/api/admin/import', { cookie: admin, body: { csv: 'name,phone,blood_group\nAnil,9810000001,O+', commit: true, attested: true } });
    const cookie = await h.login('anil@college.example');
    const res = await h.json('POST', '/api/donor', { cookie, body: { name: 'Anil', phone: '9810000001', bloodGroup: 'O+', sex: 'male', area: 'Hostel A', declarations: { over18: true, weight: true, doctorDecides: true }, consents: { store: true, contact: true } } });
    expect(res.status).toBe(200);
    const pre = await h.json('POST', '/api/admin/requests/preview', { cookie: admin, body: { ...request, groupNeeded: 'O+' } });
    expect(pre.data.ranked).toHaveLength(1);
    expect((await h.env.DB.prepare('SELECT COUNT(*) AS n FROM donors').first<{ n: number }>())!.n).toBe(1);
  });

  it('exports without phone numbers and escapes spreadsheet formulas', async () => {
    const { h, admin } = await setup();
    await h.donor('evil@college.example', { name: '=HYPERLINK("http://x","click")', department: '+cmd|calc' });
    const res = await h.call('GET', '/api/admin/export.csv', { cookie: admin });
    const text = await res.text();
    expect(res.headers.get('Content-Type')).toContain('text/csv');
    expect(text).not.toMatch(/\+91\d{10}/);
    expect(text).not.toMatch(/phone/i);
    expect(text).toContain(`"'=HYPERLINK(""http://x"",""click"")"`);
    expect(text).toContain("'+cmd|calc");
    const lines = text.trim().split('\r\n');
    expect(lines[0]).toBe('id,name,blood_group,sex,area,department,year,state,status,last_donation_on,verified_last_on');
  });
});

describe('live mode, settings, health and reports', () => {
  it('switching live mode off shows the busy message but lets an admin switch it back on', async () => {
    const { h, admin } = await setup();
    const a = await h.donor('asha@college.example');
    expect((await h.json('PUT', '/api/admin/settings', { cookie: admin, body: { liveMode: false } })).status).toBe(200);
    expect((await h.json('GET', '/api/health')).data).toEqual({ ok: true, live: false });
    expect((await h.json('GET', '/api/inbox', { cookie: a.cookie })).data.error).toBe('live_off');
    expect((await h.json('GET', '/api/admin/stats', { cookie: admin })).status).toBe(503);
    expect((await h.json('PUT', '/api/admin/settings', { cookie: a.cookie, body: { liveMode: true } })).status).toBe(503);
    expect((await h.json('PUT', '/api/admin/settings', { cookie: admin, body: { liveMode: true } })).status).toBe(200);
    expect((await h.json('GET', '/api/inbox', { cookie: a.cookie })).status).toBe(200);
  });

  it('validates settings and applies a changed interval to eligibility straight away', async () => {
    const { h, admin } = await setup();
    expect((await h.json('PUT', '/api/admin/settings', { cookie: admin, body: { minWeightKg: 10 } })).status).toBe(400);
    expect((await h.json('PUT', '/api/admin/settings', { cookie: admin, body: { nope: 1 } })).status).toBe(400);
    const a = await h.donor('asha@college.example', { sex: 'female', lastDonationOn: ago(100) });
    expect((await h.json('GET', '/api/me', { cookie: a.cookie })).data.donor.status.kind).toBe('cooling_down');
    const iv = { male: { months: 3, days: 90 }, female: { months: 3, days: 90 }, unspecified: { months: 4, days: 120 } };
    await h.json('PUT', '/api/admin/settings', { cookie: admin, body: { intervals: iv } });
    expect((await h.json('GET', '/api/me', { cookie: a.cookie })).data.donor.status.kind).toBe('eligible');
  });

  it('shows the dashboard, low stock, report and health', async () => {
    const { h, admin } = await setup();
    await h.donor('asha@college.example', { lastDonationOn: ago(220) });
    await h.donor('rahul@college.example', { lastDonationOn: ago(30) });
    const stats = (await h.json('GET', '/api/admin/stats', { cookie: admin })).data;
    expect(stats).toMatchObject({ total: 2, eligible: 1, cooling: 1, unavailable: 0, openRequests: 0 });
    expect(stats.readyByGroup['B+']).toBe(1);
    expect(stats.lowStock).toContain('O-');
    expect(stats.lowStock).toContain('B+'); // 1 is below the default threshold of 3
    const report = (await h.json('GET', '/api/admin/report?month=2026-12', { cookie: admin })).data;
    expect(report).toMatchObject({ month: '2026-12', donations: 0, requests: 0, sent: 0, responseRate: null });
    expect((await h.json('GET', '/api/admin/report?month=2026-13', { cookie: admin })).status).toBe(400);
    const health = (await h.json('GET', '/api/admin/health', { cookie: admin })).data;
    expect(health.rows.donors).toBe(2);
  });

  it('lists donors with filters and keyset paging of 30', async () => {
    const { h, admin } = await setup();
    for (let i = 0; i < 32; i++) await h.donor(`s${i}@college.example`, { bloodGroup: i % 2 === 0 ? 'O+' : 'A+' });
    const first = (await h.json('POST', '/api/admin/donors/search', { cookie: admin, body: {} })).data;
    expect(first.donors).toHaveLength(30);
    const next = (await h.json('POST', '/api/admin/donors/search', { cookie: admin, body: { cursor: first.nextCursor } })).data;
    expect(next.donors).toHaveLength(2);
    expect(next.nextCursor).toBeNull();
    const group = (await h.json('POST', '/api/admin/donors/search', { cookie: admin, body: { group: 'A+' } })).data;
    expect(group.donors).toHaveLength(16);
    expect((await h.json('POST', '/api/admin/donors/search', { cookie: admin, body: { q: 's31' } })).data.donors).toHaveLength(1);
  });
});

describe('D1 free-plan limits (the test database counts queries and bound values)', () => {
  it('imports the largest allowed file and records the largest camp in one call each', async () => {
    const { h, admin } = await setup();
    const lines = ['name,phone,blood_group'];
    for (let i = 0; i < 500; i++) lines.push(`Donor ${i},${9100000000 + i},O+`);
    const imp = await h.json('POST', '/api/admin/import', { cookie: admin, body: { csv: lines.join('\n'), commit: true, attested: true } });
    expect(imp.status).toBe(200);
    expect(imp.data.imported).toBe(500);
    const ids = Array.from({ length: 80 }, (_, i) => i + 1);
    const camp = await h.json('POST', '/api/admin/donations', { cookie: admin, body: { donorIds: ids, donatedOn: '2026-12-10', kind: 'camp' } });
    expect(camp.data.recorded).toBe(80);
    expect((await h.json('POST', '/api/admin/donations', { cookie: admin, body: { donorIds: [...ids, 81], donatedOn: '2026-12-10', kind: 'camp' } })).status).toBe(400);
    expect((await h.json('POST', '/api/admin/donors/search', { cookie: admin, body: {} })).data.donors).toHaveLength(30);
    expect((await h.json('GET', '/api/admin/stats', { cookie: admin })).data.total).toBe(500);
  });

  it('never puts a name, phone number or blood group in a URL the app calls', async () => {
    const files = ['src/live/AdminApp.tsx', 'src/live/DonorApp.tsx', 'src/live/SignIn.tsx', 'src/live/Shell.tsx'];
    const { readFileSync } = await import('node:fs');
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/['"`]\/api\/[^'"`]*\?[^'"`]*(q|name|phone|group)=/);
    }
  });
});

describe('allowing any Google account (ALLOWED_EMAIL_DOMAINS="*")', () => {
  it('lets a verified gmail account sign in, but still refuses an unverified email and keeps admin to the list', async () => {
    const h = harness({ env: { ALLOWED_EMAIL_DOMAINS: '*' } });
    const cookie = await h.login('student@gmail.com', { claims: { hd: undefined } });
    const me = await h.json('GET', '/api/me', { cookie });
    expect(me.status).toBe(200);
    expect(me.data.isAdmin).toBe(false);
    await expect(h.login('x@gmail.com', { claims: { email_verified: false } })).rejects.toThrow(/login failed: 401/);
    const admin = await h.login(ADMIN);
    expect((await h.json('GET', '/api/me', { cookie: admin })).data.isAdmin).toBe(true);
  });
});
