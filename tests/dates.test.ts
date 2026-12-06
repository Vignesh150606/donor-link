import { describe, expect, it } from 'vitest';
import { addDays, addMonthsClamped, daysBetween, istDate, parseIsoDate } from '../src/domain';

describe('istDate (IST midnight boundary)', () => {
  it('18:29:59 UTC is still the same IST day', () => {
    expect(istDate(new Date('2026-12-06T18:29:59Z'))).toBe('2026-12-06');
  });
  it('18:30:00 UTC is the next IST day', () => {
    expect(istDate(new Date('2026-12-06T18:30:00Z'))).toBe('2026-12-07');
  });
  it('crosses a year end', () => {
    expect(istDate(new Date('2026-12-31T18:30:00Z'))).toBe('2027-01-01');
  });
});

describe('addMonthsClamped', () => {
  it.each([
    ['2026-11-30', 3, '2027-02-28'],
    ['2027-01-31', 3, '2027-04-30'],
    ['2027-11-30', 3, '2028-02-29'], // leap year
    ['2026-12-06', 3, '2027-03-06'],
    ['2026-10-31', 4, '2027-02-28'],
    ['2027-10-31', 4, '2028-02-29'],
    ['2026-09-30', 4, '2027-01-30'],
    ['2026-12-31', 2, '2027-02-28'],
  ])('%s + %i months = %s', (from, n, expected) => {
    expect(addMonthsClamped(from, n)).toBe(expected);
  });
});

describe('addDays / daysBetween', () => {
  it('adds across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  });
  it('counts days', () => {
    expect(daysBetween('2027-01-31', '2027-04-30')).toBe(89);
    expect(daysBetween('2027-11-30', '2028-02-29')).toBe(91);
  });
});

describe('parseIsoDate', () => {
  it('rejects non-dates', () => {
    expect(() => parseIsoDate('2027-02-30')).toThrow(RangeError);
    expect(() => parseIsoDate('06/12/2026')).toThrow(RangeError);
    expect(() => parseIsoDate('2026-13-01')).toThrow(RangeError);
  });
});
