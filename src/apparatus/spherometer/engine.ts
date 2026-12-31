/**
 * Pure Spherometer physics & 18-mark grading engine (MIT License).
 *
 * Zero React imports, zero Math.random(), zero float drift:
 *   - Pitch = 1 mm, 100 circular scale divisions -> LC = 1 / 100 = 0.01 mm
 *   - Every reading decomposes via integer hundredths of a millimetre.
 *   - Leg triangle side l is examiner-supplied instrument data; the leg triangle is
 *     equilateral, so the central screw sits at the centroid, a distance l / sqrt(3)
 *     from each leg.
 *   - On a spherical surface of radius R the screw is depressed by h below the plane
 *     of the legs: R = l^2 / (6h) + h / 2.
 *   - Signed zero-error convention:
 *       observed = trueTarget + zeroError + parallaxShift
 *       corrected = observed - zeroError
 */
import type { ExamMode } from '@/types';
import type { RubricBreakdown } from '@/types/rubric';
import { gradePhysicsAttempt } from '@/utils/rubricGrader';
import { mulberry32, pickOne, randomInt } from '@/utils/seededRandom';
import { checkMeasurement } from '@/utils/unitChecker';

export const PITCH_MM = 1.0;
export const CSD_COUNT = 100;
export const LC_MM = 0.01;
export const MAX_OPEN_MM = 10.0;
export const MAX_PARALLAX_DEG = 20;

/** Pitch expressed in integer hundredths of a millimetre (1 mm -> 100). */
const PITCH_H = Math.round(PITCH_MM * 100);

export const SLOT_IDS = [
  'plane-ref',
  'plate-1',
  'plate-2',
  'plate-3',
  'curve-1',
  'curve-2',
  'curve-3',
] as const;

export type SpherometerSlotId = (typeof SLOT_IDS)[number];

export const MEASURED_SLOT_IDS = [
  'plate-1',
  'plate-2',
  'plate-3',
  'curve-1',
  'curve-2',
  'curve-3',
] as const;

export type MeasuredSlotId = (typeof MEASURED_SLOT_IDS)[number];

export const PLATE_SLOT_IDS = ['plate-1', 'plate-2', 'plate-3'] as const;
export const CURVE_SLOT_IDS = ['curve-1', 'curve-2', 'curve-3'] as const;

export type SpherometerObjectKind = 'plane' | 'plate' | 'curve';

export interface SpherometerSlotSpec {
  id: SpherometerSlotId;
  label: string;
  shortLabel: string;
  symbol: string;
  objectKind: SpherometerObjectKind;
  dimensionLabel: string;
}

export const SLOT_SPECS: Readonly<Record<SpherometerSlotId, SpherometerSlotSpec>> = {
  'plane-ref': {
    id: 'plane-ref',
    label: 'Plane Ref',
    shortLabel: 'Plane',
    symbol: '0',
    objectKind: 'plane',
    dimensionLabel: 'Plane glass reference (tip just touches)',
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
  'plate-3': {
    id: 'plate-3',
    label: 'Plate t (place 3)',
    shortLabel: 'Plate 3',
    symbol: 't',
    objectKind: 'plate',
    dimensionLabel: 'Plate thickness (place 3)',
  },
  'curve-1': {
    id: 'curve-1',
    label: 'Curve h (trial 1)',
    shortLabel: 'Curve 1',
    symbol: 'h',
    objectKind: 'curve',
    dimensionLabel: 'Screw depression h (trial 1)',
  },
  'curve-2': {
    id: 'curve-2',
    label: 'Curve h (trial 2)',
    shortLabel: 'Curve 2',
    symbol: 'h',
    objectKind: 'curve',
    dimensionLabel: 'Screw depression h (trial 2)',
  },
  'curve-3': {
    id: 'curve-3',
    label: 'Curve h (trial 3)',
    shortLabel: 'Curve 3',
    symbol: 'h',
    objectKind: 'curve',
    dimensionLabel: 'Screw depression h (trial 3)',
  },
};

/** Converts integer hundredths of a centimetre (0.1 mm) into leg side in mm. */
export function legSideMmFromH(lH: number): number {
  if (!Number.isFinite(lH)) return 0;
  const rounded = Math.round(lH);
  return rounded === 0 ? 0 : rounded / 10;
}

export interface SpherometerSpecimen {
  /** Leg triangle side in hundredths of a centimetre (0.1 mm units): 420 -> 42.0 mm. */
  lH: number;
  /** Leg triangle side in millimetres (examiner-supplied, shown in every mode). */
  lMm: number;
  dimensionsMm: Readonly<Record<MeasuredSlotId, number>>;
}

/** Guided benchmark: l = 42.0 mm, mean t = 4.31 mm, mean h = 3.24 mm -> R ≈ 92.36 mm. */
export const LEARN_SPECIMEN: SpherometerSpecimen = {
  lH: 420,
  lMm: 42,
  dimensionsMm: {
    'plate-1': 4.3,
    'plate-2': 4.32,
    'plate-3': 4.31,
    'curve-1': 3.24,
    'curve-2': 3.24,
    'curve-3': 3.24,
  },
};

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

/** Formats a millimetre reading to fixed 2 decimals (e.g. 4.3 -> "4.30", -0 -> "0.00"). */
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
  /** Pitch scale reading in mm (1 mm steps). Negative closed-face readings use floor division. */
  psrMm: number;
  /** Coinciding circular scale division (0..99). */
  csr: number;
}

/**
 * Exact integer-hundredths decomposition into PSR (1 mm floor) + CSR (0..99).
 * Handles negative readings physically:
 *   -0.04 mm -> hundredths -4 -> PSR = -1.0 mm, CSR = 96 (-1.0 + 96 * 0.01 = -0.04 mm).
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

/** Computes observed reading from user-entered PSR (mm) + coinciding CSR (0..99). */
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
 * Computes signed zero error from the coinciding division on the plane glass.
 * Positive: +csr * LC. Negative: -(100 - csr) * LC (0 when csr <= 0).
 */
export function zeroErrorFromCoincidence(sign: 'none' | 'positive' | 'negative', csr: number): number {
  if (sign === 'none' || csr <= 0) return 0;
  const clampedCsr = Math.min(CSD_COUNT - 1, Math.max(0, Math.round(csr)));
  if (sign === 'positive') return fromHundredths(clampedCsr);
  return fromHundredths(-(CSD_COUNT - clampedCsr));
}

/** Generates the fixed guided benchmark or deterministic seeded exam dimensions. */
export function generateSpecimen(seed: number, mode: ExamMode): SpherometerSpecimen {
  if (mode !== 'exam') return LEARN_SPECIMEN;
  const rng = mulberry32(seed || 1);
  const lH = randomInt(rng, 380, 460);
  const plateBaseH = randomInt(rng, 300, 700);
  const plateJ1 = randomInt(rng, -2, 2);
  const plateJ2 = randomInt(rng, -2, 2);
  const plateJ3 = randomInt(rng, -2, 2);
  const hH = randomInt(rng, 180, 520);
  return {
    lH,
    lMm: legSideMmFromH(lH),
    dimensionsMm: {
      'plate-1': fromHundredths(plateBaseH + plateJ1),
      'plate-2': fromHundredths(plateBaseH + plateJ2),
      'plate-3': fromHundredths(plateBaseH + plateJ3),
      'curve-1': fromHundredths(hH),
      'curve-2': fromHundredths(hH),
      'curve-3': fromHundredths(hH),
    },
  };
}

/** Deterministic non-zero signed zero error in [-0.05, -0.01] or [+0.01, +0.05] when enabled. */
export function computeZeroErrorMm(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ 0x7c4a1d3) >>> 0);
  const magnitudeH = randomInt(rng, 1, 5);
  const sign = rng() < 0.5 ? -1 : 1;
  return fromHundredths(sign * magnitudeH);
}

/** Initial eye-level angle offset (non-zero when parallaxOffset is ON, 0 when OFF). */
export function initialParallaxDeg(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ 0x2545f491) >>> 0);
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

/** Hard screw-descend stop: the tip never clips into the bench surface or specimen. */
export function clampSpindleGap(requestedMm: number, minObjectGapMm: number): number {
  const safeMin = Math.min(MAX_OPEN_MM, Math.max(0, fromHundredths(toHundredths(minObjectGapMm))));
  const safeReq = Number.isFinite(requestedMm) ? fromHundredths(toHundredths(requestedMm)) : safeMin;
  return Math.min(MAX_OPEN_MM, Math.max(safeMin, safeReq));
}

/** True target for a slot (0 for plane-ref, plate thickness or depression h for the 6 measured slots). */
export function getSlotTargetMm(specimen: SpherometerSpecimen, slotId: SpherometerSlotId): number {
  if (slotId === 'plane-ref') return 0;
  return specimen.dimensionsMm[slotId];
}

/** Scale reading visible on the vertical pitch scale + circular disc. */
export function computeScaleMmReading(
  targetMm: number,
  zeroErrorMm: number,
  parallaxShiftMm: number,
): DecomposedMmReading {
  const rawH = toHundredths(targetMm) + toHundredths(zeroErrorMm) + toHundredths(parallaxShiftMm);
  return decomposeMmReading(fromHundredths(rawH));
}

/** Radius of curvature from leg triangle side l and screw depression h (both in mm). */
export function radiusOfCurvatureMm(lMm: number, hMm: number): number {
  if (!Number.isFinite(lMm) || !Number.isFinite(hMm) || lMm <= 0 || hMm <= 0) return 0;
  return (lMm * lMm) / (6 * hMm) + hMm / 2;
}

export function meanPlateThicknessMm(specimen: SpherometerSpecimen): number {
  const sum = PLATE_SLOT_IDS.reduce(
    (acc, slotId) => acc + toHundredths(specimen.dimensionsMm[slotId]),
    0,
  );
  return sum / (PLATE_SLOT_IDS.length * 100);
}

export function meanDepressionMm(specimen: SpherometerSpecimen): number {
  const sum = CURVE_SLOT_IDS.reduce(
    (acc, slotId) => acc + toHundredths(specimen.dimensionsMm[slotId]),
    0,
  );
  return sum / (CURVE_SLOT_IDS.length * 100);
}

/* -------------------------------- Viva bank ------------------------------- */

export interface SpherometerVivaPrompt {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

export const VIVA_POOL: readonly SpherometerVivaPrompt[] = [
  {
    id: 'sp-v1',
    question: 'A spherometer has a pitch of 1 mm and 100 divisions on its circular scale. What is its least count?',
    options: ['0.001 mm', '0.01 mm', '0.1 mm', '1 mm'],
    correctIndex: 1,
    explanation: 'LC = pitch / circular divisions = 1 mm / 100 = 0.01 mm.',
  },
  {
    id: 'sp-v2',
    question:
      'The plane reference reading is 3.95 mm and the reading with the tip on the plate is 0.52 mm. What is the plate thickness?',
    options: ['4.47 mm', '3.43 mm', '3.95 mm', '0.52 mm'],
    correctIndex: 1,
    explanation: 't = plane reference − plate reading = 3.95 − 0.52 = 3.43 mm.',
  },
  {
    id: 'sp-v3',
    question:
      'The three legs form an equilateral triangle of side l. How far is each leg from the central screw?',
    options: ['l / 2', 'l / √3', 'l / 3', 'l × √3'],
    correctIndex: 1,
    explanation:
      'The screw sits at the centroid (circumcentre) of the equilateral leg triangle; its distance from each leg is l / √3.',
  },
  {
    id: 'sp-v4',
    question: 'The leg triangle side l = 42 mm and the mean depression h = 3 mm. What is the radius of curvature R?',
    options: ['≈ 49.5 mm', '≈ 99.5 mm', '≈ 198.5 mm', '≈ 27.5 mm'],
    correctIndex: 1,
    explanation: 'R = l² / (6h) + h / 2 = 1764 / 18 + 1.5 = 98 + 1.5 = 99.5 mm.',
  },
];

export function pickVivaPrompt(seed: number): SpherometerVivaPrompt {
  const rng = mulberry32((seed ^ 0x19d4f11) >>> 0);
  return pickOne(rng, VIVA_POOL);
}

/* ---------------------------- 18-mark DHSE grader -------------------------- */

export interface SpherometerFormulaChecks {
  lcFormula: boolean;
  readingFormula: boolean;
  zeroRule: boolean;
  radiusFormula: boolean;
}

export interface SpherometerLoggedReading {
  slotId: MeasuredSlotId;
  correctedMm: number;
}

export type RadiusUnit = 'mm' | 'cm';

export interface SpherometerRadiusEntry {
  rawValue: string;
  unit: RadiusUnit;
}

export interface SpherometerAttemptInput {
  specimen: SpherometerSpecimen;
  trueZeroErrorMm: number;
  formulaChecks: SpherometerFormulaChecks;
  enteredLcMm: string;
  enteredZeroErrorMm: string;
  loggedReadings: readonly SpherometerLoggedReading[];
  /** Mean plate thickness answer, e.g. "4.31 mm". */
  meanPlateRaw: string;
  /** Mean screw depression answer, e.g. "3.24 mm". */
  meanHRaw: string;
  /** Radius of curvature answer in mm or cm. */
  radius: SpherometerRadiusEntry;
  vivaSelectedIndex: number | null;
  vivaCorrectIndex: number;
}

export interface SpherometerGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  zeroErrorSignFlipped: boolean;
  trueValues: {
    meanPlateThicknessMm: number;
    meanHMm: number;
    radiusMm: number;
    legMm: number;
  };
  meanBySlotMm: Partial<Record<MeasuredSlotId, number>>;
}

function parseOptionalNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/\u2212/g, '-');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

const UNIT_ERROR_STATUSES = new Set(['missing-unit', 'unsupported-unit', 'unit-mismatch']);

/**
 * Grades a full Spherometer attempt against the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (LC 1 + Reading 1 + Zero rule 1 + Radius formula 2)
 *   - Apparatus Setup: 2 (LC = 0.01 mm = 1 + signed zero error within ±0.005 mm = 1)
 *   - Performance & Observations: 6 (1 per measured slot within ±0.02 mm)
 *   - Calculation & Result with SI Unit: 4 (mean t 1 + mean h 1 + R 1 within ±2% + unit mark 1)
 *   - Viva: 1
 */
export function gradeSpherometerAttempt(input: SpherometerAttemptInput): SpherometerGradeResult {
  const notes: string[] = [];

  // 1. Formula & Principle (5 marks)
  const formulaMarks =
    (input.formulaChecks.lcFormula ? 1 : 0) +
    (input.formulaChecks.readingFormula ? 1 : 0) +
    (input.formulaChecks.zeroRule ? 1 : 0) +
    (input.formulaChecks.radiusFormula ? 2 : 0);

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
  const trueMeanT = meanPlateThicknessMm(input.specimen);
  const trueMeanH = meanDepressionMm(input.specimen);
  const trueRadius = radiusOfCurvatureMm(input.specimen.lMm, trueMeanH);

  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyResultEntered = false;

  const checkLengthResult = (raw: string, expectedMm: number) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      allUnitsValid = false;
      return;
    }
    anyResultEntered = true;
    const check = checkMeasurement(trimmed, {
      value: expectedMm,
      unit: 'mm',
      relativeTolerance: 0.02,
    });
    if (UNIT_ERROR_STATUSES.has(check.status)) {
      allUnitsValid = false;
      missingAnyUnit = true;
    } else if (check.status === 'ok') {
      calcMarks += 1;
    } else if (check.status === 'invalid') {
      allUnitsValid = false;
    }
  };

  // Mean plate thickness (mm, ±2%)
  checkLengthResult(input.meanPlateRaw, trueMeanT);

  // Mean screw depression h (mm, ±2%)
  checkLengthResult(input.meanHRaw, trueMeanH);

  // Radius of curvature R (mm or cm selector, ±2%)
  {
    const trimmed = input.radius.rawValue.trim();
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const unit: RadiusUnit = input.radius.unit === 'cm' ? 'cm' : 'mm';
      const expectedVal = unit === 'cm' ? trueRadius / 10 : trueRadius;
      const check = checkMeasurement(trimmed, {
        value: expectedVal,
        unit,
        relativeTolerance: 0.02,
      });
      if (UNIT_ERROR_STATUSES.has(check.status)) {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (check.status === 'ok') {
        calcMarks += 1;
      } else if (check.status === 'invalid') {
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
        ? 'Zero-error sign is flipped! Below the reference line is positive (+); above it is negative (−).'
        : !lcOk && !zeOk
          ? 'Check LC = 0.01 mm and rest the tip on the plane glass to record the signed zero error.'
          : !lcOk
            ? 'Zero error matches, but LC must be 0.01 mm.'
            : 'LC is right; re-check the signed zero error on the plane glass.';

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
          ? 'All LC, reading, zero-correction and radius formulas confirmed.'
          : 'Confirm all governing formulas to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 measurements recorded accurately within ±0.02 mm.'
          : performanceMarks + ' of 6 measurements recorded within ±0.02 mm.',
      calculation:
        calcMarks === 4
          ? 'Mean thickness, mean depression and radius of curvature all within ±2% with valid units.'
          : missingAnyUnit
            ? 'Check units (mm for t and h, mm or cm for R) and re-verify R = l² / (6h) + h / 2 (±2% tolerance).'
            : 'Check your substitutions in R = l² / (6h) + h / 2 and the two means (±2% tolerance).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    zeroErrorSignFlipped,
    trueValues: {
      meanPlateThicknessMm: trueMeanT,
      meanHMm: trueMeanH,
      radiusMm: trueRadius,
      legMm: input.specimen.lMm,
    },
    meanBySlotMm,
  };
}

/** Every hex colour literal used by the Spherometer apparatus module (audited for zero blue). */
export function listSpherometerHexes(): string[] {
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
