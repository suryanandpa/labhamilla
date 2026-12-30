/**
 * Pure Titration Rig engine (TASK-003, MIT License).
 *
 * Zero React imports, zero Math.random(), zero float drift:
 *   - Burette volume is stored in integer hundredths of a mL (0..5000 = 0.00..50.00 mL).
 *   - Guided Practice / Watch How use the fixed benchmark N1 = 0.10 N, V1 = 16.00 mL,
 *     N2 = 0.08 N, mass/L = 5.04 g/L (the catalog viva problem).
 *   - Exam Test rolls N1 in [0.08, 0.12] N (0.01 step) and V1 in [12.00, 24.00] mL
 *     (0.20 step) from mulberry32(seed) and derives exact N2 and mass/L.
 *   - KMnO4 is read at the UPPER meniscus; every colour is warm / crimson-magenta
 *     (R > B, never blue-dominant) and exported here for the zero-blue unit test.
 */
import type { ExamMode } from '@/types';
import type { RubricBreakdown, RubricItemSpec } from '@/types/rubric';
import { gradeAttempt } from '@/utils/rubricGrader';
import { mulberry32 } from '@/utils/seededRandom';

/* ----------------------------- Constants ----------------------------- */

export const BURETTE_CAPACITY_HUNDREDTHS = 5000;
export const BURETTE_CAPACITY_ML = 50;
export const DROP_FINE_HUNDREDTHS = 5;
export const DROP_STANDARD_HUNDREDTHS = 10;
export const STREAM_HALF_HUNDREDTHS = 50;
export const STREAM_FULL_HUNDREDTHS = 100;

export const PIPETTE_VOLUME_ML = 20;
export const DILUTE_ACID_VOLUME_ML = 10;
export const OXALIC_MOLAR_MASS = 126;
export const OXALIC_EQUIVALENT_WEIGHT = 63;

export const COLD_MAX_C = 55;
export const WARM_IDEAL_MIN_C = 60;
export const WARM_IDEAL_MAX_C = 70;
export const WARM_MAX_C = 75;
export const WARM_TARGET_C = 65;

export const ENDPOINT_TOLERANCE_HUNDREDTHS = 10;
export const NEAR_ENDPOINT_WINDOW_HUNDREDTHS = 100;
export const CONCORDANCE_WINDOW_HUNDREDTHS = 20;
export const CONCORDANT_TRIALS_REQUIRED = 2;
export const OVERSHOOT_MAGENTA_HUNDREDTHS = 150;
export const COLD_MUDDY_DELIVERY_HUNDREDTHS = 200;

export const MAX_PARALLAX_DEG = 20;
export const STICKY_TRIGGER_WINDOW_HUNDREDTHS = 50;
export const STICKY_BONUS_MIN_HUNDREDTHS = 5;
export const STICKY_BONUS_MAX_HUNDREDTHS = 15;

export const PRE_GATE_SECONDS = 300;
export const CHEMISTRY_PAPER_TOTAL_MARKS = 40;
export const CHEMISTRY_RECORD_BOOK_MARKS = 4;
export const INTERNAL_SPLIT_NOTE =
  'Internal titration sub-mark split pending official DHSE circular verification (DEC-011).';

/* --------------------------- Zero-blue palette -------------------------- */

/** Strict R > B KMnO4 / flask palette (DESIGN.md v3.0 zero-blue gate). */
export const TITRATION_PALETTE = {
  /** KMnO4 burette liquid (primary). */
  kmno4Liquid: '#9E1B52',
  /** KMnO4 depth / falling drop. */
  kmno4Deep: '#B51D5C',
  /** KMnO4 upper-meniscus highlight rim. */
  meniscusRim: '#E85D8F',
  /** Permanent faint pale-pink endpoint in the flask. */
  palePink: '#F7C6D4',
  /** Transient pink flash near the endpoint. */
  transientPink: '#F2A7BD',
  /** Over-titrated deep magenta. */
  overshootMagenta: '#C2255C',
  /** Muddy-brown MnO2 fail state. */
  muddyBrown: '#7A4B2A',
  /** Clear warm-cream oxalic acid. */
  clearOxalic: '#FFF4E6',
} as const;

export type FlaskState =
  | 'colourless'
  | 'transient-pink'
  | 'pale-pink'
  | 'overshoot-magenta'
  | 'muddy-brown';

export const FLASK_FILL: Readonly<Record<FlaskState, string>> = {
  colourless: TITRATION_PALETTE.clearOxalic,
  'transient-pink': TITRATION_PALETTE.transientPink,
  'pale-pink': TITRATION_PALETTE.palePink,
  'overshoot-magenta': TITRATION_PALETTE.overshootMagenta,
  'muddy-brown': TITRATION_PALETTE.muddyBrown,
};

export const FLASK_STATE_LABELS: Readonly<Record<FlaskState, string>> = {
  colourless: 'Colourless',
  'transient-pink': 'Transient pink flash',
  'pale-pink': 'Permanent pale pink',
  'overshoot-magenta': 'Deep magenta (overshot)',
  'muddy-brown': 'Muddy brown MnO2',
};

/** Every hex literal owned by the titration rig, for the zero-blue audit test. */
export function listTitrationHexes(): string[] {
  return [...Object.values(TITRATION_PALETTE)];
}

/* ------------------------------ Tiny helpers ---------------------------- */

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/* --------------------------- Burette integer math ------------------------ */

/** Clamps a hundredths reading into [0, 5000]; non-finite input becomes 0. */
export function clampBurette(hundredths: number): number {
  if (!Number.isFinite(hundredths)) return 0;
  return Math.min(BURETTE_CAPACITY_HUNDREDTHS, Math.max(0, Math.round(hundredths)));
}

/** Converts millilitres to integer hundredths (e.g. 16.35 -> 1635). */
export function toHundredths(ml: number): number {
  if (!Number.isFinite(ml)) return 0;
  return Math.round(ml * 100);
}

/** Formats integer hundredths as a two-decimal burette reading (1635 -> "16.35"). */
export function formatBuretteReading(hundredths: number): string {
  return (clampBurette(hundredths) / 100).toFixed(2);
}

/** Final burette reading = initial reading + delivered volume, clamped to 50.00 mL. */
export function buretteReadingHundredths(
  initialHundredths: number,
  deliveredHundredths: number,
): number {
  const delivered = Number.isFinite(deliveredHundredths) ? Math.round(deliveredHundredths) : 0;
  return clampBurette(clampBurette(initialHundredths) + delivered);
}

/** Liquid left in a 50.00 mL burette below a given reading. */
export function remainingLiquidHundredths(readingHundredths: number): number {
  return clampBurette(BURETTE_CAPACITY_HUNDREDTHS - clampBurette(readingHundredths));
}

/** Titre (final - initial) in integer hundredths; never negative. */
export function trialTitreHundredths(
  initialHundredths: number,
  finalHundredths: number,
): number {
  return Math.max(0, clampBurette(finalHundredths) - clampBurette(initialHundredths));
}

export interface BuretteTick {
  /** Tick value in integer hundredths (multiples of 5). */
  hundredths: number;
  /** Tick value in mL. */
  ml: number;
  /** True every 0.10 mL. */
  major: boolean;
  /** True every 0.05 mL half-division. */
  half: boolean;
  /** Label on labelled ticks (e.g. "16.0"), otherwise null. */
  label: string | null;
}

/**
 * Upper-meniscus graduation ticks around a centre reading, every 0.05 mL (5 hundredths).
 * Major ticks mark 0.10 mL; half-division ticks mark 0.05 mL. Labels are emitted on
 * multiples of labelEveryHundredths (default 0.50 mL).
 */
export function buretteGraduationTicks(
  centerHundredths: number,
  spanHundredths: number = 60,
  labelEveryHundredths: number = 50,
): BuretteTick[] {
  const center = clampBurette(centerHundredths);
  const span = Math.max(
    0,
    Number.isFinite(spanHundredths) ? Math.round(spanHundredths) : 60,
  );
  const labelEvery =
    Number.isFinite(labelEveryHundredths) && labelEveryHundredths > 0
      ? Math.round(labelEveryHundredths)
      : 50;
  const first = Math.max(0, Math.ceil((center - span) / 5) * 5);
  const last = Math.min(BURETTE_CAPACITY_HUNDREDTHS, Math.floor((center + span) / 5) * 5);
  const ticks: BuretteTick[] = [];
  for (let h = first; h <= last; h += 5) {
    const major = h % 10 === 0;
    ticks.push({
      hundredths: h,
      ml: h / 100,
      major,
      half: !major,
      label: h % labelEvery === 0 ? (h / 100).toFixed(1) : null,
    });
  }
  return ticks;
}

/* ------------------------------ Parallax -------------------------------- */

/** Clamps an eye-level angle to [-20, +20] whole degrees. */
export function clampParallaxDeg(eyeAngleDeg: number): number {
  if (!Number.isFinite(eyeAngleDeg)) return 0;
  return Math.min(MAX_PARALLAX_DEG, Math.max(-MAX_PARALLAX_DEG, Math.round(eyeAngleDeg)));
}

/** Shift in hundredths (1 degree = 0.01 mL, max +/-0.20 mL); 0 when the mess-up is off or centred. */
export function parallaxShiftHundredths(eyeAngleDeg: number, enabled: boolean): number {
  if (!enabled) return 0;
  return clampParallaxDeg(eyeAngleDeg);
}

/** Apparent upper-meniscus reading seen through the loupe (true reading + parallax shift). */
export function apparentReadingHundredths(
  trueReadingHundredths: number,
  eyeAngleDeg: number,
  enabled: boolean,
): number {
  return clampBurette(
    clampBurette(trueReadingHundredths) + parallaxShiftHundredths(eyeAngleDeg, enabled),
  );
}

/** Deterministic non-zero starting eye angle for a parallax mess-up attempt. */
export function initialParallaxDeg(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed >>> 0) ^ 0x7a3c1b5d);
  const magnitude = 6 + Math.floor(rng() * 9);
  return rng() < 0.5 ? magnitude : -magnitude;
}

/* --------------------------- Sticky stopcock ----------------------------- */

export interface StickyStepResult {
  /** Delivered volume (hundredths) actually added to the flask after the sticky bonus. */
  deliveredHundredths: number;
  /** Requested step after 50.00 mL clamping (before the sticky bonus). */
  requestedHundredths: number;
  /** Extra volume injected by the sticky stopcock (0 unless fired). */
  bonusHundredths: number;
  /** True when this step entered the endpoint window and the stopcock stuck. */
  stickyFired: boolean;
}

/**
 * Applies one stream/drop step with the optional DEC-020 sticky stopcock.
 * When a step enters the 0.50 mL window before the endpoint, a deterministic extra
 * 0.05..0.15 mL drop is injected once via mulberry32(seed).
 */
export function applyStickyStopcock(
  currentHundredths: number,
  stepHundredths: number,
  vTrueHundredths: number,
  seed: number,
  enabled: boolean,
): StickyStepResult {
  const current = clampBurette(currentHundredths);
  const step = Math.max(0, Number.isFinite(stepHundredths) ? Math.round(stepHundredths) : 0);
  const base = clampBurette(current + step);
  const requested = base - current;
  const target = clampBurette(vTrueHundredths);
  if (!enabled || step <= 0) {
    return {
      deliveredHundredths: base,
      requestedHundredths: requested,
      bonusHundredths: 0,
      stickyFired: false,
    };
  }
  const windowStart = target - STICKY_TRIGGER_WINDOW_HUNDREDTHS;
  const crossed =
    current < windowStart &&
    base >= windowStart &&
    base <= target + STICKY_TRIGGER_WINDOW_HUNDREDTHS;
  if (!crossed) {
    return {
      deliveredHundredths: base,
      requestedHundredths: requested,
      bonusHundredths: 0,
      stickyFired: false,
    };
  }
  const rng = mulberry32(((seed >>> 0) ^ 0x6d2b79f5 ^ (current * 2654435761)) >>> 0);
  const span = STICKY_BONUS_MAX_HUNDREDTHS - STICKY_BONUS_MIN_HUNDREDTHS + 1;
  const bonus = STICKY_BONUS_MIN_HUNDREDTHS + Math.floor(rng() * span);
  const delivered = clampBurette(base + bonus);
  return {
    deliveredHundredths: delivered,
    requestedHundredths: requested,
    bonusHundredths: delivered - base,
    stickyFired: true,
  };
}

/* ------------------------- Deterministic experiment spec ---------------- */

export interface TitrationSpec {
  /** Standard KMnO4 Normality supplied by the examiner (N1). */
  n1: number;
  /** True Normality of the given oxalic acid (N2). */
  n2True: number;
  /** True endpoint titre V1 in integer hundredths. */
  vTrueHundredths: number;
  /** True mass of hydrated oxalic acid per litre (g/L). */
  massPerLitreTrue: number;
  /** Pipetted volume of oxalic acid V2 (mL). */
  v2Ml: number;
  /** Equivalent weight of H2C2O4.2H2O (g/eq). */
  equivalentWeight: number;
}

/**
 * Rolls the titration spec. Guided Practice / Watch How use the fixed benchmark
 * (0.10 N, 16.00 mL, 0.08 N, 5.04 g/L). Exam Test rolls deterministically from seed:
 * N1 in [0.08, 0.12] N (0.01 step) and V1 in [12.00, 24.00] mL (0.20 step).
 */
export function generateTitrationSpec(seed: number, mode: ExamMode): TitrationSpec {
  if (mode !== 'exam') {
    return {
      n1: 0.1,
      n2True: 0.08,
      vTrueHundredths: 1600,
      massPerLitreTrue: 5.04,
      v2Ml: PIPETTE_VOLUME_ML,
      equivalentWeight: OXALIC_EQUIVALENT_WEIGHT,
    };
  }
  const rng = mulberry32(((seed >>> 0) ^ 0x2f6e2b1d) >>> 0);
  const n1Hundredths = 8 + Math.floor(rng() * 5);
  const vTrueHundredths = 1200 + 20 * Math.floor(rng() * 61);
  const n1 = n1Hundredths / 100;
  const n2True = normalityFromTitre(n1, vTrueHundredths);
  const massPerLitreTrue = massPerLitreFromNormality(n2True);
  return {
    n1,
    n2True,
    vTrueHundredths,
    massPerLitreTrue,
    v2Ml: PIPETTE_VOLUME_ML,
    equivalentWeight: OXALIC_EQUIVALENT_WEIGHT,
  };
}

/* ----------------------------- Stoichiometry ---------------------------- */

/** N2 = N1 x V1 / V2 (Normality only); V1 is in hundredths, V2 in mL. */
export function normalityFromTitre(
  n1: number,
  v1Hundredths: number,
  v2Ml: number = PIPETTE_VOLUME_ML,
): number {
  if (!Number.isFinite(n1) || !Number.isFinite(v1Hundredths) || !Number.isFinite(v2Ml) || v2Ml <= 0) {
    return 0;
  }
  const v1Ml = clampBurette(v1Hundredths) / 100;
  return roundTo((n1 * v1Ml) / v2Ml, 6);
}

/** Mass of H2C2O4.2H2O per litre = N2 x 63 g/L. */
export function massPerLitreFromNormality(n2: number): number {
  if (!Number.isFinite(n2)) return 0;
  return roundTo(Math.max(0, n2) * OXALIC_EQUIVALENT_WEIGHT, 4);
}

/** Convenience one-shot: N2 and mass/L from N1 and the mean titre in hundredths. */
export function resultsFromTitre(
  n1: number,
  v1Hundredths: number,
  v2Ml: number = PIPETTE_VOLUME_ML,
): { n2: number; massPerLitre: number } {
  const n2 = normalityFromTitre(n1, v1Hundredths, v2Ml);
  return { n2, massPerLitre: massPerLitreFromNormality(n2) };
}

/* ------------------------------ Flask state ----------------------------- */

export interface FlaskStateInput {
  deliveredHundredths: number;
  vTrueHundredths: number;
  acidAdded: boolean;
  temperatureC: number;
  swirled: boolean;
}

/** True when delivered volume is inside the permanent pale-pink endpoint band (+/-0.10 mL). */
export function isInEndpointBand(deliveredHundredths: number, vTrueHundredths: number): boolean {
  if (!Number.isFinite(deliveredHundredths) || !Number.isFinite(vTrueHundredths)) return false;
  return Math.abs(Math.round(deliveredHundredths) - clampBurette(vTrueHundredths)) <= ENDPOINT_TOLERANCE_HUNDREDTHS;
}

/** True when delivered volume sits within 1.00 mL below the endpoint (transient flash zone). */
export function isWithinOneMlBelowEndpoint(
  deliveredHundredths: number,
  vTrueHundredths: number,
): boolean {
  if (!Number.isFinite(deliveredHundredths) || !Number.isFinite(vTrueHundredths)) return false;
  const d = Math.max(0, Math.round(deliveredHundredths));
  const v = clampBurette(vTrueHundredths);
  return d > 0 && d < v - ENDPOINT_TOLERANCE_HUNDREDTHS && d >= v - NEAR_ENDPOINT_WINDOW_HUNDREDTHS;
}

/**
 * Flask colour state machine (order matters):
 *   1. No KMnO4 delivered yet -> colourless.
 *   2. Missing acid, OR >= 2.00 mL delivered while colder than 55 C, OR > V_true + 1.50 mL -> muddy-brown.
 *   3. Inside [V_true - 0.10, V_true + 0.10] mL with acid and 55..75 C -> pale-pink when swirled, else transient-pink.
 *   4. Above endpoint band up to +1.50 mL -> overshoot-magenta.
 *   5. Below endpoint -> colourless when swirled, transient-pink when freshly un-swirled.
 */
export function deriveFlaskState(input: FlaskStateInput): FlaskState {
  const delivered = Number.isFinite(input.deliveredHundredths)
    ? Math.max(0, Math.round(input.deliveredHundredths))
    : 0;
  const vTrue = clampBurette(input.vTrueHundredths);
  const temp = Number.isFinite(input.temperatureC) ? input.temperatureC : 0;

  if (delivered <= 0) return 'colourless';

  if (
    !input.acidAdded ||
    (temp < COLD_MAX_C && delivered >= COLD_MUDDY_DELIVERY_HUNDREDTHS) ||
    delivered > vTrue + OVERSHOOT_MAGENTA_HUNDREDTHS
  ) {
    return 'muddy-brown';
  }

  if (delivered >= vTrue - ENDPOINT_TOLERANCE_HUNDREDTHS && delivered <= vTrue + ENDPOINT_TOLERANCE_HUNDREDTHS) {
    return input.swirled && temp >= COLD_MAX_C && temp <= WARM_MAX_C
      ? 'pale-pink'
      : 'transient-pink';
  }

  if (delivered > vTrue + ENDPOINT_TOLERANCE_HUNDREDTHS) return 'overshoot-magenta';

  return input.swirled ? 'colourless' : 'transient-pink';
}

/** True only when the permanent pale-pink endpoint has been reached. */
export function isEndpointReached(input: FlaskStateInput): boolean {
  return deriveFlaskState(input) === 'pale-pink';
}

/* ------------------------------ Concordance ----------------------------- */

export interface ConcordanceResult {
  /** Sorted trial volumes in the largest concordant cluster. */
  concordantHundredths: readonly number[];
  /** Sorted rejected trial volumes outside that cluster. */
  outlierHundredths: readonly number[];
  /** Mean of concordant volumes rounded to integer hundredths, or null when none. */
  meanHundredths: number | null;
  /** True when at least two trials agree within the concordance window. */
  hasTwoConcordant: boolean;
  /** Number of valid positive trials supplied. */
  trialCount: number;
}

/**
 * Picks the largest cluster of trials whose max - min <= 0.20 mL (each reading within
 * +/-0.10 mL of their mean). Ties keep the earliest (smallest) cluster. Outliers are excluded
 * from the mean.
 */
export function analyseConcordance(volumesHundredths: readonly number[]): ConcordanceResult {
  const clean = volumesHundredths
    .filter((v) => Number.isFinite(v) && v > 0)
    .map((v) => Math.round(v))
    .sort((a, b) => a - b);

  if (clean.length === 0) {
    return {
      concordantHundredths: [],
      outlierHundredths: [],
      meanHundredths: null,
      hasTwoConcordant: false,
      trialCount: 0,
    };
  }

  let bestStart = 0;
  let bestEnd = 0;
  let end = 0;
  for (let start = 0; start < clean.length; start += 1) {
    if (end < start) end = start;
    while (
      end + 1 < clean.length &&
      clean[end + 1] - clean[start] <= CONCORDANCE_WINDOW_HUNDREDTHS
    ) {
      end += 1;
    }
    if (end - start > bestEnd - bestStart) {
      bestStart = start;
      bestEnd = end;
    }
  }

  const cluster = clean.slice(bestStart, bestEnd + 1);
  const outliers = clean.filter((_, index) => index < bestStart || index > bestEnd);
  const sum = cluster.reduce((total, value) => total + value, 0);
  return {
    concordantHundredths: cluster,
    outlierHundredths: outliers,
    meanHundredths: Math.round(sum / cluster.length),
    hasTwoConcordant: cluster.length >= CONCORDANT_TRIALS_REQUIRED,
    trialCount: clean.length,
  };
}

/* --------------------------- Observation logging ------------------------ */

export interface TitrationTrialInput {
  trial: number;
  /** Pipetted oxalic acid volume in mL (default 20). */
  oxalicVolumeMl?: number;
  initialHundredths: number;
  finalHundredths: number;
}

/**
 * Builds the observation row values using the exact chemistry catalog column keys:
 * trial, oxalic_volume, burette_initial, burette_final, kmno4_volume.
 */
export function trialObservationValues(
  trial: TitrationTrialInput,
): Record<string, string | number> {
  const initial = clampBurette(trial.initialHundredths);
  const final = clampBurette(trial.finalHundredths);
  const titre = trialTitreHundredths(initial, final);
  const trialNo = Number.isFinite(trial.trial) ? Math.max(1, Math.trunc(trial.trial)) : 1;
  const oxalic =
    trial.oxalicVolumeMl !== undefined && Number.isFinite(trial.oxalicVolumeMl)
      ? Math.max(0, trial.oxalicVolumeMl)
      : PIPETTE_VOLUME_ML;
  return {
    trial: trialNo,
    oxalic_volume: String(oxalic),
    burette_initial: formatBuretteReading(initial),
    burette_final: formatBuretteReading(final),
    kmno4_volume: formatBuretteReading(titre),
  };
}

/* ----------------------------- Pre-gate --------------------------------- */

export interface PreGateChecks {
  /** Examiner supplies standard KMnO4 of known N1; no primary weighing. */
  examinerSupplied: boolean;
  /** Add ~10 mL dilute H2SO4 and warm the flask to 60-70 C. */
  acidAndHeat: boolean;
  /** KMnO4 is its own indicator; always read the upper meniscus. */
  selfIndicatorUpperMeniscus: boolean;
  /** Use Normality only: N1V1 = N2V2. */
  normalityFormula: boolean;
}

export const EMPTY_PRE_GATE_CHECKS: PreGateChecks = {
  examinerSupplied: false,
  acidAndHeat: false,
  selfIndicatorUpperMeniscus: false,
  normalityFormula: false,
};

export interface PreGateItemSpec {
  key: keyof PreGateChecks;
  label: string;
  detail: string;
}

export const PRE_GATE_ITEMS: readonly PreGateItemSpec[] = [
  {
    key: 'examinerSupplied',
    label: 'Examiner-supplied standard KMnO4 (no primary weighing)',
    detail: 'The examiner gives standard KMnO4 of known Normality N1. Do not weigh any primary standard.',
  },
  {
    key: 'acidAndHeat',
    label: 'Add ~10 mL dilute H2SO4 and warm to 60-70 C',
    detail: 'Dilute H2SO4 keeps the medium acidic so MnO2 does not form; warming speeds up the slow reaction.',
  },
  {
    key: 'selfIndicatorUpperMeniscus',
    label: 'KMnO4 is its own indicator; read the upper meniscus',
    detail: 'The first permanent pale pink marks the endpoint, and dark KMnO4 is always read at the upper meniscus.',
  },
  {
    key: 'normalityFormula',
    label: 'Use Normality only: N1V1 = N2V2',
    detail: 'N2 = N1 x V1 / 20.0 mL and mass per litre = N2 x 63 g/L for H2C2O4.2H2O.',
  },
];

/** Number of pre-gate confirmations ticked (0..4). */
export function countPreGateChecks(checks: PreGateChecks): number {
  return PRE_GATE_ITEMS.reduce((count, item) => count + (checks[item.key] ? 1 : 0), 0);
}

/** The pre-gate is complete only when all four confirmations are ticked. */
export function isPreGateComplete(checks: PreGateChecks): boolean {
  return countPreGateChecks(checks) === PRE_GATE_ITEMS.length;
}

/** Verified pre-gate marks: 3 when every confirmation is ticked, otherwise 0. */
export function preGateEarnedMarks(checks: PreGateChecks): number {
  return isPreGateComplete(checks) ? 3 : 0;
}

/* ------------------------------ Viva bank ------------------------------- */

export interface TitrationVivaPrompt {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

/** Catalog viva bank for che-01-kmno4-oxalic-titration with multiple-choice options. */
export const TITRATION_VIVA_BANK: readonly TitrationVivaPrompt[] = [
  {
    id: 'che-01-v1',
    question: 'Why is no external indicator added in a KMnO4 titration?',
    options: [
      'KMnO4 acts as its own indicator: the first permanent pale pink marks the endpoint.',
      'Oxalic acid changes colour only in strongly basic medium.',
      'Dilute H2SO4 is the external indicator.',
      'The white tile turns pink at the endpoint.',
    ],
    correctIndex: 0,
    explanation:
      'KMnO4 is intensely coloured and acts as its own (self) indicator. In acidic medium it is reduced to almost colourless Mn2+, so the first permanent pale pink colour shows the endpoint.',
  },
  {
    id: 'che-01-v2',
    question: 'Why is dilute sulphuric acid added instead of dilute HCl or HNO3?',
    options: [
      'Dilute H2SO4 supplies H+ and is not oxidised by KMnO4; HCl would be oxidised to Cl2 and HNO3 is itself an oxidising agent.',
      'Dilute H2SO4 is a primary standard that fixes the endpoint colour.',
      'HCl and HNO3 make the oxalic acid decompose instantly at room temperature.',
      'Dilute H2SO4 prevents KMnO4 from acting as its own indicator.',
    ],
    correctIndex: 0,
    explanation:
      'Dilute H2SO4 supplies H+ and is not oxidised by KMnO4. HCl would be oxidised to Cl2 and HNO3 is itself an oxidising agent, so both would give a false, larger titre.',
  },
  {
    id: 'che-01-v3',
    question: 'Why is the oxalic acid-KMnO4 mixture warmed to 60-70 C before titration?',
    options: [
      'The reaction is slow at room temperature; warming to 60-70 C speeds it up without decomposing oxalic acid.',
      'Warming to 60-70 C makes the oxalic acid crystallise out as a primary standard.',
      'Warming turns MnO2 into a pale pink indicator.',
      'Warming replaces the need for dilute H2SO4.',
    ],
    correctIndex: 0,
    explanation:
      'The reaction is slow at room temperature. Warming to 60-70 C speeds it up without decomposing the oxalic acid. Above about 80-90 C oxalic acid begins to decompose, and KMnO4 may decompose too.',
  },
  {
    id: 'che-01-v4',
    question: '20 mL of oxalic acid requires 16.0 mL of 0.1 N KMnO4. Find the Normality of the oxalic acid and the mass of H2C2O4.2H2O per litre.',
    options: [
      '0.08 N and 5.04 g/L',
      '0.10 N and 6.30 g/L',
      '0.40 N and 25.20 g/L',
      '0.08 N and 10.08 g/L',
    ],
    correctIndex: 0,
    explanation:
      'N2 = N1V1 / V2 = (0.1 x 16.0) / 20 = 0.08 N. Mass per litre = N2 x 63 = 0.08 x 63 = 5.04 g/L.',
  },
];

/**
 * Picks the viva question for this attempt. Guided Practice / Watch How use the catalog
 * numerical problem (v4); Exam Test picks deterministically from seed.
 */
export function pickTitrationViva(seed: number, mode: ExamMode): TitrationVivaPrompt {
  if (mode !== 'exam') return TITRATION_VIVA_BANK[3] as TitrationVivaPrompt;
  const rng = mulberry32(((seed >>> 0) ^ 0x51ed270b) >>> 0);
  const index = Math.min(TITRATION_VIVA_BANK.length - 1, Math.floor(rng() * TITRATION_VIVA_BANK.length));
  return TITRATION_VIVA_BANK[index] as TitrationVivaPrompt;
}

/* --------------------------- Honest rubric (DEC-011) --------------------- */

/** Only verified Chemistry lines are auto-graded: pre-gate 3 + viva 2 = 5 marks. */
export const CHEMISTRY_EXPERIMENT_RUBRIC: readonly RubricItemSpec[] = [
  {
    id: 'pre-gate',
    label: 'Principle & Procedure Gate (5 min)',
    maxMarks: 3,
    hint: 'Confirm the four principle and procedure checks before unlocking the burette.',
  },
  {
    id: 'viva',
    label: 'Viva Voce',
    maxMarks: 2,
    hint: "Answer the examiner's viva question.",
  },
];

export interface TitrationGradeInput {
  preGateComplete: boolean;
  vivaCorrect: boolean;
  vivaAnswered: boolean;
}

/** Grades only verified criteria (pre-gate 3 + viva 2); never invents quantitative sub-marks. */
export function gradeTitrationAttempt(input: TitrationGradeInput): RubricBreakdown {
  const earned: Record<string, number> = {
    'pre-gate': input.preGateComplete ? 3 : 0,
    viva: input.vivaCorrect ? 2 : 0,
  };
  const feedback: Record<string, string> = {
    'pre-gate': input.preGateComplete
      ? 'Principle & Procedure gate cleared.'
      : 'Principle & Procedure gate not completed (3 marks pending).',
    viva: input.vivaCorrect
      ? 'Viva answer is correct.'
      : input.vivaAnswered
        ? 'Viva answer is incorrect. Review the explanation after submitting.'
        : 'No viva option selected.',
  };
  return gradeAttempt({ rubric: CHEMISTRY_EXPERIMENT_RUBRIC, earned, feedback });
}

/* ---------------------- Practice Readiness Checklist --------------------- */

export type EndpointQuality = 'pale-pink' | 'overshoot' | 'muddy' | 'none';

export interface ReadinessInput {
  acidAdded: boolean;
  /** True when the flask was warmed into the ideal 60-70 C window. */
  warmedIdeally: boolean;
  /** Number of concordant trials in the accepted cluster. */
  concordantCount: number;
  normalityOk: boolean;
  massOk: boolean;
  endpointQuality: EndpointQuality;
}

export interface ReadinessItem {
  id: 'acid' | 'heat' | 'concordance' | 'calculation' | 'endpoint';
  label: string;
  passed: boolean;
  detail: string;
}

/**
 * Pass/fail practice checklist (NOT auto-graded marks — DEC-011). Every item is a boolean
 * readiness signal shown to the student beside the honest 5-mark verified rubric.
 */
export function buildReadinessChecklist(input: ReadinessInput): ReadinessItem[] {
  const count = Number.isFinite(input.concordantCount)
    ? Math.max(0, Math.trunc(input.concordantCount))
    : 0;
  return [
    {
      id: 'acid',
      label: 'Dilute H2SO4 added (~10 mL)',
      passed: input.acidAdded,
      detail: input.acidAdded
        ? 'Acidic medium ready; MnO2 will not form.'
        : 'Add ~10 mL dilute H2SO4 before running KMnO4.',
    },
    {
      id: 'heat',
      label: 'Flask warmed to 60-70 C',
      passed: input.warmedIdeally,
      detail: input.warmedIdeally
        ? 'Reaction rate is in the ideal window.'
        : 'Warm gently to 60-70 C (not above 80-90 C).',
    },
    {
      id: 'concordance',
      label: 'At least 2 concordant trials within 0.10 mL',
      passed: count >= CONCORDANT_TRIALS_REQUIRED,
      detail:
        count >= CONCORDANT_TRIALS_REQUIRED
          ? count + ' concordant trial(s) accepted; outliers excluded from the mean.'
          : 'Need at least 2 trials agreeing within 0.10 mL.',
    },
    {
      id: 'calculation',
      label: 'N2 and mass/L match the titration',
      passed: input.normalityOk && input.massOk,
      detail:
        input.normalityOk && input.massOk
          ? 'Normality and g/L agree with the accepted mean titre.'
          : input.normalityOk
            ? 'N2 is right; recheck mass/L = N2 x 63.'
            : input.massOk
              ? 'g/L is right; recheck N2 = N1V1 / 20.'
              : 'Calculate N2 = N1V1 / 20 and mass/L = N2 x 63.',
    },
    {
      id: 'endpoint',
      label: 'Endpoint: permanent pale pink',
      passed: input.endpointQuality === 'pale-pink',
      detail:
        input.endpointQuality === 'pale-pink'
          ? 'Stopped at the first permanent pale pink.'
          : input.endpointQuality === 'overshoot'
            ? 'Overshot to deep magenta — discard and repeat the trial.'
            : input.endpointQuality === 'muddy'
              ? 'Muddy brown MnO2 — check acid and temperature, then repeat.'
              : 'Run KMnO4 to the pale pink endpoint first.',
    },
  ];
}
