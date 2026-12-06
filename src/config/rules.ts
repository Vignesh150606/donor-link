/** Defaults for the donation rules shown to visitors. Admin-editable in the live app (Phase 3). */
export const rules = {
  minWeightKg: 45,
  minAge: 18,
  maxAge: 65,
  /** India needs about this many units a year (WHO India). Used for the "need clock". */
  unitsPerYear: 14_600_000,
  secondsPerYear: 31_557_600,
} as const;

/** Seconds between units needed, derived from the two numbers above (about 2.16). */
export const secondsPerUnit = rules.secondsPerYear / rules.unitsPerYear;
