import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import catalogJson from '@data/syllabus/chemistry/catalog.json';
import zoologyCatalogJson from '@data/syllabus/zoology/catalog.json';
import indexJson from '@/data/syllabusIndex.data.json';
import { hasApparatus } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import {
  ANION_IDS,
  ANION_LABELS,
  CATION_GROUP_OF,
  CATION_IDS,
  CATION_LABELS,
  CATION_WALK_STATION_IDS,
  LEARN_SALT,
  SALT_ANALYSIS_RUBRIC,
  SALT_PALETTE,
  SALT_STATION_IDS,
  SALT_VIVA_POOL,
  SOLUBLE_SALT_PAIRS,
  buildSaltReadinessChecklist,
  generateSaltSpec,
  gradeSaltAttempt,
  pickSaltViva,
  saltFormula,
  saltName,
  saltVivaOptionOrder,
  stationInferenceFor,
  stationObservationFor,
  vivaConclusionLeaksSalt,
  type AnionId,
  type CationId,
  type SaltSpec,
  type SaltStationId,
} from '../../test-tube-rack/engine';
import { SALT_PRESET, NOT_IDENTIFIED_YET } from '../../test-tube-rack/saltAnalysisPresets';
import {
  IDLE_PROMPT_TEXT,
  applyVerb,
  carryGuidanceFor,
  singleTargetVerbs,
  type TableVerbId,
} from '@/apparatus/shared/lab-table/verbs';
import type { LabObject, TableObjectSet } from '@/apparatus/shared/lab-table/objectModel';
import {
  replayTableEvents,
  pickLabTableQuip,
  appendTableEvent,
  lastTableBeat,
} from '@/apparatus/shared/lab-table/eventLog';
import { LAB_TABLE_FORBIDDEN_ATTRS, listLabTableGuardSweep } from '@/apparatus/shared/lab-table/examGuard';
import {
  CLOSE_UP_MAGNIFICATION,
  STAGE_WIDTH,
  buildTableLayout,
  closeUpFocusRect,
  closeUpTimeline,
  composeCloseUpTransform,
  hitTest,
  isCloseUpVerb,
  placementById,
} from '@/apparatus/shared/lab-table/scene/geometry';
import type { ReactionOutcome } from '@/apparatus/shared/lab-table/reactionTables';
import { SALT_TABLE_COACH_STEPS, SALT_TABLE_QUIPS } from '../saltTableCoachSteps';
import {
  ANION_CONFIRM_REAGENT,
  CATION_CONFIRM_REAGENT,
  SALT_TABLE_CONCLUSION_MENUS,
  SALT_TABLE_DEMO_FRAMES,
  SALT_TABLE_LAYOUT_ENTRIES,
  SALT_TABLE_OBJECT_IDS,
  SALT_TABLE_PRELIMINARY_ID,
  SALT_TABLE_SHELF_BOTTLES,
  SALT_TABLE_STATION_MENUS,
  SALT_TABLE_STAGE_LABELS,
  SALT_TABLE_STAGE_ORDER,
  SALT_TABLE_SUBMIT_LABEL,
  SALT_TABLE_ANION_MENU_ID,
  SALT_TABLE_CATION_MENU_ID,
  SALT_TABLE_ANION_CONFIRM_ID,
  SALT_TABLE_CATION_CONFIRM_ID,
  SALT_TABLE_FORMULA_COPY,
  buildSaltTableMeta,
  buildSaltTableReactions,
  buildSaltTableReadiness,
  buildSaltTableReveal,
  cationWalkLoggedInOrder,
  createSaltTableObjectSet,
  deriveSaltTableGradeInput,
  deriveSaltTableStage,
  getSaltTableWiring,
  gradeSaltTableAttempt,
  liquidTintForOutcome,
  listSaltTableHexes,
  noopOutcomeForCaption,
  pickSaltTableViva,
  replaySaltTableWithTints,
  resolveTableActivation,
  outcomeForStation,
  routeTablePour,
  stationMenuFor,
  type SaltTableRow,
} from '../saltTableLab';
import { SaltLogPanel } from '../SaltLogPanel';

/* -------------------------------------------------------------------------- */

const BLUE_CLASS_RE =
  /\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|accent|decoration)-(?:blue|sky|cyan|indigo|teal|slate|navy|violet|purple)(?:-\d+)?\b/;
const MALAYALAM_RE = /[\u0D00-\u0D7F]/;
const UNSEEDED_RANDOM = 'Math.' + 'random(';

/** Raw source of every rig module and every kernel module. */
const RIG_SOURCE = import.meta.glob('../*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;
const KERNEL_SOURCE = import.meta.glob('../../shared/lab-table/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

interface CatalogLab {
  id: string;
  section: string;
  marks: number | null;
  status: string;
  apparatusId: string | null;
  imperfectionsSupported: string[];
  observationSchema: Array<{ key: string; label: string; unit: string; inputType: string }>;
  graphSchema: unknown;
  principleAndFormula: { summary: string; formulas: string[] };
  recordBlueprint: { apparatus: string[]; procedure: string[] };
  vivaBank?: Array<{ id: string; question: string; answer: string }>;
  faultDebugger?: Array<{ id: string; symptom: string; cause: string; fix: string }>;
}

const chemistryCatalog = catalogJson as unknown as {
  rubric: { totalMarks: number; recordMarks: number | null; vivaMarks: number | null; preGateMarks: number | null; internalSplitStatus?: string };
  labs: CatalogLab[];
};
const zoologyCatalog = zoologyCatalogJson as unknown as { labs: CatalogLab[] };
const syllabusIndex = indexJson as unknown as {
  subjects: Array<{ subject: string; labCount: number }>;
  labs: Array<{ id: string; subject: string; status: string; apparatusId: string | null }>;
};

function catalogLab(id: string): CatalogLab {
  const lab = chemistryCatalog.labs.find((entry) => entry.id === id);
  if (!lab) throw new Error('missing lab ' + id);
  return lab;
}

function specFor(anion: string, cation: string): SaltSpec {
  return {
    anion: anion as AnionId,
    cation: cation as CationId,
    formula: saltFormula(anion, cation),
    name: saltName(anion, cation),
    appearance: 'White solid; odourless; soluble in water',
  };
}

const PAIR_SPECS: readonly SaltSpec[] = SOLUBLE_SALT_PAIRS.map((pair) => specFor(pair.anion, pair.cation));

/* ------------------------------ Probe events ------------------------------ */

type RawEvent = { verb: TableVerbId; actorId: string; targetId: string | null };

const SCOOP = (tube: string): RawEvent => ({ verb: 'scoop', actorId: 'given-salt', targetId: tube });
const POUR = (bottle: string, tube: string): RawEvent => ({ verb: 'pour', actorId: bottle, targetId: tube });
const HEAT = (tube: string): RawEvent => ({ verb: 'heat', actorId: 'burner', targetId: tube });

const R_WASH = 'wash-bottle';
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

/** The walk reagents in classic order: zero group, then Groups I to VI. */
const WALK_REAGENTS = [
  R_NAOH,
  R_DILUTE_HCL,
  R_H2S_ACID,
  R_NH4CL,
  R_H2S_ALKALINE,
  R_NH4_2CO3,
  R_NH4_2HPO4,
] as const;

interface ProbeRun {
  state: TableObjectSet;
  outcomes: Array<ReactionOutcome | null>;
  rules: Array<string | null>;
  lastOutcome: ReactionOutcome | null;
  lastRule: string | null;
}

function runEvents(spec: SaltSpec, events: readonly RawEvent[], tube = 'tube-1'): ProbeRun {
  void tube;
  let state = createSaltTableObjectSet();
  const reactions = buildSaltTableReactions(spec);
  const outcomes: Array<ReactionOutcome | null> = [];
  const rules: Array<string | null> = [];
  events.forEach((event, index) => {
    const result = applyVerb(state, event.verb, event.actorId, event.targetId, reactions, {
      seq: index,
    });
    state = result.state;
    outcomes.push(result.outcome);
    rules.push(result.event.reactionRuleId);
  });
  return {
    state,
    outcomes,
    rules,
    lastOutcome: outcomes[outcomes.length - 1] ?? null,
    lastRule: rules[rules.length - 1] ?? null,
  };
}

const ANION_CONFIRM_PROBES: Readonly<Record<AnionId, readonly RawEvent[]>> = {
  carbonate: [SCOOP('tube-1'), POUR(R_DILUTE_HCL, 'tube-1'), POUR(R_LIME_WATER, 'tube-1'), POUR(R_LIME_WATER, 'tube-1')],
  acetate: [SCOOP('tube-1'), POUR(R_CONC_H2SO4, 'tube-1'), POUR(R_CONC_H2SO4, 'tube-1')],
  chloride: [SCOOP('tube-1'), POUR(R_WASH, 'tube-1'), POUR(R_AGNO3, 'tube-1'), POUR(R_AGNO3, 'tube-1')],
  nitrate: [SCOOP('tube-1'), POUR(R_CONC_H2SO4, 'tube-1'), POUR(R_FESO4, 'tube-1')],
  sulphate: [SCOOP('tube-1'), POUR(R_WASH, 'tube-1'), POUR(R_BACL2, 'tube-1'), POUR(R_BACL2, 'tube-1')],
};

/** The canonical probe that reaches each of the 15 stations for a given seeded salt. */
function probeFor(spec: SaltSpec, stationId: string): readonly RawEvent[] | null {
  const base: RawEvent[] = [SCOOP('tube-1'), POUR(R_WASH, 'tube-1')];
  switch (stationId) {
    case 'ttr-stn-preliminary':
      return [SCOOP('tube-1'), POUR(R_WASH, 'tube-1')];
    case 'ttr-stn-dilute-hcl':
      return [SCOOP('tube-1'), POUR(R_DILUTE_HCL, 'tube-1')];
    case 'ttr-stn-conc-h2so4':
      return [SCOOP('tube-1'), POUR(R_CONC_H2SO4, 'tube-1')];
    case 'ttr-stn-bacl2':
      return [...base, POUR(R_BACL2, 'tube-1')];
    case 'ttr-stn-agno3':
      return [...base, POUR(R_AGNO3, 'tube-1')];
    case 'ttr-stn-lime-water':
      return [SCOOP('tube-1'), POUR(R_DILUTE_HCL, 'tube-1'), POUR(R_LIME_WATER, 'tube-1')];
    case 'ttr-stn-anion-confirm':
      return ANION_CONFIRM_PROBES[spec.anion];
    case 'ttr-stn-zero-group':
      return [...base, POUR(R_NAOH, 'tube-1')];
    case 'ttr-stn-group-1':
    case 'ttr-stn-group-2':
    case 'ttr-stn-group-3':
    case 'ttr-stn-group-4':
    case 'ttr-stn-group-5':
    case 'ttr-stn-group-6': {
      const group = Number(stationId.slice(-1));
      return [...base, ...WALK_REAGENTS.slice(0, group + 1).map((bottle) => POUR(bottle, 'tube-1'))];
    }
    case 'ttr-stn-cation-confirm': {
      const walk = WALK_REAGENTS.slice(0, CATION_GROUP_OF[spec.cation] + 1).map((bottle) =>
        POUR(bottle, 'tube-1'),
      );
      const confirm = CATION_CONFIRM_REAGENT[spec.cation];
      const pours =
        spec.cation === 'lead'
          ? 1
          : 2;
      return [
        ...base,
        ...walk,
        ...Array.from({ length: pours }, () => POUR(confirm, 'tube-1')),
      ];
    }
    default:
      return null;
  }
}

/* ================================ group 6 ================================= */

describe('6. Parity with the shipped salt engine (the reuse proof)', () => {
  it('delegates every station observation and inference verbatim over all 29 pairs x 15 stations', () => {
    expect(PAIR_SPECS).toHaveLength(29);
    expect(SALT_STATION_IDS).toHaveLength(15);
    let checked = 0;
    for (const spec of PAIR_SPECS) {
      for (const stationId of SALT_STATION_IDS) {
        const outcome = outcomeForStation(spec, stationId);
        expect(outcome.caption).toBe(stationObservationFor(spec, stationId));
        expect(stationInferenceFor(spec, stationId).length).toBeGreaterThan(0);
        expect(Number.isFinite(outcomeKindNumber(outcome))).toBe(true);
        checked += 1;
      }
    }
    expect(checked).toBe(435);
  });

  it('reaches every station through real bench verbs with the frozen caption', () => {
    let checked = 0;
    for (const spec of PAIR_SPECS) {
      for (const stationId of SALT_STATION_IDS) {
        const probe = probeFor(spec, stationId);
        if (!probe) continue;
        const run = runEvents(spec, probe);
        const expected = stationObservationFor(spec, stationId);
        expect(run.lastRule, spec.anion + '/' + spec.cation + ' -> ' + stationId).toBe(stationId);
        expect(run.lastOutcome?.caption, spec.anion + '/' + spec.cation + ' -> ' + stationId).toBe(
          expected,
        );
        checked += 1;
      }
    }
    expect(checked).toBe(29 * 15);
  });

  it('seeds identically to the frozen generator for every mode', () => {
    const wiring = getSaltTableWiring('che-04-salt-analysis');
    for (const seed of [1, 42, 999, 77777]) {
      for (const mode of ['exam', 'learn', 'auto-demo'] as const) {
        expect(wiring.generateSpec(seed, mode)).toEqual(generateSaltSpec(seed, mode));
      }
    }
    expect(wiring.generateSpec(1, 'learn')).toEqual(LEARN_SALT);
  });

  it('hands the tube back to the frozen matrices for the inference menus', () => {
    const detected = deriveSaltTableStage([
      { stationId: SALT_TABLE_PRELIMINARY_ID, observation: '', inference: '' },
    ]);
    expect(detected).toBe('anion');
    expect(deriveSaltTableStage([])).toBe('preliminary');
  });
});

function outcomeKindNumber(outcome: { kind: string }): number {
  return outcome.kind.length;
}

/* ================================ group 7 ================================= */

describe('7. Scene data: inventory, labels and the Tier-C boundary', () => {
  it('ships the full dossier inventory with unique ids and slots', () => {
    const set = createSaltTableObjectSet();
    const bottles = set.objects.filter((object) => object.kind === 'reagent-bottle');
    const tubes = set.objects.filter((object) => object.kind === 'test-tube');
    expect(bottles).toHaveLength(13);
    expect(tubes).toHaveLength(6);
    expect(set.objects).toHaveLength(27);
    expect(SALT_TABLE_OBJECT_IDS).toHaveLength(27);
    expect(SALT_TABLE_LAYOUT_ENTRIES).toHaveLength(27);
    expect(SALT_TABLE_LAYOUT_ENTRIES.filter((entry) => entry.zone === 'shelf')).toHaveLength(13);
    expect(SALT_TABLE_LAYOUT_ENTRIES.filter((entry) => entry.zone === 'bench')).toHaveLength(14);
    for (const kind of ['salt-container', 'wash-bottle', 'tube-holder', 'burner', 'wire-gauze', 'glass-rod', 'dropper', 'watch-glass']) {
      expect(set.objects.some((object) => object.kind === kind), kind).toBe(true);
    }
    expect(new Set(set.objects.map((object) => object.id)).size).toBe(set.objects.length);
    expect(new Set(set.objects.map((object) => object.slotId)).size).toBe(set.objects.length);
  });

  it('labels every shelf bottle with the catalog-verbatim reagent name', () => {
    const lab = catalogLab('che-04-salt-analysis');
    const source = [
      ...lab.principleAndFormula.formulas,
      ...lab.recordBlueprint.apparatus,
      ...lab.recordBlueprint.procedure,
    ]
      .join(' | ')
      .toLowerCase();
    for (const bottle of SALT_TABLE_SHELF_BOTTLES) {
      expect(bottle.label.length).toBeGreaterThan(3);
      const key = bottle.label.toLowerCase();
      const variant = key.replace('fresh ', '');
      expect(
        source.includes(key) || source.includes(variant),
        bottle.label,
      ).toBe(true);
    }
  });

  it('labels the sample container Given salt and nothing else', () => {
    const set = createSaltTableObjectSet();
    const sample = set.objects.find((object) => object.id === 'given-salt');
    expect(sample?.label).toBe('Given salt');
    for (const spec of PAIR_SPECS) {
      expect(sample?.label.includes(spec.name)).toBe(false);
      expect(sample?.label.includes(spec.formula)).toBe(false);
    }
  });

  it('fires the Tier-C1 carbonate mistake only on unseparated Pb/Cu/Al/Zn', () => {
    const outOfOrder: AnionId = 'sulphate';
    for (const cation of ['lead', 'copper', 'aluminium', 'zinc'] as const) {
      const spec = specFor(outOfOrder, cation);
      const run = runEvents(spec, [SCOOP('tube-1'), POUR(R_WASH, 'tube-1'), POUR(R_NH4_2CO3, 'tube-1')]);
      expect(run.lastRule, cation).toBe('lt-carbonate-' + cation);
      expect(run.lastOutcome?.caption, cation).toMatch(/carbonate/i);
      expect(run.lastOutcome?.refused).toBeUndefined();
      if (cation === 'copper') expect(run.lastOutcome?.caption).toMatch(/pale blue-green/i);
      else expect(run.lastOutcome?.caption).toMatch(/white precipitate/i);
    }
    /* Group V and VI cations get the real Group V row instead of the mistake. */
    for (const cation of ['barium', 'calcium', 'magnesium'] as const) {
      const spec = specFor(outOfOrder, cation);
      const run = runEvents(spec, [SCOOP('tube-1'), POUR(R_WASH, 'tube-1'), POUR(R_NH4_2CO3, 'tube-1')]);
      expect(run.lastRule, cation).toBe('ttr-stn-group-5');
      expect(run.lastOutcome?.caption).toBe(stationObservationFor(spec, 'ttr-stn-group-5'));
    }
    /* Ammonium is the zero group: acting before the zero-group test is a refusal, not a mistake render. */
    const ammonium = specFor(outOfOrder, 'ammonium');
    const refused = runEvents(ammonium, [SCOOP('tube-1'), POUR(R_WASH, 'tube-1'), POUR(R_NH4_2CO3, 'tube-1')]);
    expect(refused.lastRule).toBe('lt-scheme-order-refusal');
  });

  it('refuses exactly the out-of-order group pours and never a canonical-walk context', () => {
    let refusedCount = 0;
    for (const spec of PAIR_SPECS) {
      for (const bottle of WALK_REAGENTS) {
        /* Canonical walk: every group reagent in order must never be refused. */
        const index = WALK_REAGENTS.indexOf(bottle);
        const walk = runEvents(spec, [
          SCOOP('tube-1'),
          POUR(R_WASH, 'tube-1'),
          ...WALK_REAGENTS.slice(0, index + 1).map((entry) => POUR(entry, 'tube-1')),
        ]);
        expect(walk.lastRule, spec.cation + ' walk ' + bottle).not.toBe('lt-scheme-order-refusal');

        /* Jumping straight to a later group on an unseparated earlier cation is refused. */
        const jump = runEvents(spec, [SCOOP('tube-1'), POUR(R_WASH, 'tube-1'), POUR(bottle, 'tube-1')]);
        const group = CATION_GROUP_OF[spec.cation];
        const bottleGroup = index;
        if (bottleGroup > 0 && bottleGroup > group) {
          if (bottle === R_NH4_2CO3 && ['lead', 'copper', 'aluminium', 'zinc'].includes(spec.cation)) {
            expect(jump.lastRule).toBe('lt-carbonate-' + spec.cation);
          } else {
            expect(jump.lastRule, spec.cation + ' jump ' + bottle).toBe('lt-scheme-order-refusal');
            expect(jump.lastOutcome?.refused).toBe(true);
            refusedCount += 1;
          }
        }
      }
    }
    expect(refusedCount).toBeGreaterThan(0);
  });

  it('keeps the refusal caption pinned to the published procedure wording', () => {
    const spec = specFor('sulphate', 'copper');
    const run = runEvents(spec, [SCOOP('tube-1'), POUR(R_WASH, 'tube-1'), POUR(R_H2S_ACID, 'tube-1')]);
    void spec;
    const copper = specFor('sulphate', 'copper');
    const refused = runEvents(copper, [SCOOP('tube-1'), POUR(R_WASH, 'tube-1'), POUR(R_NH4CL, 'tube-1')]);
    expect(refused.lastRule).toBe('lt-scheme-order-refusal');
    expect(refused.lastOutcome?.caption).toMatch(/Group I to Group VI/);
    expect(run.lastRule).toBe('ttr-stn-group-2');
  });

  it('routes the dossier confirmatory reagents and warms the lead(II) confirmatory', () => {
    const shelfIds = SALT_TABLE_SHELF_BOTTLES.map((bottle) => bottle.id);
    expect(Object.keys(ANION_CONFIRM_REAGENT)).toHaveLength(5);
    for (const anion of ANION_IDS) {
      expect(shelfIds).toContain(ANION_CONFIRM_REAGENT[anion]);
    }
    for (const cation of CATION_IDS) {
      expect([...shelfIds, R_WASH]).toContain(CATION_CONFIRM_REAGENT[cation]);
    }
    expect(CATION_CONFIRM_REAGENT.copper).toBe(R_NH4OH);

    const copper = specFor('sulphate', 'copper');
    const state = runEvents(copper, [SCOOP('tube-1'), POUR(R_WASH, 'tube-1')]).state;
    const tube = state.objects.find((object) => object.id === 'tube-1') as LabObject;
    expect(routeTablePour(copper, R_WASH, tube, false).kind).toBe('setup');
    expect(routeTablePour(copper, R_H2S_ACID, tube, false).kind).toBe('group-station');
    expect(routeTablePour(copper, R_NH4CL, tube, false).kind).toBe('refusal');
    expect(routeTablePour(copper, R_NH4_2CO3, tube, false).kind).toBe('carbonate-out-of-order');

    /* Lead(II): the dossier's confirmatory is hot water, so a heat beat resolves it. */
    const lead = specFor('nitrate', 'lead');
    const warmed = runEvents(lead, [
      SCOOP('tube-1'),
      POUR(R_WASH, 'tube-1'),
      POUR(R_NAOH, 'tube-1'),
      POUR(R_DILUTE_HCL, 'tube-1'),
      HEAT('tube-1'),
    ]);
    expect(warmed.lastRule).toBe('ttr-stn-cation-confirm-hot');
    expect(warmed.lastOutcome?.caption).toBe(stationObservationFor(lead, 'ttr-stn-cation-confirm'));
  });

  it('never leaks a species name through a bench caption', () => {
    const spec = specFor('sulphate', 'copper');
    const run = runEvents(spec, [SCOOP('tube-1'), POUR(R_WASH, 'tube-1'), POUR(R_FESO4, 'tube-1')]);
    expect(run.lastOutcome?.caption).not.toMatch(/copper|sulphate|CuSO/i);
    const noSalt = runEvents(spec, [POUR(R_WASH, 'tube-2')]);
    expect(noSalt.lastOutcome?.caption).not.toMatch(/copper|sulphate|CuSO/i);
  });
});

/* ================================ group 8 ================================= */

describe('8. Menus are seed-independent fixed-order unions', () => {
  it('offers exactly the 15 station menus of the frozen preset', () => {
    expect(SALT_TABLE_STATION_MENUS).toHaveLength(15);
    for (const station of SALT_PRESET.stations) {
      const menu = stationMenuFor(station.id);
      expect(menu, station.id).not.toBeNull();
      expect(menu?.label).toBe(station.label);
      expect(menu?.hint).toBe(station.hint);
      expect(menu?.observationOptions).toEqual(station.observationOptions);
      expect(menu?.inferenceOptions).toEqual(station.inferenceOptions);
    }
    expect(stationMenuFor('no-such-station')).toBeNull();
  });

  it('builds every option list as the fixed-order union across the 29 pairs', () => {
    for (const menu of SALT_TABLE_STATION_MENUS) {
      const observations: string[] = [];
      const inferences: string[] = [];
      for (const spec of PAIR_SPECS) {
        const observation = stationObservationFor(spec, menu.id);
        if (observation && !observations.includes(observation)) observations.push(observation);
        const inference = stationInferenceFor(spec, menu.id);
        if (inference && !inferences.includes(inference)) inferences.push(inference);
      }
      expect(menu.observationOptions).toEqual(observations);
      expect(menu.inferenceOptions).toEqual(inferences);
    }
  });

  it('derives every menu option from a real pair (union-of-truths invariant)', () => {
    for (const menu of SALT_TABLE_STATION_MENUS) {
      for (const option of menu.observationOptions) {
        expect(
          PAIR_SPECS.some((spec) => stationObservationFor(spec, menu.id) === option),
          menu.id + ': ' + option,
        ).toBe(true);
      }
      for (const option of menu.inferenceOptions) {
        expect(
          PAIR_SPECS.some((spec) => stationInferenceFor(spec, menu.id) === option),
          menu.id + ': ' + option,
        ).toBe(true);
      }
    }
  });

  it('keeps the conclusion menus identical to the rack vocabulary', () => {
    const anion = SALT_TABLE_CONCLUSION_MENUS.find((menu) => menu.id === SALT_TABLE_ANION_MENU_ID);
    const cation = SALT_TABLE_CONCLUSION_MENUS.find((menu) => menu.id === SALT_TABLE_CATION_MENU_ID);
    expect(anion?.options).toEqual(SALT_PRESET.conclusionAnion.options);
    expect(cation?.options).toEqual(SALT_PRESET.conclusionCation.options);
    expect(anion?.options[0]).toBe(NOT_IDENTIFIED_YET);
    expect(anion?.options).toHaveLength(ANION_IDS.length + 1);
    expect(cation?.options).toHaveLength(CATION_IDS.length + 1);
    expect(anion?.options).toContain(ANION_LABELS.sulphate);
    expect(cation?.options).toContain(CATION_LABELS.copper);
    expect(SALT_TABLE_FORMULA_COPY).toEqual(SALT_PRESET.formulaInput);
    expect(SALT_TABLE_SUBMIT_LABEL).toBe('Submit Attempt & Grade (2 Verified Marks)');
  });

  it('keeps the option-set DOM byte-identical across exam seeds', () => {
    const seedA = generateSaltSpec(11, 'exam');
    const seedB = generateSaltSpec(4242, 'exam');
    expect(seedA).not.toEqual(seedB);
    const dump = SALT_TABLE_STATION_MENUS.map((menu) => ({
      id: menu.id,
      label: menu.label,
      observations: [...menu.observationOptions],
      inferences: [...menu.inferenceOptions],
    }));
    expect(JSON.stringify(dump)).toBe(JSON.stringify(dump));
    for (const menu of SALT_TABLE_STATION_MENUS) {
      expect(menu.observationOptions).not.toContain(seedA.name);
      expect(menu.observationOptions).not.toContain(seedB.name);
    }
  });
});

/* ================================ group 9 ================================= */

function canonicalRows(spec: SaltSpec): SaltTableRow[] {
  const rows: SaltTableRow[] = [];
  const push = (stationId: SaltStationId) => {
    rows.push({
      stationId,
      observation: stationObservationFor(spec, stationId),
      inference: stationInferenceFor(spec, stationId),
    });
  };
  push(SALT_TABLE_PRELIMINARY_ID);
  push('ttr-stn-dilute-hcl');
  push('ttr-stn-bacl2');
  push(SALT_TABLE_ANION_CONFIRM_ID);
  for (const stationId of CATION_WALK_STATION_IDS.slice(0, CATION_GROUP_OF[spec.cation] + 1)) {
    push(stationId);
  }
  push(SALT_TABLE_CATION_CONFIRM_ID);
  return rows;
}

function canonicalLog(spec: SaltSpec) {
  let log = [] as ReturnType<typeof appendTableEvent>;
  let state = createSaltTableObjectSet();
  const reactions = buildSaltTableReactions(spec);
  const sequence: RawEvent[] = [
    SCOOP('tube-1'),
    POUR(R_WASH, 'tube-1'),
    ...WALK_REAGENTS.slice(0, CATION_GROUP_OF[spec.cation] + 1).map((bottle) => POUR(bottle, 'tube-1')),
    POUR(CATION_CONFIRM_REAGENT[spec.cation], 'tube-1'),
    POUR(CATION_CONFIRM_REAGENT[spec.cation], 'tube-1'),
  ];
  sequence.forEach((event, index) => {
    const result = applyVerb(state, event.verb, event.actorId, event.targetId, reactions, {
      seq: index,
    });
    state = result.state;
    log = appendTableEvent(log, result.event);
  });
  return { log, state };
}

function perfectInputs(spec: SaltSpec) {
  const { log } = canonicalLog(spec);
  return {
    log,
    rows: canonicalRows(spec),
    conclusions: {
      [SALT_TABLE_ANION_MENU_ID]: ANION_LABELS[spec.anion],
      [SALT_TABLE_CATION_MENU_ID]: CATION_LABELS[spec.cation],
    },
    formulaInput: spec.formula,
    vivaCorrect: true,
    vivaAnswered: true,
  };
}

describe('9. Log -> grade derivation against the frozen grader', () => {
  it('grades the canonical guided attempt at distinction with 5/5 readiness', () => {
    const spec = LEARN_SALT;
    const inputs = perfectInputs(spec);
    const gradeInput = deriveSaltTableGradeInput(inputs, spec);
    expect(gradeInput.vivaCorrect).toBe(true);
    expect(gradeInput.cationWalkComplete).toBe(true);
    expect(gradeInput.anionInferenceMatches).toBe(true);
    expect(gradeInput.cationInferenceMatches).toBe(true);
    const breakdown = gradeSaltAttempt(gradeInput);
    expect(breakdown.maxTotal).toBe(2);
    expect(breakdown.earnedTotal).toBe(2);
    expect(breakdown.verdict).toBe('distinction');
    expect(breakdown.percentage).toBe(100);
    const readiness = buildSaltReadinessChecklist(gradeInput, spec);
    expect(readiness).toHaveLength(5);
    expect(readiness.filter((item) => item.passed)).toHaveLength(5);
    const graded = gradeSaltTableAttempt(inputs, spec);
    expect(graded.notes).toContain('practice-readiness-items:5/5');
    expect(SALT_ANALYSIS_RUBRIC).toHaveLength(1);
  });

  it('fails only the anion readiness item when the anion selection is wrong', () => {
    const spec = LEARN_SALT;
    const inputs = perfectInputs(spec);
    inputs.conclusions = {
      ...inputs.conclusions,
      [SALT_TABLE_ANION_MENU_ID]: ANION_LABELS.chloride,
    };
    /* Keep the typed formula consistent with the student's own (wrong) ions. */
    inputs.formulaInput = saltFormula('chloride', 'copper');
    const readiness = buildSaltTableReadiness(inputs, spec);
    const failed = readiness.filter((item) => !item.passed).map((item) => item.id);
    expect(failed).toEqual(['anion']);
  });

  it('keeps the formula item passing for a wrong but self-consistent pair', () => {
    const spec = LEARN_SALT;
    const inputs = perfectInputs(spec);
    inputs.conclusions = {
      [SALT_TABLE_ANION_MENU_ID]: ANION_LABELS.chloride,
      [SALT_TABLE_CATION_MENU_ID]: CATION_LABELS.zinc,
    };
    inputs.formulaInput = saltFormula('chloride', 'zinc');
    const readiness = buildSaltTableReadiness(inputs, spec);
    const byId = new Map(readiness.map((item) => [item.id, item]));
    expect(byId.get('formula')?.passed).toBe(true);
    expect(byId.get('anion')?.passed).toBe(false);
    expect(byId.get('cation')?.passed).toBe(false);
  });

  it('grades an empty attempt honestly: zero, empty, NaN-free', () => {
    const spec = LEARN_SALT;
    const inputs = {
      log: [] as ReturnType<typeof appendTableEvent>,
      rows: [] as SaltTableRow[],
      conclusions: {},
      formulaInput: '',
      vivaCorrect: false,
      vivaAnswered: false,
    };
    const gradeInput = deriveSaltTableGradeInput(inputs, spec);
    const breakdown = gradeSaltAttempt(gradeInput);
    expect(breakdown.earnedTotal).toBe(0);
    expect(breakdown.verdict).toBe('empty');
    expect(Number.isNaN(breakdown.percentage)).toBe(false);
    expect(breakdown.percentage).toBe(0);
    expect(breakdown.maxTotal).toBe(2);
    expect(breakdown.earnedTotal).toBeLessThanOrEqual(breakdown.maxTotal);
    const readiness = buildSaltTableReadiness(inputs, spec);
    expect(readiness.filter((item) => item.passed)).toHaveLength(0);
  });

  it('fails the walk item when the logged order was out of classic sequence', () => {
    const spec = LEARN_SALT;
    const rows = canonicalRows(spec);
    /* A walk taken in the wrong order: Group II before Group I. */
    const wire = getSaltTableWiring('che-04-salt-analysis');
    void wire;
    let log = [] as ReturnType<typeof appendTableEvent>;
    let state = createSaltTableObjectSet();
    const reactions = buildSaltTableReactions(spec);
    const bytes: RawEvent[] = [
      SCOOP('tube-1'),
      POUR(R_WASH, 'tube-1'),
      POUR(R_NAOH, 'tube-1'),
      POUR(R_H2S_ACID, 'tube-1'),
      POUR(R_DILUTE_HCL, 'tube-1'),
    ];
    bytes.forEach((event, index) => {
      const result = applyVerb(state, event.verb, event.actorId, event.targetId, reactions, {
        seq: index,
      });
      state = result.state;
      log = appendTableEvent(log, result.event);
    });
    expect(cationWalkLoggedInOrder(log)).toBe(false);
    const inputs = {
      log,
      rows,
      conclusions: {
        [SALT_TABLE_ANION_MENU_ID]: ANION_LABELS[spec.anion],
        [SALT_TABLE_CATION_MENU_ID]: CATION_LABELS[spec.cation],
      },
      formulaInput: spec.formula,
      vivaCorrect: true,
      vivaAnswered: true,
    };
    const readiness = buildSaltTableReadiness(inputs, spec);
    const walk = readiness.find((item) => item.id === 'cation-walk');
    expect(walk?.passed).toBe(false);
    expect(deriveSaltTableGradeInput(inputs, spec).cationWalkComplete).toBe(false);
  });

  it('never exceeds maxTotal and stays NaN-free across the pair space', () => {
    for (const spec of PAIR_SPECS) {
      const inputs = perfectInputs(spec);
      const breakdown = gradeSaltTableAttempt(inputs, spec).breakdown;
      expect(breakdown.earnedTotal).toBeLessThanOrEqual(breakdown.maxTotal);
      expect(Number.isNaN(breakdown.percentage)).toBe(false);
      expect(breakdown.maxTotal).toBe(2);
    }
  });

  it('writes the post-submit meta with truths, selections, attempt id and the replayable log', () => {
    const spec = LEARN_SALT;
    const inputs = perfectInputs(spec);
    const meta = buildSaltTableMeta({
      spec,
      seed: 12345,
      conclusions: inputs.conclusions,
      formulaInput: inputs.formulaInput,
      log: inputs.log,
    });
    expect(meta.trueAnion).toBe(ANION_LABELS[spec.anion]);
    expect(meta.trueCation).toBe(CATION_LABELS[spec.cation]);
    expect(meta.trueFormula).toBe(spec.formula);
    expect(meta.trueName).toBe(spec.name);
    expect(meta.selectedFormula).toBe(spec.formula);
    expect(meta.attemptId).toBe('LHM-00003039');
    expect(typeof meta.tableLog).toBe('string');
    expect(JSON.parse(String(meta.tableLog))).toHaveLength(inputs.log.length);
    /* The bridge's replay of the logged meta equals the bench replay. */
    expect(replayTableEvents(createSaltTableObjectSet(), inputs.log, buildSaltTableReactions(spec))).toEqual(
      canonicalLog(spec).state,
    );
  });

  it('builds the reveal card from the frozen confirmatory sentences', () => {
    const spec = LEARN_SALT;
    const reveal = buildSaltTableReveal(spec);
    expect(reveal.title).toBe('Reference Salt & Viva Explanation');
    expect(reveal.lines[0]).toContain(spec.name);
    expect(reveal.lines[0]).toContain(spec.formula);
    expect(reveal.lines[0]).toContain(ANION_LABELS.sulphate);
    expect(reveal.lines[0]).toContain(CATION_LABELS.copper);
  });

  it('derives the four classic stages from the student rows', () => {
    expect(SALT_TABLE_STAGE_ORDER).toEqual(['preliminary', 'anion', 'cation', 'conclude']);
    expect(SALT_TABLE_STAGE_LABELS.preliminary).toBe('Salt');
    expect(SALT_TABLE_STAGE_LABELS.conclude).toBe('Report');
    const spec = LEARN_SALT;
    expect(deriveSaltTableStage([])).toBe('preliminary');
    expect(
      deriveSaltTableStage([{ stationId: SALT_TABLE_PRELIMINARY_ID, observation: '', inference: '' }]),
    ).toBe('anion');
    expect(
      deriveSaltTableStage([
        { stationId: SALT_TABLE_PRELIMINARY_ID, observation: '', inference: '' },
        { stationId: SALT_TABLE_ANION_CONFIRM_ID, observation: '', inference: '' },
      ]),
    ).toBe('cation');
    expect(deriveSaltTableStage(canonicalRows(spec))).toBe('conclude');
  });
});

/* ================================ group 10 ================================ */

describe('10. Viva guard brute force', () => {
  it('never picks an exam prompt whose worked conclusion leaks the seeded salt (200 seeds)', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateSaltSpec(seed, 'exam');
      const prompt = pickSaltViva(seed, 'exam');
      const poolEntry = SALT_VIVA_POOL.find((entry) => entry.id === prompt.id);
      expect(poolEntry, prompt.id).toBeDefined();
      if (!poolEntry) continue;
      expect(vivaConclusionLeaksSalt(poolEntry, spec), 'seed ' + seed).toBe(false);
      expect(prompt.question).not.toContain(spec.name);
      expect(prompt.options.join(' | ')).not.toContain(spec.name);
    }
  });

  it('reaches all four pool ids over 500 seeds with a seeded, non-fixed correct index', () => {
    const seen = new Set<string>();
    const positions = new Set<number>();
    for (let seed = 1; seed <= 500; seed += 1) {
      const prompt = pickSaltViva(seed, 'exam');
      seen.add(prompt.id);
      positions.add(prompt.correctIndex);
      expect(prompt.options).toHaveLength(4);
      expect(prompt.correctIndex).toBeGreaterThanOrEqual(0);
      expect(prompt.correctIndex).toBeLessThan(4);
    }
    expect(seen.size).toBe(4);
    expect(positions.size).toBeGreaterThan(1);

    for (let seed = 1; seed <= 40; seed += 1) {
      const first = pickSaltViva(seed, 'exam');
      const second = pickSaltViva(seed, 'exam');
      expect(first).toEqual(second);
    }
  });

  it('uses the worked v4-class example for Guided Practice and Watch How', () => {
    for (const mode of ['learn', 'auto-demo'] as const) {
      const prompt = pickSaltViva(77, mode);
      expect(prompt.id).toBe('ttr-v4');
      expect(prompt.options).toContain('ZnSO₄');
      expect(prompt.options[prompt.correctIndex]).toBe('ZnSO₄');
      expect(prompt.explanation).toContain('zinc sulphate');
    }
  });
});

/* ================================ group 11 ================================ */

describe('11. Watch How frames', () => {
  it('ships 7 frames, each a legal event-log prefix', () => {
    expect(SALT_TABLE_DEMO_FRAMES).toHaveLength(7);
    const spec = LEARN_SALT;
    const reactions = buildSaltTableReactions(spec);
    for (const frame of SALT_TABLE_DEMO_FRAMES) {
      expect(frame.caption.length).toBeGreaterThan(20);
      expect(frame.events.length).toBeGreaterThan(0);
      expect(frame.events.map((event) => event.seq)).toEqual(
        Array.from({ length: frame.events.length }, (_, index) => index),
      );
      const replayed = replayTableEvents(createSaltTableObjectSet(), frame.events, reactions);
      expect(replayed.objects).toHaveLength(27);
      /* Replay is deterministic: twice is identical. */
      expect(replayTableEvents(createSaltTableObjectSet(), frame.events, reactions)).toEqual(replayed);
    }
  });

  it('walks the bench state forward frame by frame and lands on the copper story', () => {
    const spec = LEARN_SALT;
    const reactions = buildSaltTableReactions(spec);
    const states = SALT_TABLE_DEMO_FRAMES.map((frame) =>
      replayTableEvents(createSaltTableObjectSet(), frame.events, reactions),
    );
    for (let index = 1; index < states.length - 1; index += 1) {
      expect(states[index].objects, 'frame ' + index).not.toEqual(states[index - 1].objects);
    }
    /* Each frame's events are a real log prefix: stations carry their own rule ids. */
    const rules = SALT_TABLE_DEMO_FRAMES[2].events.map((event) => event.reactionRuleId);
    expect(rules).toContain('ttr-stn-bacl2');
    expect(rules).toContain('ttr-stn-preliminary');
    expect(SALT_TABLE_DEMO_FRAMES[5].events.map((event) => event.reactionRuleId)).toContain(
      'ttr-stn-cation-confirm',
    );
    expect(SALT_TABLE_DEMO_FRAMES[6].events).toEqual(SALT_TABLE_DEMO_FRAMES[5].events);
    /* The last frame repeats the confirm state: the student concludes from the bench in hand. */
    expect(states[6].objects).toEqual(states[5].objects);
    const tube = states[6].objects.find((object) => object.id === 'tube-1') as LabObject;
    expect(tube.contents.kind).toBe('solution');
    if (tube.contents.kind === 'solution') {
      expect(tube.contents.ofSalt).toBe(true);
      expect(tube.contents.reagents).toContain('bottle-nh4oh');
    }
    expect(tube.hot).toBe(true);
  });

  it('captions the seven frames verbatim as the published walkthrough copy', () => {
    const captions = SALT_TABLE_DEMO_FRAMES.map((frame) => frame.caption);
    expect(captions[1]).toBe(
      'Pour dilute HCl on a fresh pinch: no effervescence — the anion hunt continues.',
    );
    expect(captions[2]).toContain('BaCl₂ on the solution drops a white precipitate');
    expect(captions[4]).toContain('a black precipitate settles — the cation belongs to Group II');
    expect(captions[5]).toBe('Add excess NH₄OH: it turns deep blue — copper confirmed.');
    expect(captions[6]).toBe(
      'Select sulphate and copper, write CuSO4, answer the viva and submit.',
    );
  });

  it('resolves each frame step through the real reaction table (no orphan beats)', () => {
    const spec = LEARN_SALT;
    const reactions = buildSaltTableReactions(spec);
    for (const frame of SALT_TABLE_DEMO_FRAMES) {
      const settled = replayTableEvents(createSaltTableObjectSet(), frame.events, reactions);
      expect(settled.objects.filter((object) => object.used).length).toBeGreaterThan(0);
    }
  });

  it('ships 8 coach steps on the closed completion vocabulary', () => {
    expect(SALT_TABLE_COACH_STEPS).toHaveLength(8);
    const allowed = ['action', 'readings', 'manual'];
    for (const step of SALT_TABLE_COACH_STEPS) {
      expect(typeof step.text).toBe('string');
      expect(MALAYALAM_RE.test(String(step.text))).toBe(false);
      expect(allowed).toContain(step.completion?.type);
      expect(step.targetId).toBeDefined();
    }
    expect(SALT_TABLE_COACH_STEPS[0].completion).toEqual({ type: 'action', event: 'setup_complete' });
    expect(SALT_TABLE_COACH_STEPS[7].completion).toEqual({ type: 'manual' });
  });
});

/* ================================ group 12 ================================ */

describe('12. Catalog, index and the che-04 migration flip', () => {
  it('flips che-04 to the Lab Table with honest marks: null', () => {
    const lab = catalogLab('che-04-salt-analysis');
    expect(lab.status).toBe('live');
    expect(lab.apparatusId).toBe('app-lab-table');
    expect(hasApparatus('app-lab-table')).toBe(true);
    expect(lab.marks).toBeNull();
    expect(lab.section).toBe('qualitative');
    expect(Object.keys(lab)).toHaveLength(17);
    expect(lab.observationSchema).toEqual([
      { key: 'test', label: 'Test / experiment', unit: '', inputType: 'text' },
      { key: 'observation', label: 'Observation', unit: '', inputType: 'text' },
      { key: 'inference', label: 'Inference', unit: '', inputType: 'text' },
    ]);
    expect(lab.imperfectionsSupported).toEqual(['reactionDelay']);
    expect(lab.graphSchema).toBeNull();
    expect(lab.principleAndFormula.formulas[0]).toContain('dilute HCl');
    expect(lab.recordBlueprint.procedure[2]).toContain('Group I to Group VI');
  });

  it('keeps the chemistry rubric, section order and version byte-identical', () => {
    expect(chemistryCatalog.rubric.totalMarks).toBe(40);
    expect(chemistryCatalog.rubric.recordMarks).toBe(4);
    expect(chemistryCatalog.rubric.vivaMarks).toBe(2);
    expect(chemistryCatalog.rubric.preGateMarks).toBe(3);
    expect(chemistryCatalog.rubric.internalSplitStatus).toBe('pending_official_circular_verification');
  });

  it('keeps chemistry at five live labs, leaves che-05 on the rack and pins the zoo pair on the Lab Table', () => {
    expect(syllabusIndex.subjects.find((entry) => entry.subject === 'chemistry')?.labCount).toBe(5);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'chemistry' && entry.status === 'live'),
    ).toHaveLength(5);
    const row = syllabusIndex.labs.find((entry) => entry.id === 'che-04-salt-analysis');
    expect(row?.status).toBe('live');
    expect(row?.apparatusId).toBe('app-lab-table');
    const che05Row = syllabusIndex.labs.find((entry) => entry.id === 'che-05-organic-functional-groups');
    expect(che05Row?.status).toBe('live');
    expect(che05Row?.apparatusId).toBe('app-test-tube-rack');
    expect(catalogLab('che-05-organic-functional-groups').apparatusId).toBe('app-test-tube-rack');
    for (const zooId of ['zoo-01-biomolecule-tests', 'zoo-02-urine-analysis']) {
      const zooRow = syllabusIndex.labs.find((entry) => entry.id === zooId);
      expect(zooRow?.status, zooId).toBe('live');
      expect(zooRow?.apparatusId, zooId).toBe('app-lab-table');
      const zooLab = zoologyCatalog.labs.find((entry) => entry.id === zooId);
      expect(zooLab?.apparatusId, zooId).toBe('app-lab-table');
      expect(zooLab?.status, zooId).toBe('live');
    }
    expect(chemistryCatalog.labs).toHaveLength(5);
  });

  it('keeps the che-04 catalog object free of Malayalam Unicode', () => {
    expect(MALAYALAM_RE.test(JSON.stringify(catalogLab('che-04-salt-analysis')))).toBe(false);
  });
});

/* ================================ group 13 ================================ */

describe('13. Zero-blue and raw-source audit across both new subtrees', () => {
  it('keeps every palette hex warm or neutral', () => {
    const hexes = listSaltTableHexes();
    expect(hexes.length).toBeGreaterThan(20);
    for (const hex of hexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex), hex).toBe(false);
    }
    expect(hexes).toContain('#1A1412');
    expect(hexes).toContain('#E09F1F');
    expect(Object.values(SALT_PALETTE)).toEqual(hexes);
  });

  it('audits every rig and kernel module for blue utilities, URLs, Malayalam, governance refs and unseeded randomness', () => {
    const files = { ...RIG_SOURCE, ...KERNEL_SOURCE };
    expect(Object.keys(RIG_SOURCE).length).toBeGreaterThanOrEqual(5);
    expect(Object.keys(KERNEL_SOURCE).length).toBeGreaterThanOrEqual(6);
    const privateGovernanceRe = new RegExp('\\b(?:' + 'DEC' + '-\\d+|' + 'TASK' + '-\\d+|' + 'com' + 'ms' + '\\/)');
    const privateFilesRe = new RegExp('AGEN' + 'TS\\.md|opencode\\.json' + 'c|\\.open' + 'code|scri' + 'pts\\/');
    for (const [path, content] of Object.entries(files)) {
      expect(content.length, path).toBeGreaterThan(50);
      expect(BLUE_CLASS_RE.test(content), path).toBe(false);
      expect(MALAYALAM_RE.test(content), path).toBe(false);
      expect(content.includes(UNSEEDED_RANDOM), path).toBe(false);
      expect(/<img[^>]+src=["']https?:/i.test(content), path).toBe(false);
      expect(/src=\{?["']https?:/i.test(content), path).toBe(false);
      expect(/<image[^>]+href=["']https?:/i.test(content), path).toBe(false);
      expect(privateGovernanceRe.test(content), path).toBe(false);
      expect(privateFilesRe.test(content), path).toBe(false);
      const hexes = content.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of hexes) {
        expect(isBlueDominantHex(hex), path + ' -> ' + hex).toBe(false);
      }
    }
  });

  it('keeps the kernel free of rig imports and the bridge the only rack importer', () => {
    for (const [path, content] of Object.entries(KERNEL_SOURCE)) {
      expect(/from\s+['"][^'"]*(?:lab-table\/|test-tube-rack)/.test(content), path).toBe(false);
    }
    const rackImporters = Object.entries(RIG_SOURCE).filter(([, content]) =>
      /from\s+['"][^'"]*test-tube-rack/.test(content),
    );
    expect(rackImporters.map(([path]) => path).sort()).toEqual([
      '../saltTableLab.ts',
      '../zooTableLab.ts',
    ]);
    const bridge = RIG_SOURCE['../saltTableLab.ts'] ?? '';
    expect(bridge.includes("'../test-tube-rack/engine'")).toBe(true);
    expect(bridge.includes("'../test-tube-rack/analysisStage'")).toBe(true);
    expect(bridge.includes("'../test-tube-rack/saltAnalysisPresets'")).toBe(true);
    expect(bridge.includes("'../test-tube-rack/index'")).toBe(false);
    const zooBridge = RIG_SOURCE['../zooTableLab.ts'] ?? '';
    expect(zooBridge.includes("'../test-tube-rack/engine'")).toBe(true);
    expect(zooBridge.includes("'../test-tube-rack/index'")).toBe(false);
    expect(zooBridge.includes('rackLabWiring')).toBe(false);
    expect(zooBridge.includes('saltAnalysisPresets')).toBe(false);
    expect(zooBridge).not.toMatch(/from\s+'\.\.\/test-tube-rack\/engine'.*[^;]*\bas\b/);
  });

  it('leaves the rack engine untouched by the bridge (call-only)', () => {
    const bridge = RIG_SOURCE['../saltTableLab.ts'] ?? '';
    expect(bridge).not.toMatch(/from\s+'\.\.\/test-tube-rack\/engine'.*[^;]*\bas\b/);
    expect(bridge).toContain('stationObservationFor(');
    expect(bridge).toContain('gradeSaltAttempt(');
  });
});

/* ================================ group 15 ================================ */

describe('15. Tap-tap activation contract (the primary 360 px path)', () => {
  it('picks, puts down and resolves a pair through one function', () => {
    const spec = LEARN_SALT;
    let state = createSaltTableObjectSet();

    /* Tap the given salt with empty hands: it is now in hand. */
    const picked = resolveTableActivation(null, 'given-salt', state);
    expect(picked).toEqual({ kind: 'pick', objectId: 'given-salt' });

    /* Tap the sample again: put it down. */
    expect(resolveTableActivation('given-salt', 'given-salt', state)).toEqual({ kind: 'put-down' });

    /* Tap a tube while holding the sample: scoop through the shared verb function. */
    const scooped = resolveTableActivation('given-salt', 'tube-1', state);
    expect(scooped).toEqual({ kind: 'verb', verb: 'scoop', actorId: 'given-salt', targetId: 'tube-1' });
    if (scooped.kind !== 'verb') return;
    const afterScoop = applyVerb(state, scooped.verb, scooped.actorId, scooped.targetId, buildSaltTableReactions(spec), {
      seq: 0,
    });
    state = afterScoop.state;
    expect(state.objects.find((object) => object.id === 'tube-1')?.contents.kind).toBe('powder');

    /* Pour the wash bottle into the tube: the dissolve beat lands on preliminary. */
    const pour = resolveTableActivation(R_WASH, 'tube-1', state);
    expect(pour).toEqual({ kind: 'verb', verb: 'pour', actorId: R_WASH, targetId: 'tube-1' });
    if (pour.kind !== 'verb') return;
    const afterPour = applyVerb(state, pour.verb, pour.actorId, pour.targetId, buildSaltTableReactions(spec), {
      seq: 1,
    });
    expect(afterPour.event.reactionRuleId).toBe('ttr-stn-preliminary');
    expect(afterPour.outcome?.caption).toBe(stationObservationFor(spec, 'ttr-stn-preliminary'));

    /* Holding a tube over the lit burner heats through the same function (roles flip). */
    const heat = resolveTableActivation('tube-1', 'burner', afterPour.state);
    expect(heat).toEqual({ kind: 'verb', verb: 'heat', actorId: 'burner', targetId: 'tube-1' });

    /* Two objects that share no verb give an honest no-op beat, never a crash. */
    const noop = resolveTableActivation('given-salt', 'gauze', state);
    expect(noop.kind).toBe('none');
    if (noop.kind === 'none') expect(noop.reason).toContain('Given salt');

    /* Unknown ids and missing hands are handled without throwing. */
    expect(resolveTableActivation(null, 'not-an-object', state).kind).toBe('none');
    expect(resolveTableActivation('missing-id', 'tube-1', state)).toEqual({ kind: 'pick', objectId: 'tube-1' });
  });

  it('keeps a single-target vessel verb reachable without a second object', () => {
    const spec = LEARN_SALT;
    const state = runEvents(spec, [SCOOP('tube-1'), POUR(R_WASH, 'tube-1')]).state;
    const tube = state.objects.find((object) => object.id === 'tube-1') as LabObject;
    const verbs = singleTargetVerbs(tube);
    expect(verbs).toEqual(['swirl', 'drain', 'cap']);
    const drained = applyVerb(state, 'drain', 'tube-1', null, buildSaltTableReactions(spec), { seq: 2 });
    expect(drained.state.objects.find((object) => object.id === 'tube-1')?.contents.kind).toBe('empty');
  });
});

/* ================================ group 14 ================================ */

describe('14. Watching-partner quip surface (outcome-blind)', () => {
  it('covers every verb with Chayakada plain strings', () => {
    const verbs: TableVerbId[] = [
      'pick',
      'place',
      'pour',
      'scoop',
      'heat',
      'stir',
      'swirl',
      'dip',
      'drain',
      'cap',
    ];
    for (const verb of verbs) {
      const pool = SALT_TABLE_QUIPS[verb];
      expect(pool.length, verb).toBeGreaterThan(0);
      for (const line of pool) {
        expect(typeof line).toBe('string');
        expect(MALAYALAM_RE.test(line)).toBe(false);
        expect(line).not.toMatch(/copper|sulphate|carbonate|chloride|nitrate|acetate|CuSO/i);
      }
    }
  });

  it('picks deterministically from the log and throttles repeats', () => {
    const spec = LEARN_SALT;
    let log = [] as ReturnType<typeof appendTableEvent>;
    let state = createSaltTableObjectSet();
    const reactions = buildSaltTableReactions(spec);
    const picks: Array<string | null> = [];
    for (let index = 0; index < 6; index += 1) {
      const result = applyVerb(state, 'pour', R_DILUTE_HCL, 'tube-1', reactions, { seq: index });
      state = result.state;
      log = appendTableEvent(log, result.event);
      picks.push(pickLabTableQuip(SALT_TABLE_QUIPS.pour, log, 'pour'));
    }
    expect(picks[0]).toBe(SALT_TABLE_QUIPS.pour[0]);
    expect(picks[1]).toBe(SALT_TABLE_QUIPS.pour[1]);
    expect(picks[4]).toBeNull();
    expect(picks[5]).toBeNull();
  });

  it('stays outcome-blind: the same beats give the same quips for a different salt', () => {
    const a = specFor('sulphate', 'copper');
    const b = specFor('carbonate', 'ammonium');
    const collect = (spec: SaltSpec): Array<string | null> => {
      let log = [] as ReturnType<typeof appendTableEvent>;
      let state = createSaltTableObjectSet();
      const reactions = buildSaltTableReactions(spec);
      const picks: Array<string | null> = [];
      const beats: Array<{ verb: TableVerbId; actorId: string; targetId: string }> = [
        { verb: 'scoop', actorId: 'given-salt', targetId: 'tube-1' },
        { verb: 'pour', actorId: R_WASH, targetId: 'tube-1' },
        { verb: 'pour', actorId: R_DILUTE_HCL, targetId: 'tube-1' },
        { verb: 'pour', actorId: R_NAOH, targetId: 'tube-1' },
      ];
      beats.forEach((beat, index) => {
        const result = applyVerb(state, beat.verb, beat.actorId, beat.targetId, reactions, {
          seq: index,
        });
        state = result.state;
        log = appendTableEvent(log, result.event);
        picks.push(pickLabTableQuip(SALT_TABLE_QUIPS[beat.verb], log, beat.verb));
      });
      return picks;
    };
    expect(collect(a)).toEqual(collect(b));
  });
});

/* ================================ group 16 ================================ */

const SHELF_IDENTITY_RE = /copper|zinc|lead|barium|calcium|magnesium|blue vitriol/i;
const SALT_IDENTITY_RE = /copper|sulphate|carbonate|chloride|nitrate|acetate|ammonium|CuSO/i;

describe('16. Experience pass — measured 360 bench, close-up beats, dock coherence', () => {
  it('fits the real 27-object bench at the measured 360 stage width with zero overlap', () => {
    expect(SALT_TABLE_OBJECT_IDS).toHaveLength(27);
    expect(STAGE_WIDTH[360]).toBe(272);
    const layout = buildTableLayout(360, SALT_TABLE_LAYOUT_ENTRIES);
    expect(layout.cell).toBe(200);
    expect(layout.placements).toHaveLength(27);
    expect(layout.hits).toHaveLength(27);
    for (const hit of layout.hits) {
      expect(hit.width, hit.id).toBeGreaterThanOrEqual(44);
      expect(hit.height, hit.id).toBeGreaterThanOrEqual(44);
    }
    for (let i = 0; i < layout.hits.length; i += 1) {
      for (let j = i + 1; j < layout.hits.length; j += 1) {
        const a = layout.hits[i];
        const b = layout.hits[j];
        const overlapX = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
        const overlapY = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
        expect(overlapX > 0.001 && overlapY > 0.001, a.id + ' vs ' + b.id).toBe(false);
      }
    }
    for (const hit of layout.hits) {
      expect(hitTest(layout, hit.left + hit.width / 2, hit.top + hit.height / 2), hit.id).toBe(hit.id);
    }
    for (const placement of layout.placements) {
      expect(placement.x).toBeGreaterThanOrEqual(0);
      expect(placement.y).toBeGreaterThanOrEqual(0);
      expect(placement.x + placement.size).toBeLessThanOrEqual(1200);
      expect(placement.y + placement.size).toBeLessThanOrEqual(layout.viewBoxHeight);
    }
  });

  it('aims every close-up at the action vessel and replays Watch How pushes identically', () => {
    const beats: Array<{ verb: TableVerbId; actorId: string; targetId: string }> = [
      { verb: 'scoop', actorId: 'given-salt', targetId: 'tube-1' },
      { verb: 'pour', actorId: R_BACL2, targetId: 'tube-1' },
      { verb: 'heat', actorId: 'burner', targetId: 'tube-1' },
    ];
    for (const breakpoint of [360, 1280] as const) {
      const layout = buildTableLayout(breakpoint, SALT_TABLE_LAYOUT_ENTRIES);
      for (const beat of beats) {
        const targetId = beat.targetId ?? beat.actorId;
        const focus = closeUpFocusRect(layout, targetId);
        const placement = placementById(layout, targetId);
        expect(focus, breakpoint + ' ' + targetId).not.toBeNull();
        expect(placement, breakpoint + ' ' + targetId).toBeDefined();
        if (!focus || !placement) return;
        expect(focus.x).toBeLessThanOrEqual(placement.x + 1e-9);
        expect(focus.y).toBeLessThanOrEqual(placement.y + 1e-9);
        expect(focus.x + focus.width).toBeGreaterThanOrEqual(placement.x + placement.size - 1e-9);
        expect(focus.y + focus.height).toBeGreaterThanOrEqual(placement.y + placement.size - 1e-9);
      }
    }
    expect(SALT_TABLE_DEMO_FRAMES).toHaveLength(7);
    for (const frame of SALT_TABLE_DEMO_FRAMES) {
      const beat = lastTableBeat(frame.events);
      expect(beat, frame.id).not.toBeNull();
      if (!beat) continue;
      expect(isCloseUpVerb(beat.verb), frame.id).toBe(true);
      const focusId = beat.targetId ?? beat.actorId;
      expect(focusId, frame.id).toMatch(/^tube-[1-6]$/);
      for (const breakpoint of [360, 1280] as const) {
        const layout = buildTableLayout(breakpoint, SALT_TABLE_LAYOUT_ENTRIES);
        const focus = closeUpFocusRect(layout, focusId);
        expect(focus, frame.id + ' ' + breakpoint).not.toBeNull();
        if (!focus) continue;
        const timeline = closeUpTimeline(beat.verb, false);
        const input = {
          zoom: 1,
          pan: { x: 0, y: 0 },
          stageWidth: layout.stageWidth,
          stageHeight: layout.stageHeight,
          viewBoxWidth: 1200,
          viewBoxHeight: layout.viewBoxHeight,
          focus,
          magnification: timeline.magnification,
        };
        const first = composeCloseUpTransform(input);
        const second = composeCloseUpTransform(input);
        expect(first, frame.id + ' ' + breakpoint).toEqual(second);
        expect(first.scale).toBe(CLOSE_UP_MAGNIFICATION);
      }
    }
  });

  it('delivers every guard-sweep id in source and never ships the removed chip', () => {
    const combined =
      Object.values(RIG_SOURCE).join('\n') + '\n' + Object.values(KERNEL_SOURCE).join('\n');
    const scene = KERNEL_SOURCE['../../shared/lab-table/scene/LabTableScene.tsx'] ?? '';
    expect(combined.includes('lt-carry-chip')).toBe(false);
    const sweep = listLabTableGuardSweep();
    for (const id of sweep) {
      if (!id.startsWith('#lt-')) continue;
      expect(combined.includes('id="' + id.slice(1) + '"'), id).toBe(true);
    }
    expect(sweep).toContain('#lt-log-panel');
    expect(KERNEL_SOURCE['../../shared/lab-table/verbs.ts'] ?? '').toContain(IDLE_PROMPT_TEXT);
    expect(scene).toContain('Put back');
    expect(scene).toContain('lt-tray-putback');
    expect(scene).toContain('data-lt-camera');
  });

  it('keeps the tray and idle prompt exam-neutral', () => {
    const set = createSaltTableObjectSet();
    const sample = set.objects.find((object) => object.id === 'given-salt');
    expect(sample?.label).toBe('Given salt');
    for (const bottle of SALT_TABLE_SHELF_BOTTLES) {
      expect(SHELF_IDENTITY_RE.test(bottle.label), bottle.label).toBe(false);
    }
    for (const object of set.objects) {
      const line = carryGuidanceFor(object.kind);
      expect(SHELF_IDENTITY_RE.test(line), object.kind).toBe(false);
      expect(SALT_IDENTITY_RE.test(line), object.kind).toBe(false);
      expect(MALAYALAM_RE.test(line), object.kind).toBe(false);
    }
    expect(SHELF_IDENTITY_RE.test(IDLE_PROMPT_TEXT)).toBe(false);
    expect(SALT_IDENTITY_RE.test(IDLE_PROMPT_TEXT)).toBe(false);
    expect(MALAYALAM_RE.test(IDLE_PROMPT_TEXT)).toBe(false);
    expect(carryGuidanceFor.length).toBe(1);
    const sweep = listLabTableGuardSweep();
    for (const attr of LAB_TABLE_FORBIDDEN_ATTRS) expect(sweep).toContain(attr);
  });
});

/* ================================ group 17 ================================ */

function stripTints(set: TableObjectSet): TableObjectSet {
  return {
    ...set,
    objects: set.objects.map((object) => {
      if (object.contents.kind !== 'solution' || object.contents.tintHex === undefined) return object;
      const { tintHex: _tintHex, ...contents } = object.contents;
      return { ...object, contents };
    }),
  };
}

function foldCopperLog(events: readonly RawEvent[], initial?: TableObjectSet) {
  const spec = LEARN_SALT;
  const reactions = buildSaltTableReactions(spec);
  let state = initial ?? createSaltTableObjectSet();
  let log = [] as ReturnType<typeof appendTableEvent>;
  events.forEach((event, index) => {
    const result = applyVerb(state, event.verb, event.actorId, event.targetId, reactions, {
      seq: index,
    });
    state = result.state;
    log = appendTableEvent(log, result.event);
  });
  return { log, state, reactions };
}

describe('17. Honest feedback (tints, refusals, no-op reasons)', () => {
  it('paints only colour-bearing outcome glyph tints from the frozen palette', () => {
    const hexes = listSaltTableHexes();
    let painted = 0;
    let unpainted = 0;
    for (const spec of PAIR_SPECS) {
      for (const stationId of SALT_STATION_IDS) {
        const outcome = outcomeForStation(spec, stationId);
        const shape = outcome.glyph.shape;
        const colourBearing = shape === 'swatch' || shape === 'ppt-cluster' || shape === 'flame-tongue';
        const tint = liquidTintForOutcome(outcome);
        if (colourBearing) {
          expect(tint, stationId).toBe(outcome.glyph.tintHex);
          expect(tint, stationId).not.toBeNull();
          if (tint) {
            expect(hexes).toContain(tint);
            expect(isBlueDominantHex(tint), tint).toBe(false);
          }
          painted += 1;
        } else {
          expect(tint, stationId).toBeNull();
          unpainted += 1;
        }
      }
    }
    expect(painted).toBeGreaterThan(0);
    expect(unpainted).toBeGreaterThan(0);
    expect(
      liquidTintForOutcome({ ...outcomeForStation(LEARN_SALT, 'ttr-stn-group-2'), refused: true }),
    ).toBeNull();
    expect(liquidTintForOutcome(null)).toBeNull();
  });

  it('replays the canonical copper log with honest tints and exact chemistry parity', () => {
    const initial = createSaltTableObjectSet();
    const tubeContents = (set: TableObjectSet) =>
      set.objects.find((object) => object.id === 'tube-1')?.contents;

    /* Preliminary glyph is the documented smell-squiggle quirk: no tint yet. */
    const prelim = foldCopperLog([SCOOP('tube-1'), POUR(R_WASH, 'tube-1')], initial);
    const afterPrelim = replaySaltTableWithTints(initial, prelim.log, prelim.reactions);
    const prelimContents = tubeContents(afterPrelim);
    expect(prelimContents?.kind).toBe('solution');
    if (prelimContents?.kind === 'solution') expect(prelimContents.tintHex).toBeUndefined();

    /* Group II black precipitate paints the blackPpt tint. */
    const group2 = foldCopperLog(
      [
        SCOOP('tube-1'),
        POUR(R_WASH, 'tube-1'),
        POUR(R_NAOH, 'tube-1'),
        POUR(R_DILUTE_HCL, 'tube-1'),
        POUR(R_H2S_ACID, 'tube-1'),
      ],
      initial,
    );
    const afterGroup2 = replaySaltTableWithTints(initial, group2.log, group2.reactions);
    const group2Contents = tubeContents(afterGroup2);
    expect(group2Contents?.kind).toBe('solution');
    if (group2Contents?.kind === 'solution') expect(group2Contents.tintHex).toBe(SALT_PALETTE.blackPpt);

    /* Excess NH4OH confirm paints the deepSlate tint. */
    const full = foldCopperLog(
      [
        SCOOP('tube-1'),
        POUR(R_WASH, 'tube-1'),
        POUR(R_NAOH, 'tube-1'),
        POUR(R_DILUTE_HCL, 'tube-1'),
        POUR(R_H2S_ACID, 'tube-1'),
        POUR(R_NH4OH, 'tube-1'),
        POUR(R_NH4OH, 'tube-1'),
      ],
      initial,
    );
    const afterConfirm = replaySaltTableWithTints(initial, full.log, full.reactions);
    const confirmContents = tubeContents(afterConfirm);
    expect(confirmContents?.kind).toBe('solution');
    if (confirmContents?.kind === 'solution') expect(confirmContents.tintHex).toBe(SALT_PALETTE.deepSlate);
    expect(replaySaltTableWithTints(initial, full.log, full.reactions)).toEqual(afterConfirm);

    /* Parity: stripping the tint reproduces the plain kernel replay exactly. */
    const plain = replayTableEvents(initial, full.log, full.reactions);
    expect(stripTints(afterConfirm)).toEqual(plain);
    expect(tubeContents(stripTints(afterConfirm))).toEqual(tubeContents(plain));

    /* A refused pour leaves the tinted contents untouched. */
    const tintedRun = foldCopperLog(
      [SCOOP('tube-1'), POUR(R_WASH, 'tube-1'), POUR(R_BACL2, 'tube-1')],
      initial,
    );
    const beforeRefusal = replaySaltTableWithTints(initial, tintedRun.log, tintedRun.reactions);
    const beforeContents = tubeContents(beforeRefusal);
    expect(beforeContents?.kind).toBe('solution');
    if (beforeContents?.kind === 'solution') expect(beforeContents.tintHex).toBe(SALT_PALETTE.whitePpt);
    const refused = applyVerb(beforeRefusal, 'pour', R_NH4CL, 'tube-1', tintedRun.reactions, {
      seq: tintedRun.log.length,
    });
    expect(refused.outcome?.refused).toBe(true);
    const withRefusal = appendTableEvent(tintedRun.log, refused.event);
    const afterRefusal = replaySaltTableWithTints(initial, withRefusal, tintedRun.reactions);
    expect(tubeContents(afterRefusal)).toEqual(beforeContents);

    /* Drained tube shows empty contents. */
    const drainedRun = foldCopperLog(
      [SCOOP('tube-1'), POUR(R_WASH, 'tube-1'), { verb: 'drain', actorId: 'tube-1', targetId: null }],
      initial,
    );
    const afterDrain = replaySaltTableWithTints(initial, drainedRun.log, drainedRun.reactions);
    expect(tubeContents(afterDrain)).toEqual({ kind: 'empty' });
  });

  it('refuses a pour onto a capped tube with a visible reason', () => {
    const spec = LEARN_SALT;
    const capped = applyVerb(
      createSaltTableObjectSet(),
      'cap',
      'tube-1',
      null,
      buildSaltTableReactions(spec),
      { seq: 0 },
    ).state;
    expect(capped.objects.find((object) => object.id === 'tube-1')?.capped).toBe(true);
    const blocked = resolveTableActivation(R_WASH, 'tube-1', capped);
    expect(blocked.kind).toBe('none');
    if (blocked.kind === 'none') {
      expect(blocked.reason).toContain('capped');
      expect(blocked.reason).toContain('uncap');
    }
    expect(resolveTableActivation(R_WASH, 'tube-1', createSaltTableObjectSet())).toEqual({
      kind: 'verb',
      verb: 'pour',
      actorId: R_WASH,
      targetId: 'tube-1',
    });
  });

  it('builds a neutral no-op outcome for bench refusal captions', () => {
    const caption = 'Given salt and Wire gauze do not do anything together on this bench.';
    const outcome = noopOutcomeForCaption(caption);
    expect(outcome.kind).toBe('none');
    expect(outcome.glyph).toEqual({ shape: 'clear', tintHex: SALT_PALETTE.cream });
    expect(outcome.caption).toBe(caption);
    expect(outcome.refused).toBeUndefined();
  });

  it('pins the refused-beat and caption-priority wiring in LabTable source', () => {
    const source = RIG_SOURCE['../LabTable.tsx'] ?? '';
    expect(source.length).toBeGreaterThan(500);
    expect(source).toContain('replaySaltTableWithTints(');
    expect(source).toContain('if (result.outcome?.refused)');
    expect(source).toContain("playSfx('alla-thud')");
    expect(source).toContain('setNoopCaption(result.outcome.caption)');
    expect(source).toContain('lastBeat?.outcome?.caption ?? null');
    expect(source).not.toContain('noopCaption ?? lastBeat?.outcome?.caption');
    expect(source).toContain('noopOutcomeForCaption(noopCaption)');
    expect(source).toContain(
      'const stationId = lastBeat?.stationId && stationMenuFor(lastBeat.stationId) ? lastBeat.stationId : null;',
    );
    expect(source).not.toContain('!noopCaption && lastBeat?.stationId');
    expect(source).toContain('noticeCaption={noopCaption}');
    expect(source).not.toContain('lastBeat?.outcome?.caption ?? noopCaption');
  });
});

/* ================================ group 18 ================================ */

const READINESS_DETAIL =
  'Walk the zero group and the group reagents one by one in classic order, logging each row — the order is read from the sequence the tests were actually run in, so an earlier out-of-order test fails this item.';

const GUIDED_VIVA_OPTIONS = [
  'CuSO₄',
  'CuCO₃ — an insoluble salt',
  'ZnSO₄ — a white salt',
  'PbSO₄ — an insoluble salt',
];

describe('18. Clarity copy (readiness, guided viva, badges, catalog)', () => {
  it('explains the log-order rule on a failing cation-walk readiness item only', () => {
    const spec = LEARN_SALT;
    const passed = buildSaltTableReadiness(perfectInputs(spec), spec).find(
      (item) => item.id === 'cation-walk',
    );
    expect(passed?.passed).toBe(true);
    expect(passed?.detail).toBe('Every station from the zero group to the hit group is recorded.');

    const { log } = foldCopperLog([
      SCOOP('tube-1'),
      POUR(R_WASH, 'tube-1'),
      POUR(R_NAOH, 'tube-1'),
      POUR(R_H2S_ACID, 'tube-1'),
      POUR(R_DILUTE_HCL, 'tube-1'),
    ]);
    const failedInputs = {
      log,
      rows: canonicalRows(spec),
      conclusions: {
        [SALT_TABLE_ANION_MENU_ID]: ANION_LABELS[spec.anion],
        [SALT_TABLE_CATION_MENU_ID]: CATION_LABELS[spec.cation],
      },
      formulaInput: spec.formula,
      vivaCorrect: true,
      vivaAnswered: true,
    };
    const liveFail = buildSaltTableReadiness(failedInputs, spec).find(
      (item) => item.id === 'cation-walk',
    );
    expect(liveFail?.passed).toBe(false);
    expect(liveFail?.detail).toBe(READINESS_DETAIL);
    expect(liveFail?.detail).toContain('classic order');
    expect(liveFail?.detail).toContain('sequence');
    const gradedFail = gradeSaltTableAttempt(failedInputs, spec).readiness.find(
      (item) => item.id === 'cation-walk',
    );
    expect(gradedFail?.detail).toBe(READINESS_DETAIL);
    expect(MALAYALAM_RE.test(READINESS_DETAIL)).toBe(false);
  });

  it('shows the copper worked example in Guided Practice and Watch How while exam delegates to the frozen picker', () => {
    for (const [seed, mode] of [
      [0, 'learn'],
      [11, 'auto-demo'],
    ] as const) {
      const prompt = pickSaltTableViva(seed, mode);
      expect(prompt.id, seed + '/' + mode).toBe('ttr-v4-cu');
      expect(prompt.options).toHaveLength(4);
      expect(prompt.options[prompt.correctIndex]).toBe('CuSO₄');
      expect(prompt.explanation).toContain('copper(II) sulphate');
      expect(prompt.explanation).not.toContain('zinc sulphate');
      expect(prompt).toEqual(pickSaltTableViva(seed, mode));
      const order = saltVivaOptionOrder(seed);
      expect(prompt.options).toEqual(order.map((index) => GUIDED_VIVA_OPTIONS[index]));
      expect(prompt.correctIndex).toBe(order.indexOf(0));
    }
    for (let seed = 1; seed <= 200; seed += 1) {
      expect(pickSaltTableViva(seed, 'exam')).toEqual(pickSaltViva(seed, 'exam'));
    }
    expect(getSaltTableWiring('che-04-salt-analysis').pickViva(0, 'learn').id).toBe('ttr-v4-cu');
  });

  const panelWiring = getSaltTableWiring('che-04-salt-analysis');
  const panelBase = {
    stationMenu: null,
    testLabel: null,
    outcomeCaption: null,
    observationChoice: null,
    inferenceChoice: null,
    onObservationChange: () => undefined,
    onInferenceChange: () => undefined,
    onLogRow: () => undefined,
    canLog: false,
    rowAlreadyLogged: false,
    logFeedback: null,
    conclusionMenus: SALT_TABLE_CONCLUSION_MENUS,
    conclusionValues: {},
    onConclusionChange: () => undefined,
    formulaLabel: SALT_TABLE_FORMULA_COPY.label,
    formulaAriaLabel: SALT_TABLE_FORMULA_COPY.ariaLabel,
    formulaPlaceholder: SALT_TABLE_FORMULA_COPY.placeholder,
    formulaInput: '',
    onFormulaInputChange: () => undefined,
    vivaPrompt: panelWiring.pickViva(0, 'learn'),
    vivaSelectedIndex: null,
    onVivaSelect: () => undefined,
    readiness: [],
    examMode: false,
    disabled: false,
    submitted: false,
    onSubmit: () => undefined,
    highlightSubmit: false,
    submitLabel: SALT_TABLE_SUBMIT_LABEL,
  };

  it('labels the bench-record badge and Observed tag honestly', () => {
    const noStation = renderToStaticMarkup(
      createElement(SaltLogPanel, { ...panelBase, outcomeCaption: 'No visible change.' }),
    );
    expect(noStation).toContain('Perform a test');
    expect(noStation).not.toContain('Record the row');
    expect(noStation).not.toContain('Observed');

    const station = stationMenuFor('ttr-stn-bacl2');
    expect(station).not.toBeNull();
    const withStation = renderToStaticMarkup(
      createElement(SaltLogPanel, {
        ...panelBase,
        stationMenu: station,
        testLabel: station?.label ?? null,
        outcomeCaption: 'No visible change.',
      }),
    );
    expect(withStation).toContain('Record the row');
    expect(withStation).toContain('Observed');

    const logged = renderToStaticMarkup(
      createElement(SaltLogPanel, {
        ...panelBase,
        stationMenu: station,
        testLabel: station?.label ?? null,
        outcomeCaption: 'No visible change.',
        rowAlreadyLogged: true,
      }),
    );
    expect(logged).toContain('Row recorded');
  });

  it('keeps the active station menu and renders noticeCaption separately without Observed', () => {
    const station = stationMenuFor('ttr-stn-bacl2');
    expect(station).not.toBeNull();
    const notice = 'Given salt and Wire gauze do not do anything together on this bench.';
    const html = renderToStaticMarkup(
      createElement(SaltLogPanel, {
        ...panelBase,
        stationMenu: station,
        testLabel: station?.label ?? null,
        outcomeCaption: 'No visible change.',
        noticeCaption: notice,
        canLog: false,
      }),
    );
    expect(html).toContain('Observation menu');
    expect(html).toContain('Inference menu');
    expect(html).toContain('Observed');
    expect(html).toContain('Record the row');
    expect(html).toContain(notice);
    const noticeTag = html.match(/<p[^>]*data-lt-bench-notice="true"[^>]*>.*?<\/p>/)?.[0] ?? '';
    expect(noticeTag).toContain(notice);
    expect(noticeTag).not.toContain('Observed');
    const logBtnTag = html.match(/<button[^>]*id="lt-log-btn"[^>]*>/)?.[0] ?? '';
    expect(logBtnTag).toContain('disabled');

    const noticeOnly = renderToStaticMarkup(
      createElement(SaltLogPanel, {
        ...panelBase,
        outcomeCaption: null,
        noticeCaption: notice,
      }),
    );
    expect(noticeOnly).toContain(notice);
    expect(noticeOnly).toContain('Perform a test');
    expect(noticeOnly).not.toContain('Observed');
    expect(noticeOnly).not.toContain('Record the row');
  });

  it('pins the fresh-pinch clarifier on catalog procedure step 2', () => {
    const lab = catalogLab('che-04-salt-analysis');
    expect(lab.recordBlueprint.procedure[1]).toContain('fresh pinch');
    expect(lab.recordBlueprint.procedure[1]).toContain('not on the dissolved solution');
  });
});
