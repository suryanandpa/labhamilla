/**
 * Pure Circuit Bench physics & 18-mark Ohm's-law grading engine (MIT License).
 *
 * Zero React imports, zero unseeded randomness, zero float drift:
 *   - A 2 V accumulator drives a series circuit: battery -> plug key -> ammeter -> rheostat -> wire.
 *   - Ammeter (series): 0-100 mA dial, LC = 2 mA. Voltmeter (parallel across the wire): 0-3 V, LC = 0.05 V.
 *   - Displayed-reading convention (same as the other meter rigs):
 *       displayedI = trueI + zeroErrorMa + parallaxShiftMa(deg)
 *       displayedV = trueV + parallaxShiftV(deg)
 *       corrected  = displayed - zeroError
 *   - V = IR at constant temperature; a V-I straight line through the origin has slope R.
 *   - A = pi d^2 / 4 (mm^2); rho = R A / L in ohm-metre.
 */
import type { ExamMode } from '@/types';
import type { RubricBreakdown } from '@/types/rubric';
import { gradePhysicsAttempt } from '@/utils/rubricGrader';
import { mulberry32, pickOne, randomInt } from '@/utils/seededRandom';
import { checkMeasurement, convertUnit, parseMeasurement } from '@/utils/unitChecker';

export const EMF_V = 2.0;
export const RHEOSTAT_MAX_OHMS = 95;
export const AMMETER_MAX_MA = 100;
export const AMMETER_LC_MA = 2;
export const VOLTMETER_MAX_V = 3;
export const VOLTMETER_LC_V = 0.05;
export const MAX_PARALLAX_DEG = 20;
export const TRIAL_COUNT = 6;

/** Independent PRNG streams (XOR salts) for the seeded mess-ups, viva and option order. */
export const ZERO_ERROR_XOR = 0x6f686d73;
export const PARALLAX_XOR = 0x70617278;
export const VIVA_XOR = 0x76697661;
export const CIRCUIT_ORDER_XOR = 0x63697263;

const CURRENT_STEPS_MA = [10, 12, 15] as const;
const LEARN_CURRENTS_MA = [20, 30, 40, 60, 80, 100] as const;

function tidy(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value === 0) return 0;
  return Number(value.toPrecision(12));
}

export interface CircuitTrial {
  /** 1-based trial number (matches the Trial 1..6 chip). */
  trial: number;
  rheostatOhms: number;
  currentA: number;
  voltageV: number;
}

export interface CircuitWire {
  resistanceOhms: number;
  lengthM: number;
  diameterMm: number;
  trials: readonly CircuitTrial[];
}

/* -------------------------------- Core math ------------------------------- */

/** Series current with an ideal ammeter: I = EMF / (R + rheostatOhms). */
export function currentAtA(rheostatOhms: number, resistanceOhms: number): number {
  if (!Number.isFinite(rheostatOhms) || !Number.isFinite(resistanceOhms)) return 0;
  const total = resistanceOhms + rheostatOhms;
  if (!Number.isFinite(total) || total <= 0) return 0;
  const current = EMF_V / total;
  return Number.isFinite(current) ? tidy(current) : 0;
}

/** Voltmeter reading across the wire: V = I R. */
export function voltageAcrossWire(currentA: number, resistanceOhms: number): number {
  if (!Number.isFinite(currentA) || !Number.isFinite(resistanceOhms)) return 0;
  return tidy(currentA * resistanceOhms);
}

/** Lower rheostat stop that keeps the series current at or below the 100 mA ammeter range. */
export function rheostatFloorOhms(resistanceOhms: number): number {
  if (!Number.isFinite(resistanceOhms)) return 0;
  return Math.max(0, EMF_V / (AMMETER_MAX_MA / 1000) - resistanceOhms);
}

/** Clamps a requested rheostat resistance into [max(0, 20 - R), 95] ohms. */
export function clampRheostatOhms(requested: number, resistanceOhms: number): number {
  const floor = Math.min(RHEOSTAT_MAX_OHMS, Math.max(0, rheostatFloorOhms(resistanceOhms)));
  const safeRequested = Number.isFinite(requested) ? requested : floor;
  const clamped = Math.min(RHEOSTAT_MAX_OHMS, Math.max(floor, safeRequested));
  return clamped === 0 ? 0 : clamped;
}

/** Area of cross-section of a wire of diameter d (mm): A = pi d^2 / 4 (mm^2). */
export function crossSectionAreaMm2(diameterMm: number): number {
  if (!Number.isFinite(diameterMm) || diameterMm <= 0) return 0;
  return (Math.PI * diameterMm * diameterMm) / 4;
}

/** Resistivity rho = R A / L in ohm-metre (A in m^2, L in m). Degenerate inputs -> 0. */
export function resistivityOhmM(
  resistanceOhms: number,
  diameterMm: number,
  lengthM: number,
): number {
  if (
    !Number.isFinite(resistanceOhms) ||
    !Number.isFinite(diameterMm) ||
    !Number.isFinite(lengthM)
  ) {
    return 0;
  }
  if (diameterMm <= 0 || lengthM <= 0 || resistanceOhms < 0) return 0;
  const areaM2 = (Math.PI * diameterMm * diameterMm * 1e-6) / 4;
  const rho = (resistanceOhms * areaM2) / lengthM;
  return Number.isFinite(rho) ? rho : 0;
}

/* ----------------------------- Trial tables ------------------------------- */

function makeTrial(trial: number, currentMa: number, resistanceOhms: number): CircuitTrial {
  const currentA = tidy(currentMa / 1000);
  return {
    trial,
    currentA,
    voltageV: voltageAcrossWire(currentA, resistanceOhms),
    rheostatOhms: tidy(EMF_V / (currentMa / 1000) - resistanceOhms),
  };
}

/** Guided benchmark: R = 10.00 ohms, L = 0.80 m, d = 0.34 mm (classic DHSE table). */
export const LEARN_WIRE: CircuitWire = {
  resistanceOhms: 10,
  lengthM: 0.8,
  diameterMm: 0.34,
  trials: LEARN_CURRENTS_MA.map((currentMa, index) => makeTrial(index + 1, currentMa, 10)),
};

/**
 * Deterministic seeded exam wire. RNG call order is fixed:
 *   R centi-ohms -> L centi-metres -> d centi-mm -> step -> start -> 6 trial currents.
 */
export function generateExamWire(seed: number): CircuitWire {
  const rng = mulberry32(seed || 1);
  const rCenti = randomInt(rng, 600, 1400);
  const lCenti = randomInt(rng, 60, 100);
  const dCenti = randomInt(rng, 28, 48);
  const stepMa = pickOne(rng, CURRENT_STEPS_MA);
  const startMa = randomInt(rng, 20, 100 - 5 * stepMa);
  const resistanceOhms = rCenti / 100;
  const lengthM = lCenti / 100;
  const diameterMm = dCenti / 100;
  const trials: CircuitTrial[] = [];
  for (let k = 0; k < TRIAL_COUNT; k += 1) {
    trials.push(makeTrial(k + 1, startMa + k * stepMa, resistanceOhms));
  }
  return { resistanceOhms, lengthM, diameterMm, trials };
}

/** Guided Practice / Watch How use the fixed LEARN_WIRE; Exam Test rolls the seeded wire. */
export function generateWire(seed: number, mode: ExamMode): CircuitWire {
  if (mode !== 'exam') return LEARN_WIRE;
  return generateExamWire(seed);
}

/* -------------------------- Seeded mess-up streams ------------------------ */

/** Deterministic signed ammeter zero error in +/-[3, 5] mA when enabled, 0 mA when OFF. */
export function computeZeroErrorMa(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ ZERO_ERROR_XOR) >>> 0);
  const magnitude = randomInt(rng, 3, 5);
  const sign = rng() < 0.5 ? -1 : 1;
  return sign * magnitude;
}

/** Initial eye-level angle offset (non-zero when parallaxOffset is ON, 0 when OFF). */
export function initialParallaxDeg(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ PARALLAX_XOR) >>> 0);
  const magnitude = randomInt(rng, 10, 16);
  return rng() < 0.5 ? -magnitude : magnitude;
}

/** Clamps eye-level parallax angle into [-20, +20] degrees. */
export function clampParallaxDeg(angleDeg: number): number {
  if (!Number.isFinite(angleDeg)) return 0;
  const clamped = Math.min(MAX_PARALLAX_DEG, Math.max(-MAX_PARALLAX_DEG, Math.round(angleDeg)));
  return clamped === 0 ? 0 : clamped;
}

/** Whole least-count steps of reading shift caused by an eye angle (0 or +/-1 or +/-2 LC). */
export function parallaxShiftSteps(angleDeg: number): number {
  const clamped = clampParallaxDeg(angleDeg);
  if (clamped === 0) return 0;
  const steps = Math.min(2, Math.ceil(Math.abs(clamped) / 10));
  return clamped < 0 ? -steps : steps;
}

/** Ammeter apparent shift from parallax, in amperes (2 mA LC, max +/-0.004 A). */
export function parallaxShiftMa(angleDeg: number): number {
  return tidy((parallaxShiftSteps(angleDeg) * AMMETER_LC_MA) / 1000);
}

/** Voltmeter apparent shift from parallax, in volts (0.05 V LC, max +/-0.10 V). */
export function parallaxShiftV(angleDeg: number): number {
  return tidy(parallaxShiftSteps(angleDeg) * VOLTMETER_LC_V);
}

export interface DisplayedReadings {
  displayedCurrentA: number;
  displayedVoltageV: number;
}

/** What the two meters show for a true trial, given the ammeter zero error and eye angle. */
export function displayedReadings(
  trial: { currentA: number; voltageV: number },
  zeroErrorMa: number,
  parallaxDeg: number,
): DisplayedReadings {
  const trueI = trial && Number.isFinite(trial.currentA) ? trial.currentA : 0;
  const trueV = trial && Number.isFinite(trial.voltageV) ? trial.voltageV : 0;
  const safeZeroMa = Number.isFinite(zeroErrorMa) ? zeroErrorMa : 0;
  return {
    displayedCurrentA: tidy(trueI + safeZeroMa / 1000 + parallaxShiftMa(parallaxDeg)),
    displayedVoltageV: tidy(trueV + parallaxShiftV(parallaxDeg)),
  };
}

/** Zero correction for the ammeter reading: corrected = displayed - zeroError (displayed in A). */
export function applyZeroCorrection(displayedCurrentA: number, zeroErrorMa: number): number {
  const displayed = Number.isFinite(displayedCurrentA) ? displayedCurrentA : 0;
  const zero = Number.isFinite(zeroErrorMa) ? zeroErrorMa : 0;
  return tidy(displayed - zero / 1000);
}

/** Parses the signed zero-error input (mA); tolerates "+3", "-3", "3 mA". */
export function parseZeroErrorInput(raw: string): number | null {
  const text = raw
    .trim()
    .replace(/\u2212/g, '-')
    .replace(/\s*mA$/i, '')
    .trim();
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/* --------------------------------- Formatting ----------------------------- */

export function formatSignedMa(ma: number): string {
  if (!Number.isFinite(ma)) return '0 mA';
  const rounded = Math.round(ma);
  if (rounded === 0) return '0 mA';
  return (rounded > 0 ? '+' : '-') + Math.abs(rounded) + ' mA';
}

/* ------------------------------ Verify shuffle ---------------------------- */

export const CIRCUIT_OPTION_IDS = [
  'series-parallel',
  'voltmeter-series',
  'ammeter-parallel',
] as const;

export type CircuitOptionId = (typeof CIRCUIT_OPTION_IDS)[number];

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

/** Seeded display order of the 3 circuit-verify mini diagrams. */
export function circuitOptionOrder(seed: number): CircuitOptionId[] {
  const rng = mulberry32((seed ^ CIRCUIT_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, CIRCUIT_OPTION_IDS);
}

/* --------------------------------- Viva pool ------------------------------ */

export interface CircuitVivaPrompt {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

export const CIRCUIT_VIVA_POOL: readonly CircuitVivaPrompt[] = [
  {
    id: 'cb-v1',
    question: 'What does the slope of a straight-line V–I graph through the origin give?',
    options: [
      'The resistance of the wire',
      'The resistivity of the wire',
      'The current at zero voltage',
      'The EMF of the battery',
    ],
    correctIndex: 0,
    explanation:
      'For an ohmic conductor V = I R; at constant temperature the slope ΔV / ΔI of the straight line is the resistance of the wire.',
  },
  {
    id: 'cb-v2',
    question:
      'The ammeter reads 50 mA and the voltmeter across the same wire reads 0.50 V. The resistance of the wire is',
    options: ['10 Ω', '0.01 Ω', '25 Ω', '100 Ω'],
    correctIndex: 0,
    explanation: 'R = V / I = 0.50 V / 0.050 A = 10 Ω.',
  },
  {
    id: 'cb-v3',
    question:
      'Why is the ammeter connected in series and the voltmeter in parallel with the resistance wire?',
    options: [
      'The ammeter must carry the whole line current, while the voltmeter compares the two ends of the wire without breaking the circuit',
      'Both meters work only in parallel with the wire',
      'The voltmeter must carry the whole line current',
      'Series connections reduce the current to zero',
    ],
    correctIndex: 0,
    explanation:
      'The ammeter carries the whole line current in series; the voltmeter measures the potential difference across the two ends of the wire in parallel without breaking the circuit.',
  },
  {
    id: 'cb-v4',
    question:
      'If the potential difference across an ohmic wire is doubled at constant temperature, the current',
    options: [
      'doubles, because V/I stays constant',
      'halves, because V/I doubles',
      'stays the same, because R is fixed',
      'becomes four times, because R halves',
    ],
    correctIndex: 0,
    explanation:
      'At constant temperature R = V / I stays constant, so doubling the potential difference doubles the current.',
  },
];

/** Deterministic seeded viva pick + option shuffle (correctIndex follows the shuffle). */
export function pickVivaPrompt(seed: number): CircuitVivaPrompt {
  const rng = mulberry32((seed ^ VIVA_XOR) >>> 0);
  const base = pickOne(rng, CIRCUIT_VIVA_POOL);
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

/* --------------------------- 18-mark DHSE grader -------------------------- */

export interface CircuitFormulaChecks {
  ohmsLaw: boolean;
  slopeRule: boolean;
  resistivityFormulas: boolean;
  meanRule: boolean;
}

export interface CircuitAttemptRow {
  /** Trial chip (1..6) active when the row was logged. */
  trialSlot: number;
  currentRaw: string;
  voltageRaw: string;
  resistanceRaw: string;
}

export interface CircuitRowTruth {
  currentA: number;
  voltageV: number;
}

export interface OhmsLawAttemptInput {
  wire: CircuitWire;
  trueZeroErrorMa: number;
  formulaFlags: CircuitFormulaChecks;
  circuitVerified: boolean;
  /** Signed ammeter zero error typed by the student, in mA (null when left blank). */
  enteredZeroErrorMa: number | null;
  rows: readonly CircuitAttemptRow[];
  /** Per-row live truth captured at the instant of logging (same order as rows). */
  truths: readonly CircuitRowTruth[];
  /** Mean resistance answer, e.g. "10 Ω" (unit required). */
  meanResistance: string;
  /** Area of cross-section with the fixed mm² label, e.g. "0.0908". */
  areaMm2: string;
  /** Resistivity with the fixed Ω·m label (Ω·cm aliases accepted), e.g. "1.13e-6 Ω·m". */
  resistivity: string;
  vivaCorrect: boolean;
}

export interface CircuitRowVerdict {
  trialSlot: number;
  reused: boolean;
  currentOk: boolean;
  voltageOk: boolean;
  resistanceOk: boolean;
  ok: boolean;
}

export interface OhmsLawGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  zeroErrorSignFlipped: boolean;
  rowResults: CircuitRowVerdict[];
  trueValues: {
    resistanceOhms: number;
    areaMm2: number;
    resistivityOhmM: number;
  };
}

const UNIT_ERROR_STATUSES = new Set(['missing-unit', 'unsupported-unit', 'unit-mismatch']);

export type ElectricalUnit = 'A' | 'mA' | 'µA' | 'V' | 'Ω';

/** Parses a typed current / voltage / resistance cell into amperes / volts / ohms. */
export function parseReadingInUnit(raw: string, expected: ElectricalUnit): number | null {
  if (typeof raw !== 'string') return null;
  const parsed = parseMeasurement(raw);
  if (!parsed) return null;
  if (parsed.unit === null) {
    return parsed.unknownUnit ? null : parsed.value;
  }
  return convertUnit(parsed.value, parsed.unit, expected);
}

/** Convenience wrappers used by the graph feed. */
export function parseCurrentA(raw: string): number | null {
  return parseReadingInUnit(raw, 'A');
}

export function parseVoltageV(raw: string): number | null {
  return parseReadingInUnit(raw, 'V');
}

/** Area input carries a fixed mm² label; tolerate a typed trailing unit as well. */
function parseAreaInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/\u2212/g, '-');
  if (!cleaned) return null;
  const stripped = cleaned.replace(/\s*mm(?:\^?2|²)\s*$/i, '');
  if (!stripped) return null;
  const value = Number(stripped);
  return Number.isFinite(value) ? value : null;
}

const RHO_NUMBER_PATTERN = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/;

interface ParsedResistivity {
  valueOhmM: number | null;
  unitOk: boolean;
}

/**
 * Parses a resistivity answer. Accepts the fixed Ω·m label, the aliases
 * Ω·m / Ω m / ohm m / ohm-m plus Ω·cm / Ω cm / ohm cm / ohm-cm (x10^-2),
 * and scientific-notation numbers like 1.13e-6. A bare number is read as Ω·m.
 */
export function parseResistivityInput(raw: string): ParsedResistivity {
  const text = typeof raw === 'string' ? raw.trim().replace(/\u2212/g, '-') : '';
  if (!text) return { valueOhmM: null, unitOk: false };
  const match = RHO_NUMBER_PATTERN.exec(text);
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

/**
 * Grades a full Ohm's-law attempt against the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (Ohm's law 1 + slope rule 1 + resistivity formulas 2 + mean rule 1)
 *   - Apparatus Setup: 2 (correct circuit 1 + signed ammeter zero error within ±1 mA 1)
 *   - Performance & Observations: 6 (1 per trial row: I within ±1 LC, V within ±1 LC, R cell self-consistent ±5%)
 *   - Calculation & Result with SI Unit: 4 (mean R ±2% 1 + area ±2% 1 + resistivity ±5% 1 + unit mark 1)
 *   - Viva: 1
 */
export function gradeOhmsLawAttempt(input: OhmsLawAttemptInput): OhmsLawGradeResult {
  const notes: string[] = [];
  const wire = input.wire;

  // 1. Formula & Principle (5 marks)
  const formulaFlags = input.formulaFlags;
  const formulaMarks =
    (formulaFlags.ohmsLaw ? 1 : 0) +
    (formulaFlags.slopeRule ? 1 : 0) +
    (formulaFlags.resistivityFormulas ? 2 : 0) +
    (formulaFlags.meanRule ? 1 : 0);

  // 2. Apparatus Setup (2 marks)
  let setupMarks = input.circuitVerified ? 1 : 0;
  const enteredZe = input.enteredZeroErrorMa;
  const zeNumeric = typeof enteredZe === 'number' && Number.isFinite(enteredZe) ? enteredZe : null;
  const zeOk = zeNumeric !== null && Math.abs(zeNumeric - input.trueZeroErrorMa) <= 1 + 1e-9;
  const zeroErrorSignFlipped =
    zeNumeric !== null &&
    !zeOk &&
    Math.abs(zeNumeric + input.trueZeroErrorMa) <= 1 + 1e-9 &&
    zeNumeric !== input.trueZeroErrorMa;
  if (zeOk) setupMarks += 1;
  if (zeroErrorSignFlipped) notes.push('zero_error_sign_flipped');

  // 3. Performance & Observations (6 marks — 1 per trial chip, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  const usedSlots = new Set<number>();
  const rowResults: CircuitRowVerdict[] = [];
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
        currentOk: false,
        voltageOk: false,
        resistanceOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);

    const truth = truths[index];
    const truthI = truth && Number.isFinite(truth.currentA) ? truth.currentA : null;
    const truthV = truth && Number.isFinite(truth.voltageV) ? truth.voltageV : null;
    const parsedI = parseReadingInUnit(row.currentRaw, 'A');
    const parsedV = parseReadingInUnit(row.voltageRaw, 'V');
    const parsedR = parseReadingInUnit(row.resistanceRaw, 'Ω');

    const currentOk =
      parsedI !== null &&
      truthI !== null &&
      Math.abs(parsedI - truthI) <= AMMETER_LC_MA / 1000 + 1e-9;
    const voltageOk =
      parsedV !== null && truthV !== null && Math.abs(parsedV - truthV) <= VOLTMETER_LC_V + 1e-9;
    const expectedR =
      parsedI !== null && parsedV !== null && parsedI > 0 ? parsedV / parsedI : null;
    const resistanceOk =
      parsedR !== null &&
      expectedR !== null &&
      Math.abs(parsedR - expectedR) <= 0.05 * Math.abs(expectedR) + 1e-12;
    const ok = currentOk && voltageOk && resistanceOk;
    if (ok) performanceMarks += 1;
    rowResults.push({
      trialSlot: slot,
      reused: false,
      currentOk,
      voltageOk,
      resistanceOk,
      ok,
    });
  });
  if (reusedSlot) notes.push('trial_slot_reused');

  // 4. Calculation & Result with SI Unit (4 marks)
  const trueR = wire.resistanceOhms;
  const trueA = crossSectionAreaMm2(wire.diameterMm);
  const trueRho = resistivityOhmM(wire.resistanceOhms, wire.diameterMm, wire.lengthM);

  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyResultEntered = false;

  // Mean resistance (unit 'Ω', ±2%)
  {
    const trimmed = typeof input.meanResistance === 'string' ? input.meanResistance.trim() : '';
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

  // Area of cross-section (fixed mm² label, graded in-engine, ±2%)
  {
    const trimmed = typeof input.areaMm2 === 'string' ? input.areaMm2.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const entered = parseAreaInput(trimmed);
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
  const vivaMarks = input.vivaCorrect ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Circuit verified and signed ammeter zero error is within ±1 mA.'
      : zeroErrorSignFlipped
        ? 'Zero-error sign is flipped! Needle above zero is negative (−), below zero is positive (+).'
        : !input.circuitVerified && !zeOk
          ? 'Tap the correct series/parallel circuit and record the signed ammeter zero error.'
          : !input.circuitVerified
            ? 'Zero error matches; tap the circuit with the ammeter in series and the voltmeter in parallel.'
            : 'Circuit verified; re-check the signed ammeter zero error with the key open.';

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
          ? 'All Ohm\'s law, slope, resistivity and mean-R formulas confirmed.'
          : 'Confirm all governing formulas to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows agree with the meters within ±1 LC and self-consistent R.'
          : performanceMarks + ' of 6 trial rows matched the meters within ±1 LC.',
      calculation:
        calcMarks === 4
          ? 'Mean resistance, area of cross-section and resistivity all within tolerance with valid units.'
          : missingAnyUnit
            ? 'Check units (Ω for mean R, mm² for area, Ω·m or Ω·cm for resistivity) and re-verify the substitutions.'
            : 'Check mean R (±2%), A = πd²/4 (±2%) and ρ = RA/L (±5%).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    zeroErrorSignFlipped,
    rowResults,
    trueValues: {
      resistanceOhms: trueR,
      areaMm2: trueA,
      resistivityOhmM: trueRho,
    },
  };
}

/* ========================================================================== */
/* Galvanometer bench — half-deflection method & ammeter conversion           */
/* ========================================================================== */

export const GALV_SCALE_DIV = 30;
export const GALV_LC_DIV = 1;
export const GALV_FULL_SCALE_MA = 3;
export const GALV_RBOX_MIN_OHMS = 700;
export const GALV_RBOX_MAX_OHMS = 1400;
export const GALV_SHUNT_MIN_OHMS = 10;
export const GALV_SHUNT_MAX_OHMS = 400;
export const GALV_TARGET_RANGES_A = [1.5, 3] as const;
export const GALV_ZERO_XOR = 0x67616c76;
export const GALV_VIVA_XOR = 0x67616c02;
export const GALV_ORDER_XOR = 0x67616c03;

/** Divisions per milliampere on the 30 div <-> 3 mA galvanometer scale. */
const GALV_DIV_PER_MA = GALV_SCALE_DIV / GALV_FULL_SCALE_MA;

/** Series galvanometer current without a shunt: I_g = E / (R + G), in milliamperes. */
export function galvanometerCurrentMa(
  rBoxOhms: number,
  gOhms: number,
  emfV: number = EMF_V,
): number {
  if (!Number.isFinite(rBoxOhms) || !Number.isFinite(gOhms) || !Number.isFinite(emfV)) return 0;
  const total = rBoxOhms + gOhms;
  if (!Number.isFinite(total) || total <= 0 || emfV <= 0) return 0;
  const current = (emfV / total) * 1000;
  return Number.isFinite(current) ? tidy(current) : 0;
}

/**
 * Galvanometer branch current with the shunt S engaged.
 * I_g' = E S / [R (G + S) + G S], in milliamperes (current-divider result).
 */
export function galvanometerShuntCurrentMa(
  rBoxOhms: number,
  gOhms: number,
  shuntOhms: number,
  emfV: number = EMF_V,
): number {
  if (
    !Number.isFinite(rBoxOhms) ||
    !Number.isFinite(gOhms) ||
    !Number.isFinite(shuntOhms) ||
    !Number.isFinite(emfV)
  ) {
    return 0;
  }
  if (rBoxOhms < 0 || gOhms <= 0 || shuntOhms < 0 || emfV <= 0) return 0;
  const denom = rBoxOhms * (gOhms + shuntOhms) + gOhms * shuntOhms;
  if (!Number.isFinite(denom) || denom <= 0) return 0;
  const current = ((emfV * shuntOhms) / denom) * 1000;
  return Number.isFinite(current) ? tidy(current) : 0;
}

/** Needle deflection in divisions rounded to the 1 div least count (0..30 div). */
export function deflectionDiv(currentMa: number): number {
  if (!Number.isFinite(currentMa) || currentMa <= 0) return 0;
  const div = Math.round(currentMa * GALV_DIV_PER_MA);
  if (!Number.isFinite(div)) return 0;
  return Math.min(GALV_SCALE_DIV, Math.max(0, div));
}

/** Continuous needle position in divisions (0..30 div, unrounded) for the dial face. */
export function needleDeflectionDiv(currentMa: number): number {
  if (!Number.isFinite(currentMa) || currentMa <= 0) return 0;
  const div = currentMa * GALV_DIV_PER_MA;
  if (!Number.isFinite(div)) return 0;
  return tidy(Math.min(GALV_SCALE_DIV, Math.max(0, div)));
}

/** Ideal shunt that halves the deflection: S = R G / (R + G). */
export function shuntForHalfDeflection(rBoxOhms: number, gOhms: number): number {
  if (!Number.isFinite(rBoxOhms) || !Number.isFinite(gOhms)) return 0;
  const total = rBoxOhms + gOhms;
  if (total <= 0 || rBoxOhms < 0 || gOhms <= 0) return 0;
  return tidy((rBoxOhms * gOhms) / total);
}

/** Exact half-deflection target on the dial: θ0 / 2 in divisions. */
export function halfDeflectionExactDiv(
  rBoxOhms: number,
  gOhms: number,
  emfV: number = EMF_V,
): number {
  const theta0 = galvanometerCurrentMa(rBoxOhms, gOhms, emfV) * GALV_DIV_PER_MA;
  if (!Number.isFinite(theta0) || theta0 <= 0) return 0;
  return tidy(theta0 / 2);
}

/** Whole-division half-deflection target: round(θ0 / 2). */
export function halfDeflectionTargetDiv(
  rBoxOhms: number,
  gOhms: number,
  emfV: number = EMF_V,
): number {
  const exact = halfDeflectionExactDiv(rBoxOhms, gOhms, emfV);
  return exact > 0 ? Math.round(exact) : 0;
}

/** Clamps a resistance-box request into [minOhms (default 700), 1400] as a whole number of ohms. */
export function clampRBoxOhms(
  requested: number,
  minOhms: number = GALV_RBOX_MIN_OHMS,
): number {
  const safeMin = Number.isFinite(minOhms)
    ? Math.min(GALV_RBOX_MAX_OHMS, Math.max(0, Math.round(minOhms)))
    : GALV_RBOX_MIN_OHMS;
  if (!Number.isFinite(requested)) return safeMin;
  const clamped = Math.min(GALV_RBOX_MAX_OHMS, Math.max(safeMin, Math.round(requested)));
  return clamped === 0 ? 0 : clamped;
}

/** Clamps the shunt dial into [10, 400] ohms snapped to the 0.1 ohm step. */
export function clampShuntOhms(requested: number): number {
  if (!Number.isFinite(requested)) return GALV_SHUNT_MIN_OHMS;
  const stepped = tidy(Math.round(requested * 10) / 10);
  const clamped = Math.min(GALV_SHUNT_MAX_OHMS, Math.max(GALV_SHUNT_MIN_OHMS, stepped));
  return clamped === 0 ? 0 : clamped;
}

/** Ammeter conversion shunt: S = I_g G / (I - I_g) for target range I (in ohms). */
export function ammeterShuntOhms(
  gOhms: number,
  fullScaleIgMa: number,
  rangeA: number,
): number {
  if (!Number.isFinite(gOhms) || !Number.isFinite(fullScaleIgMa) || !Number.isFinite(rangeA)) {
    return 0;
  }
  const igA = fullScaleIgMa / 1000;
  const diff = rangeA - igA;
  if (gOhms <= 0 || fullScaleIgMa <= 0 || diff <= 0) return 0;
  const shunt = (igA * gOhms) / diff;
  return Number.isFinite(shunt) ? tidy(shunt) : 0;
}

/** Figure of merit k = I_g / θ in milliamperes per division (from the bench reading). */
export function figureOfMeritMaPerDiv(
  emfV: number,
  rBoxOhms: number,
  gOhms: number,
): number {
  const currentMa = galvanometerCurrentMa(rBoxOhms, gOhms, emfV);
  const div = deflectionDiv(currentMa);
  if (div <= 0) return 0;
  const k = currentMa / div;
  return Number.isFinite(k) ? tidy(k) : 0;
}

/** Parses a deflection entry in divisions: "8", "8 div", "+10 div" (null when unparseable). */
export function parseDeflectionInput(raw: string): number | null {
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

/** Signed microamp-style zero error (dormant; 0 when the clean bench flag is off). */
export function computeZeroErrorDiv(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ GALV_ZERO_XOR) >>> 0);
  const magnitude = randomInt(rng, 1, 2);
  const sign = rng() < 0.5 ? -1 : 1;
  return sign * magnitude;
}

export interface GalvanometerTrial {
  /** 1-based trial chip (1..6). */
  trial: number;
  /** Series resistance box setting R in ohms (whole ohms). */
  rBoxOhms: number;
  /** No-shunt deflection θ0 in whole divisions. */
  theta0Div: number;
  /** Engaged shunt S for the half-deflection setting, on the 0.1 ohm dial. */
  shuntEngOhms: number;
  /** Whole-division half-deflection target round(θ0 / 2). */
  halfTargetDiv: number;
}

export interface GalvanometerSpec {
  emfV: number;
  /** True galvanometer coil resistance G in ohms. */
  gOhms: number;
  /** Examiner-supplied ammeter conversion range I in amperes. */
  targetRangeA: number;
  /** Ammeter conversion shunt S = I_g G / (I - I_g) in ohms. */
  ammeterShuntOhms: number;
  trials: readonly GalvanometerTrial[];
}

function makeGalvanometerTrial(
  trial: number,
  rBoxOhms: number,
  gOhms: number,
  emfV: number,
): GalvanometerTrial {
  const theta0 = deflectionDiv(galvanometerCurrentMa(rBoxOhms, gOhms, emfV));
  const shunt = tidy(Math.round(shuntForHalfDeflection(rBoxOhms, gOhms) * 10) / 10);
  return {
    trial,
    rBoxOhms,
    theta0Div: theta0,
    shuntEngOhms: shunt,
    halfTargetDiv: halfDeflectionTargetDiv(rBoxOhms, gOhms, emfV),
  };
}

const LEARN_GALV_RBOX = [900, 1000, 1080, 1150, 1200, 1230] as const;
const LEARN_GALV_OHMS = 100;
const LEARN_GALV_RANGE_A = 3;

/** Guided benchmark: E = 2.0 V, G = 100 ohm, 30 div <-> 3 mA, classic six-trial ladder. */
export const LEARN_GALV: GalvanometerSpec = {
  emfV: EMF_V,
  gOhms: LEARN_GALV_OHMS,
  targetRangeA: LEARN_GALV_RANGE_A,
  ammeterShuntOhms: ammeterShuntOhms(LEARN_GALV_OHMS, GALV_FULL_SCALE_MA, LEARN_GALV_RANGE_A),
  trials: LEARN_GALV_RBOX.map((rBox, index) => ({
    trial: index + 1,
    rBoxOhms: rBox,
    theta0Div: deflectionDiv(galvanometerCurrentMa(rBox, LEARN_GALV_OHMS, EMF_V)),
    shuntEngOhms: tidy(Math.round(shuntForHalfDeflection(rBox, LEARN_GALV_OHMS) * 10) / 10),
    halfTargetDiv: halfDeflectionTargetDiv(rBox, LEARN_GALV_OHMS, EMF_V),
  })),
};

/**
 * Deterministic seeded galvanometer spec. Fixed RNG call order:
 *   G (10 x randomInt 7..13) -> step -> tBase -> targetRangeA.
 * R_k = t_k - G with t_k = tBase + k step (k = 0..5).
 */
export function generateGalvSpec(seed: number, mode: ExamMode): GalvanometerSpec {
  if (mode !== 'exam') return LEARN_GALV;
  const rng = mulberry32(seed || 1);
  const gOhms = 10 * randomInt(rng, 7, 13);
  const step = randomInt(rng, 80, 100);
  const tBase = randomInt(rng, 800, 1333 - 5 * step);
  const targetRangeA = pickOne(rng, GALV_TARGET_RANGES_A);
  const trials: GalvanometerTrial[] = [];
  for (let k = 0; k < TRIAL_COUNT; k += 1) {
    const t = tBase + k * step;
    trials.push(makeGalvanometerTrial(k + 1, t - gOhms, gOhms, EMF_V));
  }
  return {
    emfV: EMF_V,
    gOhms,
    targetRangeA,
    ammeterShuntOhms: ammeterShuntOhms(gOhms, GALV_FULL_SCALE_MA, targetRangeA),
    trials,
  };
}

export const GALVANOMETER_VIVA_POOL: readonly CircuitVivaPrompt[] = [
  {
    id: 'galv-v1',
    question:
      'In the half-deflection method the deflection falls to half when the shunt S is connected. Then',
    options: [
      'the current through the shunt equals the current through the galvanometer, and G = RS/(R − S)',
      'the battery current doubles because the shunt is added',
      'the shunt resistance equals the series resistance R',
      'the galvanometer current is unchanged because the shunt takes no current',
    ],
    correctIndex: 0,
    explanation:
      'At half deflection the galvanometer branch carries half the series current and the shunt carries the other half through the parallel pair; the parallel-resistance relation then gives G = R S / (R − S).',
  },
  {
    id: 'galv-v2',
    question: 'E = 2.0 V, R = 900 Ω and G = 100 Ω. The galvanometer current without the shunt is',
    options: ['2.0 mA', '20 mA', '0.2 mA', '1.0 mA'],
    correctIndex: 0,
    explanation:
      'I_g = E / (R + G) = 2.0 / (900 + 100) = 0.002 A = 2.0 mA, which is a full 20-division deflection on the 30-division scale.',
  },
  {
    id: 'galv-v3',
    question:
      'A galvanometer of resistance 100 Ω with full-scale current 3 mA becomes an ammeter of range 3 A with a shunt of nearly',
    options: ['0.10 Ω', '10 Ω', '1.0 Ω', '100 Ω'],
    correctIndex: 0,
    explanation:
      'S = I_g G / (I − I_g) = (0.003 × 100) / (3 − 0.003) ≈ 0.10 Ω — a very low shunt bypasses almost the whole line current.',
  },
  {
    id: 'galv-v4',
    question: 'Why must the series resistance R be much larger than G?',
    options: [
      'It keeps the current small so the needle stays on scale and the deflection is stable',
      'It makes the galvanometer resistance equal to R',
      'It doubles the deflection of the galvanometer',
      'It protects the shunt box from overheating',
    ],
    correctIndex: 0,
    explanation:
      'A large series resistance keeps I_g = E/(R + G) small so the coil stays safely on scale, and it makes the half-deflection shunt S = RG/(R + G) only weakly sensitive to G.',
  },
];

/** Deterministic seeded viva pick + option shuffle for the galvanometer bench. */
export function pickGalvanometerViva(seed: number): CircuitVivaPrompt {
  const rng = mulberry32((seed ^ GALV_VIVA_XOR) >>> 0);
  const base = pickOne(rng, GALVANOMETER_VIVA_POOL);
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

export const GALVANOMETER_OPTION_IDS = [
  'galv-half-deflection',
  'galv-shunt-series',
  'galv-r-across',
] as const;

/** Seeded display order of the galvanometer circuit-verify mini diagrams. */
export function galvOptionOrder(seed: number): string[] {
  const rng = mulberry32((seed ^ GALV_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, GALVANOMETER_OPTION_IDS);
}

export type GalvanometerFormulaChecks = {
  seriesCurrent: boolean;
  halfRelation: boolean;
  halfCondition: boolean;
  figureOfMerit: boolean;
  ammeterShunt: boolean;
};

export interface GalvanometerAttemptRow {
  /** Trial chip (1..6) active when the row was logged. */
  trialSlot: number;
  resistanceRaw: string;
  shuntRaw: string;
  deflectionRaw: string;
  gRaw: string;
}

export interface GalvanometerRowTruth {
  rBoxOhms: number;
  /** Shunt engaged with K2 at logging (0 when K2 was open). */
  engagedShuntOhms: number;
  /** Needle deflection in divisions shown on the dial at logging. */
  displayedDeflectionDiv: number;
}

export interface GalvanometerRowVerdict {
  trialSlot: number;
  reused: boolean;
  resistanceOk: boolean;
  shuntOk: boolean;
  deflectionOk: boolean;
  halfOk: boolean;
  gOk: boolean;
  ok: boolean;
}

export interface GalvanometerAttemptInput {
  spec: GalvanometerSpec;
  trueZeroErrorDiv: number;
  formulaFlags: GalvanometerFormulaChecks;
  circuitVerified: boolean;
  /** Resting zero typed by the student, in divisions (null when left blank). */
  enteredZeroErrorDiv: number | null;
  rows: readonly GalvanometerAttemptRow[];
  /** Per-row live truth captured at the instant of logging (same order as rows). */
  truths: readonly GalvanometerRowTruth[];
  /** Mean galvanometer resistance with its ohm unit, e.g. "100 Ω". */
  meanG: string;
  /** Figure of merit against the fixed mA/div label, e.g. "0.1". */
  figureOfMerit: string;
  /** Ammeter conversion shunt with its ohm unit, e.g. "0.10 Ω". */
  ammeterShunt: string;
  vivaCorrect: boolean;
}

export interface GalvanometerGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: GalvanometerRowVerdict[];
  trueValues: {
    gOhms: number;
    figureOfMeritMaPerDiv: number;
    ammeterShuntOhms: number;
    targetRangeA: number;
  };
}

const FOM_PATTERN = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/;

/** Parses the figure-of-merit cell against its fixed mA/div label. */
function parseFigureOfMeritInput(raw: string): number | null {
  const text = typeof raw === 'string' ? raw.trim().replace(/\u2212/g, '-') : '';
  if (!text) return null;
  const match = FOM_PATTERN.exec(text);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return null;
  const tail = (match[2] ?? '').trim().toLowerCase().replace(/\s+/g, '');
  if (
    tail === '' ||
    tail === 'ma/div' ||
    tail === 'maperdiv' ||
    tail === 'ma/division' ||
    tail === 'maperdivision'
  ) {
    return numeric;
  }
  return null;
}

/**
 * Grades a full galvanometer attempt against the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (series current, half relation, half condition, figure of merit, ammeter shunt)
 *   - Apparatus Setup: 2 (correct circuit 1 + resting zero within ±1 div 1)
 *   - Performance & Observations: 6 (1 per trial row: R ±1 Ω, S ±0.1 Ω, θ ±1 div, needle at half ±1 div, G cell ±5%)
 *   - Calculation & Result with SI Unit: 4 (mean G ±2% 1 + figure of merit ±10% 1 + ammeter shunt ±2% 1 + unit mark 1)
 *   - Viva: 1
 */
export function gradeGalvanometerAttempt(
  input: GalvanometerAttemptInput,
): GalvanometerGradeResult {
  const notes: string[] = [];
  const spec = input.spec;

  // 1. Formula & Principle (5 marks)
  const flags = input.formulaFlags;
  const formulaMarks =
    (flags.seriesCurrent === true ? 1 : 0) +
    (flags.halfRelation === true ? 1 : 0) +
    (flags.halfCondition === true ? 1 : 0) +
    (flags.figureOfMerit === true ? 1 : 0) +
    (flags.ammeterShunt === true ? 1 : 0);

  // 2. Apparatus Setup (2 marks)
  let setupMarks = input.circuitVerified ? 1 : 0;
  const enteredZe =
    typeof input.enteredZeroErrorDiv === 'number' && Number.isFinite(input.enteredZeroErrorDiv)
      ? input.enteredZeroErrorDiv
      : null;
  const trueZero = Number.isFinite(input.trueZeroErrorDiv) ? input.trueZeroErrorDiv : 0;
  const zeOk = enteredZe !== null && Math.abs(enteredZe - trueZero) <= GALV_LC_DIV + 1e-9;
  if (zeOk) setupMarks += 1;

  // 3. Performance & Observations (6 marks — 1 per trial chip, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  const usedSlots = new Set<number>();
  const rowResults: GalvanometerRowVerdict[] = [];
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
        resistanceOk: false,
        shuntOk: false,
        deflectionOk: false,
        halfOk: false,
        gOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);

    const truth = truths[index];
    const truthR = truth && Number.isFinite(truth.rBoxOhms) ? truth.rBoxOhms : null;
    const truthS =
      truth && Number.isFinite(truth.engagedShuntOhms) ? truth.engagedShuntOhms : null;
    const truthDefl =
      truth && Number.isFinite(truth.displayedDeflectionDiv)
        ? truth.displayedDeflectionDiv
        : null;

    const parsedR = parseReadingInUnit(row.resistanceRaw, 'Ω');
    const parsedS = parseReadingInUnit(row.shuntRaw, 'Ω');
    const parsedDefl = parseDeflectionInput(row.deflectionRaw);
    const parsedG = parseReadingInUnit(row.gRaw, 'Ω');

    const resistanceOk =
      parsedR !== null && truthR !== null && Math.abs(parsedR - truthR) <= 1 + 1e-9;
    const shuntOk =
      parsedS !== null && truthS !== null && Math.abs(parsedS - truthS) <= 0.1 + 1e-9;
    const deflectionOk =
      parsedDefl !== null &&
      truthDefl !== null &&
      Math.abs(parsedDefl - truthDefl) <= GALV_LC_DIV + 1e-9;
    const halfExact =
      truthR !== null ? halfDeflectionExactDiv(truthR, spec.gOhms, spec.emfV) : 0;
    const halfOk =
      truthDefl !== null && halfExact > 0 && Math.abs(truthDefl - halfExact) <= GALV_LC_DIV + 1e-9;
    const expectedG =
      parsedR !== null && parsedS !== null && parsedR > parsedS && parsedS > 0
        ? (parsedR * parsedS) / (parsedR - parsedS)
        : null;
    const gOk =
      parsedG !== null &&
      expectedG !== null &&
      Number.isFinite(expectedG) &&
      Math.abs(parsedG - expectedG) <= 0.05 * Math.abs(expectedG) + 1e-12;
    const ok = resistanceOk && shuntOk && deflectionOk && halfOk && gOk;
    if (ok) performanceMarks += 1;
    rowResults.push({
      trialSlot: slot,
      reused: false,
      resistanceOk,
      shuntOk,
      deflectionOk,
      halfOk,
      gOk,
      ok,
    });
  });
  if (reusedSlot) notes.push('trial_slot_reused');

  // 4. Calculation & Result with SI Unit (4 marks)
  const trueG = spec.gOhms;
  const trueK = figureOfMeritMaPerDiv(spec.emfV, spec.trials[0]?.rBoxOhms ?? 0, spec.gOhms);
  const trueShunt = spec.ammeterShuntOhms;

  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyResultEntered = false;

  // Mean G (unit Ω, ±2%)
  {
    const trimmed = typeof input.meanG === 'string' ? input.meanG.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const check = checkMeasurement(trimmed, {
        value: trueG,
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

  // Figure of merit k (fixed mA/div label, ±10%)
  {
    const trimmed = typeof input.figureOfMerit === 'string' ? input.figureOfMerit.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parseFigureOfMeritInput(trimmed);
      if (parsed === null) {
        allUnitsValid = false;
      } else if (Math.abs(parsed - trueK) <= 0.1 * Math.abs(trueK) + 1e-9) {
        calcMarks += 1;
      }
    }
  }

  // Ammeter conversion shunt (unit Ω, ±2%)
  {
    const trimmed = typeof input.ammeterShunt === 'string' ? input.ammeterShunt.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const check = checkMeasurement(trimmed, {
        value: trueShunt,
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

  if (missingAnyUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) {
    calcMarks += 1;
  }

  // 5. Viva (1 mark)
  const vivaMarks = input.vivaCorrect ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Circuit verified and the resting zero is within ±1 division.'
      : !input.circuitVerified && !zeOk
        ? 'Tap the half-deflection circuit and record the resting zero with the key open.'
        : !input.circuitVerified
          ? 'Resting zero matches; tap the circuit with the shunt across the galvanometer.'
          : 'Circuit verified; re-check the resting zero with plug key K1 open.';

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
          ? 'All galvanometer formulas and the half-deflection condition confirmed.'
          : 'Confirm all five formulas and the half-deflection condition to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 trial rows agree with the dials within ±1 LC with the needle at half deflection.'
          : performanceMarks + ' of 6 trial rows matched the dials with the needle at half deflection.',
      calculation:
        calcMarks === 4
          ? 'Mean G, figure of merit k and the ammeter shunt all within tolerance with valid units.'
          : missingAnyUnit
            ? 'Check units (Ω for mean G and the shunt, the fixed mA/div label for k) and re-verify the substitutions.'
            : 'Check mean G (±2%), k = I_g/θ (±10%) and S = I_g G/(I − I_g) (±2%).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: {
      gOhms: trueG,
      figureOfMeritMaPerDiv: trueK,
      ammeterShuntOhms: trueShunt,
      targetRangeA: spec.targetRangeA,
    },
  };
}

/* ========================================================================== */
/* Diode & Zener bench — forward/reverse I-V characteristics                  */
/* ========================================================================== */

export const DIODE_VJ = 0.05;
export const DIODE_IF_REF_MA = 1.0;
export const DIODE_SERIES_OHMS = 1000;
export const DIODE_PSU_MAX_V = 12;
export const DIODE_KNEE_CHOICES = [0.55, 0.6, 0.65, 0.7] as const;
export const ZENER_VZ_CHOICES = [5.1, 6.2, 8.2] as const;
export const ZENER_IZ_TARGET_MA = 3.0;
export const DIODE_SAT_MIN_UA = 3;
export const DIODE_SAT_MAX_UA = 9;
export const DIODE_ZERO_XOR = 0x64696f64;
export const DIODE_VIVA_XOR = 0x64696f02;
export const DIODE_ORDER_XOR = 0x64696f03;
/** Saturation floor shown on the microammeter before Zener breakdown (µA). */
export const DIODE_ZENER_SAT_UA = 6;
/** Forward chips relative to the knee: V_k - 0.30, V_k - 0.15, V_k, V_k + 0.08. */
export const DIODE_FORWARD_OFFSETS_V = [-0.30, -0.15, 0, 0.08] as const;

/** Shockley reverse saturation current (A) that puts 1.00 mA exactly at the knee voltage. */
export function satCurrentFromKneeV(kneeV: number): number {
  if (!Number.isFinite(kneeV) || kneeV <= 0) return 0;
  const value = 1e-3 * Math.exp(-kneeV / DIODE_VJ);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/** Forward current in mA from the knee-anchored Shockley curve; negatives clamp to 0. */
export function forwardCurrentMa(vfV: number, kneeV: number): number {
  if (!Number.isFinite(vfV) || !Number.isFinite(kneeV) || kneeV <= 0) return 0;
  const is = satCurrentFromKneeV(kneeV);
  if (is <= 0) return 0;
  const exp = Math.exp(vfV / DIODE_VJ);
  if (!Number.isFinite(exp)) return 0;
  const ma = is * (exp - 1) * 1000;
  return Number.isFinite(ma) && ma > 0 ? tidy(ma) : 0;
}

/** Reverse saturation current in µA — bias-independent. */
export function reverseCurrentUa(satUa: number): number {
  return Number.isFinite(satUa) && satUa > 0 ? satUa : 0;
}

/** Reverse voltage across the Zener: min(PSU, V_Z). */
export function zenerVoltageV(psuV: number, vzV: number): number {
  if (!Number.isFinite(psuV) || !Number.isFinite(vzV) || psuV <= 0 || vzV <= 0) return 0;
  return tidy(Math.min(psuV, vzV));
}

/** Reverse current through the Zener in mA: max(saturation, (PSU - V_Z) / 1 kΩ). */
export function zenerCurrentMa(
  psuV: number,
  vzV: number,
  satUa: number = DIODE_ZENER_SAT_UA,
): number {
  if (!Number.isFinite(psuV) || !Number.isFinite(vzV) || !Number.isFinite(satUa) || vzV <= 0) {
    return 0;
  }
  const safePsu = Math.max(0, psuV);
  const satMa = Math.max(0, satUa) / 1000;
  const breakdownMa = ((safePsu - vzV) / DIODE_SERIES_OHMS) * 1000;
  const ma = Math.max(satMa, breakdownMa);
  return Number.isFinite(ma) ? tidy(Math.max(0, ma)) : 0;
}

/** Power-supply voltage needed for a forward operating point: PSU = V_f + (1 kΩ) I_f. */
export function psuForForward(vfV: number, ifMa: number): number {
  if (!Number.isFinite(vfV) || !Number.isFinite(ifMa) || vfV < 0 || ifMa < 0) return 0;
  const psu = vfV + (ifMa / 1000) * DIODE_SERIES_OHMS;
  return Number.isFinite(psu) ? tidy(psu) : 0;
}

export interface ForwardOperatingPoint {
  vfV: number;
  ifMa: number;
}

/**
 * Solves PSU = V_f + (1 kΩ) I_f(V_f) for the forward-biased diode by deterministic
 * bisection on the monotone left-hand side. Degenerate input -> { vfV: 0, ifMa: 0 }.
 */
export function forwardOperatingPoint(psuV: number, kneeV: number): ForwardOperatingPoint {
  if (!Number.isFinite(psuV) || !Number.isFinite(kneeV) || psuV <= 0 || kneeV <= 0) {
    return { vfV: 0, ifMa: 0 };
  }
  const is = satCurrentFromKneeV(kneeV);
  if (is <= 0) return { vfV: 0, ifMa: 0 };
  const residual = (v: number): number =>
    v + is * (Math.exp(v / DIODE_VJ) - 1) * DIODE_SERIES_OHMS - psuV;
  let lo = 0;
  let hi = psuV;
  if (!(residual(hi) >= 0)) return { vfV: 0, ifMa: 0 };
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    if (residual(mid) < 0) lo = mid;
    else hi = mid;
  }
  const vfV = tidy((lo + hi) / 2);
  if (!Number.isFinite(vfV) || vfV < 0) return { vfV: 0, ifMa: 0 };
  return { vfV, ifMa: forwardCurrentMa(vfV, kneeV) };
}

export interface DiodeChip {
  /** 1-based trial chip (1..6). */
  chip: number;
  bias: 'forward' | 'reverse';
  component: 'diode' | 'zener';
  /** PSU setting for the chip, in volts. */
  psuV: number;
  /** Forward operating point (0 for reverse chips). */
  vfV: number;
  ifMa: number;
  /** Reverse operating point (0 for forward chips). */
  vrV: number;
  irUa: number;
}

export interface DiodeSpec {
  /** Knee (cut-in) voltage V_k in volts. */
  kneeV: number;
  /** Reverse saturation current in µA. */
  satUa: number;
  /** Zener breakdown voltage V_Z in volts. */
  vzV: number;
  chips: readonly DiodeChip[];
}

function makeForwardChip(chip: number, vfV: number, kneeV: number): DiodeChip {
  const safeVf = tidy(Math.max(0, vfV));
  const ifMa = forwardCurrentMa(safeVf, kneeV);
  return {
    chip,
    bias: 'forward',
    component: 'diode',
    psuV: psuForForward(safeVf, ifMa),
    vfV: safeVf,
    ifMa,
    vrV: 0,
    irUa: 0,
  };
}

function makeReverseDiodeChip(chip: number, psuV: number, satUa: number): DiodeChip {
  const irUa = reverseCurrentUa(satUa);
  const seriesDrop = irUa * 1e-3;
  return {
    chip,
    bias: 'reverse',
    component: 'diode',
    psuV: tidy(Math.max(0, psuV)),
    vfV: 0,
    ifMa: 0,
    vrV: tidy(Math.max(0, psuV - seriesDrop)),
    irUa,
  };
}

function makeZenerChip(chip: number, psuV: number, vzV: number, satUa: number): DiodeChip {
  return {
    chip,
    bias: 'reverse',
    component: 'zener',
    psuV: tidy(Math.max(0, psuV)),
    vfV: 0,
    ifMa: 0,
    vrV: zenerVoltageV(psuV, vzV),
    irUa: tidy(zenerCurrentMa(psuV, vzV, satUa) * 1000),
  };
}

const LEARN_DIODE_KNEE_V = 0.6;
const LEARN_DIODE_SAT_UA = 6.0;
const LEARN_DIODE_VZ_V = 5.1;
const LEARN_DIODE_FORWARD_V = [0.2, 0.4, 0.6, 0.65] as const;
const LEARN_DIODE_REVERSE_PSU_V = 10.0;
const LEARN_DIODE_ZENER_PSU_V = LEARN_DIODE_VZ_V + ZENER_IZ_TARGET_MA;

/** Guided benchmark: V_k = 0.60 V, I_sat = 6 µA, V_Z = 5.1 V, 1 kΩ series, PSU <= 12 V. */
export const LEARN_DIODE: DiodeSpec = {
  kneeV: LEARN_DIODE_KNEE_V,
  satUa: LEARN_DIODE_SAT_UA,
  vzV: LEARN_DIODE_VZ_V,
  chips: [
    ...LEARN_DIODE_FORWARD_V.map((vf, index) =>
      makeForwardChip(index + 1, vf, LEARN_DIODE_KNEE_V),
    ),
    makeReverseDiodeChip(5, LEARN_DIODE_REVERSE_PSU_V, LEARN_DIODE_SAT_UA),
    makeZenerChip(6, LEARN_DIODE_ZENER_PSU_V, LEARN_DIODE_VZ_V, LEARN_DIODE_SAT_UA),
  ],
};

/**
 * Deterministic seeded diode spec. Fixed RNG call order:
 *   V_k (pickOne of 4) -> V_Z (pickOne of 3) -> I_sat (randomInt 3..9 µA).
 */
export function generateDiodeSpec(seed: number, mode: ExamMode): DiodeSpec {
  if (mode !== 'exam') return LEARN_DIODE;
  const rng = mulberry32(seed || 1);
  const kneeV = pickOne(rng, DIODE_KNEE_CHOICES);
  const vzV = pickOne(rng, ZENER_VZ_CHOICES);
  const satUa = randomInt(rng, DIODE_SAT_MIN_UA, DIODE_SAT_MAX_UA);
  const chips: DiodeChip[] = [];
  DIODE_FORWARD_OFFSETS_V.forEach((offset, index) => {
    chips.push(makeForwardChip(index + 1, tidy(Math.max(0.05, kneeV + offset)), kneeV));
  });
  chips.push(makeReverseDiodeChip(5, LEARN_DIODE_REVERSE_PSU_V, satUa));
  chips.push(makeZenerChip(6, tidy(vzV + ZENER_IZ_TARGET_MA), vzV, satUa));
  return { kneeV, satUa, vzV, chips };
}

/** Dormant microammeter zero error in ±[1, 2] µA when enabled, 0 µA when OFF. */
export function computeDiodeZeroErrorUa(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32((seed ^ DIODE_ZERO_XOR) >>> 0);
  const magnitude = randomInt(rng, 1, 2);
  const sign = rng() < 0.5 ? -1 : 1;
  return sign * magnitude;
}

export interface DiodeOperatingPoint {
  bias: 'forward' | 'reverse';
  component: 'diode' | 'zener';
  /** Active-meter voltage: V_f in forward bias, V_r in reverse bias. */
  voltageV: number;
  /** Active-meter current: mA in forward bias, µA in reverse bias. */
  current: number;
  currentUnit: 'mA' | 'µA';
  psuV: number;
}

/** Live bench operating point for the diode/zener at a PSU setting. */
export function diodeOperatingPoint(
  psuV: number,
  bias: 'forward' | 'reverse',
  component: 'diode' | 'zener',
  spec: DiodeSpec,
): DiodeOperatingPoint {
  const psu = Number.isFinite(psuV) ? Math.min(DIODE_PSU_MAX_V, Math.max(0, psuV)) : 0;
  if (bias === 'forward') {
    const op = forwardOperatingPoint(psu, spec.kneeV);
    return { bias, component, voltageV: op.vfV, current: op.ifMa, currentUnit: 'mA', psuV: psu };
  }
  if (component === 'zener') {
    const vr = zenerVoltageV(psu, spec.vzV);
    const ir = tidy(zenerCurrentMa(psu, spec.vzV, spec.satUa) * 1000);
    return { bias, component, voltageV: vr, current: ir, currentUnit: 'µA', psuV: psu };
  }
  const ir = reverseCurrentUa(spec.satUa);
  const vr = tidy(Math.max(0, psu - ir * 1e-3));
  return { bias, component: 'diode', voltageV: vr, current: ir, currentUnit: 'µA', psuV: psu };
}

export const DIODE_VIVA_POOL: readonly CircuitVivaPrompt[] = [
  {
    id: 'dio-v1',
    question:
      'The forward current of a silicon diode is almost zero until the applied voltage reaches about',
    options: [
      '0.5–0.7 V, the knee (cut-in) voltage',
      '0.1 V, the knee (cut-in) voltage',
      '1.5 V, the knee (cut-in) voltage',
      'it conducts equally at every voltage',
    ],
    correctIndex: 0,
    explanation:
      'A silicon junction does not conduct appreciably until the forward voltage crosses the knee (cut-in) at about 0.5–0.7 V; beyond it the current rises steeply.',
  },
  {
    id: 'dio-v2',
    question:
      'In reverse bias the microammeter shows a few microamperes that hardly change with voltage because',
    options: [
      'the reverse saturation current comes from minority-carrier drift, which the bias hardly affects',
      'the diode conducts fully in reverse',
      'the meter is faulty',
      'the series resistor absorbs the voltage',
    ],
    correctIndex: 0,
    explanation:
      'The reverse (saturation) current is the drift of minority carriers, whose supply is fixed by temperature rather than the applied reverse voltage, so it stays at a few microamperes until breakdown.',
  },
  {
    id: 'dio-v3',
    question: 'In the Zener breakdown region, as the supply is raised further,',
    options: [
      'the current grows while the voltage across the Zener stays nearly constant at V_Z',
      'the voltage keeps rising with the current',
      'the current stays constant',
      'the Zener stops conducting',
    ],
    correctIndex: 0,
    explanation:
      'In reverse breakdown the Zener holds its terminal voltage nearly constant at V_Z while the current grows; the 1 kΩ series resistance sets the current, which is why the Zener works as a voltage regulator.',
  },
  {
    id: 'dio-v4',
    question: 'A 5.1 V Zener runs from a 12 V supply carrying 6.9 mA. The series resistance is',
    options: [
      '1 kΩ (R_s = (12 − 5.1)/0.0069)',
      '100 Ω (R_s = (12 − 5.1)/0.0069)',
      '10 kΩ (R_s = (12 − 5.1)/0.0069)',
      '5.1 Ω (R_s = (12 − 5.1)/0.0069)',
    ],
    correctIndex: 0,
    explanation:
      'R_s = (V_in − V_Z)/I_Z = (12 − 5.1)/0.0069 = 6.9/0.0069 = 1000 Ω = 1 kΩ.',
  },
];

/** Deterministic seeded viva pick + option shuffle for the diode bench. */
export function pickDiodeViva(seed: number): CircuitVivaPrompt {
  const rng = mulberry32((seed ^ DIODE_VIVA_XOR) >>> 0);
  const base = pickOne(rng, DIODE_VIVA_POOL);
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

export const DIODE_OPTION_IDS = [
  'dio-forward-correct',
  'dio-voltmeter-series',
  'dio-meter-across',
] as const;

/** Seeded display order of the diode circuit-verify mini diagrams. */
export function diodeOptionOrder(seed: number): string[] {
  const rng = mulberry32((seed ^ DIODE_ORDER_XOR) >>> 0);
  return shuffledWithRng(rng, DIODE_OPTION_IDS);
}

export type DiodeFormulaChecks = {
  forwardEq: boolean;
  kneeDefinition: boolean;
  reverseSaturation: boolean;
  zenerRegulation: boolean;
  seriesResistance: boolean;
};

export interface DiodeAttemptRow {
  /** Trial chip (1..6) active when the row was logged. */
  chip: number;
  /** Bias switch setting when the row was logged. */
  bias: 'forward' | 'reverse';
  /** Component switch setting when the row was logged. */
  component: 'diode' | 'zener';
  vfRaw: string;
  ifRaw: string;
  vrRaw: string;
  irRaw: string;
}

export interface DiodeRowTruth {
  bias: 'forward' | 'reverse';
  component: 'diode' | 'zener';
  /** Active-meter voltage at logging (V_f or V_r) in volts. */
  voltageV: number;
  /** Active-meter current at logging (mA in forward bias, µA in reverse bias). */
  current: number;
  currentUnit: 'mA' | 'µA';
}

export interface DiodeRowVerdict {
  chip: number;
  reused: boolean;
  voltageOk: boolean;
  currentOk: boolean;
  ok: boolean;
}

export interface DiodeAttemptInput {
  spec: DiodeSpec;
  trueZeroErrorUa: number;
  formulaFlags: DiodeFormulaChecks;
  circuitVerified: boolean;
  /** Microammeter resting zero typed by the student, in µA (null when left blank). */
  enteredZeroErrorUa: number | null;
  rows: readonly DiodeAttemptRow[];
  /** Per-row live truth captured at the instant of logging (same order as rows). */
  truths: readonly DiodeRowTruth[];
  /** Knee (cut-in) voltage against the fixed V label, e.g. "0.60". */
  kneeV: string;
  /** Reverse saturation current with its µA unit required, e.g. "6 µA". */
  satUa: string;
  /** Zener breakdown voltage against the fixed V label, e.g. "5.1". */
  vzV: string;
  vivaCorrect: boolean;
}

export interface DiodeGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: DiodeRowVerdict[];
  trueValues: {
    kneeV: number;
    satUa: number;
    vzV: number;
  };
}

/** Parses a voltage against its fixed V label (tolerates a typed trailing "V"). */
function parseFixedVoltInput(raw: string): number | null {
  const text =
    typeof raw === 'string'
      ? raw
          .trim()
          .replace(/\u2212/g, '-')
          .replace(/\s*v$/i, '')
          .trim()
      : '';
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/**
 * Grades a full diode/zener attempt against the locked 18-mark DHSE Physics scheme:
 *   - Formula & Principle: 5 (forward equation, knee definition, reverse saturation, Zener regulation, R_s)
 *   - Apparatus Setup: 2 (correct forward circuit 1 + reverse chips with the right bias & component 1)
 *   - Performance & Observations: 6 (1 per chip: V ±1 LC, I ±1 LC of the active meter)
 *   - Calculation & Result with SI Unit: 4 (knee ±0.05 V 1 + saturation ±2 µA with unit 1 + V_Z ±0.5 V 1 + unit mark 1)
 *   - Viva: 1
 */
export function gradeDiodeAttempt(input: DiodeAttemptInput): DiodeGradeResult {
  const notes: string[] = [];
  const spec = input.spec;

  // 1. Formula & Principle (5 marks)
  const flags = input.formulaFlags;
  const formulaMarks =
    (flags.forwardEq === true ? 1 : 0) +
    (flags.kneeDefinition === true ? 1 : 0) +
    (flags.reverseSaturation === true ? 1 : 0) +
    (flags.zenerRegulation === true ? 1 : 0) +
    (flags.seriesResistance === true ? 1 : 0);

  // 2. Apparatus Setup (2 marks)
  const rows = Array.isArray(input.rows) ? input.rows : [];
  const truths = Array.isArray(input.truths) ? input.truths : [];
  const reverseSetupOk =
    rows.some(
      (row) => row && row.chip === 5 && row.bias === 'reverse' && row.component === 'diode',
    ) &&
    rows.some(
      (row) => row && row.chip === 6 && row.bias === 'reverse' && row.component === 'zener',
    );
  let setupMarks = input.circuitVerified ? 1 : 0;
  if (reverseSetupOk) setupMarks += 1;

  // 3. Performance & Observations (6 marks — 1 per chip, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  const usedSlots = new Set<number>();
  const rowResults: DiodeRowVerdict[] = [];

  rows.forEach((row, index) => {
    const slot =
      row && typeof row.chip === 'number' && Number.isFinite(row.chip)
        ? Math.trunc(row.chip)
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
        chip: Number.isFinite(slot) ? slot : 0,
        reused: true,
        voltageOk: false,
        currentOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);

    const truth = truths[index];
    const forward = !!truth && truth.bias === 'forward';
    const truthV =
      truth && Number.isFinite(truth.voltageV) ? truth.voltageV : null;
    const truthI = truth && Number.isFinite(truth.current) ? truth.current : null;
    const zenerReverse = !!truth && truth.bias === 'reverse' && truth.component === 'zener';

    const parsedV = forward
      ? parseReadingInUnit(row.vfRaw, 'V')
      : parseReadingInUnit(row.vrRaw, 'V');
    const parsedI = forward
      ? parseReadingInUnit(row.ifRaw, 'mA')
      : parseReadingInUnit(row.irRaw, 'µA');

    const vTol = forward ? 0.05 : 0.5;
    const iTol = forward ? 2 : zenerReverse ? 2000 : 2;

    const voltageOk =
      parsedV !== null && truthV !== null && Math.abs(parsedV - truthV) <= vTol + 1e-9;
    const currentOk =
      parsedI !== null && truthI !== null && Math.abs(parsedI - truthI) <= iTol + 1e-9;
    const ok = voltageOk && currentOk;
    if (ok) performanceMarks += 1;
    rowResults.push({ chip: slot, reused: false, voltageOk, currentOk, ok });
  });
  if (reusedSlot) notes.push('trial_slot_reused');

  // 4. Calculation & Result with SI Unit (4 marks)
  const trueKnee = spec.kneeV;
  const trueSat = spec.satUa;
  const trueVz = spec.vzV;

  let calcMarks = 0;
  let allUnitsValid = true;
  let missingAnyUnit = false;
  let anyResultEntered = false;

  // Knee voltage (fixed V label, ±0.05 V = 1 LC)
  {
    const trimmed = typeof input.kneeV === 'string' ? input.kneeV.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parseFixedVoltInput(trimmed);
      if (parsed === null) {
        allUnitsValid = false;
      } else if (Math.abs(parsed - trueKnee) <= 0.05 + 1e-9) {
        calcMarks += 1;
      }
    }
  }

  // Reverse saturation current (unit µA required, ±2 µA = 1 LC)
  {
    const trimmed = typeof input.satUa === 'string' ? input.satUa.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const check = checkMeasurement(trimmed, {
        value: trueSat,
        unit: 'µA',
        tolerance: 2,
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

  // Zener breakdown voltage (fixed V label, ±0.5 V = 1 LC)
  {
    const trimmed = typeof input.vzV === 'string' ? input.vzV.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parseFixedVoltInput(trimmed);
      if (parsed === null) {
        allUnitsValid = false;
      } else if (Math.abs(parsed - trueVz) <= 0.5 + 1e-9) {
        calcMarks += 1;
      }
    }
  }

  if (missingAnyUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) {
    calcMarks += 1;
  }

  // 5. Viva (1 mark)
  const vivaMarks = input.vivaCorrect ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Forward circuit verified; the reverse chips were logged with the right bias and component.'
      : !input.circuitVerified && !reverseSetupOk
        ? 'Tap the forward circuit (mA meter in series, voltmeter across the diode) and log chip 5 reverse-diode and chip 6 reverse-Zener.'
        : !input.circuitVerified
          ? 'Reverse chips correct; tap the circuit with the milliammeter in series and the voltmeter across the diode.'
          : 'Circuit verified; log chip 5 with Reverse + Diode and chip 6 with Reverse + Zener.';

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
          ? 'All diode, knee, saturation and Zener formulas confirmed.'
          : 'Confirm the forward equation, knee definition, saturation, Zener regulation and R_s to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 chip rows agree with the active meters within ±1 LC.'
          : performanceMarks + ' of 6 chip rows matched the active meters within ±1 LC.',
      calculation:
        calcMarks === 4
          ? 'Knee voltage, saturation current and Zener breakdown voltage all within tolerance with valid units.'
          : missingAnyUnit
            ? 'Check units (µA for the saturation current; fixed V labels for the knee and V_Z) and re-verify the readings.'
            : 'Check the knee (±0.05 V), saturation current (±2 µA) and breakdown voltage (±0.5 V).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: {
      kneeV: trueKnee,
      satUa: trueSat,
      vzV: trueVz,
    },
  };
}

/** Every hex colour literal used by the Circuit Bench apparatus module (audited for zero blue). */
export function listCircuitBenchHexes(): string[] {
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
