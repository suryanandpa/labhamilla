/**
 * Pure Oscillation Rig physics + 18-mark DHSE grading engine (MIT License).
 *
 * Zero React imports, zero unseeded randomness, NaN-safe, degenerate inputs -> 0.
 *
 * One registered rig serves two DHSE Physics practicals:
 *   - phy-a-05-helical-spring : load-extension (Hooke's law) + oscillation methods for k.
 *   - phy-a-06-simple-pendulum: the L-T^2 straight line for the acceleration due to gravity g.
 *
 * Bench model (clean bench locked — dormant streams only):
 *   SPRING: with k in N/m, F = k x  =>  x(cm) = 0.98 m(g) / k (g = 9.8 m/s^2, m in grams).
 *     T = 2 pi sqrt(m_kg / k), time10 = 10 T. The load-extension graph (load in g wt against
 *     extension in cm) has slope k / 0.98 g/cm, so k = 0.98 x slope N/m.
 *   PENDULUM: T = 2 pi sqrt(L / g), T^2 = 4 pi^2 L / g; the T^2-against-L line has slope
 *     4 pi^2 / g (L in metre), so g = 4 pi^2 / slope. The amplitude is cosmetic (the row's
 *     own formula is amplitude-independent).
 *   STOPWATCH: the display auto-freezes at the 10th completed oscillation at round(time10, 2)
 *     — a pure function of the seeded truth (wall clock never enters graded state).
 */
import type { ExamMode } from '@/types';
import type { RubricBreakdown } from '@/types/rubric';
import { gradePhysicsAttempt } from '@/utils/rubricGrader';
import { mulberry32, pickOne, randomInt } from '@/utils/seededRandom';
import { convertUnit, parseMeasurement } from '@/utils/unitChecker';

/* -------------------------------- Constants ------------------------------- */

export const TRIAL_COUNT = 6;
export const MAX_PARALLAX_DEG = 20;
/** Oscillations timed per stopwatch run. */
export const STOPWATCH_OSC_COUNT = 10;
/** Virtual seconds per real second on the gated stopwatch display. */
export const STOPWATCH_ACCELERATION = 8;
/** Fixed examiner-supplied g for the spring branch's k = m g / x (never seeded). */
export const G_STANDARD_MPS2 = 9.8;

/** Spring constant k = kHalf x 0.5 in [40.0, 60.0] N/m on the 0.5 grid. */
export const SPRING_K_MIN_HALF = 80;
export const SPRING_K_MAX_HALF = 120;
export const SPRING_LOAD_BASE_CHOICES = [50, 100] as const;
export const SPRING_LOAD_STEP_G = 50;
export const SPRING_LOAD_MIN_G = 50;
export const SPRING_LOAD_MAX_G = 350;
/** Fixed bench constant: pointer reading with the hanger alone (cm). */
export const SPRING_REST_POINTER_CM = 20.0;

/** Pendulum g in [9.70, 9.90] m/s^2 on the 0.01 grid. */
export const PEND_G_MIN_CENTI = 970;
export const PEND_G_MAX_CENTI = 990;
export const PEND_L_BASE_CHOICES = [60, 65, 70] as const;
export const PEND_L_STEP_CHOICES = [8, 10] as const;
export const PEND_LENGTH_MIN_CM = 60;
export const PEND_LENGTH_MAX_CM = 120;
export const PEND_AMPLITUDE_MIN_DEG = 3;
export const PEND_AMPLITUDE_MAX_DEG = 15;

/** Least-count tolerances (one LC each) plus the double-rounding T^2 bound. */
export const SPRING_LOAD_TOL_G = 1;
export const SPRING_X_TOL_CM = 0.01;
export const SPRING_TIME_TOL_S = 0.01;
export const SPRING_T_TOL_S = 0.001;
export const PEND_L_TOL_CM = 0.1;
export const PEND_TIME_TOL_S = 0.01;
export const PEND_T_TOL_S = 0.001;
export const PEND_T2_TOL_S2 = 0.003;
/** Relative result tolerances (percent). */
export const K_TOL_PCT = 2;
export const SLOPE_TOL_PCT = 2;
export const G_TOL_PCT = 2;

/** Independent PRNG streams (XOR salts) for viva, option order, parallax and zero streams. */
export const SPR_VIVA_XOR = 0x73707602;
export const SPR_ORDER_XOR = 0x73707603;
export const PD_VIVA_XOR = 0x70647602;
export const PD_ORDER_XOR = 0x70647603;
export const OSC_PARALLAX_XOR = 0x6f736301;
export const OSC_ZERO_XOR = 0x6f736302;

function tidy(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value === 0) return 0;
  return Number(value.toPrecision(12));
}

/* ========================================================================== */
/* Spring math                                                                 */
/* ========================================================================== */

/** Extension x in cm for a load m in grams on a spring of constant k (N/m): 0.98 m / k. */
export function springExtensionCm(loadG: number, k: number): number {
  if (!Number.isFinite(loadG) || !Number.isFinite(k)) return 0;
  if (loadG < 0 || k <= 0) return 0;
  return tidy((0.98 * loadG) / k);
}

/** Period T = 2 pi sqrt(m_kg / k) in seconds. */
export function springPeriodS(loadG: number, k: number): number {
  if (!Number.isFinite(loadG) || !Number.isFinite(k)) return 0;
  if (loadG < 0 || k <= 0) return 0;
  const period = 2 * Math.PI * Math.sqrt(loadG / 1000 / k);
  return Number.isFinite(period) ? period : 0;
}

/** Time for 10 oscillations: 10 T. */
export function springTime10S(loadG: number, k: number): number {
  return 10 * springPeriodS(loadG, k);
}

/** True load-extension slope in g per cm: k / 0.98. */
export function springSlopeGCm(k: number): number {
  if (!Number.isFinite(k) || k <= 0) return 0;
  return tidy(k / 0.98);
}

/** Spring constant from the load-extension slope (g per cm): k = 0.98 x slope (N/m). */
export function springKFromSlope(slopeGCm: number): number {
  if (!Number.isFinite(slopeGCm) || slopeGCm <= 0) return 0;
  return tidy(0.98 * slopeGCm);
}

/** Oscillation-method spring constant k = 4 pi^2 m / T^2 from the load (g) and time10 (s). */
export function springKOsc(loadG: number, time10S: number): number {
  if (!Number.isFinite(loadG) || !Number.isFinite(time10S)) return 0;
  if (loadG <= 0 || time10S <= 0) return 0;
  const period = time10S / 10;
  const value = (4 * Math.PI * Math.PI * (loadG / 1000)) / (period * period);
  return Number.isFinite(value) ? tidy(value) : 0;
}

/** Snaps a requested load dial value onto the 50 g grid inside [50, 350] g. */
export function clampSpringLoadG(loadG: number): number {
  if (!Number.isFinite(loadG)) return SPRING_LOAD_MIN_G;
  const snapped =
    SPRING_LOAD_MIN_G +
    Math.round((loadG - SPRING_LOAD_MIN_G) / SPRING_LOAD_STEP_G) * SPRING_LOAD_STEP_G;
  return Math.min(SPRING_LOAD_MAX_G, Math.max(SPRING_LOAD_MIN_G, snapped));
}

/* ========================================================================== */
/* Pendulum math                                                               */
/* ========================================================================== */

/** Period T = 2 pi sqrt(L / g) in seconds for L in cm. */
export function pendulumPeriodS(lengthCm: number, gMps2: number): number {
  if (!Number.isFinite(lengthCm) || !Number.isFinite(gMps2)) return 0;
  if (lengthCm < 0 || gMps2 <= 0) return 0;
  const period = 2 * Math.PI * Math.sqrt(lengthCm / 100 / gMps2);
  return Number.isFinite(period) ? period : 0;
}

/** Time for 10 oscillations: 10 T. */
export function pendulumTime10S(lengthCm: number, gMps2: number): number {
  return 10 * pendulumPeriodS(lengthCm, gMps2);
}

/** T^2 = 4 pi^2 L / g in s^2 (L in cm, g in m/s^2). */
export function pendulumTSquared(lengthCm: number, gMps2: number): number {
  if (!Number.isFinite(lengthCm) || !Number.isFinite(gMps2)) return 0;
  if (lengthCm < 0 || gMps2 <= 0) return 0;
  const value = (4 * Math.PI * Math.PI * (lengthCm / 100)) / gMps2;
  return Number.isFinite(value) ? tidy(value) : 0;
}

/** The T^2-against-L slope in s^2 per metre: 4 pi^2 / g. */
export function pendulumSlopeS2PerM(gMps2: number): number {
  if (!Number.isFinite(gMps2) || gMps2 <= 0) return 0;
  return tidy((4 * Math.PI * Math.PI) / gMps2);
}

/** g = 4 pi^2 / slope from the T^2-against-L slope in s^2 per metre. */
export function pendulumGFromSlope(slopeS2PerM: number): number {
  if (!Number.isFinite(slopeS2PerM) || slopeS2PerM <= 0) return 0;
  const value = (4 * Math.PI * Math.PI) / slopeS2PerM;
  return Number.isFinite(value) ? tidy(value) : 0;
}

/** Integer length dial clamp inside [60, 120] cm. */
export function clampPendulumLengthCm(lengthCm: number): number {
  if (!Number.isFinite(lengthCm)) return PEND_LENGTH_MIN_CM;
  return Math.min(PEND_LENGTH_MAX_CM, Math.max(PEND_LENGTH_MIN_CM, Math.round(lengthCm)));
}

/** Integer release-angle clamp inside [3, 15] degrees. */
export function clampPendulumAmplitudeDeg(deg: number): number {
  if (!Number.isFinite(deg)) return PEND_AMPLITUDE_MIN_DEG;
  return Math.min(PEND_AMPLITUDE_MAX_DEG, Math.max(PEND_AMPLITUDE_MIN_DEG, Math.round(deg)));
}

/* ========================================================================== */
/* Parallax (dormant-clean)                                                    */
/* ========================================================================== */

/**
 * Apparent-reading shift in cm: sign(eyeDeg) x lcCm x round(|eyeDeg| / 10), capped at 2 LC.
 * Spring lc 0.01 cm -> +/-0.02 cm; pendulum lc 0.1 cm -> +/-0.2 cm. Level eye -> 0.
 */
export function parallaxShiftCm(eyeDeg: number, lcCm: number): number {
  if (!Number.isFinite(eyeDeg) || !Number.isFinite(lcCm) || lcCm <= 0) return 0;
  const clamped = Math.max(-MAX_PARALLAX_DEG, Math.min(MAX_PARALLAX_DEG, eyeDeg));
  const steps = Math.min(2, Math.round(Math.abs(clamped) / 10));
  if (steps === 0) return 0;
  const sign = clamped < 0 ? -1 : 1;
  return tidy(sign * lcCm * steps);
}

/** Integer-snapped eye level in degrees inside +/-20. */
export function clampParallaxDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  return Math.max(-MAX_PARALLAX_DEG, Math.min(MAX_PARALLAX_DEG, Math.round(deg)));
}

/** Seeded initial eye level: +/-[10, 16] degrees when the mess-up is enabled, 0 when OFF. */
export function initialParallaxDeg(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ OSC_PARALLAX_XOR) >>> 0);
  const magnitude = randomInt(rng, 10, 16);
  return rng() < 0.5 ? -magnitude : magnitude;
}

/* ========================================================================== */
/* Dormant mess-up streams (clean bench locked permanently)                    */
/* ========================================================================== */

/** Hanger-alone pointer offset in +/-[0.02, 0.05] cm when enabled, 0 when OFF. */
export function computeRestPointerErrorCm(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ OSC_ZERO_XOR) >>> 0);
  const hundredths = randomInt(rng, 2, 5);
  const sign = rng() < 0.5 ? -1 : 1;
  return tidy((sign * hundredths) / 100);
}

/** Stopwatch resting-zero offset in +/-[0.01, 0.02] s when enabled, 0 when OFF. */
export function computeStopwatchZeroErrorS(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ OSC_ZERO_XOR) >>> 0);
  const hundredths = randomInt(rng, 1, 2);
  const sign = rng() < 0.5 ? -1 : 1;
  return tidy((sign * hundredths) / 100);
}

/* ========================================================================== */
/* Spec tables & seeded generation                                             */
/* ========================================================================== */

export interface SpringChip {
  /** 1-based trial number (matches the Trial 1..6 chip). */
  chip: number;
  /** Load m in grams. */
  loadG: number;
  /** True extension x in cm from the resting pointer. */
  xTrueCm: number;
  /** True time for 10 oscillations in seconds. */
  time10TrueS: number;
  /** True period T in seconds. */
  periodTrueS: number;
}

export interface SpringSpec {
  /** True spring constant in N/m on the 0.5 grid. */
  k: number;
  chips: readonly SpringChip[];
}

export interface PendulumChip {
  chip: number;
  /** Effective length L in cm. */
  lengthCm: number;
  time10TrueS: number;
  periodTrueS: number;
  /** True T^2 in s^2. */
  tSquaredTrueS2: number;
}

export interface PendulumSpec {
  /** True acceleration due to gravity in m/s^2 on the 0.01 grid. */
  g: number;
  /** True T^2-against-L slope in s^2 per metre: 4 pi^2 / g. */
  slopeS2PerM: number;
  chips: readonly PendulumChip[];
}

function buildSpringSpec(k: number, mBaseG: number): SpringSpec {
  const chips: SpringChip[] = [];
  for (let index = 0; index < TRIAL_COUNT; index += 1) {
    const loadG = mBaseG + index * SPRING_LOAD_STEP_G;
    chips.push({
      chip: index + 1,
      loadG,
      xTrueCm: springExtensionCm(loadG, k),
      time10TrueS: springTime10S(loadG, k),
      periodTrueS: springPeriodS(loadG, k),
    });
  }
  return { k, chips };
}

/**
 * Guided benchmark: k = 49.0 N/m with loads 50..300 g, so the load-extension slope is
 * exactly 50 g per cm (k = 0.98 x 50 = 49.0 N/m) and the oscillation rows give
 * k = 4 pi^2 m / T^2 ~ 48.95 N/m — the two methods agree.
 */
export const LEARN_SPRING: SpringSpec = buildSpringSpec(49.0, 50);

/**
 * Deterministic seeded exam spring. Fixed RNG order: kHalf -> mBaseG.
 *   k = kHalf x 0.5 in [40.0, 60.0] N/m; mBase in {50, 100} g; loads step by 50 g.
 */
export function generateSpringSpec(seed: number, mode: ExamMode): SpringSpec {
  if (mode !== 'exam') return LEARN_SPRING;
  const rng = mulberry32(seed || 1);
  const kHalf = randomInt(rng, SPRING_K_MIN_HALF, SPRING_K_MAX_HALF);
  const mBaseG = pickOne(rng, SPRING_LOAD_BASE_CHOICES);
  return buildSpringSpec(kHalf * 0.5, mBaseG);
}

function buildPendulumSpec(g: number, lBaseCm: number, lStepCm: number): PendulumSpec {
  const slopeS2PerM = pendulumSlopeS2PerM(g);
  const chips: PendulumChip[] = [];
  for (let index = 0; index < TRIAL_COUNT; index += 1) {
    const lengthCm = lBaseCm + index * lStepCm;
    const periodTrueS = pendulumPeriodS(lengthCm, g);
    chips.push({
      chip: index + 1,
      lengthCm,
      time10TrueS: 10 * periodTrueS,
      periodTrueS,
      tSquaredTrueS2: pendulumTSquared(lengthCm, g),
    });
  }
  return { g, slopeS2PerM, chips };
}

/**
 * Guided benchmark: g = 9.8 m/s^2 with lengths 70..120 cm; at L = 100 cm the period is
 * 2.007 s — the classic one-metre pendulum ticks almost exactly two seconds.
 */
export const LEARN_PENDULUM: PendulumSpec = buildPendulumSpec(9.8, 70, 10);

/**
 * Deterministic seeded exam pendulum. Fixed RNG order: gHundredths -> lBaseCm -> lStepCm.
 *   g in [9.70, 9.90] m/s^2; lBase in {60, 65, 70} cm; lStep in {8, 10} cm.
 */
export function generatePendulumSpec(seed: number, mode: ExamMode): PendulumSpec {
  if (mode !== 'exam') return LEARN_PENDULUM;
  const rng = mulberry32(seed || 1);
  const gHundredths = randomInt(rng, PEND_G_MIN_CENTI, PEND_G_MAX_CENTI);
  const lBaseCm = pickOne(rng, PEND_L_BASE_CHOICES);
  const lStepCm = pickOne(rng, PEND_L_STEP_CHOICES);
  return buildPendulumSpec(gHundredths / 100, lBaseCm, lStepCm);
}

/* ========================================================================== */
/* Parsing (self-contained — g, s and s^2 are not shared UnitIds)              */
/* ========================================================================== */

export const OSC_SCI_NUMBER_PATTERN = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/;

function oscTrimmed(raw: string): string {
  return typeof raw === 'string' ? raw.trim().replace(/\u2212/g, '-') : '';
}

/** Parses a gram cell: bare number or a trailing g / gm / gram / grams. */
export function parseGramsInput(raw: string): number | null {
  const text = oscTrimmed(raw);
  if (!text) return null;
  const match = OSC_SCI_NUMBER_PATTERN.exec(text);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return null;
  const tail = (match[2] ?? '').trim().toLowerCase();
  if (tail === '' || tail === 'g' || tail === 'gm' || tail === 'gram' || tail === 'grams') {
    return numeric;
  }
  return null;
}

/** Parses a seconds cell: bare number or a trailing s / sec / second / seconds. */
export function parseSecondsInput(raw: string): number | null {
  const text = oscTrimmed(raw);
  if (!text) return null;
  const match = OSC_SCI_NUMBER_PATTERN.exec(text);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return null;
  const tail = (match[2] ?? '').trim().toLowerCase();
  if (tail === '' || tail === 's' || tail === 'sec' || tail === 'second' || tail === 'seconds') {
    return numeric;
  }
  return null;
}

/** Parses a squared-seconds cell: bare number or a trailing s² / s2 / s^2 / sec² / seconds squared. */
export function parseSquaredSecondsInput(raw: string): number | null {
  const text = oscTrimmed(raw);
  if (!text) return null;
  const match = OSC_SCI_NUMBER_PATTERN.exec(text);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return null;
  const tail = (match[2] ?? '').trim();
  if (tail === '') return numeric;
  const compact = tail.toLowerCase().replace(/\s+/g, '');
  if (
    compact === 's²' ||
    compact === 's2' ||
    compact === 's^2' ||
    compact === 'sec²' ||
    compact === 'sec2' ||
    compact === 'sec^2' ||
    compact === 'secondsquared' ||
    compact === 'secondssquared'
  ) {
    return numeric;
  }
  return null;
}

/** Parses a fixed-label result cell: a bare number (scientific notation allowed), nothing else. */
export function parsePlainNumber(raw: string): number | null {
  const text = oscTrimmed(raw);
  if (!text) return null;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/** Parses a cm cell (resting pointer, extension, effective length) against the shared 'cm' unit. */
export function parseReadingInUnit(raw: string, expected: 'cm' = 'cm'): number | null {
  if (typeof raw !== 'string') return null;
  const parsed = parseMeasurement(raw);
  if (!parsed) return null;
  if (parsed.unit === null) {
    return parsed.unknownUnit ? null : parsed.value;
  }
  return convertUnit(parsed.value, parsed.unit, expected);
}

/* ========================================================================== */
/* Viva pools                                                                  */
/* ========================================================================== */

export interface OscillationVivaPrompt {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

export const SPRING_VIVA_POOL: readonly OscillationVivaPrompt[] = [
  {
    id: 'sp-v1',
    question: 'Within the elastic limit, the load–extension graph of a helical spring is',
    options: [
      'a straight line through the extension origin, whose slope carries the spring constant',
      'a parabola opening upward',
      'a U-shaped curve dipping in the middle',
      'a straight line with a sudden break',
    ],
    correctIndex: 0,
    explanation:
      'Within the elastic limit the extension is directly proportional to the load (F = kx), so the load–extension graph is a straight line through the origin whose slope carries the spring constant.',
  },
  {
    id: 'sp-v2',
    question:
      'A 100 g load stretches a spring by 2.00 cm (g = 9.8 m/s²). The spring constant is',
    options: ['49 N/m', '4.9 N/m', '0.49 N/m', '490 N/m'],
    correctIndex: 0,
    explanation:
      'k = mg/x = (0.100 × 9.8) / 0.0200 = 49 N/m — the mass goes in kilograms and the extension in metres.',
  },
  {
    id: 'sp-v3',
    question: 'Why are 10 oscillations timed and then divided by 10?',
    options: [
      'the start/stop error of the watch is shared across ten swings, so the mean period T is much more precise',
      'ten swings store extra energy in the spring',
      'the formula needs exactly ten periods',
      'the watch cannot time a single swing',
    ],
    correctIndex: 0,
    explanation:
      'The personal start/stop error is shared across ten swings, so T = (time for 10) / 10 is far more precise than a single timing.',
  },
  {
    id: 'sp-v4',
    question: 'In k = 4π² m / T² the mass m must be in',
    options: [
      'kilograms — the SI mass, so k comes out in N/m',
      'grams, as read off the slot weights',
      'newtons',
      'any unit, because it cancels',
    ],
    correctIndex: 0,
    explanation:
      'k must come out in N/m, so the mass goes in kilograms: m(kg) = m(g) / 1000 before substituting.',
  },
];

export const PENDULUM_VIVA_POOL: readonly OscillationVivaPrompt[] = [
  {
    id: 'pd-v1',
    question: 'The effective length L of a simple pendulum is measured from',
    options: [
      'the point of suspension to the centre of the bob',
      'the clamp to the top of the bob',
      'the clamp to the bottom of the bob',
      'the bench to the stand',
    ],
    correctIndex: 0,
    explanation:
      'The effective length runs from the point of suspension to the centre of the bob — the thread length plus the radius of the bob.',
  },
  {
    id: 'pd-v2',
    question: 'Why must the bob be displaced by less than about 10°?',
    options: [
      'the period formula T = 2π√(L/g) assumes simple harmonic motion, which holds only for small angular displacements',
      'larger angles snap the thread',
      'the stopwatch cannot follow fast swings',
      'the protractor stops at 10°',
    ],
    correctIndex: 0,
    explanation:
      'T = 2π√(L/g) is the small-angle simple-harmonic result; for large amplitudes the period grows beyond the formula value.',
  },
  {
    id: 'pd-v3',
    question: 'L = 1.00 m gives T² = 4.03 s². The acceleration due to gravity is',
    options: ['≈ 9.80 m/s² (g = 4π²L/T²)', '≈ 39.5 m/s² — π² forgotten', '≈ 0.98 m/s²', '≈ 98 m/s²'],
    correctIndex: 0,
    explanation: 'g = 4π²L / T² = 4π² × 1.00 / 4.03 ≈ 9.80 m/s² — L is already in metre.',
  },
  {
    id: 'pd-v4',
    question: 'The L–T² straight line passes through the origin because',
    options: [
      'zero length means zero period — T² = (4π²/g)L vanishes with L',
      'the origin is a calibration constant',
      'a zero-length pendulum swings fastest',
      'the graph paper forces it',
    ],
    correctIndex: 0,
    explanation:
      'T² = (4π²/g)L is a direct proportion, so T² = 0 when L = 0 — the line must pass through the origin.',
  },
];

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

function pickShuffledPrompt(
  rng: () => number,
  pool: readonly OscillationVivaPrompt[],
): OscillationVivaPrompt {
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

/**
 * Worked-number viva prompts state a concrete result (sp-v2 concludes 49 N/m, pd-v3
 * concludes ~9.80 m/s^2). In exam mode they are withheld whenever the seeded bench truth
 * lands within the result pass band of that worked value, so the prompt never hands the
 * student the answer to the very bell they are measuring. Guided / auto-demo benches keep
 * the full pool: there the bench truth IS the benchmark value shown by design.
 */
export const SPRING_VIVA_WORKED_K_NM = 49.0;
export const SPRING_VIVA_SKIP_BAND_NM = 1.0;
export const PENDULUM_VIVA_WORKED_G_MPS2 = 9.8;
export const PENDULUM_VIVA_SKIP_BAND_MPS2 = 0.2;

/** Id of the one spring prompt withheld in exam mode for this true k, or null when safe. */
export function excludedSpringVivaId(trueKNm: number): string | null {
  if (!Number.isFinite(trueKNm)) return 'sp-v2';
  return Math.abs(trueKNm - SPRING_VIVA_WORKED_K_NM) <= SPRING_VIVA_SKIP_BAND_NM + 1e-9
    ? 'sp-v2'
    : null;
}

/** Id of the one pendulum prompt withheld in exam mode for this true g, or null when safe. */
export function excludedPendulumVivaId(trueGMps2: number): string | null {
  if (!Number.isFinite(trueGMps2)) return 'pd-v3';
  return Math.abs(trueGMps2 - PENDULUM_VIVA_WORKED_G_MPS2) <= PENDULUM_VIVA_SKIP_BAND_MPS2 + 1e-9
    ? 'pd-v3'
    : null;
}

function eligibleVivaPool(
  pool: readonly OscillationVivaPrompt[],
  excludedId: string | null,
): readonly OscillationVivaPrompt[] {
  if (excludedId === null) return pool;
  const filtered = pool.filter((prompt) => prompt.id !== excludedId);
  return filtered.length > 0 ? filtered : pool;
}

/**
 * Seeded spring viva pick + option shuffle (correctIndex follows the shuffle).
 * Guided / auto-demo: full pool, single draw (unchanged). Exam: the worked-number prompt is
 * withheld when it collides with the seeded k, still a single draw over the eligible pool —
 * so every non-colliding seed picks exactly as before.
 */
export function pickSpringViva(
  seed: number,
  mode: ExamMode = 'learn',
  trueKNm?: number,
): OscillationVivaPrompt {
  const rng = mulberry32((seed ^ SPR_VIVA_XOR) >>> 0);
  const exam = mode === 'exam';
  const truthKNm =
    typeof trueKNm === 'number' && Number.isFinite(trueKNm)
      ? trueKNm
      : exam
        ? generateSpringSpec(seed, 'exam').k
        : Number.NaN;
  const pool = eligibleVivaPool(
    SPRING_VIVA_POOL,
    exam ? excludedSpringVivaId(truthKNm) : null,
  );
  return pickShuffledPrompt(rng, pool);
}

/**
 * Seeded pendulum viva pick + option shuffle (correctIndex follows the shuffle).
 * Guided / auto-demo: full pool, single draw (unchanged). Exam: the worked-number prompt is
 * withheld when it collides with the seeded g, still a single draw over the eligible pool.
 */
export function pickPendulumViva(
  seed: number,
  mode: ExamMode = 'learn',
  trueGMps2?: number,
): OscillationVivaPrompt {
  const rng = mulberry32((seed ^ PD_VIVA_XOR) >>> 0);
  const exam = mode === 'exam';
  const truthGMps2 =
    typeof trueGMps2 === 'number' && Number.isFinite(trueGMps2)
      ? trueGMps2
      : exam
        ? generatePendulumSpec(seed, 'exam').g
        : Number.NaN;
  const pool = eligibleVivaPool(
    PENDULUM_VIVA_POOL,
    exam ? excludedPendulumVivaId(truthGMps2) : null,
  );
  return pickShuffledPrompt(rng, pool);
}

/* ========================================================================== */
/* Arrangement shuffle                                                         */
/* ========================================================================== */

export const SPR_ARRANGEMENT_IDS = ['sp-correct', 'sp-scale-away', 'sp-spring-angled'] as const;
export type SpringArrangementId = (typeof SPR_ARRANGEMENT_IDS)[number];

export const PD_ARRANGEMENT_IDS = ['pd-correct', 'pd-length-to-top', 'pd-amplitude-big'] as const;
export type PendulumArrangementId = (typeof PD_ARRANGEMENT_IDS)[number];

/** Seeded display order of the 3 spring bench-arrangement mini diagrams. */
export function spArrangementOrder(seed: number): SpringArrangementId[] {
  const rng = mulberry32((seed ^ SPR_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, SPR_ARRANGEMENT_IDS);
}

/** Seeded display order of the 3 pendulum bench-arrangement mini diagrams. */
export function pdArrangementOrder(seed: number): PendulumArrangementId[] {
  const rng = mulberry32((seed ^ PD_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, PD_ARRANGEMENT_IDS);
}

/* ========================================================================== */
/* 18-mark DHSE grading — helical spring                                       */
/* ========================================================================== */

export interface SpringFormulaChecks {
  hookesFx: boolean;
  kFromLoad: boolean;
  periodMk: boolean;
  kOscFormula: boolean;
  hookePrinciple: boolean;
}

export interface SpringAttemptRow {
  /** Trial chip (1..6) active when the row was logged. */
  trialSlot: number;
  /** Load m, catalog key `load`. */
  loadRaw: string;
  /** Extension x, key `extension`. */
  extensionRaw: string;
  /** Time for 10 oscillations, key `time10`. */
  time10Raw: string;
  /** Period T, key `period`. */
  periodRaw: string;
}

/** Captured at logging: the bench truth of the trial the row was logged against. */
export interface SpringRowTruth {
  chip: number;
  loadG: number;
  xTrueCm: number;
  time10TrueS: number;
  periodTrueS: number;
}

export interface SpringRowVerdict {
  trialSlot: number;
  reused: boolean;
  loadOk: boolean;
  extensionOk: boolean;
  time10Ok: boolean;
  periodOk: boolean;
  ok: boolean;
}

export interface SpringAttemptInput {
  spec: SpringSpec;
  /** Dormant resting-pointer offset of the clean bench (0; dormant stream). */
  trueZeroErrorCm: number;
  formulaFlags: SpringFormulaChecks;
  arrangementVerified: boolean;
  /** Hanger-alone pointer reading typed by the student, in cm (null when blank). */
  enteredZeroCm: number | null;
  rows: readonly SpringAttemptRow[];
  /** Per-row live truth captured at the instant of logging (same order as rows). */
  truths: readonly SpringRowTruth[];
  /** Spring constant from the load-extension graph, fixed-label N/m cell. */
  kLoadResult: string;
  /** Spring constant from the oscillation method, fixed-label N/m cell. */
  kOscResult: string;
  vivaCorrect: boolean;
}

export interface SpringGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: SpringRowVerdict[];
  trueValues: {
    k: number;
  };
}

/**
 * Grades a full helical-spring attempt against the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (four formulas + the Hooke/SHM principle, 1 each)
 *   - Apparatus Setup: 2 (correct arrangement 1 + resting pointer within ±0.01 cm 1)
 *   - Performance & Observations: 6 (1 per trial chip: load ±1 g, extension ±0.01 cm,
 *     time10 ±0.01 s, period ±0.001 s against the truth captured at logging)
 *   - Calculation & Result with SI Unit: 4 (k from the graph within ±2% = 2,
 *     k from oscillation within ±2% = 1, +1 valid unit)
 *   - Viva: 1
 */
export function gradeSpringAttempt(input: SpringAttemptInput): SpringGradeResult {
  const notes: string[] = [];
  const spec = input.spec;

  // 1. Formula & Principle (5 marks)
  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.hookesFx === true ? 1 : 0) +
    (flags && flags.kFromLoad === true ? 1 : 0) +
    (flags && flags.periodMk === true ? 1 : 0) +
    (flags && flags.kOscFormula === true ? 1 : 0) +
    (flags && flags.hookePrinciple === true ? 1 : 0);

  // 2. Apparatus Setup (2 marks)
  let setupMarks = input.arrangementVerified === true ? 1 : 0;
  const enteredZero =
    typeof input.enteredZeroCm === 'number' && Number.isFinite(input.enteredZeroCm)
      ? input.enteredZeroCm
      : null;
  const zeroError = Number.isFinite(input.trueZeroErrorCm) ? input.trueZeroErrorCm : 0;
  const trueZeroCm = SPRING_REST_POINTER_CM + zeroError;
  const zeroOk =
    enteredZero !== null && Math.abs(enteredZero - trueZeroCm) <= SPRING_X_TOL_CM + 1e-9;
  if (zeroOk) setupMarks += 1;

  // 3. Performance & Observations (6 marks — 1 per chip, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  let loadOff = false;
  let extensionOff = false;
  let time10Off = false;
  let periodOff = false;
  const usedSlots = new Set<number>();
  const rowResults: SpringRowVerdict[] = [];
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
      slot <= TRIAL_COUNT &&
      index < TRIAL_COUNT &&
      !usedSlots.has(slot);
    if (!slotValid) {
      reusedSlot = true;
      rowResults.push({
        trialSlot: Number.isFinite(slot) ? slot : 0,
        reused: true,
        loadOk: false,
        extensionOk: false,
        time10Ok: false,
        periodOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);

    const truth = truths[index];
    const truthLoad = truth && Number.isFinite(truth.loadG) ? truth.loadG : null;
    const truthX = truth && Number.isFinite(truth.xTrueCm) ? truth.xTrueCm : null;
    const truthTime10 = truth && Number.isFinite(truth.time10TrueS) ? truth.time10TrueS : null;
    const truthPeriod = truth && Number.isFinite(truth.periodTrueS) ? truth.periodTrueS : null;

    const parsedLoad = parseGramsInput(row.loadRaw);
    const parsedX = parseReadingInUnit(row.extensionRaw, 'cm');
    const parsedTime10 = parseSecondsInput(row.time10Raw);
    const parsedPeriod = parseSecondsInput(row.periodRaw);

    const loadOk =
      parsedLoad !== null &&
      truthLoad !== null &&
      Math.abs(parsedLoad - truthLoad) <= SPRING_LOAD_TOL_G + 1e-9;
    const extensionOk =
      parsedX !== null &&
      truthX !== null &&
      Math.abs(parsedX - truthX) <= SPRING_X_TOL_CM + 1e-9;
    const time10Ok =
      parsedTime10 !== null &&
      truthTime10 !== null &&
      Math.abs(parsedTime10 - truthTime10) <= SPRING_TIME_TOL_S + 1e-9;
    const periodOk =
      parsedPeriod !== null &&
      truthPeriod !== null &&
      Math.abs(parsedPeriod - truthPeriod) <= SPRING_T_TOL_S + 1e-9;

    const ok = loadOk && extensionOk && time10Ok && periodOk;
    if (ok) performanceMarks += 1;
    if (!loadOk) loadOff = true;
    if (!extensionOk) extensionOff = true;
    if (!time10Ok) time10Off = true;
    if (!periodOk) periodOff = true;
    rowResults.push({
      trialSlot: slot,
      reused: false,
      loadOk,
      extensionOk,
      time10Ok,
      periodOk,
      ok,
    });
  });
  if (reusedSlot) notes.push('trial_slot_reused');
  if (loadOff) notes.push('load_off');
  if (extensionOff) notes.push('extension_off');
  if (time10Off) notes.push('time10_off');
  if (periodOff) notes.push('period_off');

  // 4. Calculation & Result with SI Unit (4 marks: kLoad 2 + kOsc 1 + unit 1)
  const trueK = Number.isFinite(spec.k) && spec.k > 0 ? spec.k : 0;
  let calcMarks = 0;
  let allUnitsValid = true;
  let missingOrWrongUnit = false;
  let anyResultEntered = false;

  {
    const trimmed = typeof input.kLoadResult === 'string' ? input.kLoadResult.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parsePlainNumber(trimmed);
      if (parsed === null) {
        allUnitsValid = false;
        missingOrWrongUnit = true;
      } else if (trueK > 0 && Math.abs(parsed - trueK) <= (K_TOL_PCT / 100) * trueK + 1e-12) {
        calcMarks += 2;
      }
    }
  }

  {
    const trimmed = typeof input.kOscResult === 'string' ? input.kOscResult.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parsePlainNumber(trimmed);
      if (parsed === null) {
        allUnitsValid = false;
        missingOrWrongUnit = true;
      } else if (trueK > 0 && Math.abs(parsed - trueK) <= (K_TOL_PCT / 100) * trueK + 1e-12) {
        calcMarks += 1;
      }
    }
  }

  if (missingOrWrongUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) calcMarks += 1;

  // 5. Viva (1 mark)
  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Arrangement verified and the hanger-alone pointer reading is within ±0.01 cm of the resting mark.'
      : !input.arrangementVerified && !zeroOk
        ? 'Tap the correct bench arrangement and record the pointer reading with the hanger alone.'
        : !input.arrangementVerified
          ? 'Resting pointer matches; tap the bench with the spring vertical on the rigid support and the scale right beside the pointer.'
          : 'Arrangement verified; note the pointer position with the hanger alone and enter it in centimetres.';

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
          ? 'All four spring formulas and the Hooke/SHM principle confirmed.'
          : 'Confirm F = k x, k = m g / x, T = 2π√(m/k), k = 4π²m/T² and the Hooke/SHM principle to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows match the captured bench truth: load ±1 g, extension ±0.01 cm, time10 ±0.01 s and period ±0.001 s.'
          : performanceMarks +
            ' of 6 trial rows matched the captured bench truth within the least-count tolerances.',
      calculation:
        calcMarks === 4
          ? 'Both spring constant values match the true k within ±2% with a valid unit.'
          : missingOrWrongUnit
            ? 'Check the result cells carry plain numbers in the fixed N/m label and re-verify both k values.'
            : 'Compare both k values with the true spring constant (±2%): the graph k = 0.98 × slope and the oscillation mean k = 4π²m/T².',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: {
      k: trueK,
    },
  };
}

/* ========================================================================== */
/* 18-mark DHSE grading — simple pendulum                                      */
/* ========================================================================== */

export interface PendulumFormulaChecks {
  periodFormula: boolean;
  t2Line: boolean;
  gSlope: boolean;
  smallAngle: boolean;
  effectiveLength: boolean;
}

export interface PendulumAttemptRow {
  /** Trial chip (1..6) active when the row was logged. */
  trialSlot: number;
  /** Effective length L, catalog key `length`. */
  lengthRaw: string;
  /** Time for 10 oscillations, key `time10`. */
  time10Raw: string;
  /** Period T, key `period`. */
  periodRaw: string;
  /** T^2, key `t_squared`. */
  tSquaredRaw: string;
}

/** Captured at logging: the bench truth of the trial the row was logged against. */
export interface PendulumRowTruth {
  chip: number;
  lengthCm: number;
  time10TrueS: number;
  periodTrueS: number;
  tSquaredTrueS2: number;
}

export interface PendulumRowVerdict {
  trialSlot: number;
  reused: boolean;
  lengthOk: boolean;
  time10Ok: boolean;
  periodOk: boolean;
  tSquaredOk: boolean;
  ok: boolean;
}

export interface PendulumAttemptInput {
  spec: PendulumSpec;
  /** Dormant stopwatch resting-zero offset of the clean bench (0; dormant stream). */
  trueZeroErrorS: number;
  formulaFlags: PendulumFormulaChecks;
  arrangementVerified: boolean;
  /** Stopwatch zero-check value typed by the student, in seconds (null when blank). */
  enteredZeroS: number | null;
  rows: readonly PendulumAttemptRow[];
  /** Per-row live truth captured at the instant of logging (same order as rows). */
  truths: readonly PendulumRowTruth[];
  /** Slope of the L-T^2 line with L in metre, fixed-label s^2/m cell. */
  slopeResult: string;
  /** Acceleration due to gravity from the slope, fixed-label m/s^2 cell. */
  gResult: string;
  vivaCorrect: boolean;
}

export interface PendulumGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: PendulumRowVerdict[];
  trueValues: {
    g: number;
    slopeS2PerM: number;
  };
}

/**
 * Grades a full simple-pendulum attempt against the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (two formulas, g = 4π²/slope, the small-angle condition and
 *     the effective-length definition, 1 each)
 *   - Apparatus Setup: 2 (correct arrangement 1 + stopwatch zero check within ±0.01 s 1)
 *   - Performance & Observations: 6 (1 per trial chip: L ±0.1 cm, time10 ±0.01 s,
 *     period ±0.001 s, T^2 ±0.003 s^2 against the truth captured at logging)
 *   - Calculation & Result with SI Unit: 4 (slope within ±2% = 1, g within ±2% = 2, +1 unit)
 *   - Viva: 1
 */
export function gradePendulumAttempt(input: PendulumAttemptInput): PendulumGradeResult {
  const notes: string[] = [];
  const spec = input.spec;

  // 1. Formula & Principle (5 marks)
  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.periodFormula === true ? 1 : 0) +
    (flags && flags.t2Line === true ? 1 : 0) +
    (flags && flags.gSlope === true ? 1 : 0) +
    (flags && flags.smallAngle === true ? 1 : 0) +
    (flags && flags.effectiveLength === true ? 1 : 0);

  // 2. Apparatus Setup (2 marks)
  let setupMarks = input.arrangementVerified === true ? 1 : 0;
  const enteredZero =
    typeof input.enteredZeroS === 'number' && Number.isFinite(input.enteredZeroS)
      ? input.enteredZeroS
      : null;
  const zeroError = Number.isFinite(input.trueZeroErrorS) ? input.trueZeroErrorS : 0;
  const zeroOk = enteredZero !== null && Math.abs(enteredZero - zeroError) <= PEND_TIME_TOL_S + 1e-9;
  if (zeroOk) setupMarks += 1;

  // 3. Performance & Observations (6 marks — 1 per chip, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  let lengthOff = false;
  let time10Off = false;
  let periodOff = false;
  let tSquaredOff = false;
  const usedSlots = new Set<number>();
  const rowResults: PendulumRowVerdict[] = [];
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
      slot <= TRIAL_COUNT &&
      index < TRIAL_COUNT &&
      !usedSlots.has(slot);
    if (!slotValid) {
      reusedSlot = true;
      rowResults.push({
        trialSlot: Number.isFinite(slot) ? slot : 0,
        reused: true,
        lengthOk: false,
        time10Ok: false,
        periodOk: false,
        tSquaredOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);

    const truth = truths[index];
    const truthL = truth && Number.isFinite(truth.lengthCm) ? truth.lengthCm : null;
    const truthTime10 = truth && Number.isFinite(truth.time10TrueS) ? truth.time10TrueS : null;
    const truthPeriod = truth && Number.isFinite(truth.periodTrueS) ? truth.periodTrueS : null;
    const truthT2 =
      truth && Number.isFinite(truth.tSquaredTrueS2) ? truth.tSquaredTrueS2 : null;

    const parsedL = parseReadingInUnit(row.lengthRaw, 'cm');
    const parsedTime10 = parseSecondsInput(row.time10Raw);
    const parsedPeriod = parseSecondsInput(row.periodRaw);
    const parsedT2 = parseSquaredSecondsInput(row.tSquaredRaw);

    const lengthOk =
      parsedL !== null && truthL !== null && Math.abs(parsedL - truthL) <= PEND_L_TOL_CM + 1e-9;
    const time10Ok =
      parsedTime10 !== null &&
      truthTime10 !== null &&
      Math.abs(parsedTime10 - truthTime10) <= PEND_TIME_TOL_S + 1e-9;
    const periodOk =
      parsedPeriod !== null &&
      truthPeriod !== null &&
      Math.abs(parsedPeriod - truthPeriod) <= PEND_T_TOL_S + 1e-9;
    const tSquaredOk =
      parsedT2 !== null && truthT2 !== null && Math.abs(parsedT2 - truthT2) <= PEND_T2_TOL_S2 + 1e-9;

    const ok = lengthOk && time10Ok && periodOk && tSquaredOk;
    if (ok) performanceMarks += 1;
    if (!lengthOk) lengthOff = true;
    if (!time10Ok) time10Off = true;
    if (!periodOk) periodOff = true;
    if (!tSquaredOk) tSquaredOff = true;
    rowResults.push({
      trialSlot: slot,
      reused: false,
      lengthOk,
      time10Ok,
      periodOk,
      tSquaredOk,
      ok,
    });
  });
  if (reusedSlot) notes.push('trial_slot_reused');
  if (lengthOff) notes.push('length_off');
  if (time10Off) notes.push('time10_off');
  if (periodOff) notes.push('period_off');
  if (tSquaredOff) notes.push('t_squared_off');

  // 4. Calculation & Result with SI Unit (4 marks: slope 1 + g 2 + unit 1)
  const trueG = Number.isFinite(spec.g) && spec.g > 0 ? spec.g : 0;
  const trueSlope =
    Number.isFinite(spec.slopeS2PerM) && spec.slopeS2PerM > 0
      ? spec.slopeS2PerM
      : pendulumSlopeS2PerM(trueG);
  let calcMarks = 0;
  let allUnitsValid = true;
  let missingOrWrongUnit = false;
  let anyResultEntered = false;

  {
    const trimmed = typeof input.slopeResult === 'string' ? input.slopeResult.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parsePlainNumber(trimmed);
      if (parsed === null) {
        allUnitsValid = false;
        missingOrWrongUnit = true;
      } else if (
        trueSlope > 0 &&
        Math.abs(parsed - trueSlope) <= (SLOPE_TOL_PCT / 100) * trueSlope + 1e-12
      ) {
        calcMarks += 1;
      }
    }
  }

  {
    const trimmed = typeof input.gResult === 'string' ? input.gResult.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parsePlainNumber(trimmed);
      if (parsed === null) {
        allUnitsValid = false;
        missingOrWrongUnit = true;
      } else if (trueG > 0 && Math.abs(parsed - trueG) <= (G_TOL_PCT / 100) * trueG + 1e-12) {
        calcMarks += 2;
      }
    }
  }

  if (missingOrWrongUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) calcMarks += 1;

  // 5. Viva (1 mark)
  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Arrangement verified and the stopwatch zero check is within ±0.01 s of zero.'
      : !input.arrangementVerified && !zeroOk
        ? 'Tap the correct bench arrangement and record the stopwatch zero check.'
        : !input.arrangementVerified
          ? 'Zero check matches; tap the bench with the thread on the clamp stand and L measured to the centre of the bob.'
          : 'Arrangement verified; reset the stopwatch, confirm 0.00 s and enter the zero check in seconds.';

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
          ? 'Both pendulum formulas, g = 4π²/slope, the small-angle condition and the effective-length definition confirmed.'
          : 'Confirm T = 2π√(L/g), T² = (4π²/g)L, g = 4π²/slope, the less-than-10° small-angle condition and the effective-length definition to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows match the captured bench truth: L ±0.1 cm, time10 ±0.01 s, period ±0.001 s and T² ±0.003 s².'
          : performanceMarks +
            ' of 6 trial rows matched the captured bench truth within the least-count tolerances.',
      calculation:
        calcMarks === 4
          ? 'The slope (in s² per metre) and g = 4π²/slope both match the true values within ±2% with a valid unit.'
          : missingOrWrongUnit
            ? 'Check the result cells carry plain numbers in the fixed unit labels and re-verify the slope and g.'
            : 'Convert L to metre first: slope = ΔT²/ΔL in s² per metre, then g = 4π²/slope (±2%).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: {
      g: trueG,
      slopeS2PerM: trueSlope,
    },
  };
}

/* ========================================================================== */
/* Zero-blue audit                                                             */
/* ========================================================================== */

const OSC_ENGINE_HEXES = [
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

/** Every hex colour literal owned by the oscillation engine module (audited for zero blue). */
export function listOscillationHexes(): string[] {
  return [...OSC_ENGINE_HEXES];
}
