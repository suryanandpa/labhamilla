/**
 * Shared warm cartoon SVG instrument tokens (DESIGN.md v3.0 §2-3).
 * STRICTLY ZERO BLUE: warm metal champagne/sand, cream glass tint, #1A1412 ink outlines.
 * Every colour used by src/apparatus/shared/ comes from here so future apparatus stay consistent.
 */

export const APPARATUS_TOKENS = {
  /* Ink outlines & hard comic shadows */
  ink: '#1A1412',
  cream: '#FFF8F0',
  card: '#FFFFFF',
  sand: '#F3E8DC',
  elevated: '#FFF4E6',

  /* Stroke weights in SVG user units (hero 4.5px outer, 2px inner details) */
  outerStroke: 4.5,
  innerStroke: 2,
  thinStroke: 1.25,

  /* Warm metal family (rulers, jaws, weights, stands) */
  metalLight: '#F7EBD5',
  metalChampagne: '#EFDCC0',
  metalSand: '#E2C9A4',
  metalShade: '#C9A97C',
  metalDeep: '#9C7B52',
  brass: '#E09F1F',
  brassDeep: '#C27F0A',

  /* Warm glass tint (never blue) */
  glassTint: '#FFF4E6',
  glassEdge: '#B99C7C',
  glassShine: '#FFFFFF',

  /* Warm liquids & glow-free highlights */
  liquidGold: '#FFD83B',
  liquidAmber: '#E09F1F',
  liquidPale: '#FFE89E',

  /* Signature accents */
  accent: '#FFA559',
  accentHover: '#FFB877',
  accentDeep: '#F3722C',
  accentSoft: '#FFEAD5',
  mango: '#FFD83B',
  mangoDeep: '#FFD12E',
  palm: '#1DB954',
  palmDeep: '#3E8E35',
  alert: '#E63935',
  alertDeep: '#D6302C',
  coral: '#FF884D',
  coralDeep: '#D9582A',

  /* Typography inside SVG instruments */
  tickFont: "'JetBrains Mono', ui-monospace, monospace",
  displayFont: "'Fredoka', 'Nunito', sans-serif",

  /* Geometry */
  shadowOffset: 5,
  touchMin: 44,
} as const;

export type ApparatusTokenKey = keyof typeof APPARATUS_TOKENS;

/** Parses #RGB / #RRGGBB into channel values, or null for any other string. */
function parseHex(hex: string): { r: number; g: number; b: number } | null {
  const raw = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    const r = parseInt(raw[0] + raw[0], 16);
    const g = parseInt(raw[1] + raw[1], 16);
    const b = parseInt(raw[2] + raw[2], 16);
    return { r, g, b };
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return {
      r: parseInt(raw.slice(0, 2), 16),
      g: parseInt(raw.slice(2, 4), 16),
      b: parseInt(raw.slice(4, 6), 16),
    };
  }
  return null;
}

/** DESIGN.md §11 rule 1: a colour is banned when blue dominates both red and green (greys allowed). */
export function isBlueDominantHex(hex: string): boolean {
  const rgb = parseHex(hex);
  if (!rgb) return false;
  return rgb.b > rgb.r && rgb.b > rgb.g;
}

/** All hex colour literals declared in the shared instrument tokens. */
export function listApparatusTokenHexes(): string[] {
  return (Object.values(APPARATUS_TOKENS) as Array<string | number>).filter(
    (value): value is string => typeof value === 'string' && value.startsWith('#'),
  );
}
