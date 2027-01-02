import { describe, expect, it } from 'vitest';
import zoologyCatalogJson from '@data/syllabus/zoology/catalog.json';
import chemistryCatalogJson from '@data/syllabus/chemistry/catalog.json';
import syllabusIndexJson from '@/data/syllabusIndex.data.json';
import { hasApparatus, listApparatusIds } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import { LAB_OBJECT_KINDS } from '@/apparatus/shared/lab-table/objectModel';
import { TABLE_VERBS, type TableVerbId } from '@/apparatus/shared/lab-table/verbs';
import { pickLabTableQuip } from '@/apparatus/shared/lab-table/eventLog';
import {
  MIN_HIT_PX,
  VIEWBOX_HEIGHT,
  buildTableLayout,
} from '@/apparatus/shared/lab-table/scene/geometry';
import type { CoachStep } from '@/components/mascot/coachEngine';
import { formatAttemptId, mulberry32 } from '@/utils/seededRandom';
import {
  BIO_ASSIGNMENTS,
  BIO_MOLECULE_LABELS,
  BIO_SAMPLE_SLOT_IDS,
  BIO_TEST_STATION_IDS,
  BIO_VIVA_POOL,
  LEARN_BIO,
  LEARN_URINE,
  URINE_CONSTITUENT_IDS,
  URINE_CONSTITUENT_LABELS,
  URINE_PHYSICAL_OBSERVATIONS,
  URINE_STATION_IDS,
  URINE_SUBSETS,
  URINE_TEST_STATION_IDS,
  URN_VIVA_POOL,
  ZOO_01_RUBRIC_NOTE,
  ZOO_02_RUBRIC_NOTE,
  bioStationInferenceFor,
  bioStationObservationFor,
  urineStationInferenceFor,
  urineStationObservationFor,
  vivaConclusionLeaksBio,
  vivaConclusionLeaksUrine,
  type BioSpec,
  type UrineSpec,
} from '../../test-tube-rack/engine';
import { getRackLabWiring, type RackAttemptInput } from '../../test-tube-rack/rackLabWiring';
import { BIO_PRESET } from '../../test-tube-rack/biomoleculeTestsLab';
import { URINE_MENU_ID_OF, URINE_PRESET } from '../../test-tube-rack/urineAnalysisLab';
import {
  BIO_ADD_BENEDICT,
  BIO_ADD_NAOH,
  BIO_CUSO4_NO_NAOH,
  BIO_WARM_NEUTRAL,
  URN_ADD_ACETIC,
  URN_ADD_BENZIDINE,
  URN_ADD_BENEDICT,
  URN_ADD_NITROPRUSSIDE,
  URN_ADD_SULPHATE,
  URN_AMMONIA_PREREQ,
  URN_PEROXIDE_NO_BENZIDINE,
  URN_WARM_NEUTRAL,
  ZOO_TABLE_ACTION_VERB,
  ZOO_TABLE_BIO_MENU_ID_BY_SLOT,
  ZOO_TABLE_BIO_SLOT_OF_SAMPLE,
  ZOO_TABLE_BIO_STATIONS,
  ZOO_TABLE_CONCLUSION_MENUS,
  ZOO_TABLE_DEMO_FRAMES,
  ZOO_TABLE_HEXES,
  ZOO_TABLE_LAB_IDS,
  ZOO_TABLE_OBJECT_IDS,
  ZOO_TABLE_RUBRIC_NOTES,
  ZOO_TABLE_STAGE_ORDERS,
  ZOO_TABLE_STAGE_LABELS,
  ZOO_TABLE_SUBMIT_LABEL,
  ZOO_TABLE_URINE_MENU_ID_BY_CONSTITUENT,
  ZOO_TABLE_URINE_STATIONS,
  ZOO_TABLE_VIVA_BADGE,
  ZOO_TABLE_VIVA_FOOTNOTES,
  ZOO_TABLE_UNKNOWN_OBJECT,
  appendZooTableEvent,
  buildZooTableMeta,
  buildZooTableReadiness,
  buildZooTableReveal,
  createInitialZooTableState,
  deriveZooTableStage,
  getZooTableWiring,
  gradeZooTableAttempt,
  isZooTableLab,
  listZooTableHexes,
  pickZooTableViva,
  replayZooTableEvents,
  resolveZooTableActivation,
  runZooTableAction,
  zooTableGlyphForObservation,
  zooTableLabIdOf,
  zooTableLayoutEntries,
  zooTableLegend,
  zooTableLogFromJson,
  zooTableLogToJson,
  zooTableObjectIds,
  zooTableObjectSet,
  zooTableObservationValues,
  zooTableOutcomeForStation,
  zooTableOutcomeOfCaption,
  zooTablePairNoopReason,
  zooTableSampleLabel,
  zooTableStationMenu,
  type ZooTableActionKind,
  type ZooTableAttemptInput,
  type ZooTableAttemptRow,
  type ZooTableLog,
  type ZooTableSpec,
  type ZooTableState,
} from '../zooTableLab';
import {
  ZOO_TABLE_BIO_COACH_STEPS,
  ZOO_TABLE_QUIPS,
  ZOO_TABLE_URINE_COACH_STEPS,
} from '../zooTableCoachSteps';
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
const KERNEL_SOURCE = import.meta.glob('../../shared/lab-table/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

function rigFile(name: string): string {
  const entry = Object.entries(RIG_SOURCE).find(([path]) => path.split('/').pop() === name);
  return entry ? entry[1] : '';
}

const BIO_LAB = 'zoo-01-biomolecule-tests';
const URINE_LAB = 'zoo-02-urine-analysis';
const BIO_OBJECT_IDS = [
  'bottle-iodine',
  'bottle-benedict',
  'bottle-naoh',
  'bottle-cuso4',
  'sample-a',
  'sample-b',
  'sample-c',
  'sample-d',
  'burner',
];
const URINE_OBJECT_IDS = [
  'bottle-acetic-acid',
  'bottle-benedict',
  'bottle-nitroprusside',
  'bottle-ammonium-sulphate',
  'bottle-liquor-ammonia',
  'bottle-benzidine',
  'bottle-hydrogen-peroxide',
  'sulphur-powder',
  'urine-sample',
  'burner',
];

interface ZooCatalogLab {
  id: string;
  section: string;
  marks: number | null;
  status: string;
  apparatusId: string | null;
  aim: string;
  principleAndFormula: { summary: string; formulas: string[] };
  imperfectionsSupported: string[];
  observationSchema: Array<{ key: string; label: string; unit: string; inputType: string }>;
  graphSchema: unknown;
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
  vivaBank: Array<{ id: string }>;
  faultDebugger: Array<{ id: string }>;
  videoSlot: unknown;
  title: string;
}

const zoologyCatalog = zoologyCatalogJson as unknown as {
  version: string;
  rubric: {
    totalMarks: number;
    recordMarks: number | null;
    vivaMarks: number | null;
    preGateMarks: number | null;
    internalSplitStatus: string;
    criteria: Array<{ id: string; marks: number | null; verified: boolean }>;
  };
  sectionOrder: string[];
  labs: ZooCatalogLab[];
};

function zooLab(id: string): ZooCatalogLab {
  const lab = zoologyCatalog.labs.find((entry) => entry.id === id);
  if (!lab) throw new Error('missing catalog lab ' + id);
  return lab;
}

const chemistryCatalog = chemistryCatalogJson as unknown as {
  labs: Array<{ id: string; status: string; apparatusId: string | null }>;
};

const syllabusIndex = syllabusIndexJson as unknown as {
  subjects: Array<{ subject: string; labCount: number }>;
  labs: Array<{
    id: string;
    subject: string;
    status: string;
    apparatusId: string | null;
    marks: number | null;
  }>;
};

function chemistryLab(id: string): { id: string; status: string; apparatusId: string | null } {
  const lab = chemistryCatalog.labs.find((entry) => entry.id === id);
  if (!lab) throw new Error('missing chemistry lab ' + id);
  return lab;
}

interface TestBeat {
  action: ZooTableActionKind;
  actorId: string;
  targetId: string | null;
}

function beat(
  action: ZooTableActionKind,
  actorId: string,
  targetId: string | null = null,
): TestBeat {
  return { action, actorId, targetId };
}

function runFlow(
  labId: string,
  spec: ZooTableSpec,
  beats: readonly TestBeat[],
): {
  log: ZooTableLog;
  results: ReturnType<typeof runZooTableAction>[];
  state: ZooTableState;
} {
  let state = createInitialZooTableState(labId);
  let log: ZooTableLog = [];
  const results: ReturnType<typeof runZooTableAction>[] = [];
  for (const item of beats) {
    const result = runZooTableAction(state, item.action, item.actorId, item.targetId, spec, labId);
    results.push(result);
    if (!result.refused) {
      log = appendZooTableEvent(log, result.event);
      state = result.state;
    }
  }
  return { log, results, state };
}

function bioRowsFor(spec: BioSpec): ZooTableAttemptRow[] {
  const rows: ZooTableAttemptRow[] = [];
  for (const stationId of BIO_TEST_STATION_IDS) {
    for (const slot of BIO_SAMPLE_SLOT_IDS) {
      rows.push({
        stationId,
        sampleId: 'sample-' + slot.toLowerCase(),
        observation: bioStationObservationFor(spec, stationId, slot),
        inference: bioStationInferenceFor(spec, stationId, slot),
      });
    }
  }
  return rows;
}

function bioConclusionsFor(spec: BioSpec): Record<string, string> {
  return {
    [ZOO_TABLE_BIO_MENU_ID_BY_SLOT.a]: BIO_MOLECULE_LABELS[spec.assignment.A],
    [ZOO_TABLE_BIO_MENU_ID_BY_SLOT.b]: BIO_MOLECULE_LABELS[spec.assignment.B],
    [ZOO_TABLE_BIO_MENU_ID_BY_SLOT.c]: BIO_MOLECULE_LABELS[spec.assignment.C],
  };
}

function urineRowsFor(spec: UrineSpec): ZooTableAttemptRow[] {
  return URINE_STATION_IDS.map((stationId) => ({
    stationId,
    sampleId: 'urine-sample',
    observation: urineStationObservationFor(spec, stationId),
    inference: urineStationInferenceFor(spec, stationId),
  }));
}

function urineConclusionsFor(spec: UrineSpec): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of URINE_CONSTITUENT_IDS) {
    out[ZOO_TABLE_URINE_MENU_ID_BY_CONSTITUENT[id]] = spec.constituents.includes(id)
      ? 'Present'
      : 'Absent';
  }
  return out;
}

function tableToRackInput(labId: string, table: ZooTableAttemptInput): RackAttemptInput {
  if (labId === BIO_LAB) {
    const conclusions: Record<string, string | null> = {};
    for (const slot of ['a', 'b', 'c'] as const) {
      conclusions['ttr-bio-conclusion-' + slot] =
        table.conclusions[ZOO_TABLE_BIO_MENU_ID_BY_SLOT[slot]] ?? null;
    }
    return {
      vivaCorrect: table.vivaCorrect,
      vivaAnswered: table.vivaAnswered,
      rows: table.rows.map((row) => ({
        stationId: row.stationId,
        sampleId: 'ttr-bio-sample-' + row.sampleId.replace('sample-', ''),
        observation: row.observation,
        inference: row.inference,
      })),
      conclusions,
      formulaInput: '',
    };
  }
  const conclusions: Record<string, string | null> = {};
  for (const id of URINE_CONSTITUENT_IDS) {
    conclusions[URINE_MENU_ID_OF[id]] =
      table.conclusions[ZOO_TABLE_URINE_MENU_ID_BY_CONSTITUENT[id]] ?? null;
  }
  return {
    vivaCorrect: table.vivaCorrect,
    vivaAnswered: table.vivaAnswered,
    rows: table.rows.map((row) => ({
      stationId: row.stationId,
      sampleId: 'ttr-urn-sample-given',
      observation: row.observation,
      inference: row.inference,
    })),
    conclusions,
    formulaInput: '',
  };
}

function rectsOverlap(
  a: { left: number; top: number; width: number; height: number },
  b: { left: number; top: number; width: number; height: number },
): boolean {
  const epsilon = 1e-6;
  return (
    a.left < b.left + b.width - epsilon &&
    b.left < a.left + a.width - epsilon &&
    a.top < b.top + b.height - epsilon &&
    b.top < a.top + a.height - epsilon
  );
}

function completionKind(step: CoachStep): string {
  const completion = step.completion;
  if (!completion) return 'default';
  if (completion.type === 'action') return 'action:' + completion.event;
  if (completion.type === 'readings') return 'readings:' + completion.count;
  return 'manual';
}

function bioPoolPrompt(id: string): (typeof BIO_VIVA_POOL)[number] {
  const prompt = BIO_VIVA_POOL.find((entry) => entry.id === id);
  if (!prompt) throw new Error('missing bio viva prompt ' + id);
  return prompt;
}

function urinePoolPrompt(id: string): (typeof URN_VIVA_POOL)[number] {
  const prompt = URN_VIVA_POOL.find((entry) => entry.id === id);
  if (!prompt) throw new Error('missing urine viva prompt ' + id);
  return prompt;
}

/* ================================ group 1 ================================= */

describe('1. Scope + wiring + inventory + layout', () => {
  it('pins the zoo lab scope ids exactly', () => {
    expect(ZOO_TABLE_LAB_IDS).toEqual(['zoo-01-biomolecule-tests', 'zoo-02-urine-analysis']);
    expect(isZooTableLab(BIO_LAB)).toBe(true);
    expect(isZooTableLab(URINE_LAB)).toBe(true);
    expect(isZooTableLab('che-04-salt-analysis')).toBe(false);
    expect(isZooTableLab('phy-a-12-rate-of-cooling')).toBe(false);
    expect(isZooTableLab('')).toBe(false);
    expect(zooTableLabIdOf(BIO_LAB)).toBe(BIO_LAB);
    expect(zooTableLabIdOf(URINE_LAB)).toBe(URINE_LAB);
    expect(zooTableLabIdOf('che-05-organic-functional-groups')).toBeNull();
  });

  it('returns a stable wiring identity per lab with an unknown fallback', () => {
    const bio = getZooTableWiring(BIO_LAB);
    const urine = getZooTableWiring(URINE_LAB);
    expect(getZooTableWiring(BIO_LAB)).toBe(bio);
    expect(getZooTableWiring(URINE_LAB)).toBe(urine);
    expect(getZooTableWiring('unknown-lab')).toBe(bio);
    expect(bio).not.toBe(urine);
    expect(bio.labId).toBe(BIO_LAB);
    expect(urine.labId).toBe(URINE_LAB);
    expect(bio.labSlug).toBe('zoo-bio');
    expect(urine.labSlug).toBe('zoo-urn');
    expect(bio.badge).toBe('Biomolecule tests');
    expect(urine.badge).toBe('Urine analysis');
    expect(bio.submitLabel).toBe('Submit Attempt');
    expect(urine.submitLabel).toBe('Submit Attempt');
    expect(ZOO_TABLE_SUBMIT_LABEL).toBe('Submit Attempt');
    expect(bio.vivaBadge).toBe('Practice self-check');
    expect(urine.vivaBadge).toBe('Practice self-check');
    expect(ZOO_TABLE_VIVA_BADGE).toBe('Practice self-check');
    expect(bio.vivaFootnote).toBe(ZOO_01_RUBRIC_NOTE);
    expect(urine.vivaFootnote).toBe(ZOO_02_RUBRIC_NOTE);
    expect(ZOO_TABLE_VIVA_FOOTNOTES).toEqual({ bio: ZOO_01_RUBRIC_NOTE, urine: ZOO_02_RUBRIC_NOTE });
    expect(ZOO_TABLE_RUBRIC_NOTES).toEqual({ bio: ZOO_01_RUBRIC_NOTE, urine: ZOO_02_RUBRIC_NOTE });
    expect(bio.coachSteps).toBe(ZOO_TABLE_BIO_COACH_STEPS);
    expect(urine.coachSteps).toBe(ZOO_TABLE_URINE_COACH_STEPS);
    expect(bio.stations).toBe(ZOO_TABLE_BIO_STATIONS);
    expect(urine.stations).toBe(ZOO_TABLE_URINE_STATIONS);
    expect(bio.conclusionMenus).toBe(ZOO_TABLE_CONCLUSION_MENUS[BIO_LAB]);
    expect(urine.conclusionMenus).toBe(ZOO_TABLE_CONCLUSION_MENUS[URINE_LAB]);
    expect(bio.objectIds).toEqual(BIO_OBJECT_IDS);
    expect(urine.objectIds).toEqual(URINE_OBJECT_IDS);
  });

  it('inventories nine bio objects, ten urine objects, the legend chips and the initial object set', () => {
    expect(ZOO_TABLE_OBJECT_IDS[BIO_LAB]).toEqual(BIO_OBJECT_IDS);
    expect(ZOO_TABLE_OBJECT_IDS[URINE_LAB]).toEqual(URINE_OBJECT_IDS);
    expect(zooTableObjectIds(BIO_LAB)).toHaveLength(9);
    expect(zooTableObjectIds(URINE_LAB)).toHaveLength(10);

    const bioEntries = zooTableLayoutEntries(BIO_LAB);
    expect(bioEntries.filter((entry) => entry.zone === 'shelf').map((entry) => entry.id)).toEqual(
      BIO_OBJECT_IDS.slice(0, 4),
    );
    expect(bioEntries.filter((entry) => entry.zone === 'bench').map((entry) => entry.id)).toEqual(
      BIO_OBJECT_IDS.slice(4),
    );
    const urineEntries = zooTableLayoutEntries(URINE_LAB);
    expect(urineEntries.filter((entry) => entry.zone === 'shelf').map((entry) => entry.id)).toEqual(
      URINE_OBJECT_IDS.slice(0, 8),
    );
    expect(urineEntries.filter((entry) => entry.zone === 'bench').map((entry) => entry.id)).toEqual(
      URINE_OBJECT_IDS.slice(8),
    );

    const bioLegend = zooTableLegend(BIO_LAB);
    expect(bioLegend).toHaveLength(8);
    expect(bioLegend.map((chip) => chip.id)).toEqual([
      'bottle-iodine',
      'bottle-benedict',
      'bottle-naoh',
      'bottle-cuso4',
      'sample-a',
      'sample-b',
      'sample-c',
      'sample-d',
    ]);
    expect(bioLegend.find((chip) => chip.id === 'bottle-iodine')?.label).toBe('Iodine solution');
    expect(bioLegend.find((chip) => chip.id === 'bottle-benedict')?.label).toBe("Benedict's reagent");
    expect(bioLegend.find((chip) => chip.id === 'bottle-naoh')?.label).toBe('NaOH solution');
    expect(bioLegend.find((chip) => chip.id === 'bottle-cuso4')?.label).toBe('1% CuSO₄');
    expect(bioLegend.find((chip) => chip.id === 'sample-a')?.label).toBe('Sample A');
    expect(bioLegend.find((chip) => chip.id === 'sample-d')?.label).toBe('Sample D');

    const urineLegend = zooTableLegend(URINE_LAB);
    expect(urineLegend).toHaveLength(9);
    expect(urineLegend.map((chip) => chip.id)).toEqual([
      'bottle-acetic-acid',
      'bottle-benedict',
      'bottle-nitroprusside',
      'bottle-ammonium-sulphate',
      'bottle-liquor-ammonia',
      'bottle-benzidine',
      'bottle-hydrogen-peroxide',
      'sulphur-powder',
      'urine-sample',
    ]);
    expect(urineLegend.find((chip) => chip.id === 'bottle-acetic-acid')?.label).toBe(
      'Dilute acetic acid',
    );
    expect(urineLegend.find((chip) => chip.id === 'bottle-nitroprusside')?.label).toBe(
      'Sodium nitroprusside',
    );
    expect(urineLegend.find((chip) => chip.id === 'bottle-ammonium-sulphate')?.label).toBe(
      'Ammonium sulphate',
    );
    expect(urineLegend.find((chip) => chip.id === 'bottle-liquor-ammonia')?.label).toBe(
      'Liquor ammonia',
    );
    expect(urineLegend.find((chip) => chip.id === 'bottle-benzidine')?.label).toBe(
      'Benzidine reagent',
    );
    expect(urineLegend.find((chip) => chip.id === 'bottle-hydrogen-peroxide')?.label).toBe(
      'Hydrogen peroxide',
    );
    expect(urineLegend.find((chip) => chip.id === 'sulphur-powder')?.label).toBe('Sulphur powder');
    expect(urineLegend.find((chip) => chip.id === 'urine-sample')?.label).toBe(
      'Given urine sample',
    );

    const bioSet = zooTableObjectSet(createInitialZooTableState(BIO_LAB), BIO_LAB);
    expect(bioSet.objects).toHaveLength(9);
    const bioBurner = bioSet.objects.find((object) => object.id === 'burner');
    expect(bioBurner?.kind).toBe('burner');
    expect(bioBurner?.lit).toBe(true);
    expect(bioBurner?.slotId).toBe('bench-burner');
    const tubeA = bioSet.objects.find((object) => object.id === 'sample-a');
    expect(tubeA?.kind).toBe('test-tube');
    expect(tubeA?.label).toBe('Sample A');
    expect(tubeA?.slotId).toBe('bench-sample-a');
    expect(tubeA?.contents.kind).toBe('solution');
    if (tubeA && tubeA.contents.kind === 'solution') {
      expect(tubeA.contents.volumeMl).toBe(60);
      expect(tubeA.contents.tintHex).toBe('#F3E8DC');
      expect(tubeA.contents.reagents).toEqual([]);
    }
    const bioIodine = bioSet.objects.find((object) => object.id === 'bottle-iodine');
    expect(bioIodine?.kind).toBe('reagent-bottle');
    expect(bioIodine?.slotId).toBe('shelf-bottle-iodine');
    expect(bioIodine?.contents.kind).toBe('empty');

    const urineSet = zooTableObjectSet(createInitialZooTableState(URINE_LAB), URINE_LAB);
    expect(urineSet.objects).toHaveLength(10);
    const sulphur = urineSet.objects.find((object) => object.id === 'sulphur-powder');
    expect(sulphur?.kind).toBe('salt-container');
    expect(sulphur?.label).toBe('Sulphur powder');
    expect(sulphur?.slotId).toBe('shelf-sulphur-powder');
    const urineTube = urineSet.objects.find((object) => object.id === 'urine-sample');
    expect(urineTube?.label).toBe('Given urine sample');
    expect(urineTube?.slotId).toBe('bench-urine-sample');
    if (urineTube && urineTube.contents.kind === 'solution') {
      expect(urineTube.contents.volumeMl).toBe(60);
      expect(urineTube.contents.tintHex).toBe('#F2D07A');
    }
    expect(zooTableSampleLabel(BIO_LAB, 'sample-c')).toBe('Sample C');
    expect(zooTableSampleLabel(URINE_LAB, 'urine-sample')).toBe('Given urine sample');
  });

  it('lays out both benches at 360 / 768 / 1280 with >= 44 px hits, zero overlaps and the 360 band heights', () => {
    for (const labId of ZOO_TABLE_LAB_IDS) {
      const entries = zooTableLayoutEntries(labId);
      for (const breakpoint of [360, 768, 1280] as const) {
        const layout = buildTableLayout(breakpoint, entries);
        expect(layout.placements, labId + ' ' + breakpoint).toHaveLength(entries.length);
        expect(layout.hits, labId + ' ' + breakpoint).toHaveLength(entries.length);
        for (const hit of layout.hits) {
          expect(hit.width, labId + ' ' + breakpoint + ' ' + hit.id).toBeGreaterThanOrEqual(
            MIN_HIT_PX,
          );
          expect(hit.height, labId + ' ' + breakpoint + ' ' + hit.id).toBeGreaterThanOrEqual(
            MIN_HIT_PX,
          );
        }
        for (let i = 0; i < layout.hits.length; i += 1) {
          for (let j = i + 1; j < layout.hits.length; j += 1) {
            expect(rectsOverlap(layout.hits[i], layout.hits[j]), labId + ' ' + breakpoint).toBe(
              false,
            );
          }
        }
        const contentBottom = layout.placements.reduce(
          (max, placement) => Math.max(max, placement.y + placement.size),
          0,
        );
        if (breakpoint === 360) {
          expect(contentBottom, labId).toBe(labId === BIO_LAB ? 464 : 664);
          expect(contentBottom).toBeLessThanOrEqual(VIEWBOX_HEIGHT[360]);
        }
        expect(layout.viewBoxHeight).toBeGreaterThanOrEqual(VIEWBOX_HEIGHT[breakpoint]);
      }
    }
  });

  it('pins the stage order and labels for both benches', () => {
    const bio = getZooTableWiring(BIO_LAB);
    const urine = getZooTableWiring(URINE_LAB);
    expect(bio.stageOrder).toEqual(['setup', 'tests', 'report']);
    expect(bio.stageLabels).toEqual({ setup: 'Setup', tests: 'Tests', report: 'Report' });
    expect(urine.stageOrder).toEqual(['physical', 'tests', 'report']);
    expect(urine.stageLabels).toEqual({ physical: 'Physical', tests: 'Tests', report: 'Report' });
    expect(ZOO_TABLE_STAGE_ORDERS[BIO_LAB]).toEqual(['setup', 'tests', 'report']);
    expect(ZOO_TABLE_STAGE_ORDERS[URINE_LAB]).toEqual(['physical', 'tests', 'report']);
    expect(ZOO_TABLE_STAGE_LABELS[BIO_LAB]).toEqual({
      setup: 'Setup',
      tests: 'Tests',
      report: 'Report',
    });
    expect(ZOO_TABLE_STAGE_LABELS[URINE_LAB]).toEqual({
      physical: 'Physical',
      tests: 'Tests',
      report: 'Report',
    });
  });
});

/* ================================ group 2 ================================= */

describe('2. Seeding parity vs the shipped rack', () => {
  const SEEDS = [1, 42, 999, 77777, 123456];

  it('deep-equals the rack wiring generateSpec on exam seeds for both labs', () => {
    for (const seed of SEEDS) {
      for (const labId of ZOO_TABLE_LAB_IDS) {
        const tableSpec = getZooTableWiring(labId).generateSpec(seed, 'exam');
        const rackSpec = getRackLabWiring(labId).generateSpec(seed, 'exam');
        expect(tableSpec, labId + ' seed ' + seed).toEqual(rackSpec);
      }
    }
  });

  it('returns the learn specs outside exam mode and is deterministic across calls', () => {
    for (const labId of ZOO_TABLE_LAB_IDS) {
      const wiring = getZooTableWiring(labId);
      const expected = labId === BIO_LAB ? LEARN_BIO : LEARN_URINE;
      expect(wiring.generateSpec(42, 'learn')).toEqual(expected);
      expect(wiring.generateSpec(42, 'auto-demo')).toEqual(expected);
      expect(wiring.generateSpec(42, 'exam')).toEqual(wiring.generateSpec(42, 'exam'));
      expect(getZooTableWiring(labId).generateSpec(7, 'learn')).toEqual(expected);
    }
    expect(getZooTableWiring(BIO_LAB).generateSpec(42, 'learn')).toEqual(LEARN_BIO);
    expect(getZooTableWiring(URINE_LAB).generateSpec(42, 'learn')).toEqual(LEARN_URINE);
  });

  it('rolls all six zoo-01 permutations over 120 seeds while D stays the water control', () => {
    const wiring = getZooTableWiring(BIO_LAB);
    const seen = new Set<string>();
    const slotValues: Record<string, Set<string>> = {
      A: new Set(),
      B: new Set(),
      C: new Set(),
      D: new Set(),
    };
    for (let seed = 1; seed <= 120; seed += 1) {
      const spec = wiring.generateSpec(seed, 'exam') as BioSpec;
      for (const slot of BIO_SAMPLE_SLOT_IDS) {
        expect(spec.assignment[slot], 'seed ' + seed + ' slot ' + slot).toBeDefined();
        slotValues[slot].add(spec.assignment[slot]);
      }
      expect(spec.assignment.D).toBe('water');
      const trio = ['A', 'B', 'C'].map((slot) => spec.assignment[slot]);
      expect(new Set(trio).size).toBe(3);
      seen.add(trio.join(','));
    }
    expect(seen.size).toBe(6);
    expect([...slotValues.A].sort()).toEqual(['glucose', 'protein', 'starch']);
    expect([...slotValues.B].sort()).toEqual(['glucose', 'protein', 'starch']);
    expect([...slotValues.C].sort()).toEqual(['glucose', 'protein', 'starch']);
    expect([...slotValues.D]).toEqual(['water']);
  });

  it('rolls valid canonical zoo-02 subsets over 200 seeds with at least 20 distinct', () => {
    const wiring = getZooTableWiring(URINE_LAB);
    const canonical = new Set(URINE_SUBSETS.map((subset) => subset.join(',')));
    const seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = wiring.generateSpec(seed, 'exam') as UrineSpec;
      expect(spec.constituents.length).toBeGreaterThan(0);
      const key = spec.constituents.join(',');
      expect(canonical.has(key), 'seed ' + seed + ' subset ' + key).toBe(true);
      seen.add(key);
    }
    expect(seen.size).toBeGreaterThanOrEqual(20);
  });

  it('pins the 31 canonical urine subsets and the six bio assignments', () => {
    expect(URINE_SUBSETS).toHaveLength(31);
    expect(new Set(URINE_SUBSETS.map((subset) => subset.join(','))).size).toBe(31);
    for (const subset of URINE_SUBSETS) {
      expect(subset.length).toBeGreaterThan(0);
      for (const id of subset) expect(URINE_CONSTITUENT_IDS).toContain(id);
    }
    expect(BIO_ASSIGNMENTS).toHaveLength(6);
    expect(BIO_SAMPLE_SLOT_IDS).toEqual(['A', 'B', 'C', 'D']);
    expect(Object.keys(ZOO_TABLE_BIO_SLOT_OF_SAMPLE)).toEqual([
      'sample-a',
      'sample-b',
      'sample-c',
      'sample-d',
    ]);
    expect(ZOO_TABLE_BIO_SLOT_OF_SAMPLE['sample-a']).toBe('A');
    expect(ZOO_TABLE_BIO_SLOT_OF_SAMPLE['sample-d']).toBe('D');
  });
});

/* ================================ group 3 ================================= */

describe('3. Station truths, menus and conclusions parity', () => {
  it('matches the rack preset station labels, reagents and hints verbatim', () => {
    expect(
      ZOO_TABLE_BIO_STATIONS.map((station) => ({
        id: station.id,
        label: station.label,
        reagent: station.reagent,
        hint: station.hint,
      })),
    ).toEqual(
      BIO_PRESET.stations.map((station) => ({
        id: station.id,
        label: station.label,
        reagent: station.reagent,
        hint: station.hint,
      })),
    );
    expect(
      ZOO_TABLE_URINE_STATIONS.map((station) => ({
        id: station.id,
        label: station.label,
        reagent: station.reagent,
        hint: station.hint,
      })),
    ).toEqual(
      URINE_PRESET.stations.map((station) => ({
        id: station.id,
        label: station.label,
        reagent: station.reagent,
        hint: station.hint,
      })),
    );
    expect(ZOO_TABLE_BIO_STATIONS).toHaveLength(4);
    expect(ZOO_TABLE_URINE_STATIONS).toHaveLength(6);
    expect(zooTableStationMenu(BIO_LAB, 'ttr-bio-stn-iodine')?.label).toBe('Iodine test');
    expect(zooTableStationMenu(BIO_LAB, 'ttr-urn-stn-hay')).toBeNull();
    expect(zooTableStationMenu(URINE_LAB, 'ttr-urn-stn-rothera')?.label).toBe("Rothera's test");
  });

  it('deep-equals the rack observation and inference unions station by station', () => {
    expect(
      ZOO_TABLE_BIO_STATIONS.map((station) => ({
        id: station.id,
        observationOptions: [...station.observationOptions],
        inferenceOptions: [...station.inferenceOptions],
      })),
    ).toEqual(
      BIO_PRESET.stations.map((station) => ({
        id: station.id,
        observationOptions: [...station.observationOptions],
        inferenceOptions: [...station.inferenceOptions],
      })),
    );
    expect(
      ZOO_TABLE_URINE_STATIONS.map((station) => ({
        id: station.id,
        observationOptions: [...station.observationOptions],
        inferenceOptions: [...station.inferenceOptions],
      })),
    ).toEqual(
      URINE_PRESET.stations.map((station) => ({
        id: station.id,
        observationOptions: [...station.observationOptions],
        inferenceOptions: [...station.inferenceOptions],
      })),
    );
    const physical = zooTableStationMenu(URINE_LAB, 'ttr-urn-stn-physical');
    expect(physical?.observationOptions).toHaveLength(4);
    expect([...(physical?.observationOptions ?? [])].sort()).toEqual(
      [
        URINE_PHYSICAL_OBSERVATIONS.none,
        URINE_PHYSICAL_OBSERVATIONS.albumin,
        URINE_PHYSICAL_OBSERVATIONS.ketone,
        URINE_PHYSICAL_OBSERVATIONS.both,
      ].sort(),
    );
    expect(physical?.inferenceOptions).toHaveLength(4);
    for (const station of [...ZOO_TABLE_BIO_STATIONS, ...ZOO_TABLE_URINE_STATIONS]) {
      expect(station.observationOptions.length, station.id).toBeGreaterThanOrEqual(1);
      expect(station.inferenceOptions.length, station.id).toBeGreaterThanOrEqual(1);
    }
    // The union sets are seed-independent: every option is the truth for some spec.
    for (const station of ZOO_TABLE_BIO_STATIONS) {
      const observations = new Set<string>();
      const inferences = new Set<string>();
      for (const assignment of BIO_ASSIGNMENTS) {
        for (const slot of BIO_SAMPLE_SLOT_IDS) {
          observations.add(bioStationObservationFor({ assignment }, station.id, slot));
          inferences.add(bioStationInferenceFor({ assignment }, station.id, slot));
        }
      }
      expect([...observations].sort()).toEqual([...station.observationOptions].sort());
      expect([...inferences].sort()).toEqual([...station.inferenceOptions].sort());
    }
    for (const station of ZOO_TABLE_URINE_STATIONS) {
      const observations = new Set<string>();
      const inferences = new Set<string>();
      for (const subset of URINE_SUBSETS) {
        const spec: UrineSpec = { constituents: subset };
        observations.add(urineStationObservationFor(spec, station.id));
        inferences.add(urineStationInferenceFor(spec, station.id));
      }
      expect([...observations].sort()).toEqual([...station.observationOptions].sort());
      expect([...inferences].sort()).toEqual([...station.inferenceOptions].sort());
    }
  });

  it('keeps the six fixed bio assignments as bijections with D always water', () => {
    const keys = new Set(BIO_ASSIGNMENTS.map((assignment) => JSON.stringify(assignment)));
    expect(keys.size).toBe(6);
    for (const assignment of BIO_ASSIGNMENTS) {
      expect(assignment.D).toBe('water');
      expect([assignment.A, assignment.B, assignment.C].sort()).toEqual([
        'glucose',
        'protein',
        'starch',
      ]);
    }
  });

  it('serves the learn truths verbatim through the table outcome helper', () => {
    expect(LEARN_BIO.assignment.A).toBe('starch');
    expect(LEARN_BIO.assignment.B).toBe('glucose');
    expect(LEARN_BIO.assignment.C).toBe('protein');
    expect(LEARN_URINE.constituents).toEqual(['albumin']);
    expect(
      zooTableOutcomeForStation(BIO_LAB, LEARN_BIO, 'ttr-bio-stn-iodine', 'sample-a').caption,
    ).toBe(bioStationObservationFor(LEARN_BIO, 'ttr-bio-stn-iodine', 'A'));
    expect(
      zooTableOutcomeForStation(BIO_LAB, LEARN_BIO, 'ttr-bio-stn-biuret', 'sample-c').caption,
    ).toBe('Violet-purple colour');
    expect(
      zooTableOutcomeForStation(URINE_LAB, LEARN_URINE, 'ttr-urn-stn-physical', 'urine-sample')
        .caption,
    ).toBe(URINE_PHYSICAL_OBSERVATIONS.albumin);
    expect(
      zooTableOutcomeForStation(URINE_LAB, LEARN_URINE, 'ttr-urn-stn-hay', 'urine-sample')
        .caption,
    ).toBe('Sulphur powder floats on the surface');
    for (const stationId of URINE_STATION_IDS) {
      expect(
        zooTableOutcomeForStation(URINE_LAB, LEARN_URINE, stationId, 'urine-sample').caption,
        stationId,
      ).toBe(urineStationObservationFor(LEARN_URINE, stationId));
    }
  });

  it('keeps the conclusion menus fixed: three bio menus of four options and five urine menus of three', () => {
    const bioMenus = ZOO_TABLE_CONCLUSION_MENUS[BIO_LAB];
    expect(bioMenus).toHaveLength(3);
    expect(bioMenus.map((menu) => menu.id)).toEqual([
      'lt-bio-conclusion-a',
      'lt-bio-conclusion-b',
      'lt-bio-conclusion-c',
    ]);
    expect(bioMenus.map((menu) => menu.label)).toEqual([
      'Sample A contains',
      'Sample B contains',
      'Sample C contains',
    ]);
    for (const menu of bioMenus) {
      expect(menu.options).toEqual([
        'Not identified yet',
        'Starch',
        'Glucose (reducing sugar)',
        'Protein (albumin)',
      ]);
      expect(menu.options).toEqual([
        'Not identified yet',
        BIO_MOLECULE_LABELS.starch,
        BIO_MOLECULE_LABELS.glucose,
        BIO_MOLECULE_LABELS.protein,
      ]);
    }
    const urineMenus = ZOO_TABLE_CONCLUSION_MENUS[URINE_LAB];
    expect(urineMenus).toHaveLength(5);
    expect(urineMenus.map((menu) => menu.id)).toEqual([
      'lt-urn-conclusion-albumin',
      'lt-urn-conclusion-sugar',
      'lt-urn-conclusion-ketone',
      'lt-urn-conclusion-bile-salts',
      'lt-urn-conclusion-blood',
    ]);
    expect(urineMenus.map((menu) => menu.label)).toEqual(
      URINE_CONSTITUENT_IDS.map((id) => URINE_CONSTITUENT_LABELS[id] + ' in the urine sample'),
    );
    for (const menu of urineMenus) {
      expect(menu.options).toEqual(['Not identified yet', 'Present', 'Absent']);
    }
    expect(ZOO_TABLE_BIO_MENU_ID_BY_SLOT).toEqual({
      a: 'lt-bio-conclusion-a',
      b: 'lt-bio-conclusion-b',
      c: 'lt-bio-conclusion-c',
    });
    expect(ZOO_TABLE_URINE_MENU_ID_BY_CONSTITUENT).toEqual({
      albumin: 'lt-urn-conclusion-albumin',
      glucose: 'lt-urn-conclusion-sugar',
      'ketone-bodies': 'lt-urn-conclusion-ketone',
      'bile-salts': 'lt-urn-conclusion-bile-salts',
      blood: 'lt-urn-conclusion-blood',
    });
  });

  it('wraps every station outcome in a warm glyph and always uses the engine observation', () => {
    const outcome = zooTableOutcomeOfCaption('Intermediate caption');
    expect(outcome).toEqual({
      kind: 'none',
      caption: 'Intermediate caption',
      glyph: { shape: 'clear', tintHex: '#F3E8DC' },
    });
    expect(zooTableGlyphForObservation('Intense blue-black colour')).toEqual({
      shape: 'swatch',
      tintHex: '#1A1412',
    });
    expect(zooTableGlyphForObservation('Stays yellow-brown (no change)')).toEqual({
      shape: 'clear',
      tintHex: '#F3E8DC',
    });
    expect(zooTableGlyphForObservation('Brick-red precipitate on heating')).toEqual({
      shape: 'ppt-cluster',
      tintHex: '#A94A26',
    });
    expect(zooTableGlyphForObservation('Violet-purple colour')).toEqual({
      shape: 'swatch',
      tintHex: '#7A3558',
    });
    expect(
      zooTableGlyphForObservation('White coagulum / turbidity in the heated upper part'),
    ).toEqual({ shape: 'ppt-cluster', tintHex: '#F3E8DC' });
    expect(zooTableGlyphForObservation('Purple ring at the junction')).toEqual({
      shape: 'swatch',
      tintHex: '#8E3B5E',
    });
    expect(zooTableGlyphForObservation('Sulphur powder particles sink')).toEqual({
      shape: 'ppt-cluster',
      tintHex: '#E8C547',
    });
    expect(zooTableGlyphForObservation('Sulphur powder floats on the surface')).toEqual({
      shape: 'clear',
      tintHex: '#F3E8DC',
    });
    expect(zooTableGlyphForObservation('Blue / blue-green colour develops')).toEqual({
      shape: 'swatch',
      tintHex: '#5C4A52',
    });
    expect(zooTableGlyphForObservation('No blue colour')).toEqual({
      shape: 'clear',
      tintHex: '#F3E8DC',
    });
    for (const physical of Object.values(URINE_PHYSICAL_OBSERVATIONS)) {
      expect(zooTableGlyphForObservation(physical), physical).toEqual({
        shape: 'swatch',
        tintHex: '#F2D07A',
      });
    }
    expect(zooTableGlyphForObservation('something else entirely')).toEqual({
      shape: 'swatch',
      tintHex: '#E08A3C',
    });
    const iodineA = zooTableOutcomeForStation(BIO_LAB, LEARN_BIO, 'ttr-bio-stn-iodine', 'sample-a');
    expect(iodineA.kind).toBe('colour-change');
    expect(iodineA.caption).toBe('Intense blue-black colour');
    expect(iodineA.caption).not.toBe(
      bioStationInferenceFor(LEARN_BIO, 'ttr-bio-stn-iodine', 'A'),
    );
    const benedictB = zooTableOutcomeForStation(
      BIO_LAB,
      LEARN_BIO,
      'ttr-bio-stn-benedict',
      'sample-b',
    );
    expect(benedictB.kind).toBe('precipitate');
    expect(benedictB.caption).toBe('Brick-red precipitate on heating');
    const unknownStation = zooTableOutcomeForStation(BIO_LAB, LEARN_BIO, 'ttr-nope', 'sample-a');
    expect(unknownStation.kind).toBe('none');
    expect(unknownStation.caption).toBe('');
    const palette = listZooTableHexes();
    for (const observation of [
      'Intense blue-black colour',
      'Stays yellow-brown (no change)',
      'Brick-red precipitate on heating',
      'Violet-purple colour',
      'White coagulum / turbidity in the heated upper part',
      'Purple ring at the junction',
      'Sulphur powder particles sink',
      'Sulphur powder floats on the surface',
      'Blue / blue-green colour develops',
      'No blue colour',
      ...Object.values(URINE_PHYSICAL_OBSERVATIONS),
      'something else entirely',
    ]) {
      const tint = zooTableGlyphForObservation(observation).tintHex;
      expect(palette, observation).toContain(tint);
      expect(isBlueDominantHex(tint), observation).toBe(false);
    }
  });
});

/* ================================ group 4 ================================= */

describe('4. Viva guard brute-force (inherited by construction)', () => {
  const SEEDS = [1, 42, 999, 77777, 123456];

  it('deep-equals the rack pickViva over seeds and modes for both labs', () => {
    for (const labId of ZOO_TABLE_LAB_IDS) {
      const rack = getRackLabWiring(labId);
      for (const seed of SEEDS) {
        for (const mode of ['learn', 'auto-demo', 'exam'] as const) {
          expect(pickZooTableViva(labId, seed, mode), labId + ' ' + seed + ' ' + mode).toEqual(
            rack.pickViva(seed, mode),
          );
        }
      }
    }
  });

  it('shows the guided worked example in learn and Watch How', () => {
    for (const mode of ['learn', 'auto-demo'] as const) {
      const bioPrompt = pickZooTableViva(BIO_LAB, 7, mode);
      expect(bioPrompt.id).toBe('ttr-bv4');
      expect(bioPrompt.question).toBe(bioPoolPrompt('ttr-bv4').question);
      const urinePrompt = pickZooTableViva(URINE_LAB, 7, mode);
      expect(urinePrompt.id).toBe('ttr-uv4');
      expect(urinePrompt.question).toBe(urinePoolPrompt('ttr-uv4').question);
    }
  });

  it('never leaks the seeded truth in 200 exam seeds per lab and keeps >= 2 eligible prompts', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const bioPrompt = pickZooTableViva(BIO_LAB, seed, 'exam');
      const bioSpec = getZooTableWiring(BIO_LAB).generateSpec(seed, 'exam') as BioSpec;
      expect(vivaConclusionLeaksBio(bioPoolPrompt(bioPrompt.id), bioSpec), 'bio seed ' + seed).toBe(
        false,
      );
      const urinePrompt = pickZooTableViva(URINE_LAB, seed, 'exam');
      const urineSpec = getZooTableWiring(URINE_LAB).generateSpec(seed, 'exam') as UrineSpec;
      expect(
        vivaConclusionLeaksUrine(urinePoolPrompt(urinePrompt.id), urineSpec),
        'urine seed ' + seed,
      ).toBe(false);
    }
    for (const assignment of BIO_ASSIGNMENTS) {
      const eligible = BIO_VIVA_POOL.filter(
        (prompt) => !vivaConclusionLeaksBio(prompt, { assignment }),
      );
      expect(eligible.length).toBeGreaterThanOrEqual(2);
    }
    for (const subset of URINE_SUBSETS) {
      const eligible = URN_VIVA_POOL.filter(
        (prompt) => !vivaConclusionLeaksUrine(prompt, { constituents: subset }),
      );
      expect(eligible.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('reaches all four prompts over 500 seeds with seeded option order', () => {
    const bioIds = new Set<string>();
    const urineIds = new Set<string>();
    for (let seed = 1; seed <= 500; seed += 1) {
      bioIds.add(pickZooTableViva(BIO_LAB, seed, 'exam').id);
      urineIds.add(pickZooTableViva(URINE_LAB, seed, 'exam').id);
    }
    expect([...bioIds].sort()).toEqual(['ttr-bv1', 'ttr-bv2', 'ttr-bv3', 'ttr-bv4']);
    expect([...urineIds].sort()).toEqual(['ttr-uv1', 'ttr-uv2', 'ttr-uv3', 'ttr-uv4']);
    const first = pickZooTableViva(URINE_LAB, 42, 'exam');
    expect(pickZooTableViva(URINE_LAB, 42, 'exam')).toEqual(first);
    expect(first.options).toHaveLength(4);
    const bioIndexes = new Set<number>();
    const urineIndexes = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      bioIndexes.add(pickZooTableViva(BIO_LAB, seed, 'exam').correctIndex);
      urineIndexes.add(pickZooTableViva(URINE_LAB, seed, 'exam').correctIndex);
    }
    expect(bioIndexes.size).toBeGreaterThan(1);
    expect(urineIndexes.size).toBeGreaterThan(1);
  });
});

/* ================================ group 5 ================================= */

describe('5. Grading, readiness and meta honesty', () => {
  it('awards 4/4 practice checkpoints on a complete bio attempt with the honest rubric note', () => {
    const table: ZooTableAttemptInput = {
      rows: bioRowsFor(LEARN_BIO),
      conclusions: bioConclusionsFor(LEARN_BIO),
      vivaCorrect: true,
      vivaAnswered: true,
    };
    const graded = gradeZooTableAttempt(BIO_LAB, table, LEARN_BIO);
    expect(graded.breakdown.maxTotal).toBe(4);
    expect(graded.breakdown.earnedTotal).toBe(4);
    expect(graded.breakdown.verdict).not.toBe('empty');
    expect(graded.notes).toContain('practice_readiness_only');
    expect(graded.notes).toContain(ZOO_01_RUBRIC_NOTE);
    expect(graded.notes.join(' ')).toContain('Not DHSE marks');
    expect(graded.notes.join(' ')).toContain('pending');
    expect(graded.readiness.map((item) => item.id)).toEqual([
      'practice-bio-tests',
      'practice-bio-observations',
      'practice-bio-identify',
      'practice-bio-viva',
    ]);
    expect(graded.readiness.every((item) => item.passed)).toBe(true);
    expect(graded.readinessLabel).toBe('Practice ready: all 4 checkpoints complete.');
  });

  it('awards 4/4 practice checkpoints on a complete urine attempt with the honest rubric note', () => {
    const table: ZooTableAttemptInput = {
      rows: urineRowsFor(LEARN_URINE),
      conclusions: urineConclusionsFor(LEARN_URINE),
      vivaCorrect: true,
      vivaAnswered: true,
    };
    const graded = gradeZooTableAttempt(URINE_LAB, table, LEARN_URINE);
    expect(graded.breakdown.maxTotal).toBe(4);
    expect(graded.breakdown.earnedTotal).toBe(4);
    expect(graded.breakdown.verdict).not.toBe('empty');
    expect(graded.notes).toContain('practice_readiness_only');
    expect(graded.notes).toContain(ZOO_02_RUBRIC_NOTE);
    expect(graded.notes.join(' ')).toContain('Not DHSE marks');
    expect(graded.notes.join(' ')).toContain('pending');
    expect(graded.readiness.map((item) => item.id)).toEqual([
      'practice-urn-walk',
      'practice-urn-observations',
      'practice-urn-identify',
      'practice-urn-viva',
    ]);
    expect(graded.readiness.every((item) => item.passed)).toBe(true);
    expect(graded.readinessLabel).toBe('Practice ready: all 4 checkpoints complete.');
  });

  it('fails only the identify checkpoint when one conclusion is wrong', () => {
    const bioConclusions = bioConclusionsFor(LEARN_BIO);
    bioConclusions[ZOO_TABLE_BIO_MENU_ID_BY_SLOT.c] = 'Starch';
    const bioGraded = gradeZooTableAttempt(
      BIO_LAB,
      {
        rows: bioRowsFor(LEARN_BIO),
        conclusions: bioConclusions,
        vivaCorrect: true,
        vivaAnswered: true,
      },
      LEARN_BIO,
    );
    expect(bioGraded.breakdown.earnedTotal).toBe(3);
    expect(bioGraded.readiness.map((item) => item.passed)).toEqual([true, true, false, true]);

    const urineConclusions = urineConclusionsFor(LEARN_URINE);
    urineConclusions[ZOO_TABLE_URINE_MENU_ID_BY_CONSTITUENT.albumin] = 'Absent';
    const urineGraded = gradeZooTableAttempt(
      URINE_LAB,
      {
        rows: urineRowsFor(LEARN_URINE),
        conclusions: urineConclusions,
        vivaCorrect: true,
        vivaAnswered: true,
      },
      LEARN_URINE,
    );
    expect(urineGraded.breakdown.earnedTotal).toBe(3);
    expect(urineGraded.readiness.map((item) => item.passed)).toEqual([true, true, false, true]);
  });

  it('grades an empty attempt as 0 / empty with zero NaN', () => {
    for (const labId of ZOO_TABLE_LAB_IDS) {
      const spec = labId === BIO_LAB ? LEARN_BIO : LEARN_URINE;
      const graded = gradeZooTableAttempt(
        labId,
        { rows: [], conclusions: {}, vivaCorrect: false, vivaAnswered: false },
        spec,
      );
      expect(graded.breakdown.earnedTotal).toBe(0);
      expect(graded.breakdown.maxTotal).toBe(4);
      expect(graded.breakdown.verdict).toBe('empty');
      expect(Number.isNaN(graded.breakdown.percentage)).toBe(false);
      expect(JSON.stringify(graded.breakdown) + graded.notes.join(' ')).not.toContain('NaN');
      expect(graded.readiness.every((item) => item.passed)).toBe(false);
    }
  });

  it('matches the rack wiring grade output across three specs per lab', () => {
    const bioSpecs: BioSpec[] = [
      LEARN_BIO,
      { assignment: BIO_ASSIGNMENTS[2] },
      { assignment: BIO_ASSIGNMENTS[5] },
    ];
    for (const spec of bioSpecs) {
      const table: ZooTableAttemptInput = {
        rows: bioRowsFor(spec),
        conclusions: bioConclusionsFor(spec),
        vivaCorrect: true,
        vivaAnswered: true,
      };
      const rackInput = tableToRackInput(BIO_LAB, table);
      const tableGraded = gradeZooTableAttempt(BIO_LAB, table, spec);
      const rackGraded = getRackLabWiring(BIO_LAB).grade(rackInput, spec);
      expect(tableGraded.breakdown).toEqual(rackGraded.breakdown);
      expect(tableGraded.notes).toEqual(rackGraded.notes);
      expect(tableGraded.readiness).toEqual(
        getRackLabWiring(BIO_LAB).buildReadiness(rackInput, spec),
      );
      expect(buildZooTableReadiness(BIO_LAB, table, spec)).toEqual(
        getRackLabWiring(BIO_LAB).buildReadiness(rackInput, spec),
      );
    }
    const urineSpecs: UrineSpec[] = [
      LEARN_URINE,
      { constituents: URINE_SUBSETS[3] },
      { constituents: URINE_SUBSETS[10] },
    ];
    for (const spec of urineSpecs) {
      const table: ZooTableAttemptInput = {
        rows: urineRowsFor(spec),
        conclusions: urineConclusionsFor(spec),
        vivaCorrect: true,
        vivaAnswered: true,
      };
      const rackInput = tableToRackInput(URINE_LAB, table);
      const tableGraded = gradeZooTableAttempt(URINE_LAB, table, spec);
      const rackGraded = getRackLabWiring(URINE_LAB).grade(rackInput, spec);
      expect(tableGraded.breakdown).toEqual(rackGraded.breakdown);
      expect(tableGraded.notes).toEqual(rackGraded.notes);
      expect(buildZooTableReadiness(URINE_LAB, table, spec)).toEqual(
        getRackLabWiring(URINE_LAB).buildReadiness(rackInput, spec),
      );
    }
    // A wrong/partial table input stays at parity with the rack wiring too.
    const partialBio: ZooTableAttemptInput = {
      rows: bioRowsFor(LEARN_BIO).slice(0, 5),
      conclusions: { [ZOO_TABLE_BIO_MENU_ID_BY_SLOT.a]: 'Starch' },
      vivaCorrect: false,
      vivaAnswered: true,
    };
    const rackPartial = tableToRackInput(BIO_LAB, partialBio);
    const partialGraded = gradeZooTableAttempt(BIO_LAB, partialBio, LEARN_BIO);
    const rackPartialGraded = getRackLabWiring(BIO_LAB).grade(rackPartial, LEARN_BIO);
    expect(partialGraded.breakdown).toEqual(rackPartialGraded.breakdown);
    expect(partialGraded.notes).toEqual(rackPartialGraded.notes);
    expect(partialGraded.readiness).toEqual(
      getRackLabWiring(BIO_LAB).buildReadiness(rackPartial, LEARN_BIO),
    );
  });

  it('matches the rack readiness ids, labels and details verbatim on an empty attempt', () => {
    const empty: ZooTableAttemptInput = {
      rows: [],
      conclusions: {},
      vivaCorrect: false,
      vivaAnswered: false,
    };
    for (const labId of ZOO_TABLE_LAB_IDS) {
      const spec = labId === BIO_LAB ? LEARN_BIO : LEARN_URINE;
      const rackInput = tableToRackInput(labId, empty);
      expect(buildZooTableReadiness(labId, empty, spec)).toEqual(
        getRackLabWiring(labId).buildReadiness(rackInput, spec),
      );
    }
    const bioItems = buildZooTableReadiness(BIO_LAB, empty, LEARN_BIO);
    expect(bioItems.map((item) => item.label)).toEqual([
      'Every test run on every sample',
      'Observations match the bench',
      'Samples A, B and C identified',
      'Quick viva answered correctly',
    ]);
    expect(bioItems[0].detail).toBe(
      "Run iodine, Benedict's and Biuret tests on samples A–D and log every row.",
    );
    const urineItems = buildZooTableReadiness(URINE_LAB, empty, LEARN_URINE);
    expect(urineItems.map((item) => item.label)).toEqual([
      'Physical exam and all five tests recorded',
      'Observations match the bench',
      'All five Present/Absent verdicts match',
      'Quick viva answered correctly',
    ]);
    expect(urineItems[0].detail).toBe(
      'Record the physical examination and all five constituent tests.',
    );
  });

  it('builds post-submit meta with the exact keys, truths, attempt id and replayable log', () => {
    const bioLog: ZooTableLog = [
      {
        seq: 0,
        verb: 'place',
        action: 'note-sample',
        actorId: 'sample-a',
        targetId: null,
        reactionRuleId: 'ttr-bio-stn-preliminary',
      },
    ];
    const bioMeta = buildZooTableMeta(BIO_LAB, {
      spec: LEARN_BIO,
      seed: 42,
      conclusions: bioConclusionsFor(LEARN_BIO),
      log: bioLog,
    });
    expect(Object.keys(bioMeta)).toEqual([
      'trueAssignment',
      'selectedAssignment',
      'attemptId',
      'tableLog',
    ]);
    expect(JSON.parse(String(bioMeta.trueAssignment))).toEqual({
      A: 'Starch',
      B: 'Glucose (reducing sugar)',
      C: 'Protein (albumin)',
      D: 'Distilled water (control)',
    });
    expect(JSON.parse(String(bioMeta.selectedAssignment))).toEqual({
      A: 'Starch',
      B: 'Glucose (reducing sugar)',
      C: 'Protein (albumin)',
    });
    expect(bioMeta.attemptId).toBe(formatAttemptId(42));
    expect(zooTableLogFromJson(String(bioMeta.tableLog))).toEqual([...bioLog]);

    const urineMeta = buildZooTableMeta(URINE_LAB, {
      spec: LEARN_URINE,
      seed: 42,
      conclusions: urineConclusionsFor(LEARN_URINE),
      log: [],
    });
    expect(Object.keys(urineMeta)).toEqual([
      'trueConstituents',
      'selectedConstituents',
      'attemptId',
      'tableLog',
    ]);
    expect(JSON.parse(String(urineMeta.trueConstituents))).toEqual(['Albumin']);
    expect(JSON.parse(String(urineMeta.selectedConstituents))).toEqual(['Albumin']);
    expect(urineMeta.attemptId).toBe(formatAttemptId(42));
    expect(String(urineMeta.tableLog)).toBe('[]');

    const bioReveal = buildZooTableReveal(BIO_LAB, LEARN_BIO);
    expect(bioReveal.title).toBe('Reference Biomolecules & Viva Explanation');
    expect(bioReveal.ariaLabel).toBe('Reference biomolecules and viva explanation');
    expect(bioReveal.lines).toEqual([
      'Sample A: Starch',
      'Sample B: Glucose (reducing sugar)',
      'Sample C: Protein (albumin)',
      'Sample D: Distilled water (control)',
    ]);
    const urineReveal = buildZooTableReveal(URINE_LAB, LEARN_URINE);
    expect(urineReveal.title).toBe('Reference Abnormal Constituents & Viva Explanation');
    expect(urineReveal.ariaLabel).toBe('Reference abnormal constituents and viva explanation');
    expect(urineReveal.lines).toEqual([
      'Albumin: Present',
      'Reducing sugar: Absent',
      'Ketone bodies: Absent',
      'Bile salts: Absent',
      'Blood: Absent',
    ]);
  });
});

/* ================================ group 6 ================================= */

describe('6. Reducer + replay determinism', () => {
  it('routes every zoo-01 action: note, iodine, Benedict heat, Biuret pair, warm-neutral and intermediate captions', () => {
    const spec = LEARN_BIO;
    let state = createInitialZooTableState(BIO_LAB);

    const noteA = runZooTableAction(state, 'note-sample', 'sample-a', null, spec, BIO_LAB);
    expect(noteA.refused).toBe(false);
    expect(noteA.stationId).toBe('ttr-bio-stn-preliminary');
    expect(noteA.sampleId).toBe('sample-a');
    expect(noteA.outcome?.caption).toBe(
      'Clear colourless solutions; D is the distilled-water control',
    );
    expect(noteA.outcome?.glyph).toEqual({ shape: 'clear', tintHex: '#F3E8DC' });
    expect(noteA.milestone).toBe('setup_complete');
    expect(noteA.event).toEqual({
      verb: 'place',
      action: 'note-sample',
      actorId: 'sample-a',
      targetId: null,
      reactionRuleId: 'ttr-bio-stn-preliminary',
    });
    expect(noteA.state.setupNoted).toBe(true);
    state = noteA.state;

    const noteD = runZooTableAction(state, 'note-sample', 'sample-d', null, spec, BIO_LAB);
    expect(noteD.milestone).toBeNull();
    expect(noteD.stationId).toBe('ttr-bio-stn-preliminary');
    state = noteD.state;

    const iodineA = runZooTableAction(state, 'add-reagent', 'bottle-iodine', 'sample-a', spec, BIO_LAB);
    expect(iodineA.stationId).toBe('ttr-bio-stn-iodine');
    expect(iodineA.sampleId).toBe('sample-a');
    expect(iodineA.outcome?.caption).toBe('Intense blue-black colour');
    expect(iodineA.outcome?.glyph).toEqual({ shape: 'swatch', tintHex: '#1A1412' });
    expect(iodineA.state.samples['sample-a'].tintHex).toBe('#1A1412');
    expect(iodineA.state.samples['sample-a'].reagents).toEqual(['bottle-iodine']);
    expect(iodineA.event.verb).toBe('pour');
    expect(iodineA.event.reactionRuleId).toBe('ttr-bio-stn-iodine');
    state = iodineA.state;

    const iodineD = runZooTableAction(state, 'add-reagent', 'bottle-iodine', 'sample-d', spec, BIO_LAB);
    expect(iodineD.stationId).toBe('ttr-bio-stn-iodine');
    expect(iodineD.outcome?.caption).toBe('Stays yellow-brown (no change)');
    expect(iodineD.outcome?.glyph).toEqual({ shape: 'clear', tintHex: '#F3E8DC' });
    state = iodineD.state;

    const benedictB = runZooTableAction(state, 'add-reagent', 'bottle-benedict', 'sample-b', spec, BIO_LAB);
    expect(benedictB.stationId).toBeNull();
    expect(benedictB.event.reactionRuleId).toBeNull();
    expect(benedictB.outcome?.caption).toBe(BIO_ADD_BENEDICT);
    expect(benedictB.outcome?.glyph).toEqual({ shape: 'clear', tintHex: '#F3E8DC' });
    expect(benedictB.state.samples['sample-b']).toEqual({
      reagents: ['bottle-benedict'],
      heated: false,
      scooped: false,
      tintHex: null,
    });
    state = benedictB.state;

    const heatB = runZooTableAction(state, 'heat-sample', 'burner', 'sample-b', spec, BIO_LAB);
    expect(heatB.stationId).toBe('ttr-bio-stn-benedict');
    expect(heatB.outcome?.caption).toBe('Brick-red precipitate on heating');
    expect(heatB.outcome?.glyph).toEqual({ shape: 'ppt-cluster', tintHex: '#A94A26' });
    expect(heatB.state.samples['sample-b'].heated).toBe(true);
    expect(heatB.state.samples['sample-b'].tintHex).toBe('#A94A26');
    expect(heatB.event.verb).toBe('heat');
    state = heatB.state;

    const iodineBAfterHeat = runZooTableAction(state, 'add-reagent', 'bottle-iodine', 'sample-b', spec, BIO_LAB);
    expect(iodineBAfterHeat.state.samples['sample-b'].heated).toBe(false);
    expect(iodineBAfterHeat.state.samples['sample-b'].reagents).toEqual([
      'bottle-benedict',
      'bottle-iodine',
    ]);
    expect(iodineBAfterHeat.stationId).toBe('ttr-bio-stn-iodine');
    expect(iodineBAfterHeat.outcome?.caption).toBe('Stays yellow-brown (no change)');
    state = iodineBAfterHeat.state;

    const heatNeutral = runZooTableAction(state, 'heat-sample', 'burner', 'sample-c', spec, BIO_LAB);
    expect(heatNeutral.stationId).toBeNull();
    expect(heatNeutral.event.reactionRuleId).toBeNull();
    expect(heatNeutral.outcome?.caption).toBe(BIO_WARM_NEUTRAL);
    expect(heatNeutral.state.samples['sample-c'].heated).toBe(true);
    state = heatNeutral.state;

    const naohC = runZooTableAction(state, 'add-reagent', 'bottle-naoh', 'sample-c', spec, BIO_LAB);
    expect(naohC.stationId).toBeNull();
    expect(naohC.event.reactionRuleId).toBeNull();
    expect(naohC.outcome?.caption).toBe(BIO_ADD_NAOH);
    expect(naohC.state.samples['sample-c'].heated).toBe(false);
    state = naohC.state;

    const cuso4C = runZooTableAction(state, 'add-reagent', 'bottle-cuso4', 'sample-c', spec, BIO_LAB);
    expect(cuso4C.stationId).toBe('ttr-bio-stn-biuret');
    expect(cuso4C.outcome?.caption).toBe('Violet-purple colour');
    expect(cuso4C.outcome?.glyph).toEqual({ shape: 'swatch', tintHex: '#7A3558' });
    expect(cuso4C.state.samples['sample-c'].tintHex).toBe('#7A3558');
    expect(cuso4C.state.samples['sample-c'].reagents).toEqual(['bottle-naoh', 'bottle-cuso4']);
    state = cuso4C.state;

    const cuso4NoNaoh = runZooTableAction(state, 'add-reagent', 'bottle-cuso4', 'sample-d', spec, BIO_LAB);
    expect(cuso4NoNaoh.stationId).toBeNull();
    expect(cuso4NoNaoh.event.reactionRuleId).toBeNull();
    expect(cuso4NoNaoh.outcome?.caption).toBe(BIO_CUSO4_NO_NAOH);
    expect(cuso4NoNaoh.state.samples['sample-d'].reagents).toEqual([
      'bottle-iodine',
      'bottle-cuso4',
    ]);
  });

  it('routes every zoo-02 action: physical, acid-heat, Benedict, Rothera prerequisites, Hay scoop, benzidine', () => {
    const spec = LEARN_URINE;
    let state = createInitialZooTableState(URINE_LAB);

    const physical = runZooTableAction(state, 'note-sample', 'urine-sample', null, spec, URINE_LAB);
    expect(physical.refused).toBe(false);
    expect(physical.stationId).toBe('ttr-urn-stn-physical');
    expect(physical.sampleId).toBe('urine-sample');
    expect(physical.outcome?.caption).toBe(URINE_PHYSICAL_OBSERVATIONS.albumin);
    expect(physical.outcome?.glyph).toEqual({ shape: 'swatch', tintHex: '#F2D07A' });
    expect(physical.milestone).toBe('setup_complete');
    expect(physical.state.setupNoted).toBe(true);
    expect(physical.state.samples['urine-sample'].tintHex).toBe('#F2D07A');
    state = physical.state;

    const acetic = runZooTableAction(state, 'add-reagent', 'bottle-acetic-acid', 'urine-sample', spec, URINE_LAB);
    expect(acetic.stationId).toBeNull();
    expect(acetic.event.reactionRuleId).toBeNull();
    expect(acetic.outcome?.caption).toBe(URN_ADD_ACETIC);
    state = acetic.state;

    const heatCoag = runZooTableAction(state, 'heat-sample', 'burner', 'urine-sample', spec, URINE_LAB);
    expect(heatCoag.stationId).toBe('ttr-urn-stn-heat-coagulation');
    expect(heatCoag.outcome?.caption).toBe('White coagulum / turbidity in the heated upper part');
    expect(heatCoag.outcome?.glyph).toEqual({ shape: 'ppt-cluster', tintHex: '#F3E8DC' });
    expect(heatCoag.state.samples['urine-sample'].heated).toBe(true);
    expect(heatCoag.state.samples['urine-sample'].tintHex).toBe('#F3E8DC');
    state = heatCoag.state;

    const benedict = runZooTableAction(state, 'add-reagent', 'bottle-benedict', 'urine-sample', spec, URINE_LAB);
    expect(benedict.stationId).toBeNull();
    expect(benedict.outcome?.caption).toBe(URN_ADD_BENEDICT);
    expect(benedict.state.samples['urine-sample'].heated).toBe(false);
    state = benedict.state;

    const heatBenedict = runZooTableAction(state, 'heat-sample', 'burner', 'urine-sample', spec, URINE_LAB);
    expect(heatBenedict.stationId).toBe('ttr-urn-stn-benedict');
    expect(heatBenedict.outcome?.caption).toBe('Stays clear blue on boiling');
    expect(heatBenedict.outcome?.glyph).toEqual({ shape: 'clear', tintHex: '#F3E8DC' });
    state = heatBenedict.state;

    const ammoniaEarly = runZooTableAction(state, 'add-reagent', 'bottle-liquor-ammonia', 'urine-sample', spec, URINE_LAB);
    expect(ammoniaEarly.stationId).toBeNull();
    expect(ammoniaEarly.outcome?.caption).toBe(URN_AMMONIA_PREREQ);
    state = ammoniaEarly.state;

    const sulphate = runZooTableAction(state, 'add-reagent', 'bottle-ammonium-sulphate', 'urine-sample', spec, URINE_LAB);
    expect(sulphate.outcome?.caption).toBe(URN_ADD_SULPHATE);
    expect(sulphate.stationId).toBeNull();
    state = sulphate.state;

    const nitro = runZooTableAction(state, 'add-reagent', 'bottle-nitroprusside', 'urine-sample', spec, URINE_LAB);
    expect(nitro.outcome?.caption).toBe(URN_ADD_NITROPRUSSIDE);
    expect(nitro.stationId).toBeNull();
    state = nitro.state;

    const rothera = runZooTableAction(state, 'add-reagent', 'bottle-liquor-ammonia', 'urine-sample', spec, URINE_LAB);
    expect(rothera.stationId).toBe('ttr-urn-stn-rothera');
    expect(rothera.outcome?.caption).toBe('No purple ring — stays unchanged');
    expect(rothera.outcome?.glyph).toEqual({ shape: 'clear', tintHex: '#F3E8DC' });
    state = rothera.state;

    const peroxideEarly = runZooTableAction(state, 'add-reagent', 'bottle-hydrogen-peroxide', 'urine-sample', spec, URINE_LAB);
    expect(peroxideEarly.stationId).toBeNull();
    expect(peroxideEarly.outcome?.caption).toBe(URN_PEROXIDE_NO_BENZIDINE);
    state = peroxideEarly.state;

    const benzidine = runZooTableAction(state, 'add-reagent', 'bottle-benzidine', 'urine-sample', spec, URINE_LAB);
    expect(benzidine.stationId).toBeNull();
    expect(benzidine.outcome?.caption).toBe(URN_ADD_BENZIDINE);
    state = benzidine.state;

    const peroxide = runZooTableAction(state, 'add-reagent', 'bottle-hydrogen-peroxide', 'urine-sample', spec, URINE_LAB);
    expect(peroxide.stationId).toBe('ttr-urn-stn-benzidine');
    expect(peroxide.outcome?.caption).toBe('No blue colour');
    expect(peroxide.outcome?.glyph).toEqual({ shape: 'clear', tintHex: '#F3E8DC' });
    state = peroxide.state;

    const hay = runZooTableAction(state, 'scoop-powder', 'sulphur-powder', 'urine-sample', spec, URINE_LAB);
    expect(hay.stationId).toBe('ttr-urn-stn-hay');
    expect(hay.outcome?.caption).toBe('Sulphur powder floats on the surface');
    expect(hay.outcome?.glyph).toEqual({ shape: 'clear', tintHex: '#F3E8DC' });
    expect(hay.state.samples['urine-sample'].scooped).toBe(true);
    expect(hay.event.verb).toBe('scoop');
    expect(hay.event.reactionRuleId).toBe('ttr-urn-stn-hay');
    state = hay.state;

    const heatNeutral = runZooTableAction(state, 'heat-sample', 'burner', 'urine-sample', spec, URINE_LAB);
    expect(heatNeutral.stationId).toBeNull();
    expect(heatNeutral.event.reactionRuleId).toBeNull();
    expect(heatNeutral.outcome?.caption).toBe(URN_WARM_NEUTRAL);
    expect(heatNeutral.state.samples['urine-sample'].heated).toBe(true);
  });

  it('emits every positive urine truth caption and warm glyph from a seeded all-constituents spec', () => {
    const spec: UrineSpec = {
      constituents: ['albumin', 'glucose', 'ketone-bodies', 'bile-salts', 'blood'],
    };
    const { results, state } = runFlow(URINE_LAB, spec, [
      beat('note-sample', 'urine-sample'),
      beat('add-reagent', 'bottle-acetic-acid', 'urine-sample'),
      beat('heat-sample', 'burner', 'urine-sample'),
      beat('add-reagent', 'bottle-benedict', 'urine-sample'),
      beat('heat-sample', 'burner', 'urine-sample'),
      beat('add-reagent', 'bottle-ammonium-sulphate', 'urine-sample'),
      beat('add-reagent', 'bottle-nitroprusside', 'urine-sample'),
      beat('add-reagent', 'bottle-liquor-ammonia', 'urine-sample'),
      beat('scoop-powder', 'sulphur-powder', 'urine-sample'),
      beat('add-reagent', 'bottle-benzidine', 'urine-sample'),
      beat('add-reagent', 'bottle-hydrogen-peroxide', 'urine-sample'),
    ]);
    const captions = results.map((result) => result.outcome?.caption);
    expect(captions[0]).toBe(URINE_PHYSICAL_OBSERVATIONS.both);
    expect(captions[2]).toBe('White coagulum / turbidity in the heated upper part');
    expect(captions[4]).toBe('Brick-red precipitate on boiling');
    expect(captions[7]).toBe('Purple ring at the junction');
    expect(captions[8]).toBe('Sulphur powder particles sink');
    expect(captions[10]).toBe('Blue / blue-green colour develops');
    expect(results[7].outcome?.glyph).toEqual({ shape: 'swatch', tintHex: '#8E3B5E' });
    expect(results[8].outcome?.glyph).toEqual({ shape: 'ppt-cluster', tintHex: '#E8C547' });
    expect(results[10].outcome?.glyph).toEqual({ shape: 'swatch', tintHex: '#5C4A52' });
    expect(state.samples['urine-sample'].tintHex).toBe('#5C4A52');
    expect(state.samples['urine-sample'].reagents).toHaveLength(7);
  });

  it('replays sixty seeded action sequences to the incremental state and last beat outcome', () => {
    const bioCandidates: TestBeat[] = [
      beat('note-sample', 'sample-a'),
      beat('note-sample', 'sample-b'),
      beat('note-sample', 'sample-c'),
      beat('note-sample', 'sample-d'),
      beat('add-reagent', 'bottle-iodine', 'sample-a'),
      beat('add-reagent', 'bottle-iodine', 'sample-b'),
      beat('add-reagent', 'bottle-iodine', 'sample-c'),
      beat('add-reagent', 'bottle-iodine', 'sample-d'),
      beat('add-reagent', 'bottle-benedict', 'sample-a'),
      beat('add-reagent', 'bottle-benedict', 'sample-b'),
      beat('add-reagent', 'bottle-naoh', 'sample-c'),
      beat('add-reagent', 'bottle-cuso4', 'sample-c'),
      beat('add-reagent', 'bottle-cuso4', 'sample-d'),
      beat('heat-sample', 'burner', 'sample-a'),
      beat('heat-sample', 'burner', 'sample-b'),
      beat('heat-sample', 'burner', 'sample-c'),
      beat('heat-sample', 'burner', 'sample-d'),
      beat('add-reagent', 'bottle-iodine', null),
      beat('scoop-powder', 'sulphur-powder', 'sample-a'),
      beat('note-sample', 'burner'),
    ];
    const urineCandidates: TestBeat[] = [
      beat('note-sample', 'urine-sample'),
      beat('add-reagent', 'bottle-acetic-acid', 'urine-sample'),
      beat('add-reagent', 'bottle-benedict', 'urine-sample'),
      beat('add-reagent', 'bottle-nitroprusside', 'urine-sample'),
      beat('add-reagent', 'bottle-ammonium-sulphate', 'urine-sample'),
      beat('add-reagent', 'bottle-liquor-ammonia', 'urine-sample'),
      beat('add-reagent', 'bottle-benzidine', 'urine-sample'),
      beat('add-reagent', 'bottle-hydrogen-peroxide', 'urine-sample'),
      beat('heat-sample', 'burner', 'urine-sample'),
      beat('scoop-powder', 'sulphur-powder', 'urine-sample'),
      beat('scoop-powder', 'sulphur-powder', 'burner'),
      beat('add-reagent', 'bottle-iodine', 'urine-sample'),
    ];
    let checked = 0;
    for (const labId of ZOO_TABLE_LAB_IDS) {
      const wiring = getZooTableWiring(labId);
      const candidates = labId === BIO_LAB ? bioCandidates : urineCandidates;
      for (let sequence = 1; sequence <= 30; sequence += 1) {
        const spec = wiring.generateSpec(sequence, 'exam');
        const initial = wiring.createInitialState();
        const rng = mulberry32(((sequence * 2654435761) ^ (labId === BIO_LAB ? 0x1a2b : 0x3c4d)) >>> 0);
        let state = initial;
        let log: ZooTableLog = [];
        let lastStation: string | null = null;
        let lastCaption: string | null = null;
        for (let step = 0; step < 14; step += 1) {
          const candidate = candidates[Math.floor(rng() * candidates.length) % candidates.length];
          const result = runZooTableAction(
            state,
            candidate.action,
            candidate.actorId,
            candidate.targetId,
            spec,
            labId,
          );
          if (result.refused) {
            expect(result.state).toBe(state);
            continue;
          }
          log = appendZooTableEvent(log, result.event);
          state = result.state;
          lastStation = result.stationId;
          lastCaption = result.outcome?.caption ?? null;
        }
        expect(replayZooTableEvents(initial, log, spec, labId)).toEqual(state);
        expect(wiring.replay(initial, log, spec)).toEqual(state);
        log.forEach((event, index) => expect(event.seq).toBe(index));
        if (log.length > 0) {
          const last = log[log.length - 1];
          expect(last.reactionRuleId).toBe(lastStation);
          const before = replayZooTableEvents(initial, log.slice(0, -1), spec, labId);
          const rerun = runZooTableAction(
            before,
            last.action,
            last.actorId,
            last.targetId,
            spec,
            labId,
          );
          expect(rerun.state).toEqual(state);
          expect(rerun.outcome?.caption ?? null).toBe(lastCaption);
        }
        checked += 1;
      }
    }
    expect(checked).toBe(60);
  });

  it('round-trips the log JSON with fixed key order and rejects malformed input', () => {
    const { log } = runFlow(BIO_LAB, LEARN_BIO, [
      beat('note-sample', 'sample-a'),
      beat('add-reagent', 'bottle-iodine', 'sample-a'),
      beat('add-reagent', 'bottle-benedict', 'sample-b'),
      beat('heat-sample', 'burner', 'sample-b'),
    ]);
    const raw = zooTableLogToJson(log);
    expect(raw).not.toContain(' ');
    const parsed = JSON.parse(raw) as Array<Record<string, unknown>>;
    expect(Object.keys(parsed[0])).toEqual([
      'seq',
      'verb',
      'action',
      'actorId',
      'targetId',
      'reactionRuleId',
    ]);
    expect(zooTableLogFromJson(raw)).toEqual([...log]);
    expect(zooTableLogFromJson('')).toEqual([]);
    expect(zooTableLogFromJson('not json')).toEqual([]);
    expect(zooTableLogFromJson('{}')).toEqual([]);
    expect(zooTableLogFromJson('null')).toEqual([]);
    expect(zooTableLogFromJson('[{"verb":"pour","action":"stir","actorId":"x"}]')).toEqual([]);
    const recovered = zooTableLogFromJson(
      '[null,{"verb":"pour","action":"add-reagent","actorId":"bottle-iodine","targetId":"sample-a","reactionRuleId":null}]',
    );
    expect(recovered).toEqual([
      {
        seq: 0,
        verb: 'pour',
        action: 'add-reagent',
        actorId: 'bottle-iodine',
        targetId: 'sample-a',
        reactionRuleId: null,
      },
    ]);
  });

  it('refuses unknown ids with the same state, keeps no wall-clock fields and repeats deterministically', () => {
    const initial = createInitialZooTableState(BIO_LAB);
    const snapshot = JSON.stringify(initial);
    const refusedCases: Array<[ZooTableActionKind, string, string | null, string]> = [
      ['add-reagent', 'bottle-iodine', null, BIO_LAB],
      ['add-reagent', 'bottle-iodine', 'burner', BIO_LAB],
      ['note-sample', 'burner', null, BIO_LAB],
      ['heat-sample', 'bottle-iodine', 'sample-a', BIO_LAB],
      ['scoop-powder', 'sulphur-powder', 'sample-a', BIO_LAB],
      ['note-sample', 'bottle-iodine', null, URINE_LAB],
    ];
    for (const [action, actorId, targetId, labId] of refusedCases) {
      const state = createInitialZooTableState(labId);
      const result = runZooTableAction(
        state,
        action,
        actorId,
        targetId,
        labId === BIO_LAB ? LEARN_BIO : LEARN_URINE,
        labId,
      );
      expect(result.refused, action + ' ' + actorId).toBe(true);
      expect(result.state).toBe(state);
      expect(result.event).toEqual({
        verb: 'place',
        action,
        actorId,
        targetId,
        reactionRuleId: null,
      });
      expect(result.outcome).toBeNull();
      expect(result.noopCaption).toBe(ZOO_TABLE_UNKNOWN_OBJECT);
      expect(result.milestone).toBeNull();
      expect(result.stationId).toBeNull();
      expect(result.sampleId).toBeNull();
    }
    expect(JSON.stringify(initial)).toBe(snapshot);

    const first = runZooTableAction(
      initial,
      'add-reagent',
      'bottle-iodine',
      'sample-a',
      LEARN_BIO,
      BIO_LAB,
    );
    const second = runZooTableAction(
      initial,
      'add-reagent',
      'bottle-iodine',
      'sample-a',
      LEARN_BIO,
      BIO_LAB,
    );
    expect(first).toEqual(second);
    expect(Object.keys(first.event)).toEqual([
      'verb',
      'action',
      'actorId',
      'targetId',
      'reactionRuleId',
    ]);
    expect(Object.keys(first.state.samples['sample-a'])).toEqual([
      'reagents',
      'heated',
      'scooped',
      'tintHex',
    ]);
    expect(zooTableLogFromJson(zooTableLogToJson([{ ...first.event, seq: 0 }]))).toEqual([
      { ...first.event, seq: 0 },
    ]);
  });
});

/* ================================ group 7 ================================= */

describe('7. Activation + tap contract', () => {
  const emptyBio = createInitialZooTableState(BIO_LAB);
  const emptyUrine = createInitialZooTableState(URINE_LAB);

  it('notes a sample tube from empty hands', () => {
    expect(resolveZooTableActivation(BIO_LAB, null, 'sample-a', emptyBio, LEARN_BIO)).toEqual({
      kind: 'action',
      action: 'note-sample',
      actorId: 'sample-a',
      targetId: null,
    });
    expect(resolveZooTableActivation(URINE_LAB, null, 'urine-sample', emptyUrine)).toEqual({
      kind: 'action',
      action: 'note-sample',
      actorId: 'urine-sample',
      targetId: null,
    });
  });

  it('picks reagent bottles, the burner and the sulphur jar from empty hands', () => {
    for (const id of ['bottle-iodine', 'bottle-benedict', 'bottle-naoh', 'bottle-cuso4', 'burner']) {
      expect(resolveZooTableActivation(BIO_LAB, null, id, emptyBio)).toEqual({
        kind: 'pick',
        objectId: id,
      });
    }
    for (const id of [
      'bottle-acetic-acid',
      'bottle-benedict',
      'bottle-nitroprusside',
      'bottle-ammonium-sulphate',
      'bottle-liquor-ammonia',
      'bottle-benzidine',
      'bottle-hydrogen-peroxide',
      'sulphur-powder',
      'burner',
    ]) {
      expect(resolveZooTableActivation(URINE_LAB, null, id, emptyUrine)).toEqual({
        kind: 'pick',
        objectId: id,
      });
    }
  });

  it('puts an object down when tapping the object already in hand', () => {
    expect(resolveZooTableActivation(BIO_LAB, 'bottle-iodine', 'bottle-iodine', emptyBio)).toEqual({
      kind: 'put-down',
    });
    expect(
      resolveZooTableActivation(URINE_LAB, 'sulphur-powder', 'sulphur-powder', emptyUrine),
    ).toEqual({ kind: 'put-down' });
    expect(resolveZooTableActivation(URINE_LAB, 'burner', 'burner', emptyUrine)).toEqual({
      kind: 'put-down',
    });
  });

  it('resolves a carried reagent bottle on a sample tube into add-reagent', () => {
    expect(resolveZooTableActivation(BIO_LAB, 'bottle-iodine', 'sample-a', emptyBio)).toEqual({
      kind: 'action',
      action: 'add-reagent',
      actorId: 'bottle-iodine',
      targetId: 'sample-a',
    });
    expect(
      resolveZooTableActivation(URINE_LAB, 'bottle-liquor-ammonia', 'urine-sample', emptyUrine),
    ).toEqual({
      kind: 'action',
      action: 'add-reagent',
      actorId: 'bottle-liquor-ammonia',
      targetId: 'urine-sample',
    });
  });

  it('resolves the carried burner on a sample tube into heat-sample', () => {
    expect(resolveZooTableActivation(BIO_LAB, 'burner', 'sample-d', emptyBio)).toEqual({
      kind: 'action',
      action: 'heat-sample',
      actorId: 'burner',
      targetId: 'sample-d',
    });
    expect(
      resolveZooTableActivation(URINE_LAB, 'burner', 'urine-sample', emptyUrine),
    ).toEqual({
      kind: 'action',
      action: 'heat-sample',
      actorId: 'burner',
      targetId: 'urine-sample',
    });
  });

  it('resolves the carried sulphur jar on the urine tube into scoop-powder', () => {
    expect(
      resolveZooTableActivation(URINE_LAB, 'sulphur-powder', 'urine-sample', emptyUrine),
    ).toEqual({
      kind: 'action',
      action: 'scoop-powder',
      actorId: 'sulphur-powder',
      targetId: 'urine-sample',
    });
    // A stray carried id (the sulphur jar is not on the bio bench) degrades to empty hands.
    expect(
      resolveZooTableActivation(BIO_LAB, 'sulphur-powder', 'sample-a', emptyBio),
    ).toEqual({
      kind: 'action',
      action: 'note-sample',
      actorId: 'sample-a',
      targetId: null,
    });
    // The sulphur jar only scoops on the urine bench.
    expect(resolveZooTableActivation(URINE_LAB, 'sulphur-powder', 'burner', emptyUrine)).toEqual({
      kind: 'none',
      reason: zooTablePairNoopReason('Sulphur powder', 'Burner'),
    });
  });

  it('returns the generic pair reason for mismatched pairs and the unknown reason for stray ids', () => {
    expect(resolveZooTableActivation(BIO_LAB, 'bottle-iodine', 'burner', emptyBio)).toEqual({
      kind: 'none',
      reason: zooTablePairNoopReason('Iodine solution', 'Burner'),
    });
    expect(resolveZooTableActivation(BIO_LAB, 'bottle-iodine', 'burner', emptyBio)).toEqual({
      kind: 'none',
      reason: 'Iodine solution and Burner do not do anything together on this bench.',
    });
    expect(resolveZooTableActivation(URINE_LAB, 'sulphur-powder', 'burner', emptyUrine)).toEqual({
      kind: 'none',
      reason: zooTablePairNoopReason('Sulphur powder', 'Burner'),
    });
    expect(resolveZooTableActivation(BIO_LAB, null, 'bottle-gone', emptyBio)).toEqual({
      kind: 'none',
      reason: 'That object is not on this bench.',
    });
    expect(zooTablePairNoopReason('A', 'B')).toBe('A and B do not do anything together on this bench.');
    // Unknown carried ids behave like empty hands (never throw).
    expect(resolveZooTableActivation(BIO_LAB, 'bottle-gone', 'sample-a', emptyBio)).toEqual({
      kind: 'action',
      action: 'note-sample',
      actorId: 'sample-a',
      targetId: null,
    });
  });

  it('maps the drag-path verbs onto the same actions and outcomes as the tap path', () => {
    expect(ZOO_TABLE_ACTION_VERB).toEqual({
      'note-sample': 'place',
      'add-reagent': 'pour',
      'heat-sample': 'heat',
      'scoop-powder': 'scoop',
    });
    const pairs: Array<[string, string | null, string, string, TableVerbId]> = [
      [BIO_LAB, 'bottle-iodine', 'sample-a', 'add-reagent', 'pour'],
      [BIO_LAB, 'burner', 'sample-b', 'heat-sample', 'heat'],
      [URINE_LAB, 'sulphur-powder', 'urine-sample', 'scoop-powder', 'scoop'],
    ];
    for (const [labId, carryId, tappedId, action, verb] of pairs) {
      const state = createInitialZooTableState(labId);
      const activation = resolveZooTableActivation(labId, carryId, tappedId, state);
      expect(activation.kind).toBe('action');
      if (activation.kind !== 'action') continue;
      expect(activation.action).toBe(action);
      expect(ZOO_TABLE_ACTION_VERB[activation.action]).toBe(verb);
      const spec = labId === BIO_LAB ? LEARN_BIO : LEARN_URINE;
      const result = runZooTableAction(
        state,
        activation.action,
        activation.actorId,
        activation.targetId,
        spec,
        labId,
      );
      expect(result.event.verb).toBe(verb);
      expect(result.refused).toBe(false);
    }
  });
});

/* ================================ group 8 ================================= */

describe('8. Guided canonical walks', () => {
  it('folds the full learn bio path to the expected stations and captions', () => {
    const { results, log, state } = runFlow(BIO_LAB, LEARN_BIO, [
      beat('note-sample', 'sample-a'),
      beat('note-sample', 'sample-b'),
      beat('note-sample', 'sample-c'),
      beat('note-sample', 'sample-d'),
      beat('add-reagent', 'bottle-iodine', 'sample-a'),
      beat('add-reagent', 'bottle-iodine', 'sample-b'),
      beat('add-reagent', 'bottle-iodine', 'sample-c'),
      beat('add-reagent', 'bottle-iodine', 'sample-d'),
      beat('add-reagent', 'bottle-benedict', 'sample-b'),
      beat('heat-sample', 'burner', 'sample-b'),
      beat('add-reagent', 'bottle-naoh', 'sample-c'),
      beat('add-reagent', 'bottle-cuso4', 'sample-c'),
    ]);
    expect(log).toHaveLength(12);
    expect(results.map((result) => result.stationId)).toEqual([
      'ttr-bio-stn-preliminary',
      'ttr-bio-stn-preliminary',
      'ttr-bio-stn-preliminary',
      'ttr-bio-stn-preliminary',
      'ttr-bio-stn-iodine',
      'ttr-bio-stn-iodine',
      'ttr-bio-stn-iodine',
      'ttr-bio-stn-iodine',
      null,
      'ttr-bio-stn-benedict',
      null,
      'ttr-bio-stn-biuret',
    ]);
    expect(results.map((result) => result.outcome?.caption)).toEqual([
      'Clear colourless solutions; D is the distilled-water control',
      'Clear colourless solutions; D is the distilled-water control',
      'Clear colourless solutions; D is the distilled-water control',
      'Clear colourless solutions; D is the distilled-water control',
      'Intense blue-black colour',
      'Stays yellow-brown (no change)',
      'Stays yellow-brown (no change)',
      'Stays yellow-brown (no change)',
      BIO_ADD_BENEDICT,
      'Brick-red precipitate on heating',
      BIO_ADD_NAOH,
      'Violet-purple colour',
    ]);
    expect(state.samples['sample-a'].tintHex).toBe('#1A1412');
    expect(state.samples['sample-b'].tintHex).toBe('#A94A26');
    expect(state.samples['sample-b'].heated).toBe(true);
    expect(state.samples['sample-c'].tintHex).toBe('#7A3558');
    expect(state.samples['sample-c'].reagents).toEqual([
      'bottle-iodine',
      'bottle-naoh',
      'bottle-cuso4',
    ]);
    const set = zooTableObjectSet(state, BIO_LAB);
    const tubeC = set.objects.find((object) => object.id === 'sample-c');
    expect(tubeC?.contents.kind).toBe('solution');
    if (tubeC && tubeC.contents.kind === 'solution') {
      expect(tubeC.contents.volumeMl).toBe(120);
      expect(tubeC.contents.tintHex).toBe('#7A3558');
      expect(tubeC.contents.reagents).toEqual([
        'bottle-iodine',
        'bottle-naoh',
        'bottle-cuso4',
      ]);
    }
    const tubeA = set.objects.find((object) => object.id === 'sample-a');
    if (tubeA && tubeA.contents.kind === 'solution') {
      expect(tubeA.contents.volumeMl).toBe(80);
    }
  });

  it('folds the full learn urine path through all six stations', () => {
    const { results, log, state } = runFlow(URINE_LAB, LEARN_URINE, [
      beat('note-sample', 'urine-sample'),
      beat('add-reagent', 'bottle-acetic-acid', 'urine-sample'),
      beat('heat-sample', 'burner', 'urine-sample'),
      beat('add-reagent', 'bottle-benedict', 'urine-sample'),
      beat('heat-sample', 'burner', 'urine-sample'),
      beat('add-reagent', 'bottle-ammonium-sulphate', 'urine-sample'),
      beat('add-reagent', 'bottle-nitroprusside', 'urine-sample'),
      beat('add-reagent', 'bottle-liquor-ammonia', 'urine-sample'),
      beat('scoop-powder', 'sulphur-powder', 'urine-sample'),
      beat('add-reagent', 'bottle-benzidine', 'urine-sample'),
      beat('add-reagent', 'bottle-hydrogen-peroxide', 'urine-sample'),
    ]);
    expect(log).toHaveLength(11);
    expect(results.map((result) => result.stationId)).toEqual([
      'ttr-urn-stn-physical',
      null,
      'ttr-urn-stn-heat-coagulation',
      null,
      'ttr-urn-stn-benedict',
      null,
      null,
      'ttr-urn-stn-rothera',
      'ttr-urn-stn-hay',
      null,
      'ttr-urn-stn-benzidine',
    ]);
    const stations = results
      .map((result) => result.stationId)
      .filter((stationId): stationId is string => stationId !== null);
    expect(stations).toHaveLength(6);
    expect([...stations].sort()).toEqual([...URINE_STATION_IDS].sort());
    expect(results[0].outcome?.caption).toBe(URINE_PHYSICAL_OBSERVATIONS.albumin);
    expect(results[2].outcome?.caption).toBe(
      'White coagulum / turbidity in the heated upper part',
    );
    expect(results[4].outcome?.caption).toBe('Stays clear blue on boiling');
    expect(results[7].outcome?.caption).toBe('No purple ring — stays unchanged');
    expect(results[8].outcome?.caption).toBe('Sulphur powder floats on the surface');
    expect(results[10].outcome?.caption).toBe('No blue colour');
    expect(results[1].outcome?.caption).toBe(URN_ADD_ACETIC);
    expect(results[5].outcome?.caption).toBe(URN_ADD_SULPHATE);
    expect(results[6].outcome?.caption).toBe(URN_ADD_NITROPRUSSIDE);
    expect(results[9].outcome?.caption).toBe(URN_ADD_BENZIDINE);
    expect(state.samples['urine-sample'].reagents).toHaveLength(7);
    expect(state.samples['urine-sample'].scooped).toBe(true);
    const set = zooTableObjectSet(state, URINE_LAB);
    const tube = set.objects.find((object) => object.id === 'urine-sample');
    expect(tube?.contents.kind).toBe('solution');
    if (tube && tube.contents.kind === 'solution') {
      expect(tube.contents.volumeMl).toBe(120);
      expect(tube.contents.reagents).toHaveLength(7);
    }
  });

  it('builds the five observation values in the catalog key order with the exact column labels', () => {
    const bioSchemaKeys = zooLab(BIO_LAB).observationSchema.map((column) => column.key);
    const urineSchemaKeys = zooLab(URINE_LAB).observationSchema.map((column) => column.key);
    expect(bioSchemaKeys).toEqual(['sample', 'test', 'reagent', 'observation', 'inference']);
    expect(urineSchemaKeys).toEqual(['sample', 'test', 'reagent', 'observation', 'inference']);
    const bioValues = zooTableObservationValues(
      BIO_LAB,
      'ttr-bio-stn-iodine',
      'sample-a',
      '  Intense blue-black colour  ',
      ' Starch present ',
    );
    expect(Object.keys(bioValues)).toEqual(bioSchemaKeys);
    expect(bioValues).toEqual({
      sample: 'Sample A',
      test: 'Iodine test',
      reagent: 'Iodine solution',
      observation: 'Intense blue-black colour',
      inference: 'Starch present',
    });
    const urineValues = zooTableObservationValues(
      URINE_LAB,
      'ttr-urn-stn-physical',
      'urine-sample',
      URINE_PHYSICAL_OBSERVATIONS.albumin,
      URINE_PHYSICAL_OBSERVATIONS.albumin,
    );
    expect(Object.keys(urineValues)).toEqual(urineSchemaKeys);
    expect(urineValues.sample).toBe('Given urine sample');
    expect(urineValues.test).toBe('Physical examination');
    expect(urineValues.reagent).toBe('None — colour, smell, appearance, pH');
    const biuretValues = zooTableObservationValues(
      BIO_LAB,
      'ttr-bio-stn-biuret',
      'sample-c',
      'Violet-purple colour',
      'Protein (albumin) present',
    );
    expect(biuretValues.test).toBe('Biuret test');
    expect(biuretValues.reagent).toBe('NaOH + 1% CuSO₄ (dropwise)');
  });

  it('derives setup -> tests -> report and physical -> tests -> report exactly', () => {
    expect(deriveZooTableStage(BIO_LAB, [])).toBe('setup');
    expect(deriveZooTableStage(BIO_LAB, [{ stationId: 'ttr-bio-stn-iodine' }])).toBe('setup');
    expect(
      deriveZooTableStage(BIO_LAB, [{ stationId: 'ttr-bio-stn-preliminary' }]),
    ).toBe('tests');
    expect(
      deriveZooTableStage(BIO_LAB, [
        { stationId: 'ttr-bio-stn-preliminary' },
        { stationId: 'ttr-bio-stn-iodine' },
        { stationId: 'ttr-bio-stn-benedict' },
      ]),
    ).toBe('tests');
    expect(
      deriveZooTableStage(BIO_LAB, [
        { stationId: 'ttr-bio-stn-preliminary' },
        ...BIO_TEST_STATION_IDS.map((stationId) => ({ stationId })),
      ]),
    ).toBe('report');
    expect(deriveZooTableStage(URINE_LAB, [])).toBe('physical');
    expect(deriveZooTableStage(URINE_LAB, [{ stationId: 'ttr-urn-stn-hay' }])).toBe('physical');
    expect(
      deriveZooTableStage(URINE_LAB, [{ stationId: 'ttr-urn-stn-physical' }]),
    ).toBe('tests');
    const urineStations = URINE_TEST_STATION_IDS.map((stationId) => ({ stationId }));
    expect(
      deriveZooTableStage(URINE_LAB, [
        { stationId: 'ttr-urn-stn-physical' },
        ...urineStations.slice(0, 4),
      ]),
    ).toBe('tests');
    expect(
      deriveZooTableStage(URINE_LAB, [
        { stationId: 'ttr-urn-stn-physical' },
        ...urineStations,
      ]),
    ).toBe('report');
    expect(
      getZooTableWiring(BIO_LAB).deriveStage([{ stationId: 'ttr-bio-stn-preliminary' }]),
    ).toBe('tests');
    expect(
      getZooTableWiring(URINE_LAB).deriveStage([
        { stationId: 'ttr-urn-stn-physical' },
        ...urineStations,
      ]),
    ).toBe('report');
  });
});

/* ================================ group 9 ================================= */

describe('9. Demo frames (Watch How)', () => {
  const BIO_CAPTIONS = [
    'Set out samples A–D: all four look like clear colourless solutions and D is the distilled-water control — the chemical tests must tell them apart.',
    'Iodine on each sample: A turns intense blue-black — starch; B, C and D stay yellow-brown.',
    "Benedict's after 2–3 minutes in the boiling water bath: B drops a brick-red precipitate — reducing sugar; A, C and D stay clear blue.",
    'NaOH then dilute CuSO₄ dropwise: C turns violet-purple — protein; the others stay pale blue.',
    'Select starch for A, glucose for B and protein for C — D is the control, already known.',
    'Answer the quick viva, then Submit Attempt — the four practice checkpoints grade the record.',
  ];
  const URINE_CAPTIONS = [
    'Physical examination: pale yellow urine, slightly turbid, no fruity smell; pH slightly acidic.',
    'Acidified with dilute acetic acid and heated only at the top: a white coagulum forms in the heated zone — albumin present.',
    "Benedict's boiled two minutes: the mixture stays clear blue — no reducing sugar.",
    "Rothera's shows no purple ring and the sulphur powder floats in Hay's test — no ketone bodies, no bile salts.",
    'Benzidine with peroxide shows no blue colour — no blood.',
    'Mark albumin Present and the other four Absent, answer the viva and submit.',
  ];

  it('pins six unique frames per lab with verbatim captions, valid focus ids and no Step prefix', () => {
    const framesByLab: Record<string, { ids: string[]; captions: string[] }> = {
      [BIO_LAB]: {
        ids: [
          'lt-demo-bio-setup',
          'lt-demo-bio-iodine',
          'lt-demo-bio-benedict',
          'lt-demo-bio-biuret',
          'lt-demo-bio-conclude',
          'lt-demo-bio-submit',
        ],
        captions: BIO_CAPTIONS,
      },
      [URINE_LAB]: {
        ids: [
          'lt-demo-urn-physical',
          'lt-demo-urn-heat',
          'lt-demo-urn-benedict',
          'lt-demo-urn-rothera',
          'lt-demo-urn-benzidine',
          'lt-demo-urn-conclude',
        ],
        captions: URINE_CAPTIONS,
      },
    };
    for (const labId of ZOO_TABLE_LAB_IDS) {
      const frames = ZOO_TABLE_DEMO_FRAMES[labId];
      expect(frames, labId).toHaveLength(6);
      expect(frames.map((frame) => frame.id)).toEqual(framesByLab[labId].ids);
      expect(frames.map((frame) => frame.caption)).toEqual(framesByLab[labId].captions);
      expect(new Set(frames.map((frame) => frame.id)).size).toBe(6);
      for (const frame of frames) {
        expect(frame.caption.startsWith('Step '), frame.id).toBe(false);
        expect(frame.caption.length, frame.id).toBeGreaterThanOrEqual(30);
        expect(ZOO_TABLE_OBJECT_IDS[labId], frame.id).toContain(frame.focusObjectId);
      }
      expect(ZOO_TABLE_DEMO_FRAMES[labId]).toBe(getZooTableWiring(labId).demoFrames);
    }
  });

  it('replays every frame prefix to the expected last station and tube tints', () => {
    const expectedStations: Record<string, string[]> = {
      [BIO_LAB]: [
        'ttr-bio-stn-preliminary',
        'ttr-bio-stn-iodine',
        'ttr-bio-stn-benedict',
        'ttr-bio-stn-biuret',
        'ttr-bio-stn-biuret',
        'ttr-bio-stn-biuret',
      ],
      [URINE_LAB]: [
        'ttr-urn-stn-physical',
        'ttr-urn-stn-heat-coagulation',
        'ttr-urn-stn-benedict',
        'ttr-urn-stn-hay',
        'ttr-urn-stn-benzidine',
        'ttr-urn-stn-benzidine',
      ],
    };
    for (const labId of ZOO_TABLE_LAB_IDS) {
      const wiring = getZooTableWiring(labId);
      const spec = labId === BIO_LAB ? LEARN_BIO : LEARN_URINE;
      const frames = wiring.demoFrames;
      frames.forEach((frame, index) => {
        const last = frame.events[frame.events.length - 1];
        expect(last.reactionRuleId, labId + ' ' + frame.id).toBe(expectedStations[labId][index]);
        const state = replayZooTableEvents(wiring.createInitialState(), frame.events, spec, labId);
        expect(state.samples[frame.focusObjectId], labId + ' ' + frame.id).toBeDefined();
      });
      const bioState3 = replayZooTableEvents(
        wiring.createInitialState(),
        frames[2].events,
        spec,
        labId,
      );
      const bioState4 = replayZooTableEvents(
        wiring.createInitialState(),
        frames[3].events,
        spec,
        labId,
      );
      const bioState2 = replayZooTableEvents(
        wiring.createInitialState(),
        frames[1].events,
        spec,
        labId,
      );
      if (labId === BIO_LAB) {
        expect(bioState2.samples['sample-a'].tintHex).toBe('#1A1412');
        expect(bioState3.samples['sample-b']).toMatchObject({ tintHex: '#A94A26', heated: true });
        expect(bioState4.samples['sample-c']).toMatchObject({ tintHex: '#7A3558' });
      } else {
        expect(bioState2.samples['urine-sample'].tintHex).toBe('#F3E8DC');
        expect(bioState3.samples['urine-sample'].reagents).toEqual([
          'bottle-acetic-acid',
          'bottle-benedict',
        ]);
        expect(bioState4.samples['urine-sample'].scooped).toBe(true);
      }
    }
  });

  it('keeps every frame a monotonic cumulative prefix with contiguous seq numbers', () => {
    const expectedLengths: Record<string, number[]> = {
      [BIO_LAB]: [1, 2, 4, 6, 6, 6],
      [URINE_LAB]: [1, 3, 5, 9, 11, 11],
    };
    for (const labId of ZOO_TABLE_LAB_IDS) {
      const frames = ZOO_TABLE_DEMO_FRAMES[labId];
      expect(frames.map((frame) => frame.events.length)).toEqual(expectedLengths[labId]);
      frames.forEach((frame, index) => {
        frame.events.forEach((event, eventIndex) => expect(event.seq).toBe(eventIndex));
        if (index > 0) {
          const previous = frames[index - 1].events;
          expect(frame.events.length).toBeGreaterThanOrEqual(previous.length);
          expect(frame.events.slice(0, previous.length)).toEqual([...previous]);
        }
      });
    }
  });

  it('folds every demo beat through the real reducer (no refused beats, seq matches replay)', () => {
    for (const labId of ZOO_TABLE_LAB_IDS) {
      const wiring = getZooTableWiring(labId);
      const spec = labId === BIO_LAB ? LEARN_BIO : LEARN_URINE;
      const frames = wiring.demoFrames;
      const finalFrame = frames[frames.length - 1];
      expect(zooTableLogFromJson(zooTableLogToJson(finalFrame.events))).toEqual([
        ...finalFrame.events,
      ]);
      for (const frame of frames) {
        expect(frame.events.every((event) => event.verb !== undefined)).toBe(true);
        const state = replayZooTableEvents(wiring.createInitialState(), frame.events, spec, labId);
        expect(state.setupNoted).toBe(true);
        expect(Object.keys(state.samples).length).toBe(labId === BIO_LAB ? 4 : 1);
      }
    }
  });
});

/* ================================ group 10 ================================ */

describe('10. Coach steps + quips copy hygiene', () => {
  const PANEL_TARGET_IDS = new Set([
    'lt-log-btn',
    'lt-submit-btn',
    'lt-log-panel',
    'lt-conclusions',
    'lt-viva',
    'lt-readiness',
    ZOO_TABLE_BIO_MENU_ID_BY_SLOT.a,
    ZOO_TABLE_BIO_MENU_ID_BY_SLOT.b,
    ZOO_TABLE_BIO_MENU_ID_BY_SLOT.c,
    ...Object.values(ZOO_TABLE_URINE_MENU_ID_BY_CONSTITUENT),
  ]);

  function targetIsValid(labId: string, step: CoachStep): boolean {
    const target = step.targetId ?? '';
    const ids =
      labId === BIO_LAB ? ZOO_TABLE_OBJECT_IDS[BIO_LAB] : ZOO_TABLE_OBJECT_IDS[URINE_LAB];
    if (target.startsWith('lt-obj-')) {
      return ids.includes(target.slice('lt-obj-'.length));
    }
    return PANEL_TARGET_IDS.has(target);
  }

  it('pins six bio and seven urine steps with unique ids, string text and valid targets', () => {
    expect(ZOO_TABLE_BIO_COACH_STEPS).toHaveLength(6);
    expect(ZOO_TABLE_URINE_COACH_STEPS).toHaveLength(7);
    expect(ZOO_TABLE_BIO_COACH_STEPS.map((step) => step.id)).toEqual([
      'lt-coach-bio-setup',
      'lt-coach-bio-iodine',
      'lt-coach-bio-benedict',
      'lt-coach-bio-biuret',
      'lt-coach-bio-conclude',
      'lt-coach-bio-submit',
    ]);
    expect(ZOO_TABLE_URINE_COACH_STEPS.map((step) => step.id)).toEqual([
      'lt-coach-urn-physical',
      'lt-coach-urn-heat',
      'lt-coach-urn-benedict',
      'lt-coach-urn-rothera',
      'lt-coach-urn-hay',
      'lt-coach-urn-benzidine',
      'lt-coach-urn-conclude',
    ]);
    for (const [labId, steps] of [
      [BIO_LAB, ZOO_TABLE_BIO_COACH_STEPS],
      [URINE_LAB, ZOO_TABLE_URINE_COACH_STEPS],
    ] as const) {
      expect(new Set(steps.map((step) => step.id)).size).toBe(steps.length);
      for (const step of steps) {
        expect(typeof step.text, step.id).toBe('string');
        expect(String(step.text).length, step.id).toBeGreaterThan(20);
        expect(step.targetId, step.id).toBeDefined();
        expect(targetIsValid(labId, step), step.id + ' ' + step.targetId).toBe(true);
        expect(MALAYALAM_RE.test(String(step.text)), step.id).toBe(false);
        if (step.clue) expect(MALAYALAM_RE.test(String(step.clue)), step.id).toBe(false);
      }
    }
    expect(ZOO_TABLE_BIO_COACH_STEPS[0].targetId).toBe('lt-obj-sample-d');
    expect(ZOO_TABLE_BIO_COACH_STEPS[5].targetId).toBe('lt-submit-btn');
    expect(ZOO_TABLE_URINE_COACH_STEPS[0].targetId).toBe('lt-obj-urine-sample');
    expect(ZOO_TABLE_URINE_COACH_STEPS[2].targetId).toBe('lt-obj-bottle-benedict');
    expect(ZOO_TABLE_URINE_COACH_STEPS[6].targetId).toBe('lt-urn-conclusion-albumin');
  });

  it('uses only the closed completion vocabulary with the planned readings ladder', () => {
    expect(ZOO_TABLE_BIO_COACH_STEPS.map(completionKind)).toEqual([
      'action:setup_complete',
      'readings:5',
      'readings:9',
      'readings:13',
      'manual',
      'manual',
    ]);
    expect(ZOO_TABLE_URINE_COACH_STEPS.map(completionKind)).toEqual([
      'action:setup_complete',
      'readings:2',
      'readings:3',
      'readings:4',
      'readings:5',
      'readings:6',
      'manual',
    ]);
    const allSteps = [...ZOO_TABLE_BIO_COACH_STEPS, ...ZOO_TABLE_URINE_COACH_STEPS];
    for (const step of allSteps) {
      const kind = completionKind(step);
      expect(
        kind === 'manual' || kind.startsWith('action:setup_complete') || /^readings:[1-9]\d*$/.test(kind),
        step.id + ' ' + kind,
      ).toBe(true);
    }
    const iodine = ZOO_TABLE_BIO_COACH_STEPS[1];
    expect(iodine.mistakes?.wrong_reading).toBeDefined();
    expect(MALAYALAM_RE.test(String(iodine.mistakes?.wrong_reading))).toBe(false);
  });

  it('keeps every TableVerbId key with a non-empty, digit-free, Malayalam-free pool', () => {
    const keys = Object.keys(ZOO_TABLE_QUIPS).sort();
    expect(keys).toEqual([...TABLE_VERBS].sort());
    expect(keys).toHaveLength(10);
    for (const verb of TABLE_VERBS) {
      const pool = ZOO_TABLE_QUIPS[verb];
      expect(pool, verb).toBeDefined();
      expect(pool.length, verb).toBeGreaterThan(0);
      for (const line of pool) {
        expect(line.length, verb).toBeGreaterThan(0);
        expect(/\d/.test(line), verb + ' ' + line).toBe(false);
        expect(MALAYALAM_RE.test(line), verb + ' ' + line).toBe(false);
      }
    }
    expect(ZOO_TABLE_QUIPS.heat).toEqual([
      'Warming it up, are we?',
      'Gentle heat, that is the way.',
      'The bench approves of a slow warm-up.',
    ]);
    expect(ZOO_TABLE_QUIPS.scoop).toEqual(['A pinch, noted.', 'Careful with the pinch.', 'Scoop, tap, done.']);
  });

  it('keeps every quip free of colour, chemistry and truth tokens', () => {
    const forbidden =
      /pink|orange|magenta|muddy|endpoint|starch|glucose|protein|albumin|urine|iodine|benedict|biuret|rothera|hay|benzidine|blood|ketone|bile|purple|violet|blue/i;
    for (const [verb, pool] of Object.entries(ZOO_TABLE_QUIPS)) {
      for (const line of pool) {
        expect(forbidden.test(line), verb + ' ' + line).toBe(false);
      }
    }
    for (const step of [...ZOO_TABLE_BIO_COACH_STEPS, ...ZOO_TABLE_URINE_COACH_STEPS]) {
      expect(String(step.text).startsWith('Step '), step.id).toBe(false);
    }
  });

  it('draws outcome-blind, replay-stable quips independent of the seeded spec', () => {
    const state = createInitialZooTableState(BIO_LAB);
    const altSpec = getZooTableWiring(BIO_LAB).generateSpec(42, 'exam') as BioSpec;
    const beatA = runZooTableAction(state, 'add-reagent', 'bottle-iodine', 'sample-a', LEARN_BIO, BIO_LAB);
    const beatB = runZooTableAction(state, 'add-reagent', 'bottle-iodine', 'sample-a', altSpec, BIO_LAB);
    const pickA = pickLabTableQuip(
      ZOO_TABLE_QUIPS.pour,
      appendZooTableEvent([], beatA.event),
      'pour',
    );
    const pickB = pickLabTableQuip(
      ZOO_TABLE_QUIPS.pour,
      appendZooTableEvent([], beatB.event),
      'pour',
    );
    expect(pickA).not.toBeNull();
    expect(pickB).toBe(pickA);
    expect(
      pickLabTableQuip(ZOO_TABLE_QUIPS.pour, appendZooTableEvent([], beatA.event), 'pour'),
    ).toBe(pickA);
    const emptyPick = pickLabTableQuip([], appendZooTableEvent([], beatA.event), 'pour');
    expect(emptyPick).toBeNull();
  });
});

/* ================================ group 11 ================================ */

describe('11. Catalog/index migration + honesty', () => {
  it('flips both zoology catalog rows onto the Lab Table with every other field intact', () => {
    for (const id of [BIO_LAB, URINE_LAB]) {
      const lab = zooLab(id);
      expect(lab.apparatusId, id).toBe('app-lab-table');
      expect(lab.status, id).toBe('live');
      expect(lab.marks, id).toBeNull();
      expect(lab.section, id).toBe('biochemistry');
      expect(lab.imperfectionsSupported, id).toEqual(['reactionDelay']);
      expect(Object.keys(lab), id).toHaveLength(17);
      expect(lab.graphSchema, id).toBeNull();
      expect(lab.videoSlot, id).toBeNull();
      expect(MALAYALAM_RE.test(JSON.stringify(lab)), id).toBe(false);
    }
  });

  it('preserves the five-column observation schema, viva bank and fault debugger ids', () => {
    expect(zooLab(BIO_LAB).observationSchema).toEqual([
      { key: 'sample', label: 'Sample', unit: '', inputType: 'text' },
      { key: 'test', label: 'Test performed', unit: '', inputType: 'text' },
      { key: 'reagent', label: 'Reagent used', unit: '', inputType: 'text' },
      { key: 'observation', label: 'Observation (colour / precipitate)', unit: '', inputType: 'text' },
      { key: 'inference', label: 'Inference', unit: '', inputType: 'text' },
    ]);
    expect(zooLab(URINE_LAB).observationSchema).toEqual([
      { key: 'sample', label: 'Urine sample', unit: '', inputType: 'text' },
      { key: 'test', label: 'Test performed', unit: '', inputType: 'text' },
      { key: 'reagent', label: 'Reagent used', unit: '', inputType: 'text' },
      { key: 'observation', label: 'Observation', unit: '', inputType: 'text' },
      { key: 'inference', label: 'Inference', unit: '', inputType: 'text' },
    ]);
    expect(zooLab(BIO_LAB).vivaBank.map((item) => item.id)).toEqual([
      'zoo-01-v1',
      'zoo-01-v2',
      'zoo-01-v3',
      'zoo-01-v4',
    ]);
    expect(zooLab(BIO_LAB).faultDebugger.map((item) => item.id)).toEqual([
      'zoo-01-f1',
      'zoo-01-f2',
      'zoo-01-f3',
    ]);
    expect(zooLab(URINE_LAB).vivaBank.map((item) => item.id)).toEqual([
      'zoo-02-v1',
      'zoo-02-v2',
      'zoo-02-v3',
      'zoo-02-v4',
    ]);
    expect(zooLab(URINE_LAB).faultDebugger.map((item) => item.id)).toEqual([
      'zoo-02-f1',
      'zoo-02-f2',
      'zoo-02-f3',
    ]);
  });

  it('keeps the record blueprint, title and aim content verbatim', () => {
    const bio = zooLab(BIO_LAB);
    expect(bio.title).toBe('Biomolecule Tests: Starch, Reducing Sugar & Protein');
    expect(Object.keys(bio.recordBlueprint)).toEqual([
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
    expect(bio.recordBlueprint.aim).toBe(bio.aim);
    expect(bio.recordBlueprint.principle).toBe(bio.principleAndFormula.summary);
    expect(bio.recordBlueprint.result).toContain('Sample A contains starch');
    expect(bio.recordBlueprint.tabularNote).toContain(
      'Tabulate sample code, test performed, reagent used',
    );
    const urine = zooLab(URINE_LAB);
    expect(urine.title).toBe('Urine Analysis: Albumin & Abnormal Constituents');
    expect(urine.recordBlueprint.aim).toBe(urine.aim);
    expect(urine.recordBlueprint.principle).toBe(urine.principleAndFormula.summary);
    expect(urine.recordBlueprint.tabularNote).toContain(
      'Tabulate the urine sample, the test performed',
    );
    expect(urine.recordBlueprint.procedure.length).toBeGreaterThan(3);
    expect(bio.recordBlueprint.procedure.length).toBeGreaterThan(3);
  });

  it('flips only the two zoology index rows and keeps the subject counts', () => {
    for (const id of [BIO_LAB, URINE_LAB]) {
      const row = syllabusIndex.labs.find((entry) => entry.id === id);
      expect(row?.status, id).toBe('live');
      expect(row?.apparatusId, id).toBe('app-lab-table');
      expect(row?.marks, id).toBeNull();
      expect(row?.subject, id).toBe('zoology');
    }
    expect(syllabusIndex.subjects.find((entry) => entry.subject === 'zoology')?.labCount).toBe(4);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'zoology' && entry.status === 'live'),
    ).toHaveLength(4);
    expect(syllabusIndex.labs.filter((entry) => entry.subject === 'zoology')).toHaveLength(4);
    expect(syllabusIndex.subjects.find((entry) => entry.subject === 'chemistry')?.labCount).toBe(5);
    expect(syllabusIndex.subjects.find((entry) => entry.subject === 'physics')?.labCount).toBe(19);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'chemistry' && entry.status === 'live'),
    ).toHaveLength(5);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'physics' && entry.status === 'live'),
    ).toHaveLength(19);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'botany' && entry.status === 'live'),
    ).toHaveLength(10);
    expect(syllabusIndex.labs.filter((entry) => entry.status === 'live')).toHaveLength(38);
  });

  it('keeps the zoology rubric block byte-identical with honest pending sub-marks', () => {
    expect(zoologyCatalog.version).toBe('1.0.0');
    expect(zoologyCatalog.rubric.totalMarks).toBe(20);
    expect(zoologyCatalog.rubric.recordMarks).toBeNull();
    expect(zoologyCatalog.rubric.vivaMarks).toBeNull();
    expect(zoologyCatalog.rubric.preGateMarks).toBeNull();
    expect(zoologyCatalog.rubric.internalSplitStatus).toBe(
      'pending_official_circular_verification',
    );
    expect(zoologyCatalog.rubric.criteria).toHaveLength(4);
    expect(zoologyCatalog.rubric.criteria.map((criterion) => criterion.id)).toEqual([
      'total',
      'biochemistry',
      'spotter',
      'histology-models',
    ]);
    expect(zoologyCatalog.rubric.criteria[0]).toMatchObject({ marks: 20, verified: true });
    for (const criterion of zoologyCatalog.rubric.criteria.slice(1)) {
      expect(criterion.marks, criterion.id).toBeNull();
      expect(criterion.verified, criterion.id).toBe(false);
    }
    expect(zoologyCatalog.sectionOrder).toEqual([
      'biochemistry',
      'spotter',
      'histology-models',
    ]);
  });

  it('pins the apparatus ids of the chemistry rows and the zoology siblings', () => {
    expect(chemistryLab('che-01-kmno4-oxalic-titration').apparatusId).toBe('app-titration-rig');
    expect(chemistryLab('che-02-acidimetry-titration').apparatusId).toBe('app-lab-table');
    expect(chemistryLab('che-03-alkalimetry-titration').apparatusId).toBe('app-lab-table');
    expect(chemistryLab('che-04-salt-analysis').apparatusId).toBe('app-lab-table');
    expect(chemistryLab('che-05-organic-functional-groups').apparatusId).toBe('app-test-tube-rack');
    expect(
      syllabusIndex.labs.find((entry) => entry.id === 'che-05-organic-functional-groups')
        ?.apparatusId,
    ).toBe('app-test-tube-rack');
    expect(zooLab('zoo-03-specimen-spotters').apparatusId).toBe('app-timed-spotter');
    expect(zooLab('zoo-04-histology-models').apparatusId).toBe('app-virtual-microscope');
  });

  it('keeps the zoology catalog at four live rows in catalog order', () => {
    expect(zoologyCatalog.labs.map((lab) => lab.id)).toEqual([
      'zoo-01-biomolecule-tests',
      'zoo-02-urine-analysis',
      'zoo-03-specimen-spotters',
      'zoo-04-histology-models',
    ]);
    expect(zoologyCatalog.labs.every((lab) => lab.status === 'live')).toBe(true);
    const indexZooIds = syllabusIndex.labs
      .filter((entry) => entry.subject === 'zoology')
      .map((entry) => entry.id);
    expect(indexZooIds).toEqual(zoologyCatalog.labs.map((lab) => lab.id));
  });
});

/* ================================ group 12 ================================ */

describe('12. Zero-blue + raw-source audit', () => {
  it('keeps every zoo table hex warm, six-digit and free of blue dominance', () => {
    const hexes = listZooTableHexes();
    expect(hexes).toHaveLength(13);
    expect(hexes).toEqual([...ZOO_TABLE_HEXES]);
    expect(new Set(hexes).size).toBe(13);
    for (const hex of hexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex), hex).toBe(false);
    }
    expect(hexes).toContain('#1A1412');
    expect(listZooTableHexes()).toEqual(listZooTableHexes());
  });

  it('audits every lab-table module for blue utilities, URLs, Malayalam, governance refs and unseeded randomness', () => {
    const files = Object.entries(RIG_SOURCE);
    expect(files.length).toBeGreaterThanOrEqual(15);
    expect(rigFile('zooTableLab.ts').length).toBeGreaterThan(1000);
    expect(rigFile('zooTableCoachSteps.ts').length).toBeGreaterThan(1000);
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
      const hexes = content.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of hexes) {
        expect(isBlueDominantHex(hex), path + ' -> ' + hex).toBe(false);
      }
    }
  });

  it('pins the bridge provenance, the direct engine import and the no-React purity', () => {
    const bridge = rigFile('zooTableLab.ts');
    expect(bridge).toContain(
      'Zoo biochemical-testing table bridges — seeded unknown and grading math delegated to the frozen test-tube-rack engine.',
    );
    expect(/from ['"]react['"]/.test(bridge)).toBe(false);
    expect(bridge).toContain("from '../test-tube-rack/engine'");
    expect(bridge).not.toContain("'../test-tube-rack/index'");
    expect(bridge).not.toContain('rackLabWiring');
    expect(bridge).not.toContain('saltAnalysisPresets');
    expect(bridge).not.toContain('biomoleculeTestsLab');
    expect(bridge).not.toContain('urineAnalysisLab');
    expect(bridge).not.toContain('analysisStage');
    expect(bridge).not.toContain("'../saltTableLab'");
    expect(bridge).not.toContain("'../titrationTableLab'");
    expect(bridge).not.toContain("'../coolingTableLab'");
    expect(bridge).toContain('generateBioSpec(');
    expect(bridge).toContain('generateUrineSpec(');
    expect(bridge).toContain('bioStationObservationFor(');
    expect(bridge).toContain('urineStationObservationFor(');
    expect(bridge).toContain('gradeZoo01Attempt(');
    expect(bridge).toContain('gradeZoo02Attempt(');
    expect(bridge).toContain('pickBioViva(');
    expect(bridge).toContain('pickUrineViva(');
    expect(bridge).toContain('zooTableGlyphForObservation(');
    const coachSteps = rigFile('zooTableCoachSteps.ts');
    expect(/from ['"]react['"]/.test(coachSteps)).toBe(false);
    expect(coachSteps).not.toContain('test-tube-rack');
    expect(coachSteps).toContain('ZOO_TABLE_BIO_COACH_STEPS');
    expect(coachSteps).toContain('ZOO_TABLE_URINE_COACH_STEPS');
    expect(coachSteps).toContain('ZOO_TABLE_QUIPS');
  });

  it('pins the panel touch-sized rows, option-set hooks and seed-independent menus', () => {
    const panel = rigFile('ZooTablePanel.tsx');
    expect(panel.length).toBeGreaterThan(2000);
    expect(panel).toContain('min-h-11');
    expect(panel).toContain('whitespace-normal');
    expect(panel).toContain('data-lt-option-set="true"');
    expect(panel).toContain('data-lt-seed-independent="true"');
    expect(panel).toContain('data-readiness-live="true"');
    expect(panel).toContain('ZOO_TABLE_SUBMIT_LABEL');
    expect(panel).toContain('Practice self-check');
    expect(panel).toContain('id="lt-log-panel"');
    expect(panel).toContain('id="lt-station-context"');
    expect(panel).toContain('id="lt-option-set"');
    expect(panel).toContain('id="lt-obs-menu"');
    expect(panel).toContain('id="lt-inf-menu"');
    expect(panel).toContain('id="lt-log-btn"');
    expect(panel).toContain('id="lt-conclusions"');
    expect(panel).toContain('id="lt-viva"');
    expect(panel).toContain('id="lt-submit-btn"');
    expect(panel).toContain('id="lt-readiness"');
    expect(panel).toContain('data-lt-bench-outcome="true"');
    expect(panel).toContain('!examMode && !submitted');
    expect(panel).toContain('sm:grid-cols-2');
    expect(panel).toContain("name={'lt-obs-' + stationMenu.id}");
    expect(panel).toContain("name={'lt-inf-' + stationMenu.id}");
    expect(panel).toContain("name={'lt-viva-' + vivaPrompt.id}");
    expect(panel).toContain("'Observation for the ' + stationMenu.label + ' test'");
    expect(panel).toContain("'Inference for the ' + stationMenu.label + ' test'");
    expect(panel).toContain("'Attempt Submitted'");
    expect(panel).not.toContain('test-tube-rack');
    expect(panel).not.toContain('overflow-x');
  });

  it('pins the zoo component keyed wrapper, exam coach guard and practice-checkpoints reveal', () => {
    const component = rigFile('ZooLabTable.tsx');
    expect(component.length).toBeGreaterThan(2000);
    expect(component).toContain(
      "key={props.labId + ':' + props.mode + ':' + props.seed + ':' + props.resetSignal}",
    );
    expect(component).toContain('isExam ? null');
    expect(component).toContain('onAutoDemoStateChange');
    expect(component).toContain('id="lt-reveal-card"');
    expect(component).toContain('submittedResult ? (');
    expect(component).toContain('imperfectionsOn: imperfections.reactionDelay');
    expect(component).toContain("' practice checkpoints'");
    expect(component).not.toContain('verified marks');
    expect(component).toContain('ZOO_TABLE_RUBRIC_NOTES');
    expect(component).not.toContain('setInterval');
    expect(component).not.toContain('setTimeout');
    expect(component).not.toMatch(/from\s+['"][^'"]*test-tube-rack/);
    expect(component).toContain('data-lt-lab="true"');
    expect(component).toContain('data-lt-stage={stageCurrent}');
    expect(component).toContain('wiring.demoFrames');
    expect(component).not.toContain('catalog.json');
    expect(component).toContain(
      'const clampedDemoIndex = Math.min(Math.max(0, demoStepIndex), demoFrames.length - 1);',
    );
    expect(component).toContain("onActionEvent('auto_demo_step')");
    expect(component).toContain("createObservationId(labId + '-' + wiring.labSlug");
    expect(component).toContain('wiring.observationFor(activeStationId, activeSampleId, spec)');
    expect(component).toContain('zooTableOutcomeOfCaption(noopCaption)');
    expect(component).toContain("import { ZooTablePanel } from './ZooTablePanel'");
    expect(component).toContain('wiring.replay(initial, activeLog, spec)');
    expect(component).toContain('Attempt {formatAttemptId(seed)}');
  });
});

/* ================================ group 13 ================================ */

describe('13. Registry + kernel pins (no edits)', () => {
  it('keeps the apparatus registry at fourteen registrations with both rigs present', () => {
    const ids = listApparatusIds();
    expect(ids).toHaveLength(14);
    expect(hasApparatus('app-lab-table')).toBe(true);
    expect(hasApparatus('app-test-tube-rack')).toBe(true);
    expect(hasApparatus('zoo-table')).toBe(false);
  });

  it('keeps the shared kernel byte-clean: eighteen object kinds, no zoo topic imports or words', () => {
    const entries = Object.entries(KERNEL_SOURCE);
    expect(entries.length).toBeGreaterThanOrEqual(6);
    expect(LAB_OBJECT_KINDS).toHaveLength(18);
    expect(LAB_OBJECT_KINDS).toContain('test-tube');
    expect(LAB_OBJECT_KINDS).toContain('reagent-bottle');
    expect(LAB_OBJECT_KINDS).toContain('salt-container');
    expect(LAB_OBJECT_KINDS).toContain('burner');
    for (const [path, content] of entries) {
      expect(content.length, path).toBeGreaterThan(50);
      expect(/zooTable|zoo-0[12]|biomolecule|urine|ttr-bio|ttr-urn/i.test(content), path).toBe(false);
      expect(/from\s+['"][^'"]*(?:lab-table\/|test-tube-rack)/.test(content), path).toBe(false);
    }
  });

  it('exports the zoo layer from the lab-table barrel without collisions', () => {
    expect(typeof LabTableBarrel.ZooLabTable).toBe('function');
    expect(typeof LabTableBarrel.ZooTablePanel).toBe('function');
    expect(typeof LabTableBarrel.LabTable).toBe('function');
    expect(LabTableBarrel.default).toBe(LabTableBarrel.LabTable);
    expect(LabTableBarrel.ZOO_TABLE_LAB_IDS).toEqual([BIO_LAB, URINE_LAB]);
    expect(typeof LabTableBarrel.getZooTableWiring).toBe('function');
    expect(typeof LabTableBarrel.listZooTableHexes).toBe('function');
    expect(LabTableBarrel.ZOO_TABLE_SUBMIT_LABEL).toBe('Submit Attempt');
    expect(LabTableBarrel.ZOO_TABLE_QUIPS.pour.length).toBeGreaterThan(0);
    expect(LabTableBarrel.ZOO_TABLE_BIO_COACH_STEPS).toHaveLength(6);
    expect(LabTableBarrel.ZOO_TABLE_URINE_COACH_STEPS).toHaveLength(7);
    expect(typeof LabTableBarrel.SaltLogPanel).toBe('function');
    expect(typeof LabTableBarrel.TitrationLabTable).toBe('function');
    expect(typeof LabTableBarrel.CoolingLabTable).toBe('function');
    expect(LabTableBarrel.SALT_TABLE_SUBMIT_LABEL).toBeDefined();
    expect(LabTableBarrel.TITRATION_TABLE_SUBMIT_LABEL).toBeDefined();
    expect(LabTableBarrel.COOLING_TABLE_SUBMIT_LABEL).toBeDefined();
    expect(LabTableBarrel.SALT_TABLE_OBJECT_IDS).toBeDefined();
    expect(LabTableBarrel.COOLING_TABLE_OBJECT_IDS).toBeDefined();
  });

  it('dispatches zoo-01/zoo-02 to ZooLabTable while keeping the titration and cooling clauses', () => {
    const dispatcher = rigFile('LabTable.tsx');
    expect(dispatcher.length).toBeGreaterThan(1000);
    expect(dispatcher).toContain("import ZooLabTable from './ZooLabTable'");
    expect(dispatcher).toContain("import { isZooTableLab } from './zooTableLab'");
    expect(dispatcher).toContain('isZooTableLab(props.labId)');
    expect(dispatcher).toContain('<ZooLabTable {...props} />');
    expect(dispatcher).toContain('isTitrationTableLab(props.labId)');
    expect(dispatcher).toContain('<TitrationLabTable {...props} />');
    expect(dispatcher).toContain('isCoolingTableLab(props.labId)');
    expect(dispatcher).toContain('<CoolingLabTable {...props} />');
    expect(dispatcher.split('isZooTableLab(props.labId)').length - 1).toBe(1);
    expect(dispatcher).toContain('function LabTableInner(props: ApparatusContract)');
  });
});
