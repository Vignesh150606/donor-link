// Donor rows, and turning them into the pure domain types. No HTTP here.
import {
  canBeAsked, compatibleDonorGroups, status, type BloodGroup, type Candidate, type DonorStatus,
  type IsoDate, type Sex,
} from '../domain';
import type { Db } from './db';
import type { Settings } from './settings';

export interface DonorRow {
  id: number; user_id: number | null; name: string; phone: string; blood_group: BloodGroup | null; sex: Sex;
  area: string | null; department: string | null; year: number | null;
  last_donation_on: string | null; verified_last_on: string | null; next_eligible_on: string | null;
  consent_store_at: string | null; consent_contact_at: string | null; consent_notify_at: string | null;
  notify_muted_until: string | null; unavailable_until: string | null;
  state: 'active' | 'imported_unconfirmed' | 'blocked'; import_batch_id: string | null; created_at: string; updated_at: string;
  // joined
  last_contacted_at?: string | null; recent_count?: number; push_count?: number;
}

export const DONOR_COLUMNS = 'd.*';

/** Joined columns used for ranking: contact history and push subscriptions. */
export const DONOR_WITH_STATS = `d.*,
  (SELECT MAX(r.sent_at) FROM request_recipients r WHERE r.donor_id = d.id) AS last_contacted_at,
  (SELECT COUNT(*) FROM request_recipients r WHERE r.donor_id = d.id AND r.sent_at > ?) AS recent_count,
  (SELECT COUNT(*) FROM push_subscriptions p WHERE p.donor_id = d.id) AS push_count`;

/** Start of the "recent contacts" window the ranking uses (90 days). Bind this as the first parameter. */
export const recentSince = (now: Date): string => new Date(now.getTime() - 90 * 86_400_000).toISOString();

export function toCandidate(r: DonorRow): Candidate & { name: string; phone: string } {
  return {
    id: String(r.id), name: r.name, phone: r.phone,
    sex: r.sex, bloodGroup: r.blood_group, area: r.area, state: r.state,
    lastDonationOn: r.last_donation_on, verifiedLastDonationOn: r.verified_last_on, unavailableUntil: r.unavailable_until,
    consentContact: r.consent_contact_at !== null, consentNotify: r.consent_notify_at !== null,
    hasPushSubscription: (r.push_count ?? 0) > 0, notifyMutedUntil: r.notify_muted_until,
    lastContactedAt: r.last_contacted_at ?? null, recentContactCount: r.recent_count ?? 0,
  };
}

/** Never throws: a stored date that is somehow in the future counts as "cannot be asked". */
export function safeStatus(r: DonorRow, today: IsoDate, settings: Settings): DonorStatus {
  try {
    return status(toCandidate(r), today, settings.intervals);
  } catch {
    return { kind: 'unavailable', until: today };
  }
}

export const donorAskable = (r: DonorRow, today: IsoDate, settings: Settings): boolean =>
  r.state === 'active' && r.consent_contact_at !== null && canBeAsked(safeStatus(r, today, settings));

export async function donorByUser(db: Db, userId: number): Promise<DonorRow | null> {
  return db.prepare('SELECT d.* FROM donors d WHERE d.user_id = ?').bind(userId).first<DonorRow>();
}

/** Donors who could receive blood of this group request: SQL narrows by group, the domain decides the rest. */
export async function candidatePool(db: Db, group: BloodGroup, now: Date): Promise<DonorRow[]> {
  const groups = compatibleDonorGroups(group);
  const marks = groups.map(() => '?').join(',');
  const { results } = await db.prepare(
    `SELECT ${DONOR_WITH_STATS} FROM donors d WHERE d.org_id = 1 AND d.blood_group IN (${marks}) LIMIT 1000`,
  ).bind(recentSince(now), ...groups).all<DonorRow>();
  return results;
}

/** Removes a donor and everything about them. Audit rows keep only the numeric id. */
export async function eraseDonor(db: Db, donorId: number, userId: number | null): Promise<void> {
  const stmts = [
    db.prepare('DELETE FROM request_recipients WHERE donor_id = ?').bind(donorId),
    db.prepare('DELETE FROM notifications_inbox WHERE donor_id = ?').bind(donorId),
    db.prepare('DELETE FROM push_subscriptions WHERE donor_id = ?').bind(donorId),
    db.prepare('DELETE FROM donations WHERE donor_id = ?').bind(donorId),
    db.prepare('DELETE FROM donors WHERE id = ?').bind(donorId),
  ];
  if (userId !== null) {
    stmts.push(db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId));
    stmts.push(db.prepare('DELETE FROM users WHERE id = ?').bind(userId));
  }
  await db.batch(stmts);
}
