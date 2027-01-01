/**
 * Pure Common Balance physics + 18-mark DHSE grading engine (MIT License).
 *
 * Zero React imports, zero unseeded randomness, NaN-safe, degenerate inputs -> 0.
 *
 * Bench model (phy-a-02-common-balance — mass of a given solid by the oscillation method):
 *   - The given solid (true mass M) sits in the LEFT pan; standard weights (total W) in the
 *     RIGHT pan. The heavier end dips, so the rigid pointer tip swings AWAY from the heavy side.
 *     Divisions are signed, positive to the right of zero.
 *   - Near balance the rest position is linear in the mass difference:
 *         R(W) = R0 + K (M - W),   K = BS_SENSITIVITY_DIV_PER_G = 100 div/g (1 div per 10 mg).
 *     W < M  =>  R > 0 (pointer right, body side heavier);
 *     W > M  =>  R < 0 (pointer left, pan side heavier);
 *     W = M  =>  R = 0  ("the beam is balanced when it comes to rest at the zero mark").
 *   - The beam is lightly damped, so it is released and the rest position is read from the
 *     swing: the pointer turns at R - A (left) and R + A (right), A = BS_SWING_AMPLITUDE_DIV,
 *     and the mean of the extremes recovers R exactly:
 *         Rest position = (left extreme + right extreme) / 2 = ((R - A) + (R + A)) / 2 = R.
 *   - No weight box composes every mass (the smallest chip is 10 mg), so the student records a
 *     bracketing pair: smaller pan mass W1 with rest R1 = K (M - W1) > 0 and larger pan mass
 *     W2 = W1 + delta with rest R2 = K (M - W2) < 0. R is linear in W, so
 *         R1 - R2 = K (W2 - W1)  =>  M - W1 = R1 / K = (W2 - W1) R1 / (R1 - R2)
 *         M = W1 + (W2 - W1) R1 / (R1 - R2)
 *     — the pan mass at balance (R = 0), i.e. the catalogue formula "Mass of body = total mass
 *     in the pan at balance" realised at the oscillation bench.
 *   - Far from balance K (M - W) runs past the +/-10 div scale and the rendered rest clamps to
 *     the end tick (coarse homing). A logged row only counts when the captured pair strictly
 *     brackets the mass (R1 > 0 > R2) with both rests unpegged (|R| <= 9.9 div).
 */
import type { ExamMode } from '@/types';
import type { RubricBreakdown } from '@/types/rubric';
import { gradePhysicsAttempt } from '@/utils/rubricGrader';
import { mulberry32, pickOne, randomInt } from '@/utils/seededRandom';

/* -------------------------------- Constants ------------------------------- */

export const BS_SCALE_MIN_DIV = -10;
export const BS_SCALE_MAX_DIV = 10;
export const BS_LC_DIV = 0.1;
/** Pointer sensitivity: 1 division per 10 mg on a properly sensitive school balance. */
export const BS_SENSITIVITY_DIV_PER_G = 100;
/** First-swing turning points sit at rest -/+ A on the clean bench. */
export const BS_SWING_AMPLITUDE_DIV = 2.0;
/** Composable floor G in centigrams: 20.00 g .. 59.99 g. */
export const BS_MASS_MIN_CENTI = 2000;
export const BS_MASS_MAX_CENTI = 5999;
export const BS_MILLI_MIN = 1;
export const BS_MILLI_MAX = 9;
/** Step between the two bracketing weighings (composed from the box). */
export const BS_DELTA_SMALL_G = 0.05;
export const BS_DELTA_LARGE_G = 0.1;
export const BS_DELTA_MAX_G = 0.1;
/** One box least count (smallest weight chip, 10 mg). */
export const BS_MASS_LC_G = 0.01;
/** Mass result tolerance: one box least count. */
export const BS_MASS_TOL_G = 0.01;
/** Rest-position tolerance: one pointer-scale least count. */
export const BS_REST_TOL_DIV = 0.1;
export const BS_TRIAL_COUNT = 6;

/** A rest outside this window pegs the pointer and can never bracket. */
const BS_PEG_LIMIT_DIV = BS_SCALE_MAX_DIV - BS_LC_DIV;

/** Independent PRNG streams (XOR salts) for zero, viva and option order. */
export const BS_ZERO_XOR = 0x62736101;
export const BS_VIVA_XOR = 0x62736102;
export const BS_ORDER_XOR = 0x62736103;

/* ------------------------------- Weight box ------------------------------- */

export interface BalanceWeightChip {
  id: string;
  label: string;
  /** Mass of the chip in grams (0.01 g grid). */
  grams: number;
}

/**
 * The 16-chip standard weight box: g-side 50, 20, 20, 10, 5, 2, 2, 1 (sum 110 g) and
 * mg-side 500, 200, 200, 100, 50, 20, 20, 10 (sum 1.10 g); total 111.10 g.
 * Every 0.01 g value in [0, 111.10] g is composable (each chip <= reachable + 0.01 g).
 */
export const BS_WEIGHT_BOX: readonly BalanceWeightChip[] = [
  { id: 'bs-w-50g', label: '50 g', grams: 50 },
  { id: 'bs-w-20g-1', label: '20 g', grams: 20 },
  { id: 'bs-w-20g-2', label: '20 g', grams: 20 },
  { id: 'bs-w-10g', label: '10 g', grams: 10 },
  { id: 'bs-w-5g', label: '5 g', grams: 5 },
  { id: 'bs-w-2g-1', label: '2 g', grams: 2 },
  { id: 'bs-w-2g-2', label: '2 g', grams: 2 },
  { id: 'bs-w-1g', label: '1 g', grams: 1 },
  { id: 'bs-w-500mg', label: '500 mg', grams: 0.5 },
  { id: 'bs-w-200mg-1', label: '200 mg', grams: 0.2 },
  { id: 'bs-w-200mg-2', label: '200 mg', grams: 0.2 },
  { id: 'bs-w-100mg', label: '100 mg', grams: 0.1 },
  { id: 'bs-w-50mg', label: '50 mg', grams: 0.05 },
  { id: 'bs-w-20mg-1', label: '20 mg', grams: 0.02 },
  { id: 'bs-w-20mg-2', label: '20 mg', grams: 0.02 },
  { id: 'bs-w-10mg', label: '10 mg', grams: 0.01 },
];

/** Totals for the box in centigrams (exact integer sums, never float noise). */
const BOX_CENTIS: readonly number[] = BS_WEIGHT_BOX.map((chip) => Math.round(chip.grams * 100));
const BOX_MAX_CENTI = BOX_CENTIS.reduce((sum, centi) => sum + centi, 0);

function tidy(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value === 0) return 0;
  return Number(value.toPrecision(12));
}

function round1(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 10) / 10;
  return rounded === 0 ? 0 : tidy(rounded);
}

/* ========================================================================== */
/* Pointer math                                                                */
/* ========================================================================== */

/**
 * Unclamped rest position in divisions: round1(K (M - W) + zero).
 * Positive = pointer right of zero (body side heavier). Degenerate -> 0.
 */
export function balanceTrueRestDiv(
  panMassG: number,
  trueMassG: number,
  zeroDiv = 0,
): number {
  if (!Number.isFinite(panMassG) || !Number.isFinite(trueMassG) || !Number.isFinite(zeroDiv)) {
    return 0;
  }
  if (panMassG < 0 || trueMassG <= 0) return 0;
  const raw = BS_SENSITIVITY_DIV_PER_G * (trueMassG - panMassG) + zeroDiv;
  return round1(raw);
}

/** Rest position clamped into the printed +/-10 div scale (pegging at the end ticks). */
export function balanceRestDiv(panMassG: number, trueMassG: number, zeroDiv = 0): number {
  const trueRest = balanceTrueRestDiv(panMassG, trueMassG, zeroDiv);
  const clamped = Math.min(BS_SCALE_MAX_DIV, Math.max(BS_SCALE_MIN_DIV, trueRest));
  return round1(clamped);
}

/**
 * The two first-swing turning points for a rest position: left = R - A, right = R + A,
 * clamped into the printed scale. Their mean is R (catalogue formula 2).
 */
export function balanceExtremesDiv(
  restDiv: number,
  amplitude: number = BS_SWING_AMPLITUDE_DIV,
): { leftDiv: number; rightDiv: number } {
  if (!Number.isFinite(restDiv) || !Number.isFinite(amplitude)) {
    return { leftDiv: 0, rightDiv: 0 };
  }
  const left = Math.min(BS_SCALE_MAX_DIV, Math.max(BS_SCALE_MIN_DIV, round1(restDiv - amplitude)));
  const right = Math.min(BS_SCALE_MAX_DIV, Math.max(BS_SCALE_MIN_DIV, round1(restDiv + amplitude)));
  return { leftDiv: round1(left), rightDiv: round1(right) };
}

/**
 * Interpolated mass from a bracketing pair: M = W1 + (W2 - W1) R1 / (R1 - R2).
 * The pan mass at balance (R = 0). Degenerate (R1 = R2, W2 <= W1, non-finite) -> 0.
 */
export function balanceInterpolatedMassG(
  smallerMassG: number,
  largerMassG: number,
  restSmallerDiv: number,
  restLargerDiv: number,
): number {
  if (
    !Number.isFinite(smallerMassG) ||
    !Number.isFinite(largerMassG) ||
    !Number.isFinite(restSmallerDiv) ||
    !Number.isFinite(restLargerDiv)
  ) {
    return 0;
  }
  if (smallerMassG < 0 || largerMassG <= smallerMassG) return 0;
  const denominator = restSmallerDiv - restLargerDiv;
  if (!Number.isFinite(denominator) || Math.abs(denominator) <= 1e-12) return 0;
  const value =
    smallerMassG + ((largerMassG - smallerMassG) * restSmallerDiv) / denominator;
  return Number.isFinite(value) ? tidy(value) : 0;
}

/** True when the smaller-mass rest sits right of zero and the larger-mass rest left of it, both unpegged. */
export function isBracketingPair(smallerRestDiv: number, largerRestDiv: number): boolean {
  if (!Number.isFinite(smallerRestDiv) || !Number.isFinite(largerRestDiv)) return false;
  if (smallerRestDiv <= 0 || largerRestDiv >= 0) return false;
  if (Math.abs(smallerRestDiv) > BS_PEG_LIMIT_DIV) return false;
  if (Math.abs(largerRestDiv) > BS_PEG_LIMIT_DIV) return false;
  return true;
}

/* ========================================================================== */
/* Weight box                                                                  */
/* ========================================================================== */

/**
 * Greedy chip subset for a 0.01 g-grid target. Every value in [0, 111.10] g composes
 * exactly; anything off-grid or outside the box returns null.
 */
export function composeBoxMass(targetG: number): BalanceWeightChip[] | null {
  if (!Number.isFinite(targetG) || targetG < 0) return null;
  const targetCenti = Math.round(targetG * 100);
  if (targetCenti > BOX_MAX_CENTI) return null;
  if (Math.abs(targetG * 100 - targetCenti) > 1e-6) return null;
  let remaining = targetCenti;
  const picked: BalanceWeightChip[] = [];
  for (let index = 0; index < BS_WEIGHT_BOX.length && remaining > 0; index += 1) {
    const centi = BOX_CENTIS[index];
    if (centi <= remaining) {
      picked.push(BS_WEIGHT_BOX[index] as BalanceWeightChip);
      remaining -= centi;
    }
  }
  return remaining === 0 ? picked : null;
}

/** Composable mass range of the standard box in grams. */
export function boxMassRangeG(): { min: number; max: number } {
  return { min: 0, max: BOX_MAX_CENTI / 100 };
}

/* ========================================================================== */
/* Spec tables & seeded generation                                             */
/* ========================================================================== */

export interface BalanceChip {
  /** 1-based trial number (matches the Trial 1..6 chip). */
  chip: number;
  /** Examiner-given base (smaller) pan mass in grams, on the 0.01 g grid. */
  baseMassG: number;
  /** Larger pan mass = base + the recommended step. */
  largerMassG: number;
  /** Recommended step between the two bracketing weighings (0.05 or 0.10 g). */
  recommendedDeltaG: number;
  /** True rest position at the base mass (positive: pointer right, body heavier). */
  restSmallerDiv: number;
  /** True rest position at the larger mass (negative: pointer left, pan heavier). */
  restLargerDiv: number;
}

export interface BalanceSpec {
  /** True mass M of the given solid, on the 0.001 g grid and never exactly composable. */
  trueMassG: number;
  /** Composable floor G (the 0.01 g grid mass below M). */
  floorMassG: number;
  chips: readonly BalanceChip[];
}

/**
 * Guided benchmark: M = 25.345 g, composable floor G = 25.34 g (milligram offset 5).
 * Base masses step down 10 mg per chip; the gap M - W1 < 0.05 g takes the 50 mg step
 * (chips 1-5) and chip 6 takes the 100 mg step. Every chip interpolates to 25.345 g.
 */
export const LEARN_BALANCE: BalanceSpec = {
  trueMassG: 25.345,
  floorMassG: 25.34,
  chips: [
    {
      chip: 1,
      baseMassG: 25.34,
      largerMassG: 25.39,
      recommendedDeltaG: BS_DELTA_SMALL_G,
      restSmallerDiv: 0.5,
      restLargerDiv: -4.5,
    },
    {
      chip: 2,
      baseMassG: 25.33,
      largerMassG: 25.38,
      recommendedDeltaG: BS_DELTA_SMALL_G,
      restSmallerDiv: 1.5,
      restLargerDiv: -3.5,
    },
    {
      chip: 3,
      baseMassG: 25.32,
      largerMassG: 25.37,
      recommendedDeltaG: BS_DELTA_SMALL_G,
      restSmallerDiv: 2.5,
      restLargerDiv: -2.5,
    },
    {
      chip: 4,
      baseMassG: 25.31,
      largerMassG: 25.36,
      recommendedDeltaG: BS_DELTA_SMALL_G,
      restSmallerDiv: 3.5,
      restLargerDiv: -1.5,
    },
    {
      chip: 5,
      baseMassG: 25.3,
      largerMassG: 25.35,
      recommendedDeltaG: BS_DELTA_SMALL_G,
      restSmallerDiv: 4.5,
      restLargerDiv: -0.5,
    },
    {
      chip: 6,
      baseMassG: 25.29,
      largerMassG: 25.39,
      recommendedDeltaG: BS_DELTA_LARGE_G,
      restSmallerDiv: 5.5,
      restLargerDiv: -4.5,
    },
  ],
};

function buildBalanceSpec(gCenti: number, mMilli: number, jStart: number): BalanceSpec {
  const floorMassG = gCenti / 100;
  const trueMassG = (gCenti * 10 + mMilli) / 1000;
  const chips: BalanceChip[] = [];
  for (let index = 0; index < BS_TRIAL_COUNT; index += 1) {
    const j = jStart + index;
    const baseCenti = gCenti - j;
    const gapMilli = mMilli + 10 * j;
    const deltaG = gapMilli < 50 ? BS_DELTA_SMALL_G : BS_DELTA_LARGE_G;
    const deltaCenti = deltaG === BS_DELTA_SMALL_G ? 5 : 10;
    const restSmallerDeci = mMilli + 10 * j;
    const restLargerDeci = restSmallerDeci - (deltaG === BS_DELTA_SMALL_G ? 50 : 100);
    chips.push({
      chip: index + 1,
      baseMassG: baseCenti / 100,
      largerMassG: (baseCenti + deltaCenti) / 100,
      recommendedDeltaG: deltaG,
      restSmallerDiv: restSmallerDeci / 10,
      restLargerDiv: restLargerDeci / 10,
    });
  }
  return { trueMassG, floorMassG, chips };
}

/**
 * Deterministic seeded exam balance. Fixed RNG call order: gCenti -> mMilli -> jStart.
 *   G in [20.00, 59.99] g on the 0.01 g grid; M = G + 0.001 m with m in [1, 9]
 *   (never exactly composable); jMax = floor(7.5 - 0.1 m); jStart in [0, jMax - 5];
 *   chip k base = G - 0.01 (jStart + k - 1), gap = 0.001 m + 0.01 j,
 *   R1 = 0.1 m + j, delta = 0.05 when gap < 0.05 else 0.10, R2 = R1 - 100 delta.
 */
export function generateBalanceSpec(seed: number, mode: ExamMode): BalanceSpec {
  if (mode !== 'exam') return LEARN_BALANCE;
  const rng = mulberry32(seed || 1);
  const gCenti = randomInt(rng, BS_MASS_MIN_CENTI, BS_MASS_MAX_CENTI);
  const mMilli = randomInt(rng, BS_MILLI_MIN, BS_MILLI_MAX);
  const jMax = Math.floor(7.5 - 0.1 * mMilli);
  const jStart = randomInt(rng, 0, jMax - 5);
  return buildBalanceSpec(gCenti, mMilli, jStart);
}

/* ========================================================================== */
/* Seeded mess-up stream (dormant — clean bench locked permanently)            */
/* ========================================================================== */

/** Deterministic signed unloaded rest offset in +/-[0.1, 0.2] div when enabled, 0 when OFF. */
export function computeBalanceZeroDiv(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ BS_ZERO_XOR) >>> 0);
  const magnitude = randomInt(rng, 1, 2);
  const sign = rng() < 0.5 ? -1 : 1;
  return tidy((sign * magnitude) / 10);
}

/* ========================================================================== */
/* Parsing (self-contained — 'g' and 'div' are not shared UnitIds)             */
/* ========================================================================== */

const MASS_INPUT_PATTERN = /^([+-]?(?:\d+\.?\d*|\.\d+))\s*([a-zA-Z]*)$/;

/**
 * Parses a typed mass cell into grams. Accepts a bare number or a trailing
 * g / gram / grams (case-insensitive, U+2212 normalised). Any other unit tail
 * (kg, mg, ...) or garbage returns null.
 */
export function parseMassInput(raw: string): number | null {
  if (typeof raw !== 'string') return null;
  const text = raw.trim().replace(/\u2212/g, '-');
  if (!text) return null;
  const match = MASS_INPUT_PATTERN.exec(text);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return null;
  const tail = (match[2] ?? '').toLowerCase();
  if (tail === '' || tail === 'g' || tail === 'gram' || tail === 'grams') {
    return numeric;
  }
  return null;
}

/** Parses a rest-position / resting-zero entry in divisions ("0", "+0.5 div", "−4.5 divisions"). */
export function parseDivInput(raw: string): number | null {
  if (typeof raw !== 'string') return null;
  const text = raw
    .trim()
    .replace(/\u2212/g, '-')
    .replace(/\s*div(?:isions?)?$/i, '')
    .trim();
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/* ========================================================================== */
/* Verify-option shuffle                                                       */
/* ========================================================================== */

function shuffledWithRng<T>(rng: () => number, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export const BS_ARRANGEMENT_IDS = [
  'bs-arr-correct',
  'bs-arr-body-right',
  'bs-arr-weights-split',
] as const;
export type BalanceArrangementId = (typeof BS_ARRANGEMENT_IDS)[number];

/** Seeded display order of the 3 bench-arrangement mini diagrams. */
export function balanceArrangementOrder(seed: number): BalanceArrangementId[] {
  const rng = mulberry32((seed ^ BS_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, BS_ARRANGEMENT_IDS);
}

/* ========================================================================== */
/* Viva pool                                                                   */
/* ========================================================================== */

export interface BalanceVivaPrompt {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

export const BS_VIVA_POOL: readonly BalanceVivaPrompt[] = [
  {
    id: 'bs-v1',
    question:
      'Why is the rest position computed from the swing extremes instead of waiting for the pointer to stop?',
    options: [
      'a sensitive balance is very lightly damped and takes ages to settle; the mean of the first left and right extremes gives the same rest position in seconds',
      'the pointer eventually stops exactly where the extremes meet anyway',
      'the extremes are more accurate than any rest position',
      'the scale cannot be read while the beam moves',
    ],
    correctIndex: 0,
    explanation:
      'A sensitive balance is very lightly damped, so the pointer takes ages to settle. The swing is symmetric about the rest position, so the mean of the first left and right turning points gives that rest position straight away.',
  },
  {
    id: 'bs-v2',
    question:
      'With the given solid in the left pan the pointer rests to the RIGHT of the zero mark. This means',
    options: [
      'the body side is heavier — add standard weights to the right pan',
      'the pan side is heavier — remove weights',
      'the two sides are already equal',
      'the balance must be re-levelled before anything else',
    ],
    correctIndex: 0,
    explanation:
      'A positive rest (pointer right of zero) means the left side — the body side — is heavier, so more standard weights go into the right pan until the rest position returns to zero.',
  },
  {
    id: 'bs-v3',
    question:
      'With 25.34 g in the pan the rest position is +0.5 div, and with 25.39 g it is −4.5 div. The mass of the body is',
    options: ['25.345 g', '25.350 g', '25.365 g', '25.390 g'],
    correctIndex: 0,
    explanation:
      'M = W₁ + (W₂ − W₁) × R₁ / (R₁ − R₂) = 25.34 + 0.05 × 0.5 / (0.5 + 4.5) = 25.34 + 0.005 = 25.345 g.',
  },
  {
    id: 'bs-v4',
    question: 'The unloaded pointer is adjusted to rest exactly at zero BEFORE weighing because',
    options: [
      'the zero rest position is the reference for every reading — an off-zero balance biases every rest position and so the interpolated mass',
      'it protects the knife edges from wear',
      'it makes the beam swing faster',
      'the standard weights are calibrated to that position only',
    ],
    correctIndex: 0,
    explanation:
      'Every rest position is measured against the unloaded rest position, so an off-zero balance shifts the whole scale. Adjusting the beam to rest at zero keeps R₁ and R₂ — and hence the interpolated mass — unbiased.',
  },
];

/**
 * Deterministic seeded viva pick + option shuffle (correctIndex follows the shuffle).
 * Eligibility guard folded by construction: in Exam Test the worked-number prompt bs-v3
 * (25.34 g / 25.39 g -> 25.345 g) is skipped whenever the seeded mass sits within
 * +/-0.25 g of the guided benchmark, so its conclusion can never coincide with the
 * student's unknown. Guided Practice / Watch How keep the full pool (their bench IS 25.345 g).
 */
export function pickBalanceViva(
  seed: number,
  mode: ExamMode,
  trueMassG?: number,
): BalanceVivaPrompt {
  const rng = mulberry32((seed ^ BS_VIVA_XOR) >>> 0);
  const withinGuardedBand =
    mode === 'exam' &&
    typeof trueMassG === 'number' &&
    Number.isFinite(trueMassG) &&
    Math.abs(trueMassG - LEARN_BALANCE.trueMassG) <= 0.25;
  const pool = withinGuardedBand
    ? BS_VIVA_POOL.filter((prompt) => prompt.id !== 'bs-v3')
    : BS_VIVA_POOL;
  const base = pickOne(rng, pool);
  const correctOption = base.options[base.correctIndex];
  const shuffled = shuffledWithRng(rng, base.options);
  const correctIndex = shuffled.indexOf(correctOption);
  return {
    id: base.id,
    question: base.question,
    options: shuffled,
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
    explanation: base.explanation,
  };
}

/* ========================================================================== */
/* 18-mark DHSE grading                                                        */
/* ========================================================================== */

export interface BalanceFormulaChecks {
  massAtBalance: boolean;
  restPositionMean: boolean;
  zeroRestPrinciple: boolean;
  comparatorPrinciple: boolean;
}

export interface BalanceAttemptRow {
  /** Trial chip (1..6) active when the row was logged. */
  trialSlot: number;
  /** Mass in the pan for the smaller weighing, catalogue key `pan_mass`. */
  panMassRaw: string;
  /** Rest position with the smaller mass, key `rest_left`. */
  restLeftRaw: string;
  /** Rest position with the larger mass, key `rest_right`. */
  restRightRaw: string;
}

/** Captured at logging: the two most recent distinct-mass releases of the trial, sorted by mass. */
export interface BalanceRowTruth {
  smallerMassG: number;
  largerMassG: number;
  restSmallerDiv: number;
  restLargerDiv: number;
  pegged: boolean;
}

export interface BalanceRowVerdict {
  trialSlot: number;
  reused: boolean;
  massOk: boolean;
  restSmallerOk: boolean;
  restLargerOk: boolean;
  bracketingOk: boolean;
  ok: boolean;
}

export interface BalanceAttemptInput {
  spec: BalanceSpec;
  /** True unloaded rest position of the clean bench (0; dormant stream). */
  trueZeroDiv: number;
  formulaFlags: BalanceFormulaChecks;
  arrangementVerified: boolean;
  /** Signed resting zero of the unloaded beam typed by the student, in divisions (null when blank). */
  enteredZeroDiv: number | null;
  rows: readonly BalanceAttemptRow[];
  /** Per-row live truth captured at the instant of logging (same order as rows). */
  truths: readonly BalanceRowTruth[];
  /** Mass of the given solid against the fixed g label, e.g. "25.345 g". */
  massResult: string;
  vivaCorrect: boolean;
}

export interface BalanceGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: BalanceRowVerdict[];
  trueValues: {
    trueMassG: number;
  };
}

const WRONG_UNIT_TAIL_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)\s*[a-zA-Z]+$/;

/**
 * Grades a full common-balance attempt against the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (mass-at-balance 2 + rest-position mean 1 + zero-rest 1 + comparator 1)
 *   - Apparatus Setup: 2 (correct arrangement 1 + typed unloaded rest within ±0.1 div 1)
 *   - Performance & Observations: 6 (1 per trial chip: typed pan_mass ±0.01 g of the captured
 *     smaller release, typed rests ±0.1 div, captured pair strictly brackets and unpegged)
 *   - Calculation & Result with SI Unit: 4 (mass within ±0.01 g of M = 3 + valid unit 1)
 *   - Viva: 1
 */
export function gradeBalanceAttempt(input: BalanceAttemptInput): BalanceGradeResult {
  const notes: string[] = [];
  const spec = input.spec;

  // 1. Formula & Principle (5 marks)
  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.massAtBalance === true ? 2 : 0) +
    (flags && flags.restPositionMean === true ? 1 : 0) +
    (flags && flags.zeroRestPrinciple === true ? 1 : 0) +
    (flags && flags.comparatorPrinciple === true ? 1 : 0);

  // 2. Apparatus Setup (2 marks)
  let setupMarks = input.arrangementVerified === true ? 1 : 0;
  const enteredZero =
    typeof input.enteredZeroDiv === 'number' && Number.isFinite(input.enteredZeroDiv)
      ? input.enteredZeroDiv
      : null;
  const trueZero = Number.isFinite(input.trueZeroDiv) ? input.trueZeroDiv : 0;
  const zeroOk =
    enteredZero !== null && Math.abs(enteredZero - trueZero) <= BS_REST_TOL_DIV + 1e-9;
  if (zeroOk) setupMarks += 1;

  // 3. Performance & Observations (6 marks — 1 per chip, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  let pairNotBracketing = false;
  const usedSlots = new Set<number>();
  const rowResults: BalanceRowVerdict[] = [];
  const rows = Array.isArray(input.rows) ? input.rows : [];
  const truths = Array.isArray(input.truths) ? input.truths : [];

  rows.forEach((row, index) => {
    const slot =
      row && typeof row.trialSlot === 'number' && Number.isFinite(row.trialSlot)
        ? Math.trunc(row.trialSlot)
        : NaN;
    const slotValid =
      Number.isFinite(slot) &&
      slot >= 1 &&
      slot <= BS_TRIAL_COUNT &&
      index < BS_TRIAL_COUNT &&
      !usedSlots.has(slot);
    if (!slotValid) {
      reusedSlot = true;
      rowResults.push({
        trialSlot: Number.isFinite(slot) ? slot : 0,
        reused: true,
        massOk: false,
        restSmallerOk: false,
        restLargerOk: false,
        bracketingOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);

    const truth = truths[index];
    const truthSmall =
      truth && Number.isFinite(truth.smallerMassG) ? truth.smallerMassG : null;
    const truthLarge =
      truth && Number.isFinite(truth.largerMassG) ? truth.largerMassG : null;
    const truthRestSmall =
      truth && Number.isFinite(truth.restSmallerDiv) ? truth.restSmallerDiv : null;
    const truthRestLarge =
      truth && Number.isFinite(truth.restLargerDiv) ? truth.restLargerDiv : null;

    const bracketingOk = Boolean(
      truth &&
        truth.pegged !== true &&
        truthSmall !== null &&
        truthLarge !== null &&
        truthRestSmall !== null &&
        truthRestLarge !== null &&
        truthLarge > truthSmall &&
        isBracketingPair(truthRestSmall, truthRestLarge),
    );

    const parsedMass = parseMassInput(row.panMassRaw);
    const parsedRestLeft = parseDivInput(row.restLeftRaw);
    const parsedRestRight = parseDivInput(row.restRightRaw);

    const massOk =
      parsedMass !== null &&
      truthSmall !== null &&
      Math.abs(parsedMass - truthSmall) <= BS_MASS_TOL_G + 1e-9;
    const restSmallerOk =
      parsedRestLeft !== null &&
      truthRestSmall !== null &&
      Math.abs(parsedRestLeft - truthRestSmall) <= BS_REST_TOL_DIV + 1e-9;
    const restLargerOk =
      parsedRestRight !== null &&
      truthRestLarge !== null &&
      Math.abs(parsedRestRight - truthRestLarge) <= BS_REST_TOL_DIV + 1e-9;

    const ok = massOk && restSmallerOk && restLargerOk && bracketingOk;
    if (ok) performanceMarks += 1;
    if (!bracketingOk) pairNotBracketing = true;
    rowResults.push({
      trialSlot: slot,
      reused: false,
      massOk,
      restSmallerOk,
      restLargerOk,
      bracketingOk,
      ok,
    });
  });
  if (reusedSlot) notes.push('trial_slot_reused');
  if (pairNotBracketing) notes.push('pair_not_bracketing');

  // 4. Calculation & Result with SI Unit (4 marks: mass 3 + unit 1)
  const trueMass = Number.isFinite(spec.trueMassG) ? spec.trueMassG : 0;
  let calcMarks = 0;
  let allUnitsValid = true;
  let missingOrWrongUnit = false;
  let anyResultEntered = false;

  {
    const trimmed = typeof input.massResult === 'string' ? input.massResult.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parseMassInput(trimmed);
      if (parsed === null) {
        allUnitsValid = false;
        if (WRONG_UNIT_TAIL_RE.test(trimmed.replace(/\u2212/g, '-'))) {
          missingOrWrongUnit = true;
        }
      } else if (Math.abs(parsed - trueMass) <= BS_MASS_TOL_G + 1e-9) {
        calcMarks += 3;
      }
      // The fixed 'g' label beside the cell counts as the valid unit by construction.
    }
  }

  if (missingOrWrongUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) {
    calcMarks += 1;
  }

  // 5. Viva (1 mark)
  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Arrangement verified and the unloaded rest position is within ±0.1 div of zero.'
      : !input.arrangementVerified && !zeroOk
        ? 'Tap the correct bench arrangement and record the resting position of the unloaded beam.'
        : !input.arrangementVerified
          ? 'Resting zero matches; tap the bench with the given solid in the LEFT pan and the standard weights in the RIGHT pan.'
          : 'Arrangement verified; release the unloaded beam and enter its rest position in divisions.';

  const breakdown = gradePhysicsAttempt(
    {
      formula: formulaMarks,
      setup: setupMarks,
      performance: performanceMarks,
      calculation: calcMarks,
      viva: vivaMarks,
    },
    {
      formula:
        formulaMarks === 5
          ? 'All four principle checks confirmed.'
          : 'Confirm the balance principle (2 marks), the rest-position mean, the zero-rest statement and the comparator sentence to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows match the smaller pan mass within ±0.01 g, both rests within ±0.1 div and every captured pair brackets the mass.'
          : performanceMarks +
            ' of 6 trial rows matched a bracketing captured pair with the typed cells within tolerance.',
      calculation:
        calcMarks === 4
          ? 'The mass of the given solid matches the true value within ±0.01 g with a valid unit.'
          : missingOrWrongUnit
            ? 'Check the unit (g for the mass) and re-verify the interpolation.'
            : 'Check the interpolated mass against the mean of the trial values (±0.01 g).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: {
      trueMassG: trueMass,
    },
  };
}

/* ========================================================================== */
/* Zero-blue audit                                                             */
/* ========================================================================== */

const BS_ENGINE_HEXES = [
  '#1A1412',
  '#FFF8F0',
  '#FFFFFF',
  '#FFF4E6',
  '#F3E8DC',
  '#F7EBD5',
  '#EFDCC0',
  '#E2C9A4',
  '#C9A97C',
  '#9C7B52',
  '#B97A45',
  '#C47A3D',
  '#8C5A2B',
  '#E09F1F',
  '#C27F0A',
  '#F3722C',
  '#FFA559',
  '#FFB877',
  '#FFD83B',
  '#D9582A',
  '#FF884D',
  '#1DB954',
  '#E63935',
] as const;

/** Every hex colour literal owned by the balance engine module (audited for zero blue). */
export function listBalanceScaleHexes(): string[] {
  return [...BS_ENGINE_HEXES, ...PLG_MB_PALETTE_ADDITIONS];
}

/* ========================================================================== */
/* PARALLELOGRAM LAW — preset layer (phy-a-03 vertical force board)           */
/* ========================================================================== */

export const PLG_TRIAL_COUNT = 6;
/** Typed P / Q tolerance against the captured composed force: one box least count. */
export const PLG_PQ_TOL_GWT = 0.01;
/** Typed theta tolerance against the true equilibrium angle: one protractor least count. */
export const PLG_THETA_TOL_DEG = 0.1;
/** Typed R (calculated) tolerance: arithmetic self-consistency with the typed row. */
export const PLG_RCALC_TOL_GWT = 0.01;
/** Typed W (observed) tolerance against the true weight: one recorded least count. */
export const PLG_W_TOL_GWT = 0.1;
export const PLG_GUIDED_W_GWT = 70.0;
export const PLG_GUARD_BAND_GWT = 2.5;

export const PLG_SPEC_XOR = 0x706c6701;
export const PLG_VIVA_XOR = 0x706c6702;
export const PLG_ORDER_XOR = 0x706c6703;

export const PLG_FAMILY_IDS = ['f35', 'f65', 'f70', 'f85'] as const;
export type PlgFamilyId = (typeof PLG_FAMILY_IDS)[number];

export type PlgThetaDeg = 60 | 90 | 120;

export interface PlgFamilySetting {
  /** Base force P on the 1.0 family scale, in g wt. */
  pBaseGwt: number;
  /** Base force Q on the 1.0 family scale, in g wt. */
  qBaseGwt: number;
  /** Exact angle class between the P and Q threads. */
  thetaDeg: PlgThetaDeg;
}

export interface PlgFamily {
  id: PlgFamilyId;
  /** Base weight W on the 1.0 family scale, in g wt (W = baseWGwt x j / 10). */
  baseWGwt: number;
  jMin: number;
  jMax: number;
  settings: readonly PlgFamilySetting[];
}

/**
 * The curated exact-triple families: every setting satisfies its decagram identity
 * exactly (a^2 + b^2 + ab = c^2 for 60 deg, a^2 + b^2 = c^2 for 90 deg,
 * a^2 + b^2 - ab = c^2 for 120 deg) and every 120 deg setting keeps 0.5 < P/Q < 2
 * so both pulleys stay above the ring (alpha, beta < 90 deg).
 */
export const PLG_FAMILIES: Readonly<Record<PlgFamilyId, PlgFamily>> = {
  f35: {
    id: 'f35',
    baseWGwt: 35,
    jMin: 10,
    jMax: 27,
    settings: [
      { pBaseGwt: 21, qBaseGwt: 28, thetaDeg: 90 },
      { pBaseGwt: 28, qBaseGwt: 21, thetaDeg: 90 },
      { pBaseGwt: 15, qBaseGwt: 25, thetaDeg: 60 },
      { pBaseGwt: 25, qBaseGwt: 15, thetaDeg: 60 },
      { pBaseGwt: 35, qBaseGwt: 35, thetaDeg: 120 },
      { pBaseGwt: 40, qBaseGwt: 25, thetaDeg: 120 },
      { pBaseGwt: 25, qBaseGwt: 40, thetaDeg: 120 },
    ],
  },
  f65: {
    id: 'f65',
    baseWGwt: 65,
    jMin: 7,
    jMax: 17,
    settings: [
      { pBaseGwt: 16, qBaseGwt: 63, thetaDeg: 90 },
      { pBaseGwt: 63, qBaseGwt: 16, thetaDeg: 90 },
      { pBaseGwt: 25, qBaseGwt: 60, thetaDeg: 90 },
      { pBaseGwt: 60, qBaseGwt: 25, thetaDeg: 90 },
      { pBaseGwt: 33, qBaseGwt: 56, thetaDeg: 90 },
      { pBaseGwt: 56, qBaseGwt: 33, thetaDeg: 90 },
      { pBaseGwt: 35, qBaseGwt: 40, thetaDeg: 60 },
      { pBaseGwt: 40, qBaseGwt: 35, thetaDeg: 60 },
      { pBaseGwt: 65, qBaseGwt: 65, thetaDeg: 120 },
    ],
  },
  f70: {
    id: 'f70',
    baseWGwt: 70,
    jMin: 5,
    jMax: 13,
    settings: [
      { pBaseGwt: 30, qBaseGwt: 50, thetaDeg: 60 },
      { pBaseGwt: 50, qBaseGwt: 30, thetaDeg: 60 },
      { pBaseGwt: 42, qBaseGwt: 56, thetaDeg: 90 },
      { pBaseGwt: 56, qBaseGwt: 42, thetaDeg: 90 },
      { pBaseGwt: 70, qBaseGwt: 70, thetaDeg: 120 },
      { pBaseGwt: 80, qBaseGwt: 50, thetaDeg: 120 },
      { pBaseGwt: 50, qBaseGwt: 80, thetaDeg: 120 },
    ],
  },
  f85: {
    id: 'f85',
    baseWGwt: 85,
    jMin: 8,
    jMax: 13,
    settings: [
      { pBaseGwt: 13, qBaseGwt: 84, thetaDeg: 90 },
      { pBaseGwt: 84, qBaseGwt: 13, thetaDeg: 90 },
      { pBaseGwt: 36, qBaseGwt: 77, thetaDeg: 90 },
      { pBaseGwt: 77, qBaseGwt: 36, thetaDeg: 90 },
      { pBaseGwt: 40, qBaseGwt: 75, thetaDeg: 90 },
      { pBaseGwt: 75, qBaseGwt: 40, thetaDeg: 90 },
      { pBaseGwt: 51, qBaseGwt: 68, thetaDeg: 90 },
      { pBaseGwt: 68, qBaseGwt: 51, thetaDeg: 90 },
      { pBaseGwt: 85, qBaseGwt: 85, thetaDeg: 120 },
    ],
  },
};

export interface ParallelogramChip {
  chip: number;
  forcePGwt: number;
  forceQGwt: number;
  thetaDeg: number;
  resultantGwt: number;
}

export interface ParallelogramSpec {
  trueWeightGwt: number;
  familyId: PlgFamilyId;
  chips: readonly ParallelogramChip[];
}

function plgScale(baseValue: number, j: number): number {
  return tidy((baseValue * j) / 10);
}

function buildParallelogramChip(
  chip: number,
  forcePGwt: number,
  forceQGwt: number,
  thetaDeg: number,
): ParallelogramChip {
  const raw = parallelogramResultantGwt(forcePGwt, forceQGwt, thetaDeg);
  const resultantGwt = Math.round(raw * 100) / 100;
  return { chip, forcePGwt, forceQGwt, thetaDeg, resultantGwt };
}

/** Guided benchmark: family F70 at scale 1.0, W = 70.0 g wt on every chip. */
export const LEARN_PARALLELOGRAM: ParallelogramSpec = {
  trueWeightGwt: PLG_GUIDED_W_GWT,
  familyId: 'f70',
  chips: [
    buildParallelogramChip(1, 30, 50, 60),
    buildParallelogramChip(2, 50, 30, 60),
    buildParallelogramChip(3, 42, 56, 90),
    buildParallelogramChip(4, 56, 42, 90),
    buildParallelogramChip(5, 70, 70, 120),
    buildParallelogramChip(6, 80, 50, 120),
  ],
};

/**
 * Deterministic seeded parallelogram exam. Fixed RNG order: family -> scale j ->
 * seeded Fisher-Yates over the family settings taking 6 (the trial order).
 */
export function generateParallelogramSpec(seed: number, mode: ExamMode): ParallelogramSpec {
  if (mode !== 'exam') return LEARN_PARALLELOGRAM;
  const rng = mulberry32(((seed >>> 0) ^ PLG_SPEC_XOR) >>> 0);
  const familyId = pickOne(rng, PLG_FAMILY_IDS);
  const family = PLG_FAMILIES[familyId];
  const j = randomInt(rng, family.jMin, family.jMax);
  const order = shuffledWithRng(rng, family.settings).slice(0, PLG_TRIAL_COUNT);
  const trueWeightGwt = plgScale(family.baseWGwt, j);
  const chips = order.map((setting, index) =>
    buildParallelogramChip(
      index + 1,
      plgScale(setting.pBaseGwt, j),
      plgScale(setting.qBaseGwt, j),
      setting.thetaDeg,
    ),
  );
  return { trueWeightGwt, familyId, chips };
}

/**
 * Realizability of the force-board geometry in exact hundredth-grid integer arithmetic:
 * the four strict inequalities P^2 < Q^2 + W^2, Q^2 < P^2 + W^2 (both pulleys above the
 * ring: alpha, beta < 90 deg) and (P - Q)^2 < W^2 < (P + Q)^2 (the force triangle closes).
 */
export function parallelogramRealizable(pGwt: number, qGwt: number, wGwt: number): boolean {
  if (!Number.isFinite(pGwt) || !Number.isFinite(qGwt) || !Number.isFinite(wGwt)) return false;
  if (pGwt <= 0 || qGwt <= 0 || wGwt <= 0) return false;
  const p = Math.round(pGwt * 100);
  const q = Math.round(qGwt * 100);
  const w = Math.round(wGwt * 100);
  if (
    Math.abs(pGwt * 100 - p) > 1e-6 ||
    Math.abs(qGwt * 100 - q) > 1e-6 ||
    Math.abs(wGwt * 100 - w) > 1e-6
  ) {
    return false;
  }
  const p2 = p * p;
  const q2 = q * q;
  const w2 = w * w;
  const diff = p - q;
  const sum = p + q;
  return p2 < q2 + w2 && q2 < p2 + w2 && diff * diff < w2 && w2 < sum * sum;
}

/**
 * Equilibrium angle between the P and Q threads (degrees, rounded to 0.1):
 * cos theta = (W^2 - P^2 - Q^2) / (2 P Q). Null when the geometry is not realizable.
 */
export function parallelogramThetaDeg(
  pGwt: number,
  qGwt: number,
  wGwt: number,
): number | null {
  if (!parallelogramRealizable(pGwt, qGwt, wGwt)) return null;
  const cos =
    (wGwt * wGwt - pGwt * pGwt - qGwt * qGwt) / (2 * pGwt * qGwt);
  if (!Number.isFinite(cos)) return null;
  const clamped = Math.min(1, Math.max(-1, cos));
  return round1((Math.acos(clamped) * 180) / Math.PI);
}

/** Resultant of two forces at an included angle: sqrt(P^2 + Q^2 + 2 P Q cos theta). NaN-safe. */
export function parallelogramResultantGwt(
  pGwt: number,
  qGwt: number,
  thetaDeg: number,
): number {
  if (!Number.isFinite(pGwt) || !Number.isFinite(qGwt) || !Number.isFinite(thetaDeg)) return 0;
  if (pGwt < 0 || qGwt < 0) return 0;
  const radicand =
    pGwt * pGwt + qGwt * qGwt + 2 * pGwt * qGwt * Math.cos((thetaDeg * Math.PI) / 180);
  if (!Number.isFinite(radicand) || radicand < 0) return 0;
  return tidy(Math.sqrt(radicand));
}

/* ------------------------ Parallelogram arrangement ----------------------- */

export const PLG_ARRANGEMENT_IDS = [
  'bs-pl-arr-correct',
  'bs-pl-arr-single-pulley',
  'bs-pl-arr-w-on-pulley',
] as const;
export type ParallelogramArrangementId = (typeof PLG_ARRANGEMENT_IDS)[number];

/** Seeded display order of the 3 force-board arrangement mini diagrams. */
export function parallelogramArrangementOrder(seed: number): ParallelogramArrangementId[] {
  const rng = mulberry32(((seed >>> 0) ^ PLG_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, PLG_ARRANGEMENT_IDS);
}

/* ------------------------ Parallelogram viva pool ------------------------- */

export const PLG_VIVA_POOL: readonly BalanceVivaPrompt[] = [
  {
    id: 'plv1',
    question: 'Why must the three threads of the force board pass through one point (the ring)?',
    options: [
      'the parallelogram law applies to concurrent forces — P, Q and W must all act at the ring for their vector sum to close to zero',
      'the threads share the pulley friction',
      'the ring keeps the threads taut',
      'the board stays vertical only then',
    ],
    correctIndex: 0,
    explanation:
      'The parallelogram law of forces applies to concurrent forces: P, Q and W must all act at the one point of the ring for the resultant of P and Q to equal and oppose W and close the vector triangle.',
  },
  {
    id: 'plv2',
    question:
      'The angle between P and Q increases from 60° to 120° while P and Q stay the same. The resultant',
    options: [
      'decreases — cos θ falls from +0.5 to −0.5, so R² = P² + Q² + 2PQ cos θ shrinks',
      'increases',
      'stays the same',
      'becomes zero',
    ],
    correctIndex: 0,
    explanation:
      'Since R² = P² + Q² + 2PQ cos θ and cos θ falls from +0.5 to −0.5 as the angle opens from 60° to 120°, the same two forces give a smaller resultant.',
  },
  {
    id: 'plv3',
    question:
      'P = 30 g wt and Q = 50 g wt hold the ring steady with the angle between them at 60°. The weight of the body is',
    options: ['70 g wt', '80 g wt', '60 g wt', '40 g wt'],
    correctIndex: 0,
    explanation:
      'R = √(P² + Q² + 2PQ cos θ) = √(900 + 2500 + 1500) = √4900 = 70 g wt; the ring is in equilibrium, so W = R = 70 g wt.',
  },
  {
    id: 'plv4',
    question: 'The ring is in equilibrium under P, Q and W. The resultant of P and Q is',
    options: [
      'vertical and upward, equal in magnitude to W — the horizontal components cancel and the third force must balance it',
      'horizontal, along the bisector',
      'zero, because the ring is at rest',
      'equal to P + Q',
    ],
    correctIndex: 0,
    explanation:
      'The horizontal components cancel each other and the resultant of P and Q must be equal and opposite to the downward weight W: vertical, upward and equal in magnitude to W.',
  },
];

/**
 * Deterministic seeded viva pick + option shuffle (correctIndex follows the shuffle).
 * Exam Test skips the worked prompt plv3 whenever the seeded weight sits within
 * +/-2.5 g wt of the guided 70.0 g wt benchmark.
 */
export function pickParallelogramViva(
  seed: number,
  mode: ExamMode,
  trueWeightGwt?: number,
): BalanceVivaPrompt {
  const rng = mulberry32(((seed >>> 0) ^ PLG_VIVA_XOR) >>> 0);
  const withinGuardedBand =
    mode === 'exam' &&
    typeof trueWeightGwt === 'number' &&
    Number.isFinite(trueWeightGwt) &&
    Math.abs(trueWeightGwt - PLG_GUIDED_W_GWT) <= PLG_GUARD_BAND_GWT;
  const pool = withinGuardedBand
    ? PLG_VIVA_POOL.filter((prompt) => prompt.id !== 'plv3')
    : PLG_VIVA_POOL;
  const base = pickOne(rng, pool);
  const correctOption = base.options[base.correctIndex];
  const shuffled = shuffledWithRng(rng, base.options);
  const correctIndex = shuffled.indexOf(correctOption);
  return {
    id: base.id,
    question: base.question,
    options: shuffled,
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
    explanation: base.explanation,
  };
}

/* ------------------------ Parallelogram 18-mark grading ------------------- */

export interface ParallelogramFormulaChecks {
  resultantFormula: boolean;
  equilibriumIdentity: boolean;
  parallelogramDiagonal: boolean;
  ringEquilibrium: boolean;
}

export interface ParallelogramAttemptRow {
  trialSlot: number;
  pRaw: string;
  qRaw: string;
  thetaRaw: string;
  rCalcRaw: string;
  wObsRaw: string;
}

/** Captured at logging: the last steady state of the trial chip. */
export interface ParallelogramRowTruth {
  forcePGwt: number;
  forceQGwt: number;
  thetaDeg: number;
  steady: boolean;
}

export interface ParallelogramRowVerdict {
  trialSlot: number;
  reused: boolean;
  pOk: boolean;
  qOk: boolean;
  thetaOk: boolean;
  rCalcOk: boolean;
  wObsOk: boolean;
  steadyOk: boolean;
  ok: boolean;
}

export interface ParallelogramAttemptInput {
  spec: ParallelogramSpec;
  formulaFlags: ParallelogramFormulaChecks;
  arrangementVerified: boolean;
  /** The marked-directions bench action completed on a captured steady. */
  directionsMarked: boolean;
  rows: readonly ParallelogramAttemptRow[];
  /** Per-row live truth captured at the instant of logging (same order as rows). */
  truths: readonly ParallelogramRowTruth[];
  /** Mean observed weight against the fixed g wt label, e.g. "70.0 g wt". */
  weightResult: string;
  vivaCorrect: boolean;
}

export interface ParallelogramGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: ParallelogramRowVerdict[];
  trueValues: {
    trueWeightGwt: number;
  };
}

/**
 * Grades a full parallelogram-law attempt on the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (resultant formula 2 + equilibrium identity 1 + diagonal 1 + ring 1)
 *   - Apparatus Setup: 2 (arrangement 1 + marked-directions action 1)
 *   - Performance & Observations: 6 (1 per trial chip: P, Q within ±0.01 g wt of the captured
 *     steady, theta within ±0.1 deg, R (calculated) self-consistent within ±0.01 g wt of the
 *     typed row, W (observed) within ±0.1 g wt of the true weight, captured steady valid)
 *   - Calculation & Result with SI Unit: 4 (mean within ±0.1 g wt of W = 3 + valid unit 1)
 *   - Viva: 1
 */
export function gradeParallelogramAttempt(
  input: ParallelogramAttemptInput,
): ParallelogramGradeResult {
  const notes: string[] = [];
  const spec = input.spec;
  const trueWeight = Number.isFinite(spec.trueWeightGwt) ? spec.trueWeightGwt : 0;

  // 1. Formula & Principle (5 marks)
  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.resultantFormula === true ? 2 : 0) +
    (flags && flags.equilibriumIdentity === true ? 1 : 0) +
    (flags && flags.parallelogramDiagonal === true ? 1 : 0) +
    (flags && flags.ringEquilibrium === true ? 1 : 0);

  // 2. Apparatus Setup (2 marks)
  let setupMarks = input.arrangementVerified === true ? 1 : 0;
  if (input.directionsMarked === true) setupMarks += 1;

  // 3. Performance & Observations (6 marks — 1 per chip, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  let ringNotSteady = false;
  const usedSlots = new Set<number>();
  const rowResults: ParallelogramRowVerdict[] = [];
  const rows = Array.isArray(input.rows) ? input.rows : [];
  const truths = Array.isArray(input.truths) ? input.truths : [];

  rows.forEach((row, index) => {
    const slot =
      row && typeof row.trialSlot === 'number' && Number.isFinite(row.trialSlot)
        ? Math.trunc(row.trialSlot)
        : NaN;
    const slotValid =
      Number.isFinite(slot) &&
      slot >= 1 &&
      slot <= PLG_TRIAL_COUNT &&
      index < PLG_TRIAL_COUNT &&
      !usedSlots.has(slot);
    if (!slotValid) {
      reusedSlot = true;
      rowResults.push({
        trialSlot: Number.isFinite(slot) ? slot : 0,
        reused: true,
        pOk: false,
        qOk: false,
        thetaOk: false,
        rCalcOk: false,
        wObsOk: false,
        steadyOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);

    const truth = truths[index];
    const steadyOk = Boolean(truth && truth.steady === true);
    const truthP = truth && Number.isFinite(truth.forcePGwt) ? truth.forcePGwt : null;
    const truthQ = truth && Number.isFinite(truth.forceQGwt) ? truth.forceQGwt : null;
    const truthTheta = truth && Number.isFinite(truth.thetaDeg) ? truth.thetaDeg : null;

    const parsedP = parseGWtInput(row.pRaw);
    const parsedQ = parseGWtInput(row.qRaw);
    const parsedTheta = parseDegreeInput(row.thetaRaw);
    const parsedRCalc = parseGWtInput(row.rCalcRaw);
    const parsedWObs = parseGWtInput(row.wObsRaw);

    const pOk =
      parsedP !== null &&
      truthP !== null &&
      Math.abs(parsedP - truthP) <= PLG_PQ_TOL_GWT + 1e-9;
    const qOk =
      parsedQ !== null &&
      truthQ !== null &&
      Math.abs(parsedQ - truthQ) <= PLG_PQ_TOL_GWT + 1e-9;
    const thetaOk =
      parsedTheta !== null &&
      truthTheta !== null &&
      Math.abs(parsedTheta - truthTheta) <= PLG_THETA_TOL_DEG + 1e-9;
    const rCalcOk =
      parsedRCalc !== null &&
      parsedP !== null &&
      parsedQ !== null &&
      parsedTheta !== null &&
      Math.abs(
        parsedRCalc - parallelogramResultantGwt(parsedP, parsedQ, parsedTheta),
      ) <=
        PLG_RCALC_TOL_GWT + 1e-9;
    const wObsOk =
      parsedWObs !== null && Math.abs(parsedWObs - trueWeight) <= PLG_W_TOL_GWT + 1e-9;

    const ok = steadyOk && pOk && qOk && thetaOk && rCalcOk && wObsOk;
    if (ok) performanceMarks += 1;
    if (!steadyOk) ringNotSteady = true;
    rowResults.push({
      trialSlot: slot,
      reused: false,
      pOk,
      qOk,
      thetaOk,
      rCalcOk,
      wObsOk,
      steadyOk,
      ok,
    });
  });
  if (reusedSlot) notes.push('force_set_reused');
  if (ringNotSteady) notes.push('ring_not_steady');

  // 4. Calculation & Result with SI Unit (4 marks: mean weight 3 + unit 1)
  let calcMarks = 0;
  let allUnitsValid = true;
  let missingOrWrongUnit = false;
  let anyResultEntered = false;

  {
    const trimmed = typeof input.weightResult === 'string' ? input.weightResult.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parseGWtInput(trimmed);
      if (parsed === null) {
        allUnitsValid = false;
        if (WRONG_UNIT_TAIL_RE.test(trimmed.replace(/\u2212/g, '-'))) {
          missingOrWrongUnit = true;
        }
      } else if (Math.abs(parsed - trueWeight) <= PLG_W_TOL_GWT + 1e-9) {
        calcMarks += 3;
      }
      // The fixed 'g wt' label beside the cell counts as the valid unit by construction.
    }
  }

  if (missingOrWrongUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) {
    calcMarks += 1;
  }

  // 5. Viva (1 mark)
  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Arrangement verified and the three thread directions are marked on the paper.'
      : !input.arrangementVerified && input.directionsMarked !== true
        ? 'Tap the correct force-board arrangement and mark the three thread directions at a steady ring.'
        : !input.arrangementVerified
          ? 'Directions marked; tap the bench with two pulleys above the ring and W hanging from the ring.'
          : 'Arrangement verified; steady the ring and mark the three thread directions.';

  const breakdown = gradePhysicsAttempt(
    {
      formula: formulaMarks,
      setup: setupMarks,
      performance: performanceMarks,
      calculation: calcMarks,
      viva: vivaMarks,
    },
    {
      formula:
        formulaMarks === 5
          ? 'All four principle checks confirmed.'
          : 'Confirm the resultant formula (2 marks), the equilibrium identity W = R, the diagonal sentence and the ring-equilibrium sentence to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows match the captured steady (P, Q within ±0.01 g wt, theta within ±0.1 deg), the calculated R is self-consistent within ±0.01 g wt and W is within ±0.1 g wt of the true weight.'
          : performanceMarks +
            ' of 6 trial rows matched a steady captured pair with the typed cells within tolerance.',
      calculation:
        calcMarks === 4
          ? 'The mean observed weight matches the true weight within ±0.1 g wt with a valid unit.'
          : missingOrWrongUnit
            ? 'Check the unit (g wt for the weight) and re-verify the mean of the trial values.'
            : 'Check the mean observed weight against the trial values (±0.1 g wt).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: {
      trueWeightGwt: trueWeight,
    },
  };
}

/* ========================================================================== */
/* MOMENT BAR — preset layer (phy-a-04 metre scale on a knife-edge)            */
/* ========================================================================== */

export const MOM_TRIAL_COUNT = 6;
export const MOM_W_MIN_G = 40;
export const MOM_W_MAX_G = 90;
export const MOM_DIST_MIN_CM = 20;
export const MOM_DIST_MAX_CM = 50;
export const MOM_MASS_MIN_G = 10;
export const MOM_MASS_MAX_G = 100;
export const MOM_MASS_TOL_G = 0.1;
export const MOM_DIST_TOL_CM = 0.1;
export const MOM_W_TOL_G = 0.1;
/** Centre of gravity of the uniform metre scale (clean bench, cm). */
export const MOM_CG_CM = 50.0;
export const MOM_ZERO_TOL_CM = 0.1;
export const MOM_GUIDED_W_G = 60;
export const MOM_GUARD_BAND_G = 2.5;
/** The fixed examiner-given distance menu for the unknown's hook (cm). */
export const MOM_D_POSITIONS = [20, 25, 30, 35, 40, 45, 50] as const;

export const MOM_SPEC_XOR = 0x6d6f6d01;
export const MOM_VIVA_XOR = 0x6d6f6d02;
export const MOM_ORDER_XOR = 0x6d6f6d03;

export interface MomentChip {
  chip: number;
  w1G: number;
  l1Cm: number;
  w2G: number;
  l2Cm: number;
  /** Examiner-given distance of the unknown mass from the pivot (cm). */
  dCm: number;
}

export interface MomentSpec {
  trueMassG: number;
  chips: readonly MomentChip[];
}

export interface MomentDecomposition {
  w1G: number;
  l1Cm: number;
  w2G: number;
  l2Cm: number;
}

/** Product -> (mass, distance) pairs on the exact integer grid, ascending order. */
const MOM_PRODUCT_PAIRS: ReadonlyMap<number, readonly { g: number; cm: number }[]> = (() => {
  const map = new Map<number, { g: number; cm: number }[]>();
  for (let g = MOM_MASS_MIN_G; g <= MOM_MASS_MAX_G; g += 1) {
    for (let cm = MOM_DIST_MIN_CM; cm <= MOM_DIST_MAX_CM; cm += 1) {
      const product = g * cm;
      const list = map.get(product);
      if (list) list.push({ g, cm });
      else map.set(product, [{ g, cm }]);
    }
  }
  return map;
})();

/**
 * Enumerates every exact decomposition S = W1 l1 + W2 l2 of S = W d on the integer grid
 * (masses 10..100 g, distances 20..50 cm) in canonical order: W1 asc, l1 asc, W2 asc, l2 asc.
 * Zero rejection: the coherent space is enumerated and a seeded pick is made from it.
 */
export function enumerateMomentChips(wG: number, dCm: number): MomentDecomposition[] {
  const out: MomentDecomposition[] = [];
  if (!Number.isFinite(wG) || !Number.isFinite(dCm)) return out;
  const w = Math.round(wG);
  const d = Math.round(dCm);
  if (Math.abs(wG - w) > 1e-9 || Math.abs(dCm - d) > 1e-9) return out;
  const target = w * d;
  if (target <= 0) return out;
  for (let w1 = MOM_MASS_MIN_G; w1 <= MOM_MASS_MAX_G; w1 += 1) {
    for (let l1 = MOM_DIST_MIN_CM; l1 <= MOM_DIST_MAX_CM; l1 += 1) {
      const remaining = target - w1 * l1;
      if (remaining < MOM_MASS_MIN_G * MOM_DIST_MIN_CM) continue;
      const pairs = MOM_PRODUCT_PAIRS.get(remaining);
      if (!pairs) continue;
      for (const pair of pairs) {
        out.push({ w1G: w1, l1Cm: l1, w2G: pair.g, l2Cm: pair.cm });
      }
    }
  }
  return out;
}

/** Guided benchmark: W = 60 g, six positions across the exact decomposition space. */
export const LEARN_MOMENT: MomentSpec = {
  trueMassG: MOM_GUIDED_W_G,
  chips: [
    { chip: 1, w1G: 40, l1Cm: 30, w2G: 20, l2Cm: 45, dCm: 35 },
    { chip: 2, w1G: 30, l1Cm: 40, w2G: 30, l2Cm: 40, dCm: 40 },
    { chip: 3, w1G: 30, l1Cm: 25, w2G: 25, l2Cm: 30, dCm: 25 },
    { chip: 4, w1G: 60, l1Cm: 35, w2G: 30, l2Cm: 30, dCm: 50 },
    { chip: 5, w1G: 30, l1Cm: 20, w2G: 20, l2Cm: 30, dCm: 20 },
    { chip: 6, w1G: 45, l1Cm: 40, w2G: 30, l2Cm: 30, dCm: 45 },
  ],
};

/**
 * Deterministic seeded moment-bar exam. Fixed RNG order: W -> seeded distance shuffle
 * taking 6 distinct d positions -> per-chip decomposition pick.
 */
export function generateMomentSpec(seed: number, mode: ExamMode): MomentSpec {
  if (mode !== 'exam') return LEARN_MOMENT;
  const rng = mulberry32(((seed >>> 0) ^ MOM_SPEC_XOR) >>> 0);
  const trueMassG = randomInt(rng, MOM_W_MIN_G, MOM_W_MAX_G);
  const dOrder = shuffledWithRng(rng, MOM_D_POSITIONS).slice(0, MOM_TRIAL_COUNT);
  const chips: MomentChip[] = dOrder.map((dCm, index) => {
    const options = enumerateMomentChips(trueMassG, dCm);
    const picked = pickOne(rng, options);
    return {
      chip: index + 1,
      w1G: picked.w1G,
      l1Cm: picked.l1Cm,
      w2G: picked.w2G,
      l2Cm: picked.l2Cm,
      dCm,
    };
  });
  return { trueMassG, chips };
}

/**
 * Net moment about the pivot in g cm, computed in exact integer thousandths:
 * W1 l1 + W2 l2 - W d. Zero means the bar is level; a non-zero value tips it.
 * Degenerate (non-finite) input returns 0.
 */
export function momentNetGcm(
  w1G: number,
  l1Cm: number,
  w2G: number,
  l2Cm: number,
  trueMassG: number,
  dCm: number,
): number {
  if (
    !Number.isFinite(w1G) ||
    !Number.isFinite(l1Cm) ||
    !Number.isFinite(w2G) ||
    !Number.isFinite(l2Cm) ||
    !Number.isFinite(trueMassG) ||
    !Number.isFinite(dCm)
  ) {
    return 0;
  }
  const w1 = Math.round(w1G * 100);
  const l1 = Math.round(l1Cm * 10);
  const w2 = Math.round(w2G * 100);
  const l2 = Math.round(l2Cm * 10);
  const wu = Math.round(trueMassG * 100);
  const d = Math.round(dCm * 10);
  const units = w1 * l1 + w2 * l2 - wu * d;
  return tidy(units / 1000);
}

/** Deterministic signed unloaded balance-point offset in +/-[0.1, 0.2] cm when enabled, 0 when OFF. */
export function computeMomentZeroCm(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32(((seed >>> 0) ^ BS_ZERO_XOR) >>> 0);
  const magnitude = randomInt(rng, 1, 2);
  const sign = rng() < 0.5 ? -1 : 1;
  return tidy((sign * magnitude) / 10);
}

/* ---------------------------- Moment arrangement -------------------------- */

export const MOM_ARRANGEMENT_IDS = [
  'bs-mb-arr-correct',
  'bs-mb-arr-unknown-right',
  'bs-mb-arr-edge-at-end',
] as const;
export type MomentArrangementId = (typeof MOM_ARRANGEMENT_IDS)[number];

/** Seeded display order of the 3 moment-bar arrangement mini diagrams. */
export function momentArrangementOrder(seed: number): MomentArrangementId[] {
  const rng = mulberry32(((seed >>> 0) ^ MOM_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, MOM_ARRANGEMENT_IDS);
}

/* ------------------------------ Moment viva pool -------------------------- */

export const MOM_VIVA_POOL: readonly BalanceVivaPrompt[] = [
  {
    id: 'mbv1',
    question: 'Why is the knife-edge first moved to the centre of gravity of the scale?',
    options: [
      "the scale's own weight then acts through the pivot, so its moment is zero and only the hung masses enter the equation",
      'to make the scale lighter',
      'because the CG is the strongest point',
      'to keep the scale from sliding',
    ],
    correctIndex: 0,
    explanation:
      'With the pivot at the centre of gravity the scale’s own weight acts through the pivot, so its moment is zero; the working equation W d = W₁ l₁ + W₂ l₂ then holds without any bar-weight term.',
  },
  {
    id: 'mbv2',
    question: 'A known mass is moved farther from the pivot on the same side. Its moment',
    options: [
      'increases — the moment is the product of the force and its perpendicular distance from the pivot',
      'decreases',
      'stays the same',
      'becomes zero at the far end',
    ],
    correctIndex: 0,
    explanation:
      'The moment of a force about the pivot is force × perpendicular distance; moving the same mass farther out increases the distance and hence its moment.',
  },
  {
    id: 'mbv3',
    question:
      'W₁ = 40 g at 30 cm and W₂ = 20 g at 45 cm on one side balance an unknown mass W at 35 cm on the other. W is',
    options: ['60 g', '55 g', '65 g', '70 g'],
    correctIndex: 0,
    explanation:
      'By the principle of moments W d = W₁ l₁ + W₂ l₂, so W = (40 × 30 + 20 × 45) / 35 = (1200 + 900) / 35 = 2100 / 35 = 60 g.',
  },
  {
    id: 'mbv4',
    question:
      'The bar is horizontal and the moments balance. The principle of moments holds for rotational equilibrium because',
    options: [
      'the algebraic sum of the moments of all forces about any point is zero — clockwise and anticlockwise moments cancel',
      'the two sides carry equal weights',
      'the distances are equal',
      'the pivot is at the middle',
    ],
    correctIndex: 0,
    explanation:
      'For rotational equilibrium the algebraic sum of the moments of all forces about any point is zero: the clockwise moments cancel the anticlockwise moments about the pivot.',
  },
];

/**
 * Deterministic seeded viva pick + option shuffle (correctIndex follows the shuffle).
 * Exam Test skips the worked prompt mbv3 whenever the seeded mass sits within
 * +/-2.5 g of the guided 60 g benchmark.
 */
export function pickMomentViva(
  seed: number,
  mode: ExamMode,
  trueMassG?: number,
): BalanceVivaPrompt {
  const rng = mulberry32(((seed >>> 0) ^ MOM_VIVA_XOR) >>> 0);
  const withinGuardedBand =
    mode === 'exam' &&
    typeof trueMassG === 'number' &&
    Number.isFinite(trueMassG) &&
    Math.abs(trueMassG - MOM_GUIDED_W_G) <= MOM_GUARD_BAND_G;
  const pool = withinGuardedBand
    ? MOM_VIVA_POOL.filter((prompt) => prompt.id !== 'mbv3')
    : MOM_VIVA_POOL;
  const base = pickOne(rng, pool);
  const correctOption = base.options[base.correctIndex];
  const shuffled = shuffledWithRng(rng, base.options);
  const correctIndex = shuffled.indexOf(correctOption);
  return {
    id: base.id,
    question: base.question,
    options: shuffled,
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
    explanation: base.explanation,
  };
}

/* ------------------------ Moment 18-mark grading -------------------------- */

export interface MomentFormulaChecks {
  momentsBalance: boolean;
  unknownMoment: boolean;
  rotationalEquilibrium: boolean;
  pivotMoments: boolean;
}

export interface MomentAttemptRow {
  trialSlot: number;
  w1Raw: string;
  l1Raw: string;
  w2Raw: string;
  l2Raw: string;
  wUnknownRaw: string;
}

/** Captured at logging: the last steadied state of the trial chip. */
export interface MomentRowTruth {
  w1G: number;
  l1Cm: number;
  w2G: number;
  l2Cm: number;
  dCm: number;
  level: boolean;
}

export interface MomentRowVerdict {
  trialSlot: number;
  reused: boolean;
  w1Ok: boolean;
  l1Ok: boolean;
  w2Ok: boolean;
  l2Ok: boolean;
  wUnknownOk: boolean;
  levelOk: boolean;
  ok: boolean;
}

export interface MomentAttemptInput {
  spec: MomentSpec;
  /** True balance point of the unloaded scale on the clean bench (50.0 cm). */
  trueBalancePointCm: number;
  formulaFlags: MomentFormulaChecks;
  arrangementVerified: boolean;
  /** Typed balance point of the unloaded scale in cm (null when blank). */
  enteredBalancePointCm: number | null;
  rows: readonly MomentAttemptRow[];
  /** Per-row live truth captured at the instant of logging (same order as rows). */
  truths: readonly MomentRowTruth[];
  /** Mean mass against the fixed g label, e.g. "60.0 g". */
  massResult: string;
  vivaCorrect: boolean;
}

export interface MomentGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: MomentRowVerdict[];
  trueValues: {
    trueMassG: number;
  };
}

/**
 * Grades a full moment-bar attempt on the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (moments balance 2 + unknown moment 1 + equilibrium 1 + pivot 1)
 *   - Apparatus Setup: 2 (arrangement 1 + typed balance point within ±0.1 cm of 50.0 cm 1)
 *   - Performance & Observations: 6 (1 per trial chip: W1, W2 within ±0.1 g and l1, l2 within
 *     ±0.1 cm of the captured hung state, W (unknown) within ±0.1 g of the true mass, captured
 *     steady state level)
 *   - Calculation & Result with SI Unit: 4 (mean mass within ±0.1 g of W = 3 + valid unit 1)
 *   - Viva: 1
 */
export function gradeMomentAttempt(input: MomentAttemptInput): MomentGradeResult {
  const notes: string[] = [];
  const spec = input.spec;
  const trueMass = Number.isFinite(spec.trueMassG) ? spec.trueMassG : 0;

  // 1. Formula & Principle (5 marks)
  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.momentsBalance === true ? 2 : 0) +
    (flags && flags.unknownMoment === true ? 1 : 0) +
    (flags && flags.rotationalEquilibrium === true ? 1 : 0) +
    (flags && flags.pivotMoments === true ? 1 : 0);

  // 2. Apparatus Setup (2 marks)
  let setupMarks = input.arrangementVerified === true ? 1 : 0;
  const enteredBalancePoint =
    typeof input.enteredBalancePointCm === 'number' && Number.isFinite(input.enteredBalancePointCm)
      ? input.enteredBalancePointCm
      : null;
  const trueBalancePoint = Number.isFinite(input.trueBalancePointCm)
    ? input.trueBalancePointCm
    : 0;
  const balancePointOk =
    enteredBalancePoint !== null &&
    Math.abs(enteredBalancePoint - trueBalancePoint) <= MOM_ZERO_TOL_CM + 1e-9;
  if (balancePointOk) setupMarks += 1;

  // 3. Performance & Observations (6 marks — 1 per chip, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  let barNotLevel = false;
  const usedSlots = new Set<number>();
  const rowResults: MomentRowVerdict[] = [];
  const rows = Array.isArray(input.rows) ? input.rows : [];
  const truths = Array.isArray(input.truths) ? input.truths : [];

  rows.forEach((row, index) => {
    const slot =
      row && typeof row.trialSlot === 'number' && Number.isFinite(row.trialSlot)
        ? Math.trunc(row.trialSlot)
        : NaN;
    const slotValid =
      Number.isFinite(slot) &&
      slot >= 1 &&
      slot <= MOM_TRIAL_COUNT &&
      index < MOM_TRIAL_COUNT &&
      !usedSlots.has(slot);
    if (!slotValid) {
      reusedSlot = true;
      rowResults.push({
        trialSlot: Number.isFinite(slot) ? slot : 0,
        reused: true,
        w1Ok: false,
        l1Ok: false,
        w2Ok: false,
        l2Ok: false,
        wUnknownOk: false,
        levelOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);

    const truth = truths[index];
    const levelOk = Boolean(truth && truth.level === true);
    const truthW1 = truth && Number.isFinite(truth.w1G) ? truth.w1G : null;
    const truthL1 = truth && Number.isFinite(truth.l1Cm) ? truth.l1Cm : null;
    const truthW2 = truth && Number.isFinite(truth.w2G) ? truth.w2G : null;
    const truthL2 = truth && Number.isFinite(truth.l2Cm) ? truth.l2Cm : null;

    const parsedW1 = parseMassInput(row.w1Raw);
    const parsedL1 = parseCmInput(row.l1Raw);
    const parsedW2 = parseMassInput(row.w2Raw);
    const parsedL2 = parseCmInput(row.l2Raw);
    const parsedWUnknown = parseMassInput(row.wUnknownRaw);

    const w1Ok =
      parsedW1 !== null &&
      truthW1 !== null &&
      Math.abs(parsedW1 - truthW1) <= MOM_MASS_TOL_G + 1e-9;
    const l1Ok =
      parsedL1 !== null &&
      truthL1 !== null &&
      Math.abs(parsedL1 - truthL1) <= MOM_DIST_TOL_CM + 1e-9;
    const w2Ok =
      parsedW2 !== null &&
      truthW2 !== null &&
      Math.abs(parsedW2 - truthW2) <= MOM_MASS_TOL_G + 1e-9;
    const l2Ok =
      parsedL2 !== null &&
      truthL2 !== null &&
      Math.abs(parsedL2 - truthL2) <= MOM_DIST_TOL_CM + 1e-9;
    const wUnknownOk =
      parsedWUnknown !== null &&
      Math.abs(parsedWUnknown - trueMass) <= MOM_W_TOL_G + 1e-9;

    const ok = levelOk && w1Ok && l1Ok && w2Ok && l2Ok && wUnknownOk;
    if (ok) performanceMarks += 1;
    if (!levelOk) barNotLevel = true;
    rowResults.push({
      trialSlot: slot,
      reused: false,
      w1Ok,
      l1Ok,
      w2Ok,
      l2Ok,
      wUnknownOk,
      levelOk,
      ok,
    });
  });
  if (reusedSlot) notes.push('chip_slot_reused');
  if (barNotLevel) notes.push('bar_not_level');

  // 4. Calculation & Result with SI Unit (4 marks: mean mass 3 + unit 1)
  let calcMarks = 0;
  let allUnitsValid = true;
  let missingOrWrongUnit = false;
  let anyResultEntered = false;

  {
    const trimmed = typeof input.massResult === 'string' ? input.massResult.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parseMassInput(trimmed);
      if (parsed === null) {
        allUnitsValid = false;
        if (WRONG_UNIT_TAIL_RE.test(trimmed.replace(/\u2212/g, '-'))) {
          missingOrWrongUnit = true;
        }
      } else if (Math.abs(parsed - trueMass) <= MOM_W_TOL_G + 1e-9) {
        calcMarks += 3;
      }
      // The fixed 'g' label beside the cell counts as the valid unit by construction.
    }
  }

  if (missingOrWrongUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) {
    calcMarks += 1;
  }

  // 5. Viva (1 mark)
  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Arrangement verified and the balance point of the unloaded scale is within ±0.1 cm of the centre of gravity.'
      : !input.arrangementVerified && !balancePointOk
        ? 'Tap the correct moment-bar arrangement and record the balance point of the unloaded scale.'
        : !input.arrangementVerified
          ? 'Balance point matches; tap the bench with the unknown mass on the LEFT and the known masses on the RIGHT of the pivot.'
          : 'Arrangement verified; note the balance point of the unloaded metre scale in cm.';

  const breakdown = gradePhysicsAttempt(
    {
      formula: formulaMarks,
      setup: setupMarks,
      performance: performanceMarks,
      calculation: calcMarks,
      viva: vivaMarks,
    },
    {
      formula:
        formulaMarks === 5
          ? 'All four principle checks confirmed.'
          : 'Confirm the moments statement (2 marks), W d = W₁ l₁ + W₂ l₂ + …, the rotational-equilibrium sentence and the pivot sentence to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows match the captured hung state (masses within ±0.1 g, distances within ±0.1 cm), W is within ±0.1 g of the true mass and every captured bar was level.'
          : performanceMarks +
            ' of 6 trial rows matched a level captured state with the typed cells within tolerance.',
      calculation:
        calcMarks === 4
          ? 'The mean mass matches the true mass within ±0.1 g with a valid unit.'
          : missingOrWrongUnit
            ? 'Check the unit (g for the mass) and re-verify the mean of the trial values.'
            : 'Check the mean mass against the trial values (±0.1 g).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: {
      trueMassG: trueMass,
    },
  };
}

/* ========================================================================== */
/* Rig-local parsers (g wt, degree, cm — not shared UnitIds)                   */
/* ========================================================================== */

const GWT_INPUT_PATTERN = /^([+-]?(?:\d+\.?\d*|\.\d+))\s*(.*)$/;

/**
 * Parses a typed gram-weight cell ("70", "70 g", "70 g wt", "70.0 gwt").
 * U+2212 normalised; kg or any other tail returns null.
 */
export function parseGWtInput(raw: string): number | null {
  if (typeof raw !== 'string') return null;
  const text = raw.trim().replace(/\u2212/g, '-');
  if (!text) return null;
  const match = GWT_INPUT_PATTERN.exec(text);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return null;
  const tail = (match[2] ?? '').toLowerCase().replace(/\s+/g, '');
  if (tail === '' || tail === 'g' || tail === 'gwt') return numeric;
  return null;
}

const DEGREE_TAIL_PATTERN = /\s*(?:degrees?|deg\.?|°)\s*$/i;

/** Parses a typed angle cell ("60", "60 degree", "60 degrees", "60°", "60.0 deg"). */
export function parseDegreeInput(raw: string): number | null {
  if (typeof raw !== 'string') return null;
  const text = raw
    .trim()
    .replace(/\u2212/g, '-')
    .replace(DEGREE_TAIL_PATTERN, '')
    .trim();
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

const CM_INPUT_PATTERN = /^([+-]?(?:\d+\.?\d*|\.\d+))\s*([a-zA-Z]*)$/;

/** Parses a typed centimetre cell ("30.0", "30 cm", "30.0 centimetres"); m / mm return null. */
export function parseCmInput(raw: string): number | null {
  if (typeof raw !== 'string') return null;
  const text = raw.trim().replace(/\u2212/g, '-');
  if (!text) return null;
  const match = CM_INPUT_PATTERN.exec(text);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return null;
  const tail = (match[2] ?? '').toLowerCase();
  if (
    tail === '' ||
    tail === 'cm' ||
    tail === 'centimetre' ||
    tail === 'centimetres' ||
    tail === 'centimeter' ||
    tail === 'centimeters'
  ) {
    return numeric;
  }
  return null;
}

/* ========================================================================== */
/* Additive warm palette literals (paper, pulley brass, thread ink, protractor) */
/* ========================================================================== */

export const PLG_MB_PALETTE_ADDITIONS = [
  '#FFF6E3',
  '#D9A441',
  '#2A211C',
  '#F4E3C8',
] as const;
