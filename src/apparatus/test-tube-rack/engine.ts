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

/** Every hex literal owned by the engine, for the zero-blue audit test. */
export function listTestTubeRackHexes(): string[] {
  return [...Object.values(SALT_PALETTE)];
}
