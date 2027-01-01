/**
 * phy-a-12 rate of cooling Lab-Table wiring (MIT License).
 *
 * Rate-of-cooling bridge adapted from the parked thermal bench changeset (rate-of-cooling math only).
 * Everything here is pure: object inventory, the replayable event log and its reducer, the
 * deterministic model clock, the tap-pair activation resolver, seeded spec generation, the
 * guarded viva pick, the 18-mark grading, the reveal/meta builders and the Watch How frames.
 * Zero React, zero wall-clock in state or log, zero unseeded randomness.
 */
import type { ExamMode } from '@/types';
import type { ReadingValue } from '@/types/apparatus';
import type { RubricBreakdown } from '@/types/rubric';
import type { CoachStep } from '@/components/mascot/coachEngine';
import { formatAttemptId, mulberry32, pickOne, randomInt } from '@/utils/seededRandom';
import { gradePhysicsAttempt } from '@/utils/rubricGrader';
import type { TableEvent } from '@/apparatus/shared/lab-table/eventLog';
import {
  createLabObject,
  createTableObjectSet,
  type LabContents,
  type LabObject,
  type TableObjectSet,
} from '@/apparatus/shared/lab-table/objectModel';
import type { TableVerbId } from '@/apparatus/shared/lab-table/verbs';
import type { TableLayoutEntry } from '@/apparatus/shared/lab-table/scene/geometry';
import { COOLING_TABLE_COACH_STEPS } from './coolingTableCoachSteps';

/* --------------------------------- Scope ---------------------------------- */

export const COOLING_TABLE_LAB_IDS = ['phy-a-12-rate-of-cooling'] as const;

export type CoolingTableLabId = (typeof COOLING_TABLE_LAB_IDS)[number];

export function isCoolingTableLab(labId: string): boolean {
  return (COOLING_TABLE_LAB_IDS as readonly string[]).includes(labId);
}

export function coolingTableLabIdOf(labId: string): CoolingTableLabId | null {
  return isCoolingTableLab(labId) ? (labId as CoolingTableLabId) : null;
}

export const COOLING_TABLE_STAGE_ORDER = ['setup', 'observe', 'calculate'] as const;

export type CoolingTableStage = (typeof COOLING_TABLE_STAGE_ORDER)[number];

export const COOLING_TABLE_STAGE_LABELS: Readonly<Record<string, string>> = {
  setup: 'Setup',
  observe: 'Observe',
  calculate: 'Calculate',
};

export const COOLING_TABLE_BADGE = 'Rate of Cooling';
export const COOLING_TABLE_SUBMIT_LABEL = 'Submit Attempt & Grade (18 Verified Marks)';

export const COOLING_TABLE_LABELS = {
  hotWater: 'Hot water',
  roomThermometer: 'Room thermometer',
  calorimeter: 'Copper calorimeter',
  thermometer: 'Thermometer',
  stopclock: 'Stopclock',
  stirrer: 'Stirrer',
} as const;

export const COOLING_TABLE_GUIDED_PLACEHOLDERS = {
  time: 'e.g. 1.0 min…',
  temp: 'e.g. 78.3 °C…',
  excess: 'e.g. 51.3 °C…',
  k: 'e.g. 0.030…',
} as const;

export const COOLING_TABLE_EXAM_PLACEHOLDERS = {
  time: 'value in minutes',
  temp: 'value in degrees Celsius',
  excess: 'value in degrees Celsius',
  k: 'value in min⁻¹',
} as const;

export interface CoolingFormulaOption {
  key: keyof CoolingFormulaChecks;
  label: string;
  marks: number;
}

export const COOLING_TABLE_FORMULA_OPTIONS: readonly CoolingFormulaOption[] = [
  { key: 'proportionality', label: '− dθ/dt ∝ (θ − θ₀)', marks: 1 },
  { key: 'rateEquation', label: '− dθ/dt = k (θ − θ₀)', marks: 1 },
  {
    key: 'logLinear',
    label: 'log₁₀(θ − θ₀) = − k t + c (straight-line form)',
    marks: 2,
  },
  {
    key: 'summaryLaw',
    label:
      'The rate of loss of heat of a body is directly proportional to the excess of its temperature over the temperature of the surroundings, provided the excess is small',
    marks: 1,
  },
] as const;

/* ------------------------------ Object inventory --------------------------- */

const COOLING_TABLE_SHELF_IDS = ['hot-water-bottle', 'room-thermometer'] as const;
const COOLING_TABLE_BENCH_IDS = ['calorimeter', 'thermometer', 'stopclock', 'stirrer'] as const;

export const COOLING_TABLE_OBJECT_IDS = [
  ...COOLING_TABLE_SHELF_IDS,
  ...COOLING_TABLE_BENCH_IDS,
] as const;

const COOLING_TABLE_LAYOUT_ENTRIES: readonly TableLayoutEntry[] = [
  ...COOLING_TABLE_SHELF_IDS.map((id) => ({ id, zone: 'shelf' as const })),
  ...COOLING_TABLE_BENCH_IDS.map((id) => ({ id, zone: 'bench' as const })),
] as const;

const COOLING_OBJECT_LABELS: Readonly<Record<string, string>> = {
  'hot-water-bottle': COOLING_TABLE_LABELS.hotWater,
  'room-thermometer': COOLING_TABLE_LABELS.roomThermometer,
  calorimeter: COOLING_TABLE_LABELS.calorimeter,
  thermometer: COOLING_TABLE_LABELS.thermometer,
  stopclock: COOLING_TABLE_LABELS.stopclock,
  stirrer: COOLING_TABLE_LABELS.stirrer,
};

function labelOf(objectId: string): string {
  return COOLING_OBJECT_LABELS[objectId] ?? objectId;
}

export function coolingTableObjectIds(): readonly string[] {
  return COOLING_TABLE_OBJECT_IDS;
}

export function coolingTableLayoutEntries(): readonly TableLayoutEntry[] {
  return COOLING_TABLE_LAYOUT_ENTRIES;
}

export function coolingTableShelfLegend(): readonly { id: string; label: string }[] {
  return [
    { id: 'hot-water-bottle', label: COOLING_TABLE_LABELS.hotWater },
    { id: 'room-thermometer', label: COOLING_TABLE_LABELS.roomThermometer },
  ];
}

/* ------------------------ Constants, tolerances, salts -------------------- */

export const ROC_THETA0_MIN_TT = 250;
export const ROC_THETA0_MAX_TT = 300;
export const ROC_THETA_START_MIN_TT = 780;
export const ROC_THETA_START_MAX_TT = 880;
export const ROC_K_MIN_MILLI = 15;
export const ROC_K_MAX_MILLI = 60;
export const ROC_STEP_MIN = 1.0;
export const ROC_READINGS = 6;

export const ROC_TIME_TOL_MIN = 0.1;
export const ROC_TEMP_TOL_C = 0.1;
export const ROC_EXCESS_TOL_C = 0.1;
export const ROC_K_TOL_PCT = 2;

export const ROC_SPEC_XOR = 0x726f6301;
export const ROC_VIVA_XOR = 0x726f6302;
export const ROC_DELAY_XOR = 0x726f6304;

/* ---------------------------------- Math ---------------------------------- */

function tidy(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value === 0) return 0;
  return Number(value.toPrecision(12));
}

/** theta(t) = theta0 + (thetaStart - theta0) * 10^(-k t) in degC (base-10 k convention). */
export function coolingThetaC(
  theta0C: number,
  thetaStartC: number,
  kPerMin: number,
  tMin: number,
): number {
  if (
    !Number.isFinite(theta0C) ||
    !Number.isFinite(thetaStartC) ||
    !Number.isFinite(kPerMin) ||
    !Number.isFinite(tMin)
  ) {
    return 0;
  }
  if (kPerMin < 0 || tMin < 0) return 0;
  return tidy(theta0C + (thetaStartC - theta0C) * Math.pow(10, -kPerMin * tMin));
}

/** Excess temperature (theta - theta0) in degC. */
export function coolingExcessC(thetaC: number, theta0C: number): number {
  if (!Number.isFinite(thetaC) || !Number.isFinite(theta0C)) return 0;
  return tidy(thetaC - theta0C);
}

/** log10 of a strictly positive excess; null when the excess is not positive. */
export function coolingLog10Excess(excessC: number): number | null {
  if (!Number.isFinite(excessC) || excessC <= 0) return null;
  return Math.log10(excessC);
}

/** Dormant late-reading offset in +/-[0.05, 0.10] min when enabled, 0 when OFF (schema-only). */
export function computeReadingOffsetMin(seed: number, enabled: boolean): number {
  if (!enabled) return 0;
  const rng = mulberry32(((seed >>> 0) ^ ROC_DELAY_XOR) >>> 0);
  const twentieths = randomInt(rng, 1, 2);
  const sign = rng() < 0.5 ? -1 : 1;
  return tidy((sign * twentieths) / 20);
}

/* ----------------------------- Spec + seeding ------------------------------ */

export interface CoolingReading {
  index: number;
  tMin: number;
  thetaTrueC: number;
  excessTrueC: number;
}

export interface CoolingSpec {
  theta0C: number;
  thetaStartC: number;
  kPerMin: number;
  readings: readonly CoolingReading[];
}

export function buildCoolingSpec(
  theta0C: number,
  thetaStartC: number,
  kPerMin: number,
): CoolingSpec {
  const readings: CoolingReading[] = [];
  for (let index = 0; index < ROC_READINGS; index += 1) {
    const tMin = index * ROC_STEP_MIN;
    const thetaTrueC = coolingThetaC(theta0C, thetaStartC, kPerMin, tMin);
    readings.push({
      index: index + 1,
      tMin,
      thetaTrueC,
      excessTrueC: coolingExcessC(thetaTrueC, theta0C),
    });
  }
  return { theta0C, thetaStartC, kPerMin, readings };
}

/** Guided benchmark: theta0 = 27.0 degC, thetaStart = 82.0 degC, k = 0.030 min^-1. */
export const LEARN_COOLING: CoolingSpec = buildCoolingSpec(27.0, 82.0, 0.03);

/**
 * Deterministic seeded exam spec. Fixed RNG order:
 *   theta0Tenths -> thetaStartTenths -> kThousandths.
 */
export function generateCoolingSpec(seed: number, mode: ExamMode): CoolingSpec {
  if (mode !== 'exam') return LEARN_COOLING;
  const rng = mulberry32(((seed >>> 0) ^ ROC_SPEC_XOR) >>> 0);
  const theta0Tenths = randomInt(rng, ROC_THETA0_MIN_TT, ROC_THETA0_MAX_TT);
  const thetaStartTenths = randomInt(rng, ROC_THETA_START_MIN_TT, ROC_THETA_START_MAX_TT);
  const kThousandths = randomInt(rng, ROC_K_MIN_MILLI, ROC_K_MAX_MILLI);
  return buildCoolingSpec(theta0Tenths / 10, thetaStartTenths / 10, kThousandths / 1000);
}

/* -------------------------- Parsing (bridge-local) ------------------------- */

export const COOLING_SCI_NUMBER_PATTERN = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/;

function coolingTrimmed(raw: string): string {
  return typeof raw === 'string' ? raw.trim().replace(/\u2212/g, '-') : '';
}

function parseWithTails(raw: string, tails: readonly string[]): number | null {
  const text = coolingTrimmed(raw);
  if (!text) return null;
  const match = COOLING_SCI_NUMBER_PATTERN.exec(text);
  if (!match) return null;
  const numeric = Number(match[1]);
  if (!Number.isFinite(numeric)) return null;
  const tailRaw = (match[2] ?? '').trim();
  if (tailRaw === '') return numeric;
  const tail = tailRaw.toLowerCase().replace(/\s+/g, ' ');
  return tails.includes(tail) ? numeric : null;
}

/** Parses a temperature cell: bare number or a trailing degC / deg C / C / celsius. */
export function parseDegreesCInput(raw: string): number | null {
  return parseWithTails(raw, [
    '°c',
    'deg c',
    'degc',
    'c',
    'celsius',
    'degree celsius',
    'degrees celsius',
  ]);
}

/** Parses a minutes cell: bare number or a trailing min / minute / minutes. */
export function parseMinutesInput(raw: string): number | null {
  return parseWithTails(raw, ['min', 'mins', 'minute', 'minutes']);
}

/** Parses a fixed-label result cell: a bare number (scientific notation allowed), nothing else. */
export function parsePlainSciNumber(raw: string): number | null {
  const text = coolingTrimmed(raw);
  if (!text) return null;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/* ----------------------------- State + event log --------------------------- */

export type CoolingTableActionKind =
  | 'note-surroundings'
  | 'fill-start'
  | 'stir'
  | 'advance-minute'
  | 'log-reading';

const COOLING_TABLE_ACTION_KINDS: readonly CoolingTableActionKind[] = [
  'note-surroundings',
  'fill-start',
  'stir',
  'advance-minute',
  'log-reading',
] as const;

const ACTION_VERB: Readonly<Record<CoolingTableActionKind, TableVerbId>> = {
  'note-surroundings': 'place',
  'fill-start': 'pour',
  stir: 'stir',
  'advance-minute': 'place',
  'log-reading': 'place',
};

export interface CoolingTableEvent extends TableEvent {
  action: CoolingTableActionKind;
}

export type CoolingTableEventInput = Omit<CoolingTableEvent, 'seq'>;

export type CoolingTableLog = readonly CoolingTableEvent[];

export interface CoolingTableReadingRecord {
  /** 1..6 reading slot = elapsedMin + 1 at log time. */
  index: number;
  /** 0..5 model clock instant. */
  tMin: number;
  /** coolingThetaC(theta0, thetaStart, k, tMin) at full precision. */
  thetaTrueC: number;
}

export interface CoolingTableState {
  surroundingsNoted: boolean;
  filled: boolean;
  /** Integer 0..5; 0 before fill. */
  elapsedMin: number;
  /** Honest no-change flag (never graded). */
  stirred: boolean;
  readings: readonly CoolingTableReadingRecord[];
}

export function createInitialCoolingState(): CoolingTableState {
  return {
    surroundingsNoted: false,
    filled: false,
    elapsedMin: 0,
    stirred: false,
    readings: [],
  };
}

export function appendCoolingEvent(
  log: CoolingTableLog,
  event: CoolingTableEventInput,
): CoolingTableLog {
  const next: CoolingTableEvent = {
    seq: log.length,
    verb: event.verb,
    action: event.action,
    actorId: event.actorId,
    targetId: event.targetId,
    reactionRuleId: event.reactionRuleId,
  };
  return [...log, next];
}

/** Stable JSON (fixed key order, no whitespace) for `AttemptSubmission.meta` evidence. */
export function coolingTableLogToJson(log: CoolingTableLog): string {
  const rows = log.map((event) => ({
    seq: event.seq,
    verb: event.verb,
    action: event.action,
    actorId: event.actorId,
    targetId: event.targetId,
    reactionRuleId: event.reactionRuleId,
  }));
  return JSON.stringify(rows);
}

/** Parses a log written by `coolingTableLogToJson`; malformed input yields an empty log. */
export function coolingTableLogFromJson(raw: string): CoolingTableLog {
  if (typeof raw !== 'string' || raw.length === 0) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const log: CoolingTableEvent[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const verb = typeof row.verb === 'string' ? (row.verb as TableVerbId) : null;
    const action =
      typeof row.action === 'string' &&
      COOLING_TABLE_ACTION_KINDS.includes(row.action as CoolingTableActionKind)
        ? (row.action as CoolingTableActionKind)
        : null;
    const actorId = typeof row.actorId === 'string' ? row.actorId : null;
    if (!verb || !action || !actorId) continue;
    log.push({
      seq: log.length,
      verb,
      action,
      actorId,
      targetId: typeof row.targetId === 'string' ? row.targetId : null,
      reactionRuleId: typeof row.reactionRuleId === 'string' ? row.reactionRuleId : null,
    });
  }
  return log;
}

/* --------------------------------- Reducer --------------------------------- */

export type CoolingTableMilestone = 'setup_complete' | 'reading_recorded';

export interface CoolingTableActionResult {
  state: CoolingTableState;
  event: CoolingTableEventInput | null;
  verb: TableVerbId;
  guidedCaption: string | null;
  examCaption: string | null;
  mistakeId?: string;
  milestones: readonly CoolingTableMilestone[];
  refused?: boolean;
}

function coolingRefused(
  state: CoolingTableState,
  action: CoolingTableActionKind,
  reason: string,
): CoolingTableActionResult {
  return {
    state,
    event: null,
    verb: ACTION_VERB[action],
    guidedCaption: reason,
    examCaption: reason,
    milestones: [],
    refused: true,
  };
}

function coolingEventFor(
  action: CoolingTableActionKind,
  actorId: string,
  targetId: string | null,
): CoolingTableEventInput {
  return {
    verb: ACTION_VERB[action],
    action,
    actorId,
    targetId,
    reactionRuleId: 'ct-' + action,
  };
}

const NOTE_REFUSAL = 'The surroundings temperature is already noted.';
const FILL_REFUSAL = 'The calorimeter is already filled — log the readings as the water cools.';
const STIR_REFUSAL = 'Fill the calorimeter with hot water first.';
const UNFILLED_REFUSAL = 'Fill the calorimeter with hot water and start the clock first.';
const CLOCK_DONE_REFUSAL =
  'Five minutes done — the six readings span the whole run; log them and read the slope.';

/**
 * One pure cooling step: the deterministic model clock, the two setup flags and the six
 * reading slots. Refusals return the same state, no event and the refusal caption in both
 * modes; `log-reading` carries the shorter Exam Test caption with no truth values.
 */
export function runCoolingAction(
  state: CoolingTableState,
  action: CoolingTableActionKind,
  actorId: string,
  targetId: string | null,
  spec: CoolingSpec,
): CoolingTableActionResult {
  const verb = ACTION_VERB[action];
  const prevComplete = state.surroundingsNoted && state.filled;

  if (action === 'note-surroundings') {
    if (state.surroundingsNoted) return coolingRefused(state, action, NOTE_REFUSAL);
    const next: CoolingTableState = { ...state, surroundingsNoted: true };
    const caption = 'Surroundings temperature noted: θ₀ = ' + spec.theta0C.toFixed(1) + ' °C.';
    return {
      state: next,
      event: coolingEventFor(action, actorId, targetId),
      verb,
      guidedCaption: caption,
      examCaption: caption,
      milestones: !prevComplete && next.surroundingsNoted && next.filled ? ['setup_complete'] : [],
    };
  }

  if (action === 'fill-start') {
    if (state.filled) return coolingRefused(state, action, FILL_REFUSAL);
    const next: CoolingTableState = { ...state, filled: true, elapsedMin: 0, stirred: false };
    const caption =
      'Calorimeter filled about two-thirds with hot water; the t = 0 reading is θ = ' +
      spec.thetaStartC.toFixed(1) +
      ' °C.';
    return {
      state: next,
      event: coolingEventFor(action, actorId, targetId),
      verb,
      guidedCaption: caption,
      examCaption: caption,
      milestones: !prevComplete && next.surroundingsNoted && next.filled ? ['setup_complete'] : [],
    };
  }

  if (action === 'stir') {
    if (!state.filled) return coolingRefused(state, action, STIR_REFUSAL);
    const next: CoolingTableState = { ...state, stirred: true };
    const caption = 'Stirred the water — the thermometer reading is unchanged.';
    return {
      state: next,
      event: coolingEventFor(action, actorId, targetId),
      verb,
      guidedCaption: caption,
      examCaption: caption,
      milestones: [],
    };
  }

  if (action === 'advance-minute') {
    if (!state.filled) return coolingRefused(state, action, UNFILLED_REFUSAL);
    if (state.elapsedMin >= 5) return coolingRefused(state, action, CLOCK_DONE_REFUSAL);
    const elapsedMin = state.elapsedMin + 1;
    const theta = coolingThetaC(spec.theta0C, spec.thetaStartC, spec.kPerMin, elapsedMin);
    const next: CoolingTableState = { ...state, elapsedMin };
    const caption =
      'Clock advanced to t = ' +
      elapsedMin.toFixed(1) +
      ' min — the thermometer reads θ = ' +
      theta.toFixed(1) +
      ' °C.';
    return {
      state: next,
      event: coolingEventFor(action, actorId, targetId),
      verb,
      guidedCaption: caption,
      examCaption: caption,
      milestones: [],
    };
  }

  /* log-reading */
  if (!state.filled) return coolingRefused(state, action, UNFILLED_REFUSAL);
  const slot = state.elapsedMin + 1;
  if (state.readings.some((reading) => reading.index === slot)) {
    return coolingRefused(
      state,
      action,
      'Reading ' + slot + ' is already logged — advance the clock to the next minute.',
    );
  }
  const record: CoolingTableReadingRecord = {
    index: slot,
    tMin: state.elapsedMin,
    thetaTrueC: coolingThetaC(spec.theta0C, spec.thetaStartC, spec.kPerMin, state.elapsedMin),
  };
  const next: CoolingTableState = { ...state, readings: [...state.readings, record] };
  return {
    state: next,
    event: coolingEventFor(action, actorId, targetId),
    verb,
    guidedCaption:
      'Reading ' +
      slot +
      ' logged (t = ' +
      record.tMin.toFixed(1) +
      ' min, θ = ' +
      record.thetaTrueC.toFixed(1) +
      ' °C).',
    examCaption: 'Reading ' + slot + ' logged.',
    milestones: ['reading_recorded'],
  };
}

/** Re-runs one logged event against the state it was played from. */
export function applyCoolingEvent(
  state: CoolingTableState,
  event: CoolingTableEvent,
  spec: CoolingSpec,
): CoolingTableActionResult {
  return runCoolingAction(state, event.action, event.actorId, event.targetId, spec);
}

/** Pure fold over the reducer: replaying a log reproduces the incremental state. */
export function replayCoolingEvents(
  initial: CoolingTableState,
  log: CoolingTableLog,
  spec: CoolingSpec,
): CoolingTableState {
  let state = initial;
  for (const event of log) {
    const result = applyCoolingEvent(state, event, spec);
    if (result.event) state = result.state;
  }
  return state;
}

/** The thermometer reading at the model instant right now. */
export function coolingCurrentThetaC(state: CoolingTableState, spec: CoolingSpec): number {
  if (!state.filled) return spec.theta0C;
  return coolingThetaC(spec.theta0C, spec.thetaStartC, spec.kPerMin, state.elapsedMin);
}

/** Stage rail: setup -> observe -> calculate (a progress strip, never a lock). */
export function deriveCoolingStage(state: CoolingTableState): CoolingTableStage {
  if (!state.filled) return 'setup';
  if (state.readings.length < ROC_READINGS) return 'observe';
  return 'calculate';
}

/* --------------------------- Object-set derivation ------------------------- */

export function coolingTableObjectSet(
  state: CoolingTableState,
  spec: CoolingSpec,
): TableObjectSet {
  const calorimeterContents: LabContents = state.filled
    ? { kind: 'solution', reagents: ['hot-water'], volumeMl: 80, tintHex: '#FFB877' }
    : { kind: 'empty' };
  const objects: LabObject[] = [
    createLabObject({
      id: 'hot-water-bottle',
      kind: 'reagent-bottle',
      label: COOLING_TABLE_LABELS.hotWater,
      slotId: 'shelf-1',
    }),
    createLabObject({
      id: 'room-thermometer',
      kind: 'thermometer',
      label: COOLING_TABLE_LABELS.roomThermometer,
      slotId: 'shelf-2',
      reading: spec.theta0C,
    }),
    createLabObject({
      id: 'calorimeter',
      kind: 'calorimeter',
      label: COOLING_TABLE_LABELS.calorimeter,
      slotId: 'bench-1',
      contents: calorimeterContents,
      hot: state.filled,
    }),
    createLabObject({
      id: 'thermometer',
      kind: 'thermometer',
      label: COOLING_TABLE_LABELS.thermometer,
      slotId: 'bench-2',
      reading: state.filled ? coolingCurrentThetaC(state, spec) : spec.theta0C,
    }),
    createLabObject({
      id: 'stopclock',
      kind: 'stopclock',
      label: COOLING_TABLE_LABELS.stopclock,
      slotId: 'bench-3',
      reading: state.elapsedMin,
    }),
    createLabObject({
      id: 'stirrer',
      kind: 'glass-rod',
      label: COOLING_TABLE_LABELS.stirrer,
      slotId: 'bench-4',
    }),
  ];
  const slots = objects.map((object) => ({ id: object.slotId, kind: object.kind }));
  return createTableObjectSet(objects, slots);
}

/* --------------------------- Tap-tap activation --------------------------- */

export type CoolingTableActivation =
  | { kind: 'pick'; objectId: string }
  | { kind: 'put-down' }
  | { kind: 'inspect' }
  | { kind: 'action'; action: CoolingTableActionKind; actorId: string; targetId: string | null }
  | { kind: 'none'; reason: string };

/**
 * The one tap-tap contract: what does tapping `tappedId` do, given what is in hand?
 * Empty hands pick a movable tool or inspect a fixed instrument; tapping the object in hand
 * puts it down; tapping a second object resolves the pair.
 */
export function resolveCoolingActivation(
  carryId: string | null,
  tappedId: string,
  state: CoolingTableState,
  spec: CoolingSpec,
): CoolingTableActivation {
  void spec;
  if (!(COOLING_TABLE_OBJECT_IDS as readonly string[]).includes(tappedId)) {
    return { kind: 'none', reason: 'That object is not on the bench.' };
  }
  const validCarry =
    carryId && (COOLING_TABLE_OBJECT_IDS as readonly string[]).includes(carryId) ? carryId : null;
  if (!validCarry) {
    if (tappedId === 'room-thermometer') {
      if (!state.surroundingsNoted) {
        return {
          kind: 'action',
          action: 'note-surroundings',
          actorId: 'room-thermometer',
          targetId: null,
        };
      }
      return { kind: 'inspect' };
    }
    if (tappedId === 'stopclock') {
      return { kind: 'action', action: 'advance-minute', actorId: 'stopclock', targetId: null };
    }
    if (tappedId === 'calorimeter' || tappedId === 'thermometer') return { kind: 'inspect' };
    return { kind: 'pick', objectId: tappedId };
  }
  if (validCarry === tappedId) return { kind: 'put-down' };

  if (validCarry === 'hot-water-bottle') {
    if (tappedId === 'calorimeter') {
      return {
        kind: 'action',
        action: 'fill-start',
        actorId: 'hot-water-bottle',
        targetId: 'calorimeter',
      };
    }
    return {
      kind: 'none',
      reason:
        labelOf(validCarry) +
        ' and ' +
        labelOf(tappedId) +
        ' do not do anything together on this bench.',
    };
  }
  if (validCarry === 'stirrer') {
    if (tappedId === 'calorimeter') {
      return { kind: 'action', action: 'stir', actorId: 'stirrer', targetId: 'calorimeter' };
    }
    return {
      kind: 'none',
      reason:
        labelOf(validCarry) +
        ' and ' +
        labelOf(tappedId) +
        ' do not do anything together on this bench.',
    };
  }
  return {
    kind: 'none',
    reason:
      labelOf(validCarry) +
      ' and ' +
      labelOf(tappedId) +
      ' do not do anything together on this bench.',
  };
}

/* ------------------------------- Viva guard ------------------------------- */

export interface CoolingVivaPrompt {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
}

export const ROC_VIVA_POOL: readonly CoolingVivaPrompt[] = [
  {
    id: 'roc-v1',
    question: "Newton's law of cooling holds only when",
    options: [
      'the excess temperature over the surroundings is small',
      'the liquid is boiling',
      'the calorimeter is left open',
      'the room is colder than the water',
    ],
    correctIndex: 0,
    explanation:
      'For small excesses the rate of loss of heat is directly proportional to the excess; at large excesses radiation and convection change character and the simple law fails.',
  },
  {
    id: 'roc-v2',
    question:
      'The excess temperature falls from 55.0 °C to 38.9 °C in 5 minutes. From the log₁₀ plot against t, k is',
    options: ['0.030 min⁻¹', '0.30 min⁻¹', '0.0030 min⁻¹', '3.0 min⁻¹'],
    correctIndex: 0,
    explanation:
      'slope = (log₁₀ 38.9 − log₁₀ 55.0) / 5 = (1.58995 − 1.74036) / 5 = −0.03008 per minute, and the slope of the log₁₀ plot is −k, so k ≈ 0.030 min⁻¹.',
  },
  {
    id: 'roc-v3',
    question: 'A plot of log₁₀(θ − θ₀) against t is a straight line because',
    options: [
      'the excess decays exponentially — the base-10 log of an exponential decay is linear',
      'the thermometer responds linearly',
      'time is always the x-axis',
      'copper makes the cooling linear',
    ],
    correctIndex: 0,
    explanation:
      'If θ − θ₀ = A × 10^(−k t), then log₁₀(θ − θ₀) = log₁₀ A − k t, a straight line against t with slope −k.',
  },
  {
    id: 'roc-v4',
    question: 'Why is the excess temperature plotted instead of the temperature itself?',
    options: [
      'only the excess over the surroundings drives the cooling — subtracting θ₀ removes the baseline the law does not see',
      'excess values look better on graph paper',
      'θ₀ is unknown at the start',
      'the thermometer cannot read absolute θ',
    ],
    correctIndex: 0,
    explanation:
      'The surroundings temperature θ₀ drives nothing on its own; the cooling rate depends only on θ − θ₀, which decays exponentially — a straight line on the log₁₀ plot.',
  },
];

export const ROC_VIVA_WORKED_K = 0.03;
export const ROC_VIVA_SKIP_BAND = 0.0006;

/** Id of the one cooling prompt withheld in exam for this true k, or null when safe. */
export function excludedCoolingVivaId(trueKPerMin: number): string | null {
  if (!Number.isFinite(trueKPerMin)) return 'roc-v2';
  return Math.abs(trueKPerMin - ROC_VIVA_WORKED_K) <= ROC_VIVA_SKIP_BAND + 1e-9
    ? 'roc-v2'
    : null;
}

export function eligibleVivaPool(
  pool: readonly CoolingVivaPrompt[],
  excludedId: string | null,
): readonly CoolingVivaPrompt[] {
  if (excludedId === null) return pool;
  const filtered = pool.filter((prompt) => prompt.id !== excludedId);
  return filtered.length > 0 ? filtered : pool;
}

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
  pool: readonly CoolingVivaPrompt[],
): CoolingVivaPrompt {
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

/** Seeded cooling viva pick + option shuffle; exam withholds the worked prompt in band. */
export function pickCoolingViva(
  seed: number,
  mode: ExamMode = 'learn',
  trueKPerMin?: number,
): CoolingVivaPrompt {
  const rng = mulberry32(((seed >>> 0) ^ ROC_VIVA_XOR) >>> 0);
  const exam = mode === 'exam';
  const truth =
    typeof trueKPerMin === 'number' && Number.isFinite(trueKPerMin)
      ? trueKPerMin
      : exam
        ? generateCoolingSpec(seed, 'exam').kPerMin
        : Number.NaN;
  const pool = eligibleVivaPool(ROC_VIVA_POOL, exam ? excludedCoolingVivaId(truth) : null);
  return pickShuffledPrompt(rng, pool);
}

/** True when a viva prompt cannot restate the seeded exam truth. */
export function coolingVivaPromptSafe(prompt: CoolingVivaPrompt, spec: CoolingSpec): boolean {
  return (
    prompt.id !== 'roc-v2' || Math.abs(spec.kPerMin - ROC_VIVA_WORKED_K) > ROC_VIVA_SKIP_BAND + 1e-9
  );
}

/** Table viva pick for one seeded bench spec (the grading component calls this). */
export function pickCoolingTableViva(
  seed: number,
  mode: ExamMode,
  spec: CoolingSpec,
): CoolingVivaPrompt {
  return pickCoolingViva(seed, mode, spec.kPerMin);
}

/* ---------------------------- Grading helpers ----------------------------- */

export interface CoolingFormulaChecks {
  proportionality: boolean;
  rateEquation: boolean;
  logLinear: boolean;
  summaryLaw: boolean;
}

export interface CoolingAttemptRow {
  trialSlot: number;
  timeRaw: string;
  tempRaw: string;
  excessRaw: string;
}

/** Captured at logging: the reading instant the row was logged against. */
export interface CoolingRowTruth {
  index: number;
  tMin: number;
  thetaTrueC: number;
}

export interface CoolingRowVerdict {
  trialSlot: number;
  reused: boolean;
  timeOk: boolean;
  tempOk: boolean;
  excessOk: boolean;
  ok: boolean;
}

export interface CoolingAttemptInput {
  spec: CoolingSpec;
  /** Dormant late-reading offset (0 on the clean bench; never enters graded state). */
  trueReadingOffsetMin?: number;
  formulaFlags: CoolingFormulaChecks;
  surroundingsNoted: boolean;
  filled: boolean;
  rows: readonly CoolingAttemptRow[];
  truths: readonly CoolingRowTruth[];
  kFromSlopeResult: string;
  vivaCorrect: boolean;
}

export interface CoolingGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  rowResults: CoolingRowVerdict[];
  trueValues: {
    kPerMin: number;
    theta0C: number;
    thetaStartC: number;
  };
}

interface ReadinessItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

/** Exported alias of the local practice-readiness item shape (no barrel name clash). */
export type CoolingReadinessItem = ReadinessItem;

/**
 * Grades a full rate-of-cooling attempt against the 18-mark Physics scheme:
 *   - Formula & Principle: 5 (1 + 1 + 2 + 1 over the four checked statements)
 *   - Apparatus Setup: 2 (surroundings noted 1 + calorimeter filled 1)
 *   - Performance & Observations: 6 (1 per reading: time +/-0.1 min, temp +/-0.1 degC of
 *     the captured truth, excess consistent with the own temp cell and theta0 +/-0.1 degC)
 *   - Calculation & Result with SI Unit: 4 (k from the log-plot slope +/-2% = 3, +1 unit)
 *   - Viva: 1
 */
export function gradeCoolingAttempt(input: CoolingAttemptInput): CoolingGradeResult {
  const notes: string[] = [];
  const spec = input.spec;
  const trueK = Number.isFinite(spec.kPerMin) && spec.kPerMin > 0 ? spec.kPerMin : 0;
  const theta0C = Number.isFinite(spec.theta0C) ? spec.theta0C : 0;
  const thetaStartC = Number.isFinite(spec.thetaStartC) ? spec.thetaStartC : 0;
  void input.trueReadingOffsetMin;

  // 1. Formula & Principle (5 marks: 1 + 1 + 2 + 1)
  const flags = input.formulaFlags;
  const formulaMarks =
    (flags && flags.proportionality === true ? 1 : 0) +
    (flags && flags.rateEquation === true ? 1 : 0) +
    (flags && flags.logLinear === true ? 2 : 0) +
    (flags && flags.summaryLaw === true ? 1 : 0);

  // 2. Apparatus Setup (2 marks: the two tracked table actions)
  const setupMarks =
    (input.surroundingsNoted === true ? 1 : 0) + (input.filled === true ? 1 : 0);

  // 3. Performance & Observations (6 marks: 1 per reading slot, max 6 rows)
  let performanceMarks = 0;
  let reusedSlot = false;
  let timeOff = false;
  let tempOff = false;
  let excessOff = false;
  const usedSlots = new Set<number>();
  const rowResults: CoolingRowVerdict[] = [];
  const rows = Array.isArray(input.rows) ? input.rows : [];
  const truths = Array.isArray(input.truths) ? input.truths : [];

  rows.forEach((row, index) => {
    const slot =
      row && typeof row.trialSlot === 'number' && Number.isFinite(row.trialSlot)
        ? Math.trunc(row.trialSlot)
        : Number.NaN;
    const slotValid =
      Number.isFinite(slot) &&
      slot >= 1 &&
      slot <= ROC_READINGS &&
      index < ROC_READINGS &&
      !usedSlots.has(slot);
    if (!slotValid) {
      reusedSlot = true;
      rowResults.push({
        trialSlot: Number.isFinite(slot) ? slot : 0,
        reused: true,
        timeOk: false,
        tempOk: false,
        excessOk: false,
        ok: false,
      });
      return;
    }
    usedSlots.add(slot);

    const truth = truths[index];
    const truthT = truth && Number.isFinite(truth.tMin) ? truth.tMin : null;
    const truthTheta = truth && Number.isFinite(truth.thetaTrueC) ? truth.thetaTrueC : null;

    const parsedTime = parseMinutesInput(row.timeRaw);
    const parsedTemp = parseDegreesCInput(row.tempRaw);
    const parsedExcess = parseDegreesCInput(row.excessRaw);

    const timeOk =
      parsedTime !== null &&
      truthT !== null &&
      Math.abs(parsedTime - truthT) <= ROC_TIME_TOL_MIN + 1e-9;
    const tempOk =
      parsedTemp !== null &&
      truthTheta !== null &&
      Math.abs(parsedTemp - truthTheta) <= ROC_TEMP_TOL_C + 1e-9;
    const ownExcess = parsedTemp !== null ? parsedTemp - theta0C : null;
    const excessOk =
      parsedExcess !== null &&
      ownExcess !== null &&
      Math.abs(parsedExcess - ownExcess) <= ROC_EXCESS_TOL_C + 1e-9;

    const ok = timeOk && tempOk && excessOk;
    if (ok) performanceMarks += 1;
    if (!timeOk) timeOff = true;
    if (!tempOk) tempOff = true;
    if (!excessOk) excessOff = true;
    rowResults.push({
      trialSlot: slot,
      reused: false,
      timeOk,
      tempOk,
      excessOk,
      ok,
    });
  });
  if (reusedSlot) notes.push('trial_slot_reused');
  if (timeOff) notes.push('time_off');
  if (tempOff) notes.push('temp_off');
  if (excessOff) notes.push('excess_off');

  // 4. Calculation & Result with SI Unit (4 marks: k 3 + unit 1)
  let calcMarks = 0;
  let allUnitsValid = true;
  let missingOrWrongUnit = false;
  let anyResultEntered = false;

  {
    const trimmed = typeof input.kFromSlopeResult === 'string' ? input.kFromSlopeResult.trim() : '';
    if (!trimmed) {
      allUnitsValid = false;
    } else {
      anyResultEntered = true;
      const parsed = parsePlainSciNumber(trimmed);
      if (parsed === null) {
        allUnitsValid = false;
        missingOrWrongUnit = true;
      } else if (
        trueK > 0 &&
        Math.abs(parsed - trueK) <= (ROC_K_TOL_PCT / 100) * trueK + 1e-12
      ) {
        calcMarks += 3;
      }
    }
  }

  if (missingOrWrongUnit) notes.push('missing_or_wrong_unit');
  if (anyResultEntered && allUnitsValid) calcMarks += 1;

  // 5. Viva (1 mark)
  const vivaMarks = input.vivaCorrect === true ? 1 : 0;

  const setupFeedback =
    setupMarks === 2
      ? 'Surroundings noted and the calorimeter is filled two-thirds with hot water.'
      : input.surroundingsNoted !== true && input.filled !== true
        ? 'Note the temperature of the surroundings and fill the calorimeter two-thirds with hot water.'
        : input.surroundingsNoted !== true
          ? 'Calorimeter filled; note the temperature of the surroundings θ₀ from the room thermometer.'
          : 'Surroundings noted; fill the calorimeter about two-thirds with hot water to start the clock.';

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
          ? "Newton's proportionality, the rate equation, the straight-line log form and the law statement confirmed."
          : 'Confirm − dθ/dt ∝ (θ − θ₀), − dθ/dt = k (θ − θ₀), log₁₀(θ − θ₀) = − k t + c and the law statement to earn the full 5 marks.',
      setup: setupFeedback,
      performance:
        performanceMarks === 6
          ? 'All 6 readings match the captured truth: time ±0.1 min, temperature ±0.1 °C and excess consistent with your own temp cell and the θ₀ badge.'
          : performanceMarks +
            ' of 6 readings matched the captured bench truth within the least-count tolerances.',
      calculation:
        calcMarks === 4
          ? 'The cooling constant k from the log-plot slope matches the true value within ±2% with a valid unit.'
          : missingOrWrongUnit
            ? 'Check the result cell carries a plain number in the fixed min⁻¹ label and re-verify k.'
            : 'Plot log₁₀(θ − θ₀) against t in minutes: the slope is −k, so k = −slope (±2%).',
      viva: vivaMarks === 1 ? 'Viva answer correct.' : 'Review the viva question explanation below.',
    },
  );

  return {
    breakdown,
    notes,
    rowResults,
    trueValues: {
      kPerMin: trueK,
      theta0C,
      thetaStartC,
    },
  };
}

export interface CheckCoolingKResult {
  ok: boolean;
  hint: string;
}

/** Guided-only Check for the k cell: within +/-2% of the seeded k, plain-number only. */
export function checkCoolingKInput(raw: string, spec: CoolingSpec): CheckCoolingKResult {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    return { ok: false, hint: 'Type k as a plain number in min⁻¹ (e.g. 0.030).' };
  }
  const parsed = parsePlainSciNumber(trimmed);
  if (parsed === null) {
    return { ok: false, hint: 'Type k as a plain number in min⁻¹ (e.g. 0.030).' };
  }
  const trueK = Number.isFinite(spec.kPerMin) && spec.kPerMin > 0 ? spec.kPerMin : 0;
  if (trueK > 0 && Math.abs(parsed - trueK) <= (ROC_K_TOL_PCT / 100) * trueK + 1e-12) {
    return { ok: true, hint: 'k matches the log-plot slope within ±2%.' };
  }
  return {
    ok: false,
    hint: 'Not within ±2% — take slope = (log₁₀ excess₂ − log₁₀ excess₁) / (t₂ − t₁) and k = −slope.',
  };
}

/** Five-item practice readiness checklist (practice feedback only, never exam marks). */
export function deriveCoolingTableReadiness(input: CoolingAttemptInput): ReadinessItem[] {
  const graded = gradeCoolingAttempt(input);
  const earnedOf = (itemId: string): number =>
    graded.breakdown.items.find((item) => item.id === itemId)?.earned ?? 0;
  const formulaFull = earnedOf('formula') >= 5;
  const setupFull = input.surroundingsNoted === true && input.filled === true;
  const okRows = graded.rowResults.filter((row) => row.ok).length;
  const resultFull = earnedOf('calculation') >= 4;
  const vivaOk = input.vivaCorrect === true;
  return [
    {
      id: 'ct-formula',
      label: 'Formula & Principle confirmed',
      passed: formulaFull,
      detail: formulaFull
        ? 'All four statements confirmed (5 marks).'
        : 'Tick the four formula and principle statements.',
    },
    {
      id: 'ct-setup',
      label: 'Surroundings noted & calorimeter filled',
      passed: setupFull,
      detail: setupFull
        ? 'θ₀ noted and the hot water poured two-thirds full.'
        : 'Tap the room thermometer, then pour hot water into the calorimeter.',
    },
    {
      id: 'ct-readings',
      label: 'Six readings logged',
      passed: okRows >= ROC_READINGS,
      detail: okRows + ' of 6 readings within tolerance.',
    },
    {
      id: 'ct-result',
      label: 'Cooling constant k from the log plot',
      passed: resultFull,
      detail: resultFull
        ? 'k matches within ±2% with a valid unit.'
        : 'Plot log₁₀(θ − θ₀) against t and enter k = −slope (±2%).',
    },
    {
      id: 'ct-viva',
      label: 'Viva answered correctly',
      passed: vivaOk,
      detail: vivaOk ? 'Viva answer correct.' : 'Choose the correct viva option.',
    },
  ];
}

export interface CoolingTableAttemptResult extends CoolingGradeResult {
  readiness: ReadinessItem[];
}

export function deriveCoolingTableAttempt(input: CoolingAttemptInput): CoolingTableAttemptResult {
  const graded = gradeCoolingAttempt(input);
  const readiness = deriveCoolingTableReadiness(input);
  const passed = readiness.filter((item) => item.passed).length;
  return {
    ...graded,
    notes: [...graded.notes, 'practice-readiness-items:' + passed + '/' + readiness.length],
    readiness,
  };
}

/** One logged row as the catalog's three observation cells (trimmed raw strings). */
export function coolingTableObservationValues(
  row: Pick<CoolingAttemptRow, 'timeRaw' | 'tempRaw' | 'excessRaw'>,
): Record<string, ReadingValue> {
  return {
    time: typeof row.timeRaw === 'string' ? row.timeRaw.trim() : '',
    temp: typeof row.tempRaw === 'string' ? row.tempRaw.trim() : '',
    excess: typeof row.excessRaw === 'string' ? row.excessRaw.trim() : '',
  };
}

/* ---------------------------------- Meta ---------------------------------- */

export interface CoolingTableMetaArgs {
  spec: CoolingSpec;
  seed: number;
  log: CoolingTableLog;
}

/** Post-submit evidence block: seeded truths, attempt id and the replayable log. */
export function buildCoolingTableMeta(args: CoolingTableMetaArgs): Record<string, ReadingValue> {
  const { spec, seed, log } = args;
  const perReadingTruths = spec.readings
    .map(
      (reading) =>
        'R' +
        reading.index +
        ' t=' +
        reading.tMin.toFixed(1) +
        'min theta=' +
        reading.thetaTrueC.toFixed(2) +
        'C',
    )
    .join('; ');
  return {
    trueKPerMin: spec.kPerMin.toFixed(3),
    theta0C: spec.theta0C.toFixed(1),
    thetaStartC: spec.thetaStartC.toFixed(1),
    perReadingTruths,
    attemptId: formatAttemptId(seed),
    tableLog: coolingTableLogToJson(log),
  };
}

/* --------------------------------- Reveal --------------------------------- */

export interface CoolingTableReveal {
  title: string;
  ariaLabel: string;
  lines: readonly string[];
}

export function buildCoolingTableReveal(spec: CoolingSpec): CoolingTableReveal {
  const lines: string[] = [
    'Cooling constant k = ' +
      spec.kPerMin.toFixed(3) +
      ' min⁻¹ · Surroundings θ₀ = ' +
      spec.theta0C.toFixed(1) +
      ' °C · Starting temperature θ = ' +
      spec.thetaStartC.toFixed(1) +
      ' °C',
  ];
  for (const reading of spec.readings) {
    lines.push(
      't = ' +
        reading.tMin.toFixed(1) +
        ' min: θ = ' +
        reading.thetaTrueC.toFixed(1) +
        ' °C, excess = ' +
        reading.excessTrueC.toFixed(1) +
        ' °C',
    );
  }
  return {
    title: 'Reference Values & Viva Explanation',
    ariaLabel: 'Reference values and viva explanation',
    lines,
  };
}

/* ------------------------------ Demo frames ------------------------------- */

export interface CoolingTableDemoFrame {
  id: string;
  /** A legal event-log prefix: replaying it reproduces this frame's bench state. */
  events: CoolingTableLog;
  caption: string;
  focusObjectId: string;
}

interface CoolingDemoBeat {
  action: CoolingTableActionKind;
  actorId: string;
  targetId: string | null;
}

const DEMO_NOTE: CoolingDemoBeat = {
  action: 'note-surroundings',
  actorId: 'room-thermometer',
  targetId: null,
};
const DEMO_FILL: CoolingDemoBeat = {
  action: 'fill-start',
  actorId: 'hot-water-bottle',
  targetId: 'calorimeter',
};
const DEMO_LOG: CoolingDemoBeat = { action: 'log-reading', actorId: 'calorimeter', targetId: null };
const DEMO_STEP: CoolingDemoBeat = { action: 'advance-minute', actorId: 'stopclock', targetId: null };
const DEMO_STEP_PAIR: readonly CoolingDemoBeat[] = [DEMO_LOG, DEMO_STEP];

const DEMO_PREFIX_NOTE: readonly CoolingDemoBeat[] = [DEMO_NOTE];
const DEMO_PREFIX_FILL: readonly CoolingDemoBeat[] = [...DEMO_PREFIX_NOTE, DEMO_FILL];
const DEMO_PREFIX_MINUTE_1: readonly CoolingDemoBeat[] = [...DEMO_PREFIX_FILL, ...DEMO_STEP_PAIR];
const DEMO_PREFIX_MINUTE_3: readonly CoolingDemoBeat[] = [
  ...DEMO_PREFIX_MINUTE_1,
  ...DEMO_STEP_PAIR,
  ...DEMO_STEP_PAIR,
];
const DEMO_PREFIX_MINUTE_5: readonly CoolingDemoBeat[] = [
  ...DEMO_PREFIX_MINUTE_3,
  ...DEMO_STEP_PAIR,
  ...DEMO_STEP_PAIR,
];
const DEMO_PREFIX_PLOT: readonly CoolingDemoBeat[] = [...DEMO_PREFIX_MINUTE_5, DEMO_LOG];

const DEMO_PREFIXES: readonly (readonly CoolingDemoBeat[])[] = [
  DEMO_PREFIX_NOTE,
  DEMO_PREFIX_FILL,
  DEMO_PREFIX_MINUTE_1,
  DEMO_PREFIX_MINUTE_3,
  DEMO_PREFIX_MINUTE_5,
  DEMO_PREFIX_PLOT,
];

const DEMO_FRAME_META: readonly { id: string; caption: string; focusObjectId: string }[] = [
  {
    id: 'lt-demo-note',
    caption:
      'Note the surroundings first: θ₀ = 27.0 °C — every excess reading is measured from here.',
    focusObjectId: 'room-thermometer',
  },
  {
    id: 'lt-demo-fill',
    caption:
      'Fill the calorimeter two-thirds with hot water and start: at t = 0 the thermometer reads θ = 82.0 °C, excess 55.0 °C.',
    focusObjectId: 'calorimeter',
  },
  {
    id: 'lt-demo-minute-1',
    caption:
      'One minute on, θ = 78.3 °C — excess 51.3 °C; log time, temperature and excess.',
    focusObjectId: 'calorimeter',
  },
  {
    id: 'lt-demo-minute-3',
    caption:
      't = 3 min: θ = 71.7 °C, excess 44.7 °C — the excess shrinks slower and slower as the water approaches the room.',
    focusObjectId: 'calorimeter',
  },
  {
    id: 'lt-demo-minute-5',
    caption:
      't = 5 min: θ = 65.9 °C, excess 38.9 °C — six readings span the whole cooling curve, still well above room.',
    focusObjectId: 'calorimeter',
  },
  {
    id: 'lt-demo-log-plot',
    caption:
      "Plot log₁₀(excess) against t: the points fall on a straight line of slope −0.030 per minute — Newton's law of cooling verified.",
    focusObjectId: 'calorimeter',
  },
];

/**
 * Runs a beat list through the real reducer so each frame's events carry the same rule
 * ids and state a student session would log (the frame IS a legal log prefix).
 */
function foldDemoBeats(beats: readonly CoolingDemoBeat[], spec: CoolingSpec): CoolingTableLog {
  let state = createInitialCoolingState();
  let log: CoolingTableLog = [];
  for (const beat of beats) {
    const result = runCoolingAction(state, beat.action, beat.actorId, beat.targetId, spec);
    if (result.event) {
      log = appendCoolingEvent(log, result.event);
      state = result.state;
    }
  }
  return log;
}

/** Six Watch How frames: replayable event-log prefixes against the guided benchmark. */
export const COOLING_TABLE_DEMO_FRAMES: readonly CoolingTableDemoFrame[] = DEMO_FRAME_META.map(
  (meta, index) => ({
    id: meta.id,
    events: foldDemoBeats(DEMO_PREFIXES[index] ?? [], LEARN_COOLING),
    caption: meta.caption,
    focusObjectId: meta.focusObjectId,
  }),
);

/* --------------------------------- Wiring --------------------------------- */

export interface CoolingTableWiring {
  labId: CoolingTableLabId;
  coachSteps: readonly CoachStep[];
  demoFrames: readonly CoolingTableDemoFrame[];
  stageOrder: readonly string[];
  stageLabels: Readonly<Record<string, string>>;
  shelfLegend: readonly { id: string; label: string }[];
  layoutEntries: readonly TableLayoutEntry[];
  objectIds: readonly string[];
  generateSpec(seed: number, mode: ExamMode): CoolingSpec;
  pickViva(seed: number, mode: ExamMode, spec: CoolingSpec): CoolingVivaPrompt;
  badge: string;
}

const COOLING_TABLE_WIRING: CoolingTableWiring = {
  labId: 'phy-a-12-rate-of-cooling',
  coachSteps: COOLING_TABLE_COACH_STEPS,
  demoFrames: COOLING_TABLE_DEMO_FRAMES,
  stageOrder: COOLING_TABLE_STAGE_ORDER,
  stageLabels: COOLING_TABLE_STAGE_LABELS,
  shelfLegend: coolingTableShelfLegend(),
  layoutEntries: coolingTableLayoutEntries(),
  objectIds: coolingTableObjectIds(),
  generateSpec: (seed, mode) => generateCoolingSpec(seed, mode),
  pickViva: (seed, mode, spec) => pickCoolingTableViva(seed, mode, spec),
  badge: COOLING_TABLE_BADGE,
};

/** Unknown lab ids fall back to the cooling wiring and never crash. */
export function getCoolingTableWiring(labId: string): CoolingTableWiring {
  void labId;
  return COOLING_TABLE_WIRING;
}

/* --------------------------- Read-only audit helpers ---------------------- */

const COOLING_TABLE_HEXES = [
  '#FFB877',
  '#FFA559',
  '#F3722C',
  '#E09F1F',
  '#E63935',
  '#FFF4E6',
  '#F3E8DC',
] as const;

/** Every hex literal this bridge paints with (warm palette only, for the zero-blue audit). */
export function listCoolingTableHexes(): string[] {
  return [...COOLING_TABLE_HEXES];
}
