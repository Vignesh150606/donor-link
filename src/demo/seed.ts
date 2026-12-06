// Fictional starter data for the demo. No real names, numbers or places. Dates are offsets from "today".
import { addDays, istDate, type BloodGroup, type IsoDate, type Sex } from '../domain';
import type { DemoDonor, DemoState } from './engine';

export const AREAS = ['Hostel A', 'Hostel B', 'Main block', 'Library block', 'Day scholar'] as const;

interface Row {
  name: string;
  sex: Sex;
  group: BloodGroup | null;
  area: (typeof AREAS)[number];
  /** Days since last donation (self-reported), or null for never donated. */
  ago: number | null;
  /** Days from today the donor is unavailable for, if any. */
  away?: number;
  /** Everything else about the donor's record. */
  extra?: Partial<DemoDonor>;
}

const ROWS: Row[] = [
  { name: 'Asha (fictional)', sex: 'female', group: 'B+', area: 'Hostel A', ago: 220 },
  { name: 'Rahul (fictional)', sex: 'male', group: 'O+', area: 'Hostel B', ago: 40 },
  { name: 'Meera (fictional)', sex: 'female', group: 'O-', area: 'Main block', ago: 400 },
  { name: 'Karthik (fictional)', sex: 'male', group: 'O+', area: 'Hostel A', ago: 130 },
  { name: 'Divya (fictional)', sex: 'female', group: 'A+', area: 'Library block', ago: null },
  { name: 'Arjun (fictional)', sex: 'male', group: 'B+', area: 'Hostel A', ago: 95 },
  { name: 'Nisha (fictional)', sex: 'female', group: 'B-', area: 'Day scholar', ago: 300 },
  { name: 'Vikram (fictional)', sex: 'male', group: 'AB+', area: 'Hostel B', ago: 200 },
  { name: 'Lakshmi (fictional)', sex: 'female', group: 'A-', area: 'Main block', ago: 150 },
  { name: 'Sanjay (fictional)', sex: 'male', group: 'O+', area: 'Library block', ago: 20 },
  { name: 'Priya (fictional)', sex: 'female', group: 'B+', area: 'Main block', ago: 60 },
  { name: 'Faisal (fictional)', sex: 'male', group: 'A+', area: 'Hostel B', ago: 500 },
  { name: 'Kavya (fictional)', sex: 'female', group: 'O+', area: 'Hostel A', ago: 180 },
  { name: 'Naveen (fictional)', sex: 'male', group: 'B+', area: 'Day scholar', ago: 110 },
  { name: 'Ritu (fictional)', sex: 'female', group: 'AB-', area: 'Library block', ago: null },
  { name: 'Deepak (fictional)', sex: 'male', group: 'O-', area: 'Hostel B', ago: 365 },
  { name: 'Anita (fictional)', sex: 'female', group: 'A+', area: 'Hostel A', ago: 100, away: 12 },
  { name: 'Mohan (fictional)', sex: 'male', group: 'B+', area: 'Hostel A', ago: 250 },
  { name: 'Sneha (fictional)', sex: 'female', group: 'O+', area: 'Main block', ago: 90 },
  { name: 'Gautam (fictional)', sex: 'male', group: 'A-', area: 'Day scholar', ago: 210 },
  // Records that must never be contacted. They are in the list so the demo can show why.
  { name: 'Tara (fictional)', sex: 'female', group: 'B+', area: 'Hostel A', ago: 240, extra: { consentContact: false } },
  { name: 'Imran (fictional)', sex: 'male', group: 'B+', area: 'Hostel A', ago: 240, extra: { state: 'imported_unconfirmed', consentNotify: false } },
  { name: 'Uma (fictional)', sex: 'female', group: null, area: 'Main block', ago: 240 },
  { name: 'Bala (fictional)', sex: 'male', group: 'B+', area: 'Hostel A', ago: 240, extra: { state: 'blocked' } },
];

export function seedDonors(today: IsoDate): DemoDonor[] {
  return ROWS.map((r, i) => ({
    id: `d${String(i + 1).padStart(2, '0')}`,
    name: r.name,
    sex: r.sex,
    bloodGroup: r.group,
    area: r.area,
    state: 'active',
    consentContact: true,
    consentNotify: true,
    hasPushSubscription: i % 5 !== 3, // a few donors have no push subscription: coordinator calls them
    recentContactCount: 0,
    lastDonationOn: r.ago === null ? null : addDays(today, -r.ago),
    unavailableUntil: r.away ? addDays(today, r.away) : null,
    ...r.extra,
  }));
}

export function createDemo(clockMs: number): DemoState {
  return {
    clockMs,
    donors: seedDonors(istDate(new Date(clockMs))),
    requests: [],
    recipients: [],
    inbox: [],
    nextId: 1,
  };
}

/** The donor id the demo opens as. */
export const DEFAULT_DONOR = 'd01';
