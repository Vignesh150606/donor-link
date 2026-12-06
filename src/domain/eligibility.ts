import { addDays, addMonthsClamped, isValidIsoDate, maxDate } from './dates';
import type { IsoDate, Sex } from './types';

export interface Interval {
  months: number;
  days: number;
}
export type Intervals = Record<Sex, Interval>;

/** NBTC: men 3 months (90 days), women 4 months (120 days). Unknown uses the longer one. */
export const DEFAULT_INTERVALS: Intervals = {
  male: { months: 3, days: 90 },
  female: { months: 4, days: 120 },
  unspecified: { months: 4, days: 120 },
};

/**
 * The first date a donor may donate again. The donor is eligible ON this date.
 * Rule: the LATER of (a) last + N calendar months, clamped to the end of a short month,
 * and (b) last + D days. (a) alone can be 89 days, a day short of the NBTC day count.
 * Callers must reject a last-donation date in the future with validateLastDonation first.
 */
export function nextEligibleDate(
  lastDonationOn: IsoDate,
  sex: Sex,
  intervals: Intervals = DEFAULT_INTERVALS,
): IsoDate {
  const { months, days } = intervals[sex];
  return maxDate(addMonthsClamped(lastDonationOn, months), addDays(lastDonationOn, days));
}

export type DateProblem = 'invalid' | 'future';

/** Returns a problem code, or null if the date is a real date that is not after today (IST). */
export function validateLastDonation(value: string, today: IsoDate): DateProblem | null {
  if (!isValidIsoDate(value)) return 'invalid';
  return value > today ? 'future' : null;
}

export interface DonorFacts {
  sex: Sex;
  /** Self-reported, unverified. */
  lastDonationOn?: IsoDate | null;
  /** Recorded by an admin. */
  verifiedLastDonationOn?: IsoDate | null;
  /** The donor said "I'm unavailable"; they are available again ON this date. */
  unavailableUntil?: IsoDate | null;
}

export type DonorStatus =
  | { kind: 'eligible' }
  | { kind: 'never_donated' }
  | { kind: 'cooling_down'; eligibleFrom: IsoDate }
  | { kind: 'unavailable'; until: IsoDate };

/** Latest of the self-reported and verified dates: conservative, so it can only delay eligibility. */
export function latestDonation(donor: DonorFacts): IsoDate | null {
  const dates = [donor.lastDonationOn, donor.verifiedLastDonationOn].filter((d): d is IsoDate => !!d);
  return dates.length === 0 ? null : dates.reduce(maxDate);
}

/** Throws RangeError for an invalid or future date; the registration form must reject those first. */
export function status(donor: DonorFacts, today: IsoDate, intervals: Intervals = DEFAULT_INTERVALS): DonorStatus {
  const last = latestDonation(donor);
  if (last) {
    const problem = validateLastDonation(last, today);
    if (problem) throw new RangeError(`Last donation date is ${problem}: ${last}`);
  }
  const eligibleFrom = last ? nextEligibleDate(last, donor.sex, intervals) : null;
  const cooling = eligibleFrom !== null && eligibleFrom > today;
  const away = !!donor.unavailableUntil && donor.unavailableUntil > today;

  if (away && cooling) {
    // Show whichever ends later; a tie reads as cooling down (the medical reason).
    return donor.unavailableUntil! > eligibleFrom!
      ? { kind: 'unavailable', until: donor.unavailableUntil! }
      : { kind: 'cooling_down', eligibleFrom: eligibleFrom! };
  }
  if (away) return { kind: 'unavailable', until: donor.unavailableUntil! };
  if (cooling) return { kind: 'cooling_down', eligibleFrom: eligibleFrom! };
  return last ? { kind: 'eligible' } : { kind: 'never_donated' };
}

/** Eligible, or never donated (the blood bank decides at the donation). */
export function canBeAsked(s: DonorStatus): boolean {
  return s.kind === 'eligible' || s.kind === 'never_donated';
}
