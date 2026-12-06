// Coordinator endpoints. Every route here is registered with admin = true, so api.ts rejects non-admins first.
import {
  BLOOD_GROUPS, addDays, isBloodGroup, isValidIsoDate, normalizeIndianMobile, rankDonors, validateLastDonation,
  type BloodGroup, type Candidate, type Urgency,
} from '../domain';
import { audit, isIntArray, marks, type Ctx } from './ctx';
import { PUSH_PER_CALL, pushToDonors } from './push';
import { DONOR_WITH_STATS, candidatePool, donorAskable, eraseDonor, recentSince, safeStatus, toCandidate, type DonorRow } from './donors';
import { fail, inQuietHours, json } from './http';
import { cleanSettings, loadSettings, saveSettings } from './settings';
import { parseCsv, toCsv } from './csv';

type Register = (method: string, path: string, admin: boolean, run: (c: Ctx) => Promise<Response>) => void;

const URGENCIES: Urgency[] = ['routine', 'urgent', 'critical'];
const PAGE = 30;
const CAMP_MAX = 80;

interface RequestRow {
  id: number; group_needed: BloodGroup; units: number; urgency: Urgency; place: string; needed_by: string | null;
  contact_name: string; contact_phone: string; note: string; status: 'open' | 'fulfilled' | 'cancelled'; created_by: number; created_at: string; closed_at: string | null;
}

// ------------------------------------------------------------------ request validation and ranking

interface RequestInput { groupNeeded: BloodGroup; units: number; urgency: Urgency; place: string; neededBy: string | null; contactName: string; contactPhone: string; note: string }

function parseRequest(b: Record<string, unknown>): RequestInput | string {
  if (!isBloodGroup(b.groupNeeded)) return 'Choose the blood group needed.';
  if (!Number.isInteger(b.units) || (b.units as number) < 1 || (b.units as number) > 10) return 'Units must be a whole number from 1 to 10.';
  if (!URGENCIES.includes(b.urgency as Urgency)) return 'Choose an urgency.';
  const place = typeof b.place === 'string' ? b.place.trim() : '';
  if (place.length === 0 || place.length > 60) return 'Enter the place (up to 60 characters).';
  const contactName = typeof b.contactName === 'string' ? b.contactName.trim() : '';
  if (contactName.length === 0 || contactName.length > 60) return 'Enter a contact name (up to 60 characters).';
  const contactPhone = typeof b.contactPhone === 'string' ? normalizeIndianMobile(b.contactPhone) : null;
  if (!contactPhone) return 'Enter a valid 10-digit Indian mobile number for the contact.';
  const note = typeof b.note === 'string' ? b.note : '';
  if (note.length > 140) return 'The note can be at most 140 characters. Do not include patient identity.';
  const neededBy = typeof b.neededBy === 'string' && b.neededBy !== '' ? b.neededBy : null;
  if (neededBy && !isValidIsoDate(neededBy)) return 'Needed-by must be a real date.';
  return { groupNeeded: b.groupNeeded, units: b.units as number, urgency: b.urgency as Urgency, place, neededBy, contactName, contactPhone, note };
}

async function ranking(c: Ctx, group: BloodGroup, urgency: Urgency, place: string, criticalConfirmed: boolean) {
  const rows = await candidatePool(c.db, group, c.now);
  const byId = new Map(rows.map((r) => [String(r.id), r]));
  const area = c.settings.areas.find((a) => a.toLowerCase() === place.toLowerCase()) ?? null;
  const result = rankDonors(rows.map(toCandidate) as Candidate[], { groupNeeded: group, urgency, area }, c.today, c.now, {
    contactCapHours: c.settings.contactCapHours, criticalConfirmed, intervals: c.settings.intervals,
  });
  return { result, byId };
}

/** Quiet hours and confirmation rules, enforced here and nowhere else. Returns an error response or null. */
function sendGate(c: Ctx, urgency: Urgency, confirmed: boolean): Response | null {
  const quiet = inQuietHours(c.now, c.settings.quietStartHour, c.settings.quietEndHour);
  if (quiet && urgency !== 'critical') return fail(409, 'quiet_hours', `Quiet hours are ${c.settings.quietStartHour}:00 to ${c.settings.quietEndHour}:00 IST. Send this after ${c.settings.quietEndHour}:00, or mark it Critical.`);
  if (quiet && urgency === 'critical' && !confirmed) return fail(409, 'confirm_critical', 'It is quiet hours. Confirm this is critical to send now.');
  return null;
}

async function underRateLimit(c: Ctx): Promise<boolean> {
  const since = new Date(c.now.getTime() - 3_600_000).toISOString();
  const row = await c.db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE actor_user_id = ? AND action = 'request_sent' AND at > ?").bind(c.user.id, since).first<{ n: number }>();
  return (row?.n ?? 0) < 30;
}

/** Sends to donors that are in the fresh ranking. Anyone else is skipped, whatever the screen said. */
async function sendTo(c: Ctx, request: RequestRow, donorIds: number[], criticalConfirmed: boolean): Promise<{ sent: number[]; skipped: number[]; pushed: number }> {
  const { result } = await ranking(c, request.group_needed, request.urgency, request.place, criticalConfirmed);
  const allowed = new Set(result.ranked.map((r) => Number(r.id)));
  const already = await c.db.prepare(`SELECT donor_id FROM request_recipients WHERE request_id = ? AND donor_id IN (${marks(donorIds.length)})`)
    .bind(request.id, ...donorIds).all<{ donor_id: number }>();
  const had = new Set(already.results.map((r) => r.donor_id));
  const sent = [...new Set(donorIds)].filter((id) => allowed.has(id) && !had.has(id));
  const skipped = donorIds.filter((id) => !sent.includes(id));
  if (sent.length > 0) {
    const at = c.now.toISOString();
    await c.db.batch([
      c.db.prepare(`INSERT INTO request_recipients (request_id, donor_id, sent_at, channel) SELECT ?, id, ?, 'inbox' FROM donors WHERE id IN (${marks(sent.length)})`).bind(request.id, at, ...sent),
      c.db.prepare(`INSERT INTO notifications_inbox (donor_id, request_id, kind, created_at) SELECT id, ?, 'request', ? FROM donors WHERE id IN (${marks(sent.length)})`).bind(request.id, at, ...sent),
    ]);
    await audit(c.db, c.now, c.user.id, 'request_sent', 'request', request.id, `${sent.length} donors`);
  }
  // The inbox row above is the record. The phone push is best effort and carries only the kind code.
  const pushed = await pushToDonors(c, sent, 'request', request.id);
  return { sent, skipped, pushed };
}

const donorCard = (r: DonorRow, c: Ctx) => ({
  id: r.id, name: r.name, phone: r.phone, bloodGroup: r.blood_group, sex: r.sex, area: r.area, department: r.department, year: r.year,
  lastDonationOn: r.last_donation_on, verifiedLastOn: r.verified_last_on, state: r.state,
  status: safeStatus(r, c.today, c.settings), consentContact: r.consent_contact_at !== null,
  pushReachable: r.consent_notify_at !== null && (r.push_count ?? 0) > 0 && !(r.notify_muted_until && r.notify_muted_until > c.today),
  lastContactedAt: r.last_contacted_at ?? null, unavailableUntil: r.unavailable_until,
});

// ------------------------------------------------------------------ routes

export function adminRoutes(route: Register): void {
  route('GET', '/api/admin/stats', true, async (c) => {
    const { results } = await c.db.prepare(`SELECT ${DONOR_WITH_STATS} FROM donors d WHERE d.org_id = 1 LIMIT 2000`).bind(recentSince(c.now)).all<DonorRow>();
    let eligible = 0, cooling = 0, away = 0, unconfirmed = 0, noGroup = 0;
    const ready = Object.fromEntries(BLOOD_GROUPS.map((g) => [g, 0])) as Record<BloodGroup, number>;
    for (const r of results) {
      if (r.state === 'imported_unconfirmed') { unconfirmed++; continue; }
      if (!r.blood_group) noGroup++;
      const st = safeStatus(r, c.today, c.settings);
      if (st.kind === 'cooling_down') cooling++;
      else if (st.kind === 'unavailable') away++;
      else if (donorAskable(r, c.today, c.settings)) { eligible++; if (r.blood_group) ready[r.blood_group]++; }
    }
    const open = await c.db.prepare("SELECT COUNT(*) AS n FROM requests WHERE org_id = 1 AND status = 'open'").first<{ n: number }>();
    const recent = await c.db.prepare('SELECT donated_on, kind FROM donations WHERE org_id = 1 ORDER BY donated_on DESC, id DESC LIMIT 5').all();
    const low = BLOOD_GROUPS.filter((g) => ready[g] < c.settings.lowStockThreshold);
    return json({ total: results.length, eligible, cooling, unavailable: away, unconfirmed, noGroup, readyByGroup: ready, lowStock: low, threshold: c.settings.lowStockThreshold, openRequests: open?.n ?? 0, recentDonations: recent.results });
  });

  // POST, not GET: names, phone numbers and blood groups must never appear in a URL (hard rule).
  route('POST', '/api/admin/donors/search', true, async (c) => {
    const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    const q = text(c.body.q);
    const group = text(c.body.group);
    const area = text(c.body.area);
    const wanted = text(c.body.status);
    const cursor = Number(c.body.cursor ?? 0) || 0;
    const where = ['d.org_id = 1', 'd.id > ?'];
    const args: unknown[] = [recentSince(c.now), cursor];
    if (q) { where.push('(d.name LIKE ? OR d.phone LIKE ?)'); args.push(`%${q}%`, `%${q.replace(/\s/g, '')}%`); }
    if (group && isBloodGroup(group)) { where.push('d.blood_group = ?'); args.push(group); }
    if (area) { where.push('d.area = ?'); args.push(area); }
    const { results } = await c.db.prepare(`SELECT ${DONOR_WITH_STATS} FROM donors d WHERE ${where.join(' AND ')} ORDER BY d.id LIMIT 500`).bind(...args).all<DonorRow>();
    const cards = results.map((r) => donorCard(r, c)).filter((d) => {
      if (!wanted) return true;
      if (wanted === 'imported') return d.state === 'imported_unconfirmed';
      if (wanted === 'push') return d.pushReachable;
      if (wanted === 'eligible') return d.state === 'active' && (d.status.kind === 'eligible' || d.status.kind === 'never_donated');
      return d.status.kind === wanted;
    });
    const page = cards.slice(0, PAGE);
    return json({ donors: page, nextCursor: cards.length > PAGE ? page.at(-1)!.id : null });
  });

  route('POST', '/api/admin/donors/:id/unavailable', true, async (c) => {
    const days = c.body.days;
    if (days !== null && !(typeof days === 'number' && Number.isInteger(days) && days >= 1 && days <= 365)) return fail(400, 'invalid', 'Choose 1 to 365 days.');
    const r = await c.db.prepare('UPDATE donors SET unavailable_until=?, updated_at=? WHERE id=?').bind(days === null ? null : addDays(c.today, days as number), c.now.toISOString(), Number(c.params[0])).run();
    if (r.meta.changes === 0) return fail(404, 'not_found', 'Donor not found.');
    await audit(c.db, c.now, c.user.id, 'donor_unavailable', 'donor', c.params[0]!, days === null ? 'cleared' : `${days} days`);
    return json({ ok: true });
  });

  route('POST', '/api/admin/donors/:id/block', true, async (c) => {
    const blocked = c.body.blocked === true;
    const id = Number(c.params[0]);
    const d = await c.db.prepare('SELECT id, user_id, state FROM donors WHERE id = ?').bind(id).first<{ id: number; user_id: number | null; state: string }>();
    if (!d) return fail(404, 'not_found', 'Donor not found.');
    const stmts = [c.db.prepare('UPDATE donors SET state = ?, updated_at = ? WHERE id = ?').bind(blocked ? 'blocked' : d.user_id ? 'active' : 'imported_unconfirmed', c.now.toISOString(), id)];
    if (d.user_id) stmts.push(c.db.prepare('UPDATE users SET status = ? WHERE id = ?').bind(blocked ? 'blocked' : 'active', d.user_id));
    if (blocked && d.user_id) stmts.push(c.db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(d.user_id));
    await c.db.batch(stmts);
    await audit(c.db, c.now, c.user.id, blocked ? 'donor_blocked' : 'donor_unblocked', 'donor', id, null);
    return json({ ok: true });
  });

  route('POST', '/api/admin/donors/:id/verify', true, async (c) => {
    const id = Number(c.params[0]);
    const r = await c.db.prepare(
      `UPDATE donors SET verified_last_on = CASE WHEN verified_last_on IS NULL OR verified_last_on < last_donation_on THEN last_donation_on ELSE verified_last_on END, updated_at = ?
       WHERE id = ? AND last_donation_on IS NOT NULL`,
    ).bind(c.now.toISOString(), id).run();
    if (r.meta.changes === 0) return fail(404, 'not_found', 'Donor not found, or no self-reported date to verify.');
    await audit(c.db, c.now, c.user.id, 'donation_date_verified', 'donor', id, null);
    return json({ ok: true });
  });

  route('DELETE', '/api/admin/donors/:id', true, async (c) => {
    const id = Number(c.params[0]);
    const d = await c.db.prepare('SELECT id, user_id FROM donors WHERE id = ?').bind(id).first<{ id: number; user_id: number | null }>();
    if (!d) return fail(404, 'not_found', 'Donor not found.');
    await eraseDonor(c.db, d.id, d.user_id);
    await audit(c.db, c.now, c.user.id, 'donor_deleted', 'donor', id, 'by an admin');
    return json({ ok: true });
  });

  // ---- requests

  route('POST', '/api/admin/requests/preview', true, async (c) => {
    const input = parseRequest({ contactName: 'x', contactPhone: '9000000000', ...c.body });
    if (typeof input === 'string') return fail(400, 'invalid', input);
    const confirmed = input.urgency === 'critical' && c.body.criticalConfirmed === true;
    const { result, byId } = await ranking(c, input.groupNeeded, input.urgency, input.place, confirmed);
    const card = (id: string) => donorCard(byId.get(id)!, c);
    return json({
      ranked: result.ranked.map((r) => ({ ...card(r.id), rank: r.rank, reasons: r.reasons, exactGroup: r.exactGroup, sameArea: r.sameArea })),
      notAvailable: result.notAvailable.map((n) => ({ ...card(n.id), status: n.status })),
      leftOutByContactCap: result.blocked.filter((b) => b.reason === 'contact_cap').length,
      quietHours: inQuietHours(c.now, c.settings.quietStartHour, c.settings.quietEndHour),
      sendChunk: c.settings.sendChunk,
    });
  });

  route('POST', '/api/admin/requests', true, async (c) => {
    const input = parseRequest(c.body);
    if (typeof input === 'string') return fail(400, 'invalid', input);
    if (!isIntArray(c.body.donorIds, 100) || c.body.donorIds.length === 0) return fail(400, 'invalid', 'Select at least one donor.');
    if (c.body.donorIds.length > c.settings.sendChunk) return fail(400, 'too_many', `Send to at most ${c.settings.sendChunk} donors at a time. Send the next group after this one.`);
    const confirmed = input.urgency === 'critical' && c.body.criticalConfirmed === true;
    const gate = sendGate(c, input.urgency, confirmed);
    if (gate) return gate;
    if (!(await underRateLimit(c))) return fail(429, 'rate_limited', 'Too many sends this hour. Wait a little.');

    const { result } = await ranking(c, input.groupNeeded, input.urgency, input.place, confirmed);
    const okIds = new Set(result.ranked.map((r) => Number(r.id)));
    if (!c.body.donorIds.some((id) => okIds.has(id))) return fail(409, 'nobody_to_send', 'None of the selected donors can be asked right now. Nothing was sent.');

    const created = await c.db.prepare(
      `INSERT INTO requests (group_needed, units, urgency, place, needed_by, contact_name, contact_phone, note, created_by, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
    ).bind(input.groupNeeded, input.units, input.urgency, input.place, input.neededBy, input.contactName, input.contactPhone, input.note, c.user.id, c.now.toISOString()).run();
    const request = await c.db.prepare('SELECT * FROM requests WHERE id = ?').bind(created.meta.last_row_id).first<RequestRow>();
    await audit(c.db, c.now, c.user.id, 'request_created', 'request', request!.id, `${input.groupNeeded} ${input.urgency}`);
    const out = await sendTo(c, request!, c.body.donorIds, confirmed);
    return json({ requestId: request!.id, ...out }, 201);
  });

  route('POST', '/api/admin/requests/:id/send', true, async (c) => {
    const request = await c.db.prepare('SELECT * FROM requests WHERE id = ?').bind(Number(c.params[0])).first<RequestRow>();
    if (!request) return fail(404, 'not_found', 'Request not found.');
    if (request.status !== 'open') return fail(409, 'closed', 'This request is closed.');
    if (!isIntArray(c.body.donorIds, 100) || c.body.donorIds.length === 0) return fail(400, 'invalid', 'Select at least one donor.');
    if (c.body.donorIds.length > c.settings.sendChunk) return fail(400, 'too_many', `Send to at most ${c.settings.sendChunk} donors at a time.`);
    const confirmed = request.urgency === 'critical' && c.body.criticalConfirmed === true;
    const gate = sendGate(c, request.urgency, confirmed);
    if (gate) return gate;
    if (!(await underRateLimit(c))) return fail(429, 'rate_limited', 'Too many sends this hour. Wait a little.');
    return json(await sendTo(c, request, c.body.donorIds, confirmed));
  });

  route('GET', '/api/admin/requests', true, async (c) => {
    const status = c.url.searchParams.get('status');
    const { results } = await c.db.prepare(
      `SELECT q.*, (SELECT COUNT(*) FROM request_recipients r WHERE r.request_id = q.id) AS sent,
        (SELECT COUNT(*) FROM request_recipients r WHERE r.request_id = q.id AND r.response = 'yes') AS yes,
        (SELECT COUNT(*) FROM request_recipients r WHERE r.request_id = q.id AND r.donated_at IS NOT NULL) AS donated
       FROM requests q WHERE q.org_id = 1 ${status ? 'AND q.status = ?' : ''} ORDER BY q.id DESC LIMIT ${PAGE}`,
    ).bind(...(status ? [status] : [])).all();
    return json({ requests: results });
  });

  route('GET', '/api/admin/requests/:id', true, async (c) => {
    const id = Number(c.params[0]);
    const request = await c.db.prepare('SELECT * FROM requests WHERE id = ?').bind(id).first<RequestRow>();
    if (!request) return fail(404, 'not_found', 'Request not found.');
    const { results } = await c.db.prepare(
      `SELECT r.donor_id, d.name, d.phone, d.blood_group, r.sent_at, r.channel, r.response, r.responded_at, r.donated_at
       FROM request_recipients r JOIN donors d ON d.id = r.donor_id WHERE r.request_id = ? ORDER BY r.sent_at, r.donor_id`,
    ).bind(id).all();
    return json({ request, recipients: results });
  });

  route('POST', '/api/admin/requests/:id/close', true, async (c) => {
    const id = Number(c.params[0]);
    const outcome = c.body.status;
    if (outcome !== 'fulfilled' && outcome !== 'cancelled') return fail(400, 'invalid', 'Choose fulfilled or cancelled.');
    const at = c.now.toISOString();
    const r = await c.db.prepare("UPDATE requests SET status = ?, closed_at = ? WHERE id = ? AND status = 'open'").bind(outcome, at, id).run();
    if (r.meta.changes === 0) return fail(409, 'closed', 'This request is not open.');
    await c.db.prepare(
      `INSERT INTO notifications_inbox (donor_id, request_id, kind, created_at)
       SELECT donor_id, request_id, 'closed', ? FROM request_recipients WHERE request_id = ? AND donated_at IS NULL`,
    ).bind(at, id).run();
    const asked = await c.db.prepare('SELECT donor_id FROM request_recipients WHERE request_id = ? AND donated_at IS NULL LIMIT ?').bind(id, PUSH_PER_CALL).all<{ donor_id: number }>();
    await pushToDonors(c, asked.results.map((r) => r.donor_id), 'closed', id);
    await audit(c.db, c.now, c.user.id, `request_${outcome}`, 'request', id, null);
    return json({ ok: true });
  });

  // ---- donations (also camp mode: many donors, one date)

  route('POST', '/api/admin/donations', true, async (c) => {
    const { donorIds, donatedOn, kind } = c.body;
    const requestId = c.body.requestId === undefined || c.body.requestId === null ? null : Number(c.body.requestId);
    if (!isIntArray(donorIds, CAMP_MAX) || donorIds.length === 0) return fail(400, 'invalid', `Select 1 to ${CAMP_MAX} donors.`);
    if (kind !== 'camp' && kind !== 'hospital' && kind !== 'emergency') return fail(400, 'invalid', 'Choose camp, hospital or emergency.');
    if (typeof donatedOn !== 'string' || validateLastDonation(donatedOn, c.today) !== null) return fail(400, 'invalid', 'Enter a real date that is not in the future.');
    if (requestId !== null && !Number.isInteger(requestId)) return fail(400, 'invalid', 'Request id is not valid.');
    const found = await c.db.prepare(`SELECT id FROM donors WHERE id IN (${marks(donorIds.length)})`).bind(...donorIds).all<{ id: number }>();
    const ids = found.results.map((r) => r.id);
    if (ids.length === 0) return fail(404, 'not_found', 'No such donors.');
    const have = await c.db.prepare(`SELECT donor_id FROM donations WHERE donated_on = ? AND kind = ? AND donor_id IN (${marks(ids.length)})`).bind(donatedOn, kind, ...ids).all<{ donor_id: number }>();
    const dup = new Set(have.results.map((r) => r.donor_id));
    const fresh = ids.filter((id) => !dup.has(id));
    const at = c.now.toISOString();
    if (fresh.length > 0) {
      const stmts = [
        c.db.prepare(`INSERT OR IGNORE INTO donations (donor_id, donated_on, kind, request_id, verified, recorded_by, created_at) SELECT id, ?, ?, ?, 1, ?, ? FROM donors WHERE id IN (${marks(fresh.length)})`).bind(donatedOn, kind, requestId, c.user.id, at, ...fresh),
        c.db.prepare(`UPDATE donors SET verified_last_on = CASE WHEN verified_last_on IS NULL OR verified_last_on < ? THEN ? ELSE verified_last_on END, updated_at = ? WHERE id IN (${marks(fresh.length)})`).bind(donatedOn, donatedOn, at, ...fresh),
        c.db.prepare(`INSERT INTO notifications_inbox (donor_id, request_id, kind, created_at) SELECT id, ?, 'thanks', ? FROM donors WHERE id IN (${marks(fresh.length)})`).bind(requestId, at, ...fresh),
      ];
      if (requestId !== null) stmts.push(c.db.prepare(`UPDATE request_recipients SET response = 'yes', donated_at = ? WHERE request_id = ? AND donor_id IN (${marks(fresh.length)})`).bind(at, requestId, ...fresh));
      await c.db.batch(stmts);
      await pushToDonors(c, fresh, 'thanks', requestId);
      await audit(c.db, c.now, c.user.id, 'donations_recorded', 'donation', null, `${fresh.length} donors, ${kind}, ${donatedOn}`);
    }
    return json({ recorded: fresh.length, alreadyRecorded: ids.length - fresh.length });
  });

  // ---- CSV import and export

  route('POST', '/api/admin/import', true, async (c) => {
    const csv = c.body.csv;
    if (typeof csv !== 'string' || csv.length === 0) return fail(400, 'invalid', 'Paste or upload a CSV file.');
    const rows = parseCsv(csv);
    if (rows.length < 2) return fail(400, 'invalid', 'The file needs a header row and at least one donor.');
    if (rows.length > 501) return fail(400, 'too_many', 'Import at most 500 donors at a time.');
    const header = rows[0]!.map((h) => h.trim().toLowerCase());
    const col = (n: string) => header.indexOf(n);
    if (col('name') < 0 || col('phone') < 0) return fail(400, 'invalid', 'The header row needs at least name and phone. Optional: blood_group, sex, area, department, year, last_donation_date.');
    const existing = await c.db.prepare('SELECT phone FROM donors WHERE org_id = 1').all<{ phone: string }>();
    const known = new Set(existing.results.map((r) => r.phone));
    const seen = new Set<string>();
    const checked = rows.slice(1).map((cells, i) => {
      const get = (n: string) => (col(n) >= 0 ? (cells[col(n)] ?? '').trim() : '');
      const errors: string[] = [];
      const name = get('name');
      if (!name || name.length > 60) errors.push('name is missing or longer than 60 characters');
      const phone = normalizeIndianMobile(get('phone'));
      if (!phone) errors.push('phone is not a valid Indian mobile number');
      else if (known.has(phone)) errors.push('this phone is already registered');
      else if (seen.has(phone)) errors.push('this phone appears twice in the file');
      if (phone) seen.add(phone);
      const g = get('blood_group').toUpperCase();
      if (g && !isBloodGroup(g)) errors.push('blood_group is not valid');
      const s = get('sex').toLowerCase();
      if (s && !['male', 'female', 'unspecified'].includes(s)) errors.push('sex must be male, female or unspecified');
      const area = get('area');
      if (area && c.settings.areas.length > 0 && !c.settings.areas.includes(area)) errors.push('area is not in the area list');
      const yr = get('year');
      if (yr && !(Number.isInteger(Number(yr)) && Number(yr) >= 1 && Number(yr) <= 6)) errors.push('year must be 1 to 6');
      const last = get('last_donation_date');
      if (last && validateLastDonation(last, c.today) !== null) errors.push('last_donation_date must be a real date that is not in the future');
      return { line: i + 2, errors, data: errors.length === 0 ? { name, phone: phone!, group: g || null, sex: s || 'unspecified', area: area || null, department: get('department') || null, year: yr ? Number(yr) : null, last: last || null } : null };
    });
    const valid = checked.filter((r) => r.data);
    let imported = 0;
    if (c.body.commit === true) {
      if (c.body.attested !== true) return fail(400, 'attestation', 'Tick the box confirming these donors gave consent at a camp or on a form.');
      const batch = `import-${c.now.getTime()}`;
      const at = c.now.toISOString();
      for (let i = 0; i < valid.length; i += 20) {
        await c.db.batch(valid.slice(i, i + 20).map((r) => c.db.prepare(
          `INSERT OR IGNORE INTO donors (name, phone, blood_group, sex, area, department, year, last_donation_on, state, import_batch_id, created_at, updated_at)
           VALUES (?,?,?,?,?,?,?,?, 'imported_unconfirmed', ?, ?, ?)`,
        ).bind(r.data!.name, r.data!.phone, r.data!.group, r.data!.sex, r.data!.area, r.data!.department, r.data!.year, r.data!.last, batch, at, at)));
      }
      imported = valid.length;
      await audit(c.db, c.now, c.user.id, 'import', 'import', batch, `${imported} donors, attested`);
    }
    return json({ rows: checked.map((r) => ({ line: r.line, errors: r.errors })), valid: valid.length, imported });
  });

  /** Export has no phone numbers, and every cell is formula-escaped. */
  route('GET', '/api/admin/export.csv', true, async (c) => {
    const { results } = await c.db.prepare(`SELECT ${DONOR_WITH_STATS} FROM donors d WHERE d.org_id = 1 ORDER BY d.id LIMIT 2000`).bind(recentSince(c.now)).all<DonorRow>();
    const rows: (string | number | null)[][] = [['id', 'name', 'blood_group', 'sex', 'area', 'department', 'year', 'state', 'status', 'last_donation_on', 'verified_last_on']];
    for (const r of results) rows.push([r.id, r.name, r.blood_group, r.sex, r.area, r.department, r.year, r.state, safeStatus(r, c.today, c.settings).kind, r.last_donation_on, r.verified_last_on]);
    await audit(c.db, c.now, c.user.id, 'export', 'donors', null, `${results.length} rows`);
    return new Response(toCsv(rows), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="donors.csv"', 'Cache-Control': 'no-store' } });
  });

  route('GET', '/api/admin/report', true, async (c) => {
    const month = c.url.searchParams.get('month') ?? c.today.slice(0, 7);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return fail(400, 'invalid', 'Month must look like 2026-12.');
    const like = `${month}%`;
    const don = await c.db.prepare('SELECT COUNT(*) AS n FROM donations WHERE org_id = 1 AND donated_on LIKE ?').bind(like).first<{ n: number }>();
    const req = await c.db.prepare('SELECT COUNT(*) AS n FROM requests WHERE org_id = 1 AND created_at LIKE ?').bind(like).first<{ n: number }>();
    const rec = await c.db.prepare(
      `SELECT COUNT(*) AS sent, SUM(CASE WHEN r.response IS NOT NULL THEN 1 ELSE 0 END) AS answered, SUM(CASE WHEN r.response = 'yes' THEN 1 ELSE 0 END) AS yes
       FROM request_recipients r WHERE r.sent_at LIKE ?`,
    ).bind(like).first<{ sent: number; answered: number | null; yes: number | null }>();
    const sent = rec?.sent ?? 0;
    return json({ month, donations: don?.n ?? 0, requests: req?.n ?? 0, sent, answered: rec?.answered ?? 0, yes: rec?.yes ?? 0, responseRate: sent === 0 ? null : Math.round(((rec?.answered ?? 0) / sent) * 100) });
  });

  route('GET', '/api/admin/audit', true, async (c) => {
    const cursor = Number(c.url.searchParams.get('cursor') ?? '0') || Number.MAX_SAFE_INTEGER;
    const { results } = await c.db.prepare('SELECT id, at, actor_user_id, action, target_type, target_id, detail FROM audit_log WHERE org_id = 1 AND id < ? ORDER BY id DESC LIMIT ?').bind(cursor, PAGE + 1).all<{ id: number }>();
    return json({ entries: results.slice(0, PAGE), nextCursor: results.length > PAGE ? results[PAGE - 1]!.id : null });
  });

  route('GET', '/api/admin/settings', true, async (c) => json({ settings: c.settings }));

  route('PUT', '/api/admin/settings', true, async (c) => {
    const cleaned = cleanSettings(c.body);
    if (!cleaned.ok) return fail(400, 'invalid', cleaned.error);
    await saveSettings(c.db, cleaned.value);
    await audit(c.db, c.now, c.user.id, 'settings_changed', 'settings', null, Object.keys(cleaned.value).join(','));
    return json({ settings: await loadSettings(c.db, c.env) });
  });

  route('GET', '/api/admin/health', true, async (c) => {
    const count = async (t: string) => (await c.db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first<{ n: number }>())?.n ?? 0;
    const actions = await c.db.prepare('SELECT COUNT(*) AS n FROM audit_log WHERE at >= ?').bind(new Date(`${c.today}T00:00:00+05:30`).toISOString()).first<{ n: number }>();
    return json({
      live: c.settings.liveMode,
      rows: { users: await count('users'), donors: await count('donors'), donations: await count('donations'), requests: await count('requests'), recipients: await count('request_recipients'), audit: await count('audit_log') },
      adminActionsToday: actions?.n ?? 0,
      freePlanNote: 'Free plan: 100,000 Worker requests a day, 5 million D1 rows read and 100,000 rows written a day. This campus app uses a tiny fraction.',
    });
  });
}
