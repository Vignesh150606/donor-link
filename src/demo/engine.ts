// Demo state and the actions on it. Pure: the clock is part of the state, nothing reads Date.now().
// All people here are fictional. The rules (who may be asked, in what order) come from src/domain.
import {
  DEFAULT_CONTACT_CAP_HOURS, addDays, istDate, rankDonors, status, validateLastDonation,
  type BloodGroup, type Candidate, type IsoDate, type RankResult, type Sex, type Urgency,
} from '../domain';

export interface DemoDonor extends Candidate {
  name: string;
}

export type RequestStatus = 'open' | 'fulfilled' | 'cancelled';
export type Response = 'yes' | 'no' | 'later';
export type PushKind = 'request' | 'closed' | 'thanks' | 'eligible';

export interface DemoRequest {
  id: number;
  groupNeeded: BloodGroup;
  units: number;
  urgency: Urgency;
  place: string;
  contactName: string;
  note: string;
  status: RequestStatus;
  createdAt: string;
  criticalConfirmed: boolean;
}

export interface Recipient {
  requestId: number;
  donorId: string;
  sentAt: string;
  response: Response | null;
  donatedOn: IsoDate | null;
}

export interface InboxItem {
  id: number;
  donorId: string;
  kind: PushKind;
  requestId: number | null;
  createdAt: string;
  read: boolean;
}

export interface DemoState {
  /** The demo clock, UTC milliseconds. "Skip ahead" moves it. */
  clockMs: number;
  donors: DemoDonor[];
  requests: DemoRequest[];
  recipients: Recipient[];
  inbox: InboxItem[];
  nextId: number;
}

export interface RequestInput {
  groupNeeded: BloodGroup;
  units: number;
  urgency: Urgency;
  place: string;
  contactName: string;
  note: string;
}

export const DAY_MS = 86_400_000;

export const today = (s: DemoState): IsoDate => istDate(new Date(s.clockMs));
export const nowOf = (s: DemoState): Date => new Date(s.clockMs);

/** The only text a push may show. It depends on the kind code alone: no group, place or name. */
export const PUSH_TEXT: Record<PushKind, string> = {
  request: 'Blood request: tap to view',
  closed: 'A request has been closed',
  thanks: 'Thank you for donating',
  eligible: 'You can donate again',
};

/** Returns an error message, or null if the request is acceptable. */
export function validateRequest(r: RequestInput): string | null {
  if (!Number.isInteger(r.units) || r.units < 1 || r.units > 10) return 'Units must be a whole number from 1 to 10.';
  if (r.place.trim().length === 0) return 'Enter the place where blood is needed.';
  if (r.place.length > 60) return 'Place can be at most 60 characters.';
  if (r.contactName.trim().length === 0) return 'Enter a contact name.';
  if (r.note.length > 140) return 'The note can be at most 140 characters.';
  return null;
}

/** Who can be asked, in order. The same call runs again when sending, so the screen cannot override it. */
export function rankFor(s: DemoState, r: Pick<RequestInput, 'groupNeeded' | 'urgency'> & { place?: string }, criticalConfirmed: boolean): RankResult {
  return rankDonors(
    s.donors,
    { groupNeeded: r.groupNeeded, urgency: r.urgency, area: r.place ? areaOf(s, r.place) : null },
    today(s),
    nowOf(s),
    { contactCapHours: DEFAULT_CONTACT_CAP_HOURS, criticalConfirmed },
  );
}

/** A place counts as an area only if a donor is registered in it exactly. */
function areaOf(s: DemoState, place: string): string | null {
  const p = place.trim().toLowerCase();
  return s.donors.find((d) => d.area?.toLowerCase() === p)?.area ?? null;
}

export interface SendResult {
  state: DemoState;
  requestId: number;
  sent: string[];
  skipped: string[];
}

/**
 * Creates the request and sends it to the chosen donors. Anyone not in the fresh ranking
 * (cooling down, unavailable, no consent, asked too recently, ...) is skipped, never sent.
 */
export function sendRequest(
  s: DemoState, input: RequestInput, chosen: readonly string[], criticalConfirmed: boolean,
): SendResult {
  const error = validateRequest(input);
  if (error) throw new RangeError(error);
  const allowed = new Set(rankFor(s, input, criticalConfirmed).ranked.map((r) => r.id));
  const sent = chosen.filter((id) => allowed.has(id));
  const skipped = chosen.filter((id) => !allowed.has(id));
  const createdAt = nowOf(s).toISOString();
  const requestId = s.nextId;
  let nextId = s.nextId + 1;
  const sentSet = new Set(sent);

  const inbox = [...s.inbox];
  for (const id of sent) inbox.push({ id: nextId++, donorId: id, kind: 'request', requestId, createdAt, read: false });

  return {
    requestId, sent, skipped,
    state: {
      ...s,
      nextId,
      requests: [...s.requests, { ...input, id: requestId, status: 'open', createdAt, criticalConfirmed: criticalConfirmed && input.urgency === 'critical' }],
      recipients: [...s.recipients, ...sent.map((donorId) => ({ requestId, donorId, sentAt: createdAt, response: null, donatedOn: null }))],
      donors: s.donors.map((d) => (sentSet.has(d.id) ? { ...d, lastContactedAt: createdAt, recentContactCount: d.recentContactCount + 1 } : d)),
      inbox,
    },
  };
}

export function respond(s: DemoState, requestId: number, donorId: string, response: Response): DemoState {
  return {
    ...s,
    recipients: s.recipients.map((r) => (r.requestId === requestId && r.donorId === donorId ? { ...r, response } : r)),
  };
}

/** Coordinator records a donation. Counts as a verified date, so the donor starts cooling down. */
export function markDonated(s: DemoState, requestId: number, donorId: string): DemoState {
  const day = today(s);
  const at = nowOf(s).toISOString();
  const rec = s.recipients.find((r) => r.requestId === requestId && r.donorId === donorId);
  if (!rec || rec.donatedOn) return s;
  return {
    ...s,
    nextId: s.nextId + 1,
    donors: s.donors.map((d) => (d.id === donorId ? { ...d, verifiedLastDonationOn: day } : d)),
    recipients: s.recipients.map((r) => (r === rec ? { ...r, response: 'yes', donatedOn: day } : r)),
    inbox: [...s.inbox, { id: s.nextId, donorId, kind: 'thanks', requestId, createdAt: at, read: false }],
  };
}

/** Closes a request; donors who have not donated get a "closed" notification. */
export function closeRequest(s: DemoState, requestId: number, outcome: Exclude<RequestStatus, 'open'>): DemoState {
  const req = s.requests.find((r) => r.id === requestId);
  if (!req || req.status !== 'open') return s;
  const at = nowOf(s).toISOString();
  let nextId = s.nextId;
  const told = s.recipients.filter((r) => r.requestId === requestId && !r.donatedOn);
  return {
    ...s,
    requests: s.requests.map((r) => (r.id === requestId ? { ...r, status: outcome } : r)),
    inbox: [...s.inbox, ...told.map((r) => ({ id: nextId++, donorId: r.donorId, kind: 'closed' as const, requestId, createdAt: at, read: false }))],
    nextId,
  };
}

/** A donor says "I'm unavailable until ..." (or clears it with null). */
export function setUnavailable(s: DemoState, donorId: string, until: IsoDate | null): DemoState {
  return { ...s, donors: s.donors.map((d) => (d.id === donorId ? { ...d, unavailableUntil: until } : d)) };
}

export function markRead(s: DemoState, donorId: string): DemoState {
  return { ...s, inbox: s.inbox.map((i) => (i.donorId === donorId ? { ...i, read: true } : i)) };
}

/** Moves the clock forward. Donors whose waiting time ends get an "eligible again" notification. */
export function skipDays(s: DemoState, days: number): DemoState {
  if (!Number.isInteger(days) || days < 1 || days > 400) throw new RangeError('Skip between 1 and 400 days.');
  const before = today(s);
  const after = addDays(before, days);
  const at = new Date(s.clockMs + days * DAY_MS).toISOString();
  let nextId = s.nextId;
  const fresh: InboxItem[] = [];
  for (const d of s.donors) {
    if (d.state !== 'active' || !d.consentNotify) continue;
    const was = status(d, before).kind;
    const now = status(d, after).kind;
    if ((was === 'cooling_down' || was === 'unavailable') && (now === 'eligible' || now === 'never_donated')) {
      fresh.push({ id: nextId++, donorId: d.id, kind: 'eligible', requestId: null, createdAt: at, read: false });
    }
  }
  return { ...s, clockMs: s.clockMs + days * DAY_MS, inbox: [...s.inbox, ...fresh], nextId };
}

export function unread(s: DemoState, donorId: string): number {
  return s.inbox.filter((i) => i.donorId === donorId && !i.read).length;
}

export interface RegistrationInput {
  name: string;
  /** null = "I don't know yet": registered, but never picked for a request. */
  bloodGroup: BloodGroup | null;
  sex: Sex;
  area: string;
  /** Self-reported last donation, YYYY-MM-DD, or '' for never. */
  lastDonationOn: string;
  consentStore: boolean;
  consentContact: boolean;
  consentNotify: boolean;
}

/** Returns an error message, or null if the registration can go ahead. */
export function validateRegistration(r: RegistrationInput, day: IsoDate): string | null {
  const name = r.name.trim();
  if (name.length === 0 || name.length > 40) return 'Enter a name of 1 to 40 characters. Use a made-up name in this demo.';
  if (r.area.trim().length === 0) return 'Choose your area.';
  if (r.lastDonationOn !== '') {
    const problem = validateLastDonation(r.lastDonationOn, day);
    if (problem === 'invalid') return 'Enter the date as a real calendar date.';
    if (problem === 'future') return 'That date is in the future. Enter the day you actually donated.';
  }
  if (!r.consentStore) return 'We can only register you if you agree to us keeping these details.';
  return null;
}

/** Adds the donor. Without consent to be contacted they are kept on the list but can never be asked. */
export function registerDonor(s: DemoState, r: RegistrationInput): { state: DemoState; donorId: string } {
  const error = validateRegistration(r, today(s));
  if (error) throw new RangeError(error);
  const donorId = `d${String(s.donors.length + 1).padStart(2, '0')}`;
  const name = r.name.trim();
  const donor: DemoDonor = {
    id: donorId,
    name: name.endsWith('(fictional)') ? name : `${name} (fictional)`,
    sex: r.sex,
    bloodGroup: r.bloodGroup,
    area: r.area.trim(),
    state: 'active',
    consentContact: r.consentContact,
    consentNotify: r.consentNotify,
    hasPushSubscription: r.consentNotify,
    recentContactCount: 0,
    lastDonationOn: r.lastDonationOn === '' ? null : r.lastDonationOn,
  };
  return { state: { ...s, donors: [...s.donors, donor] }, donorId };
}
