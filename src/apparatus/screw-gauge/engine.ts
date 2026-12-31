/**
 * Pure Screw Gauge physics & 18-mark grading engine (MIT License).
 *
 * Zero React imports, zero Math.random(), zero float drift:
 *   - Pitch = 0.5 mm, 50 circular scale divisions -> LC = 0.5 / 50 = 0.01 mm
 *   - Every reading decomposes via integer hundredths of a millimetre
 *     (Math.round(mm * 100)) so 0.47, 0.57, 0.82 and -0.03 never drift.
 *   - Signed zero-error convention:
 *       observed = trueGap + zeroError + parallaxShift
 *       corrected = observed - zeroError
 *   - Mean wire diameter -> area of cross-section A = pi * d^2 / 4 (graded in-engine, mm^2).
 */
import type { ExamMode } from '@/types';
import type { RubricBreakdown } from '@/types/rubric';
import { gradePhysicsAttempt } from '@/utils/rubricGrader';
import { mulberry32, pickOne, randomInt } from '@/utils/seededRandom';
import { checkMeasurement } from '@/utils/unitChecker';

export const PITCH_MM = 0.5;
export const CSD_COUNT = 50;
export const LC_MM = 0.01;
export const MAX_OPEN_MM = 10.0;
export const MAX_PARALLAX_DEG = 20;

/** Pitch expressed in integer hundredths of a millimetre (0.5 mm -> 50). */
const PITCH_H = Math.round(PITCH_MM * 100);

export const SLOT_IDS = [
  'zero-check',
  'wire-1a',
  'wire-1b',
  'wire-2a',
  'wire-2b',
  'plate-1',
  'plate-2',
] as const;

export type ScrewGaugeSlotId = (typeof SLOT_IDS)[number];

export const MEASURED_SLOT_IDS = [
  'wire-1a',
  'wire-1b',
  'wire-2a',
  'wire-2b',
  'plate-1',
  'plate-2',
] as const;

export type MeasuredSlotId = (typeof MEASURED_SLOT_IDS)[number];

export type ScrewGaugeObjectKind = 'none' | 'wire' | 'plate';

export interface ScrewGaugeSlotSpec {
  id: ScrewGaugeSlotId;
  label: string;
  shortLabel: string;
  symbol: string;
  objectKind: ScrewGaugeObjectKind;
  dimensionLabel: string;
}

export const SLOT_SPECS: Readonly<Record<ScrewGaugeSlotId, ScrewGaugeSlotSpec>> = {
  'zero-check': {
    id: 'zero-check',
    label: 'Zero Check',
    shortLabel: 'Zero',
    symbol: '0',
    objectKind: 'none',
    dimensionLabel: 'Closed faces (zero error)',
  },
  'wire-1a': {
    id: 'wire-1a',
    label: 'Wire d (P1, 0°)',
    shortLabel: 'Wire 1a',
    symbol: 'd',
    objectKind: 'wire',
    dimensionLabel: 'Wire diameter (P1, 0°)',
  },
  'wire-1b': {
    id: 'wire-1b',
    label: 'Wire d (P1, 90°)',
    shortLabel: 'Wire 1b',
    symbol: 'd',
    objectKind: 'wire',
    dimensionLabel: 'Wire diameter (P1, 90°)',
  },
  'wire-2a': {
    id: 'wire-2a',
    label: 'Wire d (P2, 0°)',
    shortLabel: 'Wire 2a',
    symbol: 'd',
    objectKind: 'wire',
    dimensionLabel: 'Wire diameter (P2, 0°)',
  },
  'wire-2b': {
    id: 'wire-2b',
    label: 'Wire d (P2, 90°)',
    shortLabel: 'Wire 2b',
    symbol: 'd',
    objectKind: 'wire',
    dimensionLabel: 'Wire diameter (P2, 90°)',
  },
  'plate-1': {
    id: 'plate-1',
    label: 'Plate t (place 1)',
    shortLabel: 'Plate 1',
    symbol: 't',
    objectKind: 'plate',
    dimensionLabel: 'Plate thickness (place 1)',
  },
  'plate-2': {
    id: 'plate-2',
    label: 'Plate t (place 2)',
    shortLabel: 'Plate 2',
    symbol: 't',
    objectKind: 'plate',
    dimensionLabel: 'Plate thickness (place 2)',
  },
};

export interface ScrewGaugeSpecimen {
  dimensionsMm: Readonly<Record<MeasuredSlotId, number>>;
}

/** Guided benchmark: mean wire diameter 0.82 mm (A = 0.53 mm²), mean plate thickness 3.43 mm. */
export const LEARN_SPECIMEN: ScrewGaugeSpecimen = {
  dimensionsMm: {
    'wire-1a': 0.82,
    'wire-1b': 0.81,
    'wire-2a': 0.83,
    'wire-2b': 0.82,
    'plate-1': 3.42,
    'plate-2': 3.44,
  },
};

export const WIRE_SLOT_IDS = ['wire-1a', 'wire-1b', 'wire-2a', 'wire-2b'] as const;
export const PLATE_SLOT_IDS = ['plate-1', 'plate-2'] as const;

/** Converts millimetres into exact integer hundredths (0.01 mm units). */
export function toHundredths(mm: number): number {
  if (!Number.isFinite(mm)) return 0;
  const rounded = Math.round(mm * 100);
  return rounded === 0 ? 0 : rounded;
}

/** Converts integer hundredths back to clean millimetres with zero float noise. */
export function fromHundredths(hundredths: number): number {
  if (!Number.isFinite(hundredths)) return 0;
  const rounded = Math.round(hundredths);
  return rounded === 0 ? 0 : rounded / 100;
}

/** Formats a millimetre reading to fixed 2 decimals (e.g. 0.8 -> "0.80", -0 -> "0.00"). */
export function formatMm(mm: number): string {
  const clean = fromHundredths(toHundredths(mm));
  return clean.toFixed(2);
}

/** Formats a signed zero error cleanly (e.g. +0.03, -0.02, 0.00). */
export function formatSignedMm(mm: number): string {
  const h = toHundredths(mm);
  if (h === 0) return '0.00';
  return (h > 0 ? '+' : '-') + (Math.abs(h) / 100).toFixed(2);
}

export interface DecomposedMmReading {
  totalMm: number;
  hundredths: number;
  /** Pitch scale reading in mm (0.5 mm steps). Negative closed-face readings use floor division. */
  psrMm: number;
  /** Coinciding circular scale division (0..49). */
  csr: number;
}

/**
 * Exact integer-hundredths decomposition into PSR (0.5 mm floor) + CSR (0..49).
 * Handles negative closed-face readings physically:
 *   -0.03 mm -> hundredths -3 -> PSR = -0.5 mm, CSR = 47 (-0.5 + 47 * 0.01 = -0.03 mm).
 */
export function decomposeMmReading(totalMm: number): DecomposedMmReading {
  const hundredths = toHundredths(totalMm);
  const rotations = Math.floor(hundredths / CSD_COUNT);
  const csr = ((hundredths % CSD_COUNT) + CSD_COUNT) % CSD_COUNT;
  const psrH = rotations * PITCH_H;
  return {
    totalMm: fromHundredths(hundredths),
    hundredths,
    psrMm: psrH === 0 ? 0 : fromHundredths(psrH),
    csr,
  };
}

/** Computes observed reading from user-entered PSR (mm) + coinciding CSR (0..49). */
export function combineMmReading(psrMm: number, csr: number): number {
  const psrH = toHundredths(psrMm);
  const csrInt = Number.isFinite(csr) ? Math.round(csr) : 0;
  return fromHundredths(psrH + csrInt);
}

/** Exact signed zero-error convention: corrected = observed - zeroError. */
export function applyZeroCorrection(observedMm: number, zeroErrorMm: number): number {
  return fromHundredths(toHundredths(observedMm) - toHundredths(zeroErrorMm));
}

/**
 * Computes signed zero error from the coinciding division when faces are closed.
 * Positive: +csr * LC. Negative: -(50 - csr) * LC (0 when csr <= 0).
 */
export function zeroErrorFromCoincidence(sign: 'none' | 'positive' | 'negative', csr: number): number {
  if (sign === 'none' || csr <= 0) return 0;
  const clampedCsr = Math.min(CSD_COUNT - 1, Math.max(0, Math.round(csr)));
  if (sign === 'positive') return fromHundredths(clampedCsr);
  return fromHundredths(-(CSD_COUNT - clampedCsr));
}

/** Generates the fixed guided benchmark or deterministic seeded exam dimensions. */
export function generateSpecimen(seed: number, mode: ExamMode): ScrewGaugeSpecimen {
  if (mode !== 'exam') return LEARN_SPECIMEN;
  const rng = mulberry32(seed || 1);
  const wireBaseH = randomInt(rng, 40, 95);
  const wireJ1 = randomInt(rng, -2, 2);
  const wireJ2 = randomInt(rng, -2, 2);
  const wireJ3 = randomInt(rng, -2, 2);
  const wireJ4 = randomInt(rng, -2, 2);
  const plateBaseH = randomInt(rng, 200, 450);
  const plateJ1 = randomInt(rng, -2, 2);
  const plateJ2 = randomInt(rng, -2, 2);
  return {
    dimensionsMm: {
      'wire-1a': fromHundredths(wireBaseH + wireJ1),
      'wire-1b': fromHundredths(wireBaseH + wireJ2),
      'wire-2a': fromHundredths(wireBaseH + wireJ3),
      'wire-2b': fromHundredths(wireBaseH + wireJ4),
      'plate-1': fromHundredths(plateBaseH + plateJ1),
      'plate-2': fromHundredths(plateBaseH + plateJ2),
    },
  };
}

/** Deterministic non-zero signed zero error in [-0.05, -0.01] or [+0.01, +0.05] when enabled. */
export function computeZeroErrorMm(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ 0x5c95c5) >>> 0);
  const magnitudeH = randomInt(rng, 1, 5);
  const sign = rng() < 0.5 ? -1 : 1;
  return fromHundredths(sign * magnitudeH);
}

/** Initial eye-level angle offset (non-zero when parallaxOffset is ON, 0 when OFF). */
export function initialParallaxDeg(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ 0x361fc5a9) >>> 0);
  const magnitude = randomInt(rng, 10, 16);
  return rng() < 0.5 ? -magnitude : magnitude;
}

/** Clamps eye-level parallax angle into [-20°, +20°]. */
export function clampParallaxDeg(angleDeg: number): number {
  if (!Number.isFinite(angleDeg)) return 0;
  const clamped = Math.min(MAX_PARALLAX_DEG, Math.max(-MAX_PARALLAX_DEG, Math.round(angleDeg)));
  return clamped === 0 ? 0 : clamped;
}

/** Apparent scale shift from parallax angle: ±0.02 mm max, 0° = exact reading. */
export function computeParallaxShiftMm(angleDeg: number, enabled: boolean): number {
  if (!enabled) return 0;
  const clamped = clampParallaxDeg(angleDeg);
  const shiftH = Math.round(clamped / 10);
  return fromHundredths(shiftH);
}

/** Hard spindle stop: never clips into the specimen and never exceeds MAX_OPEN_MM. */
export function clampSpindleGap(requestedMm: number, minObjectGapMm: number): number {
  const safeMin = Math.min(MAX_OPEN_MM, Math.max(0, fromHundredths(toHundredths(minObjectGapMm))));
  const safeReq = Number.isFinite(requestedMm) ? fromHundredths(toHundredths(requestedMm)) : safeMin;
  return Math.min(MAX_OPEN_MM, Math.max(safeMin, safeReq));
}

/** True physical gap for a slot (0 for zero-check, specimen dimension for the 6 measured slots). */
export function getSlotTargetMm(specimen: ScrewGaugeSpecimen, slotId: ScrewGaugeSlotId): number {
  if (slotId === 'zero-check') return 0;
  return specimen.dimensionsMm[slotId];
}

/** Scale reading visible on the sleeve pitch scale + thimble circular scale. */
export function computeScaleMmReading(
  targetMm: number,
  zeroErrorMm: number,
  parallaxShiftMm: number,
): DecomposedMmReading {
  const rawH = toHundredths(targetMm) + toHundredths(zeroErrorMm) + toHundredths(parallaxShiftMm);
  return decomposeMmReading(fromHundredths(rawH));
}

/* --------------------------- Derived result helpers ------------------------ */

export function meanWireDiameterMm(specimen: ScrewGaugeSpecimen): number {
  const sum = WIRE_SLOT_IDS.reduce((acc, slotId) => acc + toHundredths(specimen.dimensionsMm[slotId]), 0);
  return sum / (WIRE_SLOT_IDS.length * 100);
}

export function meanPlateThicknessMm(specimen: ScrewGaugeSpecimen): number {
  const sum = PLATE_SLOT_IDS.reduce((acc, slotId) => acc + toHundredths(specimen.dimensionsMm[slotId]), 0);
  return sum / (PLATE_SLOT_IDS.length * 100);
}

/** Area of cross-section of a wire of diameter d (mm): A = pi * d^2 / 4 (mm²). */
export function crossSectionAreaMm2(diameterMm: number): number {
  if (!Number.isFinite(diameterMm) || diameterMm <= 0) return 0;
  return (Math.PI * diameterMm * diameterMm) / 4;
}

/* -------------------------------- Viva bank ------------------------------- */

export interface ScrewGaugeVivaPrompt {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

export const VIVA_POOL: readonly ScrewGaugeVivaPrompt[] = [
  {
    id: 'sg-v1',
    question: 'A screw gauge has a pitch of 0.5 mm and 50 divisions on its circular scale. What is its least count?',
    options: ['0.001 mm', '0.01 mm', '0.05 mm', '0.1 mm'],
    correctIndex: 1,
    explanation: 'LC = pitch / circular divisions = 0.5 mm / 50 = 0.01 mm.',
  },
  {
    id: 'sg-v2',
    question:
      'With the faces closed, the thimble zero sits BELOW the sleeve reference line and the 4th circular division coincides with it. What is the zero error?',
    options: ['-0.04 mm', '+0.04 mm', '+0.46 mm', '0.00 mm'],
    correctIndex: 1,
    explanation:
      'Zero below the reference line is positive: zero error = +4 × LC = +0.04 mm. Subtract it from every reading.',
  },
  {
    id: 'sg-v3',
    question: 'Which part of a screw gauge prevents over-tightening the wire?',
    options: ['Ratchet', 'U-frame', 'Sleeve', 'Locking clamp'],
    correctIndex: 0,
    explanation:
      'The ratchet slips at a fixed pressure, so the final advance never squeezes the wire.',
  },
  {
    id: 'sg-v4',
    question: 'The observed reading of a wire is 0.85 mm and the zero error is +0.03 mm. What is the corrected diameter?',
    options: ['0.88 mm', '0.85 mm', '0.82 mm', '0.79 mm'],
    correctIndex: 2,
    explanation: 'Corrected = observed − zero error = 0.85 − 0.03 = 0.82 mm.',
  },
];

export function pickVivaPrompt(seed: number): ScrewGaugeVivaPrompt {
  const rng = mulberry32((seed ^ 0x2b992dd) >>> 0);
  return pickOne(rng, VIVA_POOL);
}

/* ---------------------------- 18-mark DHSE grader -------------------------- */

export interface ScrewGaugeFormulaChecks {
  lcFormula: boolean;
  readingFormula: boolean;
  zeroRule: boolean;
  areaFormulas: boolean;
}

export interface ScrewGaugeLoggedReading {
  slotId: MeasuredSlotId;
  correctedMm: number;
}

export interface ScrewGaugeAttemptInput {
  specimen: ScrewGaugeSpecimen;
  trueZeroErrorMm: number;
  formulaChecks: ScrewGaugeFormulaChecks;
  enteredLcMm: string;
  enteredZeroErrorMm: string;
  loggedReadings: readonly ScrewGaugeLoggedReading[];
  /** Mean wire diameter answer, e.g. "0.82 mm" (unit required by the grader). */
  meanDiameterRaw: string;
  /** Area of cross-section answer with the fixed mm² label, e.g. "0.53". */
  areaRaw: string;
  /** Mean plate thickness answer, e.g. "3.43 mm" (unit required by the grader). */
  meanPlateRaw: string;
  vivaSelectedIndex: number | null;
  vivaCorrectIndex: number;
}

export interface ScrewGaugeGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  zeroErrorSignFlipped: boolean;
  trueValues: {
    meanDiameterMm: number;
    meanPlateThicknessMm: number;
    areaMm2: number;
  };
  meanBySlotMm: Partial<Record<MeasuredSlotId, number>>;
}

function parseOptionalNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\u2212/g, '-');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/** Area input carries a fixed mm² label; tolerate a typed trailing unit as well. */
function parseAreaInput(raw: string): number | null {
  const stripped = raw
    .trim()
    .replace(/\u2212/g, '-')
    .replace(/\s*mm(?:\^?2|²)\s*$/i, '');
  return parseOptionalNumber(stripped);
}

/** Guided check for the in-engine area answer (fixed mm² label, ±2% tolerance). */
export function checkAreaAnswer(
  raw: string,
  trueAreaMm2: number,
): { ok: boolean; entered: number | null; hint: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, entered: null, hint: 'Type the area in mm², like 0.53.' };
  }
  const parsed = parseAreaInput(trimmed);
  if (parsed === null) {
    return {
      ok: false,
      entered: null,
      hint: 'Type a number for the area, like 0.53 (mm² is already the label).',
    };
  }
  const ok = Math.abs(parsed - trueAreaMm2) <= 0.02 * trueAreaMm2 + 1e-9;
  if (ok) {
    return {
      ok: true,
      entered: parsed,
      hint: 'Spot on! ' + parsed + ' mm² is within ±2% of the true area.',
    };
  }
  return {
    ok: false,
    entered: parsed,
    hint: 'Off by ' + Math.abs(parsed - trueAreaMm2).toFixed(2) + ' mm². Use A = πd²/4 in mm² (±2%).',
  };
}

const UNIT_ERROR_STATUSES = new Set(['missing-unit', 'unsupported-unit', 'unit-mismatch']);

/**
 * Grades a full Screw Gauge attempt against the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (LC 1 + Reading 1 + Zero rule 1 + Area formulas 2)
 *   - Apparatus Setup: 2 (LC = 0.01 mm = 1 + signed zero error within ±0.005 mm = 1)
 *   - Performance & Observations: 6 (1 per measured slot within ±0.02 mm)
 *   - Calculation & Result with SI Unit: 4 (mean d 1 + area 1 + mean t 1 within ±2% + unit mark 1)
 *   - Viva: 1
 */
export function gradeScrewGaugeAttempt(input: ScrewGaugeAttemptInput): ScrewGaugeGradeResult {
  const notes: string[] = [];

  // 1. Formula & Principle (5 marks)
  const formulaMarks =
    (input.formulaChecks.lcFormula ? 1 : 0) +
    (input.formulaChecks.readingFormula ? 1 : 0) +
    (input.formulaChecks.zeroRule ? 1 : 0) +
    (input.formulaChecks.areaFormulas ? 2 : 0);

  // 2. Apparatus Setup (2 marks)
  const lcVal = parseOptionalNumber(input.enteredLcMm);
  const lcOk = lcVal !== null && Math.abs(lcVal - LC_MM) <= 0.0005;
  const zeVal = parseOptionalNumber(input.enteredZeroErrorMm);
  const zeOk = zeVal !== null && Math.abs(zeVal - input.trueZeroErrorMm) <= 0.005;
  const zeroErrorSignFlipped =
    zeVal !== null &&
    input.trueZeroErrorMm !== 0 &&
    !zeOk &&
    Math.abs(zeVal + input.trueZeroErrorMm) <= 0.005;
  const setupMarks = (lcOk ? 1 : 0) + (zeOk ? 1 : 0);
  if (zeroErrorSignFlipped) notes.push('zero_error_sign_flipped');

  // 3. Performance & Observations (6 marks — 1 per measured slot)
  const meanBySlotMm: Partial<Record<MeasuredSlotId, number>> = {};
  let performanceMarks = 0;
  let missedSlots = 0;
  for (const slotId of MEASURED_SLOT_IDS) {
    const entries = input.loggedReadings.filter(
      (r) => r.slotId === slotId && Number.isFinite(r.correctedMm),
    );
    if (entries.length === 0) {
      missedSlots += 1;
      continue;
    }
    const mean = fromHundredths(
      Math.round((entries.reduce((sum, r) => sum + r.correctedMm, 0) / entries.length) * 100),
    );
    meanBySlotMm[slotId] = mean;
    const target = input.specimen.dimensionsMm[slotId];
    if (Math.abs(mean - target) <= 0.02 + 1e-9) {
      performanceMarks += 1;
    }
  }
  if (missedSlots > 0) notes.push('missing_' + missedSlots + '_slots');

  // 4. Calculation & Result with SI Unit (4 marks)
  const trueMeanD = meanWireDiameterMm(input.specimen);
  const trueMeanT = meanPlateThicknessMm(input.specimen);
  const trueArea = crossSectionAreaMm2(trueMeanD);

  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyResultEntered = false;

  // Mean wire diameter (unit 'mm', ±2%)
  {
    const trimmed = input.meanDiameterRaw.trim();
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const dCheck = checkMeasurement(trimmed, {
        value: trueMeanD,
        unit: 'mm',
        relativeTolerance: 0.02,
      });
      if (UNIT_ERROR_STATUSES.has(dCheck.status)) {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (dCheck.status === 'ok') {
        calcMarks += 1;
      } else if (dCheck.status === 'invalid') {
        allUnitsValid = false;
      }
    }
  }

  // Area of cross-section (fixed mm² label, graded in-engine, ±2%)
  {
    const trimmed = input.areaRaw.trim();
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const areaCheck = checkAreaAnswer(trimmed, trueArea);
      if (areaCheck.entered === null) {
        allUnitsValid = false;
      } else if (areaCheck.ok) {
        calcMarks += 1;
      }
    }
  }

  // Mean plate thickness (unit 'mm', ±2%)
  {
    const trimmed = input.meanPlateRaw.trim();
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const tCheck = checkMeasurement(trimmed, {
        value: trueMeanT,
        unit: 'mm',
        relativeTolerance: 0.02,
      });
      if (UNIT_ERROR_STATUSES.has(tCheck.status)) {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (tCheck.status === 'ok') {
        calcMarks += 1;
      } else if (tCheck.status === 'invalid') {
        allUnitsValid = false;
      }
    }
  }

  if (missingAnyUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) {
    calcMarks += 1;
  }

  // 5. Viva (1 mark)
  const vivaMarks =
    input.vivaSelectedIndex !== null && input.vivaSelectedIndex === input.vivaCorrectIndex ? 1 : 0;

  const setupFeedback =
    lcOk && zeOk
      ? 'LC (0.01 mm) and signed zero error are spot on.'
      : zeroErrorSignFlipped
        ? 'Zero-error sign is flipped! Zero below the reference line is positive (+); above it is negative (−).'
        : !lcOk && !zeOk
          ? 'Check LC = 0.01 mm and close the faces to record the signed zero error.'
          : !lcOk
            ? 'Zero error matches, but LC must be 0.01 mm.'
            : 'LC is right; re-check the signed zero error with the faces closed.';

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
          ? 'All LC, reading, zero-correction and area formulas confirmed.'
          : 'Confirm all governing formulas to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 dimensions measured accurately within ±0.02 mm.'
          : performanceMarks + ' of 6 dimensions recorded within ±0.02 mm.',
      calculation:
        calcMarks === 4
          ? 'Mean diameter, area of cross-section and mean thickness all within ±2% with valid units.'
          : missingAnyUnit
            ? 'Check units (mm for d and t, mm² for area) and re-verify the substitutions (±2% tolerance).'
            : 'Check your substitution in A = πd²/4 and the two means (±2% tolerance).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    zeroErrorSignFlipped,
    trueValues: {
      meanDiameterMm: trueMeanD,
      meanPlateThicknessMm: trueMeanT,
      areaMm2: trueArea,
    },
    meanBySlotMm,
  };
}

/** Every hex colour literal used by the Screw Gauge apparatus module (audited for zero blue). */
export function listScrewGaugeHexes(): string[] {
  return [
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
    '#1DB954',
    '#E63935',
  ];
}
