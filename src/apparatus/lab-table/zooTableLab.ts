/**
 * Zoo biochemical-testing table bridges — seeded unknown and grading math delegated to the frozen test-tube-rack engine. (MIT License)
 *
 * ONE shared Lab-Table bridge for zoo-01 biomolecule tests and zoo-02 urine analysis. The module
 * imports the frozen zoo engine by direct module path and only CALLS it — every seeded unknown,
 * station truth table, viva pool/guard and practice grader stays identical to the shipped rack.
 * Everything here is pure: object inventory, the replayable event log and its reducer, station
 * media, the tap-pair activation resolver, the reveal/meta builders and the Watch How frames.
 * Zero React, zero wall-clock in state or log, zero unseeded randomness.
 */
import type { ExamMode } from '@/types';
import type { ReadingValue } from '@/types/apparatus';
import type { RubricBreakdown } from '@/types/rubric';
import type { CoachStep } from '@/components/mascot/coachEngine';
import { formatAttemptId } from '@/utils/seededRandom';
import {
  createLabObject,
  createTableObjectSet,
  normaliseContents,
  type LabContents,
  type LabObject,
  type LabObjectKind,
  type TableObjectSet,
} from '@/apparatus/shared/lab-table/objectModel';
import type {
  ReactionGlyph,
  ReactionOutcome,
  ReactionOutcomeKind,
} from '@/apparatus/shared/lab-table/reactionTables';
import type { TableEvent } from '@/apparatus/shared/lab-table/eventLog';
import type { TableVerbId } from '@/apparatus/shared/lab-table/verbs';
import type { TableLayoutEntry } from '@/apparatus/shared/lab-table/scene/geometry';
import {
  BIO_ASSIGNMENTS,
  BIO_MOLECULE_LABELS,
  BIO_SAMPLE_SLOT_IDS,
  BIO_STATION_IDS,
  BIO_TEST_STATION_IDS,
  LEARN_BIO,
  LEARN_URINE,
  URINE_CONSTITUENT_IDS,
  URINE_CONSTITUENT_LABELS,
  URINE_STATION_IDS,
  URINE_TEST_STATION_IDS,
  ZOO_01_RUBRIC_NOTE,
  ZOO_02_RUBRIC_NOTE,
  bioStationInferenceFor,
  bioStationObservationFor,
  generateBioSpec,
  generateUrineSpec,
  gradeZoo01Attempt,
  gradeZoo02Attempt,
  pickBioViva,
  pickUrineViva,
  urineStationInferenceFor,
  urineStationObservationFor,
  type BioGradeInput,
  type BioSampleSlot,
  type BioSpec,
  type BioStationId,
  type SaltVivaPrompt,
  type UrineConstituentId,
  type UrineGradeInput,
  type UrineSpec,
  type UrineStationId,
} from '../test-tube-rack/engine';
import {
  ZOO_TABLE_BIO_COACH_STEPS,
  ZOO_TABLE_URINE_COACH_STEPS,
} from './zooTableCoachSteps';

/* --------------------------------- Scope ---------------------------------- */

export const ZOO_TABLE_LAB_IDS = [
  'zoo-01-biomolecule-tests',
  'zoo-02-urine-analysis',
] as const;

export type ZooTableLabId = (typeof ZOO_TABLE_LAB_IDS)[number];

export type ZooTableSpec = BioSpec | UrineSpec;

export type ZooTableVivaPrompt = SaltVivaPrompt;

/** Unknown lab ids fall back to the biomolecule wiring and never throw. */
function normaliseLabId(labId: string): ZooTableLabId {
  return labId === 'zoo-02-urine-analysis' ? 'zoo-02-urine-analysis' : 'zoo-01-biomolecule-tests';
}

export function isZooTableLab(labId: string): boolean {
  return (ZOO_TABLE_LAB_IDS as readonly string[]).includes(labId);
}

export function zooTableLabIdOf(labId: string): ZooTableLabId | null {
  return isZooTableLab(labId) ? (labId as ZooTableLabId) : null;
}

export const ZOO_TABLE_SUBMIT_LABEL = 'Submit Attempt';
export const ZOO_TABLE_VIVA_BADGE = 'Practice self-check';
export const ZOO_TABLE_VIVA_FOOTNOTES = {
  bio: ZOO_01_RUBRIC_NOTE,
  urine: ZOO_02_RUBRIC_NOTE,
} as const;
export const ZOO_TABLE_RUBRIC_NOTES = {
  bio: ZOO_01_RUBRIC_NOTE,
  urine: ZOO_02_RUBRIC_NOTE,
} as const;

export const ZOO_TABLE_BADGES: Readonly<Record<ZooTableLabId, string>> = {
  'zoo-01-biomolecule-tests': 'Biomolecule tests',
  'zoo-02-urine-analysis': 'Urine analysis',
};

/* --------------------------------- Actions -------------------------------- */

export type ZooTableActionKind = 'note-sample' | 'add-reagent' | 'heat-sample' | 'scoop-powder';

const ZOO_TABLE_ACTION_KINDS: readonly ZooTableActionKind[] = [
  'note-sample',
  'add-reagent',
  'heat-sample',
  'scoop-powder',
];

export const ZOO_TABLE_ACTION_VERB: Readonly<Record<ZooTableActionKind, TableVerbId>> = {
  'note-sample': 'place',
  'add-reagent': 'pour',
  'heat-sample': 'heat',
  'scoop-powder': 'scoop',
};

/* --------------------------- Bench procedure copy ------------------------- */

export const BIO_ADD_BENEDICT =
  "Benedict's reagent added — heat the tube in the boiling water bath for 2–3 minutes.";
export const BIO_ADD_NAOH = 'NaOH solution added — now add 1% CuSO₄ dropwise with shaking.';
export const BIO_CUSO4_NO_NAOH = 'Add NaOH solution first, then 1% CuSO₄ dropwise.';
export const BIO_WARM_NEUTRAL = 'Warmed the tube — no visible change.';

export const URN_ADD_ACETIC =
  'Urine acidified with dilute acetic acid — heat the upper part of the tube gently.';
export const URN_ADD_BENEDICT =
  "Benedict's reagent added — boil in the water bath for 2 minutes.";
export const URN_ADD_SULPHATE =
  'Urine saturated with ammonium sulphate — add a little sodium nitroprusside.';
export const URN_ADD_NITROPRUSSIDE =
  'Sodium nitroprusside added — now layer the liquor ammonia slowly along the side.';
export const URN_ADD_BENZIDINE = 'Benzidine reagent added — add hydrogen peroxide.';
export const URN_AMMONIA_PREREQ =
  'Saturate with ammonium sulphate and add sodium nitroprusside first, then layer the liquor ammonia slowly along the side.';
export const URN_PEROXIDE_NO_BENZIDINE = 'Add benzidine reagent first, then hydrogen peroxide.';
export const URN_WARM_NEUTRAL =
  "Warmed without the right reagent — no useful result; acidify with dilute acetic acid (or add Benedict's reagent) first.";

export const ZOO_TABLE_UNKNOWN_OBJECT = 'That object is not on this bench.';

export function zooTablePairNoopReason(carriedLabel: string, tappedLabel: string): string {
  return carriedLabel + ' and ' + tappedLabel + ' do not do anything together on this bench.';
}

/* ------------------------------ Object inventory -------------------------- */

interface ZooObjectDef {
  id: string;
  kind: LabObjectKind;
  label: string;
  zone: 'shelf' | 'bench';
}

const BIO_OBJECT_DEFS: readonly ZooObjectDef[] = [
  { id: 'bottle-iodine', kind: 'reagent-bottle', label: 'Iodine solution', zone: 'shelf' },
  { id: 'bottle-benedict', kind: 'reagent-bottle', label: "Benedict's reagent", zone: 'shelf' },
  { id: 'bottle-naoh', kind: 'reagent-bottle', label: 'NaOH solution', zone: 'shelf' },
  { id: 'bottle-cuso4', kind: 'reagent-bottle', label: '1% CuSO₄', zone: 'shelf' },
  { id: 'sample-a', kind: 'test-tube', label: 'Sample A', zone: 'bench' },
  { id: 'sample-b', kind: 'test-tube', label: 'Sample B', zone: 'bench' },
  { id: 'sample-c', kind: 'test-tube', label: 'Sample C', zone: 'bench' },
  { id: 'sample-d', kind: 'test-tube', label: 'Sample D', zone: 'bench' },
  { id: 'burner', kind: 'burner', label: 'Burner', zone: 'bench' },
];

const URINE_OBJECT_DEFS: readonly ZooObjectDef[] = [
  { id: 'bottle-acetic-acid', kind: 'reagent-bottle', label: 'Dilute acetic acid', zone: 'shelf' },
  { id: 'bottle-benedict', kind: 'reagent-bottle', label: "Benedict's reagent", zone: 'shelf' },
  { id: 'bottle-nitroprusside', kind: 'reagent-bottle', label: 'Sodium nitroprusside', zone: 'shelf' },
  { id: 'bottle-ammonium-sulphate', kind: 'reagent-bottle', label: 'Ammonium sulphate', zone: 'shelf' },
  { id: 'bottle-liquor-ammonia', kind: 'reagent-bottle', label: 'Liquor ammonia', zone: 'shelf' },
  { id: 'bottle-benzidine', kind: 'reagent-bottle', label: 'Benzidine reagent', zone: 'shelf' },
  { id: 'bottle-hydrogen-peroxide', kind: 'reagent-bottle', label: 'Hydrogen peroxide', zone: 'shelf' },
  { id: 'sulphur-powder', kind: 'salt-container', label: 'Sulphur powder', zone: 'shelf' },
  { id: 'urine-sample', kind: 'test-tube', label: 'Given urine sample', zone: 'bench' },
  { id: 'burner', kind: 'burner', label: 'Burner', zone: 'bench' },
];

const ZOO_TABLE_OBJECT_DEFS: Readonly<Record<ZooTableLabId, readonly ZooObjectDef[]>> = {
  'zoo-01-biomolecule-tests': BIO_OBJECT_DEFS,
  'zoo-02-urine-analysis': URINE_OBJECT_DEFS,
};

function slotIdFor(def: ZooObjectDef): string {
  return def.zone + '-' + def.id;
}

export const ZOO_TABLE_OBJECT_IDS: Readonly<Record<ZooTableLabId, readonly string[]>> = {
  'zoo-01-biomolecule-tests': BIO_OBJECT_DEFS.map((def) => def.id),
  'zoo-02-urine-analysis': URINE_OBJECT_DEFS.map((def) => def.id),
};

const ZOO_TABLE_SAMPLE_IDS: Readonly<Record<ZooTableLabId, readonly string[]>> = {
  'zoo-01-biomolecule-tests': ['sample-a', 'sample-b', 'sample-c', 'sample-d'],
  'zoo-02-urine-analysis': ['urine-sample'],
};

const ZOO_TABLE_REAGENT_IDS: Readonly<Record<ZooTableLabId, readonly string[]>> = {
  'zoo-01-biomolecule-tests': [
    'bottle-iodine',
    'bottle-benedict',
    'bottle-naoh',
    'bottle-cuso4',
  ],
  'zoo-02-urine-analysis': [
    'bottle-acetic-acid',
    'bottle-benedict',
    'bottle-nitroprusside',
    'bottle-ammonium-sulphate',
    'bottle-liquor-ammonia',
    'bottle-benzidine',
    'bottle-hydrogen-peroxide',
  ],
};

const ZOO_TABLE_BASE_TINT: Readonly<Record<ZooTableLabId, string>> = {
  'zoo-01-biomolecule-tests': '#F3E8DC',
  'zoo-02-urine-analysis': '#F2D07A',
};

const ZOO_TABLE_LABELS_BY_ID: Readonly<Record<ZooTableLabId, Readonly<Record<string, string>>>> = {
  'zoo-01-biomolecule-tests': Object.fromEntries(
    BIO_OBJECT_DEFS.map((def) => [def.id, def.label]),
  ),
  'zoo-02-urine-analysis': Object.fromEntries(
    URINE_OBJECT_DEFS.map((def) => [def.id, def.label]),
  ),
};

function labelOf(lab: ZooTableLabId, objectId: string): string {
  return ZOO_TABLE_LABELS_BY_ID[lab][objectId] ?? objectId;
}

export function zooTableObjectIds(labId: string): readonly string[] {
  return ZOO_TABLE_OBJECT_IDS[normaliseLabId(labId)];
}

const ZOO_TABLE_LAYOUT_ENTRIES: Readonly<Record<ZooTableLabId, readonly TableLayoutEntry[]>> = {
  'zoo-01-biomolecule-tests': layoutEntriesFor(BIO_OBJECT_DEFS),
  'zoo-02-urine-analysis': layoutEntriesFor(URINE_OBJECT_DEFS),
};

function layoutEntriesFor(defs: readonly ZooObjectDef[]): readonly TableLayoutEntry[] {
  const shelf = defs
    .filter((def) => def.zone === 'shelf')
    .map((def) => ({ id: def.id, zone: 'shelf' as const }));
  const bench = defs
    .filter((def) => def.zone === 'bench')
    .map((def) => ({ id: def.id, zone: 'bench' as const }));
  return [...shelf, ...bench];
}

export function zooTableLayoutEntries(labId: string): readonly TableLayoutEntry[] {
  return ZOO_TABLE_LAYOUT_ENTRIES[normaliseLabId(labId)];
}

const ZOO_TABLE_LEGEND_IDS: Readonly<Record<ZooTableLabId, readonly string[]>> = {
  'zoo-01-biomolecule-tests': [
    'bottle-iodine',
    'bottle-benedict',
    'bottle-naoh',
    'bottle-cuso4',
    'sample-a',
    'sample-b',
    'sample-c',
    'sample-d',
  ],
  'zoo-02-urine-analysis': [
    'bottle-acetic-acid',
    'bottle-benedict',
    'bottle-nitroprusside',
    'bottle-ammonium-sulphate',
    'bottle-liquor-ammonia',
    'bottle-benzidine',
    'bottle-hydrogen-peroxide',
    'sulphur-powder',
    'urine-sample',
  ],
};

export function zooTableLegend(labId: string): readonly { id: string; label: string }[] {
  const lab = normaliseLabId(labId);
  return ZOO_TABLE_LEGEND_IDS[lab].map((id) => ({ id, label: labelOf(lab, id) }));
}

/* ------------------------------ Sample slot keys --------------------------- */

export const ZOO_TABLE_BIO_SLOT_OF_SAMPLE: Readonly<Record<string, BioSampleSlot>> = {
  'sample-a': 'A',
  'sample-b': 'B',
  'sample-c': 'C',
  'sample-d': 'D',
};

export const ZOO_TABLE_BIO_MENU_ID_BY_SLOT = {
  a: 'lt-bio-conclusion-a',
  b: 'lt-bio-conclusion-b',
  c: 'lt-bio-conclusion-c',
} as const;

export const ZOO_TABLE_URINE_MENU_ID_BY_CONSTITUENT: Readonly<Record<UrineConstituentId, string>> = {
  albumin: 'lt-urn-conclusion-albumin',
  glucose: 'lt-urn-conclusion-sugar',
  'ketone-bodies': 'lt-urn-conclusion-ketone',
  'bile-salts': 'lt-urn-conclusion-bile-salts',
  blood: 'lt-urn-conclusion-blood',
};

function bioSlotOf(sampleId: string): BioSampleSlot {
  const direct = ZOO_TABLE_BIO_SLOT_OF_SAMPLE[sampleId];
  if (direct) return direct;
  const upper = sampleId.replace(/^sample-/i, '').toUpperCase();
  return (BIO_SAMPLE_SLOT_IDS as readonly string[]).includes(upper)
    ? (upper as BioSampleSlot)
    : 'A';
}

function bioConclusionMenuId(slot: string): string {
  const key = slot.toLowerCase();
  if (key === 'a') return ZOO_TABLE_BIO_MENU_ID_BY_SLOT.a;
  if (key === 'b') return ZOO_TABLE_BIO_MENU_ID_BY_SLOT.b;
  return ZOO_TABLE_BIO_MENU_ID_BY_SLOT.c;
}

export function zooTableSampleLabel(labId: string, sampleId: string): string {
  const lab = normaliseLabId(labId);
  if (lab === 'zoo-01-biomolecule-tests') return 'Sample ' + bioSlotOf(sampleId);
  return labelOf(lab, sampleId);
}

/* --------------------------------- Stages --------------------------------- */

export const ZOO_TABLE_BIO_STAGE_ORDER = ['setup', 'tests', 'report'] as const;
export const ZOO_TABLE_URINE_STAGE_ORDER = ['physical', 'tests', 'report'] as const;

export const ZOO_TABLE_BIO_STAGE_LABELS: Readonly<Record<string, string>> = {
  setup: 'Setup',
  tests: 'Tests',
  report: 'Report',
};

export const ZOO_TABLE_URINE_STAGE_LABELS: Readonly<Record<string, string>> = {
  physical: 'Physical',
  tests: 'Tests',
  report: 'Report',
};

export const ZOO_TABLE_STAGE_ORDERS: Readonly<Record<ZooTableLabId, readonly string[]>> = {
  'zoo-01-biomolecule-tests': ZOO_TABLE_BIO_STAGE_ORDER,
  'zoo-02-urine-analysis': ZOO_TABLE_URINE_STAGE_ORDER,
};

export const ZOO_TABLE_STAGE_LABELS: Readonly<
  Record<ZooTableLabId, Readonly<Record<string, string>>>
> = {
  'zoo-01-biomolecule-tests': ZOO_TABLE_BIO_STAGE_LABELS,
  'zoo-02-urine-analysis': ZOO_TABLE_URINE_STAGE_LABELS,
};

export function deriveZooTableStage(
  labId: string,
  rows: readonly { stationId: string }[],
): string {
  const lab = normaliseLabId(labId);
  const safeRows = Array.isArray(rows) ? rows : [];
  const logged = new Set(safeRows.map((row) => row.stationId));
  if (lab === 'zoo-01-biomolecule-tests') {
    if (!logged.has('ttr-bio-stn-preliminary')) return 'setup';
    return BIO_TEST_STATION_IDS.every((stationId) => logged.has(stationId)) ? 'report' : 'tests';
  }
  if (!logged.has('ttr-urn-stn-physical')) return 'physical';
  return URINE_TEST_STATION_IDS.every((stationId) => logged.has(stationId)) ? 'report' : 'tests';
}

/* ----------------------------- State + event log --------------------------- */

export interface ZooTableSampleState {
  reagents: readonly string[];
  heated: boolean;
  scooped: boolean;
  tintHex: string | null;
}

export interface ZooTableState {
  setupNoted: boolean;
  samples: Readonly<Record<string, ZooTableSampleState>>;
}

const EMPTY_SAMPLE_STATE: ZooTableSampleState = {
  reagents: [],
  heated: false,
  scooped: false,
  tintHex: null,
};

export function createInitialZooTableState(labId: string): ZooTableState {
  const lab = normaliseLabId(labId);
  const samples: Record<string, ZooTableSampleState> = {};
  for (const sampleId of ZOO_TABLE_SAMPLE_IDS[lab]) {
    samples[sampleId] = { reagents: [], heated: false, scooped: false, tintHex: null };
  }
  return { setupNoted: false, samples };
}

export interface ZooTableEvent extends TableEvent {
  action: ZooTableActionKind;
}

export type ZooTableEventInput = Omit<ZooTableEvent, 'seq'>;

export type ZooTableLog = readonly ZooTableEvent[];

/** Appends one event with `seq = log.length` and a fixed key order. Pure. */
export function appendZooTableEvent(
  log: ZooTableLog,
  event: ZooTableEventInput,
): ZooTableLog {
  const next: ZooTableEvent = {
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
export function zooTableLogToJson(log: ZooTableLog): string {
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

/** Parses a log written by `zooTableLogToJson`; malformed input yields an empty log. */
export function zooTableLogFromJson(raw: string): ZooTableLog {
  if (typeof raw !== 'string' || raw.length === 0) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const log: ZooTableEvent[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const verb = typeof row.verb === 'string' ? (row.verb as TableVerbId) : null;
    const action =
      typeof row.action === 'string' &&
      (ZOO_TABLE_ACTION_KINDS as readonly string[]).includes(row.action)
        ? (row.action as ZooTableActionKind)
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

/* --------------------------------- Outcomes -------------------------------- */

const CLEAR_GLYPH: ReactionGlyph = { shape: 'clear', tintHex: '#F3E8DC' };

const NO_CHANGE_OBSERVATION_RE =
  /no turbidity|no purple ring|no blue colour|stays yellow-brown|stays clear blue|stays pale blue|floats on the surface|clear colourless|no visual distinction/;

/** Warm-only outcome glyph for one engine observation string (case-insensitive). */
export function zooTableGlyphForObservation(observation: string): ReactionGlyph {
  const text = typeof observation === 'string' ? observation.toLowerCase() : '';
  if (NO_CHANGE_OBSERVATION_RE.test(text)) return { shape: 'clear', tintHex: '#F3E8DC' };
  if (text.includes('blue-black')) return { shape: 'swatch', tintHex: '#1A1412' };
  if (text.includes('brick-red')) return { shape: 'ppt-cluster', tintHex: '#A94A26' };
  if (text.includes('violet-purple')) return { shape: 'swatch', tintHex: '#7A3558' };
  if (text.includes('white coagulum') || text.includes('turbidity')) {
    return { shape: 'ppt-cluster', tintHex: '#F3E8DC' };
  }
  if (text.includes('purple ring')) return { shape: 'swatch', tintHex: '#8E3B5E' };
  if (text.includes('sink')) return { shape: 'ppt-cluster', tintHex: '#E8C547' };
  if (text.includes('blue / blue-green')) return { shape: 'swatch', tintHex: '#5C4A52' };
  if (text.includes('pale yellow') || text.includes('turbid') || text.includes('fruity smell')) {
    return { shape: 'swatch', tintHex: '#F2D07A' };
  }
  return { shape: 'swatch', tintHex: '#E08A3C' };
}

function kindForGlyph(glyph: ReactionGlyph): ReactionOutcomeKind {
  switch (glyph.shape) {
    case 'bubbles':
      return 'gas';
    case 'ppt-cluster':
      return 'precipitate';
    case 'fume-plume':
    case 'smell-squiggle':
      return 'smell';
    case 'swatch':
      return 'colour-change';
    case 'flame-tongue':
      return 'flame';
    default:
      return 'none';
  }
}

function outcomeFromCaption(caption: string): ReactionOutcome {
  if (!caption) return { kind: 'none', caption: '', glyph: CLEAR_GLYPH };
  const glyph = zooTableGlyphForObservation(caption);
  return { kind: kindForGlyph(glyph), caption, glyph };
}

/** The engine's neutral intermediate caption outcome (always the clear glyph). */
export function zooTableOutcomeOfCaption(caption: string): ReactionOutcome {
  return { kind: 'none', caption, glyph: CLEAR_GLYPH };
}

function observationForStation(
  labId: string,
  spec: ZooTableSpec,
  stationId: string,
  sampleId: string,
): string {
  if (normaliseLabId(labId) === 'zoo-01-biomolecule-tests') {
    return bioStationObservationFor(spec as BioSpec, stationId, bioSlotOf(sampleId));
  }
  return urineStationObservationFor(spec as UrineSpec, stationId);
}

/** Engine observation truth (NEVER the inference) wrapped as a warm-glyph outcome. */
export function zooTableOutcomeForStation(
  labId: string,
  spec: ZooTableSpec,
  stationId: string,
  sampleOrUrineId: string,
): ReactionOutcome {
  return outcomeFromCaption(observationForStation(labId, spec, stationId, sampleOrUrineId));
}

/* ---------------------------------- Reducer -------------------------------- */

export interface ZooTableBeatResult {
  state: ZooTableState;
  event: ZooTableEventInput;
  verb: TableVerbId;
  action: ZooTableActionKind;
  stationId: string | null;
  sampleId: string | null;
  outcome: ReactionOutcome | null;
  noopCaption: string | null;
  milestone: 'setup_complete' | null;
  refused: boolean;
}

function withSample(
  state: ZooTableState,
  sampleId: string,
  sample: ZooTableSampleState,
): ZooTableState {
  return { ...state, samples: { ...state.samples, [sampleId]: sample } };
}

/**
 * One pure bench beat: routes the student's action to a station beat (engine observation
 * truth) or an accepted intermediate procedure beat. Never mutates; total on unknown ids.
 */
export function runZooTableAction(
  state: ZooTableState,
  action: ZooTableActionKind,
  actorId: string,
  targetId: string | null,
  spec: ZooTableSpec,
  labId: string,
): ZooTableBeatResult {
  const lab = normaliseLabId(labId);
  const sampleIds = ZOO_TABLE_SAMPLE_IDS[lab];
  const refused = (): ZooTableBeatResult => ({
    state,
    event: { verb: 'place', action, actorId, targetId, reactionRuleId: null },
    verb: 'place',
    action,
    stationId: null,
    sampleId: null,
    outcome: null,
    noopCaption: ZOO_TABLE_UNKNOWN_OBJECT,
    milestone: null,
    refused: true,
  });

  if (!(ZOO_TABLE_ACTION_KINDS as readonly string[]).includes(action)) return refused();

  if (action === 'note-sample') {
    if (!sampleIds.includes(actorId)) return refused();
    const stationId =
      lab === 'zoo-01-biomolecule-tests' ? 'ttr-bio-stn-preliminary' : 'ttr-urn-stn-physical';
    const outcome = zooTableOutcomeForStation(lab, spec, stationId, actorId);
    const prev = state.samples[actorId] ?? EMPTY_SAMPLE_STATE;
    const nextState = withSample(state, actorId, { ...prev, tintHex: outcome.glyph.tintHex });
    const milestone: 'setup_complete' | null = state.setupNoted ? null : 'setup_complete';
    return {
      state: { ...nextState, setupNoted: true },
      event: { verb: 'place', action, actorId, targetId: null, reactionRuleId: stationId },
      verb: 'place',
      action,
      stationId,
      sampleId: actorId,
      outcome,
      noopCaption: null,
      milestone,
      refused: false,
    };
  }

  if (action === 'add-reagent') {
    if (
      !ZOO_TABLE_REAGENT_IDS[lab].includes(actorId) ||
      targetId === null ||
      !sampleIds.includes(targetId)
    ) {
      return refused();
    }
    const sampleId = targetId;
    const prev = state.samples[sampleId] ?? EMPTY_SAMPLE_STATE;
    let stationId: string | null = null;
    let caption: string | null = null;
    if (lab === 'zoo-01-biomolecule-tests') {
      if (actorId === 'bottle-iodine') stationId = 'ttr-bio-stn-iodine';
      else if (actorId === 'bottle-benedict') caption = BIO_ADD_BENEDICT;
      else if (actorId === 'bottle-naoh') caption = BIO_ADD_NAOH;
      else if (actorId === 'bottle-cuso4') {
        if (prev.reagents.includes('bottle-naoh')) stationId = 'ttr-bio-stn-biuret';
        else caption = BIO_CUSO4_NO_NAOH;
      }
    } else {
      if (actorId === 'bottle-acetic-acid') caption = URN_ADD_ACETIC;
      else if (actorId === 'bottle-benedict') caption = URN_ADD_BENEDICT;
      else if (actorId === 'bottle-nitroprusside') caption = URN_ADD_NITROPRUSSIDE;
      else if (actorId === 'bottle-ammonium-sulphate') caption = URN_ADD_SULPHATE;
      else if (actorId === 'bottle-benzidine') caption = URN_ADD_BENZIDINE;
      else if (actorId === 'bottle-liquor-ammonia') {
        if (
          prev.reagents.includes('bottle-ammonium-sulphate') &&
          prev.reagents.includes('bottle-nitroprusside')
        ) {
          stationId = 'ttr-urn-stn-rothera';
        } else {
          caption = URN_AMMONIA_PREREQ;
        }
      } else if (actorId === 'bottle-hydrogen-peroxide') {
        if (prev.reagents.includes('bottle-benzidine')) stationId = 'ttr-urn-stn-benzidine';
        else caption = URN_PEROXIDE_NO_BENZIDINE;
      }
    }
    const outcome = stationId
      ? zooTableOutcomeForStation(lab, spec, stationId, sampleId)
      : zooTableOutcomeOfCaption(caption ?? '');
    const nextSample: ZooTableSampleState = {
      reagents: [...prev.reagents, actorId],
      heated: false,
      scooped: prev.scooped,
      tintHex: stationId ? outcome.glyph.tintHex : prev.tintHex,
    };
    return {
      state: withSample(state, sampleId, nextSample),
      event: { verb: 'pour', action, actorId, targetId: sampleId, reactionRuleId: stationId },
      verb: 'pour',
      action,
      stationId,
      sampleId,
      outcome,
      noopCaption: null,
      milestone: null,
      refused: false,
    };
  }

  if (action === 'heat-sample') {
    if (actorId !== 'burner' || targetId === null || !sampleIds.includes(targetId)) {
      return refused();
    }
    const sampleId = targetId;
    const prev = state.samples[sampleId] ?? EMPTY_SAMPLE_STATE;
    const lastReagent =
      prev.reagents.length > 0 ? prev.reagents[prev.reagents.length - 1] : null;
    let stationId: string | null = null;
    let caption: string | null = null;
    if (lab === 'zoo-01-biomolecule-tests') {
      if (lastReagent === 'bottle-benedict') stationId = 'ttr-bio-stn-benedict';
      else caption = BIO_WARM_NEUTRAL;
    } else if (lastReagent === 'bottle-acetic-acid') {
      stationId = 'ttr-urn-stn-heat-coagulation';
    } else if (lastReagent === 'bottle-benedict') {
      stationId = 'ttr-urn-stn-benedict';
    } else {
      caption = URN_WARM_NEUTRAL;
    }
    const outcome = stationId
      ? zooTableOutcomeForStation(lab, spec, stationId, sampleId)
      : zooTableOutcomeOfCaption(caption ?? '');
    const nextSample: ZooTableSampleState = {
      reagents: prev.reagents,
      heated: true,
      scooped: prev.scooped,
      tintHex: stationId ? outcome.glyph.tintHex : prev.tintHex,
    };
    return {
      state: withSample(state, sampleId, nextSample),
      event: { verb: 'heat', action, actorId, targetId: sampleId, reactionRuleId: stationId },
      verb: 'heat',
      action,
      stationId,
      sampleId,
      outcome,
      noopCaption: null,
      milestone: null,
      refused: false,
    };
  }

  /* scoop-powder */
  if (
    lab !== 'zoo-02-urine-analysis' ||
    actorId !== 'sulphur-powder' ||
    targetId === null ||
    !sampleIds.includes(targetId)
  ) {
    return refused();
  }
  const sampleId = targetId;
  const prev = state.samples[sampleId] ?? EMPTY_SAMPLE_STATE;
  const stationId = 'ttr-urn-stn-hay';
  const outcome = zooTableOutcomeForStation(lab, spec, stationId, sampleId);
  const nextSample: ZooTableSampleState = {
    reagents: prev.reagents,
    heated: prev.heated,
    scooped: true,
    tintHex: outcome.glyph.tintHex,
  };
  return {
    state: withSample(state, sampleId, nextSample),
    event: { verb: 'scoop', action, actorId, targetId: sampleId, reactionRuleId: stationId },
    verb: 'scoop',
    action,
    stationId,
    sampleId,
    outcome,
    noopCaption: null,
    milestone: null,
    refused: false,
  };
}

/** Re-runs one logged event against the state it was played from (state only). */
export function applyZooTableEvent(
  state: ZooTableState,
  event: ZooTableEvent,
  spec: ZooTableSpec,
  labId: string,
): ZooTableState {
  return runZooTableAction(state, event.action, event.actorId, event.targetId, spec, labId).state;
}

/** Pure fold over the reducer: replaying a log reproduces the incremental state. */
export function replayZooTableEvents(
  initial: ZooTableState,
  log: ZooTableLog,
  spec: ZooTableSpec,
  labId: string,
): ZooTableState {
  let state = initial;
  const events = Array.isArray(log) ? log : [];
  for (const event of events) {
    state = applyZooTableEvent(state, event, spec, labId);
  }
  return state;
}

/* --------------------------- Object-set derivation ------------------------- */

export function zooTableObjectSet(state: ZooTableState, labId: string): TableObjectSet {
  const lab = normaliseLabId(labId);
  const baseTint = ZOO_TABLE_BASE_TINT[lab];
  const objects: LabObject[] = ZOO_TABLE_OBJECT_DEFS[lab].map((def) => {
    const slotId = slotIdFor(def);
    if (def.kind === 'test-tube') {
      const sample = state.samples[def.id] ?? EMPTY_SAMPLE_STATE;
      const contents: LabContents = normaliseContents({
        kind: 'solution',
        reagents: sample.reagents,
        tintHex: sample.tintHex ?? baseTint,
        volumeMl: Math.min(120, 60 + 20 * sample.reagents.length),
      });
      return createLabObject({
        id: def.id,
        kind: 'test-tube',
        label: def.label,
        slotId,
        contents,
        hot: sample.heated,
      });
    }
    if (def.kind === 'burner') {
      return createLabObject({ id: def.id, kind: 'burner', label: def.label, slotId, lit: true });
    }
    return createLabObject({ id: def.id, kind: def.kind, label: def.label, slotId });
  });
  const slots = objects.map((object) => ({ id: object.slotId, kind: object.kind }));
  return createTableObjectSet(objects, slots);
}

/* --------------------------- Tap-tap activation --------------------------- */

export type ZooTableActivation =
  | { kind: 'pick'; objectId: string }
  | { kind: 'put-down' }
  | { kind: 'action'; action: ZooTableActionKind; actorId: string; targetId: string | null }
  | { kind: 'none'; reason: string };

/**
 * The one tap-tap contract: what does tapping `tappedId` do, given what is in hand?
 * Empty hands note a sample tube or pick a bottle / the burner / the sulphur jar; tapping the
 * object in hand puts it down; tapping a sample tube with a tool resolves the bench pair.
 */
export function resolveZooTableActivation(
  labId: string,
  carryId: string | null,
  tappedId: string,
  state: ZooTableState,
  spec?: ZooTableSpec | null,
): ZooTableActivation {
  void state;
  void spec;
  const lab = normaliseLabId(labId);
  const ids = ZOO_TABLE_OBJECT_IDS[lab];
  if (!ids.includes(tappedId)) return { kind: 'none', reason: ZOO_TABLE_UNKNOWN_OBJECT };
  const sampleIds = ZOO_TABLE_SAMPLE_IDS[lab];
  const validCarry = carryId !== null && ids.includes(carryId) ? carryId : null;
  if (validCarry === null) {
    if (sampleIds.includes(tappedId)) {
      return { kind: 'action', action: 'note-sample', actorId: tappedId, targetId: null };
    }
    return { kind: 'pick', objectId: tappedId };
  }
  if (validCarry === tappedId) return { kind: 'put-down' };
  if (sampleIds.includes(tappedId)) {
    if (ZOO_TABLE_REAGENT_IDS[lab].includes(validCarry)) {
      return { kind: 'action', action: 'add-reagent', actorId: validCarry, targetId: tappedId };
    }
    if (validCarry === 'sulphur-powder') {
      return { kind: 'action', action: 'scoop-powder', actorId: validCarry, targetId: tappedId };
    }
    if (validCarry === 'burner') {
      return { kind: 'action', action: 'heat-sample', actorId: validCarry, targetId: tappedId };
    }
  }
  return {
    kind: 'none',
    reason: zooTablePairNoopReason(labelOf(lab, validCarry), labelOf(lab, tappedId)),
  };
}

/* ------------------------ Station menus + conclusions ---------------------- */

export interface ZooTableStationMenu {
  id: string;
  label: string;
  reagent: string;
  hint: string;
  observationOptions: readonly string[];
  inferenceOptions: readonly string[];
}

export interface ZooTableConclusionMenu {
  id: string;
  label: string;
  options: readonly string[];
}

const NOT_IDENTIFIED_YET = 'Not identified yet';

const BIO_STATION_META: Readonly<
  Record<BioStationId, { label: string; reagent: string; hint: string }>
> = {
  'ttr-bio-stn-preliminary': {
    label: 'Preliminary',
    reagent: 'None — note the sample codes',
    hint: 'Set out samples A–D and note that D is the distilled-water control.',
  },
  'ttr-bio-stn-iodine': {
    label: 'Iodine test',
    reagent: 'Iodine solution',
    hint: 'Add 2–3 drops of iodine solution to the sample at room temperature and note the colour.',
  },
  'ttr-bio-stn-benedict': {
    label: "Benedict's test",
    reagent: "Benedict's reagent",
    hint: "Add 1 mL of sample to 2 mL Benedict's reagent and heat in a boiling water bath for 2–3 minutes.",
  },
  'ttr-bio-stn-biuret': {
    label: 'Biuret test',
    reagent: 'NaOH + 1% CuSO₄ (dropwise)',
    hint: 'Add 2 mL NaOH to 2 mL of sample, then 2–3 drops of 1% CuSO₄ dropwise and note the colour.',
  },
};

const URINE_STATION_META: Readonly<
  Record<UrineStationId, { label: string; reagent: string; hint: string }>
> = {
  'ttr-urn-stn-physical': {
    label: 'Physical examination',
    reagent: 'None — colour, smell, appearance, pH',
    hint: 'Note the colour, smell and appearance (clear or turbid) and test the pH of the urine sample.',
  },
  'ttr-urn-stn-heat-coagulation': {
    label: 'Heat coagulation test',
    reagent: 'Dilute acetic acid + heat',
    hint: 'Acidify 5 mL urine with a few drops of dilute acetic acid and heat only the upper part gently.',
  },
  'ttr-urn-stn-benedict': {
    label: "Benedict's test",
    reagent: "Benedict's reagent",
    hint: "Add 1 mL urine to 2 mL Benedict's reagent and boil in a water bath for 2 minutes.",
  },
  'ttr-urn-stn-rothera': {
    label: "Rothera's test",
    reagent: 'Ammonium sulphate + sodium nitroprusside + liquor ammonia',
    hint: 'Saturate 5 mL urine with ammonium sulphate, add sodium nitroprusside and layer liquor ammonia slowly along the side.',
  },
  'ttr-urn-stn-hay': {
    label: "Hay's test",
    reagent: 'Sulphur powder',
    hint: 'Sprinkle a pinch of sulphur powder on the surface of the urine and see whether the particles sink.',
  },
  'ttr-urn-stn-benzidine': {
    label: 'Benzidine test',
    reagent: 'Benzidine reagent + hydrogen peroxide',
    hint: 'Add benzidine reagent and hydrogen peroxide and note any blue colour.',
  },
};

/** Fixed-order union over the 6 assignments x 4 sample slots (seed-independent). */
function bioUnionFor(stationId: BioStationId, kind: 'observation' | 'inference'): string[] {
  const options: string[] = [];
  for (const assignment of BIO_ASSIGNMENTS) {
    const spec: BioSpec = { assignment };
    for (const slot of BIO_SAMPLE_SLOT_IDS) {
      const value =
        kind === 'observation'
          ? bioStationObservationFor(spec, stationId, slot)
          : bioStationInferenceFor(spec, stationId, slot);
      if (value && !options.includes(value)) options.push(value);
    }
  }
  return options;
}

/** Fixed-order union over the five single-constituent probes plus the paired probe. */
function urineUnionFor(stationId: UrineStationId, kind: 'observation' | 'inference'): string[] {
  const options: string[] = [];
  const probes: readonly UrineSpec[] = [
    ...URINE_CONSTITUENT_IDS.map((id): UrineSpec => ({ constituents: [id] })),
    { constituents: ['albumin', 'ketone-bodies'] },
  ];
  for (const probe of probes) {
    const value =
      kind === 'observation'
        ? urineStationObservationFor(probe, stationId)
        : urineStationInferenceFor(probe, stationId);
    if (value && !options.includes(value)) options.push(value);
  }
  return options;
}

export const ZOO_TABLE_BIO_STATIONS: readonly ZooTableStationMenu[] = BIO_STATION_IDS.map(
  (stationId) => ({
    id: stationId,
    label: BIO_STATION_META[stationId].label,
    reagent: BIO_STATION_META[stationId].reagent,
    hint: BIO_STATION_META[stationId].hint,
    observationOptions: bioUnionFor(stationId, 'observation'),
    inferenceOptions: bioUnionFor(stationId, 'inference'),
  }),
);

export const ZOO_TABLE_URINE_STATIONS: readonly ZooTableStationMenu[] = URINE_STATION_IDS.map(
  (stationId) => ({
    id: stationId,
    label: URINE_STATION_META[stationId].label,
    reagent: URINE_STATION_META[stationId].reagent,
    hint: URINE_STATION_META[stationId].hint,
    observationOptions: urineUnionFor(stationId, 'observation'),
    inferenceOptions: urineUnionFor(stationId, 'inference'),
  }),
);

export function zooTableStationMenu(
  labId: string,
  stationId: string,
): ZooTableStationMenu | null {
  const lab = normaliseLabId(labId);
  const stations =
    lab === 'zoo-01-biomolecule-tests' ? ZOO_TABLE_BIO_STATIONS : ZOO_TABLE_URINE_STATIONS;
  return stations.find((station) => station.id === stationId) ?? null;
}

const ZOO_BIO_CONCLUSION_OPTIONS: readonly string[] = [
  NOT_IDENTIFIED_YET,
  BIO_MOLECULE_LABELS.starch,
  BIO_MOLECULE_LABELS.glucose,
  BIO_MOLECULE_LABELS.protein,
];

const ZOO_URINE_CONCLUSION_OPTIONS: readonly string[] = [
  NOT_IDENTIFIED_YET,
  'Present',
  'Absent',
];

export const ZOO_TABLE_CONCLUSION_MENUS: Readonly<
  Record<ZooTableLabId, readonly ZooTableConclusionMenu[]>
> = {
  'zoo-01-biomolecule-tests': [
    {
      id: ZOO_TABLE_BIO_MENU_ID_BY_SLOT.a,
      label: 'Sample A contains',
      options: ZOO_BIO_CONCLUSION_OPTIONS,
    },
    {
      id: ZOO_TABLE_BIO_MENU_ID_BY_SLOT.b,
      label: 'Sample B contains',
      options: ZOO_BIO_CONCLUSION_OPTIONS,
    },
    {
      id: ZOO_TABLE_BIO_MENU_ID_BY_SLOT.c,
      label: 'Sample C contains',
      options: ZOO_BIO_CONCLUSION_OPTIONS,
    },
  ],
  'zoo-02-urine-analysis': URINE_CONSTITUENT_IDS.map((id) => ({
    id: ZOO_TABLE_URINE_MENU_ID_BY_CONSTITUENT[id],
    label: URINE_CONSTITUENT_LABELS[id] + ' in the urine sample',
    options: ZOO_URINE_CONCLUSION_OPTIONS,
  })),
};

/* ---------------------------- Observation values --------------------------- */

/** One logged row in the catalog's five-column key order (trimmed raw strings). */
export function zooTableObservationValues(
  labId: string,
  stationId: string,
  sampleId: string,
  observation: string,
  inference: string,
): Record<string, string> {
  const lab = normaliseLabId(labId);
  const menu = zooTableStationMenu(lab, stationId);
  return {
    sample: zooTableSampleLabel(lab, sampleId),
    test: menu?.label ?? '',
    reagent: menu?.reagent ?? '',
    observation: typeof observation === 'string' ? observation.trim() : '',
    inference: typeof inference === 'string' ? inference.trim() : '',
  };
}

/* ---------------------------------- Viva ----------------------------------- */

/** Delegates the frozen engine picker verbatim with the same (seed, mode). */
export function pickZooTableViva(
  labId: string,
  seed: number,
  mode: ExamMode,
): ZooTableVivaPrompt {
  return normaliseLabId(labId) === 'zoo-01-biomolecule-tests'
    ? pickBioViva(seed, mode)
    : pickUrineViva(seed, mode);
}

/* ------------------------------- Grading ---------------------------------- */

export interface ZooTableAttemptRow {
  stationId: string;
  sampleId: string;
  observation: string;
  inference: string;
}

export interface ZooTableAttemptInput {
  rows: readonly ZooTableAttemptRow[];
  conclusions: Readonly<Record<string, string | null>>;
  vivaCorrect: boolean;
  vivaAnswered: boolean;
}

export interface ZooTableReadinessItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface ZooTableGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  readiness: readonly ZooTableReadinessItem[];
  readinessLabel: string;
}

function bioGradeInputFrom(input: ZooTableAttemptInput, spec: BioSpec): BioGradeInput {
  const pairKeys = new Set<string>();
  for (const row of input.rows) {
    if ((BIO_TEST_STATION_IDS as readonly string[]).includes(row.stationId)) {
      pairKeys.add(row.stationId + ':' + bioSlotOf(row.sampleId));
    }
  }
  const allPairsRecorded = BIO_TEST_STATION_IDS.every((stationId) =>
    BIO_SAMPLE_SLOT_IDS.every((slot) => pairKeys.has(stationId + ':' + slot)),
  );
  const observationsMatch =
    input.rows.length > 0 &&
    input.rows.every(
      (row) =>
        row.observation ===
        bioStationObservationFor(spec, row.stationId, bioSlotOf(row.sampleId)),
    );
  const identificationsCorrect = (['A', 'B', 'C'] as const).every(
    (slot) =>
      input.conclusions[bioConclusionMenuId(slot)] === BIO_MOLECULE_LABELS[spec.assignment[slot]],
  );
  return {
    vivaCorrect: input.vivaCorrect,
    vivaAnswered: input.vivaAnswered,
    allPairsRecorded,
    observationsMatch,
    identificationsCorrect,
  };
}

function bioReadinessFrom(input: BioGradeInput): ZooTableReadinessItem[] {
  return [
    {
      id: 'practice-bio-tests',
      label: 'Every test run on every sample',
      passed: input.allPairsRecorded,
      detail: input.allPairsRecorded
        ? 'All 12 test x sample rows are recorded.'
        : "Run iodine, Benedict's and Biuret tests on samples A–D and log every row.",
    },
    {
      id: 'practice-bio-observations',
      label: 'Observations match the bench',
      passed: input.observationsMatch,
      detail: input.observationsMatch
        ? 'Every logged observation matches the bench output.'
        : 'Log observations that match the bench output for each row.',
    },
    {
      id: 'practice-bio-identify',
      label: 'Samples A, B and C identified',
      passed: input.identificationsCorrect,
      detail: input.identificationsCorrect
        ? 'Samples A, B and C are correctly identified.'
        : 'Select the correct biomolecule for samples A, B and C.',
    },
    {
      id: 'practice-bio-viva',
      label: 'Quick viva answered correctly',
      passed: input.vivaCorrect,
      detail: input.vivaCorrect
        ? 'Quick viva answered correctly.'
        : 'Answer the quick viva self-check.',
    },
  ];
}

function urineGradeInputFrom(input: ZooTableAttemptInput, spec: UrineSpec): UrineGradeInput {
  const logged = new Set(input.rows.map((row) => row.stationId));
  const allStationsRecorded = URINE_STATION_IDS.every((stationId) => logged.has(stationId));
  const observationsMatch =
    input.rows.length > 0 &&
    input.rows.every(
      (row) => row.observation === urineStationObservationFor(spec, row.stationId),
    );
  const verdictsCorrect = URINE_CONSTITUENT_IDS.every((id) => {
    const expected = spec.constituents.includes(id) ? 'Present' : 'Absent';
    return input.conclusions[ZOO_TABLE_URINE_MENU_ID_BY_CONSTITUENT[id]] === expected;
  });
  return {
    vivaCorrect: input.vivaCorrect,
    vivaAnswered: input.vivaAnswered,
    allStationsRecorded,
    observationsMatch,
    verdictsCorrect,
  };
}

function urineReadinessFrom(input: UrineGradeInput): ZooTableReadinessItem[] {
  return [
    {
      id: 'practice-urn-walk',
      label: 'Physical exam and all five tests recorded',
      passed: input.allStationsRecorded,
      detail: input.allStationsRecorded
        ? 'The physical examination and all five constituent tests are recorded.'
        : 'Record the physical examination and all five constituent tests.',
    },
    {
      id: 'practice-urn-observations',
      label: 'Observations match the bench',
      passed: input.observationsMatch,
      detail: input.observationsMatch
        ? 'Every logged observation matches the bench output.'
        : 'Log observations that match the bench output for each row.',
    },
    {
      id: 'practice-urn-identify',
      label: 'All five Present/Absent verdicts match',
      passed: input.verdictsCorrect,
      detail: input.verdictsCorrect
        ? 'All five Present/Absent verdicts match the bench.'
        : 'Mark every constituent Present or Absent correctly.',
    },
    {
      id: 'practice-urn-viva',
      label: 'Quick viva answered correctly',
      passed: input.vivaCorrect,
      detail: input.vivaCorrect
        ? 'Quick viva answered correctly.'
        : 'Answer the quick viva self-check.',
    },
  ];
}

export function gradeZooTableAttempt(
  labId: string,
  input: ZooTableAttemptInput,
  spec: ZooTableSpec,
): ZooTableGradeResult {
  const lab = normaliseLabId(labId);
  if (lab === 'zoo-01-biomolecule-tests') {
    const gradeInput = bioGradeInputFrom(input, spec as BioSpec);
    const result = gradeZoo01Attempt(gradeInput);
    return {
      breakdown: result.breakdown,
      notes: [...result.notes, result.readinessLabel],
      readiness: bioReadinessFrom(gradeInput),
      readinessLabel: result.readinessLabel,
    };
  }
  const gradeInput = urineGradeInputFrom(input, spec as UrineSpec);
  const result = gradeZoo02Attempt(gradeInput);
  return {
    breakdown: result.breakdown,
    notes: [...result.notes, result.readinessLabel],
    readiness: urineReadinessFrom(gradeInput),
    readinessLabel: result.readinessLabel,
  };
}

export function buildZooTableReadiness(
  labId: string,
  input: ZooTableAttemptInput,
  spec: ZooTableSpec,
): readonly ZooTableReadinessItem[] {
  return normaliseLabId(labId) === 'zoo-01-biomolecule-tests'
    ? bioReadinessFrom(bioGradeInputFrom(input, spec as BioSpec))
    : urineReadinessFrom(urineGradeInputFrom(input, spec as UrineSpec));
}

/* ---------------------------------- Meta ----------------------------------- */

export interface ZooTableMetaArgs {
  spec: ZooTableSpec;
  seed: number;
  conclusions: Readonly<Record<string, string | null>>;
  log: ZooTableLog;
}

/** Post-submit evidence block: seeded truths, attempt id and the replayable log. */
export function buildZooTableMeta(
  labId: string,
  args: ZooTableMetaArgs,
): Record<string, ReadingValue> {
  const lab = normaliseLabId(labId);
  const { spec, seed, conclusions, log } = args;
  if (lab === 'zoo-01-biomolecule-tests') {
    const bioSpec = spec as BioSpec;
    const trueAssignment: Record<string, string> = {};
    for (const slot of BIO_SAMPLE_SLOT_IDS) {
      trueAssignment[slot] = BIO_MOLECULE_LABELS[bioSpec.assignment[slot]];
    }
    const selectedAssignment: Record<string, string> = {};
    for (const slot of ['A', 'B', 'C'] as const) {
      selectedAssignment[slot] = conclusions[bioConclusionMenuId(slot)] ?? '';
    }
    return {
      trueAssignment: JSON.stringify(trueAssignment),
      selectedAssignment: JSON.stringify(selectedAssignment),
      attemptId: formatAttemptId(seed),
      tableLog: zooTableLogToJson(log),
    };
  }
  const urineSpec = spec as UrineSpec;
  const trueConstituents = urineSpec.constituents.map((id) => URINE_CONSTITUENT_LABELS[id]);
  const selectedConstituents = URINE_CONSTITUENT_IDS.filter(
    (id) => conclusions[ZOO_TABLE_URINE_MENU_ID_BY_CONSTITUENT[id]] === 'Present',
  ).map((id) => URINE_CONSTITUENT_LABELS[id]);
  return {
    trueConstituents: JSON.stringify(trueConstituents),
    selectedConstituents: JSON.stringify(selectedConstituents),
    attemptId: formatAttemptId(seed),
    tableLog: zooTableLogToJson(log),
  };
}

/* --------------------------------- Reveal ---------------------------------- */

export interface ZooTableReveal {
  title: string;
  ariaLabel: string;
  lines: readonly string[];
}

export function buildZooTableReveal(labId: string, spec: ZooTableSpec): ZooTableReveal {
  if (normaliseLabId(labId) === 'zoo-01-biomolecule-tests') {
    const bioSpec = spec as BioSpec;
    return {
      title: 'Reference Biomolecules & Viva Explanation',
      ariaLabel: 'Reference biomolecules and viva explanation',
      lines: BIO_SAMPLE_SLOT_IDS.map(
        (slot) => 'Sample ' + slot + ': ' + BIO_MOLECULE_LABELS[bioSpec.assignment[slot]],
      ),
    };
  }
  const urineSpec = spec as UrineSpec;
  return {
    title: 'Reference Abnormal Constituents & Viva Explanation',
    ariaLabel: 'Reference abnormal constituents and viva explanation',
    lines: URINE_CONSTITUENT_IDS.map(
      (id) =>
        URINE_CONSTITUENT_LABELS[id] +
        ': ' +
        (urineSpec.constituents.includes(id) ? 'Present' : 'Absent'),
    ),
  };
}

/* ------------------------------ Demo frames ------------------------------- */

export interface ZooTableDemoFrame {
  id: string;
  /** A legal event-log prefix: replaying it reproduces this frame's bench state. */
  events: readonly ZooTableEvent[];
  caption: string;
  focusObjectId: string;
}

interface ZooDemoBeat {
  action: ZooTableActionKind;
  actorId: string;
  targetId: string | null;
}

function demoBeat(
  action: ZooTableActionKind,
  actorId: string,
  targetId: string | null,
): ZooDemoBeat {
  return { action, actorId, targetId };
}

/**
 * Runs a beat list through the real reducer so each frame's events carry the same rule ids
 * and state a student session would log (the frame IS a legal log prefix).
 */
function foldZooDemoBeats(
  labId: ZooTableLabId,
  beats: readonly ZooDemoBeat[],
  spec: ZooTableSpec,
): ZooTableLog {
  let state = createInitialZooTableState(labId);
  let log: ZooTableLog = [];
  for (const beat of beats) {
    const result = runZooTableAction(state, beat.action, beat.actorId, beat.targetId, spec, labId);
    if (!result.refused) {
      log = appendZooTableEvent(log, result.event);
      state = result.state;
    }
  }
  return log;
}

const BIO_DEMO_SETUP: readonly ZooDemoBeat[] = [demoBeat('note-sample', 'sample-d', null)];
const BIO_DEMO_IODINE: readonly ZooDemoBeat[] = [
  ...BIO_DEMO_SETUP,
  demoBeat('add-reagent', 'bottle-iodine', 'sample-a'),
];
const BIO_DEMO_BENEDICT: readonly ZooDemoBeat[] = [
  ...BIO_DEMO_IODINE,
  demoBeat('add-reagent', 'bottle-benedict', 'sample-b'),
  demoBeat('heat-sample', 'burner', 'sample-b'),
];
const BIO_DEMO_BIURET: readonly ZooDemoBeat[] = [
  ...BIO_DEMO_BENEDICT,
  demoBeat('add-reagent', 'bottle-naoh', 'sample-c'),
  demoBeat('add-reagent', 'bottle-cuso4', 'sample-c'),
];

const BIO_DEMO_PREFIXES: readonly (readonly ZooDemoBeat[])[] = [
  BIO_DEMO_SETUP,
  BIO_DEMO_IODINE,
  BIO_DEMO_BENEDICT,
  BIO_DEMO_BIURET,
  BIO_DEMO_BIURET,
  BIO_DEMO_BIURET,
];

const BIO_DEMO_META: readonly { id: string; caption: string; focusObjectId: string }[] = [
  {
    id: 'lt-demo-bio-setup',
    caption:
      'Set out samples A–D: all four look like clear colourless solutions and D is the distilled-water control — the chemical tests must tell them apart.',
    focusObjectId: 'sample-d',
  },
  {
    id: 'lt-demo-bio-iodine',
    caption:
      'Iodine on each sample: A turns intense blue-black — starch; B, C and D stay yellow-brown.',
    focusObjectId: 'sample-a',
  },
  {
    id: 'lt-demo-bio-benedict',
    caption:
      "Benedict's after 2–3 minutes in the boiling water bath: B drops a brick-red precipitate — reducing sugar; A, C and D stay clear blue.",
    focusObjectId: 'sample-b',
  },
  {
    id: 'lt-demo-bio-biuret',
    caption:
      'NaOH then dilute CuSO₄ dropwise: C turns violet-purple — protein; the others stay pale blue.',
    focusObjectId: 'sample-c',
  },
  {
    id: 'lt-demo-bio-conclude',
    caption:
      'Select starch for A, glucose for B and protein for C — D is the control, already known.',
    focusObjectId: 'sample-c',
  },
  {
    id: 'lt-demo-bio-submit',
    caption:
      'Answer the quick viva, then Submit Attempt — the four practice checkpoints grade the record.',
    focusObjectId: 'sample-c',
  },
];

const URN_DEMO_PHYSICAL: readonly ZooDemoBeat[] = [demoBeat('note-sample', 'urine-sample', null)];
const URN_DEMO_HEAT: readonly ZooDemoBeat[] = [
  ...URN_DEMO_PHYSICAL,
  demoBeat('add-reagent', 'bottle-acetic-acid', 'urine-sample'),
  demoBeat('heat-sample', 'burner', 'urine-sample'),
];
const URN_DEMO_BENEDICT: readonly ZooDemoBeat[] = [
  ...URN_DEMO_HEAT,
  demoBeat('add-reagent', 'bottle-benedict', 'urine-sample'),
  demoBeat('heat-sample', 'burner', 'urine-sample'),
];
const URN_DEMO_ROTHERA: readonly ZooDemoBeat[] = [
  ...URN_DEMO_BENEDICT,
  demoBeat('add-reagent', 'bottle-ammonium-sulphate', 'urine-sample'),
  demoBeat('add-reagent', 'bottle-nitroprusside', 'urine-sample'),
  demoBeat('add-reagent', 'bottle-liquor-ammonia', 'urine-sample'),
  demoBeat('scoop-powder', 'sulphur-powder', 'urine-sample'),
];
const URN_DEMO_BENZIDINE: readonly ZooDemoBeat[] = [
  ...URN_DEMO_ROTHERA,
  demoBeat('add-reagent', 'bottle-benzidine', 'urine-sample'),
  demoBeat('add-reagent', 'bottle-hydrogen-peroxide', 'urine-sample'),
];

const URN_DEMO_PREFIXES: readonly (readonly ZooDemoBeat[])[] = [
  URN_DEMO_PHYSICAL,
  URN_DEMO_HEAT,
  URN_DEMO_BENEDICT,
  URN_DEMO_ROTHERA,
  URN_DEMO_BENZIDINE,
  URN_DEMO_BENZIDINE,
];

const URN_DEMO_META: readonly { id: string; caption: string; focusObjectId: string }[] = [
  {
    id: 'lt-demo-urn-physical',
    caption:
      'Physical examination: pale yellow urine, slightly turbid, no fruity smell; pH slightly acidic.',
    focusObjectId: 'urine-sample',
  },
  {
    id: 'lt-demo-urn-heat',
    caption:
      'Acidified with dilute acetic acid and heated only at the top: a white coagulum forms in the heated zone — albumin present.',
    focusObjectId: 'urine-sample',
  },
  {
    id: 'lt-demo-urn-benedict',
    caption:
      "Benedict's boiled two minutes: the mixture stays clear blue — no reducing sugar.",
    focusObjectId: 'urine-sample',
  },
  {
    id: 'lt-demo-urn-rothera',
    caption:
      "Rothera's shows no purple ring and the sulphur powder floats in Hay's test — no ketone bodies, no bile salts.",
    focusObjectId: 'urine-sample',
  },
  {
    id: 'lt-demo-urn-benzidine',
    caption: 'Benzidine with peroxide shows no blue colour — no blood.',
    focusObjectId: 'urine-sample',
  },
  {
    id: 'lt-demo-urn-conclude',
    caption: 'Mark albumin Present and the other four Absent, answer the viva and submit.',
    focusObjectId: 'urine-sample',
  },
];

/** Six Watch How frames per lab: replayable event-log prefixes against the guided benchmark. */
export const ZOO_TABLE_DEMO_FRAMES: Readonly<
  Record<ZooTableLabId, readonly ZooTableDemoFrame[]>
> = {
  'zoo-01-biomolecule-tests': BIO_DEMO_META.map((meta, index) => ({
    id: meta.id,
    events: foldZooDemoBeats(
      'zoo-01-biomolecule-tests',
      BIO_DEMO_PREFIXES[index] ?? [],
      LEARN_BIO,
    ),
    caption: meta.caption,
    focusObjectId: meta.focusObjectId,
  })),
  'zoo-02-urine-analysis': URN_DEMO_META.map((meta, index) => ({
    id: meta.id,
    events: foldZooDemoBeats(
      'zoo-02-urine-analysis',
      URN_DEMO_PREFIXES[index] ?? [],
      LEARN_URINE,
    ),
    caption: meta.caption,
    focusObjectId: meta.focusObjectId,
  })),
};

/* --------------------------------- Wiring ---------------------------------- */

export interface ZooTableWiring {
  labId: ZooTableLabId;
  labSlug: 'zoo-bio' | 'zoo-urn';
  badge: string;
  submitLabel: string;
  vivaBadge: string;
  vivaFootnote: string;
  stageOrder: readonly string[];
  stageLabels: Readonly<Record<string, string>>;
  coachSteps: readonly CoachStep[];
  demoFrames: readonly ZooTableDemoFrame[];
  stations: readonly ZooTableStationMenu[];
  conclusionMenus: readonly ZooTableConclusionMenu[];
  objectIds: readonly string[];
  layoutEntries: readonly TableLayoutEntry[];
  legend: readonly { id: string; label: string }[];
  generateSpec(seed: number, mode: ExamMode): ZooTableSpec;
  pickViva(seed: number, mode: ExamMode): ZooTableVivaPrompt;
  createInitialState(): ZooTableState;
  createObjectSet(state: ZooTableState): TableObjectSet;
  runAction(
    state: ZooTableState,
    action: ZooTableActionKind,
    actorId: string,
    targetId: string | null,
    spec: ZooTableSpec,
  ): ZooTableBeatResult;
  replay(initial: ZooTableState, log: ZooTableLog, spec: ZooTableSpec): ZooTableState;
  resolveActivation(
    carryId: string | null,
    tappedId: string,
    state: ZooTableState,
  ): ZooTableActivation;
  deriveStage(rows: readonly { stationId: string }[]): string;
  observationFor(stationId: string, sampleId: string, spec: ZooTableSpec): string;
  grade(input: ZooTableAttemptInput, spec: ZooTableSpec): ZooTableGradeResult;
  buildReadiness(input: ZooTableAttemptInput, spec: ZooTableSpec): readonly ZooTableReadinessItem[];
  buildMeta(args: ZooTableMetaArgs): Record<string, ReadingValue>;
  buildReveal(spec: ZooTableSpec): ZooTableReveal;
}

const ZOO_BIO_WIRING: ZooTableWiring = {
  labId: 'zoo-01-biomolecule-tests',
  labSlug: 'zoo-bio',
  badge: ZOO_TABLE_BADGES['zoo-01-biomolecule-tests'],
  submitLabel: ZOO_TABLE_SUBMIT_LABEL,
  vivaBadge: ZOO_TABLE_VIVA_BADGE,
  vivaFootnote: ZOO_TABLE_VIVA_FOOTNOTES.bio,
  stageOrder: ZOO_TABLE_STAGE_ORDERS['zoo-01-biomolecule-tests'],
  stageLabels: ZOO_TABLE_STAGE_LABELS['zoo-01-biomolecule-tests'],
  coachSteps: ZOO_TABLE_BIO_COACH_STEPS,
  demoFrames: ZOO_TABLE_DEMO_FRAMES['zoo-01-biomolecule-tests'],
  stations: ZOO_TABLE_BIO_STATIONS,
  conclusionMenus: ZOO_TABLE_CONCLUSION_MENUS['zoo-01-biomolecule-tests'],
  objectIds: ZOO_TABLE_OBJECT_IDS['zoo-01-biomolecule-tests'],
  layoutEntries: ZOO_TABLE_LAYOUT_ENTRIES['zoo-01-biomolecule-tests'],
  legend: ZOO_TABLE_LEGEND_IDS['zoo-01-biomolecule-tests'].map((id) => ({
    id,
    label: labelOf('zoo-01-biomolecule-tests', id),
  })),
  generateSpec: (seed, mode) => generateBioSpec(seed, mode),
  pickViva: (seed, mode) => pickBioViva(seed, mode),
  createInitialState: () => createInitialZooTableState('zoo-01-biomolecule-tests'),
  createObjectSet: (state) => zooTableObjectSet(state, 'zoo-01-biomolecule-tests'),
  runAction: (state, action, actorId, targetId, spec) =>
    runZooTableAction(state, action, actorId, targetId, spec, 'zoo-01-biomolecule-tests'),
  replay: (initial, log, spec) =>
    replayZooTableEvents(initial, log, spec, 'zoo-01-biomolecule-tests'),
  resolveActivation: (carryId, tappedId, state) =>
    resolveZooTableActivation('zoo-01-biomolecule-tests', carryId, tappedId, state),
  deriveStage: (rows) => deriveZooTableStage('zoo-01-biomolecule-tests', rows),
  observationFor: (stationId, sampleId, spec) =>
    observationForStation('zoo-01-biomolecule-tests', spec, stationId, sampleId),
  grade: (input, spec) => gradeZooTableAttempt('zoo-01-biomolecule-tests', input, spec),
  buildReadiness: (input, spec) =>
    buildZooTableReadiness('zoo-01-biomolecule-tests', input, spec),
  buildMeta: (args) => buildZooTableMeta('zoo-01-biomolecule-tests', args),
  buildReveal: (spec) => buildZooTableReveal('zoo-01-biomolecule-tests', spec),
};

const ZOO_URINE_WIRING: ZooTableWiring = {
  labId: 'zoo-02-urine-analysis',
  labSlug: 'zoo-urn',
  badge: ZOO_TABLE_BADGES['zoo-02-urine-analysis'],
  submitLabel: ZOO_TABLE_SUBMIT_LABEL,
  vivaBadge: ZOO_TABLE_VIVA_BADGE,
  vivaFootnote: ZOO_TABLE_VIVA_FOOTNOTES.urine,
  stageOrder: ZOO_TABLE_STAGE_ORDERS['zoo-02-urine-analysis'],
  stageLabels: ZOO_TABLE_STAGE_LABELS['zoo-02-urine-analysis'],
  coachSteps: ZOO_TABLE_URINE_COACH_STEPS,
  demoFrames: ZOO_TABLE_DEMO_FRAMES['zoo-02-urine-analysis'],
  stations: ZOO_TABLE_URINE_STATIONS,
  conclusionMenus: ZOO_TABLE_CONCLUSION_MENUS['zoo-02-urine-analysis'],
  objectIds: ZOO_TABLE_OBJECT_IDS['zoo-02-urine-analysis'],
  layoutEntries: ZOO_TABLE_LAYOUT_ENTRIES['zoo-02-urine-analysis'],
  legend: ZOO_TABLE_LEGEND_IDS['zoo-02-urine-analysis'].map((id) => ({
    id,
    label: labelOf('zoo-02-urine-analysis', id),
  })),
  generateSpec: (seed, mode) => generateUrineSpec(seed, mode),
  pickViva: (seed, mode) => pickUrineViva(seed, mode),
  createInitialState: () => createInitialZooTableState('zoo-02-urine-analysis'),
  createObjectSet: (state) => zooTableObjectSet(state, 'zoo-02-urine-analysis'),
  runAction: (state, action, actorId, targetId, spec) =>
    runZooTableAction(state, action, actorId, targetId, spec, 'zoo-02-urine-analysis'),
  replay: (initial, log, spec) =>
    replayZooTableEvents(initial, log, spec, 'zoo-02-urine-analysis'),
  resolveActivation: (carryId, tappedId, state) =>
    resolveZooTableActivation('zoo-02-urine-analysis', carryId, tappedId, state),
  deriveStage: (rows) => deriveZooTableStage('zoo-02-urine-analysis', rows),
  observationFor: (stationId, sampleId, spec) =>
    observationForStation('zoo-02-urine-analysis', spec, stationId, sampleId),
  grade: (input, spec) => gradeZooTableAttempt('zoo-02-urine-analysis', input, spec),
  buildReadiness: (input, spec) =>
    buildZooTableReadiness('zoo-02-urine-analysis', input, spec),
  buildMeta: (args) => buildZooTableMeta('zoo-02-urine-analysis', args),
  buildReveal: (spec) => buildZooTableReveal('zoo-02-urine-analysis', spec),
};

const ZOO_TABLE_WIRINGS: Readonly<Record<ZooTableLabId, ZooTableWiring>> = {
  'zoo-01-biomolecule-tests': ZOO_BIO_WIRING,
  'zoo-02-urine-analysis': ZOO_URINE_WIRING,
};

/** Unknown lab ids fall back to the biomolecule wiring and never throw. */
export function getZooTableWiring(labId: string): ZooTableWiring {
  return ZOO_TABLE_WIRINGS[normaliseLabId(labId)];
}

/* --------------------------- Read-only audit helpers ---------------------- */

export const ZOO_TABLE_HEXES = [
  '#1A1412',
  '#FFF8F0',
  '#F3E8DC',
  '#F2D07A',
  '#A94A26',
  '#7A3558',
  '#8E3B5E',
  '#E8C547',
  '#5C4A52',
  '#CFCFCF',
  '#E08A3C',
  '#B5541D',
  '#E8A2A0',
] as const;

/** Every hex literal this bridge paints with (warm palette only, for the zero-blue audit). */
export function listZooTableHexes(): string[] {
  return [...ZOO_TABLE_HEXES];
}
