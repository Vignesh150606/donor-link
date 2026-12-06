import { daysBetween } from './dates';
import { canGiveTo } from './compatibility';
import { canBeAsked, status, type DonorFacts, type DonorStatus, type Intervals, DEFAULT_INTERVALS } from './eligibility';
import type { BloodGroup, IsoDate, Urgency } from './types';

export interface Candidate extends DonorFacts {
  id: string;
  /** null = "I don't know yet": never targetable. */
  bloodGroup: BloodGroup | null;
  area?: string | null;
  state: 'active' | 'imported_unconfirmed' | 'deleted' | 'blocked';
  consentContact: boolean;
  consentNotify: boolean;
  hasPushSubscription: boolean;
  /** Notifications muted until this date (IST); affects push only, not who may be asked. */
  notifyMutedUntil?: IsoDate | null;
  /** When the last request notification was sent to this donor (UTC instant, ISO string). */
  lastContactedAt?: string | null;
  /** Requests sent to this donor in the last 90 days, for the "fewest recent contacts" rule. */
  recentContactCount: number;
}

export interface RequestFacts {
  groupNeeded: BloodGroup;
  area?: string | null;
  urgency: Urgency;
}

export interface RankOptions {
  contactCapHours: number;
  /** The admin confirmed a Critical request may go past the contact cap. Ignored unless urgency is critical. */
  criticalConfirmed?: boolean;
  intervals?: Intervals;
}

export const DEFAULT_CONTACT_CAP_HOURS = 72;

export type BlockReason =
  | 'deleted'
  | 'blocked'
  | 'unconfirmed_import'
  | 'no_consent'
  | 'unknown_group'
  | 'incompatible'
  | 'contact_cap';

export interface RankedDonor {
  id: string;
  rank: number;
  status: DonorStatus;
  exactGroup: boolean;
  sameArea: boolean;
  /** True if a push can be sent (consent, subscription, not muted). Otherwise use Call or WhatsApp. */
  pushReachable: boolean;
  /** Plain-language reasons for the position, shown on each row. */
  reasons: string[];
}

export interface NotAvailableDonor {
  id: string;
  status: Extract<DonorStatus, { kind: 'cooling_down' | 'unavailable' }>;
}

export interface RankResult {
  ranked: RankedDonor[];
  /** Compatible donors who are cooling down or unavailable. Shown greyed out and NEVER selectable. */
  notAvailable: NotAvailableDonor[];
  /** Everyone else who was left out, with the reason (for tests and the audit trail). */
  blocked: { id: string; reason: BlockReason }[];
}

function hoursBetween(thenIso: string, now: Date): number {
  return (now.getTime() - new Date(thenIso).getTime()) / 3_600_000;
}

/**
 * Order: exact group first, then compatible; then same area; then fewest recent contacts;
 * then longest since last donation (never donated counts as longest). Ties break on id.
 * Cooling-down and unavailable donors are returned separately and can never be ranked: no override.
 */
export function rankDonors(
  candidates: readonly Candidate[],
  request: RequestFacts,
  today: IsoDate,
  now: Date,
  options: RankOptions,
): RankResult {
  const intervals = options.intervals ?? DEFAULT_INTERVALS;
  const capOverridden = request.urgency === 'critical' && options.criticalConfirmed === true;
  const ranked: (RankedDonor & { sinceDays: number; contacts: number })[] = [];
  const notAvailable: NotAvailableDonor[] = [];
  const blocked: RankResult['blocked'] = [];

  for (const c of candidates) {
    if (c.state === 'deleted') { blocked.push({ id: c.id, reason: 'deleted' }); continue; }
    if (c.state === 'blocked') { blocked.push({ id: c.id, reason: 'blocked' }); continue; }
    if (c.state === 'imported_unconfirmed') { blocked.push({ id: c.id, reason: 'unconfirmed_import' }); continue; }
    if (!c.consentContact) { blocked.push({ id: c.id, reason: 'no_consent' }); continue; }
    if (c.bloodGroup === null) { blocked.push({ id: c.id, reason: 'unknown_group' }); continue; }
    if (!canGiveTo(c.bloodGroup, request.groupNeeded)) { blocked.push({ id: c.id, reason: 'incompatible' }); continue; }

    const s = status(c, today, intervals);
    if (!canBeAsked(s)) {
      notAvailable.push({ id: c.id, status: s as NotAvailableDonor['status'] });
      continue;
    }
    if (!capOverridden && c.lastContactedAt && hoursBetween(c.lastContactedAt, now) < options.contactCapHours) {
      blocked.push({ id: c.id, reason: 'contact_cap' });
      continue;
    }

    const exactGroup = c.bloodGroup === request.groupNeeded;
    const sameArea = !!request.area && !!c.area && c.area === request.area;
    const last = c.verifiedLastDonationOn || c.lastDonationOn
      ? [c.verifiedLastDonationOn, c.lastDonationOn].filter((d): d is string => !!d).sort().at(-1)!
      : null;
    const sinceDays = last ? daysBetween(last, today) : Number.POSITIVE_INFINITY;
    const reasons = [
      exactGroup ? `Exact match (${c.bloodGroup})` : `Compatible (${c.bloodGroup} can give to ${request.groupNeeded})`,
    ];
    if (sameArea) reasons.push(`Same area (${c.area})`);
    reasons.push(c.recentContactCount === 0 ? 'Not asked recently' : `Asked ${c.recentContactCount} time(s) in the last 90 days`);
    reasons.push(last ? `Last donated ${sinceDays} days ago` : 'Never donated (the blood bank decides at the donation)');

    const pushReachable =
      c.consentNotify && c.hasPushSubscription && !(c.notifyMutedUntil && c.notifyMutedUntil > today);
    ranked.push({ id: c.id, rank: 0, status: s, exactGroup, sameArea, pushReachable, reasons, sinceDays, contacts: c.recentContactCount });
  }

  ranked.sort(
    (a, b) =>
      Number(b.exactGroup) - Number(a.exactGroup) ||
      Number(b.sameArea) - Number(a.sameArea) ||
      a.contacts - b.contacts ||
      (b.sinceDays === a.sinceDays ? 0 : b.sinceDays > a.sinceDays ? 1 : -1) ||
      a.id.localeCompare(b.id),
  );

  return {
    ranked: ranked.map((r, i) => ({
      id: r.id, rank: i + 1, status: r.status, exactGroup: r.exactGroup,
      sameArea: r.sameArea, pushReachable: r.pushReachable, reasons: r.reasons,
    })),
    notAvailable: notAvailable.sort((a, b) => a.id.localeCompare(b.id)),
    blocked,
  };
}
