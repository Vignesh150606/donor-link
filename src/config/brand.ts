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
  themeColor: '#2A3590',
  colors: {
    // Ink blue and marigold on cool paper: fountain-pen ink and a highlighter. Red is kept for the drop only.
    paper: '#F3F5FA',
    paperDeep: '#E5E9F3',
    charcoal: '#1D2233',
    charcoalSoft: '#4C546B',
    ink: '#2A3590',
    inkDeep: '#1E2870',
    inkLight: '#A9B4F5',
    blood: '#B3213C',
    bloodDeep: '#8A1830',
    plasma: '#F4B63F',
    plasmaSoft: '#FCEBC0',
    saline: '#D8EBE6',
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
