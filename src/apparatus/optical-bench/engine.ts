/**
 * Pure Optical Bench needle-parallax engine + 18-mark DHSE grading (MIT License).
 *
 * Zero React imports, zero unseeded randomness, NaN-safe, degenerate inputs -> 0.
 *
 * One 150 cm bench (printed scale, LC 0.1 cm) with uprights serves four DHSE Physics practicals:
 *   - phy-b-05 Convex lens  : lens stand fixed at 70.0 cm, object needle left, image needle right;
 *                             true image v = u f/(u - f), f = u v/(u + v), m = v/u;
 *                             the 1/v-against-1/u line has slope -1 and both intercepts 1/f.
 *   - phy-b-06 Concave mirror: mirror stand fixed at 140.0 cm facing left, BOTH needles in front;
 *                             1/f = 1/u + 1/v, f = u v/(u + v); the u-v curve crosses u = v at 2f.
 *   - phy-b-07 Concave lens : convex + concave in full contact at 70.0 cm;
 *                             F = u v/(u + v) from the needle positions, f2 = f1 F/(f1 - F) (signed
 *                             negative), out-of-contact relation 1/F = 1/f1 + 1/f2 - d/(f1 f2).
 *   - phy-b-10 Liquid lens  : convex lens + spread liquid film + plane mirror at 70.0 cm;
 *                             same combination, then n = 1 + R/|f2| with the spherometer R.
 *
 * The parallax hunt is the measurement mechanic: the image needle is slid until its relative
 * shift against the image vanishes at every eye angle. Only the RELATIVE shift
 * `obParallaxGapMm(imagePark, vTrue, eyeDeg)` is ever computed for display; the engine also
 * exposes the true v internally for grading and for the post-submit reveal.
 */
import type { ExamMode } from '@/types';
import type { RubricBreakdown } from '@/types/rubric';
import { gradePhysicsAttempt } from '@/utils/rubricGrader';
import { mulberry32, pickOne, randomInt } from '@/utils/seededRandom';
import { checkMeasurement, convertUnit, parseMeasurement } from '@/utils/unitChecker';

/* -------------------------------- Constants ------------------------------- */

export const OB_RAIL_CM = 150;
export const OB_STAND_CM = 70;
export const OB_MIRROR_CM = 140;
export const OB_STEP_CM = 0.1;
export const OB_EYE_MAX_DEG = 20;
/** The eye must swing at least this far before the parallax test is meaningful. */
export const OB_EYE_TEST_MIN_DEG = 5;
/** Relative-shift tolerance (mm) inside which the bench reads "no parallax". */
export const OB_PARALLAX_TOL_MM = 0.5;
/** Cap on the displayed relative parallax shift (mm), like a needle stop. */
export const OB_PARALLAX_CAP_MM = 24;
export const OB_INDEX_LC_CM = 0.1;
export const TRIAL_COUNT = 6;

/** Independent PRNG streams (XOR salts) for bench index error, eye offset, viva and arrangement order. */
export const OB_ZERO_XOR = 0x6f627a65;
export const OB_PARALLAX_XOR = 0x6f627061;
export const CL_VIVA_XOR = 0x636c7602;
export const CL_ORDER_XOR = 0x636c7603;
export const MIR_VIVA_XOR = 0x6d697202;
export const MIR_ORDER_XOR = 0x6d697203;
export const CCL_VIVA_XOR = 0x63636c02;
export const CCL_ORDER_XOR = 0x63636c03;
export const LL_VIVA_XOR = 0x6c6c7602;
export const LL_ORDER_XOR = 0x6c6c7603;

const CONVEX_F_MIN_TENTHS = 150;
const CONVEX_F_MAX_TENTHS = 250;
const MIRROR_F_MIN_TENTHS = 120;
const MIRROR_F_MAX_TENTHS = 220;
const CONCAVE_F1_MIN_TENTHS = 150;
const CONCAVE_F1_MAX_TENTHS = 200;
const CONCAVE_R_MIN_TENTHS = 120;
const CONCAVE_R_MAX_TENTHS = 240;
const U_STEP_CHOICES = [3, 5] as const;
const COMBINATION_MULT_CHOICES = [3.0, 3.5, 4.0, 5.0, 6.0] as const;
/** Upper object distance for every chip set (cm): keeps the object needle on the rail. */
const U_MAX_CM = 68;
const COMBINATION_U_STEP_CM = 3;
const COMBINATION_U_BASE_MAX_TENTHS = 530;

function tidy(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value === 0) return 0;
  return Number(value.toPrecision(12));
}

/* ========================================================================== */
/* Bench math (shared by all four labs)                                       */
/* ========================================================================== */

/** Real image distance v = u f / (u - f). Degenerate / virtual (u <= f) -> 0. */
export function realImageDistanceCm(uCm: number, fCm: number): number {
  if (!Number.isFinite(uCm) || !Number.isFinite(fCm)) return 0;
  if (uCm <= 0 || fCm <= 0) return 0;
  const denom = uCm - fCm;
  if (!(denom > 1e-9)) return 0;
  const v = (uCm * fCm) / denom;
  return Number.isFinite(v) ? tidy(v) : 0;
}

/** Lens / mirror / combination focal length from a conjugate pair: f = u v / (u + v). */
export function focalFromReadingsCm(uCm: number, vCm: number): number {
  if (!Number.isFinite(uCm) || !Number.isFinite(vCm)) return 0;
  if (uCm <= 0 || vCm <= 0) return 0;
  const sum = uCm + vCm;
  if (!(sum > 1e-9)) return 0;
  const f = (uCm * vCm) / sum;
  return Number.isFinite(f) ? tidy(f) : 0;
}

/** Two thin lenses in contact: F = f1 f2 / (f1 + f2) (f2 signed negative for a concave lens). */
export function combinationFocalCm(f1Cm: number, f2SignedCm: number): number {
  if (!Number.isFinite(f1Cm) || !Number.isFinite(f2SignedCm)) return 0;
  if (f1Cm <= 0 || f2SignedCm === 0) return 0;
  const sum = f1Cm + f2SignedCm;
  if (Math.abs(sum) < 1e-9) return 0;
  const F = (f1Cm * f2SignedCm) / sum;
  return Number.isFinite(F) && F > 0 ? tidy(F) : 0;
}

/** Signed second focal length from the combination: f2 = f1 F / (f1 - F) (negative when F > f1). */
export function f2SignedFromCombination(f1Cm: number, FCm: number): number {
  if (!Number.isFinite(f1Cm) || !Number.isFinite(FCm)) return 0;
  if (f1Cm <= 0 || FCm <= 0) return 0;
  const denom = f1Cm - FCm;
  if (Math.abs(denom) < 1e-9) return 0;
  const f2 = (f1Cm * FCm) / denom;
  return Number.isFinite(f2) ? tidy(f2) : 0;
}

/** Magnitude of the second focal length: |f2| = f1 F / (F - f1). Zero unless F > f1. */
export function absF2FromCombination(f1Cm: number, FCm: number): number {
  if (!Number.isFinite(f1Cm) || !Number.isFinite(FCm)) return 0;
  if (f1Cm <= 0 || FCm <= 0) return 0;
  const denom = FCm - f1Cm;
  if (!(denom > 1e-9)) return 0;
  const f2 = (f1Cm * FCm) / denom;
  return Number.isFinite(f2) ? tidy(f2) : 0;
}

/** Refractive index of the liquid lens from its radius R and |f2|: n = 1 + R / |f2|. */
export function liquidRefractiveIndex(RCm: number, absF2Cm: number): number {
  if (!Number.isFinite(RCm) || !Number.isFinite(absF2Cm)) return 0;
  if (RCm <= 0 || absF2Cm <= 0) return 0;
  const n = 1 + RCm / absF2Cm;
  return Number.isFinite(n) ? tidy(n) : 0;
}

/** Snaps a requested rail position (cm) onto the 0.1 cm grid inside [min, max]. */
export function clampRailCm(requested: number, min: number, max: number): number {
  const lo = Number.isFinite(min) ? min : 0;
  const hi = Number.isFinite(max) ? Math.max(lo, max) : lo;
  if (!Number.isFinite(requested)) return tidy(lo) === 0 ? 0 : tidy(lo);
  const snapped = Math.round(requested * 10) / 10;
  const clamped = Math.min(hi, Math.max(lo, snapped));
  return clamped === 0 ? 0 : tidy(clamped);
}

/**
 * Displayed RELATIVE parallax shift (mm) between the parked image needle and the image.
 * Zero straight on (eye 0 deg: parallax is invisible) and proportional to (imagePark - vTrue)
 * times sin(|eye|); it changes sign across the true image position and vanishes exactly there.
 */
export function obParallaxGapMm(imageParkCm: number, vTrueCm: number, eyeDeg: number): number {
  if (!Number.isFinite(imageParkCm) || !Number.isFinite(vTrueCm) || !Number.isFinite(eyeDeg)) {
    return 0;
  }
  const eye = clampEyeDeg(eyeDeg);
  if (eye === 0) return 0;
  const sin = Math.sin((Math.abs(eye) * Math.PI) / 180);
  const raw = (imageParkCm - vTrueCm) * 10 * sin;
  if (!Number.isFinite(raw)) return 0;
  const capped = Math.max(-OB_PARALLAX_CAP_MM, Math.min(OB_PARALLAX_CAP_MM, raw));
  const cleaned = tidy(capped);
  return cleaned === 0 ? 0 : cleaned;
}

/* ========================================================================== */
/* Spec tables & seeded generation                                             */
/* ========================================================================== */

export interface ObChip {
  /** 1-based trial number (matches the Trial 1..6 chip). */
  chip: number;
  /** Object distance u from the element stand (cm, 0.1 grid). */
  uCm: number;
  /** True image distance v from the element stand (cm). */
  vCm: number;
}

export interface ConvexSpec {
  fCm: number;
  chips: readonly ObChip[];
}

export interface MirrorSpec {
  fCm: number;
  chips: readonly ObChip[];
}

export interface ConcaveSpec {
  f1Cm: number;
  f2SignedCm: number;
  FCm: number;
  chips: readonly ObChip[];
}

export interface LiquidSpec {
  f1Cm: number;
  RCm: number;
  f2SignedCm: number;
  FCm: number;
  n: number;
  chips: readonly ObChip[];
}

function chipsFromObjects(us: readonly number[], focusCm: number): ObChip[] {
  return us.map((uCm, index) => ({
    chip: index + 1,
    uCm: tidy(uCm),
    vCm: realImageDistanceCm(uCm, focusCm),
  }));
}

/** Guided convex benchmark: f = 20.0 cm, conjugate pairs 28<->70, 30<->60, 40<->40, ... */
export const LEARN_CONVEX: ConvexSpec = {
  fCm: 20,
  chips: [
    { chip: 1, uCm: 28, vCm: 70 },
    { chip: 2, uCm: 30, vCm: 60 },
    { chip: 3, uCm: 40, vCm: 40 },
    { chip: 4, uCm: 45, vCm: 36 },
    { chip: 5, uCm: 60, vCm: 30 },
    { chip: 6, uCm: 70, vCm: 28 },
  ],
};

/** Guided mirror benchmark: f = 15.0 cm, chip 2 sits exactly at the u = v = 2f crossing. */
export const LEARN_MIRROR: MirrorSpec = {
  fCm: 15,
  chips: [
    { chip: 1, uCm: 25, vCm: 37.5 },
    { chip: 2, uCm: 30, vCm: 30 },
    { chip: 3, uCm: 35, vCm: 26.25 },
    { chip: 4, uCm: 40, vCm: 24 },
    { chip: 5, uCm: 45, vCm: 22.5 },
    { chip: 6, uCm: 60, vCm: 20 },
  ],
};

/** Guided concave-lens benchmark: f1 = 20.0 cm, f2 = -60.0 cm, combination F = 30.0 cm. */
export const LEARN_CONCAVE: ConcaveSpec = {
  f1Cm: 20,
  f2SignedCm: -60,
  FCm: 30,
  chips: [
    { chip: 1, uCm: 50, vCm: 75 },
    { chip: 2, uCm: 52.5, vCm: 70 },
    { chip: 3, uCm: 54, vCm: 67.5 },
    { chip: 4, uCm: 55, vCm: 66 },
    { chip: 5, uCm: 60, vCm: 60 },
    { chip: 6, uCm: 70, vCm: 52.5 },
  ],
};

/** Guided liquid-lens benchmark: f1 = 20.0 cm, R = 18.0 cm, n = 1.300, F = 30.0 cm. */
export const LEARN_LIQUID: LiquidSpec = {
  f1Cm: 20,
  RCm: 18,
  f2SignedCm: -60,
  FCm: 30,
  n: 1.3,
  chips: [
    { chip: 1, uCm: 50, vCm: 75 },
    { chip: 2, uCm: 52.5, vCm: 70 },
    { chip: 3, uCm: 54, vCm: 67.5 },
    { chip: 4, uCm: 55, vCm: 66 },
    { chip: 5, uCm: 60, vCm: 60 },
    { chip: 6, uCm: 70, vCm: 52.5 },
  ],
};

/**
 * Draws f (tenths) and the chip object distances for the conjugate-pair benches.
 * Object distances ascend by uStep (3 or 5 cm) from uBase in [f + 15, min(f + 25, 68 - 5 uStep)],
 * so u > f always (a real image exists) and the largest u stays at or below 68 cm.
 */
function drawConjugateChips(
  rng: () => number,
  fMinTenths: number,
  fMaxTenths: number,
): { fCm: number; objUs: number[] } {
  const fTenths = randomInt(rng, fMinTenths, fMaxTenths);
  const uStep = pickOne(rng, U_STEP_CHOICES);
  const loTenths = fTenths + 150;
  const hiTenths = Math.min(fTenths + 250, U_MAX_CM * 10 - 50 * uStep);
  const uBaseTenths = randomInt(rng, loTenths, hiTenths);
  const objUs: number[] = [];
  for (let k = 0; k < TRIAL_COUNT; k += 1) {
    objUs.push((uBaseTenths + 10 * k * uStep) / 10);
  }
  return { fCm: fTenths / 10, objUs };
}

/**
 * Deterministic seeded convex-lens exam. RNG order: f -> uStep -> uBase.
 * f in [15.0, 25.0] cm; chips ascend by 3 or 5 cm with v = u f/(u - f) <= 66.7 cm
 * (imgPos <= 136.7 < 150: every chip parks on-rail by construction).
 */
export function generateConvexSpec(seed: number, mode: ExamMode): ConvexSpec {
  if (mode !== 'exam') return LEARN_CONVEX;
  const rng = mulberry32(seed || 1);
  const drawn = drawConjugateChips(rng, CONVEX_F_MIN_TENTHS, CONVEX_F_MAX_TENTHS);
  return { fCm: drawn.fCm, chips: chipsFromObjects(drawn.objUs, drawn.fCm) };
}

/**
 * Deterministic seeded concave-mirror exam. RNG order: f -> uStep -> uBase.
 * f in [12.0, 22.0] cm; v <= 54.3 cm (imgPos >= 85.7 cm, both needles in front of 140.0 cm).
 */
export function generateMirrorSpec(seed: number, mode: ExamMode): MirrorSpec {
  if (mode !== 'exam') return LEARN_MIRROR;
  const rng = mulberry32(seed || 1);
  const drawn = drawConjugateChips(rng, MIRROR_F_MIN_TENTHS, MIRROR_F_MAX_TENTHS);
  return { fCm: drawn.fCm, chips: chipsFromObjects(drawn.objUs, drawn.fCm) };
}

/**
 * Combination chip objects for a given F: uBase sits on the 0.5 cm grid above
 * 80 F/(80 - F) + 0.5 cm and at most 53.0 cm, step 3 cm, so v = u F/(u - F) <= 80 cm
 * (imgPos <= 150 with the 0.5 cm end margin; worst F = 30, uBase = 48.5 -> v = 78.6).
 */
function drawCombinationChips(rng: () => number, FCm: number): number[] {
  const thresholdTenths = (800 * FCm) / (80 - FCm);
  const gridTenths = Math.ceil(thresholdTenths / 5 - 1e-9) * 5;
  const loTenths = gridTenths + 5;
  const uBaseTenths = randomInt(rng, loTenths, COMBINATION_U_BASE_MAX_TENTHS);
  const objUs: number[] = [];
  for (let k = 0; k < TRIAL_COUNT; k += 1) {
    objUs.push((uBaseTenths + 10 * COMBINATION_U_STEP_CM * k) / 10);
  }
  return objUs;
}

/**
 * Deterministic seeded concave-lens exam. RNG order: f1 -> mult -> uBase.
 * f1 in [15.0, 20.0] cm, mult in {3, 3.5, 4, 5, 6} -> |f2| in [45, 120] cm,
 * F = f1/(1 - 1/mult) in [1.2 f1, 1.5 f1] subset of [18, 30] cm.
 */
export function generateConcaveSpec(seed: number, mode: ExamMode): ConcaveSpec {
  if (mode !== 'exam') return LEARN_CONCAVE;
  const rng = mulberry32(seed || 1);
  const f1Tenths = randomInt(rng, CONCAVE_F1_MIN_TENTHS, CONCAVE_F1_MAX_TENTHS);
  const mult = pickOne(rng, COMBINATION_MULT_CHOICES);
  const f1Cm = f1Tenths / 10;
  const absF2 = tidy(f1Cm * mult);
  const f2SignedCm = tidy(-absF2);
  const FCm = combinationFocalCm(f1Cm, f2SignedCm);
  const objUs = drawCombinationChips(rng, FCm);
  return { f1Cm, f2SignedCm, FCm, chips: chipsFromObjects(objUs, FCm) };
}

/**
 * Deterministic seeded liquid-lens exam. RNG order: f1 -> mult -> R -> uBase.
 * R (spherometer) in [12.0, 24.0] cm -> n = 1 + R/|f2| in [1.10, 1 + 24/45] (~1.533).
 */
export function generateLiquidSpec(seed: number, mode: ExamMode): LiquidSpec {
  if (mode !== 'exam') return LEARN_LIQUID;
  const rng = mulberry32(seed || 1);
  const f1Tenths = randomInt(rng, CONCAVE_F1_MIN_TENTHS, CONCAVE_F1_MAX_TENTHS);
  const mult = pickOne(rng, COMBINATION_MULT_CHOICES);
  const rTenths = randomInt(rng, CONCAVE_R_MIN_TENTHS, CONCAVE_R_MAX_TENTHS);
  const f1Cm = f1Tenths / 10;
  const RCm = rTenths / 10;
  const absF2 = tidy(f1Cm * mult);
  const f2SignedCm = tidy(-absF2);
  const FCm = combinationFocalCm(f1Cm, f2SignedCm);
  const n = liquidRefractiveIndex(RCm, absF2);
  const objUs = drawCombinationChips(rng, FCm);
  return { f1Cm, RCm, f2SignedCm, FCm, n, chips: chipsFromObjects(objUs, FCm) };
}

/* ========================================================================== */
/* Seeded mess-up streams (dormant — clean bench locked permanently)           */
/* ========================================================================== */

/** Signed bench index correction in +/-[0.1, 0.2] cm when enabled, 0 when OFF. */
export function computeIndexCorrectionCm(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ OB_ZERO_XOR) >>> 0);
  const tenths = randomInt(rng, 1, 2);
  const sign = rng() < 0.5 ? -1 : 1;
  const value = tidy((sign * tenths) / 10);
  return value === 0 ? 0 : value;
}

/** Initial eye-level angle (non-zero when the dormant parallax flag is ON, 0 when OFF). */
export function initialEyeOffsetDeg(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ OB_PARALLAX_XOR) >>> 0);
  const magnitude = randomInt(rng, 10, 16);
  return rng() < 0.5 ? -magnitude : magnitude;
}

/** Clamps the eye-level angle into [-20, +20] degrees. */
export function clampEyeDeg(angleDeg: number): number {
  if (!Number.isFinite(angleDeg)) return 0;
  const clamped = Math.min(OB_EYE_MAX_DEG, Math.max(-OB_EYE_MAX_DEG, Math.round(angleDeg)));
  return clamped === 0 ? 0 : clamped;
}

/* ========================================================================== */
/* Parsing (self-contained local copies of the house parser pattern)           */
/* ========================================================================== */

/** Parses a typed length cell into centimetres (cm is native; m converts). */
export function parseReadingInUnit(raw: string, expected: 'cm' | 'm' = 'cm'): number | null {
  if (typeof raw !== 'string') return null;
  const parsed = parseMeasurement(raw);
  if (!parsed) return null;
  if (parsed.unit === null) {
    return parsed.unknownUnit ? null : parsed.value;
  }
  return convertUnit(parsed.value, parsed.unit, expected);
}

const OB_SCI_NUMBER_PATTERN = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/;

/** Parses a cm⁻¹ cell against its fixed label (bare number or a cm⁻¹ / 1/cm alias). */
export function parseReciprocalCmInput(raw: string): number | null {
  const text = typeof raw === 'string' ? raw.trim().replace(/\u2212/g, '-') : '';
  if (!text) return null;
  const match = OB_SCI_NUMBER_PATTERN.exec(text);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return null;
  const tail = (match[2] ?? '').trim();
  if (tail === '') return numeric;
  const compact = tail.toLowerCase().replace(/\s+/g, '').replace(/[·•]/g, '');
  if (
    compact === 'cm⁻¹' ||
    compact === 'cm^-1' ||
    compact === 'cm-1' ||
    compact === '1/cm' ||
    compact === '/cm' ||
    compact === 'percm'
  ) {
    return numeric;
  }
  return null;
}

/** Parses a dimensionless answer: a bare number, optional leading sign, no unit tail. */
export function parseDimensionlessInput(raw: string): number | null {
  const text = typeof raw === 'string' ? raw.trim().replace(/\u2212/g, '-') : '';
  if (!text) return null;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/** Parses the bench index-correction entry (cm native, bare number allowed). */
export function parseIndexInput(raw: string): number | null {
  return parseReadingInUnit(raw, 'cm');
}

/* ========================================================================== */
/* Verify-option shuffles                                                      */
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

export const CL_ARRANGEMENT_IDS = [
  'cl-correct',
  'cl-image-wrong-side',
  'cl-object-inside-f',
] as const;
export type ClArrangementId = (typeof CL_ARRANGEMENT_IDS)[number];

export const MIR_ARRANGEMENT_IDS = [
  'mir-correct',
  'mir-needle-behind',
  'mir-mirror-backwards',
] as const;
export type MirArrangementId = (typeof MIR_ARRANGEMENT_IDS)[number];

export const CCL_ARRANGEMENT_IDS = [
  'ccl-correct',
  'ccl-lenses-gap',
  'ccl-concave-alone',
] as const;
export type CclArrangementId = (typeof CCL_ARRANGEMENT_IDS)[number];

export const LL_ARRANGEMENT_IDS = [
  'll-correct',
  'll-drop-dome',
  'll-mirror-tilted',
] as const;
export type LlArrangementId = (typeof LL_ARRANGEMENT_IDS)[number];

/** Seeded display order of the 3 convex-lens arrangement options. */
export function clArrangementOrder(seed: number): ClArrangementId[] {
  const rng = mulberry32((seed ^ CL_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, CL_ARRANGEMENT_IDS);
}

/** Seeded display order of the 3 concave-mirror arrangement options. */
export function mirArrangementOrder(seed: number): MirArrangementId[] {
  const rng = mulberry32((seed ^ MIR_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, MIR_ARRANGEMENT_IDS);
}

/** Seeded display order of the 3 concave-lens arrangement options. */
export function cclArrangementOrder(seed: number): CclArrangementId[] {
  const rng = mulberry32((seed ^ CCL_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, CCL_ARRANGEMENT_IDS);
}

/** Seeded display order of the 3 liquid-lens arrangement options. */
export function llArrangementOrder(seed: number): LlArrangementId[] {
  const rng = mulberry32((seed ^ LL_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, LL_ARRANGEMENT_IDS);
}

/* ========================================================================== */
/* Viva pools                                                                  */
/* ========================================================================== */

export interface OpticalBenchVivaPrompt {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

export const CL_VIVA_POOL: readonly OpticalBenchVivaPrompt[] = [
  {
    id: 'cl-v1',
    question: 'Why is the image needle adjusted for no parallax?',
    options: [
      'only when the needle and the image coincide does their relative shift vanish at every eye position — the needle then marks the true image position',
      'to magnify the image',
      'to protect the lens',
      'because the bench must stay level',
    ],
    correctIndex: 0,
    explanation:
      'The image needle and the image move together as the eye swings only when they coincide; when their relative shift vanishes at every eye angle the needle sits exactly at the image.',
  },
  {
    id: 'cl-v2',
    question: 'u = 30.0 cm and v = 60.0 cm. The focal length is',
    options: ['20 cm', '45 cm', '10 cm', '90 cm'],
    correctIndex: 0,
    explanation: 'f = uv/(u + v) = 30 × 60 / 90 = 20 cm.',
  },
  {
    id: 'cl-v3',
    question: 'On the 1/v-against-1/u graph the intercepts on both axes are equal because',
    options: [
      'both equal 1/f — the line 1/v = 1/f − 1/u cuts each axis at 1/f',
      'u and v are always equal',
      'the slope is 1',
      'the bench index correction cancels',
    ],
    correctIndex: 0,
    explanation:
      '1/v = 1/f − 1/u has slope −1: setting 1/u = 0 gives the y-intercept 1/f, and setting 1/v = 0 gives the x-intercept 1/f too.',
  },
  {
    id: 'cl-v4',
    question: 'Why should the object needle stay beyond the rough focal length?',
    options: [
      'inside f a convex lens forms only a virtual image — no real image exists for the needle to catch',
      'the lens overheats',
      'parallax becomes infinite',
      'the scale cannot read it',
    ],
    correctIndex: 0,
    explanation:
      'For u < f a convex lens forms a virtual image on the same side as the object, so no image needle can be matched against it; beyond f the image is real.',
  },
];

export const MIR_VIVA_POOL: readonly OpticalBenchVivaPrompt[] = [
  {
    id: 'mir-v1',
    question: 'Where do the object and image needles sit for a concave mirror?',
    options: [
      'both in front of the mirror, on the same side, with u and v measured from the pole',
      'on opposite sides of the mirror',
      'behind the mirror',
      'one on the mirror itself',
    ],
    correctIndex: 0,
    explanation:
      'A concave mirror forms a real inverted image in front of it, on the same side as the object; both needles stand before the mirror and u, v are measured from the pole.',
  },
  {
    id: 'mir-v2',
    question: 'u = 40.0 cm, v = 24.0 cm. f is',
    options: ['15 cm', '30 cm', '64 cm', '10 cm'],
    correctIndex: 0,
    explanation: 'f = uv/(u + v) = 40 × 24 / 64 = 15 cm.',
  },
  {
    id: 'mir-v3',
    question:
      'At the crossing point of the u–v curve, u = v = 2f. For f = 15 cm the crossing sits at',
    options: ['30 cm', '15 cm', '45 cm', '7.5 cm'],
    correctIndex: 0,
    explanation: 'Setting u = v in 1/f = 1/u + 1/v gives 1/f = 2/u, so u = v = 2f = 30 cm.',
  },
  {
    id: 'mir-v4',
    question: 'A distant object gives a sharp image at 15.2 cm. Why is this only a rough f?',
    options: [
      'the object is far but not at infinity, and the screen reading carries a full least count — the u–v table fixes f precisely',
      'mirrors never form distant images',
      'the distant object changes f',
      'the bench index correction doubles it',
    ],
    correctIndex: 0,
    explanation:
      'As u → ∞ the mirror formula gives v → f, so the screen distance is only an approximation; the u–v table determines f precisely.',
  },
];

export const CCL_VIVA_POOL: readonly OpticalBenchVivaPrompt[] = [
  {
    id: 'ccl-v1',
    question: 'Why must a concave lens be measured with a convex lens in contact?',
    options: [
      'a concave lens alone forms only virtual images, so no real image exists to hunt — the combination does form one',
      'to double the power',
      'because concave glass is opaque',
      'to remove the index correction',
    ],
    correctIndex: 0,
    explanation:
      'A concave lens diverges light and always forms a virtual image, which no needle can catch; adding a stronger convex lens in contact makes the combination convergent so a real image exists.',
  },
  {
    id: 'ccl-v2',
    question: 'f₁ = 20.0 cm and the combination F = 30.0 cm. f₂ is',
    options: ['−60 cm', '+60 cm', '50 cm', '12 cm'],
    correctIndex: 0,
    explanation: 'f₂ = f₁F/(f₁ − F) = 20 × 30 / (20 − 30) = −60 cm.',
  },
  {
    id: 'ccl-v3',
    question: 'Why does the out-of-contact method use a different relation?',
    options: [
      'separated lenses lose the simple power sum — 1/F = 1/f₁ + 1/f₂ − d/(f₁ f₂)',
      'the concave lens flips sign when moved',
      'd simply adds to F',
      'contact damages the lenses',
    ],
    correctIndex: 0,
    explanation:
      'With separation d the two thin lenses no longer share the same ray height, so the transfer relation 1/F = 1/f₁ + 1/f₂ − d/(f₁ f₂) replaces the simple sum.',
  },
  {
    id: 'ccl-v4',
    question:
      "The combination's image needle sits FARTHER than the convex lens's own image would. This tells you",
    options: [
      'the concave lens reduced the power, so F exceeds f₁ and f₂ is negative',
      'the object moved',
      'the bench index drifted',
      'the image is virtual',
    ],
    correctIndex: 0,
    explanation:
      'A longer image distance means a weaker combination: F > f₁, which by f₂ = f₁F/(f₁ − F) requires a negative f₂ — a diverging concave lens.',
  },
];

export const LL_VIVA_POOL: readonly OpticalBenchVivaPrompt[] = [
  {
    id: 'll-v1',
    question: 'The liquid lens formed between the convex surface and the flat mirror is',
    options: [
      'plano-concave — thinnest at the centre, so it diverges and F exceeds f₁',
      'plano-convex like the glass lens',
      'a parallel film with no power',
      'a cylinder',
    ],
    correctIndex: 0,
    explanation:
      'The drop is thinnest at the centre and thickest at the edges between the lens surface and the flat mirror — a plano-concave, diverging liquid lens, so the combination is weaker and F > f₁.',
  },
  {
    id: 'll-v2',
    question: 'f₁ = 20.0, F = 30.0, R = 18.0 cm. n is',
    options: ['1.3', '1.6', '0.7', '2.5'],
    correctIndex: 0,
    explanation: 'f₂ = f₁F/(f₁ − F) = −60 cm, so n = 1 + R/|f₂| = 1 + 18/60 = 1.3.',
  },
  {
    id: 'll-v3',
    question: 'Why does n = 1 + R/f₂ use the MAGNITUDE of f₂?',
    options: [
      'f₂ from f₁F/(f₁ − F) is negative for a diverging liquid lens; the lensmaker magnitude form gives |f₂| = R/(n − 1)',
      'R is also negative',
      'the sign cancels in the ratio',
      'water has no sign',
    ],
    correctIndex: 0,
    explanation:
      'The liquid lens diverges, so the signed f₂ is negative; the lensmaker form for its magnitude is |f₂| = R/(n − 1), which rearranges to n = 1 + R/|f₂|.',
  },
  {
    id: 'll-v4',
    question: 'Why is R measured with a spherometer beforehand?',
    options: [
      "the liquid's curved face copies the lens surface, so its radius is the spherometer-measured R of that surface",
      "R is the liquid drop's own radius",
      "the mirror's curvature",
      'the bench length',
    ],
    correctIndex: 0,
    explanation:
      'One face of the liquid lens is flat (the mirror face) and the other copies the convex lens surface, so its radius of curvature is that surface radius measured with the spherometer.',
  },
];

function pickShuffledPrompt(
  pool: readonly OpticalBenchVivaPrompt[],
  salt: number,
  seed: number,
): OpticalBenchVivaPrompt {
  const rng = mulberry32((seed ^ salt) >>> 0);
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

/** Deterministic seeded convex-lens viva pick + option shuffle (correctIndex follows the shuffle). */
export function pickConvexViva(seed: number): OpticalBenchVivaPrompt {
  return pickShuffledPrompt(CL_VIVA_POOL, CL_VIVA_XOR, seed);
}

/** Deterministic seeded concave-mirror viva pick + option shuffle. */
export function pickMirrorViva(seed: number): OpticalBenchVivaPrompt {
  return pickShuffledPrompt(MIR_VIVA_POOL, MIR_VIVA_XOR, seed);
}

/** Deterministic seeded concave-lens viva pick + option shuffle. */
export function pickConcaveViva(seed: number): OpticalBenchVivaPrompt {
  return pickShuffledPrompt(CCL_VIVA_POOL, CCL_VIVA_XOR, seed);
}

/** Deterministic seeded liquid-lens viva pick + option shuffle. */
export function pickLiquidViva(seed: number): OpticalBenchVivaPrompt {
  return pickShuffledPrompt(LL_VIVA_POOL, LL_VIVA_XOR, seed);
}

/* ========================================================================== */
/* Grading helpers                                                             */
/* ========================================================================== */

const UNIT_ERROR_STATUSES = new Set(['missing-unit', 'unsupported-unit', 'unit-mismatch']);

/** Captured bench truth for one logged row (the TrackedRow pattern). */
export interface ObRowTruth {
  /** Object distance u at the instant of logging (cm). */
  uCm: number;
  /** True image distance v at logging (cm). */
  vCm: number;
  /** Where the student had parked the image needle at logging, measured as v (cm). */
  imageParkCm: number;
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function rowSlotOf(row: { trialSlot?: unknown } | null | undefined, index: number, used: Set<number>): number | null {
  const raw = row ? row.trialSlot : undefined;
  const slot = typeof raw === 'number' && Number.isFinite(raw) ? Math.trunc(raw) : NaN;
  const valid =
    Number.isFinite(slot) &&
    slot >= 1 &&
    slot <= TRIAL_COUNT &&
    index < TRIAL_COUNT &&
    !used.has(slot);
  return valid ? slot : null;
}

function truthTriple(truth: ObRowTruth | undefined): {
  u: number | null;
  v: number | null;
  park: number | null;
} {
  const u = truth ? finiteOrNull(truth.uCm) : null;
  const v = truth ? finiteOrNull(truth.vCm) : null;
  const park = truth ? finiteOrNull(truth.imageParkCm) : null;
  return {
    u: u !== null && u > 0 ? u : null,
    v: v !== null && v > 0 ? v : null,
    park,
  };
}

function isValidCmCheck(
  raw: unknown,
  value: number,
  relativeTolerance: number,
): { state: 'ok' | 'wrong' | 'unit-error' | 'empty' | 'invalid' } {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return { state: 'empty' };
  const check = checkMeasurement(trimmed, { value, unit: 'cm', relativeTolerance });
  if (UNIT_ERROR_STATUSES.has(check.status)) return { state: 'unit-error' };
  if (check.status === 'ok') return { state: 'ok' };
  if (check.status === 'invalid') return { state: 'invalid' };
  return { state: 'wrong' };
}

interface LinePoint {
  x: number;
  y: number;
}

/** Ordinary least squares over >= 2 finite points with a non-zero x spread; null otherwise. */
function fitLine(points: readonly LinePoint[]): { slope: number; intercept: number } | null {
  if (!Array.isArray(points) || points.length < 2) return null;
  const xs: number[] = [];
  const ys: number[] = [];
  for (const point of points) {
    if (point && Number.isFinite(point.x) && Number.isFinite(point.y)) {
      xs.push(point.x);
      ys.push(point.y);
    }
  }
  const n = xs.length;
  if (n < 2) return null;
  let meanX = 0;
  let meanY = 0;
  for (let i = 0; i < n; i += 1) {
    meanX += xs[i];
    meanY += ys[i];
  }
  meanX /= n;
  meanY /= n;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - meanX;
    sxx += dx * dx;
    sxy += dx * (ys[i] - meanY);
  }
  if (!(sxx > 0) || !Number.isFinite(sxx)) return null;
  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  if (!Number.isFinite(slope) || !Number.isFinite(intercept)) return null;
  return { slope, intercept };
}

/* ========================================================================== */
/* 18-mark DHSE grading — Convex lens (phy-b-05)                               */
/* ========================================================================== */

export interface ConvexFormulaChecks {
  inverseLens: boolean;
  focalMagnitude: boolean;
  magnificationFormula: boolean;
  invGraphIntercept: boolean;
  noParallaxPrinciple: boolean;
}

export interface ConvexAttemptRow {
  trialSlot: number;
  uRaw: string;
  vRaw: string;
  invURaw: string;
  invVRaw: string;
}

export interface ConvexRowVerdict {
  trialSlot: number;
  reused: boolean;
  uOk: boolean;
  vOk: boolean;
  invUOk: boolean;
  invVOk: boolean;
  parkedOk: boolean;
  ok: boolean;
}

export interface ConvexAttemptInput {
  spec: ConvexSpec;
  trueIndexCorrectionCm: number;
  formulaFlags: ConvexFormulaChecks;
  arrangementVerified: boolean;
  enteredIndexCorrectionCm: number | null;
  rows: readonly ConvexAttemptRow[];
  truths: readonly ObRowTruth[];
  /** Mean focal length with its unit, e.g. "20.00 cm". */
  meanF: string;
  /** Focal length from the 1/v-against-1/u graph intercept, e.g. "20.4 cm". */
  graphF: string;
  /** Magnification m = v/u for Trial 1 against the dimensionless label, e.g. "2.50". */
  magnification: string;
  vivaCorrect: boolean;
}

export interface ConvexGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: ConvexRowVerdict[];
  trueValues: { fCm: number; invFCm: number };
}

/** Focal length from the student's own plotted (1/u, 1/v) cells: f = 1 / intercept. */
function convexOwnGraphF(rows: readonly ConvexAttemptRow[]): number | null {
  const points: LinePoint[] = [];
  for (const row of rows) {
    if (!row) continue;
    const x = parseReciprocalCmInput(row.invURaw);
    const y = parseReciprocalCmInput(row.invVRaw);
    if (x !== null && y !== null && x > 0) points.push({ x, y });
  }
  const fit = fitLine(points);
  if (!fit || !(fit.intercept > 1e-9)) return null;
  const f = 1 / fit.intercept;
  return Number.isFinite(f) && f > 0 ? tidy(f) : null;
}

/** Magnification m = v/u for Trial 1 from the student's own u and v cells. */
function convexOwnMagnification(rows: readonly ConvexAttemptRow[]): number | null {
  const ordered = [...rows].sort((a, b) => {
    const aTrial1 = a && a.trialSlot === 1 ? 0 : 1;
    const bTrial1 = b && b.trialSlot === 1 ? 0 : 1;
    return aTrial1 - bTrial1;
  });
  for (const row of ordered) {
    if (!row) continue;
    const u = parseReadingInUnit(row.uRaw, 'cm');
    const v = parseReadingInUnit(row.vRaw, 'cm');
    if (u !== null && v !== null && u > 0 && v > 0) {
      const m = v / u;
      if (Number.isFinite(m) && m > 0) return m;
    }
  }
  return null;
}

/**
 * Grades a convex-lens attempt against the 18-mark DHSE Physics scheme:
 *   Formula & Principle 5 (1 each) · Apparatus Setup 2 (arrangement + index correction ±0.1 cm)
 *   Performance & Observations 6 (1 per chip: u ±0.1, v ±0.1, 1/u and 1/v from own cells within
 *   1e-4, image needle parked within ±0.1 cm of the true image) · Calculation & Result 4
 *   (mean f ±2% cm 1, graph f ±5% cm 1, m dimensionless ±5% 1, all-units-valid 1) · Viva 1.
 */
export function gradeConvexAttempt(input: ConvexAttemptInput): ConvexGradeResult {
  const notes: string[] = [];
  const spec = input.spec;
  const fCm = finiteOrNull(spec?.fCm) ?? 0;

  // 1. Formula & Principle (5 marks)
  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.inverseLens === true ? 1 : 0) +
    (flags && flags.focalMagnitude === true ? 1 : 0) +
    (flags && flags.magnificationFormula === true ? 1 : 0) +
    (flags && flags.invGraphIntercept === true ? 1 : 0) +
    (flags && flags.noParallaxPrinciple === true ? 1 : 0);

  // 2. Apparatus Setup (2 marks)
  let setupMarks = input.arrangementVerified === true ? 1 : 0;
  const enteredIndex = finiteOrNull(input.enteredIndexCorrectionCm);
  const trueIndex = finiteOrNull(input.trueIndexCorrectionCm) ?? 0;
  const indexOk =
    enteredIndex !== null && Math.abs(enteredIndex - trueIndex) <= OB_INDEX_LC_CM + 1e-9;
  if (indexOk) setupMarks += 1;

  // 3. Performance & Observations (6 marks — 1 per chip, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  let parallaxPending = false;
  const usedSlots = new Set<number>();
  const rowResults: ConvexRowVerdict[] = [];
  const rows = Array.isArray(input.rows) ? input.rows : [];
  const truths = Array.isArray(input.truths) ? input.truths : [];

  rows.forEach((row, index) => {
    const slot = row ? rowSlotOf(row, index, usedSlots) : null;
    if (slot === null) {
      reusedSlot = true;
      const rawSlot = row && typeof row.trialSlot === 'number' && Number.isFinite(row.trialSlot) ? Math.trunc(row.trialSlot) : 0;
      rowResults.push({
        trialSlot: rawSlot,
        reused: true,
        uOk: false,
        vOk: false,
        invUOk: false,
        invVOk: false,
        parkedOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);
    const { u: truthU, v: truthV, park: parkCm } = truthTriple(truths[index]);
    const parsedU = parseReadingInUnit(row.uRaw, 'cm');
    const parsedV = parseReadingInUnit(row.vRaw, 'cm');
    const parsedInvU = parseReciprocalCmInput(row.invURaw);
    const parsedInvV = parseReciprocalCmInput(row.invVRaw);

    const uOk = parsedU !== null && truthU !== null && Math.abs(parsedU - truthU) <= OB_STEP_CM + 1e-9;
    const vOk = parsedV !== null && truthV !== null && Math.abs(parsedV - truthV) <= OB_STEP_CM + 1e-9;
    const invUOk =
      parsedInvU !== null &&
      parsedU !== null &&
      parsedU > 0 &&
      Math.abs(parsedInvU - 1 / parsedU) <= 1e-4 + 1e-12;
    const invVOk =
      parsedInvV !== null &&
      parsedV !== null &&
      parsedV > 0 &&
      Math.abs(parsedInvV - 1 / parsedV) <= 1e-4 + 1e-12;
    const parkedOk =
      parkCm !== null && truthV !== null && Math.abs(parkCm - truthV) <= OB_STEP_CM + 1e-9;
    const ok = uOk && vOk && invUOk && invVOk && parkedOk;
    if (ok) performanceMarks += 1;
    if (!parkedOk) parallaxPending = true;
    rowResults.push({ trialSlot: slot, reused: false, uOk, vOk, invUOk, invVOk, parkedOk, ok });
  });
  if (reusedSlot) notes.push('trial_slot_reused');
  if (parallaxPending) notes.push('parallax_not_removed');

  // 4. Calculation & Result with SI Unit (4 marks)
  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyResultEntered = false;

  // Mean focal length (unit cm, ±2%)
  {
    const check = isValidCmCheck(input.meanF, fCm, 0.02);
    if (check.state === 'empty') allUnitsValid = false;
    else {
      anyResultEntered = true;
      if (check.state === 'unit-error') {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (check.state === 'ok') calcMarks += 1;
      else if (check.state === 'invalid') allUnitsValid = false;
    }
  }

  // Focal length from the student's own graph intercept (unit cm, ±5%)
  {
    const trimmed = typeof input.graphF === 'string' ? input.graphF.trim() : '';
    if (!trimmed) allUnitsValid = false;
    else {
      anyResultEntered = true;
      const expectedGraphF = convexOwnGraphF(rows);
      const check = checkMeasurement(trimmed, {
        value: expectedGraphF !== null ? expectedGraphF : 0,
        unit: 'cm',
        relativeTolerance: 0.05,
      });
      if (UNIT_ERROR_STATUSES.has(check.status)) {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (check.status === 'ok' && expectedGraphF !== null) {
        calcMarks += 1;
      } else if (check.status === 'invalid') {
        allUnitsValid = false;
      }
    }
  }

  // Magnification m = v/u for Trial 1 (dimensionless fixed label, ±5%)
  {
    const trimmed = typeof input.magnification === 'string' ? input.magnification.trim() : '';
    if (!trimmed) allUnitsValid = false;
    else {
      anyResultEntered = true;
      const entered = parseDimensionlessInput(trimmed);
      const expectedM = convexOwnMagnification(rows);
      if (entered === null) {
        allUnitsValid = false;
      } else if (
        expectedM !== null &&
        expectedM > 0 &&
        Math.abs(entered - expectedM) <= 0.05 * expectedM + 1e-12
      ) {
        calcMarks += 1;
      }
    }
  }

  if (missingAnyUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) calcMarks += 1;

  // 5. Viva (1 mark)
  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Arrangement verified and the bench index correction is within ±0.1 cm.'
      : !input.arrangementVerified && !indexOk
        ? 'Tap the correct bench arrangement and record the bench index correction.'
        : !input.arrangementVerified
          ? 'Index correction matches; tap the arrangement with the object needle left of the lens, the lens stand at 70.0 cm and the image needle right.'
          : 'Arrangement verified; re-check the bench index correction.';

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
          ? 'All lens, magnification, graph-intercept and no-parallax statements confirmed.'
          : 'Confirm the lens formula, f = uv/(u + v), m = v/u, the graph intercept and the no-parallax principle for the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows match u and v within ±0.1 cm, with 1/u and 1/v consistent and the image needle at no parallax.'
          : performanceMarks +
            ' of 6 trial rows matched the bench within ±0.1 cm with consistent reciprocals and the image needle parked at no parallax.',
      calculation:
        calcMarks === 4
          ? 'Mean f, graph f and m = v/u all within tolerance with valid units.'
          : missingAnyUnit
            ? 'Check units (cm for mean f and graph f; m is dimensionless) and re-verify the substitutions.'
            : 'Check mean f (±2%), f from the graph intercept (±5%) and m = v/u for Trial 1 (±5%).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: { fCm, invFCm: fCm > 0 ? tidy(1 / fCm) : 0 },
  };
}

/* ========================================================================== */
/* 18-mark DHSE grading — Concave mirror (phy-b-06)                            */
/* ========================================================================== */

export interface MirrorFormulaChecks {
  mirrorFormula: boolean;
  focalMagnitude: boolean;
  distantObject: boolean;
  crossing2f: boolean;
  noParallaxPrinciple: boolean;
}

export interface MirrorAttemptRow {
  trialSlot: number;
  uRaw: string;
  vRaw: string;
  focalRaw: string;
}

export interface MirrorRowVerdict {
  trialSlot: number;
  reused: boolean;
  uOk: boolean;
  vOk: boolean;
  focalOk: boolean;
  parkedOk: boolean;
  ok: boolean;
}

export interface MirrorAttemptInput {
  spec: MirrorSpec;
  trueIndexCorrectionCm: number;
  formulaFlags: MirrorFormulaChecks;
  arrangementVerified: boolean;
  enteredIndexCorrectionCm: number | null;
  rows: readonly MirrorAttemptRow[];
  truths: readonly ObRowTruth[];
  /** Mean focal length with its unit, weighted 2 marks, e.g. "15.00 cm". */
  meanF: string;
  /** Focal length from the u–v curve crossing, e.g. "15.0 cm". */
  graphF: string;
  vivaCorrect: boolean;
}

export interface MirrorGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: MirrorRowVerdict[];
  trueValues: { fCm: number };
}

/** Crossing-based f from the student's own (u, v) points: u = v = 2f there, so f = mean(uv/(u+v)). */
function mirrorOwnCrossingF(rows: readonly MirrorAttemptRow[]): number | null {
  let count = 0;
  let sum = 0;
  for (const row of rows) {
    if (!row) continue;
    const u = parseReadingInUnit(row.uRaw, 'cm');
    const v = parseReadingInUnit(row.vRaw, 'cm');
    if (u !== null && v !== null && u > 0 && v > 0) {
      const f = focalFromReadingsCm(u, v);
      if (f > 0) {
        sum += f;
        count += 1;
      }
    }
  }
  if (count === 0) return null;
  const mean = sum / count;
  return Number.isFinite(mean) && mean > 0 ? tidy(mean) : null;
}

/**
 * Grades a concave-mirror attempt against the 18-mark DHSE Physics scheme:
 *   Formula & Principle 5 · Apparatus Setup 2 · Performance & Observations 6
 *   (u ±0.1, v ±0.1, focal self-consistent with own u/v cells ±5%, image needle parked ±0.1)
 *   · Calculation & Result 4 (mean f ±2% cm weighted 2, graph-crossing f ±5% cm 1,
 *   all-units-valid 1) · Viva 1.
 */
export function gradeMirrorAttempt(input: MirrorAttemptInput): MirrorGradeResult {
  const notes: string[] = [];
  const spec = input.spec;
  const fCm = finiteOrNull(spec?.fCm) ?? 0;

  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.mirrorFormula === true ? 1 : 0) +
    (flags && flags.focalMagnitude === true ? 1 : 0) +
    (flags && flags.distantObject === true ? 1 : 0) +
    (flags && flags.crossing2f === true ? 1 : 0) +
    (flags && flags.noParallaxPrinciple === true ? 1 : 0);

  let setupMarks = input.arrangementVerified === true ? 1 : 0;
  const enteredIndex = finiteOrNull(input.enteredIndexCorrectionCm);
  const trueIndex = finiteOrNull(input.trueIndexCorrectionCm) ?? 0;
  const indexOk =
    enteredIndex !== null && Math.abs(enteredIndex - trueIndex) <= OB_INDEX_LC_CM + 1e-9;
  if (indexOk) setupMarks += 1;

  let performanceMarks = 0;
  let reusedSlot = false;
  let parallaxPending = false;
  const usedSlots = new Set<number>();
  const rowResults: MirrorRowVerdict[] = [];
  const rows = Array.isArray(input.rows) ? input.rows : [];
  const truths = Array.isArray(input.truths) ? input.truths : [];

  rows.forEach((row, index) => {
    const slot = row ? rowSlotOf(row, index, usedSlots) : null;
    if (slot === null) {
      reusedSlot = true;
      const rawSlot = row && typeof row.trialSlot === 'number' && Number.isFinite(row.trialSlot) ? Math.trunc(row.trialSlot) : 0;
      rowResults.push({
        trialSlot: rawSlot,
        reused: true,
        uOk: false,
        vOk: false,
        focalOk: false,
        parkedOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);
    const { u: truthU, v: truthV, park: parkCm } = truthTriple(truths[index]);
    const parsedU = parseReadingInUnit(row.uRaw, 'cm');
    const parsedV = parseReadingInUnit(row.vRaw, 'cm');
    const parsedF = parseReadingInUnit(row.focalRaw, 'cm');

    const uOk = parsedU !== null && truthU !== null && Math.abs(parsedU - truthU) <= OB_STEP_CM + 1e-9;
    const vOk = parsedV !== null && truthV !== null && Math.abs(parsedV - truthV) <= OB_STEP_CM + 1e-9;
    const expectedF =
      parsedU !== null && parsedV !== null ? focalFromReadingsCm(parsedU, parsedV) : 0;
    const focalOk =
      parsedF !== null &&
      expectedF > 0 &&
      Math.abs(parsedF - expectedF) <= 0.05 * expectedF + 1e-12;
    const parkedOk =
      parkCm !== null && truthV !== null && Math.abs(parkCm - truthV) <= OB_STEP_CM + 1e-9;
    const ok = uOk && vOk && focalOk && parkedOk;
    if (ok) performanceMarks += 1;
    if (!parkedOk) parallaxPending = true;
    rowResults.push({ trialSlot: slot, reused: false, uOk, vOk, focalOk, parkedOk, ok });
  });
  if (reusedSlot) notes.push('trial_slot_reused');
  if (parallaxPending) notes.push('parallax_not_removed');

  // 4. Calculation & Result with SI Unit (4 marks)
  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyResultEntered = false;

  // Mean focal length — the headline result, weighted 2 marks (unit cm, ±2%)
  {
    const check = isValidCmCheck(input.meanF, fCm, 0.02);
    if (check.state === 'empty') allUnitsValid = false;
    else {
      anyResultEntered = true;
      if (check.state === 'unit-error') {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (check.state === 'ok') calcMarks += 2;
      else if (check.state === 'invalid') allUnitsValid = false;
    }
  }

  // Focal length from the u–v curve crossing (unit cm, ±5%)
  {
    const trimmed = typeof input.graphF === 'string' ? input.graphF.trim() : '';
    if (!trimmed) allUnitsValid = false;
    else {
      anyResultEntered = true;
      const expectedGraphF = mirrorOwnCrossingF(rows);
      const check = checkMeasurement(trimmed, {
        value: expectedGraphF !== null ? expectedGraphF : 0,
        unit: 'cm',
        relativeTolerance: 0.05,
      });
      if (UNIT_ERROR_STATUSES.has(check.status)) {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (check.status === 'ok' && expectedGraphF !== null) {
        calcMarks += 1;
      } else if (check.status === 'invalid') {
        allUnitsValid = false;
      }
    }
  }

  if (missingAnyUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) calcMarks += 1;

  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Arrangement verified and the bench index correction is within ±0.1 cm.'
      : !input.arrangementVerified && !indexOk
        ? 'Tap the correct bench arrangement and record the bench index correction.'
        : !input.arrangementVerified
          ? 'Index correction matches; tap the arrangement with the mirror facing the needles and both needles in front of it.'
          : 'Arrangement verified; re-check the bench index correction.';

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
          ? 'All mirror formula, distant-object, 2f-crossing and no-parallax statements confirmed.'
          : 'Confirm the mirror formula, f = uv/(u + v), the distant-object rough f, the 2f crossing and the no-parallax principle.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows match u and v within ±0.1 cm, with f consistent with your own cells and the image needle at no parallax.'
          : performanceMarks +
            ' of 6 trial rows matched the bench within ±0.1 cm with consistent f and the image needle parked at no parallax.',
      calculation:
        calcMarks === 4
          ? 'Mean f (2 marks), graph-crossing f and units all within tolerance.'
          : missingAnyUnit
            ? 'Check units (cm for mean f and graph f) and re-verify the substitutions.'
            : 'Check mean f (±2%, carries 2 marks) and f from the u–v curve crossing (±5%).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return { breakdown, notes, rowResults, trueValues: { fCm } };
}

/* ========================================================================== */
/* 18-mark DHSE grading — Concave lens, contact method (phy-b-07)              */
/* ========================================================================== */

export interface ConcaveFormulaChecks {
  contactPower: boolean;
  f2Formula: boolean;
  outOfContact: boolean;
  convexAid: boolean;
  noParallaxPrinciple: boolean;
}

export interface ConcaveAttemptRow {
  trialSlot: number;
  f1Raw: string;
  FRaw: string;
  f2Raw: string;
}

export interface ConcaveRowVerdict {
  trialSlot: number;
  reused: boolean;
  f1Ok: boolean;
  FOk: boolean;
  f2Ok: boolean;
  parkedOk: boolean;
  ok: boolean;
}

export interface ConcaveAttemptInput {
  spec: ConcaveSpec;
  trueIndexCorrectionCm: number;
  formulaFlags: ConcaveFormulaChecks;
  arrangementVerified: boolean;
  enteredIndexCorrectionCm: number | null;
  rows: readonly ConcaveAttemptRow[];
  truths: readonly ObRowTruth[];
  /** Mean f2 (signed) with its unit, weighted 2 marks, e.g. "-60.0 cm". */
  meanF2: string;
  /** Mean combination F with its unit, e.g. "30.00 cm". */
  meanF: string;
  vivaCorrect: boolean;
}

export interface ConcaveGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: ConcaveRowVerdict[];
  trueValues: { f1Cm: number; f2SignedCm: number; FCm: number };
}

/**
 * Grades a concave-lens contact-method attempt against the 18-mark DHSE Physics scheme:
 *   Formula & Principle 5 (contact power, f2 formula, corrected out-of-contact relation,
 *   convex-aid principle, no-parallax) · Apparatus Setup 2 (arrangement + index correction)
 *   · Performance & Observations 6 (f1 ±0.1 cm of the given badge, F within ±2% of the row
 *   truth, f2 signed and self-consistent ±5% with own f1/F cells, image needle parked ±0.1)
 *   · Calculation & Result 4 (mean f2 ±2% cm signed weighted 2, mean F ±2% cm 1, units 1) · Viva 1.
 */
export function gradeConcaveAttempt(input: ConcaveAttemptInput): ConcaveGradeResult {
  const notes: string[] = [];
  const spec = input.spec;
  const f1Cm = finiteOrNull(spec?.f1Cm) ?? 0;
  const f2SignedCm = finiteOrNull(spec?.f2SignedCm) ?? 0;
  const FCm = finiteOrNull(spec?.FCm) ?? 0;

  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.contactPower === true ? 1 : 0) +
    (flags && flags.f2Formula === true ? 1 : 0) +
    (flags && flags.outOfContact === true ? 1 : 0) +
    (flags && flags.convexAid === true ? 1 : 0) +
    (flags && flags.noParallaxPrinciple === true ? 1 : 0);

  let setupMarks = input.arrangementVerified === true ? 1 : 0;
  const enteredIndex = finiteOrNull(input.enteredIndexCorrectionCm);
  const trueIndex = finiteOrNull(input.trueIndexCorrectionCm) ?? 0;
  const indexOk =
    enteredIndex !== null && Math.abs(enteredIndex - trueIndex) <= OB_INDEX_LC_CM + 1e-9;
  if (indexOk) setupMarks += 1;

  let performanceMarks = 0;
  let reusedSlot = false;
  let parallaxPending = false;
  const usedSlots = new Set<number>();
  const rowResults: ConcaveRowVerdict[] = [];
  const rows = Array.isArray(input.rows) ? input.rows : [];
  const truths = Array.isArray(input.truths) ? input.truths : [];

  rows.forEach((row, index) => {
    const slot = row ? rowSlotOf(row, index, usedSlots) : null;
    if (slot === null) {
      reusedSlot = true;
      const rawSlot = row && typeof row.trialSlot === 'number' && Number.isFinite(row.trialSlot) ? Math.trunc(row.trialSlot) : 0;
      rowResults.push({
        trialSlot: rawSlot,
        reused: true,
        f1Ok: false,
        FOk: false,
        f2Ok: false,
        parkedOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);
    const { u: truthU, v: truthV, park: parkCm } = truthTriple(truths[index]);
    const truthF = truthU !== null && truthV !== null ? focalFromReadingsCm(truthU, truthV) : 0;
    const parsedF1 = parseReadingInUnit(row.f1Raw, 'cm');
    const parsedF = parseReadingInUnit(row.FRaw, 'cm');
    const parsedF2 = parseReadingInUnit(row.f2Raw, 'cm');

    const f1Ok = parsedF1 !== null && Math.abs(parsedF1 - f1Cm) <= OB_STEP_CM + 1e-9;
    const FOk =
      parsedF !== null && truthF > 0 && Math.abs(parsedF - truthF) <= 0.02 * truthF + 1e-9;
    const expectedF2 =
      parsedF1 !== null && parsedF !== null
        ? f2SignedFromCombination(parsedF1, parsedF)
        : 0;
    const f2Ok =
      parsedF2 !== null &&
      expectedF2 < 0 &&
      parsedF2 < 0 &&
      Math.abs(parsedF2 - expectedF2) <= 0.05 * Math.abs(expectedF2) + 1e-12;
    const parkedOk =
      parkCm !== null && truthV !== null && Math.abs(parkCm - truthV) <= OB_STEP_CM + 1e-9;
    const ok = f1Ok && FOk && f2Ok && parkedOk;
    if (ok) performanceMarks += 1;
    if (!parkedOk) parallaxPending = true;
    rowResults.push({ trialSlot: slot, reused: false, f1Ok, FOk, f2Ok, parkedOk, ok });
  });
  if (reusedSlot) notes.push('trial_slot_reused');
  if (parallaxPending) notes.push('parallax_not_removed');

  // 4. Calculation & Result with SI Unit (4 marks)
  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyResultEntered = false;

  // Mean f2 (signed, unit cm, ±2%) — the headline result, weighted 2 marks
  {
    const check = isValidCmCheck(input.meanF2, f2SignedCm, 0.02);
    if (check.state === 'empty') allUnitsValid = false;
    else {
      anyResultEntered = true;
      if (check.state === 'unit-error') {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (check.state === 'ok') calcMarks += 2;
      else if (check.state === 'invalid') allUnitsValid = false;
    }
  }

  // Mean F (unit cm, ±2%)
  {
    const check = isValidCmCheck(input.meanF, FCm, 0.02);
    if (check.state === 'empty') allUnitsValid = false;
    else {
      anyResultEntered = true;
      if (check.state === 'unit-error') {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (check.state === 'ok') calcMarks += 1;
      else if (check.state === 'invalid') allUnitsValid = false;
    }
  }

  if (missingAnyUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) calcMarks += 1;

  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Arrangement verified and the bench index correction is within ±0.1 cm.'
      : !input.arrangementVerified && !indexOk
        ? 'Tap the correct bench arrangement and record the bench index correction.'
        : !input.arrangementVerified
          ? 'Index correction matches; tap the arrangement with the concave lens in full contact against the convex lens on the stand.'
          : 'Arrangement verified; re-check the bench index correction.';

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
          ? 'All combination, f2, out-of-contact, convex-aid and no-parallax statements confirmed.'
          : 'Confirm 1/F = 1/f1 + 1/f2, f2 = f1F/(f1 − F), the out-of-contact relation and why the convex lens is needed.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows match the given f1, the row F within ±2%, a signed consistent f2 and the image needle at no parallax.'
          : performanceMarks +
            ' of 6 trial rows matched f1, the row F, a signed consistent f2 and the no-parallax image.',
      calculation:
        calcMarks === 4
          ? 'Mean f2 (2 marks), mean F and units all within tolerance.'
          : missingAnyUnit
            ? 'Check units (cm, signed for f2) and re-verify the substitutions.'
            : 'Check mean f2 (±2%, signed, carries 2 marks) and mean F (±2%).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: { f1Cm, f2SignedCm, FCm },
  };
}

/* ========================================================================== */
/* 18-mark DHSE grading — Liquid lens (phy-b-10)                               */
/* ========================================================================== */

export interface LiquidFormulaChecks {
  contactPower: boolean;
  f2Formula: boolean;
  refractiveIndex: boolean;
  planoConcave: boolean;
  autoCollimation: boolean;
}

export interface LiquidAttemptRow {
  trialSlot: number;
  f1Raw: string;
  FRaw: string;
  f2Raw: string;
  nRaw: string;
}

export interface LiquidRowVerdict {
  trialSlot: number;
  reused: boolean;
  f1Ok: boolean;
  FOk: boolean;
  f2Ok: boolean;
  nOk: boolean;
  parkedOk: boolean;
  ok: boolean;
}

export interface LiquidAttemptInput {
  spec: LiquidSpec;
  trueIndexCorrectionCm: number;
  formulaFlags: LiquidFormulaChecks;
  arrangementVerified: boolean;
  enteredIndexCorrectionCm: number | null;
  rows: readonly LiquidAttemptRow[];
  truths: readonly ObRowTruth[];
  /** Mean combination F with its unit, e.g. "30.00 cm". */
  meanF: string;
  /** Mean f2 (signed) with its unit, e.g. "-60.0 cm". */
  meanF2: string;
  /** Refractive index n against the dimensionless label, e.g. "1.300". */
  n: string;
  vivaCorrect: boolean;
}

export interface LiquidGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: LiquidRowVerdict[];
  trueValues: { f1Cm: number; RCm: number; f2SignedCm: number; FCm: number; n: number };
}

/** Own-cells refractive-index expectation: n = 1 + R / mean(|f2|) over the logged rows. */
function liquidOwnN(spec: LiquidSpec, rows: readonly LiquidAttemptRow[]): number | null {
  const R = finiteOrNull(spec?.RCm) ?? 0;
  if (!(R > 0)) return null;
  let count = 0;
  let sum = 0;
  for (const row of rows) {
    if (!row) continue;
    const f2 = parseReadingInUnit(row.f2Raw, 'cm');
    if (f2 !== null && f2 !== 0) {
      sum += Math.abs(f2);
      count += 1;
    }
  }
  if (count === 0) return null;
  const expected = liquidRefractiveIndex(R, sum / count);
  return expected > 0 ? expected : null;
}

/**
 * Grades a liquid-lens attempt against the 18-mark DHSE Physics scheme:
 *   Formula & Principle 5 (contact power, f2 formula, n = 1 + R/f2 in magnitude,
 *   plano-concave diverging principle, auto-collimation / no-parallax)
 *   · Apparatus Setup 2 · Performance & Observations 6 (f1 ±0.1, F ±2% of row truth,
 *   signed f2 ±5% own cells, n ±5% from R and own f2, parked needle ±0.1)
 *   · Calculation & Result 4 (mean F ±2% cm 1, mean f2 ±2% cm signed 1, n ±2% 1, units 1) · Viva 1.
 */
export function gradeLiquidAttempt(input: LiquidAttemptInput): LiquidGradeResult {
  const notes: string[] = [];
  const spec = input.spec;
  const f1Cm = finiteOrNull(spec?.f1Cm) ?? 0;
  const RCm = finiteOrNull(spec?.RCm) ?? 0;
  const f2SignedCm = finiteOrNull(spec?.f2SignedCm) ?? 0;
  const FCm = finiteOrNull(spec?.FCm) ?? 0;
  const nTrue = finiteOrNull(spec?.n) ?? 0;

  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.contactPower === true ? 1 : 0) +
    (flags && flags.f2Formula === true ? 1 : 0) +
    (flags && flags.refractiveIndex === true ? 1 : 0) +
    (flags && flags.planoConcave === true ? 1 : 0) +
    (flags && flags.autoCollimation === true ? 1 : 0);

  let setupMarks = input.arrangementVerified === true ? 1 : 0;
  const enteredIndex = finiteOrNull(input.enteredIndexCorrectionCm);
  const trueIndex = finiteOrNull(input.trueIndexCorrectionCm) ?? 0;
  const indexOk =
    enteredIndex !== null && Math.abs(enteredIndex - trueIndex) <= OB_INDEX_LC_CM + 1e-9;
  if (indexOk) setupMarks += 1;

  let performanceMarks = 0;
  let reusedSlot = false;
  let parallaxPending = false;
  const usedSlots = new Set<number>();
  const rowResults: LiquidRowVerdict[] = [];
  const rows = Array.isArray(input.rows) ? input.rows : [];
  const truths = Array.isArray(input.truths) ? input.truths : [];

  rows.forEach((row, index) => {
    const slot = row ? rowSlotOf(row, index, usedSlots) : null;
    if (slot === null) {
      reusedSlot = true;
      const rawSlot = row && typeof row.trialSlot === 'number' && Number.isFinite(row.trialSlot) ? Math.trunc(row.trialSlot) : 0;
      rowResults.push({
        trialSlot: rawSlot,
        reused: true,
        f1Ok: false,
        FOk: false,
        f2Ok: false,
        nOk: false,
        parkedOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);
    const { u: truthU, v: truthV, park: parkCm } = truthTriple(truths[index]);
    const truthF = truthU !== null && truthV !== null ? focalFromReadingsCm(truthU, truthV) : 0;
    const parsedF1 = parseReadingInUnit(row.f1Raw, 'cm');
    const parsedF = parseReadingInUnit(row.FRaw, 'cm');
    const parsedF2 = parseReadingInUnit(row.f2Raw, 'cm');
    const parsedN = parseDimensionlessInput(row.nRaw);

    const f1Ok = parsedF1 !== null && Math.abs(parsedF1 - f1Cm) <= OB_STEP_CM + 1e-9;
    const FOk =
      parsedF !== null && truthF > 0 && Math.abs(parsedF - truthF) <= 0.02 * truthF + 1e-9;
    const expectedF2 =
      parsedF1 !== null && parsedF !== null
        ? f2SignedFromCombination(parsedF1, parsedF)
        : 0;
    const f2Ok =
      parsedF2 !== null &&
      expectedF2 < 0 &&
      parsedF2 < 0 &&
      Math.abs(parsedF2 - expectedF2) <= 0.05 * Math.abs(expectedF2) + 1e-12;
    const expectedN =
      parsedF2 !== null && parsedF2 !== 0 ? liquidRefractiveIndex(RCm, Math.abs(parsedF2)) : 0;
    const nOk =
      parsedN !== null &&
      expectedN > 0 &&
      Math.abs(parsedN - expectedN) <= 0.05 * expectedN + 1e-12;
    const parkedOk =
      parkCm !== null && truthV !== null && Math.abs(parkCm - truthV) <= OB_STEP_CM + 1e-9;
    const ok = f1Ok && FOk && f2Ok && nOk && parkedOk;
    if (ok) performanceMarks += 1;
    if (!parkedOk) parallaxPending = true;
    rowResults.push({ trialSlot: slot, reused: false, f1Ok, FOk, f2Ok, nOk, parkedOk, ok });
  });
  if (reusedSlot) notes.push('trial_slot_reused');
  if (parallaxPending) notes.push('parallax_not_removed');

  // 4. Calculation & Result with SI Unit (4 marks)
  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyResultEntered = false;

  // Mean F (unit cm, ±2%)
  {
    const check = isValidCmCheck(input.meanF, FCm, 0.02);
    if (check.state === 'empty') allUnitsValid = false;
    else {
      anyResultEntered = true;
      if (check.state === 'unit-error') {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (check.state === 'ok') calcMarks += 1;
      else if (check.state === 'invalid') allUnitsValid = false;
    }
  }

  // Mean f2 (signed, unit cm, ±2%)
  {
    const check = isValidCmCheck(input.meanF2, f2SignedCm, 0.02);
    if (check.state === 'empty') allUnitsValid = false;
    else {
      anyResultEntered = true;
      if (check.state === 'unit-error') {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (check.state === 'ok') calcMarks += 1;
      else if (check.state === 'invalid') allUnitsValid = false;
    }
  }

  // Refractive index n (dimensionless fixed label, ±2% against the own-cells expectation)
  {
    const trimmed = typeof input.n === 'string' ? input.n.trim() : '';
    if (!trimmed) allUnitsValid = false;
    else {
      anyResultEntered = true;
      const entered = parseDimensionlessInput(trimmed);
      const expectedN = liquidOwnN(spec, rows);
      if (entered === null) {
        allUnitsValid = false;
      } else if (
        expectedN !== null &&
        expectedN > 0 &&
        Math.abs(entered - expectedN) <= 0.02 * expectedN + 1e-12
      ) {
        calcMarks += 1;
      }
    }
  }

  if (missingAnyUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) calcMarks += 1;

  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Arrangement verified and the bench index correction is within ±0.1 cm.'
      : !input.arrangementVerified && !indexOk
        ? 'Tap the correct bench arrangement and record the bench index correction.'
        : !input.arrangementVerified
          ? 'Index correction matches; tap the arrangement with the drop spread evenly between the lens surface and the flat mirror.'
          : 'Arrangement verified; re-check the bench index correction.';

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
          ? 'All combination, f2, refractive-index, plano-concave and auto-collimation statements confirmed.'
          : 'Confirm 1/F = 1/f1 + 1/f2, f2 = f1F/(f1 − F), n = 1 + R/f2 (f2 in magnitude), the diverging plano-concave lens and the no-parallax principle.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows match the given f1, the row F, a signed consistent f2, n from R and the image needle at no parallax.'
          : performanceMarks +
            ' of 6 trial rows matched f1, the row F, signed f2, n and the no-parallax image.',
      calculation:
        calcMarks === 4
          ? 'Mean F, mean f2 and n all within tolerance with valid units.'
          : missingAnyUnit
            ? 'Check units (cm for mean F and f2; n is dimensionless) and re-verify the substitutions.'
            : 'Check mean F (±2%), mean f2 (±2%, signed) and n = 1 + R/|f2| (±2%).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: { f1Cm, RCm, f2SignedCm, FCm, n: nTrue },
  };
}

/* ========================================================================== */
/* Prism board engine (phy-b-08-prism) — i–d curve & refractive index          */
/* ========================================================================== */

/** Fixed examiner-supplied prism angle (equilateral glass prism, badge in ALL modes). */
export const PRISM_A_DEG = 60;
/** Seeded unknown refractive index grid: mu in [1.450, 1.600] on the 0.001 grid. */
export const PRISM_MU_MIN_THOUSANDTHS = 1450;
export const PRISM_MU_MAX_THOUSANDTHS = 1600;
export const PRISM_I_BASE_MIN_DEG = 40;
export const PRISM_I_BASE_MAX_DEG = 44;
export const PRISM_I_STEP_CHOICES = [4, 5] as const;
/** Incidence dial domain — floor 40 deg sits above the worst-case emergence floor (35.60 deg at mu = 1.60). */
export const PRISM_I_DIAL_MIN_DEG = 40;
export const PRISM_I_DIAL_MAX_DEG = 75;
export const PRISM_PARK_MIN_DEG = 25;
export const PRISM_PARK_MAX_DEG = 75;
export const PRISM_LC_DEG = 1;
export const PRISM_I_TOL_DEG = 1;
export const PRISM_D_TOL_DEG = 0.5;
export const PRISM_PARK_TOL_DEG = 0.5;
export const PRISM_DMIN_TOL_DEG = 1;
export const PRISM_SIGHT_CAP_DEG = 20;

/** Independent PRNG streams for the prism viva mix and arrangement order. */
export const PR_VIVA_XOR = 0x70727602;
export const PR_ORDER_XOR = 0x70727603;

function degSin(deg: number): number {
  return Math.sin((deg * Math.PI) / 180);
}

function degAsin(value: number): number {
  return (Math.asin(value) * 180) / Math.PI;
}

export interface PrismTrace {
  r1Deg: number;
  r2Deg: number;
  i2Deg: number;
  dDeg: number;
}

/**
 * Two-face Snell chain for a prism: sin i1 = mu sin r1; r2 = A - r1; sin i2 = mu sin r2; d = i1 + i2 - A.
 * Returns null on total internal reflection at the second face (mu sin r2 > 1) or degenerate input.
 */
export function prismTrace(iDeg: number, mu: number, aDeg: number): PrismTrace | null {
  if (!Number.isFinite(iDeg) || !Number.isFinite(mu) || !Number.isFinite(aDeg)) return null;
  if (!(mu > 1) || !(aDeg > 0) || !(aDeg < 180)) return null;
  if (!(iDeg > 0) || !(iDeg < 90)) return null;
  const sinR1 = degSin(iDeg) / mu;
  if (!(sinR1 >= 0) || !(sinR1 < 1)) return null;
  const r1Deg = degAsin(sinR1);
  const r2Deg = aDeg - r1Deg;
  if (!(r2Deg > 0) || !(r2Deg < 90)) return null;
  const sinI2 = mu * degSin(r2Deg);
  if (!Number.isFinite(sinI2) || sinI2 > 1) return null;
  const i2Deg = degAsin(sinI2);
  const dDeg = iDeg + i2Deg - aDeg;
  const out: PrismTrace = {
    r1Deg: tidy(r1Deg),
    r2Deg: tidy(r2Deg),
    i2Deg: tidy(i2Deg),
    dDeg: tidy(dDeg),
  };
  if (
    !Number.isFinite(out.r1Deg) ||
    !Number.isFinite(out.r2Deg) ||
    !Number.isFinite(out.i2Deg) ||
    !Number.isFinite(out.dDeg)
  ) {
    return null;
  }
  return out;
}

/** Inverse at minimum deviation: D_m = 2 arcsin(mu sin(A/2)) - A. Degenerate -> 0. */
export function prismMinDeviationDeg(mu: number, aDeg: number): number {
  if (!Number.isFinite(mu) || !Number.isFinite(aDeg)) return 0;
  if (!(mu >= 1) || !(aDeg > 0) || !(aDeg < 180)) return 0;
  const arg = mu * degSin(aDeg / 2);
  if (!(arg > 0) || arg > 1) return 0;
  const d = 2 * degAsin(arg) - aDeg;
  return Number.isFinite(d) && d >= 0 ? tidy(d) : 0;
}

/** Incidence angle at minimum deviation: i = (A + D_m) / 2. Degenerate -> 0. */
export function prismMinIncidenceDeg(aDeg: number, dMinDeg: number): number {
  if (!Number.isFinite(aDeg) || !Number.isFinite(dMinDeg)) return 0;
  if (!(aDeg > 0) || !(aDeg < 180)) return 0;
  const i = (aDeg + dMinDeg) / 2;
  return Number.isFinite(i) && i > 0 ? tidy(i) : 0;
}

/** Catalog formula 3 verbatim: n = sin((A + D) / 2) / sin(A / 2). Degenerate -> 0. */
export function prismRefractiveIndex(aDeg: number, dDeg: number): number {
  if (!Number.isFinite(aDeg) || !Number.isFinite(dDeg)) return 0;
  if (!(aDeg > 0) || !(aDeg < 180)) return 0;
  const denom = degSin(aDeg / 2);
  if (!(denom > 0)) return 0;
  const n = degSin((aDeg + dDeg) / 2) / denom;
  return Number.isFinite(n) && n > 0 ? tidy(n) : 0;
}

/** Integer snap of the incidence dial into [40, 75] (anti-TIR-probe floor). */
export function clampPrismIncidenceDeg(requested: number): number {
  if (!Number.isFinite(requested)) return PRISM_I_DIAL_MIN_DEG;
  const snapped = Math.round(requested);
  return Math.min(PRISM_I_DIAL_MAX_DEG, Math.max(PRISM_I_DIAL_MIN_DEG, snapped));
}

/** Integer snap of the P3 P4 park dial into [25, 75]. */
export function clampPrismParkDeg(requested: number): number {
  if (!Number.isFinite(requested)) return PRISM_PARK_MIN_DEG;
  const snapped = Math.round(requested);
  return Math.min(PRISM_PARK_MAX_DEG, Math.max(PRISM_PARK_MIN_DEG, snapped));
}

/**
 * Displayed RELATIVE drift (deg) between the parked P3 P4 pair and the emergent ray.
 * Zero straight on (eye 0 deg), proportional to (park - trueI2) times sin(|eye|), it changes sign
 * across the true emergent direction and vanishes exactly there. Never an absolute direction.
 */
export function prismSightingGapDeg(parkDeg: number, trueI2Deg: number, eyeDeg: number): number {
  if (!Number.isFinite(parkDeg) || !Number.isFinite(trueI2Deg) || !Number.isFinite(eyeDeg)) {
    return 0;
  }
  const eye = clampEyeDeg(eyeDeg);
  if (eye === 0) return 0;
  const raw = (parkDeg - trueI2Deg) * Math.sin((Math.abs(eye) * Math.PI) / 180);
  if (!Number.isFinite(raw)) return 0;
  const capped = Math.max(-PRISM_SIGHT_CAP_DEG, Math.min(PRISM_SIGHT_CAP_DEG, raw));
  const cleaned = tidy(capped);
  return cleaned === 0 ? 0 : cleaned;
}

export interface PrismChip {
  /** 1-based trial number (matches the Trial 1..6 chip). */
  chip: number;
  /** Incidence angle i (integer degrees). */
  iDeg: number;
  /** True emergent angle i2 (degrees) from the two-face chain. */
  i2Deg: number;
  /** True deviation d = i + i2 - A (degrees). */
  dDeg: number;
}

export interface PrismSpec {
  mu: number;
  aDeg: number;
  dMinDeg: number;
  iMinDeg: number;
  chips: readonly PrismChip[];
}

function prismChipsFor(mu: number, aDeg: number, incidences: readonly number[]): PrismChip[] {
  return incidences.map((iDeg, index) => {
    const trace = prismTrace(iDeg, mu, aDeg);
    return {
      chip: index + 1,
      iDeg,
      i2Deg: trace ? trace.i2Deg : 0,
      dDeg: trace ? trace.dDeg : 0,
    };
  });
}

const LEARN_PRISM_DMIN = prismMinDeviationDeg(1.5, PRISM_A_DEG);

/** Guided prism benchmark: mu = 1.500, A = 60 deg, D_m = 37.18 deg, chips i = 40..65 step 5. */
export const LEARN_PRISM: PrismSpec = {
  mu: 1.5,
  aDeg: PRISM_A_DEG,
  dMinDeg: LEARN_PRISM_DMIN,
  iMinDeg: prismMinIncidenceDeg(PRISM_A_DEG, LEARN_PRISM_DMIN),
  chips: prismChipsFor(1.5, PRISM_A_DEG, [40, 45, 50, 55, 60, 65]),
};

/**
 * Deterministic seeded prism exam. RNG order: mu -> iStep -> iBase.
 * mu in [1.450, 1.600] on the 0.001 grid; chips ascend by 4 or 5 deg from [40, 44]
 * (integers in [40, 69]) so the dip of the U is always bracketed.
 */
export function generatePrismSpec(seed: number, mode: ExamMode): PrismSpec {
  if (mode !== 'exam') return LEARN_PRISM;
  const rng = mulberry32(seed || 1);
  const muThousandths = randomInt(rng, PRISM_MU_MIN_THOUSANDTHS, PRISM_MU_MAX_THOUSANDTHS);
  const iStep = pickOne(rng, PRISM_I_STEP_CHOICES);
  const iBase = randomInt(rng, PRISM_I_BASE_MIN_DEG, PRISM_I_BASE_MAX_DEG);
  const mu = tidy(muThousandths / 1000);
  const dMinDeg = prismMinDeviationDeg(mu, PRISM_A_DEG);
  const iMinDeg = prismMinIncidenceDeg(PRISM_A_DEG, dMinDeg);
  const incidences: number[] = [];
  for (let k = 0; k < TRIAL_COUNT; k += 1) incidences.push(iBase + k * iStep);
  return { mu, aDeg: PRISM_A_DEG, dMinDeg, iMinDeg, chips: prismChipsFor(mu, PRISM_A_DEG, incidences) };
}

/* ------------------------- Prism mess-up stream (dormant) ------------------ */

/** Signed protractor zero error in +/-[1, 2] deg when enabled, 0 when OFF (clean bench locked). */
export function computeProtractorZeroDeg(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ OB_ZERO_XOR) >>> 0);
  const magnitude = randomInt(rng, 1, 2);
  return rng() < 0.5 ? -magnitude : magnitude;
}

/* ------------------------------ Prism parsing ------------------------------ */

/** Parses a degree cell: a bare number optionally followed by deg / degree / degrees (or the ° sign). */
export function parseDegreeInput(raw: string): number | null {
  const text = typeof raw === 'string' ? raw.trim().replace(/\u2212/g, '-') : '';
  if (!text) return null;
  const match = OB_SCI_NUMBER_PATTERN.exec(text);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return null;
  const tail = (match[2] ?? '').trim();
  if (tail === '') return numeric;
  const compact = tail.toLowerCase().replace(/[\s.]+/g, '');
  if (compact === '°' || compact === 'deg' || compact === 'degree' || compact === 'degrees') {
    return numeric;
  }
  return null;
}

/* --------------------------- Prism arrangement order ----------------------- */

export const PR_ARRANGEMENT_IDS = [
  'pr-correct',
  'pr-pins-same-side',
  'pr-normal-oblique',
] as const;
export type PrArrangementId = (typeof PR_ARRANGEMENT_IDS)[number];

/** Seeded display order of the 3 prism pin-board arrangement options. */
export function prArrangementOrder(seed: number): PrArrangementId[] {
  const rng = mulberry32((seed ^ PR_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, PR_ARRANGEMENT_IDS);
}

/* -------------------------------- Prism viva ------------------------------- */

export const PR_VIVA_POOL: readonly OpticalBenchVivaPrompt[] = [
  {
    id: 'pr-v1',
    question: 'At minimum deviation the ray passes through the prism symmetrically. This means',
    options: [
      'r₁ = r₂ = A/2 and i₁ = i₂ = (A + D)/2',
      'the ray enters along the normal to AB',
      'the deviation becomes zero',
      'the prism stops deviating the ray',
    ],
    correctIndex: 0,
    explanation:
      'At the symmetric minimum-deviation passage both faces refract equally and the ray inside runs parallel to the base, so r₁ = r₂ = A/2 and i₁ = i₂ = (A + D)/2.',
  },
  {
    id: 'pr-v2',
    question: 'A = 60° and the minimum deviation D = 37°. The refractive index is',
    options: ['≈ 1.50', '≈ 1.26', '≈ 1.86', '≈ 0.75'],
    correctIndex: 0,
    explanation: 'n = sin((A + D)/2)/sin(A/2) = sin 48.5°/sin 30° = 0.749/0.5 ≈ 1.50.',
  },
  {
    id: 'pr-v3',
    question: 'For very small angles of incidence no emergent ray comes out of the second face because',
    options: [
      'r₂ = A − r₁ exceeds the critical angle there — total internal reflection',
      'the prism absorbs the light',
      'the pins block the ray',
      'the deviation becomes negative',
    ],
    correctIndex: 0,
    explanation:
      'At small i the refracted angle at the second face r₂ = A − r₁ grows past the critical angle, the light reflects totally inside the prism and no emergent ray exists.',
  },
  {
    id: 'pr-v4',
    question: 'Why are two pins P₃ and P₄ fixed in line while looking through the prism?',
    options: [
      'two pins seen in one straight line mark the emergent path — any relative drift as the eye moves shows they are off it',
      'to magnify the refracted image',
      'to cast a sharp shadow',
      'to keep the board balanced',
    ],
    correctIndex: 0,
    explanation:
      'When P₃ and P₄ line up with the refracted image seen through the prism, the line joining them marks the emergent ray; any relative shift as the eye moves shows the pair is off the ray.',
  },
];

/** Deterministic seeded prism viva pick + option shuffle (correctIndex follows the shuffle). */
export function pickPrismViva(seed: number): OpticalBenchVivaPrompt {
  return pickShuffledPrompt(PR_VIVA_POOL, PR_VIVA_XOR, seed);
}

/* --------------------------- 18-mark prism grading -------------------------- */

export interface PrismFormulaChecks {
  angleSum: boolean;
  deviationSum: boolean;
  refractiveIndex: boolean;
  minDeviationSymmetry: boolean;
  uCurvePrinciple: boolean;
}

export interface PrismAttemptRow {
  trialSlot: number;
  iRaw: string;
  dRaw: string;
}

/** Captured pin-board truth for one logged row (the TrackedRow pattern). */
export interface PrismRowTruth {
  /** Incidence dial angle at logging (deg). */
  iDeg: number;
  /** True emergent angle i2 at logging (deg). */
  i2Deg: number;
  /** Where the student had parked the P3 P4 pair at logging (deg). */
  parkDeg: number;
  /** True deviation d at logging (deg). */
  dDeg: number;
}

export interface PrismRowVerdict {
  trialSlot: number;
  reused: boolean;
  iOk: boolean;
  dOk: boolean;
  parkOk: boolean;
  ok: boolean;
}

export interface PrismAttemptInput {
  spec: PrismSpec;
  trueZeroCorrectionDeg: number;
  formulaFlags: PrismFormulaChecks;
  arrangementVerified: boolean;
  enteredZeroCorrectionDeg: number | null;
  rows: readonly PrismAttemptRow[];
  truths: readonly PrismRowTruth[];
  /** Angle of minimum deviation D from the lowest point of the own i–d curve, fixed degree label. */
  dMin: string;
  /** Refractive index n = sin((A + D)/2)/sin(A/2), dimensionless fixed label. */
  n: string;
  vivaCorrect: boolean;
}

export interface PrismGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: PrismRowVerdict[];
  trueValues: { mu: number; aDeg: number; dMinDeg: number };
}

function prismTruthOf(truth: PrismRowTruth | undefined): {
  i: number | null;
  i2: number | null;
  park: number | null;
  d: number | null;
} {
  const i = truth ? finiteOrNull(truth.iDeg) : null;
  const i2 = truth ? finiteOrNull(truth.i2Deg) : null;
  const park = truth ? finiteOrNull(truth.parkDeg) : null;
  const d = truth ? finiteOrNull(truth.dDeg) : null;
  return {
    i: i !== null && i > 0 ? i : null,
    i2: i2 !== null && i2 > 0 ? i2 : null,
    park,
    d: d !== null && d > 0 ? d : null,
  };
}

/**
 * Grades a prism i–d attempt against the 18-mark DHSE Physics scheme:
 *   Formula & Principle 5 (1 each) · Apparatus Setup 2 (arrangement + protractor zero ±1 deg)
 *   · Performance & Observations 6 (1 per chip: typed i ±1 deg of the dial, typed d ±0.5 deg of the
 *   row truth, pins parked within ±0.5 deg of the true i2) · Calculation & Result 4
 *   (n within ±2% of the true mu weighted 2, D within ±1 deg fixed degree label 1, units 1) · Viva 1.
 */
export function gradePrismAttempt(input: PrismAttemptInput): PrismGradeResult {
  const notes: string[] = [];
  const spec = input.spec;
  const mu = finiteOrNull(spec?.mu) ?? 0;
  const aDeg = finiteOrNull(spec?.aDeg) ?? PRISM_A_DEG;
  const dMinTrue = finiteOrNull(spec?.dMinDeg) ?? (mu > 0 ? prismMinDeviationDeg(mu, aDeg) : 0);

  // 1. Formula & Principle (5 marks)
  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.angleSum === true ? 1 : 0) +
    (flags && flags.deviationSum === true ? 1 : 0) +
    (flags && flags.refractiveIndex === true ? 1 : 0) +
    (flags && flags.minDeviationSymmetry === true ? 1 : 0) +
    (flags && flags.uCurvePrinciple === true ? 1 : 0);

  // 2. Apparatus Setup (2 marks)
  let setupMarks = input.arrangementVerified === true ? 1 : 0;
  const enteredZero = finiteOrNull(input.enteredZeroCorrectionDeg);
  const trueZero = finiteOrNull(input.trueZeroCorrectionDeg) ?? 0;
  const zeroOk = enteredZero !== null && Math.abs(enteredZero - trueZero) <= PRISM_LC_DEG + 1e-9;
  if (zeroOk) setupMarks += 1;

  // 3. Performance & Observations (6 marks — 1 per chip, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  let pinsPending = false;
  const usedSlots = new Set<number>();
  const rowResults: PrismRowVerdict[] = [];
  const rows = Array.isArray(input.rows) ? input.rows : [];
  const truths = Array.isArray(input.truths) ? input.truths : [];

  rows.forEach((row, index) => {
    const slot = row ? rowSlotOf(row, index, usedSlots) : null;
    if (slot === null) {
      reusedSlot = true;
      const rawSlot =
        row && typeof row.trialSlot === 'number' && Number.isFinite(row.trialSlot)
          ? Math.trunc(row.trialSlot)
          : 0;
      rowResults.push({
        trialSlot: rawSlot,
        reused: true,
        iOk: false,
        dOk: false,
        parkOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);
    const truth = prismTruthOf(truths[index]);
    const parsedI = parseDegreeInput(row.iRaw);
    const parsedD = parseDegreeInput(row.dRaw);
    const iOk =
      parsedI !== null && truth.i !== null && Math.abs(parsedI - truth.i) <= PRISM_I_TOL_DEG + 1e-9;
    const dOk =
      parsedD !== null && truth.d !== null && Math.abs(parsedD - truth.d) <= PRISM_D_TOL_DEG + 1e-9;
    const parkOk =
      truth.park !== null &&
      truth.i2 !== null &&
      Math.abs(truth.park - truth.i2) <= PRISM_PARK_TOL_DEG + 1e-9;
    const ok = iOk && dOk && parkOk;
    if (ok) performanceMarks += 1;
    if (!parkOk) pinsPending = true;
    rowResults.push({ trialSlot: slot, reused: false, iOk, dOk, parkOk, ok });
  });
  if (reusedSlot) notes.push('trial_slot_reused');
  if (pinsPending) notes.push('pins_not_aligned');

  // 4. Calculation & Result with SI Unit (4 marks)
  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyResultEntered = false;

  // Refractive index n — the headline result, weighted 2 marks (dimensionless, ±2% of true mu)
  {
    const trimmed = typeof input.n === 'string' ? input.n.trim() : '';
    if (!trimmed) allUnitsValid = false;
    else {
      anyResultEntered = true;
      const entered = parseDimensionlessInput(trimmed);
      if (entered === null) {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (mu > 0 && Math.abs(entered - mu) <= 0.02 * mu + 1e-12) {
        calcMarks += 2;
      }
    }
  }

  // Angle of minimum deviation D (fixed degree label, ±1 deg)
  {
    const trimmed = typeof input.dMin === 'string' ? input.dMin.trim() : '';
    if (!trimmed) allUnitsValid = false;
    else {
      anyResultEntered = true;
      const entered = parseDegreeInput(trimmed);
      if (entered === null) {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (dMinTrue > 0 && Math.abs(entered - dMinTrue) <= PRISM_DMIN_TOL_DEG + 1e-9) {
        calcMarks += 1;
      }
    }
  }

  if (missingAnyUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) calcMarks += 1;

  // 5. Viva (1 mark)
  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Arrangement verified and the protractor zero correction is within ±1°.'
      : !input.arrangementVerified && !zeroOk
        ? 'Tap the correct pin-board arrangement and record the protractor zero correction.'
        : !input.arrangementVerified
          ? 'Zero correction matches; tap the arrangement with P₁ P₂ on the incident ray before face AB, the normal at Q perpendicular to AB and P₃ P₄ in line beyond face AC.'
          : 'Arrangement verified; re-check the protractor zero correction.';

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
          ? 'All prism-angle, deviation, refractive-index, minimum-deviation and U-curve statements confirmed.'
          : 'Confirm A = r₁ + r₂, d = i₁ + i₂ − A, n = sin((A + D)/2)/sin(A/2), the minimum-deviation symmetry and why the i–d curve is U-shaped.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows match the dial angle i within ±1°, the protractor read d within ±0.5° and the pins parked on the emergent ray.'
          : performanceMarks +
            ' of 6 trial rows matched the dial angle i (±1°), the protractor read d (±0.5°) and the pins parked on the emergent ray.',
      calculation:
        calcMarks === 4
          ? 'Refractive index n (2 marks), minimum deviation D and units all within tolerance.'
          : missingAnyUnit
            ? 'Enter D and n as plain numbers (the degree box sits beside D) and re-verify the substitutions.'
            : 'Check n = sin((A + D)/2)/sin(A/2) within ±2% (carries 2 marks) and D from the lowest point of your curve (±1°).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return { breakdown, notes, rowResults, trueValues: { mu, aDeg, dMinDeg: dMinTrue } };
}

/* ========================================================================== */
/* Zero-blue audit                                                             */
/* ========================================================================== */

const OB_ENGINE_HEXES = [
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
  '#E09F1F',
  '#C27F0A',
  '#B99C7C',
  '#FFA559',
  '#FFB877',
  '#F3722C',
  '#FFD83B',
  '#D9582A',
  '#FF884D',
  '#FFE89E',
  '#1DB954',
  '#E63935',
] as const;

/** Every hex colour literal owned by the Optical Bench engine module (audited for zero blue). */
export function listOpticalBenchHexes(): string[] {
  return [...OB_ENGINE_HEXES];
}
