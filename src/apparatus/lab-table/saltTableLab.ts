/**
 * che-04 salt-analysis Lab-Table wiring (MIT License).
 *
 * THE ONE cross-rig bridge: this module imports the frozen salt engine by direct module
 * path (never the rack's barrel) and only CALLS it — every rack export stays untouched.
 * Everything here is pure: object inventory, the reagent routing that turns bench verbs
 * into the 15 classic stations, the dossier-verbatim reaction table, the neutral menus,
 * the log -> grade derivation, the reveal and the Watch How frames.
 */
import type { ExamMode } from '@/types';
import type { ReadingValue } from '@/types/apparatus';
import type { RubricBreakdown } from '@/types/rubric';
import { formatAttemptId } from '@/utils/seededRandom';
import {
  ANALYSIS_STAGE_LABELS,
  ANALYSIS_STAGE_ORDER,
  deriveAnalysisStage,
  type AnalysisStage,
} from '../test-tube-rack/analysisStage';
import {
  ANION_IDS,
  ANION_LABELS,
  CATION_GROUP_OF,
  CATION_IDS,
  CATION_LABELS,
  CATION_WALK_STATION_IDS,
  LEARN_SALT,
  SALT_PALETTE,
  SOLUBLE_SALT_PAIRS,
  buildSaltReadinessChecklist,
  confirmatoryForAnion,
  confirmatoryForCation,
  generateSaltSpec,
  gradeSaltAttempt,
  isPositiveCationInference,
  pickSaltViva,
  saltFormula,
  saltName,
  saltVivaOptionOrder,
  stationInferenceFor,
  stationObservationFor,
  type AnionId,
  type CationId,
  type SaltGradeInput,
  type SaltSpec,
  type SaltStationId,
  type SaltVivaPrompt,
} from '../test-tube-rack/engine';
import { NOT_IDENTIFIED_YET, SALT_PRESET } from '../test-tube-rack/saltAnalysisPresets';
import {
  appendTableEvent,
  tableLogToJson,
  type TableEvent,
  type TableLog,
} from '@/apparatus/shared/lab-table/eventLog';
import {
  createLabObject,
  createTableObjectSet,
  objectById,
  updateObject,
  type LabContents,
  type LabObject,
  type LabObjectKind,
  type TableObjectSet,
} from '@/apparatus/shared/lab-table/objectModel';
import {
  matchReaction,
  type ReactionContext,
  type ReactionGlyph,
  type ReactionOutcome,
  type ReactionOutcomeKind,
  type ReactionRule,
  type ReactionTable,
} from '@/apparatus/shared/lab-table/reactionTables';
import { applyVerb, resolvePairVerb, type TableVerbId } from '@/apparatus/shared/lab-table/verbs';
import type { TableLayoutEntry } from '@/apparatus/shared/lab-table/scene/geometry';

/* ------------------------------ Object inventory -------------------------- */

export const SALT_TABLE_WASH_BOTTLE_ID = 'wash-bottle';
export const SALT_TABLE_GIVEN_SALT_ID = 'given-salt';
export const SALT_TABLE_BURNER_ID = 'burner';
export const SALT_TABLE_TUBES: readonly string[] = [
  'tube-1',
  'tube-2',
  'tube-3',
  'tube-4',
  'tube-5',
  'tube-6',
] as const;

export interface SaltTableShelfBottle {
  id: string;
  label: string;
}

/** The 13 shelf bottles, labelled with the catalog's own reagent names. */
export const SALT_TABLE_SHELF_BOTTLES: readonly SaltTableShelfBottle[] = [
  { id: 'bottle-dilute-hcl', label: 'Dilute HCl' },
  { id: 'bottle-conc-h2so4', label: 'Conc. H₂SO₄' },
  { id: 'bottle-bacl2', label: 'BaCl₂' },
  { id: 'bottle-agno3', label: 'AgNO₃' },
  { id: 'bottle-lime-water', label: 'Lime water' },
  { id: 'bottle-naoh', label: 'NaOH' },
  { id: 'bottle-nh4oh', label: 'NH₄OH' },
  { id: 'bottle-nh4cl', label: 'NH₄Cl' },
  { id: 'bottle-h2s-acidic', label: 'H₂S in acidic medium' },
  { id: 'bottle-h2s-alkaline', label: 'H₂S in alkaline medium' },
  { id: 'bottle-nh4-2co3', label: '(NH₄)₂CO₃' },
  { id: 'bottle-nh4-2hpo4', label: '(NH₄)₂HPO₄' },
  { id: 'bottle-feso4', label: 'Fresh FeSO₄' },
] as const;

interface BenchSpec {
  id: string;
  kind: LabObjectKind;
  label: string;
  slotId: string;
  lit?: boolean;
}

const BENCH_OBJECTS: readonly BenchSpec[] = [
  { id: SALT_TABLE_GIVEN_SALT_ID, kind: 'salt-container', label: 'Given salt', slotId: 'bench-sample' },
  { id: SALT_TABLE_WASH_BOTTLE_ID, kind: 'wash-bottle', label: 'Distilled water', slotId: 'bench-wash' },
  ...SALT_TABLE_TUBES.map((id, index) => ({
    id,
    kind: 'test-tube' as LabObjectKind,
    label: 'Tube ' + (index + 1),
    slotId: 'rack-' + (index + 1),
  })),
  { id: 'holder', kind: 'tube-holder', label: 'Test tube holder', slotId: 'bench-holder' },
  { id: SALT_TABLE_BURNER_ID, kind: 'burner', label: 'Burner', slotId: 'bench-burner', lit: true },
  { id: 'gauze', kind: 'wire-gauze', label: 'Wire gauze', slotId: 'bench-gauze' },
  { id: 'rod', kind: 'glass-rod', label: 'Glass rod', slotId: 'bench-rod' },
  { id: 'dropper', kind: 'dropper', label: 'Dropper', slotId: 'bench-dropper' },
  { id: 'watch-glass', kind: 'watch-glass', label: 'Watch glass', slotId: 'bench-watch' },
] as const;

/** Every tap-target object id on the bench (shelf bottles + bench objects). */
export const SALT_TABLE_OBJECT_IDS: readonly string[] = [
  ...SALT_TABLE_SHELF_BOTTLES.map((bottle) => bottle.id),
  ...BENCH_OBJECTS.map((entry) => entry.id),
] as const;

/** Shelf / bench zone split handed to the kernel layout (shelf = far edge of the desk). */
export const SALT_TABLE_LAYOUT_ENTRIES: readonly TableLayoutEntry[] = [
  ...SALT_TABLE_SHELF_BOTTLES.map((bottle) => ({ id: bottle.id, zone: 'shelf' as const })),
  ...BENCH_OBJECTS.map((entry) => ({ id: entry.id, zone: 'bench' as const })),
] as const;

/** Builds the clean initial object set: empty tubes, lit burner, full shelf. */
export function createSaltTableObjectSet(): TableObjectSet {
  const objects: LabObject[] = [];
  for (const bottle of SALT_TABLE_SHELF_BOTTLES) {
    objects.push(
      createLabObject({
        id: bottle.id,
        kind: 'reagent-bottle',
        label: bottle.label,
        slotId: 'shelf-' + bottle.id,
      }),
    );
  }
  for (const entry of BENCH_OBJECTS) {
    objects.push(
      createLabObject({
        id: entry.id,
        kind: entry.kind,
        label: entry.label,
        slotId: entry.slotId,
        lit: entry.lit,
      }),
    );
  }
  const slots = objects.map((object) => ({ id: object.slotId, kind: object.kind }));
  return createTableObjectSet(objects, slots);
}

/* ------------------------------ Reagent routes ---------------------------- */

const R_WASH = SALT_TABLE_WASH_BOTTLE_ID;
const R_DILUTE_HCL = 'bottle-dilute-hcl';
const R_CONC_H2SO4 = 'bottle-conc-h2so4';
const R_BACL2 = 'bottle-bacl2';
const R_AGNO3 = 'bottle-agno3';
const R_LIME_WATER = 'bottle-lime-water';
const R_NAOH = 'bottle-naoh';
const R_NH4OH = 'bottle-nh4oh';
const R_NH4CL = 'bottle-nh4cl';
const R_H2S_ACID = 'bottle-h2s-acidic';
const R_H2S_ALKALINE = 'bottle-h2s-alkaline';
const R_NH4_2CO3 = 'bottle-nh4-2co3';
const R_NH4_2HPO4 = 'bottle-nh4-2hpo4';
const R_FESO4 = 'bottle-feso4';

/** Cation group-reagent → group number (zero group 0, Groups I..VI 1..6). */
const GROUP_REAGENT_OF: Readonly<Record<string, number>> = {
  [R_NAOH]: 0,
  [R_DILUTE_HCL]: 1,
  [R_H2S_ACID]: 2,
  [R_NH4CL]: 3,
  [R_NH4OH]: 3,
  [R_H2S_ALKALINE]: 4,
  [R_NH4_2CO3]: 5,
  [R_NH4_2HPO4]: 6,
};

const GROUP_STATION_OF: Readonly<Record<number, SaltStationId>> = {
  0: 'ttr-stn-zero-group',
  1: 'ttr-stn-group-1',
  2: 'ttr-stn-group-2',
  3: 'ttr-stn-group-3',
  4: 'ttr-stn-group-4',
  5: 'ttr-stn-group-5',
  6: 'ttr-stn-group-6',
};

/** The specific confirmatory reagent each anion names in the dossier. */
export const ANION_CONFIRM_REAGENT: Readonly<Record<AnionId, string>> = {
  carbonate: R_LIME_WATER,
  acetate: R_CONC_H2SO4,
  chloride: R_AGNO3,
  nitrate: R_FESO4,
  sulphate: R_BACL2,
};

/** How many pours of that reagent the confirmatory run needs. */
const ANION_CONFIRM_POURS: Readonly<Record<AnionId, number>> = {
  carbonate: 2,
  acetate: 2,
  chloride: 2,
  nitrate: 1,
  sulphate: 2,
};

/** The specific confirmatory reagent each cation names in the dossier. */
export const CATION_CONFIRM_REAGENT: Readonly<Record<CationId, string>> = {
  ammonium: R_NAOH,
  lead: R_WASH,
  copper: R_NH4OH,
  aluminium: R_NAOH,
  zinc: R_DILUTE_HCL,
  barium: R_CONC_H2SO4,
  calcium: R_CONC_H2SO4,
  magnesium: R_NH4_2HPO4,
};

/** The four cations whose carbonate is insoluble — the dossier's own out-of-order example. */
const CARBONATE_OUT_OF_ORDER_CATIONS: readonly CationId[] = ['lead', 'copper', 'aluminium', 'zinc'];

function reagentsOf(target: LabObject): readonly string[] {
  return target.contents.kind === 'solution' ? target.contents.reagents : [];
}

function countReagent(target: LabObject, reagent: string): number {
  let count = 0;
  for (const entry of reagentsOf(target)) if (entry === reagent) count += 1;
  return count;
}

function hasReagent(target: LabObject, reagent: string): boolean {
  return reagentsOf(target).includes(reagent);
}

function hasSalt(target: LabObject): boolean {
  return target.contents.kind === 'solution' && target.contents.ofSalt === true;
}

/** Group numbers of every cation group reagent already added to this tube. */
function groupsApplied(target: LabObject): Set<number> {
  const applied = new Set<number>();
  for (const reagent of reagentsOf(target)) {
    const group = GROUP_REAGENT_OF[reagent];
    if (typeof group === 'number') applied.add(group);
  }
  return applied;
}

/* --------------------------- Outcome phrasing ----------------------------- */

const CLEAR_GLYPH: ReactionGlyph = { shape: 'clear', tintHex: SALT_PALETTE.cream };

/** Maps a dossier-verbatim observation sentence onto an outcome kind + glyph. */
export function glyphForObservation(observation: string): ReactionGlyph {
  const text = observation.toLowerCase();
  if (
    /no visible change|no precipitate|no gas|no characteristic fumes|no effervescence|stays clear|stays in solution|no cation indicated|no anion indicated|no colour or smell/.test(
      text,
    )
  ) {
    return { shape: 'clear', tintHex: SALT_PALETTE.cream };
  }
  if (/effervescence|fizzes/.test(text)) {
    return { shape: 'bubbles', tintHex: SALT_PALETTE.bubbleStroke };
  }
  if (/black precipitate/.test(text)) {
    return { shape: 'ppt-cluster', tintHex: SALT_PALETTE.blackPpt };
  }
  if (/brown ring/.test(text)) {
    return { shape: 'ppt-cluster', tintHex: SALT_PALETTE.brownRing };
  }
  if (/reddish-brown fumes/.test(text)) {
    return { shape: 'fume-plume', tintHex: SALT_PALETTE.brownFume };
  }
  if (/pungent|vinegar|smell|odour|characteristic/.test(text)) {
    return { shape: 'smell-squiggle', tintHex: SALT_PALETTE.smellSquiggle };
  }
  if (/fumes/.test(text)) {
    return { shape: 'fume-plume', tintHex: SALT_PALETTE.warmFume };
  }
  if (/deep blue/.test(text)) {
    return { shape: 'swatch', tintHex: SALT_PALETTE.deepSlate };
  }
  if (/pale-blue|pale blue/.test(text)) {
    return { shape: 'swatch', tintHex: SALT_PALETTE.paleMistPpt };
  }
  if (/gelatinous/.test(text)) {
    return { shape: 'ppt-cluster', tintHex: SALT_PALETTE.gelatinousPpt };
  }
  if (/precipitate|crystals/.test(text)) {
    return { shape: 'ppt-cluster', tintHex: SALT_PALETTE.whitePpt };
  }
  if (/lime water turns milky/.test(text)) {
    return { shape: 'swatch', tintHex: SALT_PALETTE.limeWaterMilky };
  }
  if (/turns milky/.test(text)) {
    return { shape: 'swatch', tintHex: SALT_PALETTE.limeWaterMilky };
  }
  if (/media/.test(text)) {
    return { shape: 'swatch', tintHex: SALT_PALETTE.liquidAmber };
  }
  return { shape: 'swatch', tintHex: SALT_PALETTE.liquidAmber };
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
    case 'flame-tongue':
      return 'flame';
    case 'swatch':
      return 'colour-change';
    case 'clear':
      return 'none';
  }
}

/** Builds the outcome for a station straight from the frozen dossier matrices. */
export function outcomeForStation(spec: SaltSpec, stationId: SaltStationId): ReactionOutcome {
  const caption = stationObservationFor(spec, stationId);
  const glyph = glyphForObservation(caption);
  return { kind: kindForGlyph(glyph), caption, glyph };
}

function outcomeOf(caption: string): ReactionOutcome {
  const glyph = glyphForObservation(caption);
  return { kind: kindForGlyph(glyph), caption, glyph };
}

/** Exam-safe bench-refusal outcome for a pair that shares no verb (neutral caption, no chemistry). */
export function noopOutcomeForCaption(caption: string): ReactionOutcome {
  return { kind: 'none', caption, glyph: CLEAR_GLYPH };
}

/**
 * Honest liquid tint for a resolved outcome: colour-change swatches and precipitate
 * clusters paint the outcome glyph's own frozen tint; gas, fumes, smell and clear
 * captions leave the tube's tint untouched. Returns null when nothing is painted.
 */
export function liquidTintForOutcome(outcome: ReactionOutcome | null): string | null {
  if (!outcome || outcome.refused) return null;
  const shape = outcome.glyph.shape;
  if (shape === 'swatch' || shape === 'ppt-cluster' || shape === 'flame-tongue') {
    return outcome.glyph.tintHex;
  }
  return null;
}

/** Replays a log exactly like replayTableEvents, painting each colour-bearing outcome's tint into its tube. */
export function replaySaltTableWithTints(
  initial: TableObjectSet,
  log: TableLog,
  reactions: ReactionTable,
): TableObjectSet {
  let state = initial;
  for (const event of log) {
    const result = applyVerb(state, event.verb, event.actorId, event.targetId, reactions, {
      seq: event.seq,
    });
    state = result.state;
    const tint = liquidTintForOutcome(result.outcome);
    const targetId = event.targetId;
    if (tint && targetId) {
      const target = objectById(state, targetId);
      if (target && target.contents.kind === 'solution') {
        state = updateObject(state, targetId, { contents: { ...target.contents, tintHex: tint } });
      }
    }
  }
  return state;
}

/* ------------------------------ Route decisions --------------------------- */

export type TableRouteKind =
  | 'cation-confirm'
  | 'anion-confirm'
  | 'carbonate-out-of-order'
  | 'refusal'
  | 'group-station'
  | 'anion-station'
  | 'setup'
  | 'bench'
  | 'none';

export interface TableRoute {
  kind: TableRouteKind;
  stationId: SaltStationId | null;
  ruleId: string | null;
}

/**
 * The routing table: turns (seeded salt, reagent, tube state, heated) into the classic
 * station the student is effectively performing. Pure and total — the same inputs always
 * give the same route, and no route ever depends on anything but the bench state.
 */
export function routeTablePour(
  spec: SaltSpec,
  reagent: string,
  target: LabObject,
  heated: boolean,
): TableRoute {
  const group = CATION_GROUP_OF[spec.cation];
  const applied = groupsApplied(target);
  void heated;

  if (!hasSalt(target)) {
    return { kind: 'bench', stationId: null, ruleId: 'lt-bench-no-salt' };
  }

  /* The cation walk only speaks about a salt IN SOLUTION: a pinch test is an anion test. */
  const inSolution = hasReagent(target, R_WASH);

  if (inSolution) {
    /* Cation confirmatory: the dossier's own reagent, poured after the group hit. */
    const cationConfirmReagent = CATION_CONFIRM_REAGENT[spec.cation];
    const cationConfirmReady =
      reagent === cationConfirmReagent &&
      applied.has(group) &&
      (spec.cation === 'lead'
        ? countReagent(target, reagent) >= 1
        : countReagent(target, reagent) >= 2);
    if (cationConfirmReady) {
      return {
        kind: 'cation-confirm',
        stationId: 'ttr-stn-cation-confirm',
        ruleId: 'ttr-stn-cation-confirm',
      };
    }

    /* Cation group reagents: the walk, the honest out-of-order mistake and the refusal. */
    const reagentGroup = GROUP_REAGENT_OF[reagent];
    if (typeof reagentGroup === 'number') {
      const withinGroup = reagentGroup <= group;
      if (!withinGroup && !applied.has(group)) {
        if (reagent === R_NH4_2CO3 && CARBONATE_OUT_OF_ORDER_CATIONS.includes(spec.cation)) {
          return {
            kind: 'carbonate-out-of-order',
            stationId: null,
            ruleId: 'lt-carbonate-' + spec.cation,
          };
        }
        return { kind: 'refusal', stationId: null, ruleId: 'lt-scheme-order-refusal' };
      }
      const stationId = GROUP_STATION_OF[reagentGroup];
      if (stationId) {
        return { kind: 'group-station', stationId, ruleId: stationId };
      }
    }
  }

  /* Anion confirmatory: the dossier's own reagent, applied as often as it asks for. */
  const anionConfirmReagent = ANION_CONFIRM_REAGENT[spec.anion];
  if (
    reagent === anionConfirmReagent &&
    countReagent(target, reagent) >= ANION_CONFIRM_POURS[spec.anion] &&
    (spec.anion !== 'nitrate' || hasReagent(target, R_CONC_H2SO4))
  ) {
    return {
      kind: 'anion-confirm',
      stationId: 'ttr-stn-anion-confirm',
      ruleId: 'ttr-stn-anion-confirm',
    };
  }

  /* Anion reagents and the dissolving setup beat. */
  if (reagent === R_WASH) {
    return { kind: 'setup', stationId: 'ttr-stn-preliminary', ruleId: 'ttr-stn-preliminary' };
  }
  if (reagent === R_DILUTE_HCL) {
    return { kind: 'anion-station', stationId: 'ttr-stn-dilute-hcl', ruleId: 'ttr-stn-dilute-hcl' };
  }
  if (reagent === R_CONC_H2SO4) {
    return { kind: 'anion-station', stationId: 'ttr-stn-conc-h2so4', ruleId: 'ttr-stn-conc-h2so4' };
  }
  if (reagent === R_BACL2) {
    return { kind: 'anion-station', stationId: 'ttr-stn-bacl2', ruleId: 'ttr-stn-bacl2' };
  }
  if (reagent === R_AGNO3) {
    return { kind: 'anion-station', stationId: 'ttr-stn-agno3', ruleId: 'ttr-stn-agno3' };
  }
  if (reagent === R_LIME_WATER) {
    if (hasReagent(target, R_DILUTE_HCL)) {
      return { kind: 'anion-station', stationId: 'ttr-stn-lime-water', ruleId: 'ttr-stn-lime-water' };
    }
    return { kind: 'bench', stationId: null, ruleId: 'lt-bench-no-gas' };
  }
  if (reagent === R_FESO4) {
    return { kind: 'bench', stationId: null, ruleId: 'lt-bench-feso4' };
  }
  return { kind: 'bench', stationId: null, ruleId: 'lt-bench-no-change' };
}

/** Bench captions for pours that perform no scheme test (never identity-bearing). */
const BENCH_CAPTIONS: Readonly<Record<string, string>> = {
  'lt-bench-no-salt': 'Nothing to test in this tube yet — the given salt is in another tube.',
  'lt-bench-no-gas': 'No gas to pass — lime water stays clear',
  'lt-bench-feso4': 'No characteristic change with this reagent.',
  'lt-bench-warmed': 'Warmed over the burner — no characteristic change.',
  'lt-bench-no-change': 'No visible change.',
};

const REFUSAL_CAPTION =
  'Test the solution with the group reagents one by one, from Group I to Group VI, and follow the groups in order on the solution in hand.';

const CARBONATE_CAPTION_COPPER =
  'Pale blue-green precipitate (basic copper carbonate) — the carbonate reagent was added before the earlier groups were separated.';

const CARBONATE_CAPTION_WHITE =
  'White precipitate (insoluble carbonate) — the carbonate reagent was added before the earlier groups were separated.';

/* ---------------------------- Reaction table ------------------------------ */

/** Which stations each shelf reagent can legally reach (the routing table, as data). */
const REAGENT_STATIONS: Readonly<Record<string, readonly SaltStationId[]>> = {
  [R_WASH]: ['ttr-stn-preliminary', 'ttr-stn-cation-confirm'],
  [R_DILUTE_HCL]: ['ttr-stn-dilute-hcl', 'ttr-stn-group-1', 'ttr-stn-cation-confirm'],
  [R_CONC_H2SO4]: ['ttr-stn-conc-h2so4', 'ttr-stn-anion-confirm', 'ttr-stn-cation-confirm'],
  [R_BACL2]: ['ttr-stn-bacl2', 'ttr-stn-anion-confirm'],
  [R_AGNO3]: ['ttr-stn-agno3', 'ttr-stn-anion-confirm'],
  [R_LIME_WATER]: ['ttr-stn-lime-water', 'ttr-stn-anion-confirm'],
  [R_FESO4]: ['ttr-stn-anion-confirm'],
  [R_NAOH]: ['ttr-stn-zero-group', 'ttr-stn-cation-confirm'],
  [R_NH4CL]: ['ttr-stn-group-3'],
  [R_NH4OH]: ['ttr-stn-group-3', 'ttr-stn-cation-confirm'],
  [R_H2S_ACID]: ['ttr-stn-group-2'],
  [R_H2S_ALKALINE]: ['ttr-stn-group-4'],
  [R_NH4_2CO3]: ['ttr-stn-group-5'],
  [R_NH4_2HPO4]: ['ttr-stn-group-6', 'ttr-stn-cation-confirm'],
};

/**
 * The che-04 reaction table for one seeded salt. Tier A/B rules delegate to the frozen
 * dossier matrices (one rule per reachable reagent x station, named by its station id);
 * the Tier-C rules are the only new strings and each is pinned to a dossier sentence.
 * Zero injected faults, zero randomness.
 */
export function buildSaltTableReactions(spec: SaltSpec): ReactionTable {
  const rules: ReactionRule[] = [];

  /* Tier A/B — every reagent x station the routing table can reach. */
  const stationRules: ReactionRule[] = [];
  for (const [reagent, stations] of Object.entries(REAGENT_STATIONS)) {
    for (const stationId of stations) {
      stationRules.push({
        id: stationId,
        when: (ctx: ReactionContext) =>
          ctx.actorReagent === reagent &&
          hasSalt(ctx.target) &&
          routeTablePour(spec, reagent, ctx.target, ctx.heated).stationId === stationId,
        resolve: () => outcomeForStation(spec, stationId),
      });
    }
  }

  /* Tier C1 — the dossier-named out-of-order carbonate mistake (Pb / Cu / Al / Zn only). */
  rules.push({
    id: 'lt-carbonate-' + spec.cation,
    when: (ctx) =>
      Boolean(ctx.actorReagent) &&
      hasSalt(ctx.target) &&
      routeTablePour(spec, ctx.actorReagent as string, ctx.target, ctx.heated).kind ===
        'carbonate-out-of-order',
    resolve: () =>
      outcomeOf(spec.cation === 'copper' ? CARBONATE_CAPTION_COPPER : CARBONATE_CAPTION_WHITE),
  });

  /* Tier C2 — procedure-verbatim refusal for every other out-of-order group pour. */
  rules.push({
    id: 'lt-scheme-order-refusal',
    when: (ctx) =>
      Boolean(ctx.actorReagent) &&
      hasSalt(ctx.target) &&
      routeTablePour(spec, ctx.actorReagent as string, ctx.target, ctx.heated).kind === 'refusal',
    resolve: () => ({
      kind: 'none',
      caption: REFUSAL_CAPTION,
      glyph: CLEAR_GLYPH,
      refused: true,
    }),
  });

  rules.push(...stationRules);

  /* Bench beats: a scoop puts a pinch in the tube; heat warms it; the rest stay neutral. */
  rules.push({
    id: 'lt-bench-scoop',
    when: (ctx) => ctx.actorReagent === null && ctx.target.contents.kind === 'powder',
    resolve: () => ({
      kind: 'none',
      caption: 'A pinch of the given salt is in the tube.',
      glyph: CLEAR_GLYPH,
    }),
  });

  /* The dossier's only warm-dependent confirmatory: lead(II) in hot water. */
  rules.push({
    id: 'ttr-stn-cation-confirm-hot',
    when: (ctx) =>
      ctx.actorReagent === null &&
      ctx.heated &&
      ctx.target.hot &&
      spec.cation === 'lead' &&
      hasSalt(ctx.target) &&
      (hasReagent(ctx.target, R_WASH) || hasReagent(ctx.target, R_DILUTE_HCL)) &&
      groupsApplied(ctx.target).has(1),
    resolve: () => outcomeForStation(spec, 'ttr-stn-cation-confirm'),
  });

  rules.push({
    id: 'lt-bench-warm',
    when: (ctx) => ctx.actorReagent === null && ctx.heated && ctx.target.hot,
    resolve: () => outcomeOf('Warmed over the burner — no characteristic change.'),
  });

  rules.push({
    id: 'lt-bench-neutral',
    when: (ctx) => {
      if (!ctx.actorReagent) return false;
      if (!hasSalt(ctx.target)) return true;
      return routeTablePour(spec, ctx.actorReagent, ctx.target, ctx.heated).stationId === null;
    },
    resolve: (ctx) => {
      const route = ctx.actorReagent
        ? routeTablePour(spec, ctx.actorReagent, ctx.target, ctx.heated)
        : { ruleId: 'lt-bench-no-change' };
      const key = route.ruleId && BENCH_CAPTIONS[route.ruleId] ? route.ruleId : 'lt-bench-no-change';
      return outcomeOf(BENCH_CAPTIONS[key] ?? 'No visible change.');
    },
  });

  return rules;
}

/** Resolves a bench action against the che-04 reaction table (pure). */
export function resolveSaltTableReaction(
  spec: SaltSpec,
  ctx: ReactionContext,
): ReactionOutcome | null {
  return matchReaction(buildSaltTableReactions(spec), ctx);
}

/* ------------------------------ Station menus ----------------------------- */

export interface SaltTableStationMenu {
  id: SaltStationId;
  label: string;
  hint: string;
  observationOptions: readonly string[];
  inferenceOptions: readonly string[];
}

/** The 15 classic station menus, fixed-order and seed-independent (29-pair unions). */
export const SALT_TABLE_STATION_MENUS: readonly SaltTableStationMenu[] = SALT_PRESET.stations.map(
  (station) => ({
    id: station.id as SaltStationId,
    label: station.label,
    hint: station.hint,
    observationOptions: station.observationOptions,
    inferenceOptions: station.inferenceOptions,
  }),
);

export function stationMenuFor(stationId: string): SaltTableStationMenu | null {
  return SALT_TABLE_STATION_MENUS.find((menu) => menu.id === stationId) ?? null;
}

/** The frozen observation sentence for a station under the active salt (guided feedback only). */
export function truthObservationFor(spec: SaltSpec, stationId: string): string {
  return stationObservationFor(spec, stationId);
}

/** The two neutral conclusion menus, keyed by the table's own `lt-` DOM ids. */
export const SALT_TABLE_ANION_MENU_ID = 'lt-conclusion-anion';
export const SALT_TABLE_CATION_MENU_ID = 'lt-conclusion-cation';

export interface SaltTableConclusionMenu {
  id: string;
  label: string;
  options: readonly string[];
}

export const SALT_TABLE_CONCLUSION_MENUS: readonly SaltTableConclusionMenu[] = [
  {
    id: SALT_TABLE_ANION_MENU_ID,
    label: SALT_PRESET.conclusionAnion.label,
    options: [NOT_IDENTIFIED_YET, ...ANION_IDS.map((anion: AnionId) => ANION_LABELS[anion])],
  },
  {
    id: SALT_TABLE_CATION_MENU_ID,
    label: SALT_PRESET.conclusionCation.label,
    options: [NOT_IDENTIFIED_YET, ...CATION_IDS.map((cation: CationId) => CATION_LABELS[cation])],
  },
] as const;

export const SALT_TABLE_FORMULA_COPY = SALT_PRESET.formulaInput;
export const SALT_TABLE_SUBMIT_LABEL = SALT_PRESET.submitLabel;

/** Local alias so sibling rig modules never import the rack directly (the bridge owns that). */
export type SaltTableVivaPrompt = SaltVivaPrompt;

/* --------------------------------- Rows ----------------------------------- */

export interface SaltTableRow {
  stationId: string;
  observation: string;
  inference: string;
}

export const SALT_TABLE_PRELIMINARY_ID: SaltStationId = 'ttr-stn-preliminary';
export const SALT_TABLE_ANION_CONFIRM_ID: SaltStationId = 'ttr-stn-anion-confirm';
export const SALT_TABLE_CATION_CONFIRM_ID: SaltStationId = 'ttr-stn-cation-confirm';

/** Station ids of the cation walk in classic order (zero group + Groups I..VI). */
export const SALT_TABLE_WALK_IDS: readonly SaltStationId[] = CATION_WALK_STATION_IDS as readonly SaltStationId[];

/** Stage derivation: reuse the rack's 4-stage flow on the student's own recorded rows. */
export function deriveSaltTableStage(rows: readonly SaltTableRow[]): AnalysisStage {
  return deriveAnalysisStage({
    solutionPrepared: rows.some((row) => row.stationId === SALT_TABLE_PRELIMINARY_ID),
    anionConfirmRecorded: rows.some((row) => row.stationId === SALT_TABLE_ANION_CONFIRM_ID),
    cationConfirmRecorded: rows.some((row) => row.stationId === SALT_TABLE_CATION_CONFIRM_ID),
  });
}

export const SALT_TABLE_STAGE_ORDER: readonly string[] = ANALYSIS_STAGE_ORDER;
export const SALT_TABLE_STAGE_LABELS: Readonly<Record<string, string>> = ANALYSIS_STAGE_LABELS;

/** True when the logged walk rows appear in classic group order in the event log. */
export function cationWalkLoggedInOrder(log: TableLog): boolean {
  const lastGroupByStation = new Map<string, number>();
  for (const stationId of SALT_TABLE_WALK_IDS) lastGroupByStation.set(stationId, SALT_TABLE_WALK_IDS.indexOf(stationId));
  let highest = -1;
  const seen = new Set<string>();
  for (const event of log) {
    const ruleId = event.reactionRuleId;
    if (!ruleId || !lastGroupByStation.has(ruleId)) continue;
    const group = lastGroupByStation.get(ruleId) ?? -1;
    if (seen.has(ruleId)) {
      if (group < highest) return false;
      continue;
    }
    if (group < highest) return false;
    highest = group;
    seen.add(ruleId);
  }
  return true;
}

/* --------------------------- Log -> grade derivation ----------------------- */

export interface SaltTableConclusions {
  [menuId: string]: string | null;
}

export interface SaltTableAttemptInputs {
  log: TableLog;
  rows: readonly SaltTableRow[];
  conclusions: SaltTableConclusions;
  formulaInput: string;
  vivaCorrect: boolean;
  vivaAnswered: boolean;
}

/** Maps the student's own log + rows + conclusions onto the frozen grade-input shape. */
export function deriveSaltTableGradeInput(inputs: SaltTableAttemptInputs, spec: SaltSpec): SaltGradeInput {
  const latestByStation = new Map<string, SaltTableRow>();
  for (const row of inputs.rows) latestByStation.set(row.stationId, row);
  const preliminary = latestByStation.get(SALT_TABLE_PRELIMINARY_ID);
  const anionConfirm = latestByStation.get(SALT_TABLE_ANION_CONFIRM_ID);
  const cationConfirm = latestByStation.get(SALT_TABLE_CATION_CONFIRM_ID);
  const hitGroup = CATION_GROUP_OF[spec.cation];
  const requiredWalk = SALT_TABLE_WALK_IDS.slice(0, hitGroup + 1);
  const walkRowsLogged = requiredWalk.every((stationId) => latestByStation.has(stationId));
  const walkOrdered = cationWalkLoggedInOrder(inputs.log);
  return {
    vivaCorrect: inputs.vivaCorrect,
    vivaAnswered: inputs.vivaAnswered,
    preliminaryRecorded: Boolean(preliminary),
    anionSelection: inputs.conclusions[SALT_TABLE_ANION_MENU_ID] ?? null,
    anionConfirmRecorded: Boolean(anionConfirm),
    anionInferenceMatches: Boolean(
      anionConfirm && anionConfirm.inference === stationInferenceFor(spec, SALT_TABLE_ANION_CONFIRM_ID),
    ),
    cationWalkComplete: walkRowsLogged && walkOrdered,
    cationSelection: inputs.conclusions[SALT_TABLE_CATION_MENU_ID] ?? null,
    cationConfirmRecorded: Boolean(cationConfirm),
    cationInferenceMatches: Boolean(
      cationConfirm && cationConfirm.inference === stationInferenceFor(spec, SALT_TABLE_CATION_CONFIRM_ID),
    ),
    formulaInput: inputs.formulaInput,
  };
}

export interface SaltTableGradedAttempt {
  breakdown: RubricBreakdown;
  notes: string[];
  readiness: ReturnType<typeof buildSaltReadinessChecklist>;
}

/** Readiness list with the che-04 clarity copy (frozen checklist untouched). */
export function withSaltTableReadinessCopy(
  items: ReturnType<typeof buildSaltReadinessChecklist>,
): ReturnType<typeof buildSaltReadinessChecklist> {
  return items.map((item) =>
    item.id === 'cation-walk' && !item.passed
      ? {
          ...item,
          detail:
            'Walk the zero group and the group reagents one by one in classic order, logging each row — the order is read from the sequence the tests were actually run in, so an earlier out-of-order test fails this item.',
        }
      : item,
  );
}

export function gradeSaltTableAttempt(
  inputs: SaltTableAttemptInputs,
  spec: SaltSpec,
): SaltTableGradedAttempt {
  const gradeInput = deriveSaltTableGradeInput(inputs, spec);
  const breakdown = gradeSaltAttempt(gradeInput);
  const readiness = withSaltTableReadinessCopy(buildSaltReadinessChecklist(gradeInput, spec));
  const passed = readiness.filter((item) => item.passed).length;
  return {
    breakdown,
    notes: ['practice-readiness-items:' + passed + '/' + readiness.length],
    readiness,
  };
}

export function buildSaltTableReadiness(inputs: SaltTableAttemptInputs, spec: SaltSpec) {
  return withSaltTableReadinessCopy(buildSaltReadinessChecklist(deriveSaltTableGradeInput(inputs, spec), spec));
}

/* --------------------------------- Reveal --------------------------------- */

export interface SaltTableReveal {
  title: string;
  ariaLabel: string;
  lines: readonly string[];
}

export function buildSaltTableReveal(spec: SaltSpec): SaltTableReveal {
  return {
    title: 'Reference Salt & Viva Explanation',
    ariaLabel: 'Reference salt and viva explanation',
    lines: [
      'The given salt is ' +
        spec.name +
        '; formula ' +
        spec.formula +
        '. Anion confirmed: ' +
        ANION_LABELS[spec.anion] +
        ' — ' +
        confirmatoryForAnion(spec.anion) +
        ' Cation confirmed: ' +
        CATION_LABELS[spec.cation] +
        ' — ' +
        confirmatoryForCation(spec.cation),
    ],
  };
}

/* ---------------------------------- Meta ---------------------------------- */

export interface SaltTableMetaArgs {
  spec: SaltSpec;
  seed: number;
  conclusions: SaltTableConclusions;
  formulaInput: string;
  log: TableLog;
}

/** Post-submit evidence block: truths, selections, attempt id and the replayable log. */
export function buildSaltTableMeta(args: SaltTableMetaArgs): Record<string, ReadingValue> {
  const { spec, seed, conclusions, formulaInput, log } = args;
  return {
    trueAnion: ANION_LABELS[spec.anion],
    trueCation: CATION_LABELS[spec.cation],
    trueFormula: spec.formula,
    trueName: spec.name,
    selectedAnion: conclusions[SALT_TABLE_ANION_MENU_ID] ?? '',
    selectedCation: conclusions[SALT_TABLE_CATION_MENU_ID] ?? '',
    selectedFormula: formulaInput,
    attemptId: formatAttemptId(seed),
    tableLog: tableLogToJson(log),
  };
}

/* ------------------------------ Demo frames ------------------------------- */

export interface SaltTableDemoFrame {
  id: string;
  /** A legal event-log prefix: replaying it reproduces this frame's bench state. */
  events: readonly TableEvent[];
  caption: string;
  focusObjectId: string;
}

type RawEvent = Omit<TableEvent, 'seq'>;

/**
 * Runs a raw beat list through the real reducer so each frame's events carry the same
 * reaction-rule ids a student session would log (the frame IS a legal log prefix).
 */
function foldEvents(events: readonly RawEvent[]): TableEvent[] {
  const reactions = buildSaltTableReactions(LEARN_SALT);
  let state = createSaltTableObjectSet();
  let log: TableLog = [];
  events.forEach((event, index) => {
    const result = applyVerb(state, event.verb, event.actorId, event.targetId, reactions, {
      seq: index,
    });
    state = result.state;
    log = appendTableEvent(log, result.event);
  });
  return [...log];
}

const EV = {
  scoop: (tube: string): RawEvent => ({
    verb: 'scoop',
    actorId: SALT_TABLE_GIVEN_SALT_ID,
    targetId: tube,
    reactionRuleId: 'lt-bench-scoop',
  }),
  pour: (bottle: string, tube: string): RawEvent => ({
    verb: 'pour',
    actorId: bottle,
    targetId: tube,
    reactionRuleId: null,
  }),
  heat: (tube: string): RawEvent => ({
    verb: 'heat',
    actorId: SALT_TABLE_BURNER_ID,
    targetId: tube,
    reactionRuleId: null,
  }),
} as const;

const FRAME_EVENTS: readonly (readonly RawEvent[])[] = [
  [EV.scoop('tube-1'), EV.pour(R_WASH, 'tube-1')],
  [EV.scoop('tube-1'), EV.pour(R_WASH, 'tube-1'), EV.scoop('tube-2'), EV.pour(R_DILUTE_HCL, 'tube-2')],
  [
    EV.scoop('tube-1'),
    EV.pour(R_WASH, 'tube-1'),
    EV.scoop('tube-2'),
    EV.pour(R_DILUTE_HCL, 'tube-2'),
    EV.pour(R_BACL2, 'tube-1'),
  ],
  [
    EV.scoop('tube-1'),
    EV.pour(R_WASH, 'tube-1'),
    EV.scoop('tube-2'),
    EV.pour(R_DILUTE_HCL, 'tube-2'),
    EV.pour(R_BACL2, 'tube-1'),
    EV.pour(R_NAOH, 'tube-1'),
    EV.heat('tube-1'),
  ],
  [
    EV.scoop('tube-1'),
    EV.pour(R_WASH, 'tube-1'),
    EV.scoop('tube-2'),
    EV.pour(R_DILUTE_HCL, 'tube-2'),
    EV.pour(R_BACL2, 'tube-1'),
    EV.pour(R_NAOH, 'tube-1'),
    EV.heat('tube-1'),
    EV.pour(R_H2S_ACID, 'tube-1'),
  ],
  [
    EV.scoop('tube-1'),
    EV.pour(R_WASH, 'tube-1'),
    EV.scoop('tube-2'),
    EV.pour(R_DILUTE_HCL, 'tube-2'),
    EV.pour(R_BACL2, 'tube-1'),
    EV.pour(R_NAOH, 'tube-1'),
    EV.heat('tube-1'),
    EV.pour(R_H2S_ACID, 'tube-1'),
    EV.pour(R_NH4OH, 'tube-1'),
    EV.pour(R_NH4OH, 'tube-1'),
  ],
] as const;

const FRAME_META: readonly { id: string; caption: string; focusObjectId: string }[] = [
  {
    id: 'lt-demo-preliminary',
    caption:
      'Note the pale blue colour of the given salt, dissolve a pinch in distilled water from the wash bottle — a clear solution first.',
    focusObjectId: 'tube-1',
  },
  {
    id: 'lt-demo-dilute-hcl',
    caption: 'Pour dilute HCl on a fresh pinch: no effervescence — the anion hunt continues.',
    focusObjectId: 'tube-2',
  },
  {
    id: 'lt-demo-bacl2',
    caption:
      'BaCl₂ on the solution drops a white precipitate that does NOT dissolve in dilute HCl — sulphate confirmed.',
    focusObjectId: 'tube-1',
  },
  {
    id: 'lt-demo-zero-group',
    caption:
      'Warm the original solution with NaOH over the burner: a pale blue precipitate but no characteristic gas — no ammonium.',
    focusObjectId: 'tube-1',
  },
  {
    id: 'lt-demo-group-2',
    caption:
      'Pass H₂S in acidic medium: a black precipitate settles — the cation belongs to Group II.',
    focusObjectId: 'tube-1',
  },
  {
    id: 'lt-demo-confirm',
    caption: 'Add excess NH₄OH: it turns deep blue — copper confirmed.',
    focusObjectId: 'tube-1',
  },
];

/** 7 Watch How frames: the guided CuSO₄ story as replayable event-log prefixes. */
export const SALT_TABLE_DEMO_FRAMES: readonly SaltTableDemoFrame[] = [
  ...FRAME_META.map((meta, index) => ({
    id: meta.id,
    events: foldEvents(FRAME_EVENTS[index] ?? []),
    caption: meta.caption,
    focusObjectId: meta.focusObjectId,
  })),
  {
    id: 'lt-demo-conclude',
    events: foldEvents(FRAME_EVENTS[FRAME_EVENTS.length - 1] ?? []),
    caption: 'Select sulphate and copper, write CuSO4, answer the viva and submit.',
    focusObjectId: 'tube-1',
  },
] as const;

/* -------------------------------- Wiring ---------------------------------- */

export interface SaltTableWiring {
  labId: string;
  labSlug: string;
  generateSpec(seed: number, mode: ExamMode): SaltSpec;
  pickViva(seed: number, mode: ExamMode): SaltVivaPrompt;
  reactions(spec: SaltSpec): ReactionTable;
  route(spec: SaltSpec, reagent: string, target: LabObject, heated: boolean): TableRoute;
  objectSet(): TableObjectSet;
  initialLog(): TableLog;
  demoFrames: readonly SaltTableDemoFrame[];
  stageOrder: readonly string[];
  stageLabels: Readonly<Record<string, string>>;
  deriveStage(rows: readonly SaltTableRow[]): AnalysisStage;
}

/** Guided Practice / Watch How worked example aligned to the guided copper(II) sulphate bench. */
const GUIDED_VIVA_BASE: SaltVivaPrompt = {
  id: 'ttr-v4-cu',
  question:
    'A pale-blue water-soluble salt: no gas with dilute HCl; BaCl₂ gives a white precipitate insoluble in dilute HCl; H₂S in acidic medium gives a black precipitate; excess NH₄OH gives a deep blue solution. The salt is',
  options: ['CuSO₄', 'CuCO₃ — an insoluble salt', 'ZnSO₄ — a white salt', 'PbSO₄ — an insoluble salt'],
  correctIndex: 0,
  explanation:
    'No gas with dilute HCl rules out carbonate; the BaCl₂ precipitate insoluble in dilute HCl confirms sulphate; the black precipitate with H₂S in acidic medium places the cation in Group II — copper; excess NH₄OH turning it deep blue confirms Cu²⁺. The salt is CuSO₄ (copper(II) sulphate).',
};

/**
 * Guided/Watch How show the copper worked example that matches the guided bench.
 * Exam Test delegates to the frozen seeded picker unchanged (worked-conclusion guard intact).
 */
export function pickSaltTableViva(seed: number, mode: ExamMode): SaltVivaPrompt {
  if (mode === 'exam') return pickSaltViva(seed, mode);
  const order = saltVivaOptionOrder(seed);
  const options = order.map((index) => GUIDED_VIVA_BASE.options[index] ?? '');
  const correctIndex = order.indexOf(GUIDED_VIVA_BASE.correctIndex);
  return {
    id: GUIDED_VIVA_BASE.id,
    question: GUIDED_VIVA_BASE.question,
    options,
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
    explanation: GUIDED_VIVA_BASE.explanation,
  };
}

const SALT_TABLE_WIRING: SaltTableWiring = {
  labId: 'che-04-salt-analysis',
  labSlug: 'lab-table-salt',
  generateSpec: (seed, mode) => generateSaltSpec(seed, mode),
  pickViva: (seed, mode) => pickSaltTableViva(seed, mode),
  reactions: (spec) => buildSaltTableReactions(spec),
  route: (spec, reagent, target, heated) => routeTablePour(spec, reagent, target, heated),
  objectSet: () => createSaltTableObjectSet(),
  initialLog: () => [],
  demoFrames: SALT_TABLE_DEMO_FRAMES,
  stageOrder: SALT_TABLE_STAGE_ORDER,
  stageLabels: SALT_TABLE_STAGE_LABELS,
  deriveStage: (rows) => deriveSaltTableStage(rows),
};

/** Unknown lab ids fall back to the salt wiring and never crash. */
export function getSaltTableWiring(labId: string): SaltTableWiring {
  void labId;
  return SALT_TABLE_WIRING;
}

/* --------------------------- Read-only audit helpers ---------------------- */

/** Every hex literal this bridge paints with (reuses the frozen warm palette). */
export function listSaltTableHexes(): string[] {
  return Object.values(SALT_PALETTE);
}

/** The 29-pair whitelist as specs, for parity and menu checks. */
export function listSaltTablePairSpecs(): SaltSpec[] {
  return SOLUBLE_SALT_PAIRS.map(({ anion, cation }) => ({
    anion,
    cation,
    formula: saltFormula(anion, cation),
    name: saltName(anion, cation),
    appearance: LEARN_SALT.appearance,
  }));
}

/** Applies one verb through the kernel with the che-04 table (helper for tests + demos). */
export function applySaltTableVerb(
  state: TableObjectSet,
  verb: TableVerbId,
  actorId: string,
  targetId: string | null,
  spec: SaltSpec,
  seq: number,
) {
  return applyVerb(state, verb, actorId, targetId, buildSaltTableReactions(spec), { seq });
}

/* --------------------------- Tap-tap activation --------------------------- */

export type TableActivation =
  | { kind: 'pick'; objectId: string }
  | { kind: 'put-down' }
  | { kind: 'verb'; verb: TableVerbId; actorId: string; targetId: string | null }
  | { kind: 'none'; reason: string };

/**
 * The one tap-tap contract: what does tapping `tappedId` do, given what is in hand?
 * Tap an object with empty hands to pick it up; tap the object in hand to put it down;
 * tap a second object to resolve the pair through `resolvePairVerb` (trying both actor
 * orders, so a held tube over the lit burner heats through the same function).
 */
export function resolveTableActivation(
  carryId: string | null,
  tappedId: string,
  set: TableObjectSet,
): TableActivation {
  const tapped = objectById(set, tappedId);
  if (!tapped) return { kind: 'none', reason: 'That object is not on the bench.' };
  if (!carryId) return { kind: 'pick', objectId: tappedId };
  if (carryId === tappedId) return { kind: 'put-down' };
  const carried = objectById(set, carryId);
  if (!carried) return { kind: 'pick', objectId: tappedId };
  const verbActivation = (
    verb: TableVerbId,
    actorId: string,
    targetId: string,
  ): TableActivation => {
    if (verb === 'pour') {
      const target = objectById(set, targetId);
      if (target && target.capped) {
        return { kind: 'none', reason: target.label + ' is capped — uncap it first, then pour.' };
      }
    }
    return { kind: 'verb', verb, actorId, targetId };
  };
  const forward = resolvePairVerb(carried, tapped);
  if (forward) return verbActivation(forward, carryId, tappedId);
  const backward = resolvePairVerb(tapped, carried);
  if (backward) return verbActivation(backward, tappedId, carryId);
  return {
    kind: 'none',
    reason: carried.label + ' and ' + tapped.label + ' do not do anything together on this bench.',
  };
}

/** Convenience: true when a contents payload already holds the salt sample. */
export function holdsSalt(contents: LabContents): boolean {
  return contents.kind === 'solution' && contents.ofSalt === true;
}

/** Convenience: true when a recorded inference is a positive cation-walk hit. */
export function isWalkHit(inference: string): boolean {
  return isPositiveCationInference(inference);
}

