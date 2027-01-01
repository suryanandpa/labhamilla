/**
 * che-02 acidimetry / che-03 alkalimetry Lab-Table wiring (MIT License).
 *
 * THE titration cross-rig bridge: this module imports the frozen titration engine by
 * direct module path (never the rig's barrel) and only CALLS it — every frozen export
 * stays untouched. Everything here is pure: object inventory, the replayable event log
 * and its reducer wrapping the frozen engine, the tap-pair activation resolver, the
 * reading/concordance pipeline, the pre-gate, the guarded viva pick, the reveal/meta
 * builders and the Watch How frames.
 */
import type { ExamMode } from '@/types';
import type { ReadingValue } from '@/types/apparatus';
import type { RubricBreakdown } from '@/types/rubric';
import type { CoachStep } from '@/components/mascot/coachEngine';
import { formatAttemptId } from '@/utils/seededRandom';
import { checkMeasurement } from '@/utils/unitChecker';
import {
  BURETTE_CAPACITY_HUNDREDTHS,
  PIPETTE_VOLUME_ML,
  TITRATION_PALETTE,
  analyseConcordance,
  buildReadinessChecklist,
  clampBurette,
  deriveFlaskState,
  formatBuretteReading,
  generateTitrationSpec,
  gradeTitrationAttempt,
  isWithinOneMlBelowEndpoint,
  massPerLitreFromNormality,
  normalityFromTitre,
  pickTitrationViva,
  trialObservationValues,
  trialTitreHundredths,
  type ConcordanceResult,
  type EndpointQuality,
  type FlaskState,
  type ReadinessItem,
  type TitrationSpec,
  type TitrationVivaPrompt,
} from '../titration-rig/engine';
import {
  getTitrationPreset,
  listPresetHexes,
  type TitrationLabId,
  type TitrationPreset,
} from '../titration-rig/titrationPresets';
import {
  deriveBenchStage,
  isSetupComplete,
  nextSetupAction,
  type BenchStage,
  type SetupActionInput,
} from '../titration-rig/benchStage';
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
import { TITRATION_TABLE_COACH_STEPS } from './titrationTableCoachSteps';

/* --------------------------- Values re-exported for the UI ---------------- */

export {
  BURETTE_CAPACITY_HUNDREDTHS,
  CHEMISTRY_PAPER_TOTAL_MARKS,
  CHEMISTRY_RECORD_BOOK_MARKS,
  INTERNAL_SPLIT_NOTE,
  PIPETTE_VOLUME_ML,
  PRE_GATE_SECONDS,
  emptyPreGateChecksFor,
  formatBuretteReading,
  isPreGateComplete,
} from '../titration-rig/engine';
export { isSetupComplete, nextSetupAction };
export type {
  ConcordanceResult,
  EndpointQuality,
  FlaskState,
  PreGateChecks,
  PreGateItemSpec,
  ReadinessInput,
  ReadinessItem,
  TitrationSpec,
  TitrationVivaPrompt,
} from '../titration-rig/engine';
export type { TitrationLabId, TitrationPreset } from '../titration-rig/titrationPresets';
export type { BenchStage, SetupActionInput } from '../titration-rig/benchStage';

/* --------------------------------- Scope ---------------------------------- */

export const TITRATION_TABLE_LAB_IDS = [
  'che-02-acidimetry-titration',
  'che-03-alkalimetry-titration',
] as const;

export type TitrationTableLabId = (typeof TITRATION_TABLE_LAB_IDS)[number];

export function isTitrationTableLab(labId: string): boolean {
  return (TITRATION_TABLE_LAB_IDS as readonly string[]).includes(labId);
}

export function titrationTableLabIdOf(labId: string): TitrationLabId | null {
  return isTitrationTableLab(labId) ? (labId as TitrationLabId) : null;
}

export const TITRATION_TABLE_BADGES: Readonly<Record<TitrationTableLabId, string>> = {
  'che-02-acidimetry-titration': 'Acidimetry',
  'che-03-alkalimetry-titration': 'Alkalimetry',
};

export const TITRATION_TABLE_STAGE_ORDER = ['gate', 'setup', 'titrate', 'calculate'] as const;

export const TITRATION_TABLE_STAGE_LABELS: Readonly<Record<string, string>> = {
  gate: 'Gate',
  setup: 'Setup',
  titrate: 'Titrate',
  calculate: 'Calculate',
};

export const TITRATION_TABLE_SUBMIT_LABEL = 'Submit Attempt & Grade (5 Verified Marks)';

export const TITRATION_TABLE_EXAM_PLACEHOLDERS = {
  v1: 'mean V1 in mL',
  n2: 'N2 in N',
  mass: 'mass in g/L',
} as const;

export function TITRATION_TABLE_GUIDED_PLACEHOLDERS(preset: TitrationPreset): {
  v1: string;
  n2: string;
  mass: string;
} {
  return {
    v1: 'e.g. 16.00 mL',
    n2: 'e.g. 0.0800 N',
    mass: preset.ui.calcMassPlaceholder,
  };
}

export const TITRATION_TABLE_INITIAL_TEMPERATURE_C = 27;

export const TITRATION_TABLE_STOPS = {
  streamHalf: 50,
  streamFull: 100,
  dropFine: 5,
  dropStandard: 10,
} as const;

/* ------------------------------ Object inventory --------------------------- */

export const TITRATION_TABLE_LABELS: Readonly<
  Record<TitrationTableLabId, { given: string; medium: string }>
> = {
  'che-02-acidimetry-titration': { given: 'Given HCl', medium: 'Phenolphthalein' },
  'che-03-alkalimetry-titration': { given: 'Given NaOH', medium: 'Methyl orange' },
};

export const TITRATION_TABLE_FIXED_LABELS = {
  wash: 'Distilled water',
  pipette: '20 mL pipette',
  burette: 'Burette (50 mL)',
  flask: 'Conical flask (250 mL)',
} as const;

const TITRATION_TABLE_SHELF_IDS = [
  'std-bottle',
  'given-bottle',
  'medium-bottle',
  'wash-bottle',
] as const;
const TITRATION_TABLE_BENCH_IDS = ['pipette', 'burette', 'flask'] as const;

const TITRATION_TABLE_OBJECT_IDS: readonly string[] = [
  ...TITRATION_TABLE_SHELF_IDS,
  ...TITRATION_TABLE_BENCH_IDS,
] as const;

const TITRATION_TABLE_LAYOUT_ENTRIES: readonly TableLayoutEntry[] = [
  ...TITRATION_TABLE_SHELF_IDS.map((id) => ({ id, zone: 'shelf' as const })),
  ...TITRATION_TABLE_BENCH_IDS.map((id) => ({ id, zone: 'bench' as const })),
] as const;

function labelsForPreset(preset: TitrationPreset): { given: string; medium: string } {
  if (preset.labId === 'che-03-alkalimetry-titration') {
    return TITRATION_TABLE_LABELS['che-03-alkalimetry-titration'];
  }
  return TITRATION_TABLE_LABELS['che-02-acidimetry-titration'];
}

function labelById(preset: TitrationPreset, id: string): string {
  const labels = labelsForPreset(preset);
  switch (id) {
    case 'std-bottle':
      return preset.titrant.buretteLabel;
    case 'given-bottle':
      return labels.given;
    case 'medium-bottle':
      return labels.medium;
    case 'wash-bottle':
      return TITRATION_TABLE_FIXED_LABELS.wash;
    case 'pipette':
      return TITRATION_TABLE_FIXED_LABELS.pipette;
    case 'burette':
      return TITRATION_TABLE_FIXED_LABELS.burette;
    case 'flask':
      return TITRATION_TABLE_FIXED_LABELS.flask;
    default:
      return id;
  }
}

export function titrationTableObjectIds(labId: string): readonly string[] {
  void labId;
  return TITRATION_TABLE_OBJECT_IDS;
}

export function titrationTableLayoutEntries(labId: string): readonly TableLayoutEntry[] {
  void labId;
  return TITRATION_TABLE_LAYOUT_ENTRIES;
}

export function titrationTableShelfLegend(
  preset: TitrationPreset,
): readonly { id: string; label: string }[] {
  const labels = labelsForPreset(preset);
  return [
    { id: 'std-bottle', label: preset.titrant.buretteLabel },
    { id: 'given-bottle', label: labels.given },
    { id: 'medium-bottle', label: labels.medium },
    { id: 'wash-bottle', label: TITRATION_TABLE_FIXED_LABELS.wash },
  ];
}

/* ----------------------------- State + event log --------------------------- */

export type TitrationTableActionKind =
  | 'start-gate'
  | 'fill-burette'
  | 'pipette-draw'
  | 'pipette-deliver'
  | 'add-medium'
  | 'wash-flask'
  | 'dispense'
  | 'swirl'
  | 'log-trial'
  | 'discard-trial';

const TITRATION_TABLE_ACTION_KINDS: readonly TitrationTableActionKind[] = [
  'start-gate',
  'fill-burette',
  'pipette-draw',
  'pipette-deliver',
  'add-medium',
  'wash-flask',
  'dispense',
  'swirl',
  'log-trial',
  'discard-trial',
] as const;

const ACTION_VERB: Readonly<Record<TitrationTableActionKind, TableVerbId>> = {
  'start-gate': 'place',
  'fill-burette': 'pour',
  'pipette-draw': 'dip',
  'pipette-deliver': 'pour',
  'add-medium': 'pour',
  'wash-flask': 'pour',
  dispense: 'pour',
  swirl: 'swirl',
  'log-trial': 'place',
  'discard-trial': 'drain',
};

const ACCEPTED_DISPENSE_STEPS: readonly number[] = [
  TITRATION_TABLE_STOPS.dropFine,
  TITRATION_TABLE_STOPS.dropStandard,
  TITRATION_TABLE_STOPS.streamHalf,
  TITRATION_TABLE_STOPS.streamFull,
];

export interface TitrationTableEvent extends TableEvent {
  action: TitrationTableActionKind;
  /** Present only on `dispense`: 5 | 10 | 50 | 100 (hundredths of a mL). */
  stepHundredths?: number;
}

export type TitrationTableEventInput = Omit<TitrationTableEvent, 'seq'>;

export type TitrationTableLog = readonly TitrationTableEvent[];

export interface TitrationTableTrialRecord {
  /** 1-based, equals the trial count at append time. */
  trial: number;
  initialHundredths: number;
  finalHundredths: number;
  /** trialTitreHundredths(initial, final). */
  deliveredHundredths: number;
  endpointQuality: EndpointQuality;
}

export interface TitrationTableState {
  gateCleared: boolean;
  buretteFilled: boolean;
  bubbleRemoved: boolean;
  /** Absolute burette reading (0..5000). */
  buretteHundredths: number;
  /** Initial burette reading of the current trial. */
  trialStartHundredths: number;
  pipetteLoaded: boolean;
  titrandAdded: boolean;
  mediumAdded: boolean;
  temperatureC: number;
  warmedIdeally: boolean;
  swirled: boolean;
  endpointReached: boolean;
  trials: readonly TitrationTableTrialRecord[];
}

export function createInitialTitrationState(preset: TitrationPreset): TitrationTableState {
  return {
    gateCleared: false,
    buretteFilled: false,
    bubbleRemoved: false,
    buretteHundredths: 0,
    trialStartHundredths: 0,
    pipetteLoaded: false,
    titrandAdded: false,
    mediumAdded: false,
    temperatureC: TITRATION_TABLE_INITIAL_TEMPERATURE_C,
    warmedIdeally: !preset.requiresWarmth,
    swirled: true,
    endpointReached: false,
    trials: [],
  };
}

export function appendTitrationEvent(
  log: TitrationTableLog,
  event: TitrationTableEventInput,
): TitrationTableLog {
  const next: TitrationTableEvent = {
    seq: log.length,
    verb: event.verb,
    action: event.action,
    actorId: event.actorId,
    targetId: event.targetId,
    ...(typeof event.stepHundredths === 'number' && Number.isFinite(event.stepHundredths)
      ? { stepHundredths: event.stepHundredths }
      : {}),
    reactionRuleId: event.reactionRuleId,
  };
  return [...log, next];
}

/** Stable JSON (fixed key order, no whitespace) for `AttemptSubmission.meta` evidence. */
export function titrationTableLogToJson(log: TitrationTableLog): string {
  const rows = log.map((event) => ({
    seq: event.seq,
    verb: event.verb,
    action: event.action,
    actorId: event.actorId,
    targetId: event.targetId,
    ...(typeof event.stepHundredths === 'number' ? { stepHundredths: event.stepHundredths } : {}),
    reactionRuleId: event.reactionRuleId,
  }));
  return JSON.stringify(rows);
}

/** Parses a log written by `titrationTableLogToJson`; malformed input yields an empty log. */
export function titrationTableLogFromJson(raw: string): TitrationTableLog {
  if (typeof raw !== 'string' || raw.length === 0) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const log: TitrationTableEvent[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const verb = typeof row.verb === 'string' ? (row.verb as TableVerbId) : null;
    const action =
      typeof row.action === 'string' &&
      TITRATION_TABLE_ACTION_KINDS.includes(row.action as TitrationTableActionKind)
        ? (row.action as TitrationTableActionKind)
        : null;
    const actorId = typeof row.actorId === 'string' ? row.actorId : null;
    if (!verb || !action || !actorId) continue;
    log.push({
      seq: log.length,
      verb,
      action,
      actorId,
      targetId: typeof row.targetId === 'string' ? row.targetId : null,
      ...(typeof row.stepHundredths === 'number' && Number.isFinite(row.stepHundredths)
        ? { stepHundredths: row.stepHundredths }
        : {}),
      reactionRuleId: typeof row.reactionRuleId === 'string' ? row.reactionRuleId : null,
    });
  }
  return log;
}

/* ------------------------------- Reducer ----------------------------------- */

export type TitrationTableMilestone = 'principle_confirmed' | 'endpoint_reached' | 'reading_recorded';

export interface TitrationTableActionResult {
  state: TitrationTableState;
  event: TitrationTableEventInput | null;
  verb: TableVerbId;
  guidedCaption: string | null;
  examCaption: string | null;
  mistakeId?: string;
  milestones: readonly TitrationTableMilestone[];
  refused?: boolean;
}

export function deliveredHundredthsOf(state: TitrationTableState): number {
  return Math.max(0, state.buretteHundredths - state.trialStartHundredths);
}

export function endpointQualityOfState(flaskState: FlaskState): EndpointQuality {
  if (flaskState === 'pale-pink') return 'pale-pink';
  if (flaskState === 'overshoot-magenta') return 'overshoot';
  if (flaskState === 'muddy-brown') return 'muddy';
  return 'none';
}

export function deriveTitrationFlaskState(
  state: TitrationTableState,
  spec: TitrationSpec,
  preset: TitrationPreset,
): FlaskState {
  return deriveFlaskState(
    {
      deliveredHundredths: deliveredHundredthsOf(state),
      vTrueHundredths: spec.vTrueHundredths,
      acidAdded: state.mediumAdded,
      temperatureC: state.temperatureC,
      swirled: state.swirled,
    },
    preset,
  );
}

export function deriveTitrationConcordance(
  trials: readonly TitrationTableTrialRecord[],
): ConcordanceResult {
  return analyseConcordance(trials.map((trial) => trial.deliveredHundredths));
}

export function titrationSetupFlags(
  state: TitrationTableState,
  preset: TitrationPreset,
): SetupActionInput {
  return {
    buretteFilled: state.buretteFilled,
    bubbleRemoved: state.bubbleRemoved,
    titrandAdded: state.titrandAdded,
    mediumAdded: state.mediumAdded,
    warmOk: !preset.requiresWarmth || state.warmedIdeally,
    requiresWarmth: preset.requiresWarmth,
  };
}

export function deriveTitrationStage(
  state: TitrationTableState,
  spec: TitrationSpec,
  preset: TitrationPreset,
): BenchStage {
  void spec;
  const concordance = deriveTitrationConcordance(state.trials);
  return deriveBenchStage({
    preGateComplete: state.gateCleared,
    buretteFilled: state.buretteFilled,
    bubbleRemoved: state.bubbleRemoved,
    titrandAdded: state.titrandAdded,
    mediumAdded: state.mediumAdded,
    warmOk: !preset.requiresWarmth,
    concordantCount: concordance.concordantHundredths.length,
  });
}

function refusedResult(
  state: TitrationTableState,
  action: TitrationTableActionKind,
  reason: string,
): TitrationTableActionResult {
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

function eventFor(
  action: TitrationTableActionKind,
  actorId: string,
  targetId: string | null,
  stepHundredths: number | null,
): TitrationTableEventInput {
  return {
    verb: ACTION_VERB[action],
    action,
    actorId,
    targetId,
    ...(action === 'dispense' && typeof stepHundredths === 'number' && Number.isFinite(stepHundredths)
      ? { stepHundredths }
      : {}),
    reactionRuleId: 'tt-' + action,
  };
}

const GATE_REFUSAL = 'Clear the 5-minute Principle & Procedure gate first.';
const REFILL_REFUSAL = 'Finish or discard this trial before refilling the burette.';
const FLASK_HAS_TITRAND_REFUSAL =
  'The flask already holds 20 mL of the given solution — discard it before starting the next trial.';
const PIPETTE_EMPTY_REFUSAL =
  'The pipette is empty — tap the given solution bottle to fill it first.';
const PIPETTE_CHARGED_REFUSAL = 'The pipette is already filled — tap the flask to deliver it.';
const NOT_FILLED_REFUSAL = 'Fill the burette, remove the air bubble and set 0.00 mL first.';
const BAD_STEP_REFUSAL = 'That stopcock step is not available.';
const EMPTY_BURETTE_REFUSAL = 'Burette is empty — refill and zero before continuing.';

/**
 * One pure titration step: wraps the frozen flask-state machine and reading math.
 * Refusals return the same state, no event and the procedure-verbatim refusal caption
 * in both modes. `dispense` and `swirl` captions are null in Exam Test.
 */
export function runTitrationAction(
  state: TitrationTableState,
  action: TitrationTableActionKind,
  actorId: string,
  targetId: string | null,
  stepHundredths: number | null,
  spec: TitrationSpec,
  preset: TitrationPreset,
): TitrationTableActionResult {
  const verb = ACTION_VERB[action];

  if (action === 'start-gate') {
    if (state.gateCleared) return refusedResult(state, action, GATE_REFUSAL);
    const next: TitrationTableState = { ...state, gateCleared: true };
    return {
      state: next,
      event: eventFor(action, actorId, targetId, null),
      verb,
      guidedCaption: null,
      examCaption: null,
      milestones: ['principle_confirmed'],
    };
  }

  if (!state.gateCleared) return refusedResult(state, action, GATE_REFUSAL);

  if (action === 'fill-burette') {
    if (deliveredHundredthsOf(state) !== 0) return refusedResult(state, action, REFILL_REFUSAL);
    const next: TitrationTableState = {
      ...state,
      buretteFilled: true,
      bubbleRemoved: true,
      buretteHundredths: 0,
      trialStartHundredths: 0,
      endpointReached: false,
    };
    const caption = 'Burette rinsed, filled, air bubble removed and zeroed at 0.00 mL.';
    return {
      state: next,
      event: eventFor(action, actorId, targetId, null),
      verb,
      guidedCaption: caption,
      examCaption: caption,
      milestones: [],
    };
  }

  if (action === 'pipette-draw') {
    if (state.titrandAdded) return refusedResult(state, action, FLASK_HAS_TITRAND_REFUSAL);
    if (state.pipetteLoaded) return refusedResult(state, action, PIPETTE_CHARGED_REFUSAL);
    const next: TitrationTableState = { ...state, pipetteLoaded: true };
    const caption = 'Pipette rinsed with the given solution and filled to the 20 mL mark.';
    return {
      state: next,
      event: eventFor(action, actorId, targetId, null),
      verb,
      guidedCaption: caption,
      examCaption: caption,
      milestones: [],
    };
  }

  if (action === 'pipette-deliver') {
    if (state.titrandAdded) return refusedResult(state, action, FLASK_HAS_TITRAND_REFUSAL);
    if (!state.pipetteLoaded) return refusedResult(state, action, PIPETTE_EMPTY_REFUSAL);
    const next: TitrationTableState = {
      ...state,
      pipetteLoaded: false,
      titrandAdded: true,
      swirled: true,
    };
    return {
      state: next,
      event: eventFor(action, actorId, targetId, null),
      verb,
      guidedCaption: preset.ui.pipetteFeedback,
      examCaption: preset.ui.pipetteFeedback,
      milestones: [],
    };
  }

  if (action === 'add-medium') {
    const next: TitrationTableState = { ...state, mediumAdded: true };
    return {
      state: next,
      event: eventFor(action, actorId, targetId, null),
      verb,
      guidedCaption: preset.ui.mediumFeedback,
      examCaption: preset.ui.mediumFeedback,
      milestones: [],
    };
  }

  if (action === 'wash-flask') {
    const caption = state.titrandAdded
      ? 'Rinsed the flask wall with distilled water — the titration reading is unchanged.'
      : 'Flask rinsed with distilled water.';
    return {
      state,
      event: eventFor(action, actorId, targetId, null),
      verb,
      guidedCaption: caption,
      examCaption: caption,
      milestones: [],
    };
  }

  if (action === 'dispense') {
    if (!state.buretteFilled || !state.bubbleRemoved) {
      return refusedResult(state, action, NOT_FILLED_REFUSAL);
    }
    if (typeof stepHundredths !== 'number' || !ACCEPTED_DISPENSE_STEPS.includes(stepHundredths)) {
      return refusedResult(state, action, BAD_STEP_REFUSAL);
    }
    const deliveredBefore = deliveredHundredthsOf(state);
    const requested = clampBurette(deliveredBefore + stepHundredths);
    const nextBurette = clampBurette(state.trialStartHundredths + requested);
    const nextDelivered = Math.max(0, nextBurette - state.trialStartHundredths);
    if (nextDelivered <= deliveredBefore) {
      return refusedResult(state, action, EMPTY_BURETTE_REFUSAL);
    }
    const flaskState = deriveFlaskState(
      {
        deliveredHundredths: nextDelivered,
        vTrueHundredths: spec.vTrueHundredths,
        acidAdded: state.mediumAdded,
        temperatureC: TITRATION_TABLE_INITIAL_TEMPERATURE_C,
        swirled: false,
      },
      preset,
    );
    const endpointNow = flaskState === 'pale-pink' && !state.endpointReached;
    const next: TitrationTableState = {
      ...state,
      buretteHundredths: nextBurette,
      swirled: false,
      endpointReached: state.endpointReached || flaskState === 'pale-pink',
    };
    let guidedCaption: string | null = null;
    let mistakeId: string | undefined;
    if (flaskState === 'overshoot-magenta') {
      guidedCaption =
        'Overshot to ' +
        preset.indicator.overshootLabel.toLowerCase() +
        '! The endpoint was the first ' +
        preset.indicator.endpointLabel.toLowerCase() +
        '. Discard & repeat.';
      mistakeId = 'overshot';
    } else if (flaskState === 'transient-pink') {
      guidedCaption = preset.ui.flashTitle + ' near the endpoint — swirl the flask to check if it fades.';
    }
    return {
      state: next,
      event: eventFor(action, actorId, targetId, stepHundredths),
      verb,
      guidedCaption,
      examCaption: null,
      ...(mistakeId ? { mistakeId } : {}),
      milestones: endpointNow ? ['endpoint_reached'] : [],
    };
  }

  if (action === 'swirl') {
    if (!state.titrandAdded) {
      return refusedResult(state, action, preset.ui.swirlEmptyFeedback);
    }
    const delivered = deliveredHundredthsOf(state);
    const flaskState = deriveFlaskState(
      {
        deliveredHundredths: delivered,
        vTrueHundredths: spec.vTrueHundredths,
        acidAdded: state.mediumAdded,
        temperatureC: state.temperatureC,
        swirled: true,
      },
      preset,
    );
    const endpointNow = flaskState === 'pale-pink' && !state.endpointReached;
    const next: TitrationTableState = {
      ...state,
      swirled: true,
      endpointReached: state.endpointReached || flaskState === 'pale-pink',
    };
    let guidedCaption: string;
    if (flaskState === 'pale-pink') {
      guidedCaption = preset.indicator.endpointLabel + '! That is the endpoint — log this trial.';
    } else if (flaskState === 'colourless') {
      guidedCaption =
        'Swirled. The transient ' +
        preset.ui.flashWord +
        ' vanished — keep adding ' +
        preset.titrant.name +
        ' slowly.';
    } else if (flaskState === 'overshoot-magenta') {
      guidedCaption =
        preset.indicator.overshootLabel + ' — overshot! Discard this trial and repeat.';
    } else {
      guidedCaption =
        preset.ui.flashTitle +
        ' is still there — swirl until it fades or stays ' +
        preset.ui.endpointShort +
        '.';
    }
    return {
      state: next,
      event: eventFor(action, actorId, targetId, null),
      verb,
      guidedCaption,
      examCaption: null,
      milestones: endpointNow ? ['endpoint_reached'] : [],
    };
  }

  if (action === 'log-trial') {
    const delivered = deliveredHundredthsOf(state);
    if (delivered <= 0) {
      return refusedResult(
        state,
        action,
        'Run some ' + preset.titrant.name + ' from the burette before logging a trial.',
      );
    }
    const flaskState = deriveTitrationFlaskState(state, spec, preset);
    const quality = endpointQualityOfState(flaskState);
    const trialNumber = state.trials.length + 1;
    const record: TitrationTableTrialRecord = {
      trial: trialNumber,
      initialHundredths: state.trialStartHundredths,
      finalHundredths: state.buretteHundredths,
      deliveredHundredths: trialTitreHundredths(state.trialStartHundredths, state.buretteHundredths),
      endpointQuality: quality,
    };
    const nextTrials = [...state.trials, record];
    const nextConcordance = deriveTitrationConcordance(nextTrials);
    const next: TitrationTableState = { ...state, trials: nextTrials };
    let guidedCaption: string;
    if (quality === 'pale-pink') {
      if (nextConcordance.hasTwoConcordant) {
        guidedCaption =
          nextConcordance.concordantHundredths.length +
          ' concordant trial(s) — mean V1 = ' +
          formatBuretteReading(nextConcordance.meanHundredths ?? 0) +
          ' mL. Outliers are excluded from the mean.';
      } else {
        guidedCaption =
          'Trial ' +
          trialNumber +
          ' logged (V1 = ' +
          (record.deliveredHundredths / 100).toFixed(2) +
          ' mL). Repeat for a second concordant trial within 0.10 mL.';
      }
    } else if (quality === 'overshoot') {
      guidedCaption =
        'Logged, but this trial overshot to ' +
        preset.indicator.overshootLabel.toLowerCase() +
        ' — repeat for a concordant pair.';
    } else {
      guidedCaption =
        'Logged, but the ' +
        preset.indicator.endpointLabel.toLowerCase() +
        ' endpoint was not reached yet — repeat this trial.';
    }
    return {
      state: next,
      event: eventFor(action, actorId, targetId, null),
      verb,
      guidedCaption,
      examCaption: 'Trial ' + trialNumber + ' logged.',
      ...(quality === 'pale-pink' ? {} : { mistakeId: 'no_endpoint' }),
      milestones: ['reading_recorded'],
    };
  }

  /* discard-trial */
  const next: TitrationTableState = {
    ...state,
    trialStartHundredths: state.buretteHundredths,
    titrandAdded: false,
    mediumAdded: false,
    temperatureC: TITRATION_TABLE_INITIAL_TEMPERATURE_C,
    warmedIdeally: true,
    swirled: true,
    endpointReached: false,
  };
  const caption =
    'Flask discarded. Pipette fresh 20 mL ' +
    preset.ui.sentenceName +
    ' for the next trial.';
  return {
    state: next,
    event: eventFor(action, actorId, targetId, null),
    verb,
    guidedCaption: caption,
    examCaption: caption,
    milestones: [],
  };
}

/** Re-runs one logged event against the state it was played from. */
export function applyTitrationEvent(
  state: TitrationTableState,
  event: TitrationTableEvent,
  spec: TitrationSpec,
  preset: TitrationPreset,
): TitrationTableActionResult {
  return runTitrationAction(
    state,
    event.action,
    event.actorId,
    event.targetId,
    event.stepHundredths ?? null,
    spec,
    preset,
  );
}

/** Pure fold over the reducer: replaying a log reproduces the incremental state. */
export function replayTitrationEvents(
  initial: TitrationTableState,
  log: TitrationTableLog,
  spec: TitrationSpec,
  preset: TitrationPreset,
): TitrationTableState {
  let state = initial;
  for (const event of log) {
    const result = applyTitrationEvent(state, event, spec, preset);
    if (result.event) state = result.state;
  }
  return state;
}

/* --------------------------- Object-set derivation ------------------------- */

export function titrationTableObjectSet(
  state: TitrationTableState,
  preset: TitrationPreset,
  spec?: TitrationSpec,
): TableObjectSet {
  const labels = labelsForPreset(preset);
  const delivered = deliveredHundredthsOf(state);
  const flaskState = deriveFlaskState(
    {
      deliveredHundredths: delivered,
      vTrueHundredths: spec ? spec.vTrueHundredths : preset.guided.vTrueHundredths,
      acidAdded: state.mediumAdded,
      temperatureC: state.temperatureC,
      swirled: state.swirled,
    },
    preset,
  );
  const buretteContents: LabContents = state.buretteFilled
    ? {
        kind: 'solution',
        reagents: ['titrant'],
        volumeMl: (BURETTE_CAPACITY_HUNDREDTHS - clampBurette(state.buretteHundredths)) / 100,
        tintHex: preset.titrant.liquidHex,
        meniscus: preset.titrant.meniscusRead,
      }
    : { kind: 'empty' };
  const flaskHasLiquid = state.titrandAdded || state.mediumAdded || delivered > 0;
  const flaskReagents: string[] = [];
  if (state.titrandAdded) flaskReagents.push('titrand');
  if (state.mediumAdded) flaskReagents.push('indicator');
  if (delivered > 0) flaskReagents.push('titrant');
  const flaskContents: LabContents = flaskHasLiquid
    ? {
        kind: 'solution',
        reagents: flaskReagents,
        volumeMl:
          (state.titrandAdded ? PIPETTE_VOLUME_ML : 0) +
          (state.mediumAdded ? 1 : 0) +
          delivered / 100,
        tintHex: preset.flaskFills[flaskState],
      }
    : { kind: 'empty' };
  const pipetteContents: LabContents = state.pipetteLoaded
    ? {
        kind: 'solution',
        reagents: ['titrand'],
        volumeMl: PIPETTE_VOLUME_ML,
        tintHex: TITRATION_PALETTE.clearOxalic,
      }
    : { kind: 'empty' };
  const objects: LabObject[] = [
    createLabObject({
      id: 'std-bottle',
      kind: 'reagent-bottle',
      label: preset.titrant.buretteLabel,
      slotId: 'shelf-std',
    }),
    createLabObject({
      id: 'given-bottle',
      kind: 'reagent-bottle',
      label: labels.given,
      slotId: 'shelf-given',
    }),
    createLabObject({
      id: 'medium-bottle',
      kind: 'reagent-bottle',
      label: labels.medium,
      slotId: 'shelf-medium',
    }),
    createLabObject({
      id: 'wash-bottle',
      kind: 'wash-bottle',
      label: TITRATION_TABLE_FIXED_LABELS.wash,
      slotId: 'shelf-wash',
    }),
    createLabObject({
      id: 'pipette',
      kind: 'pipette',
      label: TITRATION_TABLE_FIXED_LABELS.pipette,
      slotId: 'bench-pipette',
      contents: pipetteContents,
    }),
    createLabObject({
      id: 'burette',
      kind: 'burette',
      label: TITRATION_TABLE_FIXED_LABELS.burette,
      slotId: 'bench-burette',
      contents: buretteContents,
    }),
    createLabObject({
      id: 'flask',
      kind: 'conical-flask',
      label: TITRATION_TABLE_FIXED_LABELS.flask,
      slotId: 'bench-flask',
      contents: flaskContents,
    }),
  ];
  const slots = objects.map((object) => ({ id: object.slotId, kind: object.kind }));
  return createTableObjectSet(objects, slots);
}

/* --------------------------- Tap-tap activation --------------------------- */

export type TitrationTableActivation =
  | { kind: 'pick'; objectId: string }
  | { kind: 'put-down' }
  | { kind: 'inspect' }
  | { kind: 'action'; action: TitrationTableActionKind; actorId: string; targetId: string | null }
  | { kind: 'none'; reason: string };

/**
 * The one tap-tap contract: what does tapping `tappedId` do, given what is in hand?
 * Tap an object with empty hands to pick it up (the burette and the flask open the loupe
 * instead); tap the object in hand to put it down; tap a second object to resolve the pair.
 */
export function resolveTitrationActivation(
  carryId: string | null,
  tappedId: string,
  state: TitrationTableState,
  preset: TitrationPreset,
): TitrationTableActivation {
  void state;
  if (!TITRATION_TABLE_OBJECT_IDS.includes(tappedId)) {
    return { kind: 'none', reason: 'That object is not on the bench.' };
  }
  const validCarry = carryId && TITRATION_TABLE_OBJECT_IDS.includes(carryId) ? carryId : null;
  if (!validCarry) {
    if (tappedId === 'burette' || tappedId === 'flask') return { kind: 'inspect' };
    return { kind: 'pick', objectId: tappedId };
  }
  if (validCarry === tappedId) return { kind: 'put-down' };

  if (validCarry === 'std-bottle') {
    if (tappedId === 'burette') {
      return { kind: 'action', action: 'fill-burette', actorId: 'std-bottle', targetId: 'burette' };
    }
    if (tappedId === 'flask') {
      return { kind: 'none', reason: 'The standard solution goes in the burette, not the flask.' };
    }
  }
  if (validCarry === 'given-bottle' && tappedId === 'flask') {
    return {
      kind: 'none',
      reason: 'Use the 20 mL pipette: tap the pipette, then the given solution bottle, then the flask.',
    };
  }
  if (validCarry === 'pipette') {
    if (tappedId === 'given-bottle') {
      return { kind: 'action', action: 'pipette-draw', actorId: 'pipette', targetId: 'given-bottle' };
    }
    if (tappedId === 'flask') {
      return { kind: 'action', action: 'pipette-deliver', actorId: 'pipette', targetId: 'flask' };
    }
  }
  if (validCarry === 'medium-bottle' && tappedId === 'flask') {
    return { kind: 'action', action: 'add-medium', actorId: 'medium-bottle', targetId: 'flask' };
  }
  if (validCarry === 'wash-bottle') {
    if (tappedId === 'flask') {
      return { kind: 'action', action: 'wash-flask', actorId: 'wash-bottle', targetId: 'flask' };
    }
    if (tappedId === 'burette') {
      return { kind: 'none', reason: 'Rinse the burette with the standard solution, not water.' };
    }
  }
  return {
    kind: 'none',
    reason:
      labelById(preset, validCarry) +
      ' and ' +
      labelById(preset, tappedId) +
      ' do not do anything together on this bench.',
  };
}

/* ------------------------------- Viva guard ------------------------------- */

/** True when a viva prompt restates the seeded exam truth at the token's own precision. */
export function vivaPromptLeaksTitration(
  prompt: TitrationVivaPrompt,
  spec: TitrationSpec,
): boolean {
  const text = prompt.question + ' ' + prompt.options.join(' ') + ' ' + prompt.explanation;
  const re = /(\d+(?:\.\d+)?)\s*(N\b|mL\b|g\/L|g L⁻¹)/g;
  for (let match = re.exec(text); match !== null; match = re.exec(text)) {
    const token = match[1];
    const unit = match[2];
    const decimals = (token.split('.')[1] ?? '').length;
    if (unit === 'N' && spec.n2True.toFixed(decimals) === token) return true;
    if (unit === 'mL' && (spec.vTrueHundredths / 100).toFixed(decimals) === token) return true;
    if ((unit === 'g/L' || unit === 'g L⁻¹') && spec.massPerLitreTrue.toFixed(decimals) === token) {
      return true;
    }
  }
  return false;
}

/** Frozen pick, then (Exam Test only) a deterministic cyclic skip of any prompt that leaks the seeded truth. */
export function pickTitrationTableViva(
  seed: number,
  mode: ExamMode,
  preset: TitrationPreset,
  spec: TitrationSpec,
): TitrationVivaPrompt {
  const first = pickTitrationViva(seed, mode, preset);
  if (mode !== 'exam') return first;
  const bank = preset.vivaBank;
  const start = Math.max(0, bank.findIndex((prompt) => prompt.id === first.id));
  for (let step = 0; step < bank.length; step += 1) {
    const candidate = bank[(start + step) % bank.length];
    if (!vivaPromptLeaksTitration(candidate, spec)) return candidate;
  }
  return first;
}

/* --------------------------- Calculator + grading -------------------------- */

export type TitrationCalcField = 'v1' | 'n2' | 'mass';

export interface TitrationCalcFieldCheck {
  ok: boolean;
  hint: string;
}

/** Guided-only Check button: tolerances and the N-unit hint match the staged calculator. */
export function checkTitrationCalcField(
  field: TitrationCalcField,
  raw: string,
  spec: TitrationSpec,
  acceptedHundredths: number | null,
  preset: TitrationPreset,
): TitrationCalcFieldCheck {
  if (acceptedHundredths === null) {
    return {
      ok: false,
      hint: 'Log 2 concordant trials within 0.10 mL first — then use their mean V1.',
    };
  }
  const expectedN2 = normalityFromTitre(spec.n1, acceptedHundredths, spec.v2Ml);
  const expectedMass = massPerLitreFromNormality(expectedN2, preset.equivalentMass.value);
  if (field === 'v1') {
    const res = checkMeasurement(raw, { value: acceptedHundredths / 100, unit: 'mL', tolerance: 0.011 });
    return { ok: res.ok, hint: res.hint };
  }
  if (field === 'n2') {
    const res = checkMeasurement(raw, { value: expectedN2, unit: 'N', tolerance: 0.0006 });
    return {
      ok: res.ok,
      hint: res.status === 'unit-mismatch' ? 'Use Normality unit N (e.g. 0.08 N)' : res.hint,
    };
  }
  const res = checkMeasurement(raw, { value: expectedMass, unit: 'g/L', tolerance: 0.011 });
  return { ok: res.ok, hint: res.hint };
}

export interface TitrationTableAttemptInput {
  state: TitrationTableState;
  spec: TitrationSpec;
  preset: TitrationPreset;
  v1Input: string;
  n2Input: string;
  massInput: string;
  vivaCorrect: boolean;
  vivaAnswered: boolean;
  /** Live trial list after shell row deletions; defaults to every logged trial. */
  activeTrials?: readonly TitrationTableTrialRecord[];
}

export interface TitrationTableAttemptResult {
  breakdown: RubricBreakdown;
  readiness: ReadinessItem[];
  notes: string[];
  concordance: ConcordanceResult;
  endpointQuality: EndpointQuality;
}

export function deriveTitrationTableAttempt(
  input: TitrationTableAttemptInput,
): TitrationTableAttemptResult {
  const {
    state,
    spec,
    preset,
    v1Input,
    n2Input,
    massInput,
    vivaCorrect,
    vivaAnswered,
  } = input;
  void v1Input;
  const trials = input.activeTrials ?? state.trials;
  const concordance = deriveTitrationConcordance(trials);
  const acceptedHundredths =
    concordance.hasTwoConcordant && concordance.meanHundredths !== null
      ? concordance.meanHundredths
      : null;
  const calcHundredths = acceptedHundredths ?? spec.vTrueHundredths;
  const expectedN2 = normalityFromTitre(spec.n1, calcHundredths, spec.v2Ml);
  const expectedMass = massPerLitreFromNormality(expectedN2, preset.equivalentMass.value);
  const breakdown = gradeTitrationAttempt({
    preGateComplete: state.gateCleared,
    vivaCorrect,
    vivaAnswered,
  });
  const normalityOk = checkMeasurement(n2Input, {
    value: expectedN2,
    unit: 'N',
    tolerance: 0.0006,
  }).ok;
  const massOk = checkMeasurement(massInput, {
    value: expectedMass,
    unit: 'g/L',
    tolerance: 0.011,
  }).ok;
  const endpointQuality: EndpointQuality =
    trials.length === 0
      ? 'none'
      : trials.some((trial) => trial.endpointQuality === 'pale-pink')
        ? 'pale-pink'
        : trials.some((trial) => trial.endpointQuality === 'overshoot')
          ? 'overshoot'
          : trials.some((trial) => trial.endpointQuality === 'muddy')
            ? 'muddy'
            : 'none';
  const readiness = buildReadinessChecklist(
    {
      acidAdded: state.mediumAdded,
      warmedIdeally: state.warmedIdeally,
      concordantCount: concordance.concordantHundredths.length,
      normalityOk,
      massOk,
      endpointQuality,
    },
    preset,
  );
  const notes: string[] = [
    'practice-readiness-items:' +
      readiness.filter((item) => item.passed).length +
      '/' +
      readiness.length,
  ];
  if (!concordance.hasTwoConcordant) notes.push('no-concordant-pair');
  return { breakdown, readiness, notes, concordance, endpointQuality };
}

export function deriveTitrationTableReadiness(input: TitrationTableAttemptInput): ReadinessItem[] {
  return deriveTitrationTableAttempt(input).readiness;
}

export interface TitrationTableMetaArgs {
  spec: TitrationSpec;
  seed: number;
  log: TitrationTableLog;
  concordantTrials: number;
  loggedTrials: number;
  endpointQuality: EndpointQuality;
}

/** Post-submit evidence block: seeded truths, attempt id and the replayable log. */
export function buildTitrationTableMeta(args: TitrationTableMetaArgs): Record<string, ReadingValue> {
  const { spec, seed, log, concordantTrials, loggedTrials, endpointQuality } = args;
  return {
    n1: spec.n1.toFixed(2),
    vTrue: formatBuretteReading(spec.vTrueHundredths),
    n2True: spec.n2True.toFixed(4),
    massPerLitreTrue: spec.massPerLitreTrue.toFixed(2),
    concordantTrials,
    loggedTrials,
    endpointQuality,
    attemptId: formatAttemptId(seed),
    tableLog: titrationTableLogToJson(log),
  };
}

export interface TitrationTableReveal {
  title: string;
  ariaLabel: string;
  lines: readonly string[];
}

export function buildTitrationTableReveal(
  spec: TitrationSpec,
  preset: TitrationPreset,
): TitrationTableReveal {
  return {
    title: 'Reference Values & Viva Explanation',
    ariaLabel: 'Reference values and viva explanation',
    lines: [
      'Standard ' +
        preset.titrant.name +
        ' N1 = ' +
        spec.n1.toFixed(2) +
        ' N · True endpoint V1 = ' +
        formatBuretteReading(spec.vTrueHundredths) +
        ' mL · ' +
        preset.titrand.flaskLabel +
        ' N2 = ' +
        spec.n2True.toFixed(4) +
        ' N · Mass per litre = ' +
        spec.massPerLitreTrue.toFixed(2) +
        ' g/L',
    ],
  };
}

/** Frozen observation row values for one logged trial (the catalog's five column keys). */
export function titrationTableObservationValues(
  record: TitrationTableTrialRecord,
  preset: TitrationPreset,
): Record<string, ReadingValue> {
  return trialObservationValues(
    {
      trial: record.trial,
      oxalicVolumeMl: PIPETTE_VOLUME_ML,
      initialHundredths: record.initialHundredths,
      finalHundredths: record.finalHundredths,
    },
    preset,
  );
}

/** Guided-only near-endpoint cue: true inside the frozen 1.00 mL window below the endpoint. */
export function isTitrationNearEndpoint(
  deliveredHundredths: number,
  spec: TitrationSpec,
): boolean {
  return isWithinOneMlBelowEndpoint(deliveredHundredths, spec.vTrueHundredths);
}

/* ------------------------------ Demo frames ------------------------------- */

export interface TitrationTableDemoFrame {
  id: string;
  /** A legal event-log prefix: replaying it reproduces this frame's bench state. */
  events: TitrationTableLog;
  caption: string;
  focusObjectId: string;
}

interface TitrationDemoBeat {
  action: TitrationTableActionKind;
  actorId: string;
  targetId: string | null;
  stepHundredths?: number;
}

const DEMO_GATE: TitrationDemoBeat = { action: 'start-gate', actorId: 'gate', targetId: null };
const DEMO_FILL: TitrationDemoBeat = { action: 'fill-burette', actorId: 'std-bottle', targetId: 'burette' };
const DEMO_DRAW: TitrationDemoBeat = { action: 'pipette-draw', actorId: 'pipette', targetId: 'given-bottle' };
const DEMO_DELIVER: TitrationDemoBeat = { action: 'pipette-deliver', actorId: 'pipette', targetId: 'flask' };
const DEMO_MEDIUM: TitrationDemoBeat = { action: 'add-medium', actorId: 'medium-bottle', targetId: 'flask' };
const DEMO_SWIRL: TitrationDemoBeat = { action: 'swirl', actorId: 'flask', targetId: null };
const DEMO_LOG: TitrationDemoBeat = { action: 'log-trial', actorId: 'flask', targetId: null };
const DEMO_DISCARD: TitrationDemoBeat = { action: 'discard-trial', actorId: 'flask', targetId: null };

function demoDispense(stepHundredths: number): TitrationDemoBeat {
  return { action: 'dispense', actorId: 'burette', targetId: 'flask', stepHundredths };
}

function repeatDemoDispense(count: number): TitrationDemoBeat[] {
  const beats: TitrationDemoBeat[] = [];
  for (let index = 0; index < count; index += 1) beats.push(demoDispense(100));
  return beats;
}

const DEMO_PREFIX_FILL: readonly TitrationDemoBeat[] = [DEMO_GATE, DEMO_FILL];
const DEMO_PREFIX_PIPETTE: readonly TitrationDemoBeat[] = [...DEMO_PREFIX_FILL, DEMO_DRAW, DEMO_DELIVER];
const DEMO_PREFIX_MEDIUM: readonly TitrationDemoBeat[] = [...DEMO_PREFIX_PIPETTE, DEMO_MEDIUM];
const DEMO_PREFIX_FLASH: readonly TitrationDemoBeat[] = [...DEMO_PREFIX_MEDIUM, ...repeatDemoDispense(15)];
const DEMO_PREFIX_ENDPOINT: readonly TitrationDemoBeat[] = [
  ...DEMO_PREFIX_FLASH,
  demoDispense(100),
  DEMO_SWIRL,
];
const DEMO_PREFIX_CONCORDANT: readonly TitrationDemoBeat[] = [
  ...DEMO_PREFIX_ENDPOINT,
  DEMO_LOG,
  DEMO_DISCARD,
  DEMO_DRAW,
  DEMO_DELIVER,
  DEMO_MEDIUM,
  ...repeatDemoDispense(16),
  DEMO_SWIRL,
  DEMO_LOG,
];

const DEMO_PREFIXES: readonly (readonly TitrationDemoBeat[])[] = [
  DEMO_PREFIX_FILL,
  DEMO_PREFIX_PIPETTE,
  DEMO_PREFIX_MEDIUM,
  DEMO_PREFIX_MEDIUM,
  DEMO_PREFIX_FLASH,
  DEMO_PREFIX_ENDPOINT,
  DEMO_PREFIX_CONCORDANT,
];

const DEMO_FRAME_IDS = [
  'lt-demo-fill',
  'lt-demo-pipette',
  'lt-demo-medium',
  'lt-demo-room',
  'lt-demo-flash',
  'lt-demo-endpoint',
  'lt-demo-concordant',
] as const;

const DEMO_FRAME_FOCUS = ['burette', 'flask', 'flask', 'flask', 'flask', 'flask', 'flask'] as const;

const DEMO_CAPTIONS: Readonly<Record<TitrationTableLabId, readonly string[]>> = {
  'che-02-acidimetry-titration': [
    'Rinse and fill the burette from the standard NaOH bottle, remove the air bubble from the tip and set the lower meniscus at 0.00 mL.',
    'Rinse the 20 mL pipette with the given HCl, fill it and deliver exactly 20.0 mL into a clean conical flask.',
    'Add 1-2 drops of phenolphthalein to the HCl in the flask; the solution stays colourless before the titration.',
    'This acidimetry titration runs at room temperature — no warming is needed; the flask sits on the white tile under the burette.',
    'Run NaOH slowly while swirling. Un-swirled drops flash transient pink a full 1.00 mL before the endpoint, then fade.',
    'At 16.00 mL the faint pale pink stays even after swirling: this is the permanent endpoint. Tap the burette and read the lower meniscus in the loupe.',
    'Log two concordant trials (16.00 mL each), take the mean V1 = 16.00 mL, then compute N2 = 0.08 N and mass = 2.92 g/L.',
  ],
  'che-03-alkalimetry-titration': [
    'Rinse and fill the burette from the standard HCl bottle, remove the air bubble from the tip and set the lower meniscus at 0.00 mL.',
    'Rinse the 20 mL pipette with the given NaOH, fill it and deliver exactly 20.0 mL into a clean conical flask.',
    'Add 1-2 drops of methyl orange to the NaOH in the flask; the solution turns yellow before the titration.',
    'This alkalimetry titration runs at room temperature — no warming is needed; the flask sits on the white tile under the burette.',
    'Run HCl slowly while swirling. Near the endpoint an orange tinge flashes a full 1.00 mL before the endpoint, then fades.',
    'At 16.00 mL the yellow turns a permanent orange that stays after swirling: this is the endpoint. Tap the burette and read the lower meniscus in the loupe.',
    'Log two concordant trials (16.00 mL each), take the mean V1 = 16.00 mL, then compute N2 = 0.08 N and mass = 3.20 g/L.',
  ],
};

/**
 * Runs a beat list through the real reducer so each frame's events carry the same rule
 * ids and state a student session would log (the frame IS a legal log prefix).
 */
function foldDemoBeats(
  preset: TitrationPreset,
  spec: TitrationSpec,
  beats: readonly TitrationDemoBeat[],
): TitrationTableLog {
  let state = createInitialTitrationState(preset);
  let log: TitrationTableLog = [];
  for (const beat of beats) {
    const result = runTitrationAction(
      state,
      beat.action,
      beat.actorId,
      beat.targetId,
      beat.stepHundredths ?? null,
      spec,
      preset,
    );
    if (result.event) {
      log = appendTitrationEvent(log, result.event);
      state = result.state;
    }
  }
  return log;
}

function buildDemoFrames(labId: TitrationTableLabId): readonly TitrationTableDemoFrame[] {
  const preset = getTitrationPreset(labId);
  const spec = generateTitrationSpec(1, 'learn', preset);
  const captions = DEMO_CAPTIONS[labId];
  return DEMO_PREFIXES.map((beats, index) => ({
    id: DEMO_FRAME_IDS[index],
    events: foldDemoBeats(preset, spec, beats),
    caption: captions[index],
    focusObjectId: DEMO_FRAME_FOCUS[index],
  }));
}

/** Seven Watch How frames per migrated lab: replayable event-log prefixes. */
export const TITRATION_TABLE_DEMO_FRAMES: Readonly<
  Record<TitrationTableLabId, readonly TitrationTableDemoFrame[]>
> = {
  'che-02-acidimetry-titration': buildDemoFrames('che-02-acidimetry-titration'),
  'che-03-alkalimetry-titration': buildDemoFrames('che-03-alkalimetry-titration'),
};

/* --------------------------------- Wiring --------------------------------- */

export interface TitrationTableWiring {
  labId: TitrationTableLabId;
  preset: TitrationPreset;
  coachSteps: readonly CoachStep[];
  demoFrames: readonly TitrationTableDemoFrame[];
  stageOrder: readonly string[];
  stageLabels: Readonly<Record<string, string>>;
  shelfLegend: readonly { id: string; label: string }[];
  layoutEntries: readonly TableLayoutEntry[];
  objectIds: readonly string[];
  generateSpec(seed: number, mode: ExamMode): TitrationSpec;
  pickViva(seed: number, mode: ExamMode, spec: TitrationSpec): TitrationVivaPrompt;
  badge: string;
}

function buildWiring(labId: TitrationTableLabId): TitrationTableWiring {
  const preset = getTitrationPreset(labId);
  return {
    labId,
    preset,
    coachSteps: TITRATION_TABLE_COACH_STEPS[labId],
    demoFrames: TITRATION_TABLE_DEMO_FRAMES[labId],
    stageOrder: TITRATION_TABLE_STAGE_ORDER,
    stageLabels: TITRATION_TABLE_STAGE_LABELS,
    shelfLegend: titrationTableShelfLegend(preset),
    layoutEntries: titrationTableLayoutEntries(labId),
    objectIds: titrationTableObjectIds(labId),
    generateSpec: (seed, mode) => generateTitrationSpec(seed, mode, preset),
    pickViva: (seed, mode, spec) => pickTitrationTableViva(seed, mode, preset, spec),
    badge: TITRATION_TABLE_BADGES[labId],
  };
}

const TITRATION_TABLE_WIRING: Readonly<Record<TitrationTableLabId, TitrationTableWiring>> = {
  'che-02-acidimetry-titration': buildWiring('che-02-acidimetry-titration'),
  'che-03-alkalimetry-titration': buildWiring('che-03-alkalimetry-titration'),
};

/** Unknown lab ids fall back to the che-02 wiring and never crash. */
export function getTitrationTableWiring(labId: string): TitrationTableWiring {
  if (isTitrationTableLab(labId)) {
    return TITRATION_TABLE_WIRING[labId as TitrationTableLabId];
  }
  return TITRATION_TABLE_WIRING['che-02-acidimetry-titration'];
}

/* --------------------------- Read-only audit helpers ---------------------- */

/** Every hex literal this bridge paints with (preset palette + the frozen titration palette). */
export function listTitrationTableHexes(): string[] {
  return [...new Set([...listPresetHexes(), ...Object.values(TITRATION_PALETTE)])];
}
