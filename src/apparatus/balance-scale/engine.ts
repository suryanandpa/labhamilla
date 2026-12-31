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
  return [...BS_ENGINE_HEXES];
}
