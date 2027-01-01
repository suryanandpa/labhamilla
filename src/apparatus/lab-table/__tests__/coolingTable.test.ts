import { describe, expect, it } from 'vitest';
import physicsCatalogJson from '@data/syllabus/physics/catalog.json';
import chemistryCatalogJson from '@data/syllabus/chemistry/catalog.json';
import syllabusIndexJson from '@/data/syllabusIndex.data.json';
import { hasApparatus, listApparatusIds } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import { IDLE_PROMPT_TEXT, TABLE_VERBS, carryGuidanceFor } from '@/apparatus/shared/lab-table/verbs';
import { lastTableBeat, pickLabTableQuip } from '@/apparatus/shared/lab-table/eventLog';
import {
  MIN_HIT_PX,
  TABLE_BREAKPOINTS,
  buildTableLayout,
  hitTest,
} from '@/apparatus/shared/lab-table/scene/geometry';
import { mulberry32, randomInt } from '@/utils/seededRandom';
import { gradePhysicsAttempt } from '@/utils/rubricGrader';
import {
  COOLING_TABLE_BADGE,
  COOLING_TABLE_DEMO_FRAMES,
  COOLING_TABLE_EXAM_PLACEHOLDERS,
  COOLING_TABLE_FORMULA_OPTIONS,
  COOLING_TABLE_GUIDED_PLACEHOLDERS,
  COOLING_TABLE_LABELS,
  COOLING_TABLE_LAB_IDS,
  COOLING_TABLE_OBJECT_IDS,
  COOLING_TABLE_STAGE_LABELS,
  COOLING_TABLE_STAGE_ORDER,
  COOLING_TABLE_SUBMIT_LABEL,
  LEARN_COOLING,
  ROC_DELAY_XOR,
  ROC_EXCESS_TOL_C,
  ROC_K_MAX_MILLI,
  ROC_K_MIN_MILLI,
  ROC_K_TOL_PCT,
  ROC_READINGS,
  ROC_SPEC_XOR,
  ROC_TEMP_TOL_C,
  ROC_THETA0_MAX_TT,
  ROC_THETA0_MIN_TT,
  ROC_THETA_START_MAX_TT,
  ROC_THETA_START_MIN_TT,
  ROC_TIME_TOL_MIN,
  ROC_VIVA_POOL,
  ROC_VIVA_SKIP_BAND,
  ROC_VIVA_WORKED_K,
  ROC_VIVA_XOR,
  appendCoolingEvent,
  applyCoolingEvent,
  buildCoolingSpec,
  buildCoolingTableMeta,
  buildCoolingTableReveal,
  checkCoolingKInput,
  coolingCurrentThetaC,
  coolingExcessC,
  coolingLog10Excess,
  coolingTableLabIdOf,
  coolingTableLayoutEntries,
  coolingTableLogFromJson,
  coolingTableLogToJson,
  coolingTableObjectIds,
  coolingTableObjectSet,
  coolingTableObservationValues,
  coolingTableShelfLegend,
  coolingThetaC,
  computeReadingOffsetMin,
  createInitialCoolingState,
  deriveCoolingStage,
  deriveCoolingTableAttempt,
  deriveCoolingTableReadiness,
  eligibleVivaPool,
  excludedCoolingVivaId,
  generateCoolingSpec,
  getCoolingTableWiring,
  gradeCoolingAttempt,
  isCoolingTableLab,
  listCoolingTableHexes,
  parseDegreesCInput,
  parseMinutesInput,
  parsePlainSciNumber,
  pickCoolingTableViva,
  pickCoolingViva,
  replayCoolingEvents,
  resolveCoolingActivation,
  runCoolingAction,
  coolingVivaPromptSafe,
  type CoolingAttemptInput,
  type CoolingAttemptRow,
  type CoolingFormulaChecks,
  type CoolingSpec,
  type CoolingTableActionKind,
  type CoolingTableLog,
} from '../coolingTableLab';
import { COOLING_TABLE_COACH_STEPS, COOLING_TABLE_QUIPS } from '../coolingTableCoachSteps';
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

const REGISTRY_SOURCE = import.meta.glob('../../registry.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

function rigFile(name: string): string {
  const entry = Object.entries(RIG_SOURCE).find(([path]) => path.split('/').pop() === name);
  return entry ? entry[1] : '';
}

function registryRawSource(): string {
  const entry = Object.entries(REGISTRY_SOURCE).find(([path]) => path.endsWith('registry.ts'));
  return entry ? entry[1] : '';
}

interface CatalogRow {
  id: string;
  subject: string;
  section: string;
  marks: number | null;
  status: string;
  apparatusId: string | null;
  title: string;
  shortDescription: string;
  aim: string;
  principleAndFormula: { summary: string; formulas: string[] };
  imperfectionsSupported: string[];
  observationSchema: Array<{ key: string; label: string; unit: string; decimals?: number }>;
  graphSchema: {
    xKey: string;
    yKey: string;
    title: string;
    xLabel: string;
    yLabel: string;
    curveType: string;
    analysisHint: string;
  };
  recordBlueprint: {
    aim: string;
    apparatus: string[];
    principle: string;
    formulas: string[];
    diagramNote: string;
    procedure: string[];
    tabularNote: string;
    calculation: string;
    result: string;
  };
  vivaBank: Array<{ id: string; difficulty: string; question: string; answer: string }>;
  faultDebugger: Array<{ id: string; symptom: string; cause: string; fix: string }>;
  videoSlot: null;
}

interface IndexRow {
  id: string;
  subject: string;
  section: string;
  marks: number | null;
  status: string;
  apparatusId: string | null;
}

const physicsCatalog = physicsCatalogJson as unknown as {
  version: string;
  sectionOrder: string[];
  rubric: {
    totalMarks: number;
    recordMarks: number;
    vivaMarks: number | null;
    preGateMarks: number | null;
    criteria: Array<{ id: string; marks: number | null; verified: boolean }>;
    rules: string[];
  };
  labs: CatalogRow[];
};

const syllabusIndex = syllabusIndexJson as unknown as {
  subjects: Array<{ subject: string; labCount: number }>;
  labs: IndexRow[];
};

const DELETED_IDS = [
  'phy-a-07-resonance-column',
  'phy-a-08-sonometer',
  'phy-a-09-capillary-rise',
  'phy-a-10-viscosity',
  'phy-a-11-specific-heat',
  'phy-b-09-travelling-microscope',
  'phy-b-12-sonometer-ac',
] as const;

function rowsForSpec(spec: CoolingSpec): CoolingAttemptRow[] {
  return spec.readings.map((reading) => {
    const tempText = reading.thetaTrueC.toFixed(1);
    const ownExcess = (Number(tempText) - spec.theta0C).toFixed(1);
    return {
      trialSlot: reading.index,
      timeRaw: reading.tMin.toFixed(1),
      tempRaw: tempText,
      excessRaw: ownExcess,
    };
  });
}

function truthsForSpec(spec: CoolingSpec) {
  return spec.readings.map((reading) => ({
    index: reading.index,
    tMin: reading.tMin,
    thetaTrueC: reading.thetaTrueC,
  }));
}

function perfectInput(spec: CoolingSpec): CoolingAttemptInput {
  return {
    spec,
    trueReadingOffsetMin: 0,
    formulaFlags: { proportionality: true, rateEquation: true, logLinear: true, summaryLaw: true },
    surroundingsNoted: true,
    filled: true,
    rows: rowsForSpec(spec),
    truths: truthsForSpec(spec),
    kFromSlopeResult: spec.kPerMin.toFixed(3),
    vivaCorrect: true,
  };
}

function emptyFlags(): CoolingFormulaChecks {
  return { proportionality: false, rateEquation: false, logLinear: false, summaryLaw: false };
}

function emptyInput(spec: CoolingSpec): CoolingAttemptInput {
  return {
    spec,
    trueReadingOffsetMin: 0,
    formulaFlags: emptyFlags(),
    surroundingsNoted: false,
    filled: false,
    rows: [],
    truths: [],
    kFromSlopeResult: '',
    vivaCorrect: false,
  };
}

/* ================================ group 1 ================================= */

describe('1. Inventory, labels and layout', () => {
  it('defines six table objects (two shelf + four bench, no burner) with catalog-grounded labels', () => {
    expect(COOLING_TABLE_OBJECT_IDS).toHaveLength(6);
    expect(new Set(COOLING_TABLE_OBJECT_IDS).size).toBe(6);
    expect([...COOLING_TABLE_OBJECT_IDS]).toEqual([
      'hot-water-bottle',
      'room-thermometer',
      'calorimeter',
      'thermometer',
      'stopclock',
      'stirrer',
    ]);
    expect((COOLING_TABLE_OBJECT_IDS as readonly string[]).includes('burner')).toBe(false);
    expect(coolingTableObjectIds()).toEqual(COOLING_TABLE_OBJECT_IDS);

    expect(COOLING_TABLE_LABELS).toEqual({
      hotWater: 'Hot water',
      roomThermometer: 'Room thermometer',
      calorimeter: 'Copper calorimeter',
      thermometer: 'Thermometer',
      stopclock: 'Stopclock',
      stirrer: 'Stirrer',
    });

    const entries = coolingTableLayoutEntries();
    expect(entries).toHaveLength(6);
    expect(entries.filter((entry) => entry.zone === 'shelf').map((entry) => entry.id)).toEqual([
      'hot-water-bottle',
      'room-thermometer',
    ]);
    expect(entries.filter((entry) => entry.zone === 'bench').map((entry) => entry.id)).toEqual([
      'calorimeter',
      'thermometer',
      'stopclock',
      'stirrer',
    ]);
    expect(coolingTableShelfLegend()).toEqual([
      { id: 'hot-water-bottle', label: 'Hot water' },
      { id: 'room-thermometer', label: 'Room thermometer' },
    ]);
    expect(COOLING_TABLE_LAB_IDS).toEqual(['phy-a-12-rate-of-cooling']);
    expect(isCoolingTableLab('phy-a-12-rate-of-cooling')).toBe(true);
    expect(isCoolingTableLab('che-04-salt-analysis')).toBe(false);
    expect(coolingTableLabIdOf('phy-a-12-rate-of-cooling')).toBe('phy-a-12-rate-of-cooling');
    expect(coolingTableLabIdOf('nope')).toBeNull();
  });

  it('lays out all six objects at 360, 768 and 1280 with 44 px hits and zero overlap', () => {
    for (const breakpoint of TABLE_BREAKPOINTS) {
      const layout = buildTableLayout(breakpoint, coolingTableLayoutEntries());
      expect(layout.placements, String(breakpoint)).toHaveLength(6);
      for (const placement of layout.placements) {
        expect(placement.x).toBeGreaterThanOrEqual(0);
        expect(placement.y).toBeGreaterThanOrEqual(0);
        expect(placement.x + placement.size).toBeLessThanOrEqual(1200);
        expect(placement.y + placement.size).toBeLessThanOrEqual(layout.viewBoxHeight);
      }
      for (const hit of layout.hits) {
        expect(hit.width, hit.id + '@' + breakpoint).toBeGreaterThanOrEqual(MIN_HIT_PX);
        expect(hit.height, hit.id + '@' + breakpoint).toBeGreaterThanOrEqual(MIN_HIT_PX);
        expect(hitTest(layout, hit.left + hit.width / 2, hit.top + hit.height / 2)).toBe(hit.id);
      }
      for (let a = 0; a < layout.hits.length; a += 1) {
        for (let b = a + 1; b < layout.hits.length; b += 1) {
          const first = layout.hits[a];
          const second = layout.hits[b];
          const overlapX =
            first.left < second.left + second.width - 1e-6 &&
            second.left < first.left + first.width - 1e-6;
          const overlapY =
            first.top < second.top + second.height - 1e-6 &&
            second.top < first.top + first.height - 1e-6;
          expect(overlapX && overlapY, first.id + '/' + second.id).toBe(false);
        }
      }
    }
  });

  it('derives the object set from state: empty bench before fill, live instrument readings after', () => {
    const initial = coolingTableObjectSet(createInitialCoolingState(), LEARN_COOLING);
    expect(initial.objects).toHaveLength(6);
    const byId = new Map(initial.objects.map((object) => [object.id, object]));
    expect(byId.get('hot-water-bottle')?.kind).toBe('reagent-bottle');
    expect(byId.get('hot-water-bottle')?.label).toBe('Hot water');
    expect(byId.get('room-thermometer')?.kind).toBe('thermometer');
    expect(byId.get('room-thermometer')?.reading).toBe(27);
    expect(byId.get('calorimeter')?.kind).toBe('calorimeter');
    expect(byId.get('calorimeter')?.contents.kind).toBe('empty');
    expect(byId.get('calorimeter')?.hot).toBe(false);
    expect(byId.get('thermometer')?.kind).toBe('thermometer');
    expect(byId.get('thermometer')?.reading).toBe(27);
    expect(byId.get('stopclock')?.kind).toBe('stopclock');
    expect(byId.get('stopclock')?.reading).toBe(0);
    expect(byId.get('stirrer')?.kind).toBe('glass-rod');
    expect(initial.objects.map((object) => object.slotId)).toEqual([
      'shelf-1',
      'shelf-2',
      'bench-1',
      'bench-2',
      'bench-3',
      'bench-4',
    ]);

    let state = createInitialCoolingState();
    state = runCoolingAction(state, 'fill-start', 'hot-water-bottle', 'calorimeter', LEARN_COOLING).state;
    state = runCoolingAction(state, 'advance-minute', 'stopclock', null, LEARN_COOLING).state;
    state = runCoolingAction(state, 'advance-minute', 'stopclock', null, LEARN_COOLING).state;
    const filled = coolingTableObjectSet(state, LEARN_COOLING);
    const filledById = new Map(filled.objects.map((object) => [object.id, object]));
    const calorimeter = filledById.get('calorimeter');
    expect(calorimeter?.hot).toBe(true);
    expect(calorimeter?.contents).toEqual({
      kind: 'solution',
      reagents: ['hot-water'],
      volumeMl: 80,
      tintHex: '#FFB877',
    });
    expect(filledById.get('thermometer')?.reading).toBeCloseTo(
      coolingThetaC(27, 82, 0.03, 2),
      9,
    );
    expect(filledById.get('stopclock')?.reading).toBe(2);
    expect(filledById.get('room-thermometer')?.reading).toBe(27);

    const justFilled = runCoolingAction(
      createInitialCoolingState(),
      'fill-start',
      'hot-water-bottle',
      'calorimeter',
      LEARN_COOLING,
    ).state;
    const atZero = new Map(
      coolingTableObjectSet(justFilled, LEARN_COOLING).objects.map((object) => [object.id, object]),
    );
    expect(atZero.get('thermometer')?.reading).toBe(82);
    expect(atZero.get('stopclock')?.reading).toBe(0);
    expect(coolingCurrentThetaC(justFilled, LEARN_COOLING)).toBe(82);
    expect(coolingCurrentThetaC(createInitialCoolingState(), LEARN_COOLING)).toBe(27);
  });

  it('keeps the stopclock on the integer model clock and the thermometer on the pure curve', () => {
    let state = runCoolingAction(
      createInitialCoolingState(),
      'fill-start',
      'hot-water-bottle',
      'calorimeter',
      LEARN_COOLING,
    ).state;
    for (let minute = 0; minute <= 5; minute += 1) {
      const byId = new Map(
        coolingTableObjectSet(state, LEARN_COOLING).objects.map((object) => [object.id, object]),
      );
      expect(byId.get('stopclock')?.reading).toBe(minute);
      expect(byId.get('thermometer')?.reading).toBeCloseTo(
        coolingThetaC(27, 82, 0.03, minute),
        9,
      );
      if (minute < 5) {
        state = runCoolingAction(state, 'advance-minute', 'stopclock', null, LEARN_COOLING).state;
      }
    }
    const beforeFill = new Map(
      coolingTableObjectSet(createInitialCoolingState(), LEARN_COOLING).objects.map((object) => [
        object.id,
        object,
      ]),
    );
    expect(beforeFill.get('calorimeter')?.hot).toBe(false);
    expect(beforeFill.get('calorimeter')?.contents.kind).toBe('empty');
  });
});

/* ================================ group 2 ================================= */

describe('2. Math, seeding and bounds', () => {
  it('computes theta(t) = theta0 + (thetaStart - theta0) * 10^(-k t) on the guided benchmark', () => {
    expect(coolingThetaC(27, 82, 0.03, 0)).toBe(82);
    expect(coolingThetaC(27, 82, 0.03, 1)).toBeCloseTo(78.32897, 4);
    expect(coolingThetaC(27, 82, 0.03, 2)).toBeCloseTo(74.903, 3);
    expect(coolingThetaC(27, 82, 0.03, 3)).toBeCloseTo(71.7057, 3);
    expect(coolingThetaC(27, 82, 0.03, 4)).toBeCloseTo(68.7218, 3);
    expect(coolingThetaC(27, 82, 0.03, 5)).toBeCloseTo(65.93703, 4);

    expect(LEARN_COOLING.theta0C).toBe(27);
    expect(LEARN_COOLING.thetaStartC).toBe(82);
    expect(LEARN_COOLING.kPerMin).toBe(0.03);
    expect(LEARN_COOLING.readings).toHaveLength(6);
    const expectedTheta = [82, 78.329, 74.903, 71.7057, 68.7218, 65.937];
    const expectedExcess = [55, 51.329, 47.903, 44.706, 41.722, 38.937];
    LEARN_COOLING.readings.forEach((reading, index) => {
      expect(reading.index).toBe(index + 1);
      expect(reading.tMin).toBe(index);
      expect(reading.thetaTrueC).toBeCloseTo(expectedTheta[index], 3);
      expect(reading.excessTrueC).toBeCloseTo(expectedExcess[index], 3);
    });
  });

  it('computes excess and log10 excess and stays total on degenerate inputs', () => {
    expect(coolingExcessC(82, 27)).toBe(55);
    expect(coolingExcessC(27, 27)).toBe(0);
    expect(coolingLog10Excess(55)).toBeCloseTo(1.74036, 4);
    expect(coolingLog10Excess(38.937)).toBeCloseTo(1.59036, 3);
    expect(coolingLog10Excess(0)).toBeNull();
    expect(coolingLog10Excess(-4)).toBeNull();
    expect(coolingLog10Excess(Number.NaN)).toBeNull();

    expect(coolingThetaC(Number.NaN, 82, 0.03, 1)).toBe(0);
    expect(coolingThetaC(27, Number.NaN, 0.03, 1)).toBe(0);
    expect(coolingThetaC(27, 82, -0.03, 1)).toBe(0);
    expect(coolingThetaC(27, 82, 0.03, -1)).toBe(0);
    expect(coolingExcessC(Number.NaN, 27)).toBe(0);
    expect(coolingExcessC(82, Number.POSITIVE_INFINITY)).toBe(0);
    expect(Number.isFinite(coolingThetaC(27, 82, 0.03, 5))).toBe(true);
  });

  it('seeds exam specs inside the proven ranges with the fixed RNG order', () => {
    const gridK = new Set<number>();
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateCoolingSpec(seed, 'exam');
      expect(spec.theta0C).toBeGreaterThanOrEqual(25);
      expect(spec.theta0C).toBeLessThanOrEqual(30);
      expect(Math.round(spec.theta0C * 10)).toBeCloseTo(spec.theta0C * 10, 9);
      expect(spec.thetaStartC).toBeGreaterThanOrEqual(78);
      expect(spec.thetaStartC).toBeLessThanOrEqual(88);
      expect(Math.round(spec.thetaStartC * 10)).toBeCloseTo(spec.thetaStartC * 10, 9);
      expect(spec.kPerMin).toBeGreaterThanOrEqual(0.015);
      expect(spec.kPerMin).toBeLessThanOrEqual(0.06);
      expect(Math.round(spec.kPerMin * 1000)).toBeCloseTo(spec.kPerMin * 1000, 6);
      gridK.add(spec.kPerMin);
      expect(spec.readings).toHaveLength(6);
      expect(spec.readings[0].excessTrueC).toBeGreaterThanOrEqual(48);
      expect(spec.readings[0].excessTrueC).toBeLessThanOrEqual(63);
      expect(spec.readings[5].excessTrueC).toBeGreaterThanOrEqual(24.1);
      expect(spec.readings[5].excessTrueC).toBeLessThanOrEqual(53);
      expect(generateCoolingSpec(seed, 'exam')).toEqual(spec);
      expect(generateCoolingSpec(seed, 'learn')).toEqual(LEARN_COOLING);
      expect(generateCoolingSpec(seed, 'auto-demo')).toEqual(LEARN_COOLING);
    }
    expect(gridK.size).toBeGreaterThan(20);

    /* RNG order pinned: theta0Tenths -> thetaStartTenths -> kThousandths. */
    for (const seed of [1, 7, 42, 55]) {
      const rng = mulberry32(((seed >>> 0) ^ ROC_SPEC_XOR) >>> 0);
      const theta0Tenths = randomInt(rng, 250, 300);
      const thetaStartTenths = randomInt(rng, 780, 880);
      const kThousandths = randomInt(rng, 15, 60);
      const expected = buildCoolingSpec(
        theta0Tenths / 10,
        thetaStartTenths / 10,
        kThousandths / 1000,
      );
      expect(generateCoolingSpec(seed, 'exam')).toEqual(expected);
    }
    expect(ROC_THETA0_MIN_TT).toBe(250);
    expect(ROC_THETA0_MAX_TT).toBe(300);
    expect(ROC_THETA_START_MIN_TT).toBe(780);
    expect(ROC_THETA_START_MAX_TT).toBe(880);
    expect(ROC_K_MIN_MILLI).toBe(15);
    expect(ROC_K_MAX_MILLI).toBe(60);
    expect(ROC_READINGS).toBe(6);
    expect(ROC_TIME_TOL_MIN).toBe(0.1);
    expect(ROC_TEMP_TOL_C).toBe(0.1);
    expect(ROC_EXCESS_TOL_C).toBe(0.1);
    expect(ROC_K_TOL_PCT).toBe(2);
  });

  it('recovers k within 1.1% from the student own rounded cells on every seed', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateCoolingSpec(seed, 'exam');
      const rows = rowsForSpec(spec);
      const firstExcess = Number(rows[0].excessRaw);
      const lastExcess = Number(rows[5].excessRaw);
      const recovered =
        -(Math.log10(lastExcess) - Math.log10(firstExcess)) / (spec.readings[5].tMin - spec.readings[0].tMin);
      const error = Math.abs(recovered - spec.kPerMin) / spec.kPerMin;
      expect(error, 'seed ' + seed).toBeLessThanOrEqual(0.011);
    }
  });

  it('keeps the dormant late-reading offset at zero when disabled', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      expect(computeReadingOffsetMin(seed, false)).toBe(0);
      const enabled = computeReadingOffsetMin(seed, true);
      expect(Math.abs(enabled)).toBeGreaterThanOrEqual(0.05 - 1e-9);
      expect(Math.abs(enabled)).toBeLessThanOrEqual(0.1 + 1e-9);
    }
    expect(ROC_DELAY_XOR).toBe(0x726f6304);
  });

  it('differs across exam seeds and keeps every reading finite and above the surroundings', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 20; seed += 1) {
      const spec = generateCoolingSpec(seed, 'exam');
      seen.add(spec.theta0C + '/' + spec.thetaStartC + '/' + spec.kPerMin);
      for (const reading of spec.readings) {
        expect(Number.isFinite(reading.thetaTrueC)).toBe(true);
        expect(Number.isFinite(reading.excessTrueC)).toBe(true);
        expect(reading.thetaTrueC).toBeGreaterThan(spec.theta0C);
      }
    }
    expect(seen.size).toBeGreaterThan(10);
  });
});

/* ================================ group 3 ================================= */

describe('3. Reducer and replay determinism', () => {
  it('applies each action once and refuses illegal repeats with the refusal caption', () => {
    let state = createInitialCoolingState();
    expect(state).toEqual({
      surroundingsNoted: false,
      filled: false,
      elapsedMin: 0,
      stirred: false,
      readings: [],
    });

    /* stir, advance and log all refuse before fill. */
    const stirUnfilled = runCoolingAction(state, 'stir', 'stirrer', 'calorimeter', LEARN_COOLING);
    expect(stirUnfilled.event).toBeNull();
    expect(stirUnfilled.refused).toBe(true);
    expect(stirUnfilled.guidedCaption).toBe('Fill the calorimeter with hot water first.');
    for (const action of ['advance-minute', 'log-reading'] as const) {
      const refused = runCoolingAction(state, action, 'x', null, LEARN_COOLING);
      expect(refused.event).toBeNull();
      expect(refused.refused).toBe(true);
      expect(refused.guidedCaption).toBe('Fill the calorimeter with hot water and start the clock first.');
    }

    const note = runCoolingAction(state, 'note-surroundings', 'room-thermometer', null, LEARN_COOLING);
    expect(note.event).not.toBeNull();
    expect(note.state.surroundingsNoted).toBe(true);
    expect(note.verb).toBe('place');
    expect(note.guidedCaption).toBe('Surroundings temperature noted: θ₀ = 27.0 °C.');
    expect(note.examCaption).toBe(note.guidedCaption);
    expect(note.milestones).toEqual([]);
    state = note.state;

    const noteAgain = runCoolingAction(state, 'note-surroundings', 'room-thermometer', null, LEARN_COOLING);
    expect(noteAgain.event).toBeNull();
    expect(noteAgain.refused).toBe(true);
    expect(noteAgain.guidedCaption).toBe('The surroundings temperature is already noted.');
    expect(noteAgain.state).toBe(state);

    const fill = runCoolingAction(state, 'fill-start', 'hot-water-bottle', 'calorimeter', LEARN_COOLING);
    expect(fill.event).not.toBeNull();
    expect(fill.state).toEqual({ ...state, filled: true, elapsedMin: 0, stirred: false });
    expect(fill.verb).toBe('pour');
    expect(fill.guidedCaption).toBe(
      'Calorimeter filled about two-thirds with hot water; the t = 0 reading is θ = 82.0 °C.',
    );
    expect(fill.examCaption).toBe(fill.guidedCaption);
    expect(fill.milestones).toEqual(['setup_complete']);
    state = fill.state;

    const fillAgain = runCoolingAction(state, 'fill-start', 'hot-water-bottle', 'calorimeter', LEARN_COOLING);
    expect(fillAgain.event).toBeNull();
    expect(fillAgain.refused).toBe(true);
    expect(fillAgain.guidedCaption).toBe(
      'The calorimeter is already filled — log the readings as the water cools.',
    );

    const stir = runCoolingAction(state, 'stir', 'stirrer', 'calorimeter', LEARN_COOLING);
    expect(stir.event).not.toBeNull();
    expect(stir.state.stirred).toBe(true);
    expect(stir.state.readings).toEqual(state.readings);
    expect(stir.verb).toBe('stir');
    expect(stir.guidedCaption).toBe('Stirred the water — the thermometer reading is unchanged.');
    state = stir.state;

    const advance = runCoolingAction(state, 'advance-minute', 'stopclock', null, LEARN_COOLING);
    expect(advance.state.elapsedMin).toBe(1);
    expect(advance.verb).toBe('place');
    expect(advance.guidedCaption).toBe(
      'Clock advanced to t = 1.0 min — the thermometer reads θ = 78.3 °C.',
    );
    expect(advance.milestones).toEqual([]);
    state = advance.state;

    const log = runCoolingAction(state, 'log-reading', 'calorimeter', null, LEARN_COOLING);
    expect(log.event).not.toBeNull();
    expect(log.state.readings).toHaveLength(1);
    expect(log.state.readings[0].index).toBe(2);
    expect(log.state.readings[0].tMin).toBe(1);
    expect(log.state.readings[0].thetaTrueC).toBeCloseTo(78.3289865, 7);
    expect(log.guidedCaption).toBe('Reading 2 logged (t = 1.0 min, θ = 78.3 °C).');
    expect(log.examCaption).toBe('Reading 2 logged.');
    expect(log.milestones).toEqual(['reading_recorded']);
    state = log.state;

    const logAgain = runCoolingAction(state, 'log-reading', 'calorimeter', null, LEARN_COOLING);
    expect(logAgain.event).toBeNull();
    expect(logAgain.refused).toBe(true);
    expect(logAgain.guidedCaption).toBe(
      'Reading 2 is already logged — advance the clock to the next minute.',
    );
    expect(logAgain.examCaption).toBe(logAgain.guidedCaption);

    /* advance to 5 then refuse the sixth press. */
    let clocked = state;
    for (let step = 0; step < 4; step += 1) {
      clocked = runCoolingAction(clocked, 'advance-minute', 'stopclock', null, LEARN_COOLING).state;
    }
    expect(clocked.elapsedMin).toBe(5);
    const atFive = runCoolingAction(clocked, 'advance-minute', 'stopclock', null, LEARN_COOLING);
    expect(atFive.event).toBeNull();
    expect(atFive.refused).toBe(true);
    expect(atFive.guidedCaption).toBe(
      'Five minutes done — the six readings span the whole run; log them and read the slope.',
    );
    expect(atFive.state).toBe(clocked);
  });

  it('emits setup_complete once when the second setup flag lands in either order', () => {
    const noteFirst = runCoolingAction(
      createInitialCoolingState(),
      'note-surroundings',
      'room-thermometer',
      null,
      LEARN_COOLING,
    );
    expect(noteFirst.milestones).toEqual([]);
    const fillSecond = runCoolingAction(
      noteFirst.state,
      'fill-start',
      'hot-water-bottle',
      'calorimeter',
      LEARN_COOLING,
    );
    expect(fillSecond.milestones).toEqual(['setup_complete']);

    const fillFirst = runCoolingAction(
      createInitialCoolingState(),
      'fill-start',
      'hot-water-bottle',
      'calorimeter',
      LEARN_COOLING,
    );
    expect(fillFirst.milestones).toEqual([]);
    const noteSecond = runCoolingAction(
      fillFirst.state,
      'note-surroundings',
      'room-thermometer',
      null,
      LEARN_COOLING,
    );
    expect(noteSecond.milestones).toEqual(['setup_complete']);
  });

  it('replays 60 seeded action sequences to exactly the incremental state', () => {
    const actions: readonly CoolingTableActionKind[] = [
      'note-surroundings',
      'fill-start',
      'stir',
      'advance-minute',
      'log-reading',
    ];
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateCoolingSpec(seed, seed % 3 === 0 ? 'exam' : 'learn');
      const rng = mulberry32(seed * 97 + 13);
      let state = createInitialCoolingState();
      let log: CoolingTableLog = [];
      for (let step = 0; step < 24; step += 1) {
        const action = actions[Math.floor(rng() * actions.length)];
        const actorId = COOLING_TABLE_OBJECT_IDS[Math.floor(rng() * COOLING_TABLE_OBJECT_IDS.length)];
        const targetId =
          action === 'fill-start' || action === 'stir' ? 'calorimeter' : null;
        const result = runCoolingAction(state, action, actorId, targetId, spec);
        if (result.event) {
          log = appendCoolingEvent(log, result.event);
          state = result.state;
        }
      }
      expect(replayCoolingEvents(createInitialCoolingState(), log, spec)).toEqual(state);
      expect(applyCoolingEvent(createInitialCoolingState(), log[0], spec).event).not.toBeNull();
    }
  });

  it('round-trips the log with a fixed key order and no wall-clock or RNG fields', () => {
    let state = createInitialCoolingState();
    let log: CoolingTableLog = [];
    const beats: Array<{ action: CoolingTableActionKind; actorId: string; targetId: string | null }> = [
      { action: 'note-surroundings', actorId: 'room-thermometer', targetId: null },
      { action: 'fill-start', actorId: 'hot-water-bottle', targetId: 'calorimeter' },
      { action: 'stir', actorId: 'stirrer', targetId: 'calorimeter' },
      { action: 'log-reading', actorId: 'calorimeter', targetId: null },
      { action: 'advance-minute', actorId: 'stopclock', targetId: null },
      { action: 'log-reading', actorId: 'calorimeter', targetId: null },
    ];
    for (const beat of beats) {
      const result = runCoolingAction(state, beat.action, beat.actorId, beat.targetId, LEARN_COOLING);
      log = appendCoolingEvent(log, result.event as NonNullable<typeof result.event>);
      state = result.state;
    }
    expect(log.map((event) => event.seq)).toEqual([0, 1, 2, 3, 4, 5]);
    for (const event of log) {
      expect(Object.keys(event)).toEqual([
        'seq',
        'verb',
        'action',
        'actorId',
        'targetId',
        'reactionRuleId',
      ]);
      expect(event.reactionRuleId).toBe('ct-' + event.action);
      expect(JSON.stringify(event)).not.toMatch(/timestamp|time|rng|random/i);
    }
    const json = coolingTableLogToJson(log);
    expect(JSON.parse(json)).toHaveLength(6);
    expect(Object.keys(JSON.parse(json)[0])).toEqual([
      'seq',
      'verb',
      'action',
      'actorId',
      'targetId',
      'reactionRuleId',
    ]);
    expect(coolingTableLogFromJson(json)).toEqual(log);
    expect(coolingTableLogToJson(coolingTableLogFromJson(json))).toBe(json);

    for (const bad of ['', 'not json', '{}', 'null', '[null]', '[{"seq":0}]', '[{"verb":"pour"}]']) {
      expect(coolingTableLogFromJson(bad)).toEqual([]);
    }
    const mixed = coolingTableLogFromJson(
      JSON.stringify([{ verb: 'pour', action: 'fill-start', actorId: 'hot-water-bottle', targetId: 'calorimeter', reactionRuleId: 'ct-fill-start', seq: 99 }]),
    );
    expect(mixed).toHaveLength(1);
    expect(mixed[0].seq).toBe(0);
  });

  it('drives the camera beat and outcome-blind quips from the log alone', () => {
    let state = createInitialCoolingState();
    let log: CoolingTableLog = [];
    const runBeat = (action: CoolingTableActionKind, actorId: string, targetId: string | null, spec: CoolingSpec) => {
      const result = runCoolingAction(state, action, actorId, targetId, spec);
      if (result.event) {
        log = appendCoolingEvent(log, result.event);
        state = result.state;
      }
    };
    runBeat('fill-start', 'hot-water-bottle', 'calorimeter', LEARN_COOLING);
    expect(lastTableBeat(log)).toEqual({
      seq: 0,
      verb: 'pour',
      actorId: 'hot-water-bottle',
      targetId: 'calorimeter',
    });
    runBeat('log-reading', 'calorimeter', null, LEARN_COOLING);
    runBeat('advance-minute', 'stopclock', null, LEARN_COOLING);
    expect(lastTableBeat(log)?.verb).toBe('place');

    const quipA = COOLING_TABLE_DEMO_FRAMES[5].events;
    const picksOne = quipA.map((event) =>
      pickLabTableQuip(COOLING_TABLE_QUIPS[event.verb], quipA, event.verb),
    );
    const picksTwo = quipA.map((event) =>
      pickLabTableQuip(COOLING_TABLE_QUIPS[event.verb], quipA, event.verb),
    );
    expect(picksOne).toEqual(picksTwo);
    expect(picksOne.some((pick) => pick !== null)).toBe(true);

    /* Same beat under two different exam specs draws from the same pool. */
    const specA = generateCoolingSpec(1, 'exam');
    const specB = generateCoolingSpec(2, 'exam');
    expect(specA.kPerMin).not.toBe(specB.kPerMin);
    const beatLogA: CoolingTableLog = [{ seq: 0, verb: 'place', action: 'note-surroundings', actorId: 'room-thermometer', targetId: null, reactionRuleId: 'ct-note-surroundings' }];
    const beatLogB: CoolingTableLog = [{ seq: 0, verb: 'place', action: 'note-surroundings', actorId: 'room-thermometer', targetId: null, reactionRuleId: 'ct-note-surroundings' }];
    expect(pickLabTableQuip(COOLING_TABLE_QUIPS.place, beatLogA, 'place')).toBe(
      pickLabTableQuip(COOLING_TABLE_QUIPS.place, beatLogB, 'place'),
    );
  });

  it('keeps applyCoolingEvent pure and replays the exhibit log to a deep-equal state', () => {
    const log = COOLING_TABLE_DEMO_FRAMES[5].events;
    const first = replayCoolingEvents(createInitialCoolingState(), log, LEARN_COOLING);
    const second = replayCoolingEvents(createInitialCoolingState(), log, LEARN_COOLING);
    expect(first).toEqual(second);
    const afterFirst = applyCoolingEvent(createInitialCoolingState(), log[0], LEARN_COOLING);
    expect(afterFirst.state.surroundingsNoted).toBe(true);
    expect(afterFirst.event?.action).toBe('note-surroundings');
    expect(coolingTableLogFromJson(coolingTableLogToJson(log))).toEqual(log);
  });
});

/* ================================ group 4 ================================= */

describe('4. Canonical guided flow', () => {
  it('runs note -> fill -> log(0) -> [advance, log] x 5 through setup/observe/calculate', () => {
    let state = createInitialCoolingState();
    let log: CoolingTableLog = [];
    const stage = () => deriveCoolingStage(state);
    expect(stage()).toBe('setup');
    expect(COOLING_TABLE_STAGE_ORDER).toEqual(['setup', 'observe', 'calculate']);
    expect(COOLING_TABLE_STAGE_LABELS).toEqual({ setup: 'Setup', observe: 'Observe', calculate: 'Calculate' });

    const apply = (action: CoolingTableActionKind, actorId: string, targetId: string | null) => {
      const result = runCoolingAction(state, action, actorId, targetId, LEARN_COOLING);
      expect(result.event).not.toBeNull();
      log = appendCoolingEvent(log, result.event as NonNullable<typeof result.event>);
      state = result.state;
      return result;
    };

    apply('fill-start', 'hot-water-bottle', 'calorimeter');
    expect(stage()).toBe('observe');
    apply('note-surroundings', 'room-thermometer', null);
    expect(state.surroundingsNoted).toBe(true);

    apply('log-reading', 'calorimeter', null);
    for (let step = 0; step < 5; step += 1) {
      apply('advance-minute', 'stopclock', null);
      expect(stage()).toBe('observe');
      apply('log-reading', 'calorimeter', null);
      expect(stage()).toBe(step === 4 ? 'calculate' : 'observe');
    }
    expect(state.elapsedMin).toBe(5);
    expect(state.readings).toHaveLength(6);
    state.readings.forEach((reading, index) => {
      expect(reading.index).toBe(index + 1);
      expect(reading.tMin).toBe(index);
      expect(reading.thetaTrueC).toBeCloseTo(LEARN_COOLING.readings[index].thetaTrueC, 9);
    });
    expect(log).toHaveLength(13);
    expect(deriveCoolingStage(state)).toBe('calculate');

    const repeatLog = runCoolingAction(state, 'log-reading', 'calorimeter', null, LEARN_COOLING);
    expect(repeatLog.refused).toBe(true);
    expect(repeatLog.event).toBeNull();
    const advanceAtFive = runCoolingAction(state, 'advance-minute', 'stopclock', null, LEARN_COOLING);
    expect(advanceAtFive.refused).toBe(true);
  });

  it('forfeits a skipped reading slot and never reaches six logged rows', () => {
    let state = createInitialCoolingState();
    state = runCoolingAction(state, 'fill-start', 'hot-water-bottle', 'calorimeter', LEARN_COOLING).state;
    state = runCoolingAction(state, 'log-reading', 'calorimeter', null, LEARN_COOLING).state;
    state = runCoolingAction(state, 'advance-minute', 'stopclock', null, LEARN_COOLING).state;
    /* skip the t = 1 reading and advance again. */
    state = runCoolingAction(state, 'advance-minute', 'stopclock', null, LEARN_COOLING).state;
    state = runCoolingAction(state, 'log-reading', 'calorimeter', null, LEARN_COOLING).state;
    for (let step = 0; step < 3; step += 1) {
      state = runCoolingAction(state, 'advance-minute', 'stopclock', null, LEARN_COOLING).state;
      state = runCoolingAction(state, 'log-reading', 'calorimeter', null, LEARN_COOLING).state;
    }
    expect(state.elapsedMin).toBe(5);
    expect(state.readings.map((reading) => reading.index)).toEqual([1, 3, 4, 5, 6]);
    expect(state.readings).toHaveLength(5);
    expect(deriveCoolingStage(state)).toBe('observe');

    const full = perfectInput(LEARN_COOLING);
    const input: CoolingAttemptInput = {
      ...full,
      rows: full.rows.filter((row) => row.trialSlot !== 2),
      truths: full.truths.filter((truth) => truth.index !== 2),
    };
    const graded = deriveCoolingTableAttempt(input);
    const performance = graded.breakdown.items.find((item) => item.id === 'performance');
    expect(performance?.earned).toBe(5);
    expect(graded.breakdown.earnedTotal).toBe(17);
  });

  it('flips the stage rail to calculate exactly on the sixth logged reading', () => {
    let state = runCoolingAction(
      createInitialCoolingState(),
      'fill-start',
      'hot-water-bottle',
      'calorimeter',
      LEARN_COOLING,
    ).state;
    expect(deriveCoolingStage(state)).toBe('observe');
    for (let slot = 1; slot <= 6; slot += 1) {
      state = runCoolingAction(state, 'log-reading', 'calorimeter', null, LEARN_COOLING).state;
      expect(deriveCoolingStage(state)).toBe(slot === 6 ? 'calculate' : 'observe');
      if (slot < 6) {
        state = runCoolingAction(state, 'advance-minute', 'stopclock', null, LEARN_COOLING).state;
        expect(deriveCoolingStage(state)).toBe('observe');
      }
    }
  });
});

/* ================================ group 5 ================================= */

describe('5. Reading honesty and two-tier grading', () => {
  it('grades a perfect guided attempt 18/18 distinction with all five readiness items passing', () => {
    const input = perfectInput(LEARN_COOLING);
    const graded = deriveCoolingTableAttempt(input);
    expect(graded.breakdown.earnedTotal).toBe(18);
    expect(graded.breakdown.maxTotal).toBe(18);
    expect(graded.breakdown.verdict).toBe('distinction');
    expect(graded.breakdown.percentage).toBe(100);
    expect(graded.rowResults).toHaveLength(6);
    expect(graded.rowResults.every((row) => row.ok && !row.reused)).toBe(true);
    expect(graded.notes).toContain('practice-readiness-items:5/5');
    expect(graded.readiness.map((item) => item.id)).toEqual([
      'ct-formula',
      'ct-setup',
      'ct-readings',
      'ct-result',
      'ct-viva',
    ]);
    expect(graded.readiness.every((item) => item.passed)).toBe(true);
    const setupItem = graded.breakdown.items.find((item) => item.id === 'setup');
    expect(setupItem?.feedback).toBe(
      'Surroundings noted and the calorimeter is filled two-thirds with hot water.',
    );
  });

  it('checks the capture tolerances: time +/-0.1 min, temp +/-0.1 C truth, excess self-consistent', () => {
    const base = perfectInput(LEARN_COOLING);
    /* row index 1 = slot 2 (truth t=1.0, theta=78.3289) */
    const withRow = (patch: Partial<CoolingAttemptRow>): CoolingAttemptInput => ({
      ...base,
      rows: base.rows.map((row, index) => (index === 1 ? { ...row, ...patch } : row)),
    });

    const boundaryTime = deriveCoolingTableAttempt(withRow({ timeRaw: '1.1' }));
    expect(boundaryTime.rowResults[1].timeOk).toBe(true);
    const offTime = deriveCoolingTableAttempt(withRow({ timeRaw: '1.2' }));
    expect(offTime.rowResults[1].timeOk).toBe(false);
    expect(offTime.rowResults[1].ok).toBe(false);
    expect(offTime.notes).toContain('time_off');
    expect(offTime.breakdown.items.find((item) => item.id === 'performance')?.earned).toBe(5);

    /* temp off from truth but internally consistent excess: tempOk fails, excessOk holds. */
    const offTemp = deriveCoolingTableAttempt(withRow({ tempRaw: '79.0', excessRaw: '52.0' }));
    expect(offTemp.rowResults[1].tempOk).toBe(false);
    expect(offTemp.rowResults[1].excessOk).toBe(true);
    expect(offTemp.notes).toContain('temp_off');
    expect(offTemp.notes).not.toContain('excess_off');

    /* self-inconsistent excess fails the row even with a true temp. */
    const offExcess = deriveCoolingTableAttempt(withRow({ tempRaw: '78.3', excessRaw: '52.9' }));
    expect(offExcess.rowResults[1].tempOk).toBe(true);
    expect(offExcess.rowResults[1].excessOk).toBe(false);
    expect(offExcess.notes).toContain('excess_off');

    /* units in the cells parse fine. */
    const withUnits = deriveCoolingTableAttempt(
      withRow({ timeRaw: '1.0 min', tempRaw: '78.3 °C', excessRaw: '51.3 °C' }),
    );
    expect(withUnits.rowResults[1].ok).toBe(true);
    expect(withUnits.breakdown.earnedTotal).toBe(18);
  });

  it('scores a repeated reading slot zero and flags trial_slot_reused', () => {
    const base = perfectInput(LEARN_COOLING);
    const duplicated = base.rows[0];
    const graded = deriveCoolingTableAttempt({
      ...base,
      rows: [duplicated, duplicated, ...base.rows.slice(1)],
      truths: [
        { index: 1, tMin: 0, thetaTrueC: 82 },
        { index: 1, tMin: 0, thetaTrueC: 82 },
        ...base.truths.slice(1),
      ],
    });
    expect(graded.notes).toContain('trial_slot_reused');
    expect(graded.rowResults[1].reused).toBe(true);
    expect(graded.rowResults[1].ok).toBe(false);
    /* one duplicated slot pushes the 7th row out of the six slots. */
    expect(graded.breakdown.items.find((item) => item.id === 'performance')?.earned).toBeLessThan(6);
  });

  it('weights the formula statements 1/1/2/1 and the setup flags 1+1', () => {
    expect(COOLING_TABLE_FORMULA_OPTIONS.map((option) => [option.key, option.marks])).toEqual([
      ['proportionality', 1],
      ['rateEquation', 1],
      ['logLinear', 2],
      ['summaryLaw', 1],
    ]);
    const base = emptyInput(LEARN_COOLING);
    const formulaEarnedFor = (flags: Partial<CoolingFormulaChecks>): number => {
      const graded = gradeCoolingAttempt({ ...base, formulaFlags: { ...emptyFlags(), ...flags } });
      return graded.breakdown.items.find((item) => item.id === 'formula')?.earned ?? -1;
    };
    expect(formulaEarnedFor({ proportionality: true })).toBe(1);
    expect(formulaEarnedFor({ rateEquation: true })).toBe(1);
    expect(formulaEarnedFor({ logLinear: true })).toBe(2);
    expect(formulaEarnedFor({ summaryLaw: true })).toBe(1);
    expect(formulaEarnedFor({ proportionality: true, rateEquation: true })).toBe(2);
    expect(
      formulaEarnedFor({
        proportionality: true,
        rateEquation: true,
        logLinear: true,
        summaryLaw: true,
      }),
    ).toBe(5);

    const setupEarned = (surroundingsNoted: boolean, filled: boolean): number => {
      const graded = gradeCoolingAttempt({ ...base, surroundingsNoted, filled });
      return graded.breakdown.items.find((item) => item.id === 'setup')?.earned ?? -1;
    };
    expect(setupEarned(false, false)).toBe(0);
    expect(setupEarned(true, false)).toBe(1);
    expect(setupEarned(false, true)).toBe(1);
    expect(setupEarned(true, true)).toBe(2);
  });

  it('scores k within +/-2% as 3 marks, adds the unit mark for any numeric and lands 15/18 on a wrong k', () => {
    const base = perfectInput(LEARN_COOLING);
    const atBand = deriveCoolingTableAttempt({ ...base, kFromSlopeResult: '0.0306' });
    expect(atBand.breakdown.items.find((item) => item.id === 'calculation')?.earned).toBe(4);
    expect(atBand.breakdown.earnedTotal).toBe(18);

    const outOfBand = deriveCoolingTableAttempt({ ...base, kFromSlopeResult: '0.0307' });
    expect(outOfBand.breakdown.items.find((item) => item.id === 'calculation')?.earned).toBe(1);
    expect(outOfBand.breakdown.earnedTotal).toBe(15);

    const wrongK = deriveCoolingTableAttempt({ ...base, kFromSlopeResult: '0.300' });
    expect(wrongK.breakdown.items.find((item) => item.id === 'calculation')?.earned).toBe(1);
    expect(wrongK.breakdown.earnedTotal).toBe(15);
    expect(wrongK.breakdown.verdict).toBe('pass');

    const emptyK = deriveCoolingTableAttempt({ ...base, kFromSlopeResult: '   ' });
    expect(emptyK.breakdown.items.find((item) => item.id === 'calculation')?.earned).toBe(0);
    expect(emptyK.breakdown.earnedTotal).toBe(14);

    const badK = deriveCoolingTableAttempt({ ...base, kFromSlopeResult: 'abc' });
    expect(badK.notes).toContain('missing_or_wrong_unit');
    expect(badK.breakdown.items.find((item) => item.id === 'calculation')?.earned).toBe(0);
    expect(badK.breakdown.earnedTotal).toBe(14);
  });

  it('scores an empty attempt zero with verdict empty and never produces NaN', () => {
    const graded = gradeCoolingAttempt(emptyInput(LEARN_COOLING));
    expect(graded.breakdown.earnedTotal).toBe(0);
    expect(graded.breakdown.percentage).toBe(0);
    expect(graded.breakdown.verdict).toBe('empty');
    expect(graded.breakdown.items.every((item) => item.earned === 0)).toBe(true);
    expect(JSON.stringify(graded.breakdown)).not.toContain('NaN');
    expect(Number.isNaN(graded.breakdown.maxTotal)).toBe(false);
    expect(deriveCoolingTableReadiness(emptyInput(LEARN_COOLING)).every((item) => !item.passed)).toBe(
      true,
    );
  });

  it('stays finite across a 60-seed sweep and matches a direct gradePhysicsAttempt call', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateCoolingSpec(seed, 'exam');
      const rng = mulberry32(seed * 131 + 7);
      const full = perfectInput(spec);
      const rows = full.rows.map((row) => ({
        ...row,
        tempRaw: rng() < 0.25 ? '0' : row.tempRaw,
        timeRaw: rng() < 0.15 ? 'abc' : row.timeRaw,
      }));
      const graded = deriveCoolingTableAttempt({ ...full, rows });
      expect(graded.breakdown.earnedTotal).toBeGreaterThanOrEqual(0);
      expect(graded.breakdown.earnedTotal).toBeLessThanOrEqual(18);
      expect(Number.isInteger(graded.breakdown.percentage)).toBe(true);
      expect(graded.breakdown.percentage).toBeGreaterThanOrEqual(0);
      expect(graded.breakdown.percentage).toBeLessThanOrEqual(100);
      expect(['distinction', 'pass', 'needs-practice', 'empty']).toContain(graded.breakdown.verdict);
      for (const item of graded.breakdown.items) {
        expect(Number.isFinite(item.earned)).toBe(true);
        expect(Number.isFinite(item.maxMarks)).toBe(true);
        expect(Number.isFinite(item.ratio)).toBe(true);
      }
      expect(JSON.stringify(graded)).not.toContain('NaN');
    }

    /* Perfect attempt parity: earned 5/2/6/4/1, max 18. */
    const perfect = deriveCoolingTableAttempt(perfectInput(LEARN_COOLING)).breakdown;
    const directPerfect = gradePhysicsAttempt({
      formula: 5,
      setup: 2,
      performance: 6,
      calculation: 4,
      viva: 1,
    });
    expect(perfect.items.map((item) => [item.id, item.earned, item.maxMarks])).toEqual(
      directPerfect.items.map((item) => [item.id, item.earned, item.maxMarks]),
    );
    expect(perfect.items.map((item) => [item.id, item.earned, item.maxMarks])).toEqual([
      ['formula', 5, 5],
      ['setup', 2, 2],
      ['performance', 6, 6],
      ['calculation', 4, 4],
      ['viva', 1, 1],
    ]);
    expect(perfect.maxTotal).toBe(directPerfect.maxTotal);
    expect(perfect.earnedTotal).toBe(directPerfect.earnedTotal);
    expect(perfect.percentage).toBe(directPerfect.percentage);
    expect(perfect.verdict).toBe(directPerfect.verdict);
    expect(perfect.percentage).toBe(100);

    /* Partial attempt parity: 2 + 1 + 1 + 1 + 0 = 5 of 18. */
    const partialInput: CoolingAttemptInput = {
      spec: LEARN_COOLING,
      trueReadingOffsetMin: 0,
      formulaFlags: { proportionality: true, rateEquation: true, logLinear: false, summaryLaw: false },
      surroundingsNoted: true,
      filled: false,
      rows: [
        rowsForSpec(LEARN_COOLING)[0],
        { ...rowsForSpec(LEARN_COOLING)[1], tempRaw: '79.0' },
      ],
      truths: truthsForSpec(LEARN_COOLING).slice(0, 2),
      kFromSlopeResult: '0.300',
      vivaCorrect: false,
    };
    const partial = deriveCoolingTableAttempt(partialInput).breakdown;
    const directPartial = gradePhysicsAttempt({
      formula: 2,
      setup: 1,
      performance: 1,
      calculation: 1,
      viva: 0,
    });
    expect(partial.items.map((item) => [item.id, item.earned, item.maxMarks])).toEqual(
      directPartial.items.map((item) => [item.id, item.earned, item.maxMarks]),
    );
    expect(partial.items.map((item) => [item.id, item.earned])).toEqual([
      ['formula', 2],
      ['setup', 1],
      ['performance', 1],
      ['calculation', 1],
      ['viva', 0],
    ]);
    expect(partial.earnedTotal).toBe(directPartial.earnedTotal);
    expect(partial.earnedTotal).toBe(5);
    expect(partial.percentage).toBe(directPartial.percentage);
    expect(partial.verdict).toBe(directPartial.verdict);
    expect(partial.verdict).toBe('needs-practice');
  });

  it('builds the post-submit meta block and the seven reveal lines', () => {
    const log: CoolingTableLog = COOLING_TABLE_DEMO_FRAMES[5].events;
    const meta = buildCoolingTableMeta({ spec: LEARN_COOLING, seed: 123, log });
    expect(Object.keys(meta)).toEqual([
      'trueKPerMin',
      'theta0C',
      'thetaStartC',
      'perReadingTruths',
      'attemptId',
      'tableLog',
    ]);
    expect(meta.trueKPerMin).toBe('0.030');
    expect(meta.theta0C).toBe('27.0');
    expect(meta.thetaStartC).toBe('82.0');
    expect(String(meta.perReadingTruths)).toContain('R1 t=0.0min theta=82.00C');
    expect(String(meta.perReadingTruths)).toContain('R2 t=1.0min theta=78.33C');
    expect(String(meta.perReadingTruths).split('; ')).toHaveLength(6);
    expect(meta.attemptId).toBe('LHM-0000007B');
    expect(meta.tableLog).toBe(coolingTableLogToJson(log));

    const reveal = buildCoolingTableReveal(LEARN_COOLING);
    expect(reveal.title).toBe('Reference Values & Viva Explanation');
    expect(reveal.lines).toHaveLength(7);
    expect(reveal.lines[0]).toBe(
      'Cooling constant k = 0.030 min⁻¹ · Surroundings θ₀ = 27.0 °C · Starting temperature θ = 82.0 °C',
    );
    expect(reveal.lines[1]).toBe('t = 0.0 min: θ = 82.0 °C, excess = 55.0 °C');
    expect(reveal.lines[6]).toBe('t = 5.0 min: θ = 65.9 °C, excess = 38.9 °C');
  });

  it('parses cells and checks k through the guided-only hint helper', () => {
    expect(parseDegreesCInput('78.3')).toBe(78.3);
    expect(parseDegreesCInput('78.3 °C')).toBe(78.3);
    expect(parseDegreesCInput('78.3 deg c')).toBe(78.3);
    expect(parseDegreesCInput('78.3 celsius')).toBe(78.3);
    expect(parseDegreesCInput('78.3 degrees celsius')).toBe(78.3);
    expect(parseDegreesCInput('−4.5 °C')).toBe(-4.5);
    expect(parseDegreesCInput('78.3 K')).toBeNull();
    expect(parseDegreesCInput('')).toBeNull();
    expect(parseMinutesInput('1.0 min')).toBe(1);
    expect(parseMinutesInput('1.0 mins')).toBe(1);
    expect(parseMinutesInput('5 minutes')).toBe(5);
    expect(parseMinutesInput('1.0 s')).toBeNull();
    expect(parsePlainSciNumber('3e-2')).toBe(0.03);
    expect(parsePlainSciNumber('0.030')).toBe(0.03);
    expect(parsePlainSciNumber('0.030 min⁻¹')).toBeNull();

    const ok = checkCoolingKInput('0.030', LEARN_COOLING);
    expect(ok).toEqual({ ok: true, hint: 'k matches the log-plot slope within ±2%.' });
    const wrong = checkCoolingKInput('0.300', LEARN_COOLING);
    expect(wrong.ok).toBe(false);
    expect(wrong.hint).toBe(
      'Not within ±2% — take slope = (log₁₀ excess₂ − log₁₀ excess₁) / (t₂ − t₁) and k = −slope.',
    );
    const unparseable = checkCoolingKInput('abc', LEARN_COOLING);
    expect(unparseable).toEqual({
      ok: false,
      hint: 'Type k as a plain number in min⁻¹ (e.g. 0.030).',
    });
  });

  it('scores performance per reading row, not on the whole set', () => {
    const base = perfectInput(LEARN_COOLING);
    const rows = base.rows.map((row, index) =>
      index === 0 ? { ...row, timeRaw: '0.5' } : index === 1 ? { ...row, excessRaw: '99' } : row,
    );
    const graded = deriveCoolingTableAttempt({ ...base, rows });
    expect(graded.rowResults.map((row) => row.ok)).toEqual([false, false, true, true, true, true]);
    expect(graded.breakdown.items.find((item) => item.id === 'performance')?.earned).toBe(4);
    expect(graded.notes).toContain('time_off');
    expect(graded.notes).toContain('excess_off');
    expect(graded.notes).not.toContain('temp_off');
    expect(graded.notes).not.toContain('trial_slot_reused');
  });
});

/* ================================ group 6 ================================= */

describe('6. Bridge viva guard brute force', () => {
  it('never leaks the worked conclusion over seeds 1..200 and fires on at least one seed', () => {
    let guardFire = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateCoolingSpec(seed, 'exam');
      const prompt = pickCoolingTableViva(seed, 'exam', spec);
      expect(coolingVivaPromptSafe(prompt, spec), 'seed ' + seed).toBe(true);
      const excluded = excludedCoolingVivaId(spec.kPerMin);
      expect(eligibleVivaPool(ROC_VIVA_POOL, excluded).length).toBeGreaterThanOrEqual(3);
      if (excluded === 'roc-v2') {
        guardFire += 1;
        expect(prompt.id).not.toBe('roc-v2');
      }
    }
    expect(guardFire).toBeGreaterThanOrEqual(1);
    expect(ROC_VIVA_WORKED_K).toBe(0.03);
    expect(ROC_VIVA_SKIP_BAND).toBe(0.0006);
    expect(ROC_VIVA_XOR).toBe(0x726f6302);
  });

  it('reaches all four prompts over 500 seeds, deterministically, with a faithful option shuffle', () => {
    const examSeen = new Set<string>();
    const guidedSeen = new Set<string>();
    for (let seed = 1; seed <= 500; seed += 1) {
      const spec = generateCoolingSpec(seed, 'exam');
      const examPick = pickCoolingTableViva(seed, 'exam', spec);
      expect(pickCoolingTableViva(seed, 'exam', spec)).toEqual(examPick);
      examSeen.add(examPick.id);
      const base = ROC_VIVA_POOL.find((prompt) => prompt.id === examPick.id);
      expect(base).toBeDefined();
      if (base) {
        expect(examPick.options).toHaveLength(4);
        expect([...examPick.options].sort()).toEqual([...base.options].sort());
        expect(examPick.options[examPick.correctIndex]).toBe(base.options[base.correctIndex]);
        expect(examPick.explanation).toBe(base.explanation);
        expect(examPick.question).toBe(base.question);
      }
      const guidedPick = pickCoolingTableViva(seed, 'learn', spec);
      guidedSeen.add(guidedPick.id);
      expect(pickCoolingViva(seed, 'learn')).toEqual(
        pickCoolingViva(seed, 'learn', LEARN_COOLING.kPerMin),
      );
    }
    expect([...examSeen].sort()).toEqual(['roc-v1', 'roc-v2', 'roc-v3', 'roc-v4']);
    expect([...guidedSeen].sort()).toEqual(['roc-v1', 'roc-v2', 'roc-v3', 'roc-v4']);
  });

  it('classifies safe and unsafe prompts synthetically and pins the guard constant in source', () => {
    const v2 = ROC_VIVA_POOL.find((prompt) => prompt.id === 'roc-v2');
    const v1 = ROC_VIVA_POOL.find((prompt) => prompt.id === 'roc-v1');
    expect(v2).toBeDefined();
    expect(v1).toBeDefined();
    if (!v2 || !v1) return;
    expect(coolingVivaPromptSafe(v1, LEARN_COOLING)).toBe(true);
    expect(coolingVivaPromptSafe(v2, LEARN_COOLING)).toBe(false);
    expect(coolingVivaPromptSafe(v2, buildCoolingSpec(27, 82, 0.0305))).toBe(false);
    expect(coolingVivaPromptSafe(v2, buildCoolingSpec(27, 82, 0.0307))).toBe(true);
    expect(coolingVivaPromptSafe(v2, buildCoolingSpec(27, 82, 0.06))).toBe(true);
    expect(excludedCoolingVivaId(0.0306)).toBe('roc-v2');
    expect(excludedCoolingVivaId(0.0307)).toBeNull();
    expect(excludedCoolingVivaId(Number.NaN)).toBe('roc-v2');
    expect(excludedCoolingVivaId(0.045)).toBeNull();
    expect(eligibleVivaPool(ROC_VIVA_POOL, null)).toHaveLength(4);
    expect(eligibleVivaPool(ROC_VIVA_POOL, 'roc-v2')).toHaveLength(3);
    expect(eligibleVivaPool(ROC_VIVA_POOL, 'roc-v9')).toHaveLength(4);

    const source = rigFile('coolingTableLab.ts');
    expect(source).toContain('ROC_VIVA_SKIP_BAND = 0.0006');
    expect(source).toContain('ROC_VIVA_XOR = 0x726f6302');
  });

  it('derives the exam truth from the seed when no explicit k is given', () => {
    for (const seed of [3, 12, 55, 77]) {
      const spec = generateCoolingSpec(seed, 'exam');
      expect(pickCoolingViva(seed, 'exam')).toEqual(pickCoolingViva(seed, 'exam', spec.kPerMin));
      expect(pickCoolingViva(seed, 'exam')).toEqual(pickCoolingTableViva(seed, 'exam', spec));
    }
  });
});

/* ================================ group 7 ================================= */

describe('7. Demo frames', () => {
  it('ships six cumulative legal prefixes folding through the real reducer', () => {
    expect(COOLING_TABLE_DEMO_FRAMES).toHaveLength(6);
    const ids = COOLING_TABLE_DEMO_FRAMES.map((frame) => frame.id);
    expect(ids).toEqual([
      'lt-demo-note',
      'lt-demo-fill',
      'lt-demo-minute-1',
      'lt-demo-minute-3',
      'lt-demo-minute-5',
      'lt-demo-log-plot',
    ]);
    expect(new Set(ids).size).toBe(6);

    COOLING_TABLE_DEMO_FRAMES.forEach((frame, index) => {
      const state = replayCoolingEvents(createInitialCoolingState(), frame.events, LEARN_COOLING);
      expect(frame.events.length, frame.id).toBeGreaterThan(0);
      expect(lastTableBeat(frame.events), frame.id).not.toBeNull();
      for (const event of frame.events) {
        expect(event.reactionRuleId).toBe('ct-' + event.action);
      }
      if (index === 0) {
        expect(state.surroundingsNoted).toBe(true);
        expect(state.filled).toBe(false);
      }
      if (index === 1) {
        expect(state.surroundingsNoted).toBe(true);
        expect(state.filled).toBe(true);
        expect(state.elapsedMin).toBe(0);
      }
      if (index === 2) {
        expect(state.elapsedMin).toBe(1);
        expect(state.readings).toHaveLength(1);
      }
      if (index === 3) {
        expect(state.elapsedMin).toBe(3);
        expect(state.readings).toHaveLength(3);
      }
      if (index === 4) {
        expect(state.elapsedMin).toBe(5);
        expect(state.readings).toHaveLength(5);
      }
      if (index === 5) {
        expect(state.elapsedMin).toBe(5);
        expect(state.readings).toHaveLength(6);
      }
      if (index > 0) {
        const previous = COOLING_TABLE_DEMO_FRAMES[index - 1].events;
        expect(frame.events.slice(0, previous.length)).toEqual(previous);
        expect(frame.events.length).toBeGreaterThan(previous.length);
      }
    });
  });

  it('carries the exact captions and focus ids, zero Malayalam and clamped indices from wiring only', () => {
    const captions = COOLING_TABLE_DEMO_FRAMES.map((frame) => frame.caption);
    expect(captions[0]).toBe(
      'Note the surroundings first: θ₀ = 27.0 °C — every excess reading is measured from here.',
    );
    expect(captions[1]).toBe(
      'Fill the calorimeter two-thirds with hot water and start: at t = 0 the thermometer reads θ = 82.0 °C, excess 55.0 °C.',
    );
    expect(captions[2]).toBe(
      'One minute on, θ = 78.3 °C — excess 51.3 °C; log time, temperature and excess.',
    );
    expect(captions[3]).toBe(
      't = 3 min: θ = 71.7 °C, excess 44.7 °C — the excess shrinks slower and slower as the water approaches the room.',
    );
    expect(captions[4]).toBe(
      't = 5 min: θ = 65.9 °C, excess 38.9 °C — six readings span the whole cooling curve, still well above room.',
    );
    expect(captions[5]).toBe(
      "Plot log₁₀(excess) against t: the points fall on a straight line of slope −0.030 per minute — Newton's law of cooling verified.",
    );
    for (const caption of captions) expect(MALAYALAM_RE.test(caption)).toBe(false);
    for (const frame of COOLING_TABLE_DEMO_FRAMES) {
      expect(COOLING_TABLE_OBJECT_IDS).toContain(frame.focusObjectId as never);
    }
    expect(COOLING_TABLE_DEMO_FRAMES[0].focusObjectId).toBe('room-thermometer');
    expect(COOLING_TABLE_DEMO_FRAMES.slice(1).every((frame) => frame.focusObjectId === 'calorimeter')).toBe(true);

    const wiring = getCoolingTableWiring('phy-a-12-rate-of-cooling');
    const clamp = (index: number) =>
      Math.min(Math.max(0, index), wiring.demoFrames.length - 1);
    expect(wiring.demoFrames).toBe(COOLING_TABLE_DEMO_FRAMES);
    expect(clamp(-5)).toBe(0);
    expect(clamp(99)).toBe(5);
    expect(clamp(3)).toBe(3);
    expect(wiring.demoFrames.length).toBe(6);
  });

  it('uses only the four legal frame actions and inventory object ids', () => {
    const legal = new Set(['note-surroundings', 'fill-start', 'log-reading', 'advance-minute']);
    for (const frame of COOLING_TABLE_DEMO_FRAMES) {
      for (const event of frame.events) {
        expect(legal.has(event.action), frame.id).toBe(true);
        expect(COOLING_TABLE_OBJECT_IDS).toContain(event.actorId as never);
        if (event.targetId !== null) {
          expect(COOLING_TABLE_OBJECT_IDS).toContain(event.targetId as never);
        }
        expect(event.seq).toBeGreaterThanOrEqual(0);
      }
      expect(frame.events.map((event) => event.seq)).toEqual(
        frame.events.map((_, index) => index),
      );
    }
  });
});

/* ================================ group 8 ================================= */

describe('8. Activation and tap contract', () => {
  it('resolves the full empty-hand and held-item matrix', () => {
    const initial = createInitialCoolingState();
    expect(resolveCoolingActivation(null, 'unknown', initial, LEARN_COOLING)).toEqual({
      kind: 'none',
      reason: 'That object is not on the bench.',
    });
    expect(resolveCoolingActivation(null, 'room-thermometer', initial, LEARN_COOLING)).toEqual({
      kind: 'action',
      action: 'note-surroundings',
      actorId: 'room-thermometer',
      targetId: null,
    });
    const noted = runCoolingAction(initial, 'note-surroundings', 'room-thermometer', null, LEARN_COOLING).state;
    expect(resolveCoolingActivation(null, 'room-thermometer', noted, LEARN_COOLING)).toEqual({
      kind: 'inspect',
    });
    expect(resolveCoolingActivation(null, 'stopclock', initial, LEARN_COOLING)).toEqual({
      kind: 'action',
      action: 'advance-minute',
      actorId: 'stopclock',
      targetId: null,
    });
    expect(resolveCoolingActivation(null, 'calorimeter', initial, LEARN_COOLING)).toEqual({
      kind: 'inspect',
    });
    expect(resolveCoolingActivation(null, 'thermometer', initial, LEARN_COOLING)).toEqual({
      kind: 'inspect',
    });
    expect(resolveCoolingActivation(null, 'hot-water-bottle', initial, LEARN_COOLING)).toEqual({
      kind: 'pick',
      objectId: 'hot-water-bottle',
    });
    expect(resolveCoolingActivation(null, 'stirrer', initial, LEARN_COOLING)).toEqual({
      kind: 'pick',
      objectId: 'stirrer',
    });

    for (const carried of ['hot-water-bottle', 'stirrer'] as const) {
      expect(resolveCoolingActivation(carried, carried, initial, LEARN_COOLING)).toEqual({
        kind: 'put-down',
      });
    }
    expect(
      resolveCoolingActivation('hot-water-bottle', 'calorimeter', initial, LEARN_COOLING),
    ).toEqual({
      kind: 'action',
      action: 'fill-start',
      actorId: 'hot-water-bottle',
      targetId: 'calorimeter',
    });
    expect(
      resolveCoolingActivation('stirrer', 'calorimeter', initial, LEARN_COOLING),
    ).toEqual({
      kind: 'action',
      action: 'stir',
      actorId: 'stirrer',
      targetId: 'calorimeter',
    });
    expect(resolveCoolingActivation('hot-water-bottle', 'thermometer', initial, LEARN_COOLING)).toEqual({
      kind: 'none',
      reason: 'Hot water and Thermometer do not do anything together on this bench.',
    });
    expect(resolveCoolingActivation('stirrer', 'stopclock', initial, LEARN_COOLING)).toEqual({
      kind: 'none',
      reason: 'Stirrer and Stopclock do not do anything together on this bench.',
    });
    expect(resolveCoolingActivation('room-thermometer', 'calorimeter', initial, LEARN_COOLING)).toEqual({
      kind: 'none',
      reason: 'Room thermometer and Copper calorimeter do not do anything together on this bench.',
    });
    /* Unknown carry ids are treated as empty hands. */
    expect(resolveCoolingActivation('ghost', 'calorimeter', initial, LEARN_COOLING)).toEqual({
      kind: 'inspect',
    });
    expect(resolveCoolingActivation('ghost', 'stopclock', initial, LEARN_COOLING)).toEqual({
      kind: 'action',
      action: 'advance-minute',
      actorId: 'stopclock',
      targetId: null,
    });
  });

  it('never appends a log event on a refusal and stays total on arbitrary input', () => {
    const initial = createInitialCoolingState();
    const doubled = runCoolingAction(initial, 'fill-start', 'hot-water-bottle', 'calorimeter', LEARN_COOLING).state;
    const refusedFill = runCoolingAction(doubled, 'fill-start', 'hot-water-bottle', 'calorimeter', LEARN_COOLING);
    expect(refusedFill.event).toBeNull();
    expect(refusedFill.state).toBe(doubled);
    expect(refusedFill.milestones).toEqual([]);

    const refusedStir = runCoolingAction(initial, 'stir', 'stirrer', 'calorimeter', LEARN_COOLING);
    expect(refusedStir.event).toBeNull();
    expect(refusedStir.state).toBe(initial);

    const refusedLog = runCoolingAction(initial, 'log-reading', 'calorimeter', null, LEARN_COOLING);
    expect(refusedLog.event).toBeNull();
    expect(refusedLog.state).toBe(initial);

    const allActs: CoolingTableActionKind[] = [
      'note-surroundings',
      'fill-start',
      'stir',
      'advance-minute',
      'log-reading',
    ];
    for (const action of allActs) {
      for (const tapped of ['', 'zzz', ...COOLING_TABLE_OBJECT_IDS]) {
        expect(() => resolveCoolingActivation(null, tapped, doubled, LEARN_COOLING)).not.toThrow();
        expect(() => resolveCoolingActivation(tapped, 'calorimeter', doubled, LEARN_COOLING)).not.toThrow();
      }
      expect(() => runCoolingAction(initial, action, 'x', null, LEARN_COOLING)).not.toThrow();
    }
    expect(() =>
      resolveCoolingActivation(undefined as unknown as string | null, 'calorimeter', initial, LEARN_COOLING),
    ).not.toThrow();
  });

  it('treats an unknown carry id as empty hands and keeps pair wording label-based', () => {
    const initial = createInitialCoolingState();
    expect(resolveCoolingActivation('ghost', 'hot-water-bottle', initial, LEARN_COOLING)).toEqual({
      kind: 'pick',
      objectId: 'hot-water-bottle',
    });
    expect(resolveCoolingActivation('ghost', 'room-thermometer', initial, LEARN_COOLING)).toEqual({
      kind: 'action',
      action: 'note-surroundings',
      actorId: 'room-thermometer',
      targetId: null,
    });
    expect(
      resolveCoolingActivation('hot-water-bottle', 'hot-water-bottle', initial, LEARN_COOLING),
    ).toEqual({ kind: 'put-down' });
    expect(resolveCoolingActivation('stirrer', 'thermometer', initial, LEARN_COOLING)).toEqual({
      kind: 'none',
      reason: 'Stirrer and Thermometer do not do anything together on this bench.',
    });
  });
});

/* ================================ group 9 ================================= */

describe('9. Coach steps, quips and copy hygiene', () => {
  it('ships seven Chayakada coach steps with closed completion vocabulary and documented targets', () => {
    expect(COOLING_TABLE_COACH_STEPS).toHaveLength(7);
    const ids = COOLING_TABLE_COACH_STEPS.map((step) => step.id);
    expect(new Set(ids).size).toBe(7);
    for (const id of ids) expect(id.startsWith('lt-coach-cool-')).toBe(true);
    const targets = new Set([
      'lt-obj-room-thermometer',
      'lt-log-btn',
      'lt-obj-stopclock',
      'lt-calc',
      'lt-submit-btn',
    ]);
    const actionVocabulary = new Set([
      'principle_confirmed',
      'setup_complete',
      'reading_recorded',
      'endpoint_reached',
      'focus_locked',
      'auto_demo_step',
      'reset',
    ]);
    for (const step of COOLING_TABLE_COACH_STEPS) {
      expect(typeof step.text).toBe('string');
      expect(typeof step.clue === 'string' || step.clue === undefined).toBe(true);
      expect(targets.has(step.targetId ?? '')).toBe(true);
      expect(MALAYALAM_RE.test(String(step.text))).toBe(false);
      expect(MALAYALAM_RE.test(String(step.clue ?? ''))).toBe(false);
      const completion = step.completion ?? { type: 'manual' };
      if (completion.type === 'action') expect(actionVocabulary.has(completion.event)).toBe(true);
      if (completion.type === 'readings') expect(completion.count).toBeGreaterThan(0);
      if (completion.type === 'manual') expect(completion.type).toBe('manual');
      for (const [key, value] of Object.entries(step.mistakes ?? {})) {
        expect(typeof value, key).toBe('string');
        expect(MALAYALAM_RE.test(String(value))).toBe(false);
      }
    }
    expect(COOLING_TABLE_COACH_STEPS[0].completion).toEqual({
      type: 'action',
      event: 'setup_complete',
    });
    expect(COOLING_TABLE_COACH_STEPS.map((step) => step.completion)).toEqual([
      { type: 'action', event: 'setup_complete' },
      { type: 'readings', count: 1 },
      { type: 'readings', count: 2 },
      { type: 'readings', count: 4 },
      { type: 'readings', count: 6 },
      { type: 'manual' },
      { type: 'manual' },
    ]);
    expect(JSON.stringify(COOLING_TABLE_COACH_STEPS)).not.toMatch(/classroom|unfiltered/i);
  });

  it('keeps the ten outcome-blind quip pools non-empty, digit-free and chemistry/truth free', () => {
    expect(Object.keys(COOLING_TABLE_QUIPS).sort()).toEqual([...TABLE_VERBS].sort());
    const forbidden =
      /pink|orange|magenta|muddy|endpoint|KMnO|NaOH|HCl|oxalic|sulphat|carbonate|chloride|nitrate|acetate|titre|Newton|cooling|calorimeter|thermometer|degree|min⁻¹/i;
    for (const [verb, pool] of Object.entries(COOLING_TABLE_QUIPS)) {
      expect(pool.length, verb).toBeGreaterThan(0);
      for (const line of pool) {
        expect(line.length, verb).toBeGreaterThan(0);
        expect(/\d/.test(line), verb + ': ' + line).toBe(false);
        expect(MALAYALAM_RE.test(line), verb).toBe(false);
        expect(forbidden.test(line), verb + ': ' + line).toBe(false);
      }
    }
    /* Outcome-blind: the same beats under two different specs draw the same pool. */
    const log = COOLING_TABLE_DEMO_FRAMES[5].events;
    const specA = generateCoolingSpec(4, 'exam');
    const specB = generateCoolingSpec(5, 'exam');
    expect(specA).not.toEqual(specB);
    expect(
      log.map((event) => pickLabTableQuip(COOLING_TABLE_QUIPS[event.verb], log, event.verb)),
    ).toEqual(
      log.map((event) => pickLabTableQuip(COOLING_TABLE_QUIPS[event.verb], log, event.verb)),
    );
  });

  it('leaves the kernel idle prompt and existing carry guidance byte-identical', () => {
    expect(IDLE_PROMPT_TEXT).toBe('Tap anything on the bench to pick it up');
    expect(carryGuidanceFor('reagent-bottle')).toBe('Tap a vessel on the bench to pour it.');
    expect(carryGuidanceFor('wash-bottle')).toBe('Tap a vessel on the bench to pour it.');
    expect(carryGuidanceFor('glass-rod')).toBe('Tap a bottle to dip it, or a tube to stir it.');
    expect(carryGuidanceFor('burette')).toBe(
      'The burette is clamped — use the stopcock pad to run it.',
    );
    expect(carryGuidanceFor('calorimeter')).toBe(
      'Tap a bottle to fill it, or leave it resting on the bench.',
    );
    expect(carryGuidanceFor('thermometer')).toBe('Tap the thermometer to read its scale.');
    expect(carryGuidanceFor('stopclock')).toBe('Tap the stopclock to advance its reading.');
  });

  it('stops drawing a verb quip after the session cap and stays deterministic per position', () => {
    let log: CoolingTableLog = [];
    const picks: Array<string | null> = [];
    for (let index = 0; index < 6; index += 1) {
      log = appendCoolingEvent(log, {
        verb: 'place',
        action: 'log-reading',
        actorId: 'calorimeter',
        targetId: null,
        reactionRuleId: 'ct-log-reading',
      });
      picks.push(pickLabTableQuip(COOLING_TABLE_QUIPS.place, log, 'place'));
    }
    expect(picks.slice(0, 4).every((pick) => typeof pick === 'string')).toBe(true);
    expect(picks[4]).toBeNull();
    expect(picks[5]).toBeNull();
    expect(pickLabTableQuip(COOLING_TABLE_QUIPS.place, [], 'place')).toBe(
      COOLING_TABLE_QUIPS.place[0],
    );
    expect(pickLabTableQuip([], log, 'place')).toBeNull();
  });
});

/* ================================ group 10 ================================ */

describe('10. Catalog and index migration', () => {
  const roc = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-12-rate-of-cooling');

  it('ships phy-a-12 live on app-lab-table as a complete 17-key row', () => {
    expect(roc).toBeDefined();
    if (!roc) return;
    expect(Object.keys(roc)).toEqual([
      'id',
      'subject',
      'section',
      'marks',
      'status',
      'apparatusId',
      'title',
      'shortDescription',
      'aim',
      'principleAndFormula',
      'imperfectionsSupported',
      'observationSchema',
      'graphSchema',
      'recordBlueprint',
      'vivaBank',
      'faultDebugger',
      'videoSlot',
    ]);
    expect(Object.keys(roc)).toHaveLength(17);
    expect(roc.status).toBe('live');
    expect(roc.apparatusId).toBe('app-lab-table');
    expect(roc.marks).toBe(18);
    expect(roc.section).toBe('A');
    expect(roc.subject).toBe('physics');
    expect(roc.imperfectionsSupported).toEqual(['reactionDelay']);
    expect(roc.videoSlot).toBeNull();
    expect(roc.vivaBank.map((item) => item.id)).toEqual([
      'phy-a-12-v1',
      'phy-a-12-v2',
      'phy-a-12-v3',
      'phy-a-12-v4',
    ]);
    expect(roc.vivaBank.map((item) => item.difficulty)).toEqual([
      'easy',
      'easy',
      'medium',
      'hard',
    ]);
    expect(roc.faultDebugger.map((item) => item.id)).toEqual([
      'phy-a-12-f1',
      'phy-a-12-f2',
      'phy-a-12-f3',
    ]);
    expect(MALAYALAM_RE.test(JSON.stringify(roc))).toBe(false);
  });

  it('keeps the observation schema and graph schema verbatim', () => {
    expect(roc).toBeDefined();
    if (!roc) return;
    expect(roc.observationSchema.map((column) => column.key)).toEqual(['time', 'temp', 'excess']);
    expect(roc.observationSchema.map((column) => column.label)).toEqual([
      'Time t',
      'Temperature θ',
      'Excess temperature (θ − θ₀)',
    ]);
    expect(roc.observationSchema.map((column) => column.unit)).toEqual(['min', '°C', '°C']);
    expect(roc.observationSchema.map((column) => column.decimals)).toEqual([1, 1, 1]);
    expect(roc.graphSchema).toEqual({
      xKey: 'time',
      yKey: 'excess',
      title: 'Excess temperature against time',
      xLabel: 'Time t (min)',
      yLabel: 'Excess temperature θ − θ₀ (°C)',
      curveType: 'exponential',
      analysisHint:
        'The curve falls like an exponential decay; a plot of log(θ − θ₀) against t is a straight line with slope −k.',
    });
  });

  it('completes the record blueprint in live-row order with verbatim aims and formulas', () => {
    expect(roc).toBeDefined();
    if (!roc) return;
    const blueprint = roc.recordBlueprint;
    expect(Object.keys(blueprint)).toEqual([
      'aim',
      'apparatus',
      'principle',
      'formulas',
      'diagramNote',
      'procedure',
      'tabularNote',
      'calculation',
      'result',
    ]);
    expect(blueprint.aim).toBe(roc.aim);
    expect(blueprint.principle).toBe(roc.principleAndFormula.summary);
    expect(blueprint.formulas).toEqual(roc.principleAndFormula.formulas);
    expect(blueprint.apparatus).toEqual([
      'Copper calorimeter with lid and stirrer',
      'Thermometer and stopwatch',
      'Hot water and tripod stand',
    ]);
    expect(blueprint.procedure).toHaveLength(4);
    expect(blueprint.diagramNote.length).toBeGreaterThan(40);
    expect(blueprint.tabularNote.length).toBeGreaterThan(40);
    expect(blueprint.calculation.length).toBeGreaterThan(40);
    expect(blueprint.result).toContain('min⁻¹');
  });

  it('trims the physics catalog to 19 rows with the seven deleted ids gone', () => {
    expect(physicsCatalog.labs).toHaveLength(19);
    const ids = physicsCatalog.labs.map((lab) => lab.id);
    for (const gone of DELETED_IDS) expect(ids, gone).not.toContain(gone);
    const rocIndex = ids.indexOf('phy-a-12-rate-of-cooling');
    expect(rocIndex).toBeGreaterThanOrEqual(0);
    expect(ids[rocIndex - 1]).toBe('phy-a-06-simple-pendulum');
    expect(ids[rocIndex + 1]).toBe('phy-a-13-screw-gauge');
    expect(ids[ids.length - 1]).toBe('phy-b-11-diode-zener');
    expect(ids[ids.length - 2]).toBe('phy-b-10-liquid-lens');
    expect(physicsCatalog.version).toBe('1.0.0');
    expect(physicsCatalog.sectionOrder).toEqual(['A', 'B']);
    expect(physicsCatalog.rubric.totalMarks).toBe(40);
    expect(physicsCatalog.rubric.recordMarks).toBe(4);
    expect(physicsCatalog.rubric.vivaMarks).toBeNull();
    expect(physicsCatalog.rubric.criteria.map((criterion) => criterion.marks)).toEqual([
      5, 2, 6, 4, 1, 4,
    ]);
    expect(physicsCatalog.rubric.criteria.every((criterion) => criterion.verified)).toBe(true);
    expect(physicsCatalog.rubric.rules).toHaveLength(4);
  });

  it('trims the index to 19 physics rows, flips phy-a-12 live and leaves other subjects untouched', () => {
    const physicsRows = syllabusIndex.labs.filter((row) => row.subject === 'physics');
    expect(physicsRows).toHaveLength(19);
    expect(physicsRows.filter((row) => row.status === 'live')).toHaveLength(19);
    expect(syllabusIndex.subjects.find((subject) => subject.subject === 'physics')?.labCount).toBe(19);
    for (const gone of DELETED_IDS) {
      expect(syllabusIndex.labs.some((row) => row.id === gone), gone).toBe(false);
    }
    const rocRow = syllabusIndex.labs.find((row) => row.id === 'phy-a-12-rate-of-cooling');
    expect(rocRow?.status).toBe('live');
    expect(rocRow?.apparatusId).toBe('app-lab-table');
    expect(rocRow?.marks).toBe(18);
    expect(rocRow?.section).toBe('A');
    expect(syllabusIndex.subjects.find((subject) => subject.subject === 'chemistry')?.labCount).toBe(5);
    expect(syllabusIndex.subjects.find((subject) => subject.subject === 'botany')?.labCount).toBe(10);
    expect(syllabusIndex.subjects.find((subject) => subject.subject === 'zoology')?.labCount).toBe(4);
    expect(
      syllabusIndex.labs.filter((row) => row.subject === 'chemistry' && row.status === 'live'),
    ).toHaveLength(5);
    expect(
      syllabusIndex.labs.filter((row) => row.subject === 'zoology' && row.status === 'live'),
    ).toHaveLength(4);
    expect(hasApparatus('app-lab-table')).toBe(true);
    expect(hasApparatus('app-thermal-fluid-rig')).toBe(false);
    expect(listApparatusIds()).toHaveLength(13);
  });

  it('keeps the physics index rows in catalog order', () => {
    const catalogIds = physicsCatalog.labs.map((lab) => lab.id);
    const indexIds = syllabusIndex.labs
      .filter((row) => row.subject === 'physics')
      .map((row) => row.id);
    expect(indexIds).toEqual(catalogIds);
  });
});

/* ================================ group 11 ================================ */

describe('11. Zero-blue and raw-source audit (new rig files)', () => {
  it('keeps every cooling table hex warm and six-digit', () => {
    const hexes = listCoolingTableHexes();
    expect(hexes.length).toBeGreaterThan(0);
    for (const hex of hexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex), hex).toBe(false);
    }
    expect(hexes).toContain('#FFB877');
    expect(listCoolingTableHexes()).toEqual(listCoolingTableHexes());
  });

  it('keeps the new cooling modules free of blue classes, Malayalam, RNG, URLs and private refs', () => {
    const names = [
      'coolingTableLab.ts',
      'coolingTableCoachSteps.ts',
      'CoolingLabTable.tsx',
      'CoolingTablePanel.tsx',
    ];
    for (const name of names) {
      const source = rigFile(name);
      expect(source.length, name).toBeGreaterThan(100);
      expect(BLUE_CLASS_RE.test(source), name).toBe(false);
      expect(MALAYALAM_RE.test(source), name).toBe(false);
      expect(source.includes(UNSEEDED_RANDOM), name).toBe(false);
      expect(/https?:\/\//.test(source), name).toBe(false);
      expect(GOVERNANCE_RE.test(source), name).toBe(false);
      expect(PRIVATE_FILES_RE.test(source), name).toBe(false);
      expect(source.includes('../thermal-fluid-rig'), name).toBe(false);
      expect(source.includes('../titration-rig'), name).toBe(false);
      expect(source.includes('../test-tube-rack'), name).toBe(false);
      expect(source.includes('thermal-fluid'), name).toBe(false);
    }
    const engine = rigFile('coolingTableLab.ts');
    expect(engine).toContain('gradePhysicsAttempt(');
    expect(engine).toContain('mulberry32(');
    expect(engine).toContain('coolingThetaC(');
    expect(/from ['"]react['"]/.test(engine)).toBe(false);
    const panel = rigFile('CoolingTablePanel.tsx');
    expect(panel).toContain('min-h-11');
    expect(panel).toContain('whitespace-normal');
    expect(panel).toContain('data-lt-option-set="true"');
    expect(panel).toContain('showBestFit={false}');
    expect(panel).toContain('data-readiness-live="true"');
    expect(panel).toContain('COOLING_TABLE_EXAM_PLACEHOLDERS');
  });
});

/* ================================ group 12 ================================ */

describe('12. DOM-contract and guard source pins', () => {
  it('pins the cooling component keyed wrapper, exam coach guard and post-submit reveal', () => {
    const componentSource = rigFile('CoolingLabTable.tsx');
    expect(componentSource.length).toBeGreaterThan(500);
    expect(componentSource).toContain(
      "key={props.labId + ':' + props.mode + ':' + props.seed + ':' + props.resetSignal}",
    );
    expect(componentSource).toContain('isExam ? null');
    expect(componentSource).toContain('onAutoDemoStateChange');
    expect(componentSource).toContain('id="lt-reveal-card"');
    expect(componentSource).toContain('submittedResult ? (');
    expect(componentSource).toContain('imperfectionsOn: imperfections.reactionDelay');
    expect(componentSource).not.toContain('setInterval');
    expect(componentSource).not.toContain('setTimeout');
    expect(componentSource).toContain("runAction('log-reading', 'calorimeter', null)");
    expect(componentSource).toContain("labId + '-cooling'");
  });

  it('pins the panel exam gates and the LabTable dispatcher plus registry invariants', () => {
    const panelSource = rigFile('CoolingTablePanel.tsx');
    expect(panelSource).toContain('!examMode && !submitted');
    expect(panelSource).toContain('id="lt-check-k"');
    expect(panelSource).toContain('id="lt-k-practice-hint"');
    expect(panelSource).toContain('COOLING_TABLE_EXAM_PLACEHOLDERS');
    expect(panelSource).toContain('id="lt-check-k-hint"');
    expect(panelSource).toContain('id="lt-submit-btn"');

    const dispatcherSource = rigFile('LabTable.tsx');
    expect(dispatcherSource).toContain('isTitrationTableLab(props.labId)');
    expect(dispatcherSource).toContain('isCoolingTableLab(props.labId)');
    expect(dispatcherSource).toContain('<CoolingLabTable {...props} />');

    const registrySource = registryRawSource();
    expect(registrySource).toBeTruthy();
    const registrationCount = registrySource.split('registerApparatus({').length - 1;
    expect(registrationCount).toBe(13);
    expect(registrySource).not.toContain("id: 'app-thermal-fluid-rig'");
    expect(registrySource).not.toContain('id: "app-thermal-fluid-rig"');
    expect(hasApparatus('app-lab-table')).toBe(true);
    expect(hasApparatus('app-thermal-fluid-rig')).toBe(false);
  });
});

/* ================================ group 13 ================================ */

describe('13. Barrel and non-regression pins', () => {
  it('exports the cooling family from the lab-table barrel and keeps existing exports', () => {
    expect(LabTableBarrel.CoolingLabTable).toBeDefined();
    expect(LabTableBarrel.CoolingTablePanel).toBeDefined();
    expect(LabTableBarrel.COOLING_TABLE_COACH_STEPS).toBe(COOLING_TABLE_COACH_STEPS);
    expect(LabTableBarrel.COOLING_TABLE_QUIPS).toBe(COOLING_TABLE_QUIPS);
    expect(LabTableBarrel.COOLING_TABLE_DEMO_FRAMES).toBe(COOLING_TABLE_DEMO_FRAMES);
    expect(LabTableBarrel.getCoolingTableWiring).toBe(getCoolingTableWiring);
    expect(LabTableBarrel.coolingTableObjectSet).toBe(coolingTableObjectSet);
    expect(LabTableBarrel.default).toBeDefined();
    expect(LabTableBarrel.SALT_TABLE_COACH_STEPS).toBeDefined();
    expect(LabTableBarrel.SALT_TABLE_QUIPS).toBeDefined();
    expect(LabTableBarrel.SALT_TABLE_SUBMIT_LABEL).toBeDefined();
    expect(LabTableBarrel.TITRATION_TABLE_COACH_STEPS).toBeDefined();
    expect(LabTableBarrel.TITRATION_TABLE_QUIPS).toBeDefined();
    expect(LabTableBarrel.TITRATION_TABLE_SUBMIT_LABEL).toBeDefined();
    expect(LabTableBarrel.SaltLogPanel).toBeDefined();
    expect(LabTableBarrel.TitrationTablePanel).toBeDefined();
  });

  it('maps observation values to the catalog keys and resolves the cooling wiring with a safe fallback', () => {
    const values = coolingTableObservationValues({
      timeRaw: ' 1.0 ',
      tempRaw: ' 78.3 ',
      excessRaw: ' 51.3 ',
    });
    expect(Object.keys(values)).toEqual(
      (rocObservationSchema() ?? []).map((column) => column.key),
    );
    expect(values).toEqual({ time: '1.0', temp: '78.3', excess: '51.3' });

    const wiring = getCoolingTableWiring('phy-a-12-rate-of-cooling');
    expect(wiring.labId).toBe('phy-a-12-rate-of-cooling');
    expect(wiring.badge).toBe(COOLING_TABLE_BADGE);
    expect(wiring.coachSteps).toHaveLength(7);
    expect(wiring.demoFrames).toHaveLength(6);
    expect(wiring.stageOrder).toEqual(['setup', 'observe', 'calculate']);
    expect(wiring.stageLabels).toEqual({ setup: 'Setup', observe: 'Observe', calculate: 'Calculate' });
    expect(wiring.objectIds).toHaveLength(6);
    expect(wiring.layoutEntries).toHaveLength(6);
    expect(wiring.shelfLegend).toHaveLength(2);
    expect(wiring.generateSpec(1, 'learn')).toEqual(LEARN_COOLING);
    expect(wiring.pickViva(1, 'learn', LEARN_COOLING).id).toBeTruthy();

    expect(() => getCoolingTableWiring('unknown-lab')).not.toThrow();
    expect(getCoolingTableWiring('unknown-lab').labId).toBe('phy-a-12-rate-of-cooling');
    expect(COOLING_TABLE_BADGE).toBe('Rate of Cooling');
    expect(COOLING_TABLE_SUBMIT_LABEL).toBe('Submit Attempt & Grade (18 Verified Marks)');
    expect(COOLING_TABLE_GUIDED_PLACEHOLDERS).toEqual({
      time: 'e.g. 1.0 min…',
      temp: 'e.g. 78.3 °C…',
      excess: 'e.g. 51.3 °C…',
      k: 'e.g. 0.030…',
    });
    expect(COOLING_TABLE_EXAM_PLACEHOLDERS).toEqual({
      time: 'value in minutes',
      temp: 'value in degrees Celsius',
      excess: 'value in degrees Celsius',
      k: 'value in min⁻¹',
    });
  });

  it('leaves the staged, rack and titration catalog rows untouched', () => {
    const chemistryCatalog = chemistryCatalogJson as unknown as {
      labs: Array<{ id: string; status: string }>;
    };
    expect(chemistryCatalog.labs.map((lab) => lab.id)).toEqual([
      'che-01-kmno4-oxalic-titration',
      'che-02-acidimetry-titration',
      'che-03-alkalimetry-titration',
      'che-04-salt-analysis',
      'che-05-organic-functional-groups',
    ]);
    expect(chemistryCatalog.labs.every((lab) => lab.status === 'live')).toBe(true);
    expect(syllabusIndex.labs.find((row) => row.id === 'che-01-kmno4-oxalic-titration')?.apparatusId).toBe(
      'app-titration-rig',
    );
    expect(syllabusIndex.labs.find((row) => row.id === 'che-02-acidimetry-titration')?.apparatusId).toBe(
      'app-lab-table',
    );
    expect(syllabusIndex.labs.find((row) => row.id === 'che-05-organic-functional-groups')?.apparatusId).toBe(
      'app-test-tube-rack',
    );
    expect(syllabusIndex.labs.find((row) => row.id === 'zoo-01-biomolecule-tests')?.apparatusId).toBe(
      'app-test-tube-rack',
    );
    const ids = physicsCatalog.labs.map((lab) => lab.id);
    for (const id of [
      'phy-a-01-vernier-callipers',
      'phy-a-05-helical-spring',
      'phy-a-13-screw-gauge',
      'phy-a-14-spherometer',
      'phy-b-08-prism',
      'phy-b-10-liquid-lens',
      'phy-b-11-diode-zener',
    ]) {
      expect(ids, id).toContain(id);
    }
    for (const lab of physicsCatalog.labs) {
      expect(lab.status).toBe('live');
    }
  });

  it('returns a stable wiring identity across calls', () => {
    expect(getCoolingTableWiring('phy-a-12-rate-of-cooling')).toBe(
      getCoolingTableWiring('phy-a-12-rate-of-cooling'),
    );
    expect(getCoolingTableWiring('unknown-lab')).toBe(
      getCoolingTableWiring('phy-a-12-rate-of-cooling'),
    );
  });
});

function rocObservationSchema(): Array<{ key: string }> | undefined {
  return physicsCatalog.labs.find((lab) => lab.id === 'phy-a-12-rate-of-cooling')?.observationSchema;
}
