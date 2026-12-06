/**
 * The only place the product name, tagline and colours are defined.
 * vite.config.ts turns `colors` into CSS variables and fills the <title>/meta tags,
 * so nothing else in the code base hard-codes them.
 */
export const brand = {
  name: 'DonorLink',
  tagline: 'Ready when someone needs blood.',
  description:
    'Learn about giving blood, check when you can donate next, and join your campus donor network. A student project; the blood bank’s doctor decides who can donate.',
  themeColor: '#A8102F',
  colors: {
    paper: '#F8F4EE',
    paperDeep: '#EFE8DE',
    charcoal: '#2A2422',
    charcoalSoft: '#5B514D',
    crimson: '#A8102F',
    crimsonDeep: '#8C0C26',
    crimsonLight: '#F26B83',
    plasma: '#E8D49A',
    plasmaSoft: '#F4EACB',
    saline: '#D9E5E3',
    eligible: '#145238',
    eligibleBg: '#DDEFE5',
    cooling: '#7A4700',
    coolingBg: '#F8E7C4',
    unavailable: '#4F4945',
    unavailableBg: '#E7E2DC',
  },
} as const;

export type BrandColor = keyof typeof brand.colors;

/** kebab-case CSS variable name for a colour key, e.g. paperDeep -> --dl-paper-deep */
export function cssVarName(key: string): string {
  return `--dl-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
}
