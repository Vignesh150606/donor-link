import { describe, expect, it } from 'vitest';
import { addDays } from '../src/domain';
import { b64uEncode } from '../src/worker/push';
import type { NotificationSender, PushKind, PushOutcome, PushSub } from '../src/worker/push';
import { ADMIN, harness } from './helpers/worker';

const TODAY = '2026-12-13';
const request = { groupNeeded: 'B+', units: 2, urgency: 'routine', place: 'Hostel A', contactName: 'Coordinator', contactPhone: '9876543210', note: '' };

/** Records every push instead of calling the network. `outcome` decides what the "push service" answers. */
function recorder(outcome: (s: PushSub) => PushOutcome = () => 'ok') {
  const calls: { endpoint: string; kind: PushKind; donorId: number }[] = [];
  const sender: NotificationSender = { async send(sub, kind) { calls.push({ endpoint: sub.endpoint, kind, donorId: sub.donor_id }); return outcome(sub); } };
  return { calls, sender };
}

const key = (first: number) => { const b = new Uint8Array(65).fill(7); b[0] = first; return b64uEncode(b); };
const subscription = (n: number) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/device-${n}`, keys: { p256dh: key(4), auth: b64uEncode(new Uint8Array(16).fill(9)) } });

async function setup(outcome?: (s: PushSub) => PushOutcome) {
  const rec = recorder(outcome);
  const h = harness({ sender: rec.sender });
  const admin = await h.login(ADMIN);
  const subscribe = async (cookie: string, n: number) => h.json('POST', '/api/push/subscribe', { cookie, body: subscription(n) });
  return { h, admin, subscribe, ...rec };
}

describe('subscribing a phone', () => {
  it('stores a valid subscription and is idempotent for the same address', async () => {
    const { h, subscribe } = await setup();
    const a = await h.donor('asha@college.example');
    expect((await subscribe(a.cookie, 1)).status).toBe(201);
    expect((await subscribe(a.cookie, 1)).status).toBe(201);
    const n = await h.env.DB.prepare('SELECT COUNT(*) AS n FROM push_subscriptions').first<{ n: number }>();
    expect(n!.n).toBe(1);
  });

  it('refuses addresses outside the known push services and malformed keys', async () => {
    const { h } = await setup();
    const a = await h.donor('asha@college.example');
    for (const endpoint of ['https://evil.example/x', 'http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.evil.example/x']) {
      const res = await h.json('POST', '/api/push/subscribe', { cookie: a.cookie, body: { ...subscription(1), endpoint } });
      expect(res.status, endpoint).toBe(400);
    }
    const bad = await h.json('POST', '/api/push/subscribe', { cookie: a.cookie, body: { endpoint: subscription(1).endpoint, keys: { p256dh: 'AAAA', auth: 'AAAA' } } });
    expect(bad.status).toBe(400);
    expect((await h.env.DB.prepare('SELECT COUNT(*) AS n FROM push_subscriptions').first<{ n: number }>())!.n).toBe(0);
  });

  it('needs notification consent, and withdrawing it forgets every phone', async () => {
    const { h, subscribe } = await setup();
    const quiet = await h.donor('quiet@college.example', { consents: { store: true, contact: true, notify: false } });
    const refused = await subscribe(quiet.cookie, 1);
    expect(refused.status).toBe(409);
    expect(refused.data.error).toBe('consent_needed');

    const a = await h.donor('asha@college.example');
    await subscribe(a.cookie, 2); await subscribe(a.cookie, 3);
    await h.json('POST', '/api/donor/consents', { cookie: a.cookie, body: { notify: false } });
    expect((await h.env.DB.prepare('SELECT COUNT(*) AS n FROM push_subscriptions WHERE donor_id = ?').bind(a.id).first<{ n: number }>())!.n).toBe(0);
  });

  it('keeps at most 5 phones per donor (the newest) and lets a donor remove only their own', async () => {
    const { h, subscribe } = await setup();
    const a = await h.donor('asha@college.example');
    const b = await h.donor('bala@college.example');
    for (let i = 1; i <= 7; i++) await subscribe(a.cookie, i);
    await subscribe(b.cookie, 50);
    const mine = await h.env.DB.prepare('SELECT endpoint FROM push_subscriptions WHERE donor_id = ? ORDER BY id').bind(a.id).all<{ endpoint: string }>();
    expect(mine.results.map((r) => r.endpoint.slice(-8))).toEqual(['device-3', 'device-4', 'device-5', 'device-6', 'device-7']);
    await h.json('POST', '/api/push/unsubscribe', { cookie: a.cookie, body: { endpoint: subscription(50).endpoint } }); // Bala's phone
    expect((await h.env.DB.prepare('SELECT COUNT(*) AS n FROM push_subscriptions WHERE donor_id = ?').bind(b.id).first<{ n: number }>())!.n).toBe(1);
    await h.json('POST', '/api/push/unsubscribe', { cookie: a.cookie, body: { endpoint: subscription(7).endpoint } });
    expect((await h.env.DB.prepare('SELECT COUNT(*) AS n FROM push_subscriptions WHERE donor_id = ?').bind(a.id).first<{ n: number }>())!.n).toBe(4);
  });

  it('deleting my data removes my phones', async () => {
    const { h, subscribe } = await setup();
    const a = await h.donor('asha@college.example');
    await subscribe(a.cookie, 1);
    await h.json('DELETE', '/api/donor', { cookie: a.cookie });
    expect((await h.env.DB.prepare('SELECT COUNT(*) AS n FROM push_subscriptions').first<{ n: number }>())!.n).toBe(0);
  });
});

describe('push when a request is sent', () => {
  it('pushes only the kind code to a donor who agreed, and records the channel', async () => {
    const { h, admin, subscribe, calls } = await setup();
    const a = await h.donor('asha@college.example');
    await subscribe(a.cookie, 1);
    const res = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id] } });
    expect(res.status).toBe(201);
    expect(res.data.pushed).toBe(1);
    expect(calls).toEqual([{ endpoint: subscription(1).endpoint, kind: 'request', donorId: a.id }]);
    const row = await h.env.DB.prepare('SELECT channel, push_result FROM request_recipients WHERE donor_id = ?').bind(a.id).first<{ channel: string; push_result: string }>();
    expect(row).toEqual({ channel: 'push', push_result: 'ok' });
    // The inbox row is written either way.
    expect((await h.env.DB.prepare("SELECT COUNT(*) AS n FROM notifications_inbox WHERE donor_id = ? AND kind = 'request'").bind(a.id).first<{ n: number }>())!.n).toBe(1);
  });

  it('does not push to a muted donor, but the request still reaches the inbox', async () => {
    const { h, admin, subscribe, calls } = await setup();
    const a = await h.donor('asha@college.example');
    await subscribe(a.cookie, 1);
    await h.json('POST', '/api/donor/mute', { cookie: a.cookie, body: { days: 7 } });
    const res = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id] } });
    expect(res.data.sent).toEqual([a.id]);
    expect(res.data.pushed).toBe(0);
    expect(calls).toHaveLength(0);
    const row = await h.env.DB.prepare('SELECT channel FROM request_recipients WHERE donor_id = ?').bind(a.id).first<{ channel: string }>();
    expect(row!.channel).toBe('inbox');
  });

  it('never pushes to someone the server refused to send to (cooling down, blocked)', async () => {
    const { h, admin, subscribe, calls } = await setup();
    const cooling = await h.donor('cool@college.example', { lastDonationOn: addDays(TODAY, -10) });
    const blocked = await h.donor('bala@college.example');
    const ok = await h.donor('ok@college.example');
    for (const [i, d] of [cooling, blocked, ok].entries()) await subscribe(d.cookie, i + 1);
    await h.json('POST', `/api/admin/donors/${blocked.id}/block`, { cookie: admin, body: { blocked: true } });
    const res = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [cooling.id, blocked.id, ok.id] } });
    expect(res.data.sent).toEqual([ok.id]);
    expect(calls.map((c) => c.donorId)).toEqual([ok.id]);
  });

  it('a failed push is recorded and loses nothing; a dead address (410) is removed', async () => {
    const { h, admin, subscribe } = await setup((s) => (s.endpoint.endsWith('device-1') ? 'failed' : 'gone'));
    const a = await h.donor('asha@college.example');
    const b = await h.donor('bala@college.example');
    await subscribe(a.cookie, 1); await subscribe(b.cookie, 2);
    const res = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id, b.id] } });
    expect(res.status).toBe(201);
    expect(res.data.pushed).toBe(0);
    const rows = await h.env.DB.prepare('SELECT donor_id, channel, push_result FROM request_recipients ORDER BY donor_id').all<{ donor_id: number; channel: string; push_result: string }>();
    expect(rows.results).toEqual([{ donor_id: a.id, channel: 'inbox', push_result: 'failed' }, { donor_id: b.id, channel: 'inbox', push_result: 'failed' }]);
    const left = await h.env.DB.prepare('SELECT donor_id FROM push_subscriptions').all<{ donor_id: number }>();
    expect(left.results.map((r) => r.donor_id)).toEqual([a.id]); // only the failed (not gone) one is kept
    expect((await h.json('GET', '/api/inbox', { cookie: b.cookie })).data.items).toHaveLength(1);
  });

  it('works with no push configured at all (inbox only)', async () => {
    const h = harness({ sender: null });
    const admin = await h.login(ADMIN);
    const a = await h.donor('asha@college.example');
    const res = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id] } });
    expect(res.status).toBe(201);
    expect(res.data.pushed).toBe(0);
  });

  it('reports the public key to the page only when both keys are set', async () => {
    const off = harness();
    const a = await off.donor('asha@college.example');
    expect((await off.json('GET', '/api/me', { cookie: a.cookie })).data.config.vapidPublicKey).toBeNull();
    const on = harness({ env: { VAPID_PUBLIC_KEY: 'PUBLIC', VAPID_PRIVATE_KEY: 'PRIVATE' } });
    const b = await on.donor('bala@college.example');
    const me = await on.json('GET', '/api/me', { cookie: b.cookie });
    expect(me.data.config.vapidPublicKey).toBe('PUBLIC');
    expect(JSON.stringify(me.data)).not.toContain('PRIVATE');
  });
});

describe('push for closing a request and for thanks', () => {
  it('tells the people asked who have not donated that the request closed', async () => {
    const { h, admin, subscribe, calls } = await setup();
    const a = await h.donor('asha@college.example');
    const b = await h.donor('bala@college.example');
    await subscribe(a.cookie, 1); await subscribe(b.cookie, 2);
    const sent = await h.json('POST', '/api/admin/requests', { cookie: admin, body: { ...request, donorIds: [a.id, b.id] } });
    await h.json('POST', '/api/admin/donations', { cookie: admin, body: { donorIds: [a.id], donatedOn: TODAY, kind: 'emergency', requestId: sent.data.requestId } });
    calls.length = 0;
    await h.json('POST', `/api/admin/requests/${sent.data.requestId}/close`, { cookie: admin, body: { status: 'fulfilled' } });
    expect(calls).toEqual([{ endpoint: subscription(2).endpoint, kind: 'closed', donorId: b.id }]);
  });

  it('sends a thank-you push when a donation is recorded, once per recording', async () => {
    const { h, admin, subscribe, calls } = await setup();
    const a = await h.donor('asha@college.example');
    await subscribe(a.cookie, 1);
    const body = { donorIds: [a.id], donatedOn: TODAY, kind: 'camp' };
    await h.json('POST', '/api/admin/donations', { cookie: admin, body });
    expect(calls).toEqual([{ endpoint: subscription(1).endpoint, kind: 'thanks', donorId: a.id }]);
    await h.json('POST', '/api/admin/donations', { cookie: admin, body }); // same donor, same date, same kind
    expect(calls).toHaveLength(1);
  });

  it('keeps closing and thank-you pushes out of quiet hours (the inbox still gets them)', async () => {
    const { h, admin, subscribe, calls } = await setup();
    const a = await h.donor('asha@college.example');
    await subscribe(a.cookie, 1);
    h.clock.now = new Date(Date.UTC(2026, 11, 13, 17, 0, 0)); // 22:30 IST
    await h.json('POST', '/api/admin/donations', { cookie: admin, body: { donorIds: [a.id], donatedOn: TODAY, kind: 'camp' } });
    expect(calls).toHaveLength(0);
    expect((await h.env.DB.prepare("SELECT COUNT(*) AS n FROM notifications_inbox WHERE kind = 'thanks'").first<{ n: number }>())!.n).toBe(1);
  });

  it('pushes to at most 25 phones in one call', async () => {
    const { h, admin, subscribe, calls } = await setup();
    const ids: number[] = [];
    for (let i = 0; i < 30; i++) { const d = await h.donor(`d${i}@college.example`); await subscribe(d.cookie, i); ids.push(d.id); }
    await h.json('POST', '/api/admin/donations', { cookie: admin, body: { donorIds: ids, donatedOn: TODAY, kind: 'camp' } });
    expect(calls).toHaveLength(25);
  });
});
