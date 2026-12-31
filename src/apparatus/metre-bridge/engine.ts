/**
 * Pure Metre Bridge & Potentiometer physics + 18-mark DHSE grading engine (MIT License).
 *
 * Zero React imports, zero unseeded randomness, NaN-safe, degenerate inputs -> 0.
 *
 * Shared 100 cm wire bench:
 *   - Bridge (phy-b-02): battery E = 2.0 V across the uniform 100 cm wire; R box in the
 *     LEFT gap, given wire S in the RIGHT gap (catalog convention), jockey 0-100 cm in
 *     0.1 cm steps, centre-zero galvanometer (-30..+30 div, LC 1 div).
 *     Null: (100 - l)/100 = S/(R + S)  =>  R / S = l / (100 - l)  =>  S = R (100 - l) / l.
 *     Interchange (S left, R right): balance moves to exactly 100 - l on the clean bench.
 *     Resistivity: rho = S * pi * d^2 / (4 L).
 *   - Potentiometer (phy-b-03): driver 2.0 V across the wire fixes k = 0.0200 V/cm.
 *     Open-circuit balance l0 gives eps = k l0; shunt R across the cell (key K closed)
 *     gives V = eps R / (R + r) = k l  =>  r = R (l0 - l) / l.
 *   - Galvanometer needle sensitivity GALV_DIV_PER_VOLT = 1000 div/V: at 0.02 V/cm the
 *     gradient is 20 div/cm, so the needle-zero band is +/-0.025 cm — narrower than the
 *     0.1 cm jockey grid. The nearest parked grid step lies within 0.05 cm of the true
 *     null (inside the +/-0.1 cm row tolerance); the +/-0.1 cm tolerance absorbs rounding.
 */
import type { ExamMode } from '@/types';
import type { RubricBreakdown } from '@/types/rubric';
import { gradePhysicsAttempt } from '@/utils/rubricGrader';
import { mulberry32, pickOne, randomInt } from '@/utils/seededRandom';
import { checkMeasurement, convertUnit, parseMeasurement } from '@/utils/unitChecker';

/* -------------------------------- Constants ------------------------------- */

export const MB_EMF_V = 2.0;
export const MB_WIRE_CM = 100;
export const MB_JOCKEY_MIN_CM = 0;
export const MB_JOCKEY_MAX_CM = 100;
export const MB_JOCKEY_STEP_CM = 0.1;
export const TRIAL_COUNT = 6;
export const MAX_PARALLAX_DEG = 20;
export const GALV_MIN_DIV = -30;
export const GALV_MAX_DIV = 30;
export const GALV_LC_DIV = 1;
/** Galvanometer sensitivity: 1000 div/V -> 20 div/cm at the 0.02 V/cm wire gradient. */
export const GALV_DIV_PER_VOLT = 1000;

/** Independent PRNG streams (XOR salts) for zero error, parallax, viva and option order. */
export const MB_ZERO_XOR = 0x6d627267;
export const MB_PARALLAX_XOR = 0x6d627061;
export const BRIDGE_VIVA_XOR = 0x6d627202;
export const BRIDGE_ORDER_XOR = 0x6d627203;
export const POT_VIVA_XOR = 0x706f7402;
export const POT_ORDER_XOR = 0x706f7403;

export const BRIDGE_RBOX_MIN_OHMS = 0.1;
export const BRIDGE_RBOX_MAX_OHMS = 99.9;
export const POT_RBOX_MIN_OHMS = 1;
export const POT_RBOX_MAX_OHMS = 99;

/** Wiring tolerances (one least count of the dial / scale). */
export const BRIDGE_R_LC_OHMS = 0.1;
export const BRIDGE_L_LC_CM = 0.1;
export const POT_R_LC_OHMS = 1;
export const POT_L_LC_CM = 0.1;

export type BridgeGapOrder = 'normal' | 'interchanged';

const BRIDGE_L_STEP_CHOICES = [5, 10] as const;
const POT_R_STEP_CHOICES = [5, 10] as const;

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
/* Bridge math                                                                 */
/* ========================================================================== */

/**
 * Ideal bridge balance length l measured from the zero (left) end.
 * Normal order (R left, S right): l = 100 R / (R + S).
 * Interchanged order (S left, R right): l = 100 S / (R + S).
 */
export function bridgeNullCm(
  rBoxOhms: number,
  sOhms: number,
  gapOrder: BridgeGapOrder,
): number {
  if (!Number.isFinite(rBoxOhms) || !Number.isFinite(sOhms)) return 0;
  const total = rBoxOhms + sOhms;
  if (!Number.isFinite(total) || total <= 0 || rBoxOhms <= 0 || sOhms <= 0) return 0;
  const l = gapOrder === 'interchanged' ? (100 * sOhms) / total : (100 * rBoxOhms) / total;
  return Number.isFinite(l) ? tidy(l) : 0;
}

/**
 * Galvanometer deflection in whole divisions for a jockey position x (cm).
 * V_J = E (1 - x/100); normal strip potential V_D = E S/(R + S), interchanged V_D = E R/(R + S).
 * Deflection = clamp(round(E ((100 - x)/100 - strip) * 1000), -30, +30).
 * Opposite signs at x = 0 and x = 100 (the end-tap check); 0 at the null.
 */
export function bridgeDeflectionDiv(
  jockeyCm: number,
  rBoxOhms: number,
  sOhms: number,
  gapOrder: BridgeGapOrder,
  emfV: number = MB_EMF_V,
): number {
  if (
    !Number.isFinite(jockeyCm) ||
    !Number.isFinite(rBoxOhms) ||
    !Number.isFinite(sOhms) ||
    !Number.isFinite(emfV)
  ) {
    return 0;
  }
  const total = rBoxOhms + sOhms;
  if (total <= 0 || rBoxOhms <= 0 || sOhms <= 0 || emfV <= 0) return 0;
  const strip = gapOrder === 'interchanged' ? rBoxOhms / total : sOhms / total;
  const diffV = emfV * ((MB_WIRE_CM - jockeyCm) / MB_WIRE_CM - strip);
  const div = Math.round(diffV * GALV_DIV_PER_VOLT);
  if (!Number.isFinite(div)) return 0;
  const clamped = Math.min(GALV_MAX_DIV, Math.max(GALV_MIN_DIV, div));
  return clamped === 0 ? 0 : clamped;
}

/**
 * Student's own resistance from their R and l cells.
 * Normal: S = R (100 - l) / l. Interchanged: S = R l / (100 - l).
 */
export function unknownFromReadings(
  rBoxOhms: number,
  lengthCm: number,
  gapOrder: BridgeGapOrder,
): number {
  if (!Number.isFinite(rBoxOhms) || !Number.isFinite(lengthCm)) return 0;
  if (rBoxOhms <= 0) return 0;
  const span =
    gapOrder === 'interchanged' ? lengthCm : MB_WIRE_CM - lengthCm;
  if (!Number.isFinite(span) || span <= 0) return 0;
  const other =
    gapOrder === 'interchanged' ? MB_WIRE_CM - lengthCm : lengthCm;
  if (!Number.isFinite(other) || other < 0) return 0;
  const value = (rBoxOhms * span) / other;
  return Number.isFinite(value) ? tidy(value) : 0;
}

/** Clamps a requested resistance-box dial into [0.1, 99.9] ohm on the 0.1 ohm step. */
export function clampBridgeRBoxOhms(requested: number): number {
  if (!Number.isFinite(requested)) return BRIDGE_RBOX_MIN_OHMS;
  const clamped = Math.min(
    BRIDGE_RBOX_MAX_OHMS,
    Math.max(BRIDGE_RBOX_MIN_OHMS, round1(requested)),
  );
  return clamped === 0 ? 0 : tidy(clamped);
}

/** Area of cross-section of a wire of diameter d (mm): A = pi d^2 / 4 (mm^2). */
export function crossSectionAreaMm2(diameterMm: number): number {
  if (!Number.isFinite(diameterMm) || diameterMm <= 0) return 0;
  return (Math.PI * diameterMm * diameterMm) / 4;
}

/** Resistivity rho = S pi d^2 / (4 L) in ohm-metre (d in mm, L in m). Degenerate -> 0. */
export function resistivityOhmM(
  sOhms: number,
  diameterMm: number,
  lengthM: number,
): number {
  if (
    !Number.isFinite(sOhms) ||
    !Number.isFinite(diameterMm) ||
    !Number.isFinite(lengthM)
  ) {
    return 0;
  }
  if (sOhms <= 0 || diameterMm <= 0 || lengthM <= 0) return 0;
  const areaM2 = (Math.PI * diameterMm * diameterMm * 1e-6) / 4;
  const rho = (sOhms * areaM2) / lengthM;
  return Number.isFinite(rho) ? rho : 0;
}

/* ========================================================================== */
/* Potentiometer math                                                          */
/* ========================================================================== */

/** Potential gradient along the primary wire: k = E_driver / wire length (V/cm). */
export function potGradientVPerCm(
  emfV: number = MB_EMF_V,
  wireCm: number = MB_WIRE_CM,
): number {
  if (!Number.isFinite(emfV) || !Number.isFinite(wireCm)) return 0;
  if (emfV <= 0 || wireCm <= 0) return 0;
  const k = emfV / wireCm;
  return Number.isFinite(k) ? tidy(k) : 0;
}

/**
 * Secondary-circuit voltage balanced by the wire.
 * K open: the cell holds its full EMF (eps). K closed: terminal voltage eps R / (R + r).
 */
export function potSecondaryV(
  cellEmfV: number,
  internalOhms: number,
  shuntROhms: number,
  shuntClosed: boolean,
): number {
  if (
    !Number.isFinite(cellEmfV) ||
    !Number.isFinite(internalOhms) ||
    !Number.isFinite(shuntROhms)
  ) {
    return 0;
  }
  if (cellEmfV <= 0 || internalOhms < 0) return 0;
  if (!shuntClosed) return tidy(cellEmfV);
  if (shuntROhms <= 0) return 0;
  const total = shuntROhms + internalOhms;
  if (!Number.isFinite(total) || total <= 0) return 0;
  const v = (cellEmfV * shuntROhms) / total;
  return Number.isFinite(v) ? tidy(v) : 0;
}

/** Balance length for a secondary voltage on the gradient k: l = V / k (cm). */
export function potNullCm(secondaryV: number, gradientVPerCm: number): number {
  if (!Number.isFinite(secondaryV) || !Number.isFinite(gradientVPerCm)) return 0;
  if (secondaryV <= 0 || gradientVPerCm <= 0) return 0;
  const l = secondaryV / gradientVPerCm;
  return Number.isFinite(l) ? tidy(l) : 0;
}

/**
 * Galvanometer deflection in whole divisions for the pot secondary circuit.
 * Jockey potential k x vs secondary voltage V: clamp(round((k x - V) * 1000), -30, +30).
 * Opposite signs at the two wire ends; 0 at the balance.
 */
export function potDeflectionDiv(
  jockeyCm: number,
  secondaryV: number,
  gradientVPerCm: number,
): number {
  if (
    !Number.isFinite(jockeyCm) ||
    !Number.isFinite(secondaryV) ||
    !Number.isFinite(gradientVPerCm)
  ) {
    return 0;
  }
  if (secondaryV <= 0 || gradientVPerCm <= 0) return 0;
  const diffV = gradientVPerCm * jockeyCm - secondaryV;
  const div = Math.round(diffV * GALV_DIV_PER_VOLT);
  if (!Number.isFinite(div)) return 0;
  const clamped = Math.min(GALV_MAX_DIV, Math.max(GALV_MIN_DIV, div));
  return clamped === 0 ? 0 : clamped;
}

/** Internal resistance from the student's R, l0 and l cells: r = R (l0 - l) / l. */
export function internalFromReadings(
  rOhms: number,
  l0Cm: number,
  lCm: number,
): number {
  if (!Number.isFinite(rOhms) || !Number.isFinite(l0Cm) || !Number.isFinite(lCm)) return 0;
  if (rOhms <= 0 || lCm <= 0) return 0;
  const value = (rOhms * (l0Cm - lCm)) / lCm;
  return Number.isFinite(value) ? tidy(value) : 0;
}

/** Clamps a requested shunt resistance-box dial into [1, 99] ohm on whole-ohm steps. */
export function clampPotRBoxOhms(requested: number): number {
  if (!Number.isFinite(requested)) return POT_RBOX_MIN_OHMS;
  const clamped = Math.min(
    POT_RBOX_MAX_OHMS,
    Math.max(POT_RBOX_MIN_OHMS, Math.round(requested)),
  );
  return clamped === 0 ? 0 : clamped;
}

/* ========================================================================== */
/* Spec tables & seeded generation                                             */
/* ========================================================================== */

export interface BridgeChip {
  /** 1-based trial number (matches the Trial 1..6 chip). */
  chip: number;
  gapOrder: BridgeGapOrder;
  /** Engaged resistance-box dial R in ohms (0.1 ohm dial). */
  rBoxOhms: number;
  /** Ideal target balance length l_k (cm) built into the chip. */
  targetCm: number;
  /** True clean-bench null for this chip (follows the engaged dial). */
  nullCm: number;
}

export interface BridgeSpec {
  /** Battery EMF across the wire (examiner-supplied badge, 2.0 V). */
  emfV: number;
  /** True unknown resistance S of the given wire, in ohms. */
  sOhms: number;
  /** Examiner-supplied wire length L in metres. */
  lengthM: number;
  /** Examiner-supplied wire diameter d in millimetres. */
  diameterMm: number;
  chips: readonly BridgeChip[];
}

export interface PotChip {
  chip: number;
  /** Shunt resistance-box dial R in ohms (whole ohms). */
  rBoxOhms: number;
  /** Closed-circuit balance l (cm) with key K closed across R. */
  nullCm: number;
}

export interface PotSpec {
  /** Driver cell EMF across the primary wire (examiner badge, 2.0 V). */
  driverEmfV: number;
  /** True EMF of the given cell, in volts. */
  cellEmfV: number;
  /** True internal resistance of the given cell, in ohms. */
  internalOhms: number;
  /** Potential gradient k = E_driver / 100 (V/cm, derived). */
  gradientVPerCm: number;
  /** Constant open-circuit balance l0 = eps / k (cm). */
  openNullCm: number;
  chips: readonly PotChip[];
}

function buildBridgeSpec(
  sOhms: number,
  lengthM: number,
  diameterMm: number,
  baseTargets: readonly number[],
  baseDials: readonly number[],
): BridgeSpec {
  const chips: BridgeChip[] = [];
  const baseNulls: number[] = [];
  for (let k = 0; k < 3; k += 1) {
    const rBoxOhms = baseDials[k];
    const targetCm = baseTargets[k];
    const nullCm = tidy(bridgeNullCm(rBoxOhms, sOhms, 'normal'));
    baseNulls.push(nullCm);
    chips.push({
      chip: k + 1,
      gapOrder: 'normal',
      rBoxOhms,
      targetCm,
      nullCm,
    });
  }
  for (let k = 0; k < 3; k += 1) {
    const idx = 2 - k;
    const rBoxOhms = baseDials[idx];
    const targetCm = baseTargets[idx];
    chips.push({
      chip: 4 + k,
      gapOrder: 'interchanged',
      rBoxOhms,
      targetCm: tidy(100 - targetCm),
      nullCm: tidy(100 - baseNulls[idx]),
    });
  }
  return { emfV: MB_EMF_V, sOhms, lengthM, diameterMm, chips };
}

/**
 * Guided benchmark: S = 15.0 ohm given wire, d = 0.34 mm, L = 0.80 m.
 * Normal chips R = 10.0, 15.0, 25.0 -> l = 40.0, 50.0, 62.5 cm;
 * interchanged chips repeat R reversed -> l = 37.5, 50.0, 60.0 cm (the 100 - l pair).
 */
export const LEARN_BRIDGE: BridgeSpec = buildBridgeSpec(
  15,
  0.8,
  0.34,
  [40, 50, 62.5],
  [10, 15, 25],
);

/**
 * Deterministic seeded exam bridge. Fixed RNG call order:
 *   S centi-ohms -> lBase -> lStep -> L centi-metres -> d centi-mm.
 * Chips 1-3 use l_k = lBase + k lStep with R_k = round1(S l_k/(100 - l_k));
 * the true null follows the engaged dial, and chips 4-6 mirror them interchanged
 * with R reversed and null = 100 - l_true exactly.
 */
export function generateBridgeSpec(seed: number, mode: ExamMode): BridgeSpec {
  if (mode !== 'exam') return LEARN_BRIDGE;
  const rng = mulberry32(seed || 1);
  const sCenti = randomInt(rng, 90, 210);
  const lBase = randomInt(rng, 40, 50);
  const lStep = pickOne(rng, BRIDGE_L_STEP_CHOICES);
  const lCenti = randomInt(rng, 60, 100);
  const dCenti = randomInt(rng, 28, 48);
  const sOhms = sCenti / 10;
  const targets = [lBase, lBase + lStep, lBase + 2 * lStep];
  const dials = targets.map((lk) =>
    clampBridgeRBoxOhms((sOhms * lk) / (100 - lk)),
  );
  return buildBridgeSpec(sOhms, lCenti / 100, dCenti / 100, targets, dials);
}

function buildPotSpec(
  cellEmfV: number,
  internalOhms: number,
  rValues: readonly number[],
): PotSpec {
  const gradientVPerCm = potGradientVPerCm(MB_EMF_V, MB_WIRE_CM);
  const openNullCm = tidy(potNullCm(cellEmfV, gradientVPerCm));
  const chips: PotChip[] = rValues.map((rBoxOhms, index) => ({
    chip: index + 1,
    rBoxOhms,
    nullCm: tidy(
      potNullCm(
        potSecondaryV(cellEmfV, internalOhms, rBoxOhms, true),
        gradientVPerCm,
      ),
    ),
  }));
  return {
    driverEmfV: MB_EMF_V,
    cellEmfV,
    internalOhms,
    gradientVPerCm,
    openNullCm,
    chips,
  };
}

/** Guided benchmark: eps = 1.20 V, r = 5.0 ohm -> l0 = 60.0 cm, k = 0.0200 V/cm. */
export const LEARN_POT: PotSpec = buildPotSpec(1.2, 5, [5, 10, 15, 20, 25, 35]);

/**
 * Deterministic seeded exam potentiometer. Fixed RNG call order:
 *   cell EMF centi-volts -> r deci-ohms -> R step -> R base.
 * eps in [0.80, 1.40] V (l0 on the 0.5 cm grid in [40, 70] cm), r in [1.0, 6.0] ohm,
 * R_k = rBase + k rStep (whole ohms ascending in [5, 75]); l_k = l0 R_k/(R_k + r).
 */
export function generatePotSpec(seed: number, mode: ExamMode): PotSpec {
  if (mode !== 'exam') return LEARN_POT;
  const rng = mulberry32(seed || 1);
  const eCenti = randomInt(rng, 80, 140);
  const rDeci = randomInt(rng, 10, 60);
  const rStep = pickOne(rng, POT_R_STEP_CHOICES);
  const rBase = randomInt(rng, 5, 25);
  const rValues: number[] = [];
  for (let k = 0; k < TRIAL_COUNT; k += 1) {
    rValues.push(clampPotRBoxOhms(rBase + k * rStep));
  }
  return buildPotSpec(eCenti / 100, rDeci / 10, rValues);
}

/* ========================================================================== */
/* Seeded mess-up streams (dormant — clean bench locked permanently)           */
/* ========================================================================== */

/** Deterministic signed galvanometer zero error in +/-[1, 2] div when enabled, 0 when OFF. */
export function computeZeroErrorDiv(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ MB_ZERO_XOR) >>> 0);
  const magnitude = randomInt(rng, 1, 2);
  const sign = rng() < 0.5 ? -1 : 1;
  return sign * magnitude;
}

/** Initial eye-level angle offset (non-zero when parallaxOffset is ON, 0 when OFF). */
export function initialParallaxDeg(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ MB_PARALLAX_XOR) >>> 0);
  const magnitude = randomInt(rng, 10, 16);
  return rng() < 0.5 ? -magnitude : magnitude;
}

/** Clamps eye-level parallax angle into [-20, +20] degrees. */
export function clampParallaxDeg(angleDeg: number): number {
  if (!Number.isFinite(angleDeg)) return 0;
  const clamped = Math.min(MAX_PARALLAX_DEG, Math.max(-MAX_PARALLAX_DEG, Math.round(angleDeg)));
  return clamped === 0 ? 0 : clamped;
}

/** Whole-division needle shift from parallax: +/-round(|deg|/10) LC, max +/-2 div. */
export function parallaxShiftDiv(angleDeg: number): number {
  const clamped = clampParallaxDeg(angleDeg);
  if (clamped === 0) return 0;
  const steps = Math.min(2, Math.round(Math.abs(clamped) / 10));
  if (steps === 0) return 0;
  return clamped < 0 ? -steps : steps;
}

/* ========================================================================== */
/* Parsing (self-contained local copies of the house parser pattern)           */
/* ========================================================================== */

export type MetreBridgeUnit = 'Ω' | 'V' | 'cm';

/** Parses a typed resistance / potential / length cell into ohms / volts / centimetres. */
export function parseReadingInUnit(raw: string, expected: MetreBridgeUnit): number | null {
  if (typeof raw !== 'string') return null;
  const parsed = parseMeasurement(raw);
  if (!parsed) return null;
  if (parsed.unit === null) {
    return parsed.unknownUnit ? null : parsed.value;
  }
  return convertUnit(parsed.value, parsed.unit, expected);
}

/** Parses a galvanometer resting-zero / zero-error entry in divisions ("0", "+1 div"). */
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

/** Area input carries a fixed mm² label; tolerate a typed trailing unit as well. */
export function parseAreaMm2Input(raw: string): number | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/\u2212/g, '-');
  if (!cleaned) return null;
  const stripped = cleaned.replace(/\s*mm(?:\^?2|²)\s*$/i, '').trim();
  if (!stripped) return null;
  const value = Number(stripped);
  return Number.isFinite(value) ? value : null;
}

const SCI_NUMBER_PATTERN = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/;

export interface ParsedResistivity {
  valueOhmM: number | null;
  unitOk: boolean;
}

/**
 * Parses a resistivity answer. Accepts the fixed Ω·m label, the aliases
 * Ω·m / Ω m / ohm m / ohm-m plus Ω·cm / Ω cm / ohm cm / ohm-cm (x10^-2),
 * and scientific-notation numbers like 1.70e-6. A bare number is read as Ω·m.
 */
export function parseResistivityInput(raw: string): ParsedResistivity {
  const text = typeof raw === 'string' ? raw.trim().replace(/\u2212/g, '-') : '';
  if (!text) return { valueOhmM: null, unitOk: false };
  const match = SCI_NUMBER_PATTERN.exec(text);
  if (!match) return { valueOhmM: null, unitOk: false };
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return { valueOhmM: null, unitOk: false };
  const tail = (match[2] ?? '').trim();
  if (tail === '') return { valueOhmM: tidy(numeric), unitOk: true };
  const compact = tail
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[·•-]/g, '');
  if (compact === 'ωm' || compact === 'ohmm') {
    return { valueOhmM: tidy(numeric), unitOk: true };
  }
  if (compact === 'ωcm' || compact === 'ohmcm') {
    return { valueOhmM: tidy(numeric * 1e-2), unitOk: true };
  }
  return { valueOhmM: null, unitOk: false };
}

/** Appends the selected resistivity unit when the typed answer carries no unit of its own. */
export function composeResistivityInput(raw: string, unit: 'Ω·m' | 'Ω·cm'): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return '';
  const parsed = parseMeasurement(trimmed);
  if (parsed && parsed.unitRaw) return trimmed;
  return trimmed + ' ' + unit;
}

/** Parses the potential-gradient cell against its fixed V/cm label (bare number allowed). */
export function parseGradientInput(raw: string): number | null {
  const text = typeof raw === 'string' ? raw.trim().replace(/\u2212/g, '-') : '';
  if (!text) return null;
  const match = SCI_NUMBER_PATTERN.exec(text);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return null;
  const tail = (match[2] ?? '').trim();
  if (tail === '') return numeric;
  const compact = tail.toLowerCase().replace(/\s+/g, '').replace(/[·•]/g, '');
  if (
    compact === 'v/cm' ||
    compact === 'vcm' ||
    compact === 'volt/cm' ||
    compact === 'volts/cm' ||
    compact === 'vcm-1' ||
    compact === 'vcm⁻¹'
  ) {
    return numeric;
  }
  return null;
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

export const BRIDGE_OPTION_IDS = [
  'bridge-correct',
  'bridge-gaps-series',
  'bridge-galv-across',
] as const;
export type BridgeOptionId = (typeof BRIDGE_OPTION_IDS)[number];

/** Seeded display order of the 3 bridge circuit-verify mini diagrams. */
export function bridgeOptionOrder(seed: number): BridgeOptionId[] {
  const rng = mulberry32((seed ^ BRIDGE_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, BRIDGE_OPTION_IDS);
}

export const POT_OPTION_IDS = [
  'pot-correct',
  'pot-given-primary',
  'pot-galv-primary',
] as const;
export type PotOptionId = (typeof POT_OPTION_IDS)[number];

/** Seeded display order of the 3 potentiometer circuit-verify mini diagrams. */
export function potOptionOrder(seed: number): PotOptionId[] {
  const rng = mulberry32((seed ^ POT_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, POT_OPTION_IDS);
}

/* ========================================================================== */
/* Viva pools                                                                  */
/* ========================================================================== */

export interface MetreBridgeVivaPrompt {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

export const BRIDGE_VIVA_POOL: readonly MetreBridgeVivaPrompt[] = [
  {
    id: 'mb-v1',
    question: 'At the balance point the galvanometer shows no deflection because',
    options: [
      'the potential at the jockey equals the potential at the gap junction — the Wheatstone condition R/S = l/(100 − l)',
      'no current flows in the battery circuit',
      'the wire carries no current',
      'the jockey short-circuits the wire',
    ],
    correctIndex: 0,
    explanation:
      'At balance the jockey point and the middle strip (gap junction) sit at the same potential, so no current flows through the galvanometer; that is the Wheatstone condition R / S = l / (100 − l).',
  },
  {
    id: 'mb-v2',
    question:
      'R = 10.0 Ω sits in the left gap and the balance point is 40.0 cm from the zero end. The unknown resistance in the right gap is',
    options: ['15 Ω', '6.67 Ω', '25 Ω', '4 Ω'],
    correctIndex: 0,
    explanation: 'S = R(100 − l)/l = 10.0 × 60.0 / 40.0 = 15 Ω.',
  },
  {
    id: 'mb-v3',
    question: 'Why are R and the unknown interchanged between the gaps after the first balance?',
    options: [
      'the balance should move to exactly 100 − l if the wire and its contacts are ideal; any shift exposes end and contact resistance',
      'to double the current through the wire',
      'to protect the galvanometer',
      'because the battery must be reversed',
    ],
    correctIndex: 0,
    explanation:
      'With ideal end contacts the interchange moves the balance to exactly 100 − l; a shift away from that value reveals end and contact resistance at the copper-strip joints.',
  },
  {
    id: 'mb-v4',
    question: 'Why is the balance point best kept near the middle of the wire?',
    options: [
      'the percentage error in reading l is smallest there, so S = R(100 − l)/l comes out most accurate',
      'the wire heats up near the ends',
      'the galvanometer is more sensitive there',
      'the battery EMF drops near the ends',
    ],
    correctIndex: 0,
    explanation:
      'Near the middle of the wire the fractional error in reading l is least, so S = R(100 − l)/l comes out most accurate — choose a box R close to the expected S.',
  },
];

export const POT_VIVA_POOL: readonly MetreBridgeVivaPrompt[] = [
  {
    id: 'pot-v1',
    question: 'A potentiometer measures an EMF accurately, unlike a voltmeter, because',
    options: [
      'at balance it draws no current from the cell, so it compares the full EMF instead of the terminal voltage',
      'its wire has zero resistance',
      'the driver cell is always stronger',
      'the jockey adds a large resistance',
    ],
    correctIndex: 0,
    explanation:
      'At balance no current is drawn from the cell, so the potentiometer compares the full EMF; a voltmeter always draws some current and reads only the terminal voltage.',
  },
  {
    id: 'pot-v2',
    question:
      'The open-circuit balance is l₀ = 60.0 cm; with R = 10 Ω across the cell the balance falls to l = 40.0 cm. The internal resistance is',
    options: ['5 Ω', '15 Ω', '3.3 Ω', '2.5 Ω'],
    correctIndex: 0,
    explanation: 'r = R(l₀ − l)/l = 10 × (60 − 40)/40 = 5 Ω.',
  },
  {
    id: 'pot-v3',
    question: 'If the driver EMF were smaller than the EMF of the given cell,',
    options: [
      "no balance would be found anywhere on the wire — the whole wire's drop k × 100 never reaches the cell's EMF",
      'the balance would simply sit at the left end',
      'the internal resistance would come out negative',
      'the driver cell would overheat',
    ],
    correctIndex: 0,
    explanation:
      'The driver sets the gradient k = E_driver/100; the balance needs k l = ε on the wire, so the driver EMF must exceed the given cell EMF or no balance exists.',
  },
  {
    id: 'pot-v4',
    question: 'Why must the primary circuit stay untouched between the l₀ and l readings?',
    options: [
      'r = R(l₀ − l)/l assumes both balances use the same potential gradient k; a drifting driver current breaks the ratio',
      'the galvanometer needs a steady current',
      'the jockey would wear the wire',
      'the cell EMF changes with the gradient',
    ],
    correctIndex: 0,
    explanation:
      'Both balances share the gradient k = E_driver/100; any drift in the primary current changes k and breaks r = R(l₀ − l)/l.',
  },
];

function pickShuffledPrompt(
  pool: readonly MetreBridgeVivaPrompt[],
  salt: number,
  seed: number,
): MetreBridgeVivaPrompt {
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

/** Deterministic seeded bridge viva pick + option shuffle (correctIndex follows the shuffle). */
export function pickBridgeViva(seed: number): MetreBridgeVivaPrompt {
  return pickShuffledPrompt(BRIDGE_VIVA_POOL, BRIDGE_VIVA_XOR, seed);
}

/** Deterministic seeded potentiometer viva pick + option shuffle. */
export function pickPotViva(seed: number): MetreBridgeVivaPrompt {
  return pickShuffledPrompt(POT_VIVA_POOL, POT_VIVA_XOR, seed);
}

/* ========================================================================== */
/* 18-mark DHSE grading — Bridge                                               */
/* ========================================================================== */

export interface BridgeFormulaChecks {
  wheatstoneBalance: boolean;
  sFormula: boolean;
  resistivityFormulas: boolean;
  interchangeRule: boolean;
}

export interface BridgeAttemptRow {
  /** Trial chip (1..6) active when the row was logged. */
  trialSlot: number;
  /** Known resistance R (Ω), catalog observationSchema key `resistance`. */
  resistanceRaw: string;
  /** Balancing length l (cm) measured from the zero (left) end, key `length`. */
  lengthRaw: string;
  /** Unknown resistance S (Ω), key `unknown`. */
  unknownRaw: string;
}

export interface BridgeRowTruth {
  rBoxOhms: number;
  nullCm: number;
  gapOrder: BridgeGapOrder;
}

export interface BridgeRowVerdict {
  trialSlot: number;
  reused: boolean;
  gapOk: boolean;
  resistanceOk: boolean;
  lengthOk: boolean;
  unknownOk: boolean;
  ok: boolean;
}

export interface BridgeAttemptInput {
  spec: BridgeSpec;
  trueZeroErrorDiv: number;
  formulaFlags: BridgeFormulaChecks;
  circuitVerified: boolean;
  /** Signed galvanometer resting-zero typed by the student, in divisions (null when blank). */
  enteredZeroErrorDiv: number | null;
  rows: readonly BridgeAttemptRow[];
  /** Per-row live truth captured at the instant of logging (same order as rows). */
  truths: readonly BridgeRowTruth[];
  /** Mean resistance S with its ohm unit, e.g. "15.00 Ω". */
  meanS: string;
  /** Area A = πd²/4 against the fixed mm² label, e.g. "0.0908". */
  areaMm2: string;
  /** Resistivity ρ against the fixed Ω·m label (Ω·cm aliases accepted), e.g. "1.70e-6 Ω·m". */
  resistivity: string;
  vivaCorrect: boolean;
}

export interface BridgeGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: BridgeRowVerdict[];
  trueValues: {
    sOhms: number;
    areaMm2: number;
    resistivityOhmM: number;
  };
}

const UNIT_ERROR_STATUSES = new Set(['missing-unit', 'unsupported-unit', 'unit-mismatch']);

/**
 * Grades a full metre-bridge attempt against the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (Wheatstone 1 + S formula 1 + area/resistivity 2 + interchange 1)
 *   - Apparatus Setup: 2 (correct circuit 1 + resting zero within ±1 div 1)
 *   - Performance & Observations: 6 (1 per chip: R ±0.1 Ω, l ±0.1 cm, S cell ±5%,
 *     gap order matches the chip)
 *   - Calculation & Result with SI Unit: 4 (mean S ±2% 1 + area ±2% 1 + resistivity ±5% 1 + unit mark 1)
 *   - Viva: 1
 */
export function gradeBridgeAttempt(input: BridgeAttemptInput): BridgeGradeResult {
  const notes: string[] = [];
  const spec = input.spec;

  // 1. Formula & Principle (5 marks)
  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.wheatstoneBalance === true ? 1 : 0) +
    (flags && flags.sFormula === true ? 1 : 0) +
    (flags && flags.resistivityFormulas === true ? 2 : 0) +
    (flags && flags.interchangeRule === true ? 1 : 0);

  // 2. Apparatus Setup (2 marks)
  let setupMarks = input.circuitVerified === true ? 1 : 0;
  const enteredZe =
    typeof input.enteredZeroErrorDiv === 'number' && Number.isFinite(input.enteredZeroErrorDiv)
      ? input.enteredZeroErrorDiv
      : null;
  const trueZero = Number.isFinite(input.trueZeroErrorDiv) ? input.trueZeroErrorDiv : 0;
  const zeOk = enteredZe !== null && Math.abs(enteredZe - trueZero) <= GALV_LC_DIV + 1e-9;
  if (zeOk) setupMarks += 1;

  // 3. Performance & Observations (6 marks — 1 per chip, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  let gapMismatch = false;
  const usedSlots = new Set<number>();
  const rowResults: BridgeRowVerdict[] = [];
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
        gapOk: false,
        resistanceOk: false,
        lengthOk: false,
        unknownOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);

    const chip = spec.chips[slot - 1];
    const truth = truths[index];
    const truthR = truth && Number.isFinite(truth.rBoxOhms) ? truth.rBoxOhms : null;
    const truthL = truth && Number.isFinite(truth.nullCm) ? truth.nullCm : null;
    const truthOrder: BridgeGapOrder | null =
      truth && (truth.gapOrder === 'normal' || truth.gapOrder === 'interchanged')
        ? truth.gapOrder
        : null;

    const parsedR = parseReadingInUnit(row.resistanceRaw, 'Ω');
    const parsedL = parseReadingInUnit(row.lengthRaw, 'cm');
    const parsedS = parseReadingInUnit(row.unknownRaw, 'Ω');

    const gapOk = Boolean(chip && truthOrder && truthOrder === chip.gapOrder);
    const resistanceOk =
      parsedR !== null && truthR !== null && Math.abs(parsedR - truthR) <= BRIDGE_R_LC_OHMS + 1e-9;
    const lengthOk =
      parsedL !== null && truthL !== null && Math.abs(parsedL - truthL) <= BRIDGE_L_LC_CM + 1e-9;
    const expectedS =
      parsedR !== null && parsedL !== null && truthOrder !== null
        ? unknownFromReadings(parsedR, parsedL, truthOrder)
        : 0;
    const unknownOk =
      parsedS !== null &&
      expectedS > 0 &&
      Math.abs(parsedS - expectedS) <= 0.05 * Math.abs(expectedS) + 1e-12;
    const ok = gapOk && resistanceOk && lengthOk && unknownOk;
    if (ok) performanceMarks += 1;
    if (!gapOk) gapMismatch = true;
    rowResults.push({
      trialSlot: slot,
      reused: false,
      gapOk,
      resistanceOk,
      lengthOk,
      unknownOk,
      ok,
    });
  });
  if (reusedSlot) notes.push('trial_slot_reused');
  if (gapMismatch) notes.push('gap_order_mismatch');

  // 4. Calculation & Result with SI Unit (4 marks)
  const trueS = spec.sOhms;
  const trueA = crossSectionAreaMm2(spec.diameterMm);
  const trueRho = resistivityOhmM(spec.sOhms, spec.diameterMm, spec.lengthM);

  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyResultEntered = false;

  // Mean S (unit Ω, ±2%)
  {
    const trimmed = typeof input.meanS === 'string' ? input.meanS.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const check = checkMeasurement(trimmed, {
        value: trueS,
        unit: 'Ω',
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

  // Area of cross-section (fixed mm² label, graded in-engine, ±2%)
  {
    const trimmed = typeof input.areaMm2 === 'string' ? input.areaMm2.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const entered = parseAreaMm2Input(trimmed);
      if (entered === null) {
        allUnitsValid = false;
      } else if (Math.abs(entered - trueA) <= 0.02 * trueA + 1e-9) {
        calcMarks += 1;
      }
    }
  }

  // Resistivity (fixed Ω·m label; Ω·cm aliases converted, ±5%)
  {
    const trimmed = typeof input.resistivity === 'string' ? input.resistivity.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parseResistivityInput(trimmed);
      if (!parsed.unitOk) {
        allUnitsValid = false;
        missingAnyUnit = true;
      } else if (parsed.valueOhmM === null) {
        allUnitsValid = false;
      } else if (Math.abs(parsed.valueOhmM - trueRho) <= 0.05 * trueRho + 1e-15) {
        calcMarks += 1;
      }
    }
  }

  if (missingAnyUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) {
    calcMarks += 1;
  }

  // 5. Viva (1 mark)
  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Circuit verified and the galvanometer resting zero is within ±1 division.'
      : !input.circuitVerified && !zeOk
        ? 'Tap the correct metre-bridge circuit and record the galvanometer resting zero.'
        : !input.circuitVerified
          ? 'Resting zero matches; tap the circuit with R in the left gap, the given wire in the right gap and the galvanometer from jockey to middle strip.'
          : 'Circuit verified; re-check the galvanometer resting zero with the plug key open.';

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
          ? 'All Wheatstone, S, resistivity and interchange formulas confirmed.'
          : 'Confirm all governing formulas and the interchange rule to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows match R within ±0.1 Ω, l within ±0.1 cm, consistent S and the right gap order.'
          : performanceMarks + ' of 6 trial rows matched the dials within ±0.1 LC with the right gap order.',
      calculation:
        calcMarks === 4
          ? 'Mean S, area of cross-section and resistivity all within tolerance with valid units.'
          : missingAnyUnit
            ? 'Check units (Ω for mean S, fixed mm² for area, Ω·m or Ω·cm for resistivity) and re-verify the substitutions.'
            : 'Check mean S (±2%), A = πd²/4 (±2%) and ρ = Sπd²/(4L) (±5%).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: {
      sOhms: trueS,
      areaMm2: trueA,
      resistivityOhmM: trueRho,
    },
  };
}

/* ========================================================================== */
/* 18-mark DHSE grading — Potentiometer                                        */
/* ========================================================================== */

export interface PotFormulaChecks {
  emfBalance: boolean;
  terminalV: boolean;
  internalR: boolean;
  gradient: boolean;
  noCurrentPrinciple: boolean;
}

export interface PotAttemptRow {
  /** Trial chip (1..6) active when the row was logged. */
  trialSlot: number;
  /** Shunt resistance R (Ω), catalog key `resistance`. */
  resistanceRaw: string;
  /** Balancing length (open circuit) l₀ (cm), key `l0`. */
  l0Raw: string;
  /** Balancing length (closed circuit) l (cm), key `l`. */
  lRaw: string;
  /** Internal resistance r (Ω), key `internal`. */
  internalRaw: string;
}

export interface PotRowTruth {
  rBoxOhms: number;
  l0Cm: number;
  lCm: number;
  shuntClosed: boolean;
}

export interface PotRowVerdict {
  trialSlot: number;
  reused: boolean;
  resistanceOk: boolean;
  l0Ok: boolean;
  lOk: boolean;
  internalOk: boolean;
  shuntClosedOk: boolean;
  ok: boolean;
}

export interface PotAttemptInput {
  spec: PotSpec;
  trueZeroErrorDiv: number;
  formulaFlags: PotFormulaChecks;
  circuitVerified: boolean;
  /** Signed galvanometer resting-zero typed by the student, in divisions (null when blank). */
  enteredZeroErrorDiv: number | null;
  rows: readonly PotAttemptRow[];
  /** Per-row live truth captured at the instant of logging (same order as rows). */
  truths: readonly PotRowTruth[];
  /** Mean internal resistance r with its ohm unit, e.g. "5.00 Ω". */
  meanR: string;
  /** Potential gradient k against the fixed V/cm label, e.g. "0.0200". */
  gradient: string;
  /** Cell EMF ε = k l₀ with its volt unit, e.g. "1.20 V". */
  cellEmf: string;
  vivaCorrect: boolean;
}

export interface PotGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: PotRowVerdict[];
  trueValues: {
    internalOhms: number;
    gradientVPerCm: number;
    cellEmfV: number;
    openNullCm: number;
  };
}

/**
 * Grades a full potentiometer attempt against the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (ε = k l₀, V = k l, r formula, gradient, no-current principle)
 *   - Apparatus Setup: 2 (correct circuit 1 + resting zero within ±1 div 1)
 *   - Performance & Observations: 6 (1 per chip: R ±1 Ω, l₀ ±0.1 cm, l ±0.1 cm, r cell ±5%,
 *     shunt key K closed at logging)
 *   - Calculation & Result with SI Unit: 4 (mean r ±2% 1 + gradient ±5% 1 + EMF ±5% 1 + unit mark 1)
 *   - Viva: 1
 */
export function gradePotAttempt(input: PotAttemptInput): PotGradeResult {
  const notes: string[] = [];
  const spec = input.spec;

  // 1. Formula & Principle (5 marks)
  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.emfBalance === true ? 1 : 0) +
    (flags && flags.terminalV === true ? 1 : 0) +
    (flags && flags.internalR === true ? 1 : 0) +
    (flags && flags.gradient === true ? 1 : 0) +
    (flags && flags.noCurrentPrinciple === true ? 1 : 0);

  // 2. Apparatus Setup (2 marks)
  let setupMarks = input.circuitVerified === true ? 1 : 0;
  const enteredZe =
    typeof input.enteredZeroErrorDiv === 'number' && Number.isFinite(input.enteredZeroErrorDiv)
      ? input.enteredZeroErrorDiv
      : null;
  const trueZero = Number.isFinite(input.trueZeroErrorDiv) ? input.trueZeroErrorDiv : 0;
  const zeOk = enteredZe !== null && Math.abs(enteredZe - trueZero) <= GALV_LC_DIV + 1e-9;
  if (zeOk) setupMarks += 1;

  // 3. Performance & Observations (6 marks — 1 per chip, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  let shuntKeyOpen = false;
  const usedSlots = new Set<number>();
  const rowResults: PotRowVerdict[] = [];
  const rows = Array.isArray(input.rows) ? input.rows : [];
  const truths = Array.isArray(input.truths) ? input.truths : [];
  const trueK = Number.isFinite(spec.gradientVPerCm)
    ? spec.gradientVPerCm
    : potGradientVPerCm(spec.driverEmfV, MB_WIRE_CM);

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
        resistanceOk: false,
        l0Ok: false,
        lOk: false,
        internalOk: false,
        shuntClosedOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);

    const truth = truths[index];
    const truthR = truth && Number.isFinite(truth.rBoxOhms) ? truth.rBoxOhms : null;
    const truthL0 =
      truth && Number.isFinite(truth.l0Cm) ? truth.l0Cm : spec.openNullCm;
    const truthL = truth && Number.isFinite(truth.lCm) ? truth.lCm : null;
    const shuntClosedOk = Boolean(truth && truth.shuntClosed === true);

    const parsedR = parseReadingInUnit(row.resistanceRaw, 'Ω');
    const parsedL0 = parseReadingInUnit(row.l0Raw, 'cm');
    const parsedL = parseReadingInUnit(row.lRaw, 'cm');
    const parsedInternal = parseReadingInUnit(row.internalRaw, 'Ω');

    const resistanceOk =
      parsedR !== null && truthR !== null && Math.abs(parsedR - truthR) <= POT_R_LC_OHMS + 1e-9;
    const l0Ok =
      parsedL0 !== null && Math.abs(parsedL0 - truthL0) <= POT_L_LC_CM + 1e-9;
    const lOk =
      parsedL !== null && truthL !== null && Math.abs(parsedL - truthL) <= POT_L_LC_CM + 1e-9;
    const expectedInternal =
      parsedR !== null && parsedL0 !== null && parsedL !== null && parsedL > 0
        ? internalFromReadings(parsedR, parsedL0, parsedL)
        : 0;
    const internalOk =
      parsedInternal !== null &&
      expectedInternal > 0 &&
      Math.abs(parsedInternal - expectedInternal) <= 0.05 * Math.abs(expectedInternal) + 1e-12;
    const ok = resistanceOk && l0Ok && lOk && internalOk && shuntClosedOk;
    if (ok) performanceMarks += 1;
    if (!shuntClosedOk) shuntKeyOpen = true;
    rowResults.push({
      trialSlot: slot,
      reused: false,
      resistanceOk,
      l0Ok,
      lOk,
      internalOk,
      shuntClosedOk,
      ok,
    });
  });
  if (reusedSlot) notes.push('trial_slot_reused');
  if (shuntKeyOpen) notes.push('shunt_key_open');

  // 4. Calculation & Result with SI Unit (4 marks)
  const trueR = spec.internalOhms;
  const trueEmf = spec.cellEmfV;

  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyResultEntered = false;

  // Mean internal resistance r (unit Ω, ±2%)
  {
    const trimmed = typeof input.meanR === 'string' ? input.meanR.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const check = checkMeasurement(trimmed, {
        value: trueR,
        unit: 'Ω',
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

  // Potential gradient k (fixed V/cm label, ±5%)
  {
    const trimmed = typeof input.gradient === 'string' ? input.gradient.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parseGradientInput(trimmed);
      if (parsed === null) {
        allUnitsValid = false;
      } else if (Math.abs(parsed - trueK) <= 0.05 * Math.abs(trueK) + 1e-9) {
        calcMarks += 1;
      }
    }
  }

  // Cell EMF ε = k l₀ (unit V, ±5%, computed from the student's own l₀ cells)
  {
    const trimmed = typeof input.cellEmf === 'string' ? input.cellEmf.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      let studentL0: number | null = null;
      for (const row of rows) {
        if (!row) continue;
        const parsed = parseReadingInUnit(row.l0Raw, 'cm');
        if (parsed !== null && parsed > 0) {
          studentL0 = parsed;
          break;
        }
      }
      const refL0 = studentL0 !== null ? studentL0 : spec.openNullCm;
      const expectedEmf = Number.isFinite(refL0) && refL0 > 0 ? tidy(trueK * refL0) : trueEmf;
      const check = checkMeasurement(trimmed, {
        value: expectedEmf,
        unit: 'V',
        relativeTolerance: 0.05,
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
  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Circuit verified and the galvanometer resting zero is within ±1 division.'
      : !input.circuitVerified && !zeOk
        ? 'Tap the correct potentiometer circuit and record the galvanometer resting zero.'
        : !input.circuitVerified
          ? 'Resting zero matches; tap the circuit with the driver in the primary and the given cell + galvanometer + jockey in the secondary.'
          : 'Circuit verified; re-check the galvanometer resting zero with the driver key open.';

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
          ? 'All potentiometer formulas and the no-current principle confirmed.'
          : 'Confirm the ε, V, r, k formulas and the no-current principle to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows match R within ±1 Ω, l₀ and l within ±0.1 cm, consistent r and key K closed.'
          : performanceMarks + ' of 6 trial rows matched the dials with key K closed and consistent r.',
      calculation:
        calcMarks === 4
          ? 'Mean r, potential gradient k and cell EMF ε all within tolerance with valid units.'
          : missingAnyUnit
            ? 'Check units (Ω for mean r, fixed V/cm for k, V for ε) and re-verify the substitutions.'
            : 'Check mean r (±2%), k = ε/l₀ (±5%) and ε = k l₀ (±5%).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: {
      internalOhms: trueR,
      gradientVPerCm: trueK,
      cellEmfV: trueEmf,
      openNullCm: spec.openNullCm,
    },
  };
}

/* ========================================================================== */
/* Zero-blue audit                                                             */
/* ========================================================================== */

const MB_ENGINE_HEXES = [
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
] as const;

/** Every hex colour literal owned by the Metre Bridge engine module (audited for zero blue). */
export function listMetreBridgeHexes(): string[] {
  return [...MB_ENGINE_HEXES];
}
