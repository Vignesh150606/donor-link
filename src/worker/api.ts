// Routing, sign-in and the donor's own endpoints. Admin endpoints live in admin.ts.
import {
  addDays, isBloodGroup, istDate, normalizeIndianMobile, validateLastDonation, type BloodGroup, type Sex,
} from '../domain';
import { AuthError, NONCE_COOKIE, SESSION_COOKIE, cookie, createSession, endSession, isAdminEmail, randomToken, readCookie, userFromRequest, verifyGoogleIdToken } from './auth';
import { adminRoutes } from './admin';
import { audit, type Ctx, type Deps } from './ctx';
import { donorByUser, eraseDonor, safeStatus, type DonorRow } from './donors';
import { list, type Env } from './env';
import { csrfOk, fail, json, readJson } from './http';
import { isAllowedEndpoint, validKeys, webPushSender } from './push';
import { loadSettings } from './settings';

type Handler = (c: Ctx) => Promise<Response>;
const routes: { method: string; re: RegExp; admin: boolean; run: Handler }[] = [];
export function route(method: string, path: string, admin: boolean, run: Handler): void {
  routes.push({ method, re: new RegExp(`^${path.replace(/:[a-z]+/gi, '([^/]+)')}$`), admin, run });
}

const sexes: Sex[] = ['male', 'female', 'unspecified'];

// ------------------------------------------------------------------ entry point

export async function handleApi(req: Request, env: Env, deps: Deps): Promise<Response> {
  const started = Date.now();
  const url = new URL(req.url);
  const now = deps.now();
  let res: Response;
  try {
    res = await dispatch(req, url, env, deps, now);
  } catch (e) {
    // Never log request bodies or identity: only the route and the error type.
    console.error(JSON.stringify({ route: url.pathname, error: e instanceof Error ? e.name : 'unknown' }));
    res = fail(500, 'server_error', 'Something went wrong on our side. Try again in a minute.');
  }
  (deps.log ?? console.log)(JSON.stringify({ route: url.pathname, method: req.method, status: res.status, ms: Date.now() - started }));
  return res;
}

async function dispatch(req: Request, url: URL, env: Env, deps: Deps, now: Date): Promise<Response> {
  if (!csrfOk(req)) return fail(403, 'csrf', 'This request was blocked. Reload the page and try again.');
  const settings = await loadSettings(env.DB, env);
  const path = url.pathname;

  if (path === '/api/health' && req.method === 'GET') return json({ ok: true, live: settings.liveMode });
  if (path === '/api/config' && req.method === 'GET') {
    return json({ googleClientId: env.GOOGLE_CLIENT_ID, live: settings.liveMode, areas: settings.areas, minWeightKg: settings.minWeightKg });
  }
  if (path === '/api/auth/nonce' && req.method === 'GET') {
    const nonce = randomToken();
    return json({ nonce }, 200, [['Set-Cookie', cookie(NONCE_COOKIE, nonce, 600)]]);
  }
  if (path === '/api/auth/google' && req.method === 'POST') return signIn(req, env, deps, now);

  const user = await userFromRequest(env.DB, req, now);
  const admin = !!user && isAdminEmail(env, user.email);
  const pathAllowedWhenOff = path === '/api/me' || path === '/api/auth/logout' || path === '/api/admin/settings';
  if (!settings.liveMode && !(pathAllowedWhenOff && (path !== '/api/admin/settings' || admin))) {
    return fail(503, 'live_off', 'The live app is switched off for now. The demo still works.');
  }
  if (path === '/api/auth/logout' && req.method === 'POST') {
    await endSession(env.DB, req);
    return json({ ok: true }, 200, [['Set-Cookie', cookie(SESSION_COOKIE, '', 0)]]);
  }
  if (!user) return fail(401, 'signed_out', 'Sign in to continue.');

  for (const r of routes) {
    if (r.method !== req.method) continue;
    const m = r.re.exec(path);
    if (!m) continue;
    if (r.admin && !admin) return fail(403, 'not_admin', 'Only coordinators can do this.');
    const body = req.method === 'GET' || req.method === 'DELETE' ? {} : await readJson(req);
    if (body === null) return fail(400, 'bad_body', 'The request could not be read.');
    const sender = deps.sender !== undefined ? deps.sender : webPushSender(env, url.origin, now);
    return r.run({ req, env, db: env.DB, now, today: istDate(now), settings, user, body, params: m.slice(1), url, sender });
  }
  return fail(404, 'not_found', 'Not found.');
}

// ------------------------------------------------------------------ sign-in

async function signIn(req: Request, env: Env, deps: Deps, now: Date): Promise<Response> {
  const body = await readJson(req, 10_000);
  const credential = body && typeof body.credential === 'string' ? body.credential : '';
  const nonce = readCookie(req, NONCE_COOKIE) ?? '';
  const clear: [string, string] = ['Set-Cookie', cookie(NONCE_COOKIE, '', 0)];
  let id;
  try {
    id = await verifyGoogleIdToken(credential, { clientId: env.GOOGLE_CLIENT_ID, domains: list(env.ALLOWED_EMAIL_DOMAINS), nonce, now, jwks: deps.jwks });
  } catch (e) {
    const wrongAccount = e instanceof AuthError && (e.message === 'Email domain not allowed' || e.message === 'Account domain not allowed');
    const msg = wrongAccount ? 'This Google account is not allowed to sign in. Use a different account.' : 'Sign-in failed. Try again.';
    return json({ error: 'auth_failed', message: msg }, 401, [clear]);
  }
  const db = env.DB;
  let u = await db.prepare('SELECT id, status FROM users WHERE google_sub = ?').bind(id.sub).first<{ id: number; status: string }>();
  if (u?.status === 'blocked') return json({ error: 'blocked', message: 'This account cannot sign in.' }, 403, [clear]);
  if (!u) {
    const clash = await db.prepare('SELECT id FROM users WHERE email = ?').bind(id.email).first();
    if (clash) return json({ error: 'auth_failed', message: 'Sign-in failed. Try again.' }, 401, [clear]);
    const r = await db.prepare('INSERT INTO users (google_sub, email, name, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)')
      .bind(id.sub, id.email, id.name, now.toISOString(), now.toISOString()).run();
    u = { id: r.meta.last_row_id, status: 'active' };
  } else {
    await db.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').bind(now.toISOString(), u.id).run();
  }
  const token = await createSession(db, u.id, now);
  return json({ ok: true }, 200, [['Set-Cookie', cookie(SESSION_COOKIE, token, 14 * 86_400)], clear]);
}

// ------------------------------------------------------------------ donor views

function donorView(d: DonorRow, c: Ctx) {
  const st = safeStatus(d, c.today, c.settings);
  return {
    name: d.name, phone: d.phone, bloodGroup: d.blood_group, sex: d.sex, area: d.area, department: d.department, year: d.year,
    lastDonationOn: d.last_donation_on, verifiedLastOn: d.verified_last_on,
    status: st, state: d.state,
    consents: { contact: d.consent_contact_at !== null, notify: d.consent_notify_at !== null },
    notifyMutedUntil: d.notify_muted_until, unavailableUntil: d.unavailable_until,
  };
}

route('GET', '/api/me', false, async (c) => {
  const d = await donorByUser(c.db, c.user.id);
  return json({
    user: { name: c.user.name, email: c.user.email }, isAdmin: isAdminEmail(c.env, c.user.email),
    donor: d ? donorView(d, c) : null,
    config: { areas: c.settings.areas, minWeightKg: c.settings.minWeightKg, adminContact: c.settings.adminContact, vapidPublicKey: c.env.VAPID_PRIVATE_KEY ? c.env.VAPID_PUBLIC_KEY ?? null : null },
  });
});

const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max ? v.trim() : null);

route('POST', '/api/donor', false, async (c) => {
  const b = c.body;
  const name = str(b.name, 60);
  if (!name) return fail(400, 'invalid', 'Enter your name (up to 60 characters).');
  const phone = typeof b.phone === 'string' ? normalizeIndianMobile(b.phone) : null;
  if (!phone) return fail(400, 'invalid', 'Enter a valid 10-digit Indian mobile number.');
  const group: BloodGroup | null = b.bloodGroup === null || b.bloodGroup === '' || b.bloodGroup === undefined ? null : isBloodGroup(b.bloodGroup) ? b.bloodGroup : ('bad' as never);
  if ((group as string | null) === 'bad') return fail(400, 'invalid', 'Choose a blood group from the list, or "I don’t know yet".');
  const sex = sexes.includes(b.sex as Sex) ? (b.sex as Sex) : null;
  if (!sex) return fail(400, 'invalid', 'Choose an option for sex.');
  const area = typeof b.area === 'string' && b.area !== '' ? b.area : null;
  if (c.settings.areas.length > 0 && (!area || !c.settings.areas.includes(area))) return fail(400, 'invalid', 'Choose your area from the list.');
  const department = b.department === undefined || b.department === '' || b.department === null ? null : str(b.department, 60);
  if (b.department && !department) return fail(400, 'invalid', 'Department can be at most 60 characters.');
  const year = b.year === undefined || b.year === null || b.year === '' ? null : Number(b.year);
  if (year !== null && !(Number.isInteger(year) && year >= 1 && year <= 6)) return fail(400, 'invalid', 'Year must be 1 to 6.');
  let lastOn: string | null = null;
  if (b.lastDonationOn !== undefined && b.lastDonationOn !== null && b.lastDonationOn !== '') {
    if (typeof b.lastDonationOn !== 'string') return fail(400, 'invalid', 'Enter the date as a real calendar date.');
    const problem = validateLastDonation(b.lastDonationOn, c.today);
    if (problem === 'invalid') return fail(400, 'invalid', 'Enter the date as a real calendar date.');
    if (problem === 'future') return fail(400, 'invalid', 'That date is in the future. Enter the day you actually donated.');
    lastOn = b.lastDonationOn;
  }
  const decl = b.declarations as Record<string, unknown> | undefined;
  if (!decl || decl.over18 !== true || decl.weight !== true || decl.doctorDecides !== true) {
    return fail(400, 'declarations', 'Please confirm all three statements: you are 18 or older, you meet the minimum weight, and the blood bank’s doctor decides.');
  }
  const consents = b.consents as Record<string, unknown> | undefined;
  const mine = await donorByUser(c.db, c.user.id);
  if (!consents || consents.store !== true || (!mine && consents.contact !== true)) {
    return fail(400, 'consent', 'We can only register you if you agree to us keeping your details and to coordinators contacting you for blood requests.');
  }
  const at = c.now.toISOString();
  const stamp = (want: unknown, old: string | null | undefined) => (want === true ? old ?? at : null);

  if (mine) {
    const taken = await c.db.prepare('SELECT id FROM donors WHERE org_id = 1 AND phone = ? AND id <> ?').bind(phone, mine.id).first();
    if (taken) return fail(409, 'phone_in_use', 'That number cannot be used. Check it, or ask a coordinator.');
    await c.db.prepare(
      `UPDATE donors SET name=?, phone=?, blood_group=?, sex=?, area=?, department=?, year=?, last_donation_on=?,
       consent_contact_at=?, consent_notify_at=?, updated_at=? WHERE id=?`,
    ).bind(name, phone, group, sex, area, department, year, lastOn, stamp(consents.contact, mine.consent_contact_at), stamp(consents.notify, mine.consent_notify_at), at, mine.id).run();
    if (!consents.notify) await c.db.prepare('DELETE FROM push_subscriptions WHERE donor_id = ?').bind(mine.id).run();
    return json({ ok: true });
  }

  const existing = await c.db.prepare('SELECT id, user_id, state FROM donors WHERE org_id = 1 AND phone = ?').bind(phone).first<{ id: number; user_id: number | null; state: string }>();
  if (existing && (existing.user_id !== null || existing.state !== 'imported_unconfirmed')) {
    return fail(409, 'phone_in_use', 'That number cannot be used. Check it, or ask a coordinator.');
  }
  if (existing) {
    // An imported record: the person confirms it by signing in and giving consent.
    await c.db.prepare(
      `UPDATE donors SET user_id=?, name=?, blood_group=?, sex=?, area=?, department=?, year=?, last_donation_on=?, state='active',
       consent_store_at=?, consent_contact_at=?, consent_notify_at=?, updated_at=? WHERE id=?`,
    ).bind(c.user.id, name, group, sex, area, department, year, lastOn, at, at, stamp(consents.notify, null), at, existing.id).run();
    await audit(c.db, c.now, c.user.id, 'import_confirmed', 'donor', existing.id, null);
    return json({ ok: true });
  }
  await c.db.prepare(
    `INSERT INTO donors (user_id, name, phone, blood_group, sex, area, department, year, last_donation_on,
      consent_store_at, consent_contact_at, consent_notify_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  ).bind(c.user.id, name, phone, group, sex, area, department, year, lastOn, at, at, stamp(consents.notify, null), at, at).run();
  return json({ ok: true }, 201);
});

route('POST', '/api/donor/unavailable', false, async (c) => {
  const d = await donorByUser(c.db, c.user.id);
  if (!d) return fail(404, 'no_donor', 'Register first.');
  const days = c.body.days;
  if (days !== null && !(typeof days === 'number' && Number.isInteger(days) && days >= 1 && days <= 180)) return fail(400, 'invalid', 'Choose 1 to 180 days.');
  await c.db.prepare('UPDATE donors SET unavailable_until=?, updated_at=? WHERE id=?')
    .bind(days === null ? null : addDays(c.today, days as number), c.now.toISOString(), d.id).run();
  return json({ ok: true });
});

route('POST', '/api/donor/mute', false, async (c) => {
  const d = await donorByUser(c.db, c.user.id);
  if (!d) return fail(404, 'no_donor', 'Register first.');
  const days = c.body.days;
  if (days !== null && !(typeof days === 'number' && Number.isInteger(days) && days >= 1 && days <= 180)) return fail(400, 'invalid', 'Choose 1 to 180 days.');
  await c.db.prepare('UPDATE donors SET notify_muted_until=?, updated_at=? WHERE id=?')
    .bind(days === null ? null : addDays(c.today, days as number), c.now.toISOString(), d.id).run();
  return json({ ok: true });
});

/** Withdraw or give back consent to be contacted or notified. Withdrawing to be contacted stops every request at once. */
route('POST', '/api/donor/consents', false, async (c) => {
  const d = await donorByUser(c.db, c.user.id);
  if (!d) return fail(404, 'no_donor', 'Register first.');
  const at = c.now.toISOString();
  const contact = typeof c.body.contact === 'boolean' ? (c.body.contact ? d.consent_contact_at ?? at : null) : d.consent_contact_at;
  const notify = typeof c.body.notify === 'boolean' ? (c.body.notify ? d.consent_notify_at ?? at : null) : d.consent_notify_at;
  await c.db.prepare('UPDATE donors SET consent_contact_at=?, consent_notify_at=?, updated_at=? WHERE id=?').bind(contact, notify, at, d.id).run();
  // Withdrawing notification consent also forgets every phone this donor registered.
  if (notify === null) await c.db.prepare('DELETE FROM push_subscriptions WHERE donor_id = ?').bind(d.id).run();
  await audit(c.db, c.now, c.user.id, 'consent_changed', 'donor', d.id, `contact=${contact !== null} notify=${notify !== null}`);
  return json({ ok: true });
});

const MAX_PHONES = 5;

/** A donor's browser hands us a push address and two keys. Stored only if they agreed to notifications. */
route('POST', '/api/push/subscribe', false, async (c) => {
  const d = await donorByUser(c.db, c.user.id);
  if (!d) return fail(404, 'no_donor', 'Register first.');
  if (d.consent_notify_at === null) return fail(409, 'consent_needed', 'Turn on notifications in your consents first.');
  const keys = (c.body.keys ?? {}) as Record<string, unknown>;
  if (!isAllowedEndpoint(c.body.endpoint) || !validKeys(keys.p256dh, keys.auth)) return fail(400, 'invalid', 'This browser sent a notification address we cannot use.');
  await c.db.batch([
    c.db.prepare(
      `INSERT INTO push_subscriptions (donor_id, endpoint, p256dh, auth) VALUES (?,?,?,?)
       ON CONFLICT(endpoint) DO UPDATE SET donor_id = excluded.donor_id, p256dh = excluded.p256dh, auth = excluded.auth`,
    ).bind(d.id, c.body.endpoint, keys.p256dh as string, keys.auth as string),
    c.db.prepare(
      `DELETE FROM push_subscriptions WHERE donor_id = ? AND id NOT IN (SELECT id FROM push_subscriptions WHERE donor_id = ? ORDER BY id DESC LIMIT ${MAX_PHONES})`,
    ).bind(d.id, d.id),
  ]);
  return json({ ok: true }, 201);
});

route('POST', '/api/push/unsubscribe', false, async (c) => {
  const d = await donorByUser(c.db, c.user.id);
  if (!d) return fail(404, 'no_donor', 'Register first.');
  if (typeof c.body.endpoint !== 'string') return fail(400, 'invalid', 'Missing address.');
  await c.db.prepare('DELETE FROM push_subscriptions WHERE donor_id = ? AND endpoint = ?').bind(d.id, c.body.endpoint).run();
  return json({ ok: true });
});

route('DELETE', '/api/donor', false, async (c) => {
  const d = await donorByUser(c.db, c.user.id);
  if (d) await eraseDonor(c.db, d.id, c.user.id);
  else await c.db.batch([c.db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(c.user.id), c.db.prepare('DELETE FROM users WHERE id = ?').bind(c.user.id)]);
  await audit(c.db, c.now, null, 'donor_deleted', 'donor', d?.id ?? null, 'by the donor');
  return json({ ok: true }, 200, [['Set-Cookie', cookie(SESSION_COOKIE, '', 0)]]);
});

// ------------------------------------------------------------------ inbox and responses (a donor sees only their own)

route('GET', '/api/inbox', false, async (c) => {
  const d = await donorByUser(c.db, c.user.id);
  if (!d) return json({ items: [] });
  const { results } = await c.db.prepare(
    `SELECT n.id, n.kind, n.created_at, n.read_at, n.request_id,
            q.group_needed, q.units, q.urgency, q.place, q.needed_by, q.contact_name, q.contact_phone, q.note, q.status AS request_status,
            r.response, r.donated_at
     FROM notifications_inbox n
     LEFT JOIN requests q ON q.id = n.request_id
     LEFT JOIN request_recipients r ON r.request_id = n.request_id AND r.donor_id = n.donor_id
     WHERE n.donor_id = ? ORDER BY n.id DESC LIMIT 30`,
  ).bind(d.id).all();
  return json({ items: results });
});

route('POST', '/api/inbox/read', false, async (c) => {
  const d = await donorByUser(c.db, c.user.id);
  if (d) await c.db.prepare('UPDATE notifications_inbox SET read_at=? WHERE donor_id=? AND read_at IS NULL').bind(c.now.toISOString(), d.id).run();
  return json({ ok: true });
});

route('POST', '/api/requests/:id/respond', false, async (c) => {
  const d = await donorByUser(c.db, c.user.id);
  const requestId = Number(c.params[0]);
  const response = c.body.response;
  if (!d || !Number.isInteger(requestId)) return fail(404, 'not_found', 'Not found.');
  if (response !== 'yes' && response !== 'no' && response !== 'later') return fail(400, 'invalid', 'Choose yes, no or later.');
  // One statement: it only changes a row that belongs to this donor, on an open request, not yet donated.
  const r = await c.db.prepare(
    `UPDATE request_recipients SET response=?, responded_at=?
     WHERE request_id=? AND donor_id=? AND donated_at IS NULL
       AND EXISTS (SELECT 1 FROM requests q WHERE q.id = request_id AND q.status = 'open')`,
  ).bind(response, c.now.toISOString(), requestId, d.id).run();
  if (r.meta.changes === 1) return json({ ok: true });
  const row = await c.db.prepare('SELECT q.status FROM request_recipients r JOIN requests q ON q.id = r.request_id WHERE r.request_id=? AND r.donor_id=?').bind(requestId, d.id).first<{ status: string }>();
  if (!row) return fail(404, 'not_found', 'Not found.');
  return fail(409, 'closed', 'This request is already closed.');
});

adminRoutes(route);

