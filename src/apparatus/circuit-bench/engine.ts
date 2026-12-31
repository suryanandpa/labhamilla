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

type ElectricalUnit = 'A' | 'V' | 'Ω';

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
