import { describe, expect, it } from 'vitest';
import { BLOOD_GROUPS, canGiveTo, compatibleDonorGroups, compatibleRecipientGroups, type BloodGroup } from '../src/domain';

// The brief's table, written out literally.
const EXPECTED: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

// An independent statement of the rule: A/B markers must be in the recipient, and Rh+ only goes to Rh+.
function rule(donor: BloodGroup, recipient: BloodGroup): boolean {
  const markers = (g: BloodGroup) => new Set(g.replace(/[+-]/, '').split('').filter((c) => c === 'A' || c === 'B'));
  const dm = markers(donor);
  const rm = markers(recipient);
  const abo = [...dm].every((x) => rm.has(x));
  const rh = !(donor.endsWith('+') && recipient.endsWith('-'));
  return abo && rh;
}

describe('compatibility table', () => {
  it.each(BLOOD_GROUPS)('donors for a %s patient match the brief', (recipient) => {
    expect([...compatibleDonorGroups(recipient)].sort()).toEqual([...EXPECTED[recipient]].sort());
  });

  it('puts the exact group first', () => {
    for (const g of BLOOD_GROUPS) expect(compatibleDonorGroups(g)[0]).toBe(g);
  });

  it('agrees with the ABO/Rh rule for all 64 pairs', () => {
    for (const donor of BLOOD_GROUPS) {
      for (const recipient of BLOOD_GROUPS) {
        expect(canGiveTo(donor, recipient), `${donor} -> ${recipient}`).toBe(rule(donor, recipient));
      }
    }
  });

  it('recipients are the mirror of donors', () => {
    for (const donor of BLOOD_GROUPS) {
      for (const recipient of BLOOD_GROUPS) {
        expect(compatibleRecipientGroups(donor).includes(recipient)).toBe(compatibleDonorGroups(recipient).includes(donor));
      }
    }
  });

  it('O- gives to all, AB+ receives from all, AB+ gives only to AB+', () => {
    expect(compatibleRecipientGroups('O-')).toHaveLength(8);
    expect(compatibleDonorGroups('AB+')).toHaveLength(8);
    expect(compatibleRecipientGroups('AB+')).toEqual(['AB+']);
  });
});
