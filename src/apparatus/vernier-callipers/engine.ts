/**
 * Pure Vernier Callipers physics & grading engine (TASK-002B, MIT License).
 *
 * Zero React imports, zero Math.random(), zero float drift:
 *   - 1 MSD = 0.1 cm, 10 VSD = 9 MSD -> LC = 0.01 cm
 *   - Every length decomposes via integer hundredths (Math.round(cm * 100)) so values like
 *     0.00, 0.07, 0.29, 1.14, 2.30, 4.99 never suffer IEEE-754 drift.
 *   - Exact SCERT signed zero-error convention:
 *       observed = trueGap + zeroError + parallaxShift
 *       corrected = observed - zeroError
 */
import type { ExamMode } from '@/types';
import type { RubricBreakdown } from '@/types/rubric';
import { gradePhysicsAttempt } from '@/utils/rubricGrader';
import { mulberry32, pickOne, randomInt } from '@/utils/seededRandom';
import { checkMeasurement, type UnitId } from '@/utils/unitChecker';

export const MSD_CM = 0.1;
export const VSD_COUNT = 10;
export const LC_CM = 0.01;
export const MAX_OPEN_CM = 6.8;
export const MAX_PARALLAX_DEG = 20;

export const SLOT_IDS = [
  'zero-check',
  'sphere-d',
  'cylinder-d',
  'cylinder-h',
  'block-l',
  'block-b',
  'block-t',
] as const;

export type VernierSlotId = (typeof SLOT_IDS)[number];

export const MEASURED_SLOT_IDS = [
  'sphere-d',
  'cylinder-d',
  'cylinder-h',
  'block-l',
  'block-b',
  'block-t',
] as const;

export type MeasuredSlotId = (typeof MEASURED_SLOT_IDS)[number];

export type VernierObjectKind = 'none' | 'sphere' | 'cylinder' | 'block';

export interface VernierSlotSpec {
  id: VernierSlotId;
  label: string;
  shortLabel: string;
  symbol: string;
  objectKind: VernierObjectKind;
  dimensionLabel: string;
}

export const SLOT_SPECS: Readonly<Record<VernierSlotId, VernierSlotSpec>> = {
  'zero-check': {
    id: 'zero-check',
    label: 'Zero Check',
    shortLabel: 'Zero',
    symbol: '0',
    objectKind: 'none',
    dimensionLabel: 'Closed jaws (zero error)',
  },
  'sphere-d': {
    id: 'sphere-d',
    label: 'Sphere d',
    shortLabel: 'Sphere d',
    symbol: 'd',
    objectKind: 'sphere',
    dimensionLabel: 'Sphere diameter',
  },
  'cylinder-d': {
    id: 'cylinder-d',
    label: 'Cylinder d',
    shortLabel: 'Cyl d',
    symbol: 'd',
    objectKind: 'cylinder',
    dimensionLabel: 'Cylinder diameter',
  },
  'cylinder-h': {
    id: 'cylinder-h',
    label: 'Cylinder h',
    shortLabel: 'Cyl h',
    symbol: 'h',
    objectKind: 'cylinder',
    dimensionLabel: 'Cylinder height',
  },
  'block-l': {
    id: 'block-l',
    label: 'Block l',
    shortLabel: 'Block l',
    symbol: 'l',
    objectKind: 'block',
    dimensionLabel: 'Block length',
  },
  'block-b': {
    id: 'block-b',
    label: 'Block b',
    shortLabel: 'Block b',
    symbol: 'b',
    objectKind: 'block',
    dimensionLabel: 'Block breadth',
  },
  'block-t': {
    id: 'block-t',
    label: 'Block t',
    shortLabel: 'Block t',
    symbol: 't',
    objectKind: 'block',
    dimensionLabel: 'Block thickness',
  },
};

export interface VernierSpecimen {
  dimensionsCm: Readonly<Record<MeasuredSlotId, number>>;
}

export const LEARN_SPECIMEN: VernierSpecimen = {
  dimensionsCm: {
    'sphere-d': 2.14,
    'cylinder-d': 1.86,
    'cylinder-h': 3.42,
    'block-l': 4.28,
    'block-b': 2.63,
    'block-t': 1.25,
  },
};

/** Converts cm into exact integer hundredths (0.01 cm units). */
export function toHundredths(cm: number): number {
  if (!Number.isFinite(cm)) return 0;
  const rounded = Math.round(cm * 100);
  return rounded === 0 ? 0 : rounded;
}

/** Converts integer hundredths back to clean cm with zero float noise. */
export function fromHundredths(hundredths: number): number {
  if (!Number.isFinite(hundredths)) return 0;
  const rounded = Math.round(hundredths);
  return rounded === 0 ? 0 : rounded / 100;
}

/** Formats a cm reading to fixed 2 decimals (e.g. 2.3 -> "2.30", -0 -> "0.00"). */
export function formatCm(cm: number): string {
  const clean = fromHundredths(toHundredths(cm));
  return clean.toFixed(2);
}

/** Formats a signed zero error cleanly (e.g. +0.03, -0.02, 0.00). */
export function formatSignedCm(cm: number): string {
  const h = toHundredths(cm);
  if (h === 0) return '0.00';
  return (h > 0 ? '+' : '-') + (Math.abs(h) / 100).toFixed(2);
}

export interface DecomposedReading {
  totalCm: number;
  hundredths: number;
  /** Main scale reading in cm (0.1 cm step). For negative closed-jaw readings, floor division applies. */
  msrCm: number;
  /** Coinciding vernier scale division (0..9). */
  vc: number;
}

/**
 * Exact integer-hundredths decomposition into MSR (0.1 cm floor) + VC (0..9).
 * Handles negative closed-jaw readings physically:
 *   -0.03 cm -> hundredths -3 -> MSR = -0.1 cm, VC = 7 (-0.1 + 7 * 0.01 = -0.03 cm).
 */
export function decomposeReading(cm: number): DecomposedReading {
  const hundredths = toHundredths(cm);
  const msrTenths = Math.floor(hundredths / VSD_COUNT);
  const vc = ((hundredths % VSD_COUNT) + VSD_COUNT) % VSD_COUNT;
  const msrCm = msrTenths === 0 ? 0 : msrTenths / 10;
  return {
    totalCm: fromHundredths(hundredths),
    hundredths,
    msrCm,
    vc,
  };
}

/** Computes observed reading from user-entered MSR (cm) + coinciding VC (0..9). */
export function combineReading(msrCm: number, vc: number): number {
  const msrH = toHundredths(msrCm);
  const vcInt = Number.isFinite(vc) ? Math.round(vc) : 0;
  return fromHundredths(msrH + vcInt);
}

/** Exact SCERT sign convention: corrected = observed - zeroError. */
export function applyZeroCorrection(observedCm: number, zeroErrorCm: number): number {
  return fromHundredths(toHundredths(observedCm) - toHundredths(zeroErrorCm));
}

/**
 * Computes signed zero error from coinciding division when jaws are closed.
 * Positive: +vc * LC. Negative: -(10 - vc) * LC (0 if vc === 0).
 */
export function zeroErrorFromCoincidence(sign: 'none' | 'positive' | 'negative', vc: number): number {
  if (sign === 'none' || vc <= 0) return 0;
  const clampedVc = Math.min(VSD_COUNT - 1, Math.max(0, Math.round(vc)));
  if (sign === 'positive') return fromHundredths(clampedVc);
  return fromHundredths(-(VSD_COUNT - clampedVc));
}

/** Generates clean fixed dimensions in Learn/Watch How or seeded dimensions in Exam Test. */
export function generateSpecimen(seed: number, mode: ExamMode): VernierSpecimen {
  if (mode !== 'exam') return LEARN_SPECIMEN;
  const rng = mulberry32(seed || 1);
  return {
    dimensionsCm: {
      'sphere-d': fromHundredths(randomInt(rng, 180, 280)),
      'cylinder-d': fromHundredths(randomInt(rng, 150, 240)),
      'cylinder-h': fromHundredths(randomInt(rng, 300, 480)),
      'block-l': fromHundredths(randomInt(rng, 380, 580)),
      'block-b': fromHundredths(randomInt(rng, 220, 350)),
      'block-t': fromHundredths(randomInt(rng, 90, 180)),
    },
  };
}

/** Deterministic non-zero signed zero error in [-0.05, -0.01] or [+0.01, +0.05] when enabled. */
export function computeZeroErrorCm(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ 0x51f15e) >>> 0);
  const magnitudeH = randomInt(rng, 1, 5);
  const sign = rng() < 0.5 ? -1 : 1;
  return fromHundredths(sign * magnitudeH);
}

/** Initial eye-level angle offset (non-zero when parallaxOffset is ON, 0 when OFF). */
export function initialParallaxDeg(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  const magnitude = randomInt(rng, 10, 16);
  return rng() < 0.5 ? -magnitude : magnitude;
}

/** Clamps eye-level parallax angle into [-20°, +20°]. */
export function clampParallaxDeg(angleDeg: number): number {
  if (!Number.isFinite(angleDeg)) return 0;
  const clamped = Math.min(MAX_PARALLAX_DEG, Math.max(-MAX_PARALLAX_DEG, Math.round(angleDeg)));
  return clamped === 0 ? 0 : clamped;
}

/** Apparent scale shift from parallax angle: ±0.02 cm max, 0° = exact reading. */
export function computeParallaxShiftCm(angleDeg: number, enabled: boolean): number {
  if (!enabled) return 0;
  const clamped = clampParallaxDeg(angleDeg);
  const shiftH = Math.round(clamped / 10);
  return fromHundredths(shiftH);
}

/** Hard jaw stop preventing jaws from clipping into the gripped object or exceeding beam range. */
export function clampJawGap(requestedCm: number, minObjectGapCm: number): number {
  const safeMin = Math.min(MAX_OPEN_CM, Math.max(0, fromHundredths(toHundredths(minObjectGapCm))));
  const safeReq = Number.isFinite(requestedCm) ? fromHundredths(toHundredths(requestedCm)) : safeMin;
  return Math.min(MAX_OPEN_CM, Math.max(safeMin, safeReq));
}

/** True physical gap for a slot (0 for zero-check, specimen dimension for the 6 measured slots). */
export function getSlotTargetCm(specimen: VernierSpecimen, slotId: VernierSlotId): number {
  if (slotId === 'zero-check') return 0;
  return specimen.dimensionsCm[slotId];
}

/** Scale reading visible on the engraved Main + Vernier scales. */
export function computeScaleReading(
  jawGapCm: number,
  zeroErrorCm: number,
  parallaxShiftCm: number,
): DecomposedReading {
  const rawH = toHundredths(jawGapCm) + toHundredths(zeroErrorCm) + toHundredths(parallaxShiftCm);
  return decomposeReading(fromHundredths(rawH));
}

/* ------------------------------ Volume helpers ----------------------------- */

export function sphereVolumeCm3(diameterCm: number): number {
  if (!Number.isFinite(diameterCm) || diameterCm <= 0) return 0;
  return (Math.PI * diameterCm ** 3) / 6;
}

export function cylinderVolumeCm3(diameterCm: number, heightCm: number): number {
  if (!Number.isFinite(diameterCm) || !Number.isFinite(heightCm) || diameterCm <= 0 || heightCm <= 0) {
    return 0;
  }
  return (Math.PI * diameterCm ** 2 * heightCm) / 4;
}

export function blockVolumeCm3(lengthCm: number, breadthCm: number, thicknessCm: number): number {
  if (
    !Number.isFinite(lengthCm) ||
    !Number.isFinite(breadthCm) ||
    !Number.isFinite(thicknessCm) ||
    lengthCm <= 0 ||
    breadthCm <= 0 ||
    thicknessCm <= 0
  ) {
    return 0;
  }
  return lengthCm * breadthCm * thicknessCm;
}

export function cm3ToM3(volumeCm3: number): number {
  if (!Number.isFinite(volumeCm3)) return 0;
  return volumeCm3 * 1e-6;
}

/* -------------------------------- Viva bank ------------------------------- */

export interface VernierVivaPrompt {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

const VIVA_POOL: readonly VernierVivaPrompt[] = [
  {
    id: 'vc-v1',
    question: 'With 1 MSD = 0.1 cm and 10 VSD = 9 MSD, what is the least count?',
    options: ['0.001 cm', '0.01 cm', '0.1 cm', '0.05 cm'],
    correctIndex: 1,
    explanation: 'LC = 1 MSD / n = 0.1 cm / 10 = 0.01 cm.',
  },
  {
    id: 'vc-v2',
    question: 'When the jaws close, vernier zero sits right of main scale zero. What is the zero correction?',
    options: ['Add the zero error', 'Subtract the zero error', 'Double the zero error', 'Ignore it'],
    correctIndex: 1,
    explanation: 'Right of zero means positive zero error; corrected reading = observed − zero error.',
  },
  {
    id: 'vc-v3',
    question: 'Which jaws measure the outer diameter of a solid sphere?',
    options: ['Upper internal jaws', 'Lower external jaws', 'Depth rod only', 'Locking screw'],
    correctIndex: 1,
    explanation: 'Lower external jaws grip outer diameters, lengths, breadths and thicknesses.',
  },
  {
    id: 'vc-v4',
    question: 'In a negative zero error, the 7th vernier division coincides with jaws closed. What is the zero error?',
    options: ['-0.07 cm', '+0.07 cm', '-0.03 cm', '+0.03 cm'],
    correctIndex: 2,
    explanation: 'Zero error = −(10 − 7) × 0.01 cm = −0.03 cm.',
  },
];

export function pickVivaPrompt(seed: number): VernierVivaPrompt {
  const rng = mulberry32((seed ^ 0x27d4eb2f) >>> 0);
  return pickOne(rng, VIVA_POOL);
}

/* ---------------------------- 18-mark DHSE grader -------------------------- */

export interface VernierFormulaChecks {
  lcFormula: boolean;
  readingFormula: boolean;
  zeroRule: boolean;
  volumeFormulas: boolean;
}

export interface VernierLoggedReading {
  slotId: MeasuredSlotId;
  correctedCm: number;
}

export interface VernierVolumeEntry {
  rawValue: string;
  unit: 'cm³' | 'm³';
}

export interface VernierAttemptInput {
  specimen: VernierSpecimen;
  trueZeroErrorCm: number;
  formulaChecks: VernierFormulaChecks;
  enteredLcCm: string;
  enteredZeroErrorCm: string;
  loggedReadings: readonly VernierLoggedReading[];
  volumes: {
    sphere: VernierVolumeEntry;
    cylinder: VernierVolumeEntry;
    block: VernierVolumeEntry;
  };
  vivaSelectedIndex: number | null;
  vivaCorrectIndex: number;
}

export interface VernierGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  zeroErrorSignFlipped: boolean;
  trueVolumesCm3: {
    sphere: number;
    cylinder: number;
    block: number;
  };
  meanBySlotCm: Partial<Record<MeasuredSlotId, number>>;
}

function parseOptionalNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\u2212/g, '-');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Grades a full Vernier Callipers attempt against the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (LC 1 + Reading 1 + Zero rule 1 + Volume formulas 2)
 *   - Apparatus Setup: 2 (LC = 0.01 cm = 1 + signed zero error within ±0.005 cm = 1)
 *   - Performance & Observations: 6 (1 per measured slot within ±0.02 cm)
 *   - Calculation & Result with SI Unit: 4 (Sphere 1 + Cylinder 1 + Block 1 within ±2% + unit/sig-fig 1)
 *   - Viva: 1
 */
export function gradeVernierAttempt(input: VernierAttemptInput): VernierGradeResult {
  const notes: string[] = [];

  // 1. Formula & Principle (5 marks)
  const formulaMarks =
    (input.formulaChecks.lcFormula ? 1 : 0) +
    (input.formulaChecks.readingFormula ? 1 : 0) +
    (input.formulaChecks.zeroRule ? 1 : 0) +
    (input.formulaChecks.volumeFormulas ? 2 : 0);

  // 2. Apparatus Setup (2 marks)
  const lcVal = parseOptionalNumber(input.enteredLcCm);
  const lcOk = lcVal !== null && Math.abs(lcVal - LC_CM) <= 0.0005;
  const zeVal = parseOptionalNumber(input.enteredZeroErrorCm);
  const zeOk = zeVal !== null && Math.abs(zeVal - input.trueZeroErrorCm) <= 0.005;
  const zeroErrorSignFlipped =
    zeVal !== null &&
    input.trueZeroErrorCm !== 0 &&
    !zeOk &&
    Math.abs(zeVal + input.trueZeroErrorCm) <= 0.005;
  const setupMarks = (lcOk ? 1 : 0) + (zeOk ? 1 : 0);
  if (zeroErrorSignFlipped) notes.push('zero_error_sign_flipped');

  // 3. Performance & Observations (6 marks — 1 per measured slot)
  const meanBySlotCm: Partial<Record<MeasuredSlotId, number>> = {};
  let performanceMarks = 0;
  let missedSlots = 0;
  for (const slotId of MEASURED_SLOT_IDS) {
    const entries = input.loggedReadings.filter((r) => r.slotId === slotId && Number.isFinite(r.correctedCm));
    if (entries.length === 0) {
      missedSlots += 1;
      continue;
    }
    const mean = fromHundredths(
      Math.round((entries.reduce((sum, r) => sum + r.correctedCm, 0) / entries.length) * 100),
    );
    meanBySlotCm[slotId] = mean;
    const target = input.specimen.dimensionsCm[slotId];
    if (Math.abs(mean - target) <= 0.02 + 1e-9) {
      performanceMarks += 1;
    }
  }
  if (missedSlots > 0) notes.push('missing_' + missedSlots + '_slots');

  // 4. Calculation & Result with SI Unit (4 marks)
  const dims = input.specimen.dimensionsCm;
  const trueVolumesCm3 = {
    sphere: sphereVolumeCm3(dims['sphere-d']),
    cylinder: cylinderVolumeCm3(dims['cylinder-d'], dims['cylinder-h']),
    block: blockVolumeCm3(dims['block-l'], dims['block-b'], dims['block-t']),
  };

  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyVolumeEntered = false;
  const volumeKeys = ['sphere', 'cylinder', 'block'] as const;

  for (const key of volumeKeys) {
    const entry = input.volumes[key];
    const trimmed = entry.rawValue.trim();
    if (!trimmed) {
      allUnitsValid = false;
      continue;
    }
    anyVolumeEntered = true;
    const unit: UnitId = entry.unit;
    const expectedVal = unit === 'm³' ? cm3ToM3(trueVolumesCm3[key]) : trueVolumesCm3[key];
    const fullText = /\s*[a-zA-Z³^/]+$/.test(trimmed) ? trimmed : trimmed + ' ' + unit;
    const check = checkMeasurement(fullText, {
      value: expectedVal,
      unit,
      relativeTolerance: 0.02,
    });
    if (check.status === 'missing-unit' || check.status === 'unsupported-unit' || check.status === 'unit-mismatch') {
      allUnitsValid = false;
      missingAnyUnit = true;
    } else if (check.status === 'ok') {
      calcMarks += 1;
    } else if (check.status === 'invalid') {
      allUnitsValid = false;
    }
  }
  if (missingAnyUnit) notes.push('missing_or_wrong_unit');
  if (anyVolumeEntered && allUnitsValid) {
    calcMarks += 1;
  }

  // 5. Viva (1 mark)
  const vivaMarks =
    input.vivaSelectedIndex !== null && input.vivaSelectedIndex === input.vivaCorrectIndex ? 1 : 0;

  const setupFeedback = lcOk && zeOk
    ? 'LC (0.01 cm) and signed zero error are spot on.'
    : zeroErrorSignFlipped
      ? 'Zero-error sign is flipped! Right of zero is positive (+); left of zero is negative (−).'
      : !lcOk && !zeOk
        ? 'Check LC = 0.01 cm and close the jaws to record the signed zero error.'
        : !lcOk
          ? 'Zero error matches, but LC must be 0.01 cm.'
          : 'LC is right; re-check the signed zero error with jaws closed.';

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
          ? 'All LC, reading, zero-correction and volume formulas confirmed.'
          : 'Confirm all governing formulas to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 dimensions measured accurately within ±0.02 cm.'
          : performanceMarks + ' of 6 dimensions recorded within ±0.02 cm.',
      calculation:
        calcMarks === 4
          ? 'Sphere, cylinder and block volumes all within ±2% with valid SI units.'
          : missingAnyUnit
            ? 'Check SI units (cm³ or m³) and re-verify volume calculations (±2% tolerance).'
            : 'Check your volume substitutions and units (±2% tolerance).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    zeroErrorSignFlipped,
    trueVolumesCm3,
    meanBySlotCm,
  };
}
