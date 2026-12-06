import { BLOOD_GROUPS, type BloodGroup } from './types';

/**
 * Red cell compatibility, typed by hand (not computed) so a test can check it against the ABO/Rh rule.
 * Key = the group the patient has. Value = donor groups whose red cells that patient can receive.
 * The blood bank does the final cross-matching.
 */
const DONORS_FOR_RECIPIENT: Record<BloodGroup, readonly BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

/** Donor groups that can give red cells to this recipient, the exact group first. */
export function compatibleDonorGroups(recipient: BloodGroup): BloodGroup[] {
  const donors = DONORS_FOR_RECIPIENT[recipient];
  return [recipient, ...donors.filter((g) => g !== recipient)];
}

/** Recipient groups this donor can give red cells to, the donor's own group first. */
export function compatibleRecipientGroups(donor: BloodGroup): BloodGroup[] {
  const recipients = BLOOD_GROUPS.filter((r) => DONORS_FOR_RECIPIENT[r].includes(donor));
  return [donor, ...recipients.filter((g) => g !== donor)];
}

export function canGiveTo(donor: BloodGroup, recipient: BloodGroup): boolean {
  return DONORS_FOR_RECIPIENT[recipient].includes(donor);
}
