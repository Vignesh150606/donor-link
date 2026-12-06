export const BLOOD_GROUPS = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

/** Sex used only to pick the donation interval. 'unspecified' uses the longer interval. */
export type Sex = 'male' | 'female' | 'unspecified';

/** A calendar date in India (IST), written YYYY-MM-DD. Never a timestamp. */
export type IsoDate = string;

export type Urgency = 'routine' | 'urgent' | 'critical';

export function isBloodGroup(value: unknown): value is BloodGroup {
  return typeof value === 'string' && (BLOOD_GROUPS as readonly string[]).includes(value);
}
