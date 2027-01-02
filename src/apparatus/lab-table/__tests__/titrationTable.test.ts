import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import chemistryCatalogJson from '@data/syllabus/chemistry/catalog.json';
import syllabusIndexJson from '@/data/syllabusIndex.data.json';
import { hasApparatus } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import { IDLE_PROMPT_TEXT, TABLE_VERBS, carryGuidanceFor, singleTargetVerbs } from '@/apparatus/shared/lab-table/verbs';
import { lastTableBeat, pickLabTableQuip } from '@/apparatus/shared/lab-table/eventLog';
import { createLabObject, createTableObjectSet, isVessel } from '@/apparatus/shared/lab-table/objectModel';
import { MIN_HIT_PX, TABLE_BREAKPOINTS, buildTableLayout, hitTest } from '@/apparatus/shared/lab-table/scene/geometry';
import { BuretteGauge, buretteReadingHundredths } from '@/apparatus/shared/lab-table/scene/TableObjectArt';
import { mulberry32 } from '@/utils/seededRandom';
import {
  CHE_01_PRESET,
  CHE_02_PRESET,
  CHE_03_PRESET,
  listPresetHexes,
  type TitrationPreset,
} from '../../titration-rig/titrationPresets';
import {
  analyseConcordance,
  buildReadinessChecklist,
  deriveFlaskState,
  formatBuretteReading,
  generateTitrationSpec,
  gradeTitrationAttempt,
  isWithinOneMlBelowEndpoint,
  massPerLitreFromNormality,
  normalityFromTitre,
  pickTitrationViva,
  trialTitreHundredths,
  type FlaskState,
  type TitrationSpec,
} from '../../titration-rig/engine';
import { deriveBenchStage, isSetupComplete } from '../../titration-rig/benchStage';
import { pickStagedTitrationViva, stagedVivaLeaksTruth } from '../../titration-rig/TitrationRig';
import { MeniscusLoupe } from '../../titration-rig/MeniscusLoupe';
import { TitrationSvg } from '../../titration-rig/TitrationSvg';
import { PreGateCard } from '../../titration-rig/PreGateCard';
import { CalculationForm } from '../../titration-rig/CalculationForm';
import {
  TITRATION_TABLE_COACH_STEPS,
  TITRATION_TABLE_QUIPS,
} from '../titrationTableCoachSteps';
import {
  TITRATION_TABLE_BADGES,
  TITRATION_TABLE_DEMO_FRAMES,
  TITRATION_TABLE_EXAM_PLACEHOLDERS,
  TITRATION_TABLE_FIXED_LABELS,
  TITRATION_TABLE_GUIDED_PLACEHOLDERS,
  TITRATION_TABLE_INITIAL_TEMPERATURE_C,
  TITRATION_TABLE_LAB_IDS,
  TITRATION_TABLE_LABELS,
  TITRATION_TABLE_STAGE_LABELS,
  TITRATION_TABLE_STAGE_ORDER,
  TITRATION_TABLE_STOPS,
  TITRATION_TABLE_SUBMIT_LABEL,
  appendTitrationEvent,
  buildTitrationTableMeta,
  buildTitrationTableReveal,
  checkTitrationCalcField,
  createInitialTitrationState,
  deriveTitrationConcordance,
  deriveTitrationFlaskState,
  deriveTitrationStage,
  deriveTitrationTableAttempt,
  deriveTitrationTableReadiness,
  deliveredHundredthsOf,
  endpointQualityOfState,
  getTitrationTableWiring,
  isTitrationNearEndpoint,
  isTitrationTableLab,
  listTitrationTableHexes,
  pickTitrationTableViva,
  replayTitrationEvents,
  resolveTitrationActivation,
  runTitrationAction,
  titrationSetupFlags,
  titrationTableLabIdOf,
  titrationTableLayoutEntries,
  titrationTableLogFromJson,
  titrationTableLogToJson,
  titrationTableObjectIds,
  titrationTableObjectSet,
  titrationTableObservationValues,
  titrationTableShelfLegend,
  vivaPromptLeaksTitration,
  applyTitrationEvent,
  type TitrationTableActionKind,
  type TitrationTableLog,
  type TitrationTableState,
  type TitrationTableTrialRecord,
} from '../titrationTableLab';
import { TitrationGateCard, TitrationTablePanel } from '../TitrationTablePanel';
import * as LabTableBarrel from '..';

/* -------------------------------------------------------------------------- */

const BLUE_CLASS_RE =
  /\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|accent|decoration)-(?:blue|sky|cyan|indigo|teal|slate|navy|violet|purple)(?:-\d+)?\b/;
const MALAYALAM_RE = /[\u0D00-\u0D7F]/;
const UNSEEDED_RANDOM = 'Math.' + 'random(';
const GOVERNANCE_RE = new RegExp('\\b(?:' + 'DEC' + '-\\d+|' + 'TASK' + '-\\d+|' + 'com' + 'ms' + '\\/)');
const PRIVATE_FILES_RE = new RegExp('AGEN' + 'TS\\.md|opencode\\.json' + 'c|\\.open' + 'code|scri' + 'pts\\/');

const RIG_SOURCE = import.meta.glob('../*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;
const TITRATION_RIG_SOURCE = import.meta.glob('../../titration-rig/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;
const REGISTRY_SOURCE = import.meta.glob('../../registry.ts', {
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
  observationSchema?: Array<{ key: string }>;
  vivaBank?: Array<{ id: string }>;
  faultDebugger?: Array<{ id: string }>;
}

const catalog = chemistryCatalogJson as unknown as { labs: CatalogLab[] };
const index = syllabusIndexJson as unknown as {
  subjects: Array<{ subject: string; labCount: number }>;
  labs: Array<{ id: string; subject?: string; status: string; apparatusId: string | null }>;
};

function catalogLab(id: string): CatalogLab {
  const lab = catalog.labs.find((entry) => entry.id === id);
  if (!lab) throw new Error('missing catalog lab ' + id);
  return lab;
}

const TABLE_PRESETS: readonly TitrationPreset[] = [CHE_02_PRESET, CHE_03_PRESET];
const ALL_OBJECT_IDS = ['std-bottle', 'given-bottle', 'medium-bottle', 'wash-bottle', 'pipette', 'burette', 'flask'];

const GATE = { action: 'start-gate' as const, actorId: 'gate', targetId: null };
const FILL = { action: 'fill-burette' as const, actorId: 'std-bottle', targetId: 'burette' };
const DRAW = { action: 'pipette-draw' as const, actorId: 'pipette', targetId: 'given-bottle' };
const DELIVER = { action: 'pipette-deliver' as const, actorId: 'pipette', targetId: 'flask' };
const MEDIUM = { action: 'add-medium' as const, actorId: 'medium-bottle', targetId: 'flask' };
const SWIRL = { action: 'swirl' as const, actorId: 'flask', targetId: null };
const LOG_TRIAL = { action: 'log-trial' as const, actorId: 'flask', targetId: null };
const DISCARD = { action: 'discard-trial' as const, actorId: 'flask', targetId: null };
const dispense = (step: number) => ({
  action: 'dispense' as const,
  actorId: 'burette',
  targetId: 'flask' as string | null,
  step,
});

interface Beat {
  action: TitrationTableActionKind;
  actorId: string;
  targetId: string | null;
  step?: number;
}

const times = (count: number, beat: Beat): Beat[] => Array.from({ length: count }, () => ({ ...beat }));

const ACTION_ENDPOINTS: Readonly<
  Record<TitrationTableActionKind, { actorId: string; targetId: string | null }>
> = {
  'start-gate': { actorId: 'gate', targetId: null },
  'fill-burette': { actorId: 'std-bottle', targetId: 'burette' },
  'pipette-draw': { actorId: 'pipette', targetId: 'given-bottle' },
  'pipette-deliver': { actorId: 'pipette', targetId: 'flask' },
  'add-medium': { actorId: 'medium-bottle', targetId: 'flask' },
  'wash-flask': { actorId: 'wash-bottle', targetId: 'flask' },
  dispense: { actorId: 'burette', targetId: 'flask' },
  swirl: { actorId: 'flask', targetId: null },
  'log-trial': { actorId: 'flask', targetId: null },
  'discard-trial': { actorId: 'flask', targetId: null },
};

const ALL_ACTIONS: readonly TitrationTableActionKind[] = [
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
];

function guidedSpec(preset: TitrationPreset): TitrationSpec {
  return generateTitrationSpec(1, 'learn', preset);
}

function play(
  preset: TitrationPreset,
  spec: TitrationSpec,
  beats: readonly Beat[],
  from?: TitrationTableState,
) {
  let state = from ?? createInitialTitrationState(preset);
  let log: TitrationTableLog = [];
  const results = [];
  for (const beat of beats) {
    const result = runTitrationAction(
      state,
      beat.action,
      beat.actorId,
      beat.targetId,
      beat.step ?? null,
      spec,
      preset,
    );
    results.push(result);
    if (result.event) {
      log = appendTitrationEvent(log, result.event);
      state = result.state;
    }
  }
  return { state, log, results };
}

/** Gate -> fill -> draw -> deliver -> medium -> dispense to 16.00 mL -> swirl. */
function firstTrialBeats(): Beat[] {
  return [
    GATE,
    FILL,
    DRAW,
    DELIVER,
    MEDIUM,
    ...times(15, dispense(100)),
    dispense(50),
    dispense(50),
    SWIRL,
  ];
}

/** A complete second trial after Discard & Next Trial (16.00 mL again). */
function secondTrialBeats(): Beat[] {
  return [DISCARD, DRAW, DELIVER, MEDIUM, ...times(16, dispense(100)), SWIRL, LOG_TRIAL];
}

function emptyContentsOf(lab: CatalogLab): string[] {
  return (lab.observationSchema ?? []).map((column) => column.key);
}

/* ================================ group 1 ================================= */

function assertInventory(labId: string): void {
  const wiring = getTitrationTableWiring(labId);
  const preset = wiring.preset;
  const ids = titrationTableObjectIds(labId);
  expect(ids).toEqual(ALL_OBJECT_IDS);
  expect(ids).toHaveLength(7);
  expect(ids.includes('burner')).toBe(false);
  expect(titrationTableLayoutEntries(labId).map((entry) => entry.id)).toEqual(ALL_OBJECT_IDS);
  expect(titrationTableLayoutEntries(labId).filter((entry) => entry.zone === 'shelf')).toHaveLength(4);
  expect(titrationTableLayoutEntries(labId).filter((entry) => entry.zone === 'bench')).toHaveLength(3);
  expect(wiring.layoutEntries).toEqual(titrationTableLayoutEntries(labId));
  expect(wiring.objectIds).toEqual(ids);

  const set = titrationTableObjectSet(createInitialTitrationState(preset), preset);
  expect(set.objects).toHaveLength(7);
  const labelOf = (id: string) => set.objects.find((object) => object.id === id)?.label;
  const kindOf = (id: string) => set.objects.find((object) => object.id === id)?.kind;
  const expected = TITRATION_TABLE_LABELS[labId as keyof typeof TITRATION_TABLE_LABELS];
  expect(labelOf('std-bottle')).toBe(preset.titrant.buretteLabel);
  expect(labelOf('given-bottle')).toBe(expected.given);
  expect(labelOf('medium-bottle')).toBe(expected.medium);
  expect(labelOf('wash-bottle')).toBe(TITRATION_TABLE_FIXED_LABELS.wash);
  expect(labelOf('pipette')).toBe('20 mL pipette');
  expect(labelOf('burette')).toBe('Burette (50 mL)');
  expect(labelOf('flask')).toBe('Conical flask (250 mL)');
  expect(kindOf('std-bottle')).toBe('reagent-bottle');
  expect(kindOf('wash-bottle')).toBe('wash-bottle');
  expect(kindOf('pipette')).toBe('pipette');
  expect(kindOf('burette')).toBe('burette');
  expect(kindOf('flask')).toBe('conical-flask');
  for (const object of set.objects) expect(object.contents.kind).toBe('empty');

  const legend = titrationTableShelfLegend(preset);
  expect(legend.map((entry) => entry.id)).toEqual(['std-bottle', 'given-bottle', 'medium-bottle', 'wash-bottle']);
  expect(legend.map((entry) => entry.label)).toEqual([
    preset.titrant.buretteLabel,
    expected.given,
    expected.medium,
    'Distilled water',
  ]);
}

function assertLayout(labId: string): void {
  const entries = titrationTableLayoutEntries(labId);
  for (const breakpoint of TABLE_BREAKPOINTS) {
    const layout = buildTableLayout(breakpoint, entries);
    expect(layout.placements, labId + ' ' + breakpoint).toHaveLength(7);
    expect(layout.hits, labId + ' ' + breakpoint).toHaveLength(7);
    for (const hit of layout.hits) {
      expect(hit.width, hit.id).toBeGreaterThanOrEqual(MIN_HIT_PX);
      expect(hit.height, hit.id).toBeGreaterThanOrEqual(MIN_HIT_PX);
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
  }
  const layout360 = buildTableLayout(360, entries);
  expect(layout360.placements.reduce((max, p) => Math.max(max, p.y + p.size), 0)).toBe(464);
  expect(layout360.viewBoxHeight).toBe(1320);
}

describe('1. Inventory, labels and layout', () => {
  it('inventories che-02 with catalog-verbatim labels and legend', () => {
    assertInventory('che-02-acidimetry-titration');
    expect(CHE_02_PRESET.titrant.buretteLabel).toBe('Standard NaOH');
    expect(TITRATION_TABLE_LABELS['che-02-acidimetry-titration']).toEqual({
      given: 'Given HCl',
      medium: 'Phenolphthalein',
    });
  });

  it('inventories che-03 with catalog-verbatim labels and legend', () => {
    assertInventory('che-03-alkalimetry-titration');
    expect(CHE_03_PRESET.titrant.buretteLabel).toBe('Standard HCl');
    expect(TITRATION_TABLE_LABELS['che-03-alkalimetry-titration']).toEqual({
      given: 'Given NaOH',
      medium: 'Methyl orange',
    });
  });

  it('fits the che-02 bench at 360 / 768 / 1280 with >= 44 px hits, zero overlap and centre hit-tests', () => {
    assertLayout('che-02-acidimetry-titration');
  });

  it('fits the che-03 bench at 360 / 768 / 1280 with >= 44 px hits, zero overlap and centre hit-tests', () => {
    assertLayout('che-03-alkalimetry-titration');
  });

  it('derives burette remaining volume + lower meniscus, flask tint and pipette charge', () => {
    for (const preset of TABLE_PRESETS) {
      const spec = guidedSpec(preset);
      const before = titrationTableObjectSet(createInitialTitrationState(preset), preset);
      expect(before.objects.find((object) => object.id === 'burette')?.contents.kind).toBe('empty');

      const afterDraw = play(preset, spec, [GATE, FILL, DRAW]);
      const drawnSet = titrationTableObjectSet(afterDraw.state, preset);
      const pipette = drawnSet.objects.find((object) => object.id === 'pipette');
      expect(pipette?.contents.kind).toBe('solution');
      if (pipette?.contents.kind === 'solution') {
        expect(pipette.contents.volumeMl).toBe(20);
        expect(pipette.contents.tintHex).toBe('#FFF4E6');
      }
      const burette = drawnSet.objects.find((object) => object.id === 'burette');
      expect(burette?.contents.kind).toBe('solution');
      if (burette?.contents.kind === 'solution') {
        expect(burette.contents.volumeMl).toBe(50);
        expect(burette.contents.tintHex).toBe(preset.titrant.liquidHex);
        expect(burette.contents.meniscus).toBe('lower');
      }

      const flow = play(preset, spec, [...firstTrialBeats(), LOG_TRIAL]);
      const set = titrationTableObjectSet(flow.state, preset, spec);
      const buretteAfter = set.objects.find((object) => object.id === 'burette');
      expect(buretteAfter?.contents.kind).toBe('solution');
      if (buretteAfter?.contents.kind === 'solution') {
        expect(buretteAfter.contents.volumeMl).toBe(34);
        expect(buretteAfter.contents.meniscus).toBe('lower');
        expect(buretteAfter.contents.tintHex).toBe(preset.titrant.liquidHex);
      }
      const flaskAfter = set.objects.find((object) => object.id === 'flask');
      expect(flaskAfter?.contents.kind).toBe('solution');
      if (flaskAfter?.contents.kind === 'solution') {
        expect(flaskAfter.contents.volumeMl).toBe(37);
        expect(flaskAfter.contents.tintHex).toBe(preset.flaskFills['pale-pink']);
      }
      /* The flask tint follows the seeded truth, not the guided benchmark. */
      const examSpec = generateTitrationSpec(42, 'exam', preset);
      if (examSpec.vTrueHundredths !== 1600) {
        const examSet = titrationTableObjectSet(flow.state, preset, examSpec);
        const examFlask = examSet.objects.find((object) => object.id === 'flask');
        if (examFlask?.contents.kind === 'solution') {
          const state = flow.state;
          const expectedState = deriveFlaskState(
            {
              deliveredHundredths: deliveredHundredthsOf(state),
              vTrueHundredths: examSpec.vTrueHundredths,
              acidAdded: state.mediumAdded,
              temperatureC: state.temperatureC,
              swirled: state.swirled,
            },
            preset,
          );
          expect(examFlask.contents.tintHex).toBe(preset.flaskFills[expectedState]);
        }
      }
    }
  });
});

/* ================================ group 2 ================================= */

function assertSpecParity(preset: TitrationPreset): void {
  const wiring = getTitrationTableWiring(preset.labId);
  for (const seed of [1, 42, 999, 77777]) {
    for (const mode of ['learn', 'exam', 'auto-demo'] as const) {
      expect(wiring.generateSpec(seed, mode)).toEqual(generateTitrationSpec(seed, mode, preset));
    }
  }
  const spec = generateTitrationSpec(7, 'exam', preset);
  for (const delivered of [0, 100, 1500, 1580, 1600, 1610, 1700, 1760]) {
    for (const mediumAdded of [false, true]) {
      for (const swirled of [false, true]) {
        const state: TitrationTableState = {
          ...createInitialTitrationState(preset),
          gateCleared: true,
          buretteFilled: true,
          bubbleRemoved: true,
          titrandAdded: true,
          mediumAdded,
          swirled,
          buretteHundredths: delivered,
        };
        expect(deriveTitrationFlaskState(state, spec, preset)).toBe(
          deriveFlaskState(
            {
              deliveredHundredths: delivered,
              vTrueHundredths: spec.vTrueHundredths,
              acidAdded: mediumAdded,
              temperatureC: TITRATION_TABLE_INITIAL_TEMPERATURE_C,
              swirled,
            },
            preset,
          ),
        );
      }
    }
  }
  const record: TitrationTableTrialRecord = {
    trial: 2,
    initialHundredths: 0,
    finalHundredths: 1600,
    deliveredHundredths: 1600,
    endpointQuality: 'pale-pink',
  };
  const row = titrationTableObservationValues(record, preset);
  const catalogKeys = emptyContentsOf(catalogLab(preset.labId));
  expect(Object.keys(row)).toEqual([...preset.observationKeys]);
  expect(catalogKeys).toEqual([...preset.observationKeys]);
  expect(catalogKeys).toHaveLength(5);
  expect(row[preset.observationKeys[0]]).toBe(2);
  expect(row[preset.observationKeys[1]]).toBe('20');
  expect(row[preset.observationKeys[2]]).toBe('0.00');
  expect(row[preset.observationKeys[3]]).toBe('16.00');
  expect(row[preset.observationKeys[4]]).toBe('16.00');
  expect(wiring.pickViva(11, 'learn', spec)).toEqual(pickTitrationViva(11, 'learn', preset));
}

function assertStageParity(preset: TitrationPreset): void {
  const spec = generateTitrationSpec(7, 'exam', preset);
  const flow = play(preset, spec, [...firstTrialBeats(), LOG_TRIAL, ...secondTrialBeats()]);
  const stage = deriveTitrationStage(flow.state, spec, preset);
  expect(stage).toBe('calculate');
  expect(stage).toBe(deriveTitrationStage({ ...flow.state, gateCleared: true }, spec, preset));
  const expectedStage = deriveBenchStage({
    preGateComplete: flow.state.gateCleared,
    buretteFilled: flow.state.buretteFilled,
    bubbleRemoved: flow.state.bubbleRemoved,
    titrandAdded: flow.state.titrandAdded,
    mediumAdded: flow.state.mediumAdded,
    warmOk: !preset.requiresWarmth,
    concordantCount: analyseConcordance(flow.state.trials.map((t) => t.deliveredHundredths))
      .concordantHundredths.length,
  });
  expect(stage).toBe(expectedStage);
  expect(isSetupComplete(titrationSetupFlags(flow.state, preset))).toBe(true);
  expect(isSetupComplete(titrationSetupFlags(createInitialTitrationState(preset), preset))).toBe(false);
  expect(deriveTitrationStage(createInitialTitrationState(preset), spec, preset)).toBe('gate');
}

function assertGradingParity(preset: TitrationPreset): void {
  const gradeSpec = guidedSpec(preset);
  const gradeFlow = play(preset, gradeSpec, [...firstTrialBeats(), LOG_TRIAL, ...secondTrialBeats()]);
  expect(gradeFlow.state.trials.map((trial) => trial.endpointQuality)).toEqual(['pale-pink', 'pale-pink']);
  const input = {
    state: gradeFlow.state,
    spec: gradeSpec,
    preset,
    v1Input: '16.00 mL',
    n2Input: '0.08 N',
    massInput: preset.labId === 'che-02-acidimetry-titration' ? '2.92 g/L' : '3.20 g/L',
    vivaCorrect: true,
    vivaAnswered: true,
  };
  const graded = deriveTitrationTableAttempt(input);
  expect(graded.breakdown).toEqual(
    gradeTitrationAttempt({
      preGateComplete: gradeFlow.state.gateCleared,
      vivaCorrect: true,
      vivaAnswered: true,
    }),
  );
  const concordance = analyseConcordance(gradeFlow.state.trials.map((t) => t.deliveredHundredths));
  expect(concordance.hasTwoConcordant).toBe(true);
  const accepted =
    concordance.hasTwoConcordant && concordance.meanHundredths !== null ? concordance.meanHundredths : null;
  const calcHundredths = accepted ?? gradeSpec.vTrueHundredths;
  const expectedN2 = normalityFromTitre(gradeSpec.n1, calcHundredths, gradeSpec.v2Ml);
  const expectedMass = massPerLitreFromNormality(expectedN2, preset.equivalentMass.value);
  expect(checkTitrationCalcField('n2', '0.08 N', gradeSpec, accepted, preset).ok).toBe(true);
  expect(expectedN2.toFixed(4)).toBe('0.0800');
  expect(expectedMass.toFixed(2)).toBe(preset.labId === 'che-02-acidimetry-titration' ? '2.92' : '3.20');
  const expectedReadiness = buildReadinessChecklist(
    {
      acidAdded: gradeFlow.state.mediumAdded,
      warmedIdeally: gradeFlow.state.warmedIdeally,
      concordantCount: concordance.concordantHundredths.length,
      normalityOk: true,
      massOk: true,
      endpointQuality: 'pale-pink',
    },
    preset,
  );
  expect(graded.readiness).toEqual(expectedReadiness);
  expect(graded.endpointQuality).toBe('pale-pink');
  expect(deriveTitrationTableReadiness(input)).toEqual(expectedReadiness);
}

describe('2. Frozen-engine parity (the reuse proof)', () => {
  it('matches the frozen spec, flask state and observation row keys for che-02', () => {
    assertSpecParity(CHE_02_PRESET);
  });

  it('matches the frozen spec, flask state and observation row keys for che-03', () => {
    assertSpecParity(CHE_03_PRESET);
  });

  it('derives the bench stage through the frozen bench-stage function for che-02', () => {
    assertStageParity(CHE_02_PRESET);
  });

  it('derives the bench stage through the frozen bench-stage function for che-03', () => {
    assertStageParity(CHE_03_PRESET);
  });

  it('grades and builds readiness through the frozen rubric for che-02', () => {
    assertGradingParity(CHE_02_PRESET);
  });

  it('grades and builds readiness through the frozen rubric for che-03', () => {
    assertGradingParity(CHE_03_PRESET);
  });

  it('imports the frozen rig by direct module path, calls it, and is the only lab-table importer', () => {
    const bridge = RIG_SOURCE['../titrationTableLab.ts'] ?? '';
    expect(bridge).toContain("'../titration-rig/engine'");
    expect(bridge).toContain("'../titration-rig/titrationPresets'");
    expect(bridge).toContain("'../titration-rig/benchStage'");
    expect(bridge.includes("'../titration-rig/index'")).toBe(false);
    for (const call of [
      'normalityFromTitre(',
      'massPerLitreFromNormality(',
      'gradeTitrationAttempt(',
      'deriveFlaskState(',
      'analyseConcordance(',
      'pickTitrationViva(',
    ]) {
      expect(bridge.includes(call), call).toBe(true);
    }
    const importers = Object.entries(RIG_SOURCE)
      .filter(([, content]) => /from\s+['"][^'"]*titration-rig/.test(content))
      .map(([path]) => path);
    expect(importers).toEqual(['../titrationTableLab.ts']);
    expect(RIG_SOURCE['../TitrationRig.tsx']).toBeUndefined();
  });
});

/* ================================ group 3 ================================= */

function assertReducerTransitions(preset: TitrationPreset): void {
  const spec = guidedSpec(preset);
  const initial = createInitialTitrationState(preset);

      /* Gate guard: every action except start-gate is refused before the gate is cleared. */
      for (const action of ALL_ACTIONS) {
        if (action === 'start-gate') continue;
        const endpoint = ACTION_ENDPOINTS[action];
        const result = runTitrationAction(initial, action, endpoint.actorId, endpoint.targetId, 100, spec, preset);
        expect(result.refused, action).toBe(true);
        expect(result.event, action).toBeNull();
        expect(result.state, action).toBe(initial);
        expect(result.guidedCaption, action).toBe('Clear the 5-minute Principle & Procedure gate first.');
        expect(result.examCaption, action).toBe(result.guidedCaption);
      }

      const gated = runTitrationAction(initial, 'start-gate', 'gate', null, null, spec, preset);
      expect(gated.event?.action).toBe('start-gate');
      expect(gated.event?.verb).toBe('place');
      expect(gated.event?.reactionRuleId).toBe('tt-start-gate');
      expect(gated.milestones).toEqual(['principle_confirmed']);
      expect(gated.state.gateCleared).toBe(true);
      let state = gated.state;

      /* Fill */
      const filled = runTitrationAction(state, 'fill-burette', 'std-bottle', 'burette', null, spec, preset);
      expect(filled.state.buretteFilled).toBe(true);
      expect(filled.state.bubbleRemoved).toBe(true);
      expect(filled.guidedCaption).toBe('Burette rinsed, filled, air bubble removed and zeroed at 0.00 mL.');
      expect(filled.examCaption).toBe(filled.guidedCaption);
      state = filled.state;

      /* Pipette guards */
      const deliverEmpty = runTitrationAction(state, 'pipette-deliver', 'pipette', 'flask', null, spec, preset);
      expect(deliverEmpty.refused).toBe(true);
      expect(deliverEmpty.guidedCaption).toBe('The pipette is empty — tap the given solution bottle to fill it first.');
      const drawn = runTitrationAction(state, 'pipette-draw', 'pipette', 'given-bottle', null, spec, preset);
      expect(drawn.state.pipetteLoaded).toBe(true);
      expect(drawn.guidedCaption).toBe('Pipette rinsed with the given solution and filled to the 20 mL mark.');
      const drawAgain = runTitrationAction(drawn.state, 'pipette-draw', 'pipette', 'given-bottle', null, spec, preset);
      expect(drawAgain.refused).toBe(true);
      expect(drawAgain.guidedCaption).toBe('The pipette is already filled — tap the flask to deliver it.');
      const delivered = runTitrationAction(drawn.state, 'pipette-deliver', 'pipette', 'flask', null, spec, preset);
      expect(delivered.state.pipetteLoaded).toBe(false);
      expect(delivered.state.titrandAdded).toBe(true);
      expect(delivered.state.swirled).toBe(true);
      expect(delivered.guidedCaption).toBe(preset.ui.pipetteFeedback);
      const drawWhenFull = runTitrationAction(delivered.state, 'pipette-draw', 'pipette', 'given-bottle', null, spec, preset);
      expect(drawWhenFull.refused).toBe(true);
      expect(drawWhenFull.guidedCaption).toBe(
        'The flask already holds 20 mL of the given solution — discard it before starting the next trial.',
      );
      const deliverWhenFull = runTitrationAction(delivered.state, 'pipette-deliver', 'pipette', 'flask', null, spec, preset);
      expect(deliverWhenFull.refused).toBe(true);
      state = delivered.state;

      /* Medium + wash */
      const medium = runTitrationAction(state, 'add-medium', 'medium-bottle', 'flask', null, spec, preset);
      expect(medium.state.mediumAdded).toBe(true);
      expect(medium.guidedCaption).toBe(preset.ui.mediumFeedback);
      const mediumAgain = runTitrationAction(medium.state, 'add-medium', 'medium-bottle', 'flask', null, spec, preset);
      expect(mediumAgain.event?.action).toBe('add-medium');
      state = medium.state;
      const wash = runTitrationAction(state, 'wash-flask', 'wash-bottle', 'flask', null, spec, preset);
      expect(wash.state).toBe(state);
      expect(wash.event?.action).toBe('wash-flask');
      expect(wash.guidedCaption).toBe(
        'Rinsed the flask wall with distilled water — the titration reading is unchanged.',
      );

      /* Swirl without titrand is refused */
      const swirlEmpty = runTitrationAction(
        { ...state, titrandAdded: false },
        'swirl',
        'flask',
        null,
        null,
        spec,
        preset,
      );
      expect(swirlEmpty.refused).toBe(true);
      expect(swirlEmpty.guidedCaption).toBe(preset.ui.swirlEmptyFeedback);

      /* Dispense guards */
      const dispenseUnfilled = runTitrationAction(
        { ...state, buretteFilled: false },
        'dispense',
        'burette',
        'flask',
        100,
        spec,
        preset,
      );
      expect(dispenseUnfilled.guidedCaption).toBe('Fill the burette, remove the air bubble and set 0.00 mL first.');
      for (const bad of [7, 20, 0, -5]) {
        const refused = runTitrationAction(state, 'dispense', 'burette', 'flask', bad, spec, preset);
        expect(refused.refused, String(bad)).toBe(true);
        expect(refused.guidedCaption).toBe('That stopcock step is not available.');
      }
      let stepped = state;
      for (const [step, expected] of [
        [5, 5],
        [10, 15],
        [50, 65],
        [100, 165],
      ] as const) {
        const res = runTitrationAction(stepped, 'dispense', 'burette', 'flask', step, spec, preset);
        expect(res.state.buretteHundredths).toBe(expected);
        expect(res.event?.stepHundredths).toBe(step);
        expect(res.event?.action).toBe('dispense');
        expect(res.state.swirled).toBe(false);
        stepped = res.state;
      }
      /* Fill is refused mid-trial when volume was delivered. */
      const fillMid = runTitrationAction(stepped, 'fill-burette', 'std-bottle', 'burette', null, spec, preset);
      expect(fillMid.refused).toBe(true);
      expect(fillMid.guidedCaption).toBe('Finish or discard this trial before refilling the burette.');
      /* Log trial with zero delivered is refused. */
      const logEmpty = runTitrationAction(
        { ...state, trials: [] },
        'log-trial',
        'flask',
        null,
        null,
        spec,
        preset,
      );
      expect(logEmpty.refused).toBe(true);
      expect(logEmpty.guidedCaption).toBe(
        'Run some ' + preset.titrant.name + ' from the burette before logging a trial.',
      );
      /* Empty burette refusal. */
      let drained = stepped;
      for (let index = 0; index < 49; index += 1) {
        drained = runTitrationAction(drained, 'dispense', 'burette', 'flask', 100, spec, preset).state;
      }
      expect(drained.buretteHundredths).toBe(5000);
      const emptyBurette = runTitrationAction(drained, 'dispense', 'burette', 'flask', 5, spec, preset);
      expect(emptyBurette.refused).toBe(true);
      expect(emptyBurette.guidedCaption).toBe('Burette is empty — refill and zero before continuing.');
      expect(emptyBurette.state).toBe(drained);

      /* Discard resets the flask flags, keeps the reading and a charged pipette. */
      const charged = runTitrationAction(
        { ...stepped, pipetteLoaded: true, endpointReached: true },
        'discard-trial',
        'flask',
        null,
        null,
        spec,
        preset,
      );
      expect(charged.state.trialStartHundredths).toBe(165);
      expect(charged.state.buretteHundredths).toBe(165);
      expect(charged.state.titrandAdded).toBe(false);
      expect(charged.state.mediumAdded).toBe(false);
      expect(charged.state.temperatureC).toBe(27);
      expect(charged.state.warmedIdeally).toBe(true);
      expect(charged.state.swirled).toBe(true);
      expect(charged.state.endpointReached).toBe(false);
      expect(charged.state.pipetteLoaded).toBe(true);
      expect(charged.guidedCaption).toBe(
        'Flask discarded. Pipette fresh 20 mL ' + preset.ui.sentenceName + ' for the next trial.',
      );

      /* Fill after a completed trial resets reading, trial start and the endpoint latch. */
      const logged = play(preset, spec, [...firstTrialBeats(), LOG_TRIAL]);
      expect(logged.state.endpointReached).toBe(true);
      const afterDiscard = runTitrationAction(logged.state, 'discard-trial', 'flask', null, null, spec, preset).state;
      expect(afterDiscard.buretteHundredths).toBe(1600);
      const refill = runTitrationAction(afterDiscard, 'fill-burette', 'std-bottle', 'burette', null, spec, preset);
      expect(refill.refused).toBeUndefined();
      expect(refill.state.buretteHundredths).toBe(0);
      expect(refill.state.trialStartHundredths).toBe(0);
      expect(refill.state.endpointReached).toBe(false);
      expect(refill.state.buretteFilled).toBe(true);
}

function assertSeededReplay(preset: TitrationPreset): void {
  const steps = [5, 10, 50, 100, 7];
  for (let seed = 1; seed <= 60; seed += 1) {
    const rng = mulberry32(seed * 7919 + 13);
    {
        const spec = generateTitrationSpec(seed, 'exam', preset);
        let state = createInitialTitrationState(preset);
        let log: TitrationTableLog = [];
        for (let index = 0; index < 40; index += 1) {
          const action = ALL_ACTIONS[Math.floor(rng() * ALL_ACTIONS.length)];
          const endpoint = ACTION_ENDPOINTS[action];
          const step = action === 'dispense' ? steps[Math.floor(rng() * steps.length)] : null;
          const result = runTitrationAction(
            state,
            action,
            endpoint.actorId,
            endpoint.targetId,
            step,
            spec,
            preset,
          );
          if (result.event) {
            expect(result.refused).toBeUndefined();
            log = appendTitrationEvent(log, result.event);
            state = result.state;
          } else {
            expect(result.refused).toBe(true);
          }
        }
        const replayed = replayTitrationEvents(createInitialTitrationState(preset), log, spec, preset);
        expect(JSON.parse(JSON.stringify(replayed))).toEqual(JSON.parse(JSON.stringify(state)));
        /* Single-step apply === incremental. */
        let walk = createInitialTitrationState(preset);
        for (let index = 0; index < log.length; index += 1) {
          const applied = applyTitrationEvent(walk, log[index], spec, preset);
          expect(applied.event).not.toBeNull();
          walk = applied.state;
          expect(walk).toEqual(replayTitrationEvents(createInitialTitrationState(preset), log.slice(0, index + 1), spec, preset));
        }
        /* JSON round-trip is stable + zero clock/RNG fields. */
        const json = titrationTableLogToJson(log);
        expect(titrationTableLogFromJson(json)).toEqual(log);
        expect(titrationTableLogToJson(titrationTableLogFromJson(json))).toBe(json);
        expect(json.includes('time')).toBe(false);
        expect(json.includes('date')).toBe(false);
        expect(json.includes('random')).toBe(false);
        expect(json.includes('seed')).toBe(false);
    }
  }
}

describe('3. Reducer and replay determinism', () => {
  it('guards every action behind the gate and walks each che-02 transition + refusal', () => {
    assertReducerTransitions(CHE_02_PRESET);
  });

  it('guards every action behind the gate and walks each che-03 transition + refusal', () => {
    assertReducerTransitions(CHE_03_PRESET);
  });

  it('replays 60 seeded action sequences deep-equal for che-02', () => {
    assertSeededReplay(CHE_02_PRESET);
  });

  it('replays 60 seeded action sequences deep-equal for che-03', () => {
    assertSeededReplay(CHE_03_PRESET);
  });

  it('serialises events with a fixed key order, stable JSON and malformed input fallback', () => {
    const preset = CHE_02_PRESET;
    const spec = guidedSpec(preset);
    const { log } = play(preset, spec, [GATE, FILL, DRAW, DELIVER, MEDIUM, dispense(100), SWIRL, LOG_TRIAL]);
    for (const event of log) {
      if (event.action === 'dispense') {
        expect(Object.keys(event)).toEqual([
          'seq',
          'verb',
          'action',
          'actorId',
          'targetId',
          'stepHundredths',
          'reactionRuleId',
        ]);
      } else {
        expect(Object.keys(event)).toEqual(['seq', 'verb', 'action', 'actorId', 'targetId', 'reactionRuleId']);
        expect('stepHundredths' in event).toBe(false);
      }
      expect(event.reactionRuleId).toBe('tt-' + event.action);
      for (const key of Object.keys(event)) {
        expect(/time|date|random|seed/i.test(key)).toBe(false);
      }
    }
    expect(log.map((event) => event.seq)).toEqual(log.map((_, index) => index));
    expect(titrationTableLogFromJson('not json')).toEqual([]);
    expect(titrationTableLogFromJson('{"seq":1}')).toEqual([]);
    expect(titrationTableLogFromJson('')).toEqual([]);
    expect(titrationTableLogFromJson('[]')).toEqual([]);
    expect(titrationTableLogToJson([])).toBe('[]');
  });

  it('keeps the quip picker deterministic and outcome-blind across two different specs', () => {
    const preset = CHE_02_PRESET;
    const beats: Beat[] = [GATE, FILL, DRAW, DELIVER, MEDIUM, dispense(100), dispense(100), SWIRL, LOG_TRIAL, DISCARD];
    const collect = (spec: TitrationSpec) => {
      const { log } = play(preset, spec, beats);
      const picks: Array<string | null> = [];
      for (let index = 0; index < log.length; index += 1) {
        const slice = log.slice(0, index + 1);
        picks.push(pickLabTableQuip(TITRATION_TABLE_QUIPS[slice[index].verb], slice, slice[index].verb));
      }
      return picks;
    };
    const guided = collect(generateTitrationSpec(1, 'learn', preset));
    const exam = collect(generateTitrationSpec(4242, 'exam', preset));
    expect(exam).toEqual(guided);
    expect(collect(generateTitrationSpec(1, 'learn', preset))).toEqual(guided);
  });
});

/* ================================ group 4 ================================= */

function assertCanonicalFlow(preset: TitrationPreset): void {
  const spec = guidedSpec(preset);
  const firstFlow = play(preset, spec, firstTrialBeats());
      expect(firstFlow.state.buretteHundredths).toBe(1600);
      expect(deliveredHundredthsOf(firstFlow.state)).toBe(1600);
      expect(deriveTitrationFlaskState(firstFlow.state, spec, preset)).toBe('pale-pink');
      const endpointMilestones = firstFlow.results
        .flatMap((result) => result.milestones)
        .filter((milestone) => milestone === 'endpoint_reached');
      expect(endpointMilestones).toHaveLength(1);
      expect(firstFlow.results[firstFlow.results.length - 1].milestones).toEqual(['endpoint_reached']);
      expect(firstFlow.results[firstFlow.results.length - 1].guidedCaption).toBe(
        preset.indicator.endpointLabel + '! That is the endpoint — log this trial.',
      );
      expect(firstFlow.results[firstFlow.results.length - 1].examCaption).toBeNull();
      expect(deriveTitrationStage(firstFlow.state, spec, preset)).toBe('titrate');

      const firstLog = runTitrationAction(firstFlow.state, 'log-trial', 'flask', null, null, spec, preset);
      expect(firstLog.milestones).toEqual(['reading_recorded']);
      expect(firstLog.examCaption).toBe('Trial 1 logged.');
      expect(firstLog.state.trials).toHaveLength(1);
      expect(firstLog.state.trials[0].deliveredHundredths).toBe(1600);
      expect(deriveTitrationStage(firstLog.state, spec, preset)).toBe('titrate');

      const secondFlow = play(preset, spec, secondTrialBeats(), firstLog.state);
      expect(secondFlow.state.trials.map((trial) => trial.deliveredHundredths)).toEqual([1600, 1600]);
      const concordance = deriveTitrationConcordance(secondFlow.state.trials);
      expect(concordance.hasTwoConcordant).toBe(true);
      expect(concordance.meanHundredths).toBe(1600);
      expect(deriveTitrationStage(secondFlow.state, spec, preset)).toBe('calculate');
      for (const trial of secondFlow.state.trials) {
        expect(trial.deliveredHundredths).toBe(
          trialTitreHundredths(trial.initialHundredths, trial.finalHundredths),
        );
      }
      expect(secondFlow.state.trials[1].initialHundredths).toBe(1600);
      expect(secondFlow.state.trials[1].finalHundredths).toBe(3200);

      /* Third overshooting trial becomes an excluded outlier. */
      const third = play(
        preset,
        spec,
        [DISCARD, DRAW, DELIVER, MEDIUM, ...times(18, dispense(100)), SWIRL, LOG_TRIAL],
        secondFlow.state,
      );
      const withOutlier = deriveTitrationConcordance(third.state.trials);
      expect(third.state.trials.map((trial) => trial.deliveredHundredths)).toEqual([1600, 1600, 1800]);
      expect(withOutlier.concordantHundredths).toEqual([1600, 1600]);
      expect(withOutlier.outlierHundredths).toEqual([1800]);
      expect(withOutlier.meanHundredths).toBe(1600);
      expect(withOutlier.hasTwoConcordant).toBe(true);
}

function assertNonConcordantPair(preset: TitrationPreset): void {
  const spec = guidedSpec(preset);
  const first = play(preset, spec, [...firstTrialBeats(), LOG_TRIAL]);
  const second = play(
    preset,
    spec,
    [DISCARD, DRAW, DELIVER, MEDIUM, ...times(18, dispense(100)), SWIRL, LOG_TRIAL],
    first.state,
  );
  expect(second.state.trials.map((trial) => trial.deliveredHundredths)).toEqual([1600, 1800]);
  const concordance = deriveTitrationConcordance(second.state.trials);
  expect(concordance.hasTwoConcordant).toBe(false);
  expect(deriveTitrationStage(second.state, spec, preset)).toBe('titrate');
}

describe('4. Canonical guided flow (che-02 and che-03)', () => {
  it('runs the canonical che-02 flow: gate -> fill -> pipette -> medium -> 16.00 mL -> endpoint once -> concordant pair -> calculate', () => {
    assertCanonicalFlow(CHE_02_PRESET);
  });

  it('runs the canonical che-03 flow: gate -> fill -> pipette -> medium -> 16.00 mL -> endpoint once -> concordant pair -> calculate', () => {
    assertCanonicalFlow(CHE_03_PRESET);
  });

  it('keeps a non-concordant che-02 pair on the Titrate stage', () => {
    assertNonConcordantPair(CHE_02_PRESET);
  });

  it('keeps a non-concordant che-03 pair on the Titrate stage', () => {
    assertNonConcordantPair(CHE_03_PRESET);
  });
});

/* ================================ group 5 ================================= */

function assertFlaskHonesty(preset: TitrationPreset): void {
  const spec = guidedSpec(preset);

  const noIndicator = play(preset, spec, [
    GATE,
    FILL,
    DRAW,
    DELIVER,
    ...times(16, dispense(100)),
    SWIRL,
  ]);
  expect(noIndicator.state.mediumAdded).toBe(false);
  expect(deriveTitrationFlaskState(noIndicator.state, spec, preset)).toBe('colourless');
  expect(noIndicator.state.endpointReached).toBe(false);

  const titrating = play(preset, spec, [
    GATE,
    FILL,
    DRAW,
    DELIVER,
    MEDIUM,
    ...times(16, dispense(100)),
  ]);
  expect(deriveTitrationFlaskState(titrating.state, spec, preset)).toBe('transient-pink');
  const swirled = runTitrationAction(titrating.state, 'swirl', 'flask', null, null, spec, preset);
  expect(deriveTitrationFlaskState(swirled.state, spec, preset)).toBe('pale-pink');
  expect(swirled.state.endpointReached).toBe(true);

  const overshoot = play(preset, spec, [
    GATE,
    FILL,
    DRAW,
    DELIVER,
    MEDIUM,
    ...times(17, dispense(100)),
    dispense(50),
    dispense(10),
    SWIRL,
  ]);
  expect(deliveredHundredthsOf(overshoot.state)).toBe(1760);
  expect(deriveTitrationFlaskState(overshoot.state, spec, preset)).toBe('overshoot-magenta');
  expect(overshoot.state.endpointReached).toBe(false);
  expect(overshoot.results[overshoot.results.length - 1].guidedCaption).toContain('overshot');
  expect(overshoot.results[overshoot.results.length - 1].examCaption).toBeNull();
}

describe('5. Flask-state honesty through the table', () => {
  it('never shows the che-02 endpoint without the indicator and matches the engine at 1600 / 1760', () => {
    assertFlaskHonesty(CHE_02_PRESET);
  });

  it('never shows the che-03 endpoint without the indicator and matches the engine at 1600 / 1760', () => {
    assertFlaskHonesty(CHE_03_PRESET);
  });

  it('matches the frozen 1.00 mL near-endpoint window on both presets', () => {
    for (const preset of TABLE_PRESETS) {
      const spec = guidedSpec(preset);
      for (let delivered = 1500; delivered <= 1590; delivered += 10) {
        expect(isTitrationNearEndpoint(delivered, spec)).toBe(
          isWithinOneMlBelowEndpoint(delivered, spec.vTrueHundredths),
        );
      }
      for (const delivered of [1500, 1510, 1540, 1570, 1580]) {
        expect(isTitrationNearEndpoint(delivered, spec)).toBe(true);
        expect(isWithinOneMlBelowEndpoint(delivered, spec.vTrueHundredths)).toBe(true);
      }
      for (const delivered of [0, 100, 1490, 1590, 1600, 1610]) {
        expect(isTitrationNearEndpoint(delivered, spec)).toBe(false);
        expect(isWithinOneMlBelowEndpoint(delivered, spec.vTrueHundredths)).toBe(false);
      }
    }
  });

  it('maps flask states onto endpoint quality classes', () => {
    expect(endpointQualityOfState('pale-pink')).toBe('pale-pink');
    expect(endpointQualityOfState('overshoot-magenta')).toBe('overshoot');
    expect(endpointQualityOfState('muddy-brown')).toBe('muddy');
    const mapped: FlaskState[] = ['colourless', 'transient-pink'];
    for (const state of mapped) expect(endpointQualityOfState(state)).toBe('none');
  });
});

/* ================================ group 6 ================================= */

function assertVivaBrute(preset: TitrationPreset): void {
  let leaked = 0;
  let leakSeeds = 0;
  let guardedDiffers = 0;
  for (let seed = 1; seed <= 200; seed += 1) {
    const spec = generateTitrationSpec(seed, 'exam', preset);
    const prompt = pickTitrationTableViva(seed, 'exam', preset, spec);
    if (vivaPromptLeaksTitration(prompt, spec)) leaked += 1;
    const raw = pickTitrationViva(seed, 'exam', preset);
    if (vivaPromptLeaksTitration(raw, spec)) {
      leakSeeds += 1;
      if (prompt.id !== raw.id) guardedDiffers += 1;
    }
    expect(prompt).toEqual(pickTitrationTableViva(seed, 'exam', preset, spec));
    expect(preset.vivaBank).toContain(prompt);
  }
  expect(leaked, preset.labId).toBe(0);
  expect(leakSeeds, preset.labId).toBeGreaterThanOrEqual(1);
  expect(guardedDiffers, preset.labId).toBeGreaterThanOrEqual(1);

  const reachable = new Set<string>();
  for (let seed = 1; seed <= 500; seed += 1) {
    const spec = generateTitrationSpec(seed, 'exam', preset);
    reachable.add(pickTitrationTableViva(seed, 'exam', preset, spec).id);
  }
  expect(reachable.size, preset.labId).toBe(4);

  for (const mode of ['learn', 'auto-demo'] as const) {
    for (const seed of [1, 13, 99, 2027]) {
      const spec = generateTitrationSpec(seed, mode, preset);
      expect(pickTitrationTableViva(seed, mode, preset, spec)).toBe(preset.vivaBank[3]);
    }
  }
}

describe('6. Bridge viva guard brute force (che-02 and che-03, day-one rule)', () => {
  it('never leaks the seeded che-02 truth over 200 exam seeds and keeps all 4 prompts reachable', () => {
    assertVivaBrute(CHE_02_PRESET);
  });

  it('never leaks the seeded che-03 truth over 200 exam seeds and keeps all 4 prompts reachable', () => {
    assertVivaBrute(CHE_03_PRESET);
  });

  it('flags a constructed collision and passes non-numeric prompts', () => {
    const collisionSpec: TitrationSpec = {
      n1: 0.1,
      n2True: 0.08,
      vTrueHundredths: 1600,
      massPerLitreTrue: 2.92,
      v2Ml: 20,
      equivalentWeight: 36.5,
    };
    const collision = CHE_02_PRESET.vivaBank[3];
    expect(vivaPromptLeaksTitration(collision, collisionSpec)).toBe(true);
    expect(vivaPromptLeaksTitration(CHE_02_PRESET.vivaBank[0], collisionSpec)).toBe(false);
    expect(vivaPromptLeaksTitration(CHE_03_PRESET.vivaBank[0], collisionSpec)).toBe(false);
    const nonNumeric = {
      id: 'x',
      question: 'Why swirl the flask?',
      options: ['To mix', 'To warm'],
      correctIndex: 0,
      explanation: 'Swirling mixes the flask contents.',
    };
    expect(vivaPromptLeaksTitration(nonNumeric, collisionSpec)).toBe(false);
  });
});

/* ================================ group 7 ================================= */

describe('7. Staged che-01 exam-viva guard', () => {
  it('never leaks the seeded truth on the staged che-01 surface and proves the guard fires', () => {
    let leaked = 0;
    let guardedDiffers = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateTitrationSpec(seed, 'exam', CHE_01_PRESET);
      const prompt = pickStagedTitrationViva(seed, 'exam', CHE_01_PRESET, spec);
      if (stagedVivaLeaksTruth(prompt, spec)) leaked += 1;
      const raw = pickTitrationViva(seed, 'exam', CHE_01_PRESET);
      if (stagedVivaLeaksTruth(raw, spec) && prompt.id !== raw.id) guardedDiffers += 1;
      expect(prompt).toEqual(pickStagedTitrationViva(seed, 'exam', CHE_01_PRESET, spec));
      expect(CHE_01_PRESET.vivaBank).toContain(prompt);
    }
    expect(leaked).toBe(0);
    expect(guardedDiffers).toBeGreaterThanOrEqual(1);

    const reachable = new Set<string>();
    for (let seed = 1; seed <= 500; seed += 1) {
      const spec = generateTitrationSpec(seed, 'exam', CHE_01_PRESET);
      reachable.add(pickStagedTitrationViva(seed, 'exam', CHE_01_PRESET, spec).id);
    }
    expect(reachable.size).toBe(4);

    for (const mode of ['learn', 'auto-demo'] as const) {
      for (let seed = 1; seed <= 20; seed += 1) {
        const spec = generateTitrationSpec(seed, mode, CHE_01_PRESET);
        expect(pickStagedTitrationViva(seed, mode, CHE_01_PRESET, spec)).toBe(
          pickTitrationViva(seed, mode, CHE_01_PRESET),
        );
      }
    }
  });

  it('pins the staged guard call site and keeps the frozen engine untouched', () => {
    const rig = TITRATION_RIG_SOURCE['../../titration-rig/TitrationRig.tsx'] ?? '';
    expect(rig).toContain('pickStagedTitrationViva(seed, mode, preset, spec)');
    expect(rig).toContain("mode !== 'exam'");
    expect(rig).toContain('stagedVivaLeaksTruth');
    const engine = TITRATION_RIG_SOURCE['../../titration-rig/engine.ts'] ?? '';
    expect(engine.length).toBeGreaterThan(1000);
    expect(engine.includes('pickStagedTitrationViva')).toBe(false);
    expect(engine.includes('stagedVivaLeaksTruth')).toBe(false);
  });
});

/* ================================ group 8 ================================= */

const EXPECTED_CAPTIONS: Readonly<Record<string, readonly string[]>> = {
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

function assertDemoFrames(labId: (typeof TITRATION_TABLE_LAB_IDS)[number]): void {
  const expectedIds = [
    'lt-demo-fill',
    'lt-demo-pipette',
    'lt-demo-medium',
    'lt-demo-room',
    'lt-demo-flash',
    'lt-demo-endpoint',
    'lt-demo-concordant',
  ];
  {
      const wiring = getTitrationTableWiring(labId);
      const preset = wiring.preset;
      const frames = TITRATION_TABLE_DEMO_FRAMES[labId];
      expect(frames).toBe(wiring.demoFrames);
      expect(frames).toHaveLength(7);
      expect(new Set(frames.map((frame) => frame.id)).size).toBe(7);
      expect(frames.map((frame) => frame.id)).toEqual(expectedIds);
      expect(frames.map((frame) => frame.caption)).toEqual(EXPECTED_CAPTIONS[labId]);

      const spec = guidedSpec(preset);
      const initial = createInitialTitrationState(preset);
      const states: TitrationTableState[] = [];
      frames.forEach((frame, index) => {
        const state = replayTitrationEvents(initial, frame.events, spec, preset);
        states.push(state);
        expect(state.trials, frame.id).toBeDefined();
        expect(titrationTableObjectIds(labId)).toContain(frame.focusObjectId);
        expect(lastTableBeat(frame.events)).not.toBeNull();
        expect(MALAYALAM_RE.test(frame.caption)).toBe(false);
        if (index > 0) {
          const previous = frames[index - 1].events;
          expect(frame.events.slice(0, previous.length)).toEqual(previous);
        }
        /* A frame's last beat is legal: replaying its full events reproduces its state. */
        expect(replayTitrationEvents(initial, frame.events, spec, preset)).toEqual(state);
      });

      /* Frame 4 is the room-temperature frame: same prefix as frame 3. */
      expect(frames[3].events).toEqual(frames[2].events);
      /* Frame 6 lands on the pale-pink endpoint; frame 7 logs two concordant trials. */
      expect(deriveTitrationFlaskState(states[5], spec, preset)).toBe('pale-pink');
      expect(states[6].trials).toHaveLength(2);
      const concordance = deriveTitrationConcordance(states[6].trials);
      expect(concordance.hasTwoConcordant).toBe(true);
      expect(concordance.meanHundredths).toBe(1600);

      /* Close-up-verb frames: 0..4 end in a pour. */
      const words = frames.map((frame) => lastTableBeat(frame.events)?.verb);
      expect(words.slice(0, 5)).toEqual(['pour', 'pour', 'pour', 'pour', 'pour']);
      expect(words[5]).toBe('swirl');
      expect(words[6]).toBe('place');
      const actions = frames.map((frame) => frame.events[frame.events.length - 1].action);
      expect(actions.slice(0, 5)).toEqual([
        'fill-burette',
        'pipette-deliver',
        'add-medium',
        'add-medium',
        'dispense',
      ]);
  }
}

describe('8. Watch How demo frames', () => {
  it('ships 7 replayable che-02 prefix frames with verbatim captions and concordant endpoints', () => {
    assertDemoFrames('che-02-acidimetry-titration');
  });

  it('ships 7 replayable che-03 prefix frames with verbatim captions and concordant endpoints', () => {
    assertDemoFrames('che-03-alkalimetry-titration');
  });

  it('keeps the two labs on separate frame sets and clamps the index against the lab’s own 7 frames only', () => {
    expect(TITRATION_TABLE_DEMO_FRAMES['che-02-acidimetry-titration']).not.toBe(
      TITRATION_TABLE_DEMO_FRAMES['che-03-alkalimetry-titration'],
    );
    const clampIndex = (index: number, length: number) => Math.min(Math.max(0, index), length - 1);
    for (const labId of TITRATION_TABLE_LAB_IDS) {
      const frames = getTitrationTableWiring(labId).demoFrames;
      expect(frames).toBe(TITRATION_TABLE_DEMO_FRAMES[labId]);
      expect(frames).toHaveLength(7);
      expect(clampIndex(-5, frames.length)).toBe(0);
      expect(clampIndex(0, frames.length)).toBe(0);
      expect(clampIndex(3, frames.length)).toBe(3);
      expect(clampIndex(99, frames.length)).toBe(6);
    }
  });
});

/* ================================ group 9 ================================= */

function assertActivationMatrix(preset: TitrationPreset): void {
    const state = createInitialTitrationState(preset);
    const act = (carry: string | null, tapped: string) =>
      resolveTitrationActivation(carry, tapped, state, preset);

    expect(act(null, 'ghost')).toEqual({ kind: 'none', reason: 'That object is not on the bench.' });
    expect(act(null, 'burette')).toEqual({ kind: 'inspect' });
    expect(act(null, 'flask')).toEqual({ kind: 'inspect' });
    for (const id of ['std-bottle', 'given-bottle', 'medium-bottle', 'wash-bottle', 'pipette']) {
      expect(act(null, id)).toEqual({ kind: 'pick', objectId: id });
    }
    expect(act('std-bottle', 'std-bottle')).toEqual({ kind: 'put-down' });
    expect(act('std-bottle', 'burette')).toEqual({
      kind: 'action',
      action: 'fill-burette',
      actorId: 'std-bottle',
      targetId: 'burette',
    });
    expect(act('std-bottle', 'flask')).toEqual({
      kind: 'none',
      reason: 'The standard solution goes in the burette, not the flask.',
    });
    const givenRefusal = act('given-bottle', 'flask');
    expect(givenRefusal.kind).toBe('none');
    if (givenRefusal.kind === 'none') {
      expect(givenRefusal.reason).toContain('pipette');
      expect(givenRefusal.reason).toBe(
        'Use the 20 mL pipette: tap the pipette, then the given solution bottle, then the flask.',
      );
    }
    expect(act('pipette', 'given-bottle')).toEqual({
      kind: 'action',
      action: 'pipette-draw',
      actorId: 'pipette',
      targetId: 'given-bottle',
    });
    expect(act('pipette', 'flask')).toEqual({
      kind: 'action',
      action: 'pipette-deliver',
      actorId: 'pipette',
      targetId: 'flask',
    });
    expect(act('medium-bottle', 'flask')).toEqual({
      kind: 'action',
      action: 'add-medium',
      actorId: 'medium-bottle',
      targetId: 'flask',
    });
    expect(act('wash-bottle', 'flask')).toEqual({
      kind: 'action',
      action: 'wash-flask',
      actorId: 'wash-bottle',
      targetId: 'flask',
    });
    expect(act('wash-bottle', 'burette')).toEqual({
      kind: 'none',
      reason: 'Rinse the burette with the standard solution, not water.',
    });
    expect(act('std-bottle', 'pipette')).toEqual({
      kind: 'none',
      reason: preset.titrant.buretteLabel + ' and 20 mL pipette do not do anything together on this bench.',
    });

    /* Total over the full ordered pair matrix (no throw, closed kind set). */
    const kinds = new Set(['pick', 'put-down', 'inspect', 'action', 'none']);
    for (const carry of [null, ...ALL_OBJECT_IDS]) {
      for (const tapped of [...ALL_OBJECT_IDS, 'ghost']) {
        const result = act(carry, tapped);
        expect(kinds.has(result.kind), String(carry) + ' -> ' + tapped).toBe(true);
        if (result.kind === 'action') {
          expect(ALL_ACTIONS).toContain(result.action);
        }
      }
    }
}

describe('9. Activation and tap contract', () => {
  it('walks the full che-02 pair matrix, refusals and unknown-id fallbacks', () => {
    assertActivationMatrix(CHE_02_PRESET);
  });

  it('walks the full che-03 pair matrix, refusals and unknown-id fallbacks', () => {
    assertActivationMatrix(CHE_03_PRESET);
  });

  it('keeps singleTargetVerbs unchanged for the salt kinds', () => {
    const tube = createLabObject({ id: 'tube-1', kind: 'test-tube', label: 'Tube 1', slotId: 'rack-1' });
    expect(singleTargetVerbs(tube)).toEqual(['swirl', 'cap']);
    const filled = {
      ...tube,
      contents: { kind: 'solution' as const, reagents: ['x'], volumeMl: 20 },
    };
    expect(singleTargetVerbs(filled)).toEqual(['swirl', 'drain', 'cap']);
    const beaker = createLabObject({ id: 'beaker', kind: 'beaker', label: 'Beaker', slotId: 'bench' });
    expect(singleTargetVerbs(beaker)).toEqual(['swirl', 'cap']);
    const burner = createLabObject({ id: 'burner', kind: 'burner', label: 'Burner', slotId: 'bench' });
    expect(singleTargetVerbs(burner)).toEqual([]);
    const set = createTableObjectSet([tube]);
    expect(set.objects[0].id).toBe('tube-1');
  });

  it('offers no single-target toolbar on the burette or pipette, only on the flask vessel', () => {
    const burette = createLabObject({ id: 'burette', kind: 'burette', label: 'Burette', slotId: 'bench' });
    const pipette = createLabObject({ id: 'pipette', kind: 'pipette', label: 'Pipette', slotId: 'bench' });
    const flask = createLabObject({ id: 'flask', kind: 'conical-flask', label: 'Flask', slotId: 'bench' });
    expect(singleTargetVerbs(burette)).toEqual([]);
    expect(singleTargetVerbs(pipette)).toEqual([]);
    expect(singleTargetVerbs(flask)).toEqual(['swirl', 'cap']);
    expect(isVessel(flask)).toBe(true);
    expect(isVessel(burette)).toBe(false);
  });
});

/* ================================ group 10 ================================ */

const QUIP_FORBIDDEN =
  /pink|orange|magenta|muddy|endpoint|KMnO|NaOH|HCl|oxalic|sulphat|carbonate|chloride|nitrate|acetate|titre/i;
const ALLOWED_ACTIONS = [
  'principle_confirmed',
  'setup_complete',
  'reading_recorded',
  'endpoint_reached',
  'focus_locked',
  'auto_demo_step',
  'reset',
];
const COACH_TARGETS = [
  'titration-pregate',
  'lt-obj-burette',
  'lt-stopcock-pad',
  'lt-log-btn',
  'lt-trial-panel',
  'lt-calc',
  'lt-submit-btn',
];

function assertCoachSteps(labId: (typeof TITRATION_TABLE_LAB_IDS)[number]): void {
  const steps = TITRATION_TABLE_COACH_STEPS[labId];
  expect(steps).toHaveLength(7);
  expect(new Set(steps.map((step) => step.id)).size).toBe(7);
  expect(steps.map((step) => step.targetId)).toEqual(COACH_TARGETS);
  for (const step of steps) {
    expect(step.id.startsWith('lt-coach-')).toBe(true);
    expect(typeof step.text).toBe('string');
    expect(MALAYALAM_RE.test(step.text as string)).toBe(false);
    if (step.clue !== undefined) {
      expect(typeof step.clue).toBe('string');
      expect(MALAYALAM_RE.test(step.clue as string)).toBe(false);
    }
    for (const line of Object.values(step.mistakes ?? {})) {
      expect(typeof line).toBe('string');
      expect(MALAYALAM_RE.test(line as string)).toBe(false);
    }
    const completion = step.completion;
    expect(completion).toBeDefined();
    if (!completion) continue;
    if (completion.type === 'action') {
      expect(ALLOWED_ACTIONS).toContain(completion.event);
    } else if (completion.type === 'readings') {
      expect(Number.isInteger(completion.count) && completion.count > 0).toBe(true);
    } else {
      expect(completion.type).toBe('manual');
    }
  }
  expect(steps[6].completion).toEqual({ type: 'manual' });
}

function collectDemoQuips(preset: TitrationPreset): Array<string | null> {
  const beats: Beat[] = [
    GATE,
    FILL,
    DRAW,
    DELIVER,
    MEDIUM,
    ...times(16, dispense(100)),
    SWIRL,
    LOG_TRIAL,
    DISCARD,
  ];
  const spec = guidedSpec(preset);
  const { log } = play(preset, spec, beats);
  const picks: Array<string | null> = [];
  for (let index = 0; index < log.length; index += 1) {
    const slice = log.slice(0, index + 1);
    picks.push(pickLabTableQuip(TITRATION_TABLE_QUIPS[slice[index].verb], slice, slice[index].verb));
  }
  return picks;
}

describe('10. Coach steps, quips and copy hygiene', () => {
  it('ships 7 plain-string che-02 coach steps with closed completion vocabulary', () => {
    assertCoachSteps('che-02-acidimetry-titration');
  });

  it('ships 7 plain-string che-03 coach steps with closed completion vocabulary', () => {
    assertCoachSteps('che-03-alkalimetry-titration');
    expect(Object.keys(TITRATION_TABLE_COACH_STEPS).sort()).toEqual([...TITRATION_TABLE_LAB_IDS].sort());
  });

  it('covers all 10 verbs with non-empty, chemistry-free quip pools', () => {
    expect(TABLE_VERBS).toHaveLength(10);
    for (const verb of TABLE_VERBS) {
      const pool = TITRATION_TABLE_QUIPS[verb];
      expect(pool.length, verb).toBeGreaterThan(0);
      for (const line of pool) {
        expect(typeof line).toBe('string');
        expect(MALAYALAM_RE.test(line)).toBe(false);
        expect(QUIP_FORBIDDEN.test(line), line).toBe(false);
      }
    }
  });

  it('picks the same outcome-blind quips for che-02 and che-03 on the same beats', () => {
    expect(collectDemoQuips(CHE_03_PRESET)).toEqual(collectDemoQuips(CHE_02_PRESET));
  });

  it('keeps the kernel idle prompt and guidance strings unchanged plus the new glassware lines', () => {
    expect(IDLE_PROMPT_TEXT).toBe('Tap anything on the bench to pick it up');
    expect(carryGuidanceFor('reagent-bottle')).toBe('Tap a vessel on the bench to pour it.');
    expect(carryGuidanceFor('wash-bottle')).toBe('Tap a vessel on the bench to pour it.');
    expect(carryGuidanceFor('burner')).toBe('Tap a vessel on the bench to heat it.');
    expect(carryGuidanceFor('salt-container')).toContain('scoop');
    expect(carryGuidanceFor('glass-rod')).toContain('stir');
    expect(carryGuidanceFor('burette')).toBe('The burette is clamped — use the stopcock pad to run it.');
    expect(carryGuidanceFor('conical-flask')).toBe('The flask sits on the tile — swirl or log a trial from the bench.');
    expect(carryGuidanceFor('pipette')).toBe('Tap the given solution bottle to fill it, or the flask to deliver.');
    expect(TITRATION_TABLE_STOPS).toEqual({ streamHalf: 50, streamFull: 100, dropFine: 5, dropStandard: 10 });
    expect(TITRATION_TABLE_STAGE_ORDER).toEqual(['gate', 'setup', 'titrate', 'calculate']);
    expect(TITRATION_TABLE_STAGE_LABELS).toEqual({
      gate: 'Gate',
      setup: 'Setup',
      titrate: 'Titrate',
      calculate: 'Calculate',
    });
    expect(TITRATION_TABLE_BADGES['che-02-acidimetry-titration']).toBe('Acidimetry');
    expect(TITRATION_TABLE_BADGES['che-03-alkalimetry-titration']).toBe('Alkalimetry');
    expect(TITRATION_TABLE_SUBMIT_LABEL).toBe('Submit Attempt & Grade (5 Verified Marks)');
    expect(TITRATION_TABLE_EXAM_PLACEHOLDERS).toEqual({ v1: 'mean V1 in mL', n2: 'N2 in N', mass: 'mass in g/L' });
    expect(TITRATION_TABLE_GUIDED_PLACEHOLDERS(CHE_02_PRESET)).toEqual({
      v1: 'e.g. 16.00 mL',
      n2: 'e.g. 0.0800 N',
      mass: 'e.g. 2.92 g/L',
    });
    expect(TITRATION_TABLE_GUIDED_PLACEHOLDERS(CHE_03_PRESET).mass).toBe('e.g. 3.20 g/L');
    expect(isTitrationTableLab('che-02-acidimetry-titration')).toBe(true);
    expect(isTitrationTableLab('che-03-alkalimetry-titration')).toBe(true);
    expect(isTitrationTableLab('che-01-kmno4-oxalic-titration')).toBe(false);
    expect(isTitrationTableLab('che-04-salt-analysis')).toBe(false);
    expect(titrationTableLabIdOf('che-01-kmno4-oxalic-titration')).toBeNull();
    expect(titrationTableLabIdOf('che-03-alkalimetry-titration')).toBe('che-03-alkalimetry-titration');
  });

  it('computes calculator field checks with the frozen tolerances and N-unit hint', () => {
    const preset = CHE_02_PRESET;
    const spec = guidedSpec(preset);
    expect(checkTitrationCalcField('v1', '16.00 mL', spec, null, preset).ok).toBe(false);
    expect(checkTitrationCalcField('v1', '16.00 mL', spec, 1600, preset).ok).toBe(true);
    expect(checkTitrationCalcField('v1', '15.90 mL', spec, 1600, preset).ok).toBe(false);
    expect(checkTitrationCalcField('n2', '0.0800 N', spec, 1600, preset).ok).toBe(true);
    const unitHint = checkTitrationCalcField('n2', '0.08 g/L', spec, 1600, preset);
    expect(unitHint.ok).toBe(false);
    expect(unitHint.hint).toBe('Use Normality unit N (e.g. 0.08 N)');
    expect(checkTitrationCalcField('mass', '2.92 g/L', spec, 1600, preset).ok).toBe(true);
    expect(checkTitrationCalcField('mass', '3.00 g/L', spec, 1600, preset).ok).toBe(false);
  });
});

/* ================================ group 11 ================================ */

describe('11. Catalog and index migration (narrowed)', () => {
  it('moves only che-02 and che-03 catalog rows onto the Lab Table and pins che-01 on the staged rig', () => {
    for (const labId of TITRATION_TABLE_LAB_IDS) {
      const lab = catalogLab(labId);
      const preset = getTitrationTableWiring(labId).preset;
      expect(lab.apparatusId, labId).toBe('app-lab-table');
      expect(lab.status, labId).toBe('live');
      expect(lab.marks, labId).toBeNull();
      expect(lab.section, labId).toBe('quantitative');
      expect(emptyContentsOf(lab)).toEqual([...preset.observationKeys]);
      expect(lab.imperfectionsSupported).toEqual(['buretteOvershoot', 'parallaxOffset', 'reactionDelay']);
      expect(lab.vivaBank).toHaveLength(4);
      expect(new Set((lab.vivaBank ?? []).map((item) => item.id)).size).toBe(4);
      expect(lab.faultDebugger).toHaveLength(3);
      expect(Object.keys(lab)).toHaveLength(16);
    }
    expect(catalogLab('che-01-kmno4-oxalic-titration').apparatusId).toBe('app-titration-rig');
    expect(catalogLab('che-04-salt-analysis').apparatusId).toBe('app-lab-table');
    expect(catalogLab('che-05-organic-functional-groups').apparatusId).toBe('app-test-tube-rack');
  });

  it('flips the che-02 / che-03 index rows and keeps che-01, che-04, che-05 and the zoo rows pinned', () => {
    for (const labId of TITRATION_TABLE_LAB_IDS) {
      const row = index.labs.find((entry) => entry.id === labId);
      expect(row?.status, labId).toBe('live');
      expect(row?.apparatusId, labId).toBe('app-lab-table');
    }
    expect(index.labs.find((entry) => entry.id === 'che-01-kmno4-oxalic-titration')?.apparatusId).toBe(
      'app-titration-rig',
    );
    expect(index.labs.find((entry) => entry.id === 'che-04-salt-analysis')?.apparatusId).toBe('app-lab-table');
    const che05Row = index.labs.find((entry) => entry.id === 'che-05-organic-functional-groups');
    expect(che05Row?.status).toBe('live');
    expect(che05Row?.apparatusId).toBe('app-test-tube-rack');
    for (const id of ['zoo-01-biomolecule-tests', 'zoo-02-urine-analysis']) {
      const row = index.labs.find((entry) => entry.id === id);
      expect(row?.status, id).toBe('live');
      expect(row?.apparatusId, id).toBe('app-lab-table');
    }
    expect(index.subjects.find((entry) => entry.subject === 'chemistry')?.labCount).toBe(5);
    expect(
      index.labs.filter((entry) => entry.subject === 'chemistry' && entry.status === 'live'),
    ).toHaveLength(5);
    expect(hasApparatus('app-lab-table')).toBe(true);
    expect(hasApparatus('app-titration-rig')).toBe(true);
  });

  it('keeps the two migrated rows free of Malayalam Unicode', () => {
    for (const labId of TITRATION_TABLE_LAB_IDS) {
      expect(MALAYALAM_RE.test(JSON.stringify(catalogLab(labId)))).toBe(false);
      expect(MALAYALAM_RE.test(JSON.stringify(index.labs.find((entry) => entry.id === labId)))).toBe(false);
    }
  });
});

/* ================================ group 12 ================================ */

describe('12. Zero-blue and raw-source audit across the new modules', () => {
  it('keeps every titration hex warm and unique', () => {
    const hexes = listTitrationTableHexes();
    expect(hexes.length).toBeGreaterThan(10);
    expect(hexes.length).toBe(new Set(hexes).size);
    expect(hexes).toContain('#9E1B52');
    expect(hexes).toContain('#FFF4E6');
    expect(hexes).toContain('#F7C6D4');
    expect(hexes).toContain('#F2C544');
    expect(hexes).toContain('#E08A2E');
    expect(hexes).toContain('#C0392B');
    for (const hex of hexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex), hex).toBe(false);
    }
    for (const hex of listPresetHexes()) expect(hexes).toContain(hex);
  });

  it('audits every lab-table rig module for blue utilities, URLs, Malayalam, governance refs and unseeded randomness', () => {
    const files = Object.entries(RIG_SOURCE);
    expect(files.length).toBeGreaterThanOrEqual(9);
    const NEW_TITRATION_FILES = [
      '../titrationTableLab.ts',
      '../titrationTableCoachSteps.ts',
      '../TitrationLabTable.tsx',
      '../TitrationTablePanel.tsx',
    ];
    for (const path of NEW_TITRATION_FILES) {
      expect(RIG_SOURCE[path], path).toBeDefined();
    }
    for (const [path, content] of files) {
      expect(content.length, path).toBeGreaterThan(50);
      expect(BLUE_CLASS_RE.test(content), path).toBe(false);
      expect(MALAYALAM_RE.test(content), path).toBe(false);
      expect(content.includes(UNSEEDED_RANDOM), path).toBe(false);
      expect(/https?:\/\//.test(content), path).toBe(false);
      expect(/<img[^>]+src=["']https?:/i.test(content), path).toBe(false);
      expect(/<image[^>]+href=["']https?:/i.test(content), path).toBe(false);
      expect(GOVERNANCE_RE.test(content), path).toBe(false);
      expect(PRIVATE_FILES_RE.test(content), path).toBe(false);
      if (NEW_TITRATION_FILES.includes(path)) {
        expect(/from\s+['"][^'"]*test-tube-rack/.test(content), path).toBe(false);
        expect(content.includes("'../titration-rig/index'"), path).toBe(false);
      }
      const hexes = content.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of hexes) {
        expect(isBlueDominantHex(hex), path + ' -> ' + hex).toBe(false);
      }
    }
  });

  it('scopes the new titration files to the direct bridge call contract and touch-sized panel rows', () => {
    const bridge = RIG_SOURCE['../titrationTableLab.ts'] ?? '';
    expect(bridge).toContain('trialObservationValues(');
    const panel = RIG_SOURCE['../TitrationTablePanel.tsx'] ?? '';
    expect(panel).toContain('min-h-11');
    expect(panel).toContain('whitespace-normal');
    expect(panel).toContain('data-pregate-lock="locked"');
    expect(panel).toContain('data-pregate-lock="unlocked"');
    expect(panel).toContain('id="titration-pregate"');
    expect(panel).toContain('name={\'titration-gate-\' + item.key}');
    expect(panel).toContain('id="titration-gate-start"');
  });

  it('ships the keyboard/tap dirs for every new element id and renders the gate SSR-clean', () => {
    const panel = RIG_SOURCE['../TitrationTablePanel.tsx'] ?? '';
    const component = RIG_SOURCE['../TitrationLabTable.tsx'] ?? '';
    const combined = panel + '\n' + component;
    for (const id of [
      'lt-status-strip',
      'lt-setup-checklist',
      'lt-stopcock-pad',
      'lt-stopcock-stream-half',
      'lt-stopcock-stream-full',
      'lt-stopcock-drop-fine',
      'lt-stopcock-drop-standard',
      'lt-near-endpoint-hint',
      'lt-titration-swirl',
      'lt-discard-btn',
      'lt-trial-panel',
      'lt-log-btn',
      'lt-calc',
      'lt-calc-open',
      'lt-v1-input',
      'lt-n2-input',
      'lt-mass-input',
      'lt-check-',
      'lt-viva',
      'lt-submit-btn',
      'lt-log-panel',
      'lt-readiness',
      'lt-reveal-card',
      'lt-coach-card',
    ]) {
      expect(combined.includes(id), id).toBe(true);
    }
    expect(combined.includes('lt-obj-burner')).toBe(false);
  });

  it('SSR-renders the gate card with compat ids, labels only and no item detail in Exam Test', () => {
    const markup = renderToStaticMarkup(
      createElement(TitrationGateCard, {
        items: CHE_02_PRESET.preGateItems,
        checks: {},
        onToggle: () => undefined,
        allTicked: false,
        complete: false,
        locked: true,
        examMode: true,
        timeRemainingSeconds: 300,
        feedback: null,
        titrantName: 'NaOH',
        disabled: false,
        collapsed: false,
        onStart: () => undefined,
      }),
    );
    expect(markup).toContain('id="titration-pregate"');
    expect(markup).toContain('name="titration-gate-examinerSupplied"');
    expect(markup).toContain('id="titration-gate-start"');
    expect(markup).toContain('data-pregate-lock="locked"');
    /* Exam Test hides the item detail lines but keeps the labels. */
    expect(markup).not.toContain('The examiner gives standard NaOH of known Normality N1.');
    expect(typeof TitrationGateCard).toBe('function');
    expect(typeof TitrationTablePanel).toBe('function');
    expect(typeof LabTableBarrel.TitrationLabTable).toBe('function');
    expect(typeof LabTableBarrel.TitrationTablePanel).toBe('function');
    expect(typeof LabTableBarrel.TitrationGateCard).toBe('function');
    expect(LabTableBarrel.TITRATION_TABLE_LAB_IDS).toBe(TITRATION_TABLE_LAB_IDS);
  });

  it('renders the BuretteGauge inside a 100 x 100 SVG shell with the meniscus marked in the scene source', () => {
    const art = RIG_SOURCE['../TitrationTablePanel.tsx'] ?? '';
    expect(art.length).toBeGreaterThan(50);
    const object = {
      id: 'burette',
      kind: 'burette' as const,
      label: 'Burette (50 mL)',
      slotId: 'bench-burette',
      contents: { kind: 'solution' as const, reagents: ['titrant'], volumeMl: 34, tintHex: '#F7ECD4', meniscus: 'lower' as const },
      capped: false,
      hot: false,
      used: true,
      lit: false,
    };
    expect(buretteReadingHundredths(object)).toBe(1600);
    const html = renderToStaticMarkup(
      createElement('svg', { viewBox: '0 0 100 100' }, createElement(BuretteGauge, { object, showReadout: false })),
    );
    expect(html).toContain('data-burette-gauge="true"');
    expect(html.includes('mL')).toBe(false);
    expect(html.includes('data-gauge-readout')).toBe(false);
  });
});

/* ================================ group 13 ================================ */

describe('13. Staged-route byte-stability pins (che-01)', () => {
  it('keeps the staged rig registered and untampered apart from the declared guard', () => {
    const registry = Object.values(REGISTRY_SOURCE)[0] ?? '';
    expect(registry.length).toBeGreaterThan(500);
    expect(registry).toContain("id: 'app-titration-rig'");
    expect(registry).toContain("import('./titration-rig/TitrationRig')");
    expect(registry).toContain("id: 'app-lab-table'");
    expect(registry).toContain("import('./lab-table/LabTable')");

    const rig = TITRATION_RIG_SOURCE['../../titration-rig/TitrationRig.tsx'] ?? '';
    expect(rig).toContain('pickStagedTitrationViva(seed, mode, preset, spec)');
    expect(rig).toContain('export function stagedVivaLeaksTruth(');
    expect(rig).toContain('export function pickStagedTitrationViva(');

    expect(catalogLab('che-01-kmno4-oxalic-titration').apparatusId).toBe('app-titration-rig');
    expect(index.labs.find((entry) => entry.id === 'che-01-kmno4-oxalic-titration')?.status).toBe('live');
  });

  it('keeps the frozen staged presentation and engine files present in call-only shape', () => {
    expect(typeof MeniscusLoupe).toBe('function');
    expect(typeof TitrationSvg).toBe('function');
    expect(typeof PreGateCard).toBe('function');
    expect(typeof CalculationForm).toBe('function');

    /* The frozen engine files remain present and call-only. */
    for (const frozen of [
      '../../titration-rig/engine.ts',
      '../../titration-rig/titrationPresets.ts',
      '../../titration-rig/titrationCoachSteps.ts',
      '../../titration-rig/benchStage.ts',
      '../../titration-rig/TitrationSvg.tsx',
      '../../titration-rig/MeniscusLoupe.tsx',
      '../../titration-rig/PreGateCard.tsx',
      '../../titration-rig/CalculationForm.tsx',
      '../../titration-rig/index.ts',
    ]) {
      expect((TITRATION_RIG_SOURCE[frozen] ?? '').length, frozen).toBeGreaterThan(50);
    }
    expect(TITRATION_RIG_SOURCE['../../titration-rig/titrationCoachSteps.ts'] ?? '').not.toContain(
      'titrationTableLab',
    );
  });

  it('exposes the meta, reveal and demo helpers for the post-submit evidence contract', () => {
    const preset = CHE_03_PRESET;
    const spec = guidedSpec(preset);
    const flow = play(preset, spec, [...firstTrialBeats(), LOG_TRIAL, ...secondTrialBeats()]);
    const meta = buildTitrationTableMeta({
      spec,
      seed: 4242,
      log: flow.log,
      concordantTrials: 2,
      loggedTrials: 2,
      endpointQuality: 'pale-pink',
    });
    expect(meta.n1).toBe('0.10');
    expect(meta.vTrue).toBe('16.00');
    expect(meta.n2True).toBe('0.0800');
    expect(meta.massPerLitreTrue).toBe('3.20');
    expect(meta.concordantTrials).toBe(2);
    expect(meta.loggedTrials).toBe(2);
    expect(meta.endpointQuality).toBe('pale-pink');
    expect(typeof meta.attemptId).toBe('string');
    expect(typeof meta.tableLog).toBe('string');
    expect(titrationTableLogFromJson(meta.tableLog as string)).toEqual(flow.log);
    expect(meta.tableLog).toBe(titrationTableLogToJson(flow.log));

    const reveal = buildTitrationTableReveal(spec, preset);
    expect(reveal.title).toBe('Reference Values & Viva Explanation');
    expect(reveal.ariaLabel).toBe('Reference values and viva explanation');
    expect(reveal.lines[0]).toBe(
      'Standard HCl N1 = 0.10 N · True endpoint V1 = 16.00 mL · NaOH N2 = 0.0800 N · Mass per litre = 3.20 g/L',
    );
    expect(formatBuretteReading(1600)).toBe('16.00');
  });
});
