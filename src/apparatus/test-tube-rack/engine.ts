/**
 * Pure Test Tube Rack / Systematic Salt Analysis engine (MIT License).
 *
 * Zero React imports, zero unseeded randomness, zero NaN surface:
 *   - Ion tables follow the school-level scheme for water-soluble salts:
 *     5 anions (carbonate, acetate, chloride, nitrate, sulphate) and
 *     8 cations across the zero group + Groups I to VI.
 *   - The 29-pair water-soluble whitelist is the exclusion rule: only pairs that
 *     exist as water-soluble salts are ever seeded or graded.
 *   - Guided Practice / Watch How use the canonical benchmark CuSO4.
 *   - Exam Test rolls one anion x one cation from mulberry32(seed) in a fixed RNG order.
 *   - Honest marks: the only auto-graded line is the verified viva (2 marks); the
 *     qualitative performance is a pass/fail practice readiness checklist.
 *   - Every colour literal lives in SALT_PALETTE and stays in the warm/cream/amber family.
 */
import type { ExamMode } from '@/types';
import type { RubricBreakdown, RubricItemSpec } from '@/types/rubric';
import { gradeAttempt } from '@/utils/rubricGrader';
import { mulberry32, pickOne } from '@/utils/seededRandom';

/* ------------------------------ XOR salts -------------------------------- */

export const SALT_SPEC_XOR = 0x73616c74;
export const SALT_VIVA_XOR = 0x73616c02;
export const SALT_VIVA_ORDER_XOR = 0x73616c03;
export const SALT_DELAY_XOR = 0x73616c06;

/* ------------------------------- Ion tables ------------------------------ */

export const ANION_IDS = ['carbonate', 'acetate', 'chloride', 'nitrate', 'sulphate'] as const;
export type AnionId = (typeof ANION_IDS)[number];

export const CATION_IDS = [
  'ammonium',
  'lead',
  'copper',
  'aluminium',
  'zinc',
  'barium',
  'calcium',
  'magnesium',
] as const;
export type CationId = (typeof CATION_IDS)[number];

export const ANION_LABELS: Readonly<Record<AnionId, string>> = {
  carbonate: 'Carbonate (CO₃²⁻)',
  acetate: 'Acetate (CH₃COO⁻)',
  chloride: 'Chloride (Cl⁻)',
  nitrate: 'Nitrate (NO₃⁻)',
  sulphate: 'Sulphate (SO₄²⁻)',
};

export const CATION_LABELS: Readonly<Record<CationId, string>> = {
  ammonium: 'Ammonium (NH₄⁺)',
  lead: 'Lead(II) (Pb²⁺)',
  copper: 'Copper(II) (Cu²⁺)',
  aluminium: 'Aluminium (Al³⁺)',
  zinc: 'Zinc (Zn²⁺)',
  barium: 'Barium (Ba²⁺)',
  calcium: 'Calcium (Ca²⁺)',
  magnesium: 'Magnesium (Mg²⁺)',
};

/** Zero group = 0, Group I..VI = 1..6 (barium and calcium share Group V). */
export const CATION_GROUP_OF: Readonly<Record<CationId, number>> = {
  ammonium: 0,
  lead: 1,
  copper: 2,
  aluminium: 3,
  zinc: 4,
  barium: 5,
  calcium: 5,
  magnesium: 6,
};

/** Short display names used inside confirmed-inference strings. */
const ANION_SHORT: Readonly<Record<AnionId, string>> = {
  carbonate: 'Carbonate',
  acetate: 'Acetate',
  chloride: 'Chloride',
  nitrate: 'Nitrate',
  sulphate: 'Sulphate',
};

const CATION_SHORT: Readonly<Record<CationId, string>> = {
  ammonium: 'Ammonium',
  lead: 'Lead(II)',
  copper: 'Copper',
  aluminium: 'Aluminium',
  zinc: 'Zinc',
  barium: 'Barium',
  calcium: 'Calcium',
  magnesium: 'Magnesium',
};

/** Ionic charges (positive for cations, negative for anions). */
const ION_CHARGE_TABLE: Readonly<Record<AnionId | CationId, number>> = {
  carbonate: -2,
  acetate: -1,
  chloride: -1,
  nitrate: -1,
  sulphate: -2,
  ammonium: 1,
  lead: 2,
  copper: 2,
  aluminium: 3,
  zinc: 2,
  barium: 2,
  calcium: 2,
  magnesium: 2,
};

const ION_FORMULA_TABLE: Readonly<Record<AnionId | CationId, string>> = {
  carbonate: 'CO₃',
  acetate: 'CH₃COO',
  chloride: 'Cl',
  nitrate: 'NO₃',
  sulphate: 'SO₄',
  ammonium: 'NH₄',
  lead: 'Pb',
  copper: 'Cu',
  aluminium: 'Al',
  zinc: 'Zn',
  barium: 'Ba',
  calcium: 'Ca',
  magnesium: 'Mg',
};

/** Polyatomic ions that need brackets when more than one unit is written. */
const POLYATOMIC: ReadonlySet<AnionId | CationId> = new Set<AnionId | CationId>([
  'carbonate',
  'acetate',
  'nitrate',
  'sulphate',
  'ammonium',
]);

const SUBSCRIPT_OF_DIGIT: Readonly<Record<string, string>> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

const DIGIT_OF_SUBSCRIPT: Readonly<Record<string, string>> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
};

/** Charge of an ion id; 0 for unknown input (never NaN). */
export function ionCharges(ion: string): number {
  return ION_CHARGE_TABLE[ion as AnionId | CationId] ?? 0;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0 ? 1 : x;
}

function subscripted(count: number): string {
  if (count <= 1) return '';
  return String(count)
    .split('')
    .map((digit) => SUBSCRIPT_OF_DIGIT[digit] ?? digit)
    .join('');
}

function ionPart(ion: AnionId | CationId, count: number): string {
  const formula = ION_FORMULA_TABLE[ion];
  if (count <= 1) return formula;
  return (POLYATOMIC.has(ion) ? '(' + formula + ')' : formula) + subscripted(count);
}

/** Minimal whole-number counts for a charge-balanced formula (cation count, anion count). */
export function balancedIonCounts(anion: AnionId, cation: CationId): { cation: number; anion: number } {
  const cationCharge = ION_CHARGE_TABLE[cation];
  const anionCharge = Math.abs(ION_CHARGE_TABLE[anion]);
  if (!cationCharge || !anionCharge) return { cation: 1, anion: 1 };
  const divisor = gcd(cationCharge, anionCharge);
  return { cation: anionCharge / divisor, anion: cationCharge / divisor };
}

function balancedFormula(anion: AnionId, cation: CationId): string {
  const counts = balancedIonCounts(anion, cation);
  return ionPart(cation, counts.cation) + ionPart(anion, counts.anion);
}

/* --------------------------- Water-soluble whitelist --------------------- */

/** The classic school-level solubility rule: every water-soluble partner per anion. */
export const SOLUBLE_PARTNERS: Readonly<Record<AnionId, readonly CationId[]>> = {
  carbonate: ['ammonium'],
  acetate: [...CATION_IDS],
  chloride: ['ammonium', 'copper', 'aluminium', 'zinc', 'barium', 'calcium', 'magnesium'],
  nitrate: [...CATION_IDS],
  sulphate: ['ammonium', 'copper', 'aluminium', 'zinc', 'magnesium'],
};

export interface SolubleSaltPair {
  anion: AnionId;
  cation: CationId;
}

/** The 29 water-soluble pairs, fixed order (anion order x partner order). */
export const SOLUBLE_SALT_PAIRS: readonly SolubleSaltPair[] = ANION_IDS.flatMap((anion) =>
  SOLUBLE_PARTNERS[anion].map((cation) => ({ anion, cation })),
);

/** The exclusion rule: true only for one of the 29 water-soluble pairs. */
export function isSolublePair(anion: string, cation: string): boolean {
  const partners = SOLUBLE_PARTNERS[anion as AnionId];
  if (!partners) return false;
  return partners.includes(cation as CationId);
}

/* -------------------------- Formula + name tables ------------------------ */

const SALT_FORMULAS: Readonly<Record<AnionId, Partial<Record<CationId, string>>>> = {
  carbonate: { ammonium: '(NH₄)₂CO₃' },
  acetate: {
    ammonium: 'NH₄CH₃COO',
    lead: 'Pb(CH₃COO)₂',
    copper: 'Cu(CH₃COO)₂',
    aluminium: 'Al(CH₃COO)₃',
    zinc: 'Zn(CH₃COO)₂',
    barium: 'Ba(CH₃COO)₂',
    calcium: 'Ca(CH₃COO)₂',
    magnesium: 'Mg(CH₃COO)₂',
  },
  chloride: {
    ammonium: 'NH₄Cl',
    copper: 'CuCl₂',
    aluminium: 'AlCl₃',
    zinc: 'ZnCl₂',
    barium: 'BaCl₂',
    calcium: 'CaCl₂',
    magnesium: 'MgCl₂',
  },
  nitrate: {
    ammonium: 'NH₄NO₃',
    lead: 'Pb(NO₃)₂',
    copper: 'Cu(NO₃)₂',
    aluminium: 'Al(NO₃)₃',
    zinc: 'Zn(NO₃)₂',
    barium: 'Ba(NO₃)₂',
    calcium: 'Ca(NO₃)₂',
    magnesium: 'Mg(NO₃)₂',
  },
  sulphate: {
    ammonium: '(NH₄)₂SO₄',
    copper: 'CuSO₄',
    aluminium: 'Al₂(SO₄)₃',
    zinc: 'ZnSO₄',
    magnesium: 'MgSO₄',
  },
};

const SALT_NAMES: Readonly<Record<AnionId, Partial<Record<CationId, string>>>> = {
  carbonate: { ammonium: 'Ammonium carbonate' },
  acetate: {
    ammonium: 'Ammonium acetate',
    lead: 'Lead(II) acetate',
    copper: 'Copper(II) acetate',
    aluminium: 'Aluminium acetate',
    zinc: 'Zinc acetate',
    barium: 'Barium acetate',
    calcium: 'Calcium acetate',
    magnesium: 'Magnesium acetate',
  },
  chloride: {
    ammonium: 'Ammonium chloride',
    copper: 'Copper(II) chloride',
    aluminium: 'Aluminium chloride',
    zinc: 'Zinc chloride',
    barium: 'Barium chloride',
    calcium: 'Calcium chloride',
    magnesium: 'Magnesium chloride',
  },
  nitrate: {
    ammonium: 'Ammonium nitrate',
    lead: 'Lead(II) nitrate',
    copper: 'Copper(II) nitrate',
    aluminium: 'Aluminium nitrate',
    zinc: 'Zinc nitrate',
    barium: 'Barium nitrate',
    calcium: 'Calcium nitrate',
    magnesium: 'Magnesium nitrate',
  },
  sulphate: {
    ammonium: 'Ammonium sulphate',
    copper: 'Copper(II) sulphate',
    aluminium: 'Aluminium sulphate',
    zinc: 'Zinc sulphate',
    magnesium: 'Magnesium sulphate',
  },
};

/** Formula of a soluble pair, or '' for an excluded or unknown pair (never throws, never NaN). */
export function saltFormula(anion: string, cation: string): string {
  const row = SALT_FORMULAS[anion as AnionId];
  if (!row) return '';
  return row[cation as CationId] ?? '';
}

/** Name of a soluble pair, or '' for an excluded or unknown pair. */
export function saltName(anion: string, cation: string): string {
  const row = SALT_NAMES[anion as AnionId];
  if (!row) return '';
  return row[cation as CationId] ?? '';
}

/**
 * Assert helper: the formula table entry equals the charge-balanced composition
 * (total positive charge === total negative charge) for a soluble pair.
 */
export function formulaChargeBalanced(anion: AnionId, cation: CationId): boolean {
  if (!isSolublePair(anion, cation)) return false;
  const counts = balancedIonCounts(anion, cation);
  const total = counts.cation * ION_CHARGE_TABLE[cation] + counts.anion * ION_CHARGE_TABLE[anion];
  if (total !== 0) return false;
  return saltFormula(anion, cation) === balancedFormula(anion, cation);
}

/* ------------------------------ Station ids ------------------------------ */

export const SALT_STATION_IDS = [
  'ttr-stn-preliminary',
  'ttr-stn-dilute-hcl',
  'ttr-stn-conc-h2so4',
  'ttr-stn-bacl2',
  'ttr-stn-agno3',
  'ttr-stn-lime-water',
  'ttr-stn-anion-confirm',
  'ttr-stn-zero-group',
  'ttr-stn-group-1',
  'ttr-stn-group-2',
  'ttr-stn-group-3',
  'ttr-stn-group-4',
  'ttr-stn-group-5',
  'ttr-stn-group-6',
  'ttr-stn-cation-confirm',
] as const;

export type SaltStationId = (typeof SALT_STATION_IDS)[number];

export const ANION_STATION_IDS: readonly SaltStationId[] = [
  'ttr-stn-dilute-hcl',
  'ttr-stn-conc-h2so4',
  'ttr-stn-bacl2',
  'ttr-stn-agno3',
  'ttr-stn-lime-water',
  'ttr-stn-anion-confirm',
];

export const CATION_STATION_IDS: readonly SaltStationId[] = [
  'ttr-stn-zero-group',
  'ttr-stn-group-1',
  'ttr-stn-group-2',
  'ttr-stn-group-3',
  'ttr-stn-group-4',
  'ttr-stn-group-5',
  'ttr-stn-group-6',
  'ttr-stn-cation-confirm',
];

/** The walk stations before the cation confirmatory (zero group + Groups I-VI). */
export const CATION_WALK_STATION_IDS: readonly SaltStationId[] = CATION_STATION_IDS.slice(0, 7);

const STATION_LABELS: Readonly<Record<SaltStationId, string>> = {
  'ttr-stn-preliminary': 'Preliminary tests',
  'ttr-stn-dilute-hcl': 'Dilute HCl',
  'ttr-stn-conc-h2so4': 'Conc. H₂SO₄',
  'ttr-stn-bacl2': 'BaCl₂',
  'ttr-stn-agno3': 'AgNO₃',
  'ttr-stn-lime-water': 'Lime water',
  'ttr-stn-anion-confirm': 'Anion confirmatory test',
  'ttr-stn-zero-group': 'Zero group (NaOH)',
  'ttr-stn-group-1': 'Group I — dilute HCl',
  'ttr-stn-group-2': 'Group II — H₂S in acidic medium',
  'ttr-stn-group-3': 'Group III — NH₄Cl + NH₄OH',
  'ttr-stn-group-4': 'Group IV — H₂S in alkaline medium',
  'ttr-stn-group-5': 'Group V — (NH₄)₂CO₃',
  'ttr-stn-group-6': 'Group VI — (NH₄)₂HPO₄',
  'ttr-stn-cation-confirm': 'Cation confirmatory test',
};

/** Catalog-verbatim reagent/test name for a station id. */
export function stationLabel(stationId: string): string {
  return STATION_LABELS[stationId as SaltStationId] ?? '';
}

/* ------------------------------- Salt spec ------------------------------- */

export interface SaltSpec {
  anion: AnionId;
  cation: CationId;
  formula: string;
  name: string;
  /** One-line preliminary appearance (colour, smell, solubility). */
  appearance: string;
}

/** Preliminary appearance for a salt: colour and smell hint, all water-soluble. */
export function preliminaryAppearanceFor(pair: Pick<SaltSpec, 'anion' | 'cation'>): string {
  if (pair.cation === 'copper') return 'Pale-blue solid; odourless; soluble in water';
  if (pair.anion === 'carbonate' && pair.cation === 'ammonium') {
    return 'White solid; faint sharp smell; soluble in water';
  }
  return 'White solid; odourless; soluble in water';
}

function buildSaltSpec(anion: AnionId, cation: CationId): SaltSpec {
  return {
    anion,
    cation,
    formula: saltFormula(anion, cation),
    name: saltName(anion, cation),
    appearance: preliminaryAppearanceFor({ anion, cation }),
  };
}

/** Guided Practice / Watch How benchmark: copper(II) sulphate (the classic blue vitriol). */
export const LEARN_SALT: SaltSpec = buildSaltSpec('sulphate', 'copper');

/** Deterministic seed roll: anion then one of its soluble partners (fixed RNG order). */
export function generateSaltSpec(seed: number, mode: ExamMode): SaltSpec {
  if (mode !== 'exam') return LEARN_SALT;
  const rng = mulberry32(((seed >>> 0) ^ SALT_SPEC_XOR) >>> 0);
  const anion = pickOne(rng, ANION_IDS);
  const cation = pickOne(rng, SOLUBLE_PARTNERS[anion]);
  return buildSaltSpec(anion, cation);
}

/* ---------------------------- Station truth ------------------------------ */

/** Observation rendered for the active station once it has been performed. */
export function stationObservationFor(spec: SaltSpec, stationId: string): string {
  const { anion, cation } = spec;
  switch (stationId) {
    case 'ttr-stn-preliminary':
      return preliminaryAppearanceFor(spec);
    case 'ttr-stn-dilute-hcl': {
      if (anion === 'carbonate') return 'Brisk effervescence — colourless, odourless gas evolved';
      if (cation === 'lead') return 'No effervescence; white precipitate with dilute HCl';
      return 'No visible change';
    }
    case 'ttr-stn-conc-h2so4': {
      let base = 'No characteristic fumes';
      if (anion === 'carbonate') base = 'Effervescence — colourless gas evolved';
      else if (anion === 'acetate') base = 'Characteristic vinegar-like smell on warming';
      else if (anion === 'chloride') {
        base = 'Pungent colourless fumes; white fumes with a glass rod dipped in NH₄OH';
      } else if (anion === 'nitrate') base = 'Reddish-brown fumes on strong heating';
      if (cation === 'barium') return base + '; white precipitate (BaSO₄)';
      return base;
    }
    case 'ttr-stn-bacl2': {
      if (anion === 'carbonate') return 'White precipitate, soluble in dilute HCl';
      if (anion === 'sulphate') return 'White precipitate, insoluble in dilute HCl';
      return 'No visible change';
    }
    case 'ttr-stn-agno3': {
      if (anion === 'carbonate') return 'White precipitate, soluble in dilute HCl';
      if (anion === 'chloride') return 'Curdy white precipitate, soluble in NH₄OH';
      return 'No visible change';
    }
    case 'ttr-stn-lime-water': {
      if (anion === 'carbonate') return 'Lime water turns milky';
      return 'No gas to pass — lime water stays clear';
    }
    case 'ttr-stn-anion-confirm':
      return anionConfirmatoryObservation(anion);
    case 'ttr-stn-zero-group': {
      if (cation === 'ammonium') return 'Pungent gas with a characteristic smell evolved';
      if (cation === 'copper') return 'Pale-blue precipitate, no gas';
      if (cation === 'aluminium') return 'White gelatinous precipitate, no gas';
      if (cation === 'barium' || cation === 'calcium') return 'No visible change';
      return 'White precipitate, no gas';
    }
    case 'ttr-stn-group-1':
      return cation === 'lead' ? 'White precipitate (PbCl₂)' : 'No precipitate';
    case 'ttr-stn-group-2':
      return cation === 'copper' ? 'Black precipitate (CuS)' : 'No precipitate';
    case 'ttr-stn-group-3':
      return cation === 'aluminium' ? 'White gelatinous precipitate (Al(OH)₃)' : 'No precipitate';
    case 'ttr-stn-group-4':
      return cation === 'zinc' ? 'White precipitate (ZnS)' : 'No precipitate';
    case 'ttr-stn-group-5': {
      if (cation === 'barium') return 'White precipitate (BaCO₃)';
      if (cation === 'calcium') return 'White precipitate (CaCO₃)';
      return 'No precipitate';
    }
    case 'ttr-stn-group-6':
      return cation === 'magnesium'
        ? 'White crystalline precipitate (MgNH₄PO₄)'
        : 'No precipitate';
    case 'ttr-stn-cation-confirm':
      return cationConfirmatoryObservation(cation);
    default:
      return '';
  }
}

function anionConfirmatoryObservation(anion: AnionId): string {
  switch (anion) {
    case 'carbonate':
      return 'Gas from dilute HCl turns lime water milky';
    case 'acetate':
      return 'Vinegar-like smell with conc. H₂SO₄ on warming';
    case 'chloride':
      return 'Curdy white precipitate with AgNO₃, soluble in NH₄OH';
    case 'nitrate':
      return 'Reddish-brown fumes with conc. H₂SO₄ on strong heating; brown ring with fresh FeSO₄';
    case 'sulphate':
      return 'White precipitate with BaCl₂, insoluble in dilute HCl';
  }
}

function cationConfirmatoryObservation(cation: CationId): string {
  switch (cation) {
    case 'ammonium':
      return 'Pungent gas with a characteristic smell on warming with NaOH';
    case 'lead':
      return 'White precipitate dissolves in hot water and returns as needle crystals on cooling';
    case 'copper':
      return 'Deep blue solution with excess NH₄OH';
    case 'aluminium':
      return 'Gelatinous precipitate soluble in excess NaOH';
    case 'zinc':
      return 'White precipitate soluble in dilute HCl';
    case 'barium':
      return 'White precipitate with conc. H₂SO₄, insoluble in dilute HCl';
    case 'calcium':
      return 'No precipitate with conc. H₂SO₄ (stays in solution)';
    case 'magnesium':
      return 'White crystalline precipitate with the Group VI reagent ((NH₄)₂HPO₄ + NH₄OH)';
  }
}

/** The inference truth for a station under a given salt. */
export function stationInferenceFor(spec: SaltSpec, stationId: string): string {
  const { anion, cation } = spec;
  switch (stationId) {
    case 'ttr-stn-preliminary': {
      if (cation === 'copper') return 'Pale-blue solid — copper may be present';
      if (anion === 'carbonate' && cation === 'ammonium') {
        return 'Faint ammonia smell — ammonium may be present';
      }
      return 'White odourless solid — no colour or smell clue';
    }
    case 'ttr-stn-dilute-hcl': {
      if (anion === 'carbonate') return 'Carbonate may be present';
      if (cation === 'lead') return 'Lead(II) may be present';
      return 'No anion indicated';
    }
    case 'ttr-stn-conc-h2so4': {
      if (anion === 'carbonate') return 'Carbonate may be present';
      if (anion === 'acetate') return 'Acetate may be present';
      if (anion === 'chloride') return 'Chloride may be present';
      if (anion === 'nitrate') return 'Nitrate may be present';
      if (anion === 'sulphate' && cation === 'barium') return 'Sulphate may be present';
      return 'No anion indicated';
    }
    case 'ttr-stn-bacl2': {
      if (anion === 'carbonate') return 'Carbonate may be present';
      if (anion === 'sulphate') return 'Sulphate may be present';
      return 'No anion indicated';
    }
    case 'ttr-stn-agno3': {
      if (anion === 'carbonate') return 'Carbonate may be present';
      if (anion === 'chloride') return 'Chloride may be present';
      return 'No anion indicated';
    }
    case 'ttr-stn-lime-water': {
      if (anion === 'carbonate') return 'Carbonate confirmed';
      return 'No carbonate indicated';
    }
    case 'ttr-stn-anion-confirm':
      return ANION_SHORT[anion] + ' confirmed';
    case 'ttr-stn-zero-group': {
      if (cation === 'ammonium') return 'Ammonium may be present';
      return 'Ammonium absent — proceed to the group reagents';
    }
    case 'ttr-stn-group-1':
      return cation === 'lead' ? 'Lead(II) may be present' : 'No cation indicated by Group I';
    case 'ttr-stn-group-2':
      return cation === 'copper' ? 'Copper may be present' : 'No cation indicated by Group II';
    case 'ttr-stn-group-3':
      return cation === 'aluminium'
        ? 'Aluminium may be present'
        : 'No cation indicated by Group III';
    case 'ttr-stn-group-4':
      return cation === 'zinc' ? 'Zinc may be present' : 'No cation indicated by Group IV';
    case 'ttr-stn-group-5':
      return cation === 'barium' || cation === 'calcium'
        ? 'Barium or calcium may be present'
        : 'No cation indicated by Group V';
    case 'ttr-stn-group-6':
      return cation === 'magnesium'
        ? 'Magnesium may be present'
        : 'No cation indicated by Group VI';
    case 'ttr-stn-cation-confirm':
      return CATION_SHORT[cation] + ' confirmed';
    default:
      return '';
  }
}

/** Specific-test sentence for an anion (catalog-menu reagents only). */
export function confirmatoryForAnion(anion: AnionId): string {
  switch (anion) {
    case 'carbonate':
      return 'Pass the gas from dilute HCl into lime water — it turns milky.';
    case 'acetate':
      return 'Warm with conc. H₂SO₄ — a vinegar-like smell appears.';
    case 'chloride':
      return 'Add AgNO₃ — curdy white precipitate, soluble in NH₄OH.';
    case 'nitrate':
      return 'Warm with conc. H₂SO₄ — reddish-brown fumes; a brown ring with fresh FeSO₄.';
    case 'sulphate':
      return 'Add BaCl₂ — white precipitate insoluble in dilute HCl.';
  }
}

/** Specific-test sentence for a cation (catalog-menu reagents only). */
export function confirmatoryForCation(cation: CationId): string {
  switch (cation) {
    case 'ammonium':
      return 'Warm with NaOH — pungent gas with a characteristic smell.';
    case 'lead':
      return 'White precipitate with dilute HCl; dissolves in hot water and returns as needle crystals on cooling.';
    case 'copper':
      return 'Black precipitate with H₂S; excess NH₄OH gives a deep blue solution.';
    case 'aluminium':
      return 'White gelatinous precipitate with NH₄OH; soluble in excess NaOH.';
    case 'zinc':
      return 'White precipitate with H₂S in alkaline medium; soluble in dilute HCl.';
    case 'barium':
      return 'Group V carbonate dissolves in dilute HCl; conc. H₂SO₄ gives an immediate white precipitate insoluble in dilute HCl.';
    case 'calcium':
      return 'Group V carbonate dissolves in dilute HCl; conc. H₂SO₄ gives no precipitate.';
    case 'magnesium':
      return 'White crystalline precipitate with the Group VI reagent ((NH₄)₂HPO₄ + NH₄OH).';
  }
}

/** Specific confirmatory sentence for either an anion or a cation id. */
export function confirmatoryFor(ion: string): string {
  if ((ANION_IDS as readonly string[]).includes(ion)) return confirmatoryForAnion(ion as AnionId);
  if ((CATION_IDS as readonly string[]).includes(ion)) return confirmatoryForCation(ion as CationId);
  return '';
}

/* --------------------- Recorded-row unlock derivations ------------------- */

/** One row the student logged from the station bench (test, observation, inference). */
export interface StationLogRow {
  stationId: string;
  observation: string;
  inference: string;
}

const ANION_CONFIRMED_INFERENCES: ReadonlySet<string> = new Set(
  ANION_IDS.map((anion) => ANION_SHORT[anion] + ' confirmed'),
);

const CATION_CONFIRMED_INFERENCES: ReadonlySet<string> = new Set(
  CATION_IDS.map((cation) => CATION_SHORT[cation] + ' confirmed'),
);

/** Positive walk inferences (a cation indication at the zero group or a group reagent). */
const POSITIVE_CATION_INFERENCES: ReadonlySet<string> = new Set([
  'Ammonium may be present',
  'Lead(II) may be present',
  'Copper may be present',
  'Aluminium may be present',
  'Zinc may be present',
  'Barium or calcium may be present',
  'Magnesium may be present',
]);

/** True when a group-station inference indicates a cation hit (student-recorded only). */
export function isPositiveCationInference(inference: string): boolean {
  return POSITIVE_CATION_INFERENCES.has(inference);
}

/** True when a cation-confirm inference names a confirmed cation. */
export function isCationConfirmedInference(inference: string): boolean {
  return CATION_CONFIRMED_INFERENCES.has(inference);
}

/** True when an anion-confirm inference names a confirmed anion. */
export function isAnionConfirmedInference(inference: string): boolean {
  return ANION_CONFIRMED_INFERENCES.has(inference);
}

function latestRowByStation(rows: readonly StationLogRow[]): Map<string, StationLogRow> {
  const latest = new Map<string, StationLogRow>();
  for (const row of rows) latest.set(row.stationId, row);
  return latest;
}

/** The anion confirmatory row is recorded with a confirmed-anion inference. */
export function anionHitRecorded(rows: readonly StationLogRow[]): boolean {
  const latest = latestRowByStation(rows);
  const row = latest.get('ttr-stn-anion-confirm');
  return Boolean(row && isAnionConfirmedInference(row.inference));
}

/** Any walk station carries a latest-row cation hit inference. */
export function cationGroupHitRecorded(rows: readonly StationLogRow[]): boolean {
  const latest = latestRowByStation(rows);
  for (const stationId of CATION_WALK_STATION_IDS) {
    const row = latest.get(stationId);
    if (row && isPositiveCationInference(row.inference)) return true;
  }
  return false;
}

/** The latest row for a station, or undefined when never logged. */
export function latestStationRow(
  rows: readonly StationLogRow[],
  stationId: string,
): StationLogRow | undefined {
  return latestRowByStation(rows).get(stationId);
}

/* ------------------------------- Grading --------------------------------- */

/** Verified Chemistry lines only: the viva carries 2 marks; qualitative performance is readiness. */
export const SALT_ANALYSIS_RUBRIC: readonly RubricItemSpec[] = [
  {
    id: 'viva',
    label: 'Viva Voce',
    maxMarks: 2,
    hint: "Answer the examiner's viva question.",
  },
];

export interface SaltGradeInput {
  vivaCorrect: boolean;
  vivaAnswered: boolean;
  preliminaryRecorded: boolean;
  /** Display label of the student's selected anion, or null. */
  anionSelection: string | null;
  anionConfirmRecorded: boolean;
  anionInferenceMatches: boolean;
  cationWalkComplete: boolean;
  /** Display label of the student's selected cation, or null. */
  cationSelection: string | null;
  cationConfirmRecorded: boolean;
  cationInferenceMatches: boolean;
  formulaInput: string;
}

/** Grades only the verified viva line (2 marks); never invents qualitative sub-marks. */
export function gradeSaltAttempt(input: SaltGradeInput): RubricBreakdown {
  const earned: Record<string, number> = {
    viva: input.vivaCorrect ? 2 : 0,
  };
  const feedback: Record<string, string> = {
    viva: input.vivaCorrect
      ? 'Viva answer is correct.'
      : input.vivaAnswered
        ? 'Viva answer is incorrect. Review the explanation after submitting.'
        : 'No viva option selected.',
  };
  return gradeAttempt({ rubric: SALT_ANALYSIS_RUBRIC, earned, feedback });
}

/* --------------------- Practice Readiness Checklist ----------------------- */

export type SaltReadinessId = 'preliminary' | 'anion' | 'cation-walk' | 'cation' | 'formula';

export interface SaltReadinessItem {
  id: SaltReadinessId;
  label: string;
  passed: boolean;
  detail: string;
}

export function anionIdFromLabel(label: string | null | undefined): AnionId | null {
  if (!label) return null;
  for (const anion of ANION_IDS) {
    if (ANION_LABELS[anion] === label) return anion;
  }
  return null;
}

export function cationIdFromLabel(label: string | null | undefined): CationId | null {
  if (!label) return null;
  for (const cation of CATION_IDS) {
    if (CATION_LABELS[cation] === label) return cation;
  }
  return null;
}

/**
 * Pass/fail practice checklist (NOT auto-graded marks — marks stay null).
 * The formula item is a self-consistency rule: the typed formula must charge-balance
 * the student's OWN selected ions, even when that pair is misidentified.
 */
export function buildSaltReadinessChecklist(
  input: SaltGradeInput,
  spec: SaltSpec,
): SaltReadinessItem[] {
  const selectedAnionId = anionIdFromLabel(input.anionSelection);
  const selectedCationId = cationIdFromLabel(input.cationSelection);
  const ownPairSoluble =
    selectedAnionId !== null &&
    selectedCationId !== null &&
    isSolublePair(selectedAnionId, selectedCationId);
  const ownFormula = ownPairSoluble ? saltFormula(selectedAnionId, selectedCationId) : '';
  const formulaSelfConsistent =
    ownFormula !== '' && formulaMatches(input.formulaInput, ownFormula);

  const anionPassed =
    input.anionConfirmRecorded &&
    input.anionInferenceMatches &&
    selectedAnionId === spec.anion;
  const cationPassed =
    input.cationConfirmRecorded &&
    input.cationInferenceMatches &&
    selectedCationId === spec.cation;

  return [
    {
      id: 'preliminary',
      label: 'Preliminary tests recorded',
      passed: input.preliminaryRecorded,
      detail: input.preliminaryRecorded
        ? 'Colour, smell and solubility noted in a recorded row.'
        : 'Perform the preliminary tests and record one row.',
    },
    {
      id: 'anion',
      label: 'Anion confirmed and selected',
      passed: anionPassed,
      detail: anionPassed
        ? 'The confirmatory test, its inference and the final anion selection agree.'
        : !input.anionConfirmRecorded
          ? 'Run the anion confirmatory test and record its row.'
          : !input.anionInferenceMatches
            ? 'The recorded inference does not name the confirmed anion.'
            : 'The final anion selection does not match the confirmed anion.',
    },
    {
      id: 'cation-walk',
      label: 'Cation groups walked in classic order',
      passed: input.cationWalkComplete,
      detail: input.cationWalkComplete
        ? 'Every station from the zero group to the hit group is recorded.'
        : 'Walk the zero group and the group reagents one by one, logging each row.',
    },
    {
      id: 'cation',
      label: 'Cation confirmed and selected',
      passed: cationPassed,
      detail: cationPassed
        ? 'The confirmatory test, its inference and the final cation selection agree.'
        : !input.cationConfirmRecorded
          ? 'Run the cation confirmatory test and record its row.'
          : !input.cationInferenceMatches
            ? 'The recorded inference does not name the confirmed cation.'
            : 'The final cation selection does not match the confirmed cation.',
    },
    {
      id: 'formula',
      label: 'Formula balances your selected ions',
      passed: formulaSelfConsistent,
      detail: formulaSelfConsistent
        ? 'The typed formula is the charge-balanced formula of your selected ions.'
        : ownPairSoluble
          ? 'Type the charge-balanced formula for the ions you selected.'
          : 'Select a soluble anion and cation first, then type their balanced formula.',
    },
  ];
}

/* --------------------------------- Viva ---------------------------------- */

export interface SaltVivaPrompt {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

/** Worked identity conclusion a pool prompt hands over (data-only tag, never rendered). */
export type SaltVivaConclusion =
  | { kind: 'anion'; value: AnionId }
  | { kind: 'formula'; value: string };

/** Pool entry: the rendered prompt plus the data-only conclusion tag. */
export interface SaltVivaPoolPrompt extends SaltVivaPrompt {
  /** Null for a pure-method prompt (never excluded from any seeded salt). */
  conclusion: SaltVivaConclusion | null;
}

/** True when a prompt's worked conclusion would spell out the given salt's identity. */
export function vivaConclusionLeaksSalt(
  prompt: Pick<SaltVivaPoolPrompt, 'conclusion'>,
  spec: Pick<SaltSpec, 'anion' | 'formula'>,
): boolean {
  const conclusion = prompt.conclusion;
  if (!conclusion) return false;
  if (conclusion.kind === 'anion') return conclusion.value === spec.anion;
  return conclusion.value === spec.formula;
}

/** Rig MCQ viva pool; correct option authored at index 0 and shuffled at pick time. */
export const SALT_VIVA_POOL: readonly SaltVivaPoolPrompt[] = [
  {
    id: 'ttr-v1',
    conclusion: null,
    question: 'Why is the ammonium (zero group) test done first, on the original solution?',
    options: [
      'the group reagents themselves add ammonium salts, so NH₄⁺ must be checked before the solution is touched',
      'ammonium is the lightest cation and floats to the top',
      'NaOH only works in an acidic medium',
      'the zero-group precipitate would dissolve in Group I reagents',
    ],
    correctIndex: 0,
    explanation:
      'Group III onwards the reagents themselves introduce ammonium salts (NH₄Cl, NH₄OH, (NH₄)₂CO₃), so NH₄⁺ must be tested on the original solution with NaOH before any group reagent is added.',
  },
  {
    id: 'ttr-v2',
    conclusion: { kind: 'anion', value: 'carbonate' },
    question: 'A salt fizzes with dilute HCl and the gas turns lime water milky. The anion is',
    options: ['carbonate', 'sulphate', 'chloride', 'nitrate'],
    correctIndex: 0,
    explanation:
      'Brisk effervescence with dilute HCl gives colourless, odourless CO₂; lime water turning milky confirms carbonate.',
  },
  {
    id: 'ttr-v3',
    conclusion: { kind: 'anion', value: 'carbonate' },
    question: 'BaCl₂ gives a white precipitate that dissolves in dilute HCl. The anion is',
    options: [
      'carbonate',
      'sulphate — BaSO₄ is insoluble in dilute HCl',
      'chloride',
      'acetate',
    ],
    correctIndex: 0,
    explanation:
      'Barium carbonate dissolves in dilute HCl while barium sulphate stays insoluble — so the precipitate that dissolves in dilute HCl points to carbonate.',
  },
  {
    id: 'ttr-v4',
    conclusion: { kind: 'formula', value: 'ZnSO₄' },
    question:
      'A white water-soluble salt: no gas with dilute HCl; BaCl₂ gives a white precipitate insoluble in dilute HCl; H₂S in alkaline medium gives a white precipitate. The salt is',
    options: [
      'ZnSO₄',
      'ZnCO₃ — an insoluble salt',
      'CuSO₄ — a blue salt',
      'PbSO₄ — an insoluble salt',
    ],
    correctIndex: 0,
    explanation:
      'No gas with dilute HCl rules out carbonate; the BaCl₂ precipitate insoluble in dilute HCl confirms sulphate; the white precipitate with alkaline H₂S places the cation in Group IV — zinc. The salt is ZnSO₄ (zinc sulphate).',
  },
];

const VIVA_OPTION_COUNT = 4;

/** Deterministic seeded option-order permutation (indices into the pool prompt's options). */
export function saltVivaOptionOrder(seed: number): number[] {
  const rng = mulberry32(((seed >>> 0) ^ SALT_VIVA_ORDER_XOR) >>> 0);
  const order = Array.from({ length: VIVA_OPTION_COUNT }, (_, index) => index);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  return order;
}

/**
 * Picks the viva question: Guided Practice / Watch How use v4 (index 3); Exam Test
 * picks deterministically from seed. Options are shuffled with correctIndex following.
 * In Exam Test, any prompt whose worked conclusion names the seeded salt (its anion or
 * its formula) is excluded before the pick so the exam DOM never hands over the answer.
 */
export function pickSaltViva(seed: number, mode: ExamMode): SaltVivaPrompt {
  let base: SaltVivaPrompt = SALT_VIVA_POOL[3];
  if (mode === 'exam') {
    const rng = mulberry32(((seed >>> 0) ^ SALT_VIVA_XOR) >>> 0);
    const salt = generateSaltSpec(seed, 'exam');
    const eligible = SALT_VIVA_POOL.filter((prompt) => !vivaConclusionLeaksSalt(prompt, salt));
    base = pickOne(rng, eligible);
  }
  const order = saltVivaOptionOrder(seed);
  const options = order.map((index) => base.options[index] ?? '');
  const correctIndex = order.indexOf(base.correctIndex);
  return {
    id: base.id,
    question: base.question,
    options,
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
    explanation: base.explanation,
  };
}

/* ------------------------- Mess-up stream (dormant) ----------------------- */

/** Reaction-delay stream: 0 when OFF; deterministic 300..900 ms when enabled. */
export function computeReactionDelayMs(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32(((seed >>> 0) ^ SALT_DELAY_XOR) >>> 0);
  return 300 + Math.floor(rng() * 601);
}

/* ---------------------------- Formula parsing ---------------------------- */

/** Trims, strips spaces and maps Unicode subscripts to plain digits. */
export function normalizeFormulaInput(raw: string): string {
  if (typeof raw !== 'string') return '';
  let normalized = '';
  for (const ch of raw) {
    if (DIGIT_OF_SUBSCRIPT[ch]) normalized += DIGIT_OF_SUBSCRIPT[ch];
    else if (/\s/.test(ch)) continue;
    else normalized += ch;
  }
  return normalized;
}

/** Case-sensitive canonical compare: CuSO4 / CuSO₄ / Cu SO4 all match; cuso4 and Cu2SO4 fail. */
export function formulaMatches(raw: string, canonical: string): boolean {
  if (typeof canonical !== 'string' || canonical.length === 0) return false;
  const left = normalizeFormulaInput(raw);
  if (left.length === 0) return false;
  return left === normalizeFormulaInput(canonical);
}

/* -------------------------------- Palette -------------------------------- */

/**
 * Warm bench / glass / amber palette for the rack bench (every literal non-blue).
 * Observation hues stay inside the cream / warm-grey / amber family: pale-blue and
 * deep-blue observations are drawn as warm-neutral mist and deep slate tones.
 */
export const SALT_PALETTE = {
  ink: '#1A1412',
  cream: '#FFF8F0',
  card: '#FFFFFF',
  glass: '#FFF4E6',
  glassEdge: '#B99C7C',
  glassShine: '#FFFFFF',
  woodLight: '#DBA26B',
  woodMid: '#C07E48',
  woodDark: '#96592F',
  woodGrain: '#7A4526',
  benchTop: '#F3E8DC',
  benchRim: '#C9A97C',
  flameOuter: '#F3722C',
  flameMid: '#FFD83B',
  flameCore: '#FFF3B0',
  chemistryAmber: '#E09F1F',
  chemistryAmberDeep: '#C27F0A',
  liquidClear: '#FFF4E6',
  liquidAmber: '#F7DDA4',
  limeWaterClear: '#FFF4E6',
  limeWaterMilky: '#EDE3D2',
  whitePpt: '#FFF8F0',
  gelatinousPpt: '#F3E8DC',
  paleMistPpt: '#C9D4CE',
  blackPpt: '#2A2320',
  deepSlate: '#2F5550',
  brownFume: '#B5651D',
  brownRing: '#7A4B2A',
  warmFume: '#D9CBB4',
  paleBlueSolid: '#C9D4CE',
  bubbleFill: '#FFF8F0',
  bubbleStroke: '#B99C7C',
  smellSquiggle: '#7A4526',
  shadowInk: '#1A1412',
} as const;

/**
 * Additive outcome hues for the three preset labs (violet, pink, brick-red, silver and
 * dye orange test colours rendered as warm / neutral tones — every literal non-blue).
 */
export const RACK_PALETTE_ADDITIONS = {
  dyeOrange: '#E08A3C',
  dyeOrangeDeep: '#B5541D',
  silverMirror: '#CFCFCF',
  warmRose: '#E8A2A0',
  brickPpt: '#A94A26',
} as const;

/** Every hex literal owned by the engine, for the zero-blue audit test. */
export function listTestTubeRackHexes(): string[] {
  return [...Object.values(SALT_PALETTE), ...Object.values(RACK_PALETTE_ADDITIONS)];
}

/* ======================================================================== */
/* Preset labs on the same rig: organic functional groups (che-05),         */
/* biomolecule tests (zoo-01) and urine analysis (zoo-02). Additive only.   */
/* ======================================================================== */

/* --------------------------- Preset XOR salts --------------------------- */

export const ORG_SPEC_XOR = 0x6f726701;
export const ORG_VIVA_XOR = 0x6f726702;
export const ORG_VIVA_ORDER_XOR = 0x6f726703;
export const BIO_SPEC_XOR = 0x62696f01;
export const BIO_VIVA_XOR = 0x62696f02;
export const BIO_VIVA_ORDER_XOR = 0x62696f03;
export const URN_SPEC_XOR = 0x75726e01;
export const URN_VIVA_XOR = 0x75726e02;
export const URN_VIVA_ORDER_XOR = 0x75726e03;

/* ------------------- Organic functional groups (che-05) ----------------- */

export const ORGANIC_GROUP_IDS = [
  'carboxylic-acid',
  'phenol',
  'aniline',
  'aldehyde',
  'ketone',
] as const;
export type OrganicGroupId = (typeof ORGANIC_GROUP_IDS)[number];

export const ORGANIC_GROUP_LABELS: Readonly<Record<OrganicGroupId, string>> = {
  'carboxylic-acid': 'Carboxylic acid (RCOOH)',
  phenol: 'Phenol (ArOH)',
  aniline: 'Aniline (ArNH₂)',
  aldehyde: 'Aldehyde (RCHO)',
  ketone: 'Ketone (R₂CO)',
};

export const ORGANIC_SAMPLE_SLOT_IDS = ['1', '2', '3', '4', '5'] as const;
export type OrganicSampleSlot = (typeof ORGANIC_SAMPLE_SLOT_IDS)[number];

export const ORGANIC_SAMPLE_SLOTS: readonly { id: string; label: string }[] =
  ORGANIC_SAMPLE_SLOT_IDS.map((slot) => ({
    id: 'ttr-org-sample-' + slot,
    label: 'Sample ' + slot,
  }));

export const ORGANIC_STATION_IDS = [
  'ttr-org-stn-preliminary',
  'ttr-org-stn-litmus-nahco3',
  'ttr-org-stn-fecl3',
  'ttr-org-stn-isocyanide',
  'ttr-org-stn-dye',
  'ttr-org-stn-dnp',
  'ttr-org-stn-fehling',
] as const;
export type OrganicStationId = (typeof ORGANIC_STATION_IDS)[number];

export const ORGANIC_STATION_LABELS: Readonly<Record<OrganicStationId, string>> = {
  'ttr-org-stn-preliminary': 'Preliminary',
  'ttr-org-stn-litmus-nahco3': 'Blue litmus + NaHCO₃',
  'ttr-org-stn-fecl3': 'Neutral FeCl₃',
  'ttr-org-stn-isocyanide': 'Isocyanide test',
  'ttr-org-stn-dye': 'Dye test',
  'ttr-org-stn-dnp': '2,4-DNP',
  'ttr-org-stn-fehling': "Fehling's / Tollens' / Schiff's",
};

/** Catalog-verbatim test name for an organic station id. */
export function organicStationLabel(stationId: string): string {
  return ORGANIC_STATION_LABELS[stationId as OrganicStationId] ?? '';
}

export interface OrganicSpec {
  /** Sample slot ('1'..'5') -> functional group. Always a bijection over the five groups. */
  assignment: Readonly<Record<string, OrganicGroupId>>;
}

/** Guided Practice / Watch How benchmark: Sample 1 acid ... Sample 5 ketone. */
export const LEARN_ORGANIC: OrganicSpec = {
  assignment: {
    '1': 'carboxylic-acid',
    '2': 'phenol',
    '3': 'aniline',
    '4': 'aldehyde',
    '5': 'ketone',
  },
};

/** Deterministic seed roll: seeded Fisher-Yates over the five groups (fixed RNG order). */
export function generateOrganicSpec(seed: number, mode: ExamMode): OrganicSpec {
  if (mode !== 'exam') return LEARN_ORGANIC;
  const rng = mulberry32(((seed >>> 0) ^ ORG_SPEC_XOR) >>> 0);
  const shuffled: OrganicGroupId[] = [...ORGANIC_GROUP_IDS];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }
  const assignment: Record<string, OrganicGroupId> = {};
  ORGANIC_SAMPLE_SLOT_IDS.forEach((slot, index) => {
    assignment[slot] = shuffled[index];
  });
  return { assignment };
}

const ORGANIC_PRELIMINARY_OBSERVATIONS: Readonly<Record<OrganicGroupId, string>> = {
  'carboxylic-acid': 'Colourless solution; sharp acidic smell',
  phenol: 'Colourless solution; medicinal carbolic smell',
  aniline: 'Pale oily liquid; fishy amine smell',
  aldehyde: 'Colourless solution; pungent aromatic smell',
  ketone: 'Colourless solution; sweetish solvent smell',
};

const ORGANIC_PRELIMINARY_INFERENCES: Readonly<Record<OrganicGroupId, string>> = {
  'carboxylic-acid': 'Sharp acidic smell — carboxylic acid may be present',
  phenol: 'Medicinal carbolic smell — phenol may be present',
  aniline: 'Fishy amine smell — aniline may be present',
  aldehyde: 'Pungent aromatic smell — aldehyde may be present',
  ketone: 'Sweetish solvent smell — ketone may be present',
};

/** Observation truth for one organic (station, sample) pair. */
export function organicStationObservationFor(
  spec: OrganicSpec,
  stationId: string,
  sampleSlot: string,
): string {
  const group = spec.assignment[sampleSlot];
  if (!group) return '';
  switch (stationId) {
    case 'ttr-org-stn-preliminary':
      return ORGANIC_PRELIMINARY_OBSERVATIONS[group];
    case 'ttr-org-stn-litmus-nahco3':
      return group === 'carboxylic-acid'
        ? 'Blue litmus turns red; brisk effervescence with NaHCO₃'
        : 'No litmus change; no effervescence';
    case 'ttr-org-stn-fecl3':
      return group === 'phenol' ? 'Violet colour with neutral FeCl₃' : 'No characteristic colour';
    case 'ttr-org-stn-isocyanide':
      return group === 'aniline'
        ? 'Offensive foul smell of an isocyanide on warming'
        : 'No characteristic smell';
    case 'ttr-org-stn-dye':
      if (group === 'phenol') return 'Orange dye formed';
      if (group === 'aniline') return 'Orange-red dye formed';
      return 'No dye formed';
    case 'ttr-org-stn-dnp':
      return group === 'aldehyde' || group === 'ketone'
        ? 'Orange-red precipitate with 2,4-DNP'
        : 'No precipitate with 2,4-DNP';
    case 'ttr-org-stn-fehling':
      return group === 'aldehyde'
        ? "Red-brown precipitate with Fehling's; silver mirror with Tollens'; pink with Schiff's"
        : "No reaction with Fehling's, Tollens' or Schiff's";
    default:
      return '';
  }
}

/** Inference truth for one organic (station, sample) pair. */
export function organicStationInferenceFor(
  spec: OrganicSpec,
  stationId: string,
  sampleSlot: string,
): string {
  const group = spec.assignment[sampleSlot];
  if (!group) return '';
  switch (stationId) {
    case 'ttr-org-stn-preliminary':
      return ORGANIC_PRELIMINARY_INFERENCES[group];
    case 'ttr-org-stn-litmus-nahco3':
      return group === 'carboxylic-acid'
        ? 'Carboxylic acid may be present'
        : 'No carboxylic acid indicated';
    case 'ttr-org-stn-fecl3':
      return group === 'phenol' ? 'Phenol may be present' : 'No phenol indicated';
    case 'ttr-org-stn-isocyanide':
      return group === 'aniline'
        ? 'Aniline (aromatic primary amine) may be present'
        : 'No aniline indicated';
    case 'ttr-org-stn-dye':
      return group === 'phenol' || group === 'aniline'
        ? 'Phenol or aniline may be present — confirmatory dye test'
        : 'Neither phenol nor aniline indicated';
    case 'ttr-org-stn-dnp':
      return group === 'aldehyde' || group === 'ketone'
        ? 'Aldehyde or ketone may be present'
        : 'Neither aldehyde nor ketone indicated';
    case 'ttr-org-stn-fehling':
      return group === 'aldehyde'
        ? 'Aldehyde may be present'
        : 'No aldehyde indicated — ketone if DNP-positive';
    default:
      return '';
  }
}

/** Chemistry verified line only: viva carries 2 marks; identification is readiness only. */
export const ORGANIC_ANALYSIS_RUBRIC: readonly RubricItemSpec[] = [
  {
    id: 'viva',
    label: 'Viva Voce',
    maxMarks: 2,
    hint: "Answer the examiner's viva question.",
  },
];

export interface OrganicLoggedRow {
  stationId: string;
  /** Sample slot ('1'..'5'). */
  sampleSlot: string;
  observation: string;
  inference: string;
}

export interface OrganicGradeInput {
  vivaCorrect: boolean;
  vivaAnswered: boolean;
  rows: readonly OrganicLoggedRow[];
  /** Sample slot ('1'..'5') -> selected group label or null. */
  conclusions: Readonly<Record<string, string | null | undefined>>;
}

/** Grades only the verified viva line (2 marks); never invents qualitative sub-marks. */
export function gradeOrganicAttempt(input: OrganicGradeInput): RubricBreakdown {
  const earned: Record<string, number> = {
    viva: input.vivaCorrect ? 2 : 0,
  };
  const feedback: Record<string, string> = {
    viva: input.vivaCorrect
      ? 'Viva answer is correct.'
      : input.vivaAnswered
        ? 'Viva answer is incorrect. Review the explanation after submitting.'
        : 'No viva option selected.',
  };
  return gradeAttempt({ rubric: ORGANIC_ANALYSIS_RUBRIC, earned, feedback });
}

export type OrganicReadinessId =
  | 'preliminary'
  | 'screening'
  | 'honest-observations'
  | 'identification'
  | 'complete-record';

export interface OrganicReadinessItem {
  id: OrganicReadinessId;
  label: string;
  passed: boolean;
  detail: string;
}

/** The six chemical-test stations (everything after the preliminary row). */
export const ORGANIC_SCREENING_STATION_IDS: readonly OrganicStationId[] = ORGANIC_STATION_IDS.filter(
  (stationId) => stationId !== 'ttr-org-stn-preliminary',
);

export function organicGroupIdFromLabel(label: string | null | undefined): OrganicGroupId | null {
  if (!label) return null;
  for (const group of ORGANIC_GROUP_IDS) {
    if (ORGANIC_GROUP_LABELS[group] === label) return group;
  }
  return null;
}

/** Pass/fail practice checklist (NOT auto-graded marks — marks stay null). */
export function buildOrganicReadinessChecklist(
  input: OrganicGradeInput,
  spec: OrganicSpec,
): OrganicReadinessItem[] {
  const rows = input.rows;
  const preliminarySamples = new Set(
    rows
      .filter((row) => row.stationId === 'ttr-org-stn-preliminary')
      .map((row) => row.sampleSlot),
  );
  const preliminaryPassed = ORGANIC_SAMPLE_SLOT_IDS.every((slot) => preliminarySamples.has(slot));
  const screeningPassed = ORGANIC_SCREENING_STATION_IDS.every((stationId) =>
    rows.some((row) => row.stationId === stationId),
  );
  const observationsPassed =
    rows.length > 0 &&
    rows.every(
      (row) =>
        row.observation === organicStationObservationFor(spec, row.stationId, row.sampleSlot),
    );
  const identificationPassed = ORGANIC_SAMPLE_SLOT_IDS.every(
    (slot) => input.conclusions[slot] === ORGANIC_GROUP_LABELS[spec.assignment[slot]],
  );
  const completeRecordPassed = ORGANIC_SAMPLE_SLOT_IDS.every((slot) =>
    rows.some((row) => row.sampleSlot === slot && row.stationId !== 'ttr-org-stn-preliminary'),
  );

  return [
    {
      id: 'preliminary',
      label: 'Preliminary row for every sample',
      passed: preliminaryPassed,
      detail: preliminaryPassed
        ? 'Colour and smell noted for all five samples.'
        : 'Record the preliminary colour and smell row for all five samples.',
    },
    {
      id: 'screening',
      label: 'Screening tests recorded',
      passed: screeningPassed,
      detail: screeningPassed
        ? 'Every screening station has at least one recorded row.'
        : "Run and log at least one row at each screening station — litmus, FeCl₃, isocyanide, dye, 2,4-DNP and Fehling's.",
    },
    {
      id: 'honest-observations',
      label: 'Observations match the bench',
      passed: observationsPassed,
      detail: observationsPassed
        ? 'Every logged observation matches the bench truth for that sample and test.'
        : rows.length === 0
          ? 'Log at least one observation from the bench.'
          : 'One or more logged observations do not match the bench output — check the observation menu again.',
    },
    {
      id: 'identification',
      label: 'All five groups identified',
      passed: identificationPassed,
      detail: identificationPassed
        ? 'All five sample conclusions match the bench.'
        : 'Select the functional group for every sample — all five must match.',
    },
    {
      id: 'complete-record',
      label: 'Every sample has a test row beyond the preliminary',
      passed: completeRecordPassed,
      detail: completeRecordPassed
        ? 'Each sample carries at least one chemical-test row.'
        : 'Log at least one chemical-test row for every sample (1 to 5).',
    },
  ];
}

/** Data-only conclusion tag a pool prompt hands over (never rendered pre-submit). */
export type OrganicVivaConclusion = { kind: 'binding'; sample: string; group: OrganicGroupId };

export interface OrganicVivaPoolPrompt extends SaltVivaPrompt {
  /** Null for a pure-method prompt (never excluded from any seeded assignment). */
  conclusion: OrganicVivaConclusion | null;
}

/** True when a prompt's worked conclusion names the seeded sample -> group binding. */
export function vivaConclusionLeaksOrganic(
  prompt: Pick<OrganicVivaPoolPrompt, 'conclusion'>,
  spec: OrganicSpec,
): boolean {
  const conclusion = prompt.conclusion;
  if (!conclusion) return false;
  return spec.assignment[conclusion.sample] === conclusion.group;
}

/** Rig MCQ viva pool; correct option authored at index 0 and shuffled at pick time. */
export const ORGANIC_VIVA_POOL: readonly OrganicVivaPoolPrompt[] = [
  {
    id: 'ttr-ov1',
    conclusion: null,
    question:
      'Which reagent pair separates an aldehyde from a ketone after both give an orange-red 2,4-DNP precipitate?',
    options: [
      "Fehling's, Tollens' or Schiff's — the aldehyde reduces them, the ketone does not",
      'blue litmus — only the aldehyde turns it red',
      'neutral FeCl₃ — the ketone gives a violet colour',
      'diazotised sulphanilic acid — only aldehydes form the dye',
    ],
    correctIndex: 0,
    explanation:
      "Aldehydes reduce Fehling's solution (red-brown Cu₂O), Tollens' reagent (silver mirror) and Schiff's reagent (pink); ketones do not react with these reagents, so no reaction confirms a ketone.",
  },
  {
    id: 'ttr-ov2',
    conclusion: null,
    question: 'Why is the dye test alone not enough to call a sample phenol?',
    options: [
      'aniline couples with the same diazotised reagent to give an orange-red dye — the FeCl₃ violet and the isocyanide smell make the separation',
      'phenol does not form dyes',
      'the dye test needs boiling',
      'β-naphthol reacts only with phenols',
    ],
    correctIndex: 0,
    explanation:
      'Both phenol and aniline couple with diazotised sulphanilic acid (with β-naphthol) to give orange / orange-red azo dyes, so the dye test is confirmatory for both — neutral FeCl₃ (violet) and the CHCl₃ + alcoholic KOH isocyanide smell separate them.',
  },
  {
    id: 'ttr-ov3',
    conclusion: { kind: 'binding', sample: '1', group: 'carboxylic-acid' },
    question: 'Sample 1 turns blue litmus red and effervesces briskly with NaHCO₃. Sample 1 is a',
    options: ['carboxylic acid', 'phenol', 'aniline', 'ketone'],
    correctIndex: 0,
    explanation:
      'Blue litmus turning red with brisk effervescence of CO₂ from NaHCO₃ is the carboxylic acid signature (RCOOH + NaHCO₃ → RCOONa + H₂O + CO₂↑).',
  },
  {
    id: 'ttr-ov4',
    conclusion: { kind: 'binding', sample: '5', group: 'ketone' },
    question:
      "Sample 5 gives an orange-red 2,4-DNP precipitate and no reaction with Fehling's, Tollens' or Schiff's. Sample 5 is a",
    options: ['ketone', 'aldehyde', 'carboxylic acid', 'phenol'],
    correctIndex: 0,
    explanation:
      'The 2,4-DNP precipitate places the sample in the aldehyde or ketone branch; no reduction of Fehling\'s, Tollens\' or Schiff\'s reagent confirms a ketone (ketones do not reduce these reagents).',
  },
];

/** Deterministic seeded option-order permutation shared by the preset pickers. */
function vivaOptionOrder(seed: number, orderXor: number): number[] {
  const rng = mulberry32(((seed >>> 0) ^ orderXor) >>> 0);
  const order = Array.from({ length: VIVA_OPTION_COUNT }, (_, index) => index);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }
  return order;
}

/** Shuffles one pool prompt's options with correctIndex following the permutation. */
function shuffledVivaPrompt(
  seed: number,
  orderXor: number,
  base: SaltVivaPrompt,
): SaltVivaPrompt {
  const order = vivaOptionOrder(seed, orderXor);
  const options = order.map((index) => base.options[index] ?? '');
  const correctIndex = order.indexOf(base.correctIndex);
  return {
    id: base.id,
    question: base.question,
    options,
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
    explanation: base.explanation,
  };
}

/**
 * Organic viva pick: Guided Practice / Watch How show ov4; Exam Test picks
 * deterministically from seed and excludes any prompt whose worked conclusion
 * names the seeded sample -> group binding.
 */
export function pickOrganicViva(seed: number, mode: ExamMode): SaltVivaPrompt {
  let base: OrganicVivaPoolPrompt = ORGANIC_VIVA_POOL[3];
  if (mode === 'exam') {
    const rng = mulberry32(((seed >>> 0) ^ ORG_VIVA_XOR) >>> 0);
    const spec = generateOrganicSpec(seed, 'exam');
    const eligible = ORGANIC_VIVA_POOL.filter((prompt) => !vivaConclusionLeaksOrganic(prompt, spec));
    base = pickOne(rng, eligible);
  }
  return shuffledVivaPrompt(seed, ORG_VIVA_ORDER_XOR, base);
}

/* ---------------------- Biomolecule tests (zoo-01) ---------------------- */

export const BIO_MOLECULE_IDS = ['starch', 'glucose', 'protein', 'water'] as const;
export type BioMoleculeId = (typeof BIO_MOLECULE_IDS)[number];

export const BIO_MOLECULE_LABELS: Readonly<Record<BioMoleculeId, string>> = {
  starch: 'Starch',
  glucose: 'Glucose (reducing sugar)',
  protein: 'Protein (albumin)',
  water: 'Distilled water (control)',
};

export const BIO_SAMPLE_SLOTS: readonly { id: string; label: string }[] = [
  { id: 'ttr-bio-sample-a', label: 'Sample A' },
  { id: 'ttr-bio-sample-b', label: 'Sample B' },
  { id: 'ttr-bio-sample-c', label: 'Sample C' },
  { id: 'ttr-bio-sample-d', label: 'Sample D' },
];

export const BIO_SAMPLE_SLOT_IDS = ['A', 'B', 'C', 'D'] as const;
export type BioSampleSlot = (typeof BIO_SAMPLE_SLOT_IDS)[number];

export const BIO_STATION_IDS = [
  'ttr-bio-stn-preliminary',
  'ttr-bio-stn-iodine',
  'ttr-bio-stn-benedict',
  'ttr-bio-stn-biuret',
] as const;
export type BioStationId = (typeof BIO_STATION_IDS)[number];

/** The three chemical tests (everything after the preliminary setup station). */
export const BIO_TEST_STATION_IDS: readonly BioStationId[] = [
  'ttr-bio-stn-iodine',
  'ttr-bio-stn-benedict',
  'ttr-bio-stn-biuret',
];

export type BioAssignment = Readonly<Record<BioSampleSlot, BioMoleculeId>>;

/** The 6 fixed A/B/C permutations of starch, glucose and protein (D is always water). */
export const BIO_ASSIGNMENTS: readonly BioAssignment[] = [
  { A: 'starch', B: 'glucose', C: 'protein', D: 'water' },
  { A: 'starch', B: 'protein', C: 'glucose', D: 'water' },
  { A: 'glucose', B: 'starch', C: 'protein', D: 'water' },
  { A: 'glucose', B: 'protein', C: 'starch', D: 'water' },
  { A: 'protein', B: 'starch', C: 'glucose', D: 'water' },
  { A: 'protein', B: 'glucose', C: 'starch', D: 'water' },
];

export interface BioSpec {
  assignment: Readonly<Record<string, BioMoleculeId>>;
}

/** Guided Practice / Watch How benchmark: the record's own canonical result line. */
export const LEARN_BIO: BioSpec = { assignment: BIO_ASSIGNMENTS[0] };

/** Deterministic seed roll: one of the 6 fixed A/B/C permutations (D fixed as water). */
export function generateBioSpec(seed: number, mode: ExamMode): BioSpec {
  if (mode !== 'exam') return LEARN_BIO;
  const rng = mulberry32(((seed >>> 0) ^ BIO_SPEC_XOR) >>> 0);
  return { assignment: pickOne(rng, BIO_ASSIGNMENTS) };
}

export function bioStationObservationFor(
  spec: BioSpec,
  stationId: string,
  sampleSlot: string,
): string {
  const biomolecule = spec.assignment[sampleSlot];
  if (!biomolecule) return '';
  switch (stationId) {
    case 'ttr-bio-stn-preliminary':
      return 'Clear colourless solutions; D is the distilled-water control';
    case 'ttr-bio-stn-iodine':
      return biomolecule === 'starch' ? 'Intense blue-black colour' : 'Stays yellow-brown (no change)';
    case 'ttr-bio-stn-benedict':
      return biomolecule === 'glucose'
        ? 'Brick-red precipitate on heating'
        : 'Stays clear blue on heating';
    case 'ttr-bio-stn-biuret':
      return biomolecule === 'protein' ? 'Violet-purple colour' : 'Stays pale blue';
    default:
      return '';
  }
}

export function bioStationInferenceFor(
  spec: BioSpec,
  stationId: string,
  sampleSlot: string,
): string {
  const biomolecule = spec.assignment[sampleSlot];
  if (!biomolecule) return '';
  switch (stationId) {
    case 'ttr-bio-stn-preliminary':
      return 'No visual distinction between the samples — proceed to the chemical tests';
    case 'ttr-bio-stn-iodine':
      return biomolecule === 'starch' ? 'Starch present' : 'No starch indicated';
    case 'ttr-bio-stn-benedict':
      return biomolecule === 'glucose'
        ? 'Reducing sugar (glucose) present'
        : 'No reducing sugar indicated';
    case 'ttr-bio-stn-biuret':
      return biomolecule === 'protein' ? 'Protein (albumin) present' : 'No protein indicated';
    default:
      return '';
  }
}

export const ZOO_01_PRACTICE_RUBRIC: readonly RubricItemSpec[] = [
  {
    id: 'practice-bio-tests',
    label: 'Practice: every test run on every sample',
    maxMarks: 1,
    hint: "Run iodine, Benedict's and Biuret tests on samples A–D and record every row.",
  },
  {
    id: 'practice-bio-observations',
    label: 'Practice: observations match the bench',
    maxMarks: 1,
    hint: 'Every logged observation must match the colour or precipitate you observed.',
  },
  {
    id: 'practice-bio-identify',
    label: 'Practice: samples A, B and C identified',
    maxMarks: 1,
    hint: 'Select the correct biomolecule for samples A, B and C.',
  },
  {
    id: 'practice-bio-viva',
    label: 'Practice: quick viva answered correctly',
    maxMarks: 1,
    hint: 'Answer the quick viva self-check.',
  },
];

export const ZOO_01_RUBRIC_NOTE =
  'Practice readiness (4 checkpoints, 1 pt each). Not DHSE marks: Zoology biochemistry sub-marks remain pending official circular verification.';

export interface BioGradeInput {
  vivaCorrect: boolean;
  vivaAnswered?: boolean;
  /** Every one of the 12 test x sample pairs (3 tests x A–D) has a recorded row. */
  allPairsRecorded: boolean;
  /** Every logged observation matches the bench truth (and at least one row exists). */
  observationsMatch: boolean;
  /** The A, B and C conclusions all match the seeded assignment. */
  identificationsCorrect: boolean;
}

export interface ZooPracticeGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  readinessLabel: string;
}

/** Grades one zoo-01 attempt against the 4-checkpoint practice rubric (never NaN). */
export function gradeZoo01Attempt(input: BioGradeInput): ZooPracticeGradeResult {
  const testsDone = input.allPairsRecorded === true;
  const observationsDone = input.observationsMatch === true;
  const identifyDone = input.identificationsCorrect === true;
  const vivaDone = input.vivaCorrect === true && input.vivaAnswered !== false;

  const earned: Record<string, number> = {
    'practice-bio-tests': testsDone ? 1 : 0,
    'practice-bio-observations': observationsDone ? 1 : 0,
    'practice-bio-identify': identifyDone ? 1 : 0,
    'practice-bio-viva': vivaDone ? 1 : 0,
  };
  const feedback: Record<string, string> = {
    'practice-bio-tests': testsDone
      ? 'All 12 test x sample rows are recorded.'
      : "Run iodine, Benedict's and Biuret tests on samples A–D and log every row.",
    'practice-bio-observations': observationsDone
      ? 'Every logged observation matches the bench.'
      : 'Store an observation for each row that matches the bench output.',
    'practice-bio-identify': identifyDone
      ? 'Samples A, B and C are correctly identified.'
      : 'Select the correct biomolecule for samples A, B and C.',
    'practice-bio-viva': vivaDone
      ? 'Quick viva answered correctly.'
      : 'Answer the quick viva self-check correctly.',
  };

  const breakdown = gradeAttempt({ rubric: ZOO_01_PRACTICE_RUBRIC, earned, feedback });
  const notes: string[] = [];
  if (!testsDone) notes.push('bio_tests_incomplete');
  if (!observationsDone) notes.push('observations_mismatch');
  if (!identifyDone) notes.push('identifications_missing');
  if (!vivaDone) notes.push('viva_missing');
  notes.push('practice_readiness_only');
  notes.push(ZOO_01_RUBRIC_NOTE);

  const doneCount = breakdown.earnedTotal;
  return {
    breakdown,
    notes,
    readinessLabel:
      doneCount >= 4
        ? 'Practice ready: all 4 checkpoints complete.'
        : 'Practice readiness: ' + doneCount + ' of 4 checkpoints complete.',
  };
}

/** Data-only conclusion tag for the biomolecule pool. */
export type BioVivaConclusion = {
  kind: 'sample';
  sample: 'A' | 'B' | 'C';
  biomolecule: 'starch' | 'glucose' | 'protein';
};

export interface BioVivaPoolPrompt extends SaltVivaPrompt {
  conclusion: BioVivaConclusion | null;
}

/** True when a prompt's worked conclusion names the seeded sample -> biomolecule binding. */
export function vivaConclusionLeaksBio(
  prompt: Pick<BioVivaPoolPrompt, 'conclusion'>,
  spec: BioSpec,
): boolean {
  const conclusion = prompt.conclusion;
  if (!conclusion) return false;
  return spec.assignment[conclusion.sample] === conclusion.biomolecule;
}

export const BIO_VIVA_POOL: readonly BioVivaPoolPrompt[] = [
  {
    id: 'ttr-bv1',
    conclusion: null,
    question: 'Iodine gives an intense blue-black colour with starch because',
    options: [
      'iodine molecules slip into the helical coils of amylose forming the coloured complex',
      'starch reduces iodine to iodide',
      'iodine oxidises amylose',
      'the colour comes from an added indicator dye',
    ],
    correctIndex: 0,
    explanation:
      'Amylose in starch is a helix; iodine molecules slip into the helical coils and form a coloured charge-transfer complex that appears blue-black.',
  },
  {
    id: 'ttr-bv2',
    conclusion: null,
    question:
      "Benedict's reagent turns green, yellow, orange or brick-red with a reducing sugar because the sugar",
    options: [
      'reduces blue Cu²⁺ to Cu₂O, and the shade deepens with the amount of sugar',
      'oxidises Cu₂O back to Cu²⁺',
      'raises the pH of the mixture',
      'evaporates the water of crystallisation',
    ],
    correctIndex: 0,
    explanation:
      'A reducing sugar reduces blue Cu²⁺ in the hot alkaline reagent to red-brown Cu₂O; the shade moves from green through yellow and orange to brick-red as the amount of sugar rises.',
  },
  {
    id: 'ttr-bv3',
    conclusion: { kind: 'sample', sample: 'A', biomolecule: 'starch' },
    question: 'Sample A turns intense blue-black with iodine. Sample A contains',
    options: ['starch', 'glucose', 'protein', 'distilled water'],
    correctIndex: 0,
    explanation: 'The intense blue-black iodine colour is the starch signature.',
  },
  {
    id: 'ttr-bv4',
    conclusion: { kind: 'sample', sample: 'C', biomolecule: 'protein' },
    question: 'Sample C turns violet-purple in the Biuret test. Sample C contains',
    options: ['protein (albumin)', 'starch', 'glucose', 'distilled water'],
    correctIndex: 0,
    explanation:
      'The violet-purple Biuret colour with NaOH and dilute CuSO₄ confirms protein (albumin).',
  },
];

/** Bio viva pick: Guided Practice / Watch How show bv4; Exam Test seeds from the eligible pool. */
export function pickBioViva(seed: number, mode: ExamMode): SaltVivaPrompt {
  let base: BioVivaPoolPrompt = BIO_VIVA_POOL[3];
  if (mode === 'exam') {
    const rng = mulberry32(((seed >>> 0) ^ BIO_VIVA_XOR) >>> 0);
    const spec = generateBioSpec(seed, 'exam');
    const eligible = BIO_VIVA_POOL.filter((prompt) => !vivaConclusionLeaksBio(prompt, spec));
    base = pickOne(rng, eligible);
  }
  return shuffledVivaPrompt(seed, BIO_VIVA_ORDER_XOR, base);
}

/* ------------------------ Urine analysis (zoo-02) ----------------------- */

export const URINE_CONSTITUENT_IDS = [
  'albumin',
  'glucose',
  'ketone-bodies',
  'bile-salts',
  'blood',
] as const;
export type UrineConstituentId = (typeof URINE_CONSTITUENT_IDS)[number];

export const URINE_CONSTITUENT_LABELS: Readonly<Record<UrineConstituentId, string>> = {
  albumin: 'Albumin',
  glucose: 'Reducing sugar',
  'ketone-bodies': 'Ketone bodies',
  'bile-salts': 'Bile salts',
  blood: 'Blood',
};

export const URINE_STATION_IDS = [
  'ttr-urn-stn-physical',
  'ttr-urn-stn-heat-coagulation',
  'ttr-urn-stn-benedict',
  'ttr-urn-stn-rothera',
  'ttr-urn-stn-hay',
  'ttr-urn-stn-benzidine',
] as const;
export type UrineStationId = (typeof URINE_STATION_IDS)[number];

/** The five chemical constituent tests (everything after the physical examination). */
export const URINE_TEST_STATION_IDS: readonly UrineStationId[] = [
  'ttr-urn-stn-heat-coagulation',
  'ttr-urn-stn-benedict',
  'ttr-urn-stn-rothera',
  'ttr-urn-stn-hay',
  'ttr-urn-stn-benzidine',
];

/** All 31 non-empty subsets of the five abnormal constituents, fixed canonical order. */
export const URINE_SUBSETS: readonly (readonly UrineConstituentId[])[] = (() => {
  const subsets: UrineConstituentId[][] = [];
  const total = 1 << URINE_CONSTITUENT_IDS.length;
  for (let mask = 1; mask < total; mask += 1) {
    const subset: UrineConstituentId[] = [];
    URINE_CONSTITUENT_IDS.forEach((id, index) => {
      if ((mask & (1 << index)) !== 0) subset.push(id);
    });
    subsets.push(subset);
  }
  return subsets;
})();

export interface UrineSpec {
  constituents: readonly UrineConstituentId[];
}

/** Guided Practice / Watch How benchmark: the classic heat-coagulation albumin story. */
export const LEARN_URINE: UrineSpec = { constituents: ['albumin'] };

/** Deterministic seed roll: one of the 31 non-empty subsets (uniform pick). */
export function generateUrineSpec(seed: number, mode: ExamMode): UrineSpec {
  if (mode !== 'exam') return LEARN_URINE;
  const rng = mulberry32(((seed >>> 0) ^ URN_SPEC_XOR) >>> 0);
  return { constituents: pickOne(rng, URINE_SUBSETS) };
}

/** The four distinct composed physical-examination strings (turbidity + fruity smell). */
export const URINE_PHYSICAL_OBSERVATIONS = {
  none: 'Pale yellow; clear; no abnormal smell; pH slightly acidic',
  albumin: 'Pale yellow; slightly turbid; no abnormal smell; pH slightly acidic',
  ketone: 'Pale yellow; clear; fruity smell noted; pH slightly acidic',
  both: 'Pale yellow; slightly turbid; fruity smell noted; pH slightly acidic',
} as const;

/** The four physical-examination inference strings. */
export const URINE_PHYSICAL_INFERENCES = {
  none: 'No clue from the physical examination — proceed to the chemical tests',
  albumin: 'Turbidity suggests protein (albumin) may be present',
  ketone: 'Fruity smell suggests ketone bodies may be present',
  both: 'Turbidity and fruity smell — protein and ketone bodies may be present',
} as const;

function urineHas(spec: UrineSpec, id: UrineConstituentId): boolean {
  return spec.constituents.includes(id);
}

/** Observation truth for one urine station under a seeded subset. */
export function urineStationObservationFor(spec: UrineSpec, stationId: string): string {
  switch (stationId) {
    case 'ttr-urn-stn-physical': {
      const albumin = urineHas(spec, 'albumin');
      const ketone = urineHas(spec, 'ketone-bodies');
      if (albumin && ketone) return URINE_PHYSICAL_OBSERVATIONS.both;
      if (albumin) return URINE_PHYSICAL_OBSERVATIONS.albumin;
      if (ketone) return URINE_PHYSICAL_OBSERVATIONS.ketone;
      return URINE_PHYSICAL_OBSERVATIONS.none;
    }
    case 'ttr-urn-stn-heat-coagulation':
      return urineHas(spec, 'albumin')
        ? 'White coagulum / turbidity in the heated upper part'
        : 'No turbidity — heated part stays clear';
    case 'ttr-urn-stn-benedict':
      return urineHas(spec, 'glucose')
        ? 'Brick-red precipitate on boiling'
        : 'Stays clear blue on boiling';
    case 'ttr-urn-stn-rothera':
      return urineHas(spec, 'ketone-bodies')
        ? 'Purple ring at the junction'
        : 'No purple ring — stays unchanged';
    case 'ttr-urn-stn-hay':
      return urineHas(spec, 'bile-salts')
        ? 'Sulphur powder particles sink'
        : 'Sulphur powder floats on the surface';
    case 'ttr-urn-stn-benzidine':
      return urineHas(spec, 'blood') ? 'Blue / blue-green colour develops' : 'No blue colour';
    default:
      return '';
  }
}

/** Inference truth for one urine station under a seeded subset. */
export function urineStationInferenceFor(spec: UrineSpec, stationId: string): string {
  switch (stationId) {
    case 'ttr-urn-stn-physical': {
      const albumin = urineHas(spec, 'albumin');
      const ketone = urineHas(spec, 'ketone-bodies');
      if (albumin && ketone) return URINE_PHYSICAL_INFERENCES.both;
      if (albumin) return URINE_PHYSICAL_INFERENCES.albumin;
      if (ketone) return URINE_PHYSICAL_INFERENCES.ketone;
      return URINE_PHYSICAL_INFERENCES.none;
    }
    case 'ttr-urn-stn-heat-coagulation':
      return urineHas(spec, 'albumin') ? 'Albumin present' : 'No albumin indicated';
    case 'ttr-urn-stn-benedict':
      return urineHas(spec, 'glucose')
        ? 'Reducing sugar present'
        : 'No reducing sugar indicated';
    case 'ttr-urn-stn-rothera':
      return urineHas(spec, 'ketone-bodies')
        ? 'Ketone bodies present'
        : 'No ketone bodies indicated';
    case 'ttr-urn-stn-hay':
      return urineHas(spec, 'bile-salts') ? 'Bile salts present' : 'No bile salts indicated';
    case 'ttr-urn-stn-benzidine':
      return urineHas(spec, 'blood') ? 'Blood present' : 'No blood indicated';
    default:
      return '';
  }
}

export const ZOO_02_PRACTICE_RUBRIC: readonly RubricItemSpec[] = [
  {
    id: 'practice-urn-walk',
    label: 'Practice: physical exam and all five constituent tests recorded',
    maxMarks: 1,
    hint: 'Record the physical examination and all five constituent tests.',
  },
  {
    id: 'practice-urn-observations',
    label: 'Practice: observations match the bench',
    maxMarks: 1,
    hint: 'Every logged observation must match the bench output.',
  },
  {
    id: 'practice-urn-identify',
    label: 'Practice: all five Present/Absent verdicts match',
    maxMarks: 1,
    hint: 'Mark every constituent Present or Absent correctly.',
  },
  {
    id: 'practice-urn-viva',
    label: 'Practice: quick viva answered correctly',
    maxMarks: 1,
    hint: 'Answer the quick viva self-check.',
  },
];

export const ZOO_02_RUBRIC_NOTE =
  'Practice readiness (4 checkpoints, 1 pt each). Not DHSE marks: Zoology biochemistry sub-marks remain pending official circular verification.';

export interface UrineGradeInput {
  vivaCorrect: boolean;
  vivaAnswered?: boolean;
  /** Physical examination plus all five constituent tests recorded (6 stations). */
  allStationsRecorded: boolean;
  /** Every logged observation matches the bench truth (and at least one row exists). */
  observationsMatch: boolean;
  /** All five Present/Absent verdicts match the seeded subset. */
  verdictsCorrect: boolean;
}

/** Grades one zoo-02 attempt against the 4-checkpoint practice rubric (never NaN). */
export function gradeZoo02Attempt(input: UrineGradeInput): ZooPracticeGradeResult {
  const walkDone = input.allStationsRecorded === true;
  const observationsDone = input.observationsMatch === true;
  const identifyDone = input.verdictsCorrect === true;
  const vivaDone = input.vivaCorrect === true && input.vivaAnswered !== false;

  const earned: Record<string, number> = {
    'practice-urn-walk': walkDone ? 1 : 0,
    'practice-urn-observations': observationsDone ? 1 : 0,
    'practice-urn-identify': identifyDone ? 1 : 0,
    'practice-urn-viva': vivaDone ? 1 : 0,
  };
  const feedback: Record<string, string> = {
    'practice-urn-walk': walkDone
      ? 'Physical examination and all five tests are recorded.'
      : 'Record the physical examination and all five constituent tests.',
    'practice-urn-observations': observationsDone
      ? 'Every logged observation matches the bench.'
      : 'Store an observation for each row that matches the bench output.',
    'practice-urn-identify': identifyDone
      ? 'All five Present/Absent verdicts match.'
      : 'Mark every constituent Present or Absent correctly.',
    'practice-urn-viva': vivaDone
      ? 'Quick viva answered correctly.'
      : 'Answer the quick viva self-check correctly.',
  };

  const breakdown = gradeAttempt({ rubric: ZOO_02_PRACTICE_RUBRIC, earned, feedback });
  const notes: string[] = [];
  if (!walkDone) notes.push('urine_walk_incomplete');
  if (!observationsDone) notes.push('observations_mismatch');
  if (!identifyDone) notes.push('verdicts_missing');
  if (!vivaDone) notes.push('viva_missing');
  notes.push('practice_readiness_only');
  notes.push(ZOO_02_RUBRIC_NOTE);

  const doneCount = breakdown.earnedTotal;
  return {
    breakdown,
    notes,
    readinessLabel:
      doneCount >= 4
        ? 'Practice ready: all 4 checkpoints complete.'
        : 'Practice readiness: ' + doneCount + ' of 4 checkpoints complete.',
  };
}

/** Data-only conclusion tag for the urine pool. */
export type UrineVivaConclusion = { kind: 'constituent'; value: UrineConstituentId };

export interface UrineVivaPoolPrompt extends SaltVivaPrompt {
  conclusion: UrineVivaConclusion | null;
}

/** True when a prompt's worked conclusion names a constituent that is in the seeded subset. */
export function vivaConclusionLeaksUrine(
  prompt: Pick<UrineVivaPoolPrompt, 'conclusion'>,
  spec: UrineSpec,
): boolean {
  const conclusion = prompt.conclusion;
  if (!conclusion) return false;
  return spec.constituents.includes(conclusion.value);
}

export const URN_VIVA_POOL: readonly UrineVivaPoolPrompt[] = [
  {
    id: 'ttr-uv1',
    conclusion: null,
    question: 'In the heat coagulation test, only the upper part of the tube is heated after acidifying because',
    options: [
      'the clear unheated lower part is the built-in control — turbidity only in the heated zone means coagulated albumin',
      'the bottom holds the reagent and must stay cool',
      'albumin floats so only the top reacts',
      'heating the whole tube would boil off the acid',
    ],
    correctIndex: 0,
    explanation:
      'Acidifying keeps phosphates and carbonates dissolved, and heating only the upper part leaves the clear lower part as a built-in control — turbidity confined to the heated zone means coagulated albumin.',
  },
  {
    id: 'ttr-uv2',
    conclusion: null,
    question: "Hay's test is positive when the sulphur powder",
    options: [
      'sinks — bile salts have lowered the surface tension of the urine',
      'floats on the surface as always',
      'dissolves completely',
      'turns the urine yellow',
    ],
    correctIndex: 0,
    explanation:
      'Bile salts lower the surface tension of urine, so a pinch of sulphur powder sprinkled on the surface sinks when bile salts are present and floats when they are absent.',
  },
  {
    id: 'ttr-uv3',
    conclusion: { kind: 'constituent', value: 'albumin' },
    question:
      'A white coagulum forms in the heated upper part after acidifying with acetic acid. The abnormal constituent is',
    options: ['albumin', 'reducing sugar', 'ketone bodies', 'bile salts'],
    correctIndex: 0,
    explanation:
      'A white coagulum in the heated upper part after acidification is coagulated albumin (protein).',
  },
  {
    id: 'ttr-uv4',
    conclusion: { kind: 'constituent', value: 'ketone-bodies' },
    question:
      "A purple ring forms at the junction of urine and liquor ammonia in Rothera's test. The abnormal constituent is",
    options: ['ketone bodies', 'albumin', 'blood', 'bile salts'],
    correctIndex: 0,
    explanation:
      "The purple permanganate-like ring at the junction in Rothera's test indicates ketone bodies (acetoacetic acid / acetone).",
  },
];

/** Urine viva pick: Guided Practice / Watch How show uv4; Exam Test seeds from the eligible pool. */
export function pickUrineViva(seed: number, mode: ExamMode): SaltVivaPrompt {
  let base: UrineVivaPoolPrompt = URN_VIVA_POOL[3];
  if (mode === 'exam') {
    const rng = mulberry32(((seed >>> 0) ^ URN_VIVA_XOR) >>> 0);
    const spec = generateUrineSpec(seed, 'exam');
    const eligible = URN_VIVA_POOL.filter((prompt) => !vivaConclusionLeaksUrine(prompt, spec));
    base = pickOne(rng, eligible);
  }
  return shuffledVivaPrompt(seed, URN_VIVA_ORDER_XOR, base);
}
