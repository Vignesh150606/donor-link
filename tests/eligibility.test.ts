import { describe, expect, it } from 'vitest';
import { canBeAsked, latestDonation, nextEligibleDate, status, validateLastDonation } from '../src/domain';

// Expected values are the worked examples in docs/RESEARCH.md section 1.3.
describe('nextEligibleDate: later of calendar months and 90/120 days', () => {
  it.each([
    ['male', '2026-11-30', '2027-02-28'], // the brief's month-end example
    ['male', '2027-01-31', '2027-05-01'], // calendar says 30 Apr (89 days); the day count wins
    ['male', '2027-02-01', '2027-05-02'], // calendar says 1 May (89 days); the day count wins
    ['male', '2027-11-30', '2028-02-29'], // leap year clamp
    ['male', '2026-12-06', '2027-03-06'],
    ['female', '2026-10-31', '2027-02-28'],
    ['female', '2027-01-31', '2027-05-31'],
    ['female', '2027-10-31', '2028-02-29'],
    ['unspecified', '2027-06-30', '2027-10-30'], // longer interval for "prefer not to say"
  ] as const)('%s, last %s -> %s', (sex, last, expected) => {
    expect(nextEligibleDate(last, sex)).toBe(expected);
  });

  it('is never fewer than 90 days for men or 120 for women, for every day of 2027', () => {
    let d = '2027-01-01';
    for (let i = 0; i < 365; i++) {
      const male = nextEligibleDate(d, 'male');
      const female = nextEligibleDate(d, 'female');
      expect(new Date(male).getTime() - new Date(d).getTime()).toBeGreaterThanOrEqual(90 * 86_400_000);
      expect(new Date(female).getTime() - new Date(d).getTime()).toBeGreaterThanOrEqual(120 * 86_400_000);
      d = new Date(new Date(d).getTime() + 86_400_000).toISOString().slice(0, 10);
    }
  });
});

describe('validateLastDonation', () => {
  it('rejects future dates and accepts today', () => {
    expect(validateLastDonation('2026-12-07', '2026-12-06')).toBe('future');
    expect(validateLastDonation('2026-12-06', '2026-12-06')).toBeNull();
    expect(validateLastDonation('2026-02-30', '2026-12-06')).toBe('invalid');
  });
});

describe('status', () => {
  const today = '2026-12-06';
  it('never donated', () => {
    expect(status({ sex: 'male' }, today)).toEqual({ kind: 'never_donated' });
  });
  it('is cooling down the day before eligibility and eligible ON the date', () => {
    const donor = { sex: 'male' as const, lastDonationOn: '2026-09-06' }; // +3 months = 2026-12-06, +90 d = 2026-12-05
    expect(status(donor, '2026-12-05')).toEqual({ kind: 'cooling_down', eligibleFrom: '2026-12-06' });
    expect(status(donor, '2026-12-06')).toEqual({ kind: 'eligible' });
  });
  it('uses the later of the self-reported and verified dates', () => {
    const donor = { sex: 'male' as const, lastDonationOn: '2026-01-10', verifiedLastDonationOn: '2026-11-01' };
    expect(latestDonation(donor)).toBe('2026-11-01');
    expect(status(donor, today)).toEqual({ kind: 'cooling_down', eligibleFrom: '2027-02-01' });
  });
  it('a stale self-report cannot shorten a verified cooldown', () => {
    const donor = { sex: 'female' as const, lastDonationOn: '2025-01-01', verifiedLastDonationOn: '2026-11-20' };
    expect(status(donor, today)).toMatchObject({ kind: 'cooling_down' });
  });
  it('unavailable until a date, available again ON it', () => {
    const donor = { sex: 'male' as const, unavailableUntil: '2026-12-10' };
    expect(status(donor, today)).toEqual({ kind: 'unavailable', until: '2026-12-10' });
    expect(status(donor, '2026-12-10')).toEqual({ kind: 'never_donated' });
  });
  it('shows whichever block ends later', () => {
    const donor = { sex: 'male' as const, lastDonationOn: '2026-11-01', unavailableUntil: '2027-03-01' };
    expect(status(donor, today)).toEqual({ kind: 'unavailable', until: '2027-03-01' });
  });
  it('throws for a future last-donation date instead of guessing', () => {
    expect(() => status({ sex: 'male', lastDonationOn: '2026-12-07' }, today)).toThrow(RangeError);
  });
  it('only eligible and never-donated donors can be asked', () => {
    expect(canBeAsked({ kind: 'eligible' })).toBe(true);
    expect(canBeAsked({ kind: 'never_donated' })).toBe(true);
    expect(canBeAsked({ kind: 'cooling_down', eligibleFrom: '2027-01-01' })).toBe(false);
    expect(canBeAsked({ kind: 'unavailable', until: '2027-01-01' })).toBe(false);
  });
});
