import { describe, expect, it } from 'vitest';
import catalogJson from '@data/syllabus/chemistry/catalog.json';
import zoologyCatalogJson from '@data/syllabus/zoology/catalog.json';
import indexJson from '@/data/syllabusIndex.data.json';
import { SECTION_LABELS } from '@/content/copy';
import { hasApparatus } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import {
  ANION_IDS,
  ANION_LABELS,
  ANION_STATION_IDS,
  BIO_ASSIGNMENTS,
  BIO_MOLECULE_LABELS,
  BIO_SAMPLE_SLOT_IDS,
  BIO_SAMPLE_SLOTS,
  BIO_SPEC_XOR,
  BIO_STATION_IDS,
  BIO_VIVA_ORDER_XOR,
  BIO_VIVA_POOL,
  BIO_VIVA_XOR,
  CATION_GROUP_OF,
  CATION_IDS,
  CATION_LABELS,
  CATION_STATION_IDS,
  CATION_WALK_STATION_IDS,
  LEARN_BIO,
  LEARN_ORGANIC,
  LEARN_SALT,
  LEARN_URINE,
  ORGANIC_ANALYSIS_RUBRIC,
  ORGANIC_GROUP_IDS,
  ORGANIC_GROUP_LABELS,
  ORGANIC_SAMPLE_SLOTS,
  ORGANIC_SAMPLE_SLOT_IDS,
  ORGANIC_STATION_IDS,
  ORGANIC_STATION_LABELS,
  ORGANIC_VIVA_POOL,
  ORG_SPEC_XOR,
  ORG_VIVA_ORDER_XOR,
  ORG_VIVA_XOR,
  RACK_PALETTE_ADDITIONS,
  SALT_ANALYSIS_RUBRIC,
  SALT_DELAY_XOR,
  SALT_PALETTE,
  SALT_SPEC_XOR,
  SALT_STATION_IDS,
  SALT_VIVA_ORDER_XOR,
  SALT_VIVA_POOL,
  SALT_VIVA_XOR,
  SOLUBLE_PARTNERS,
  SOLUBLE_SALT_PAIRS,
  URINE_CONSTITUENT_IDS,
  URINE_CONSTITUENT_LABELS,
  URINE_PHYSICAL_OBSERVATIONS,
  URINE_STATION_IDS,
  URINE_SUBSETS,
  URN_SPEC_XOR,
  URN_VIVA_ORDER_XOR,
  URN_VIVA_POOL,
  URN_VIVA_XOR,
  ZOO_01_PRACTICE_RUBRIC,
  ZOO_01_RUBRIC_NOTE,
  ZOO_02_PRACTICE_RUBRIC,
  ZOO_02_RUBRIC_NOTE,
  anionHitRecorded,
  bioStationInferenceFor,
  bioStationObservationFor,
  buildOrganicReadinessChecklist,
  buildSaltReadinessChecklist,
  cationGroupHitRecorded,
  computeReactionDelayMs,
  confirmatoryFor,
  formulaChargeBalanced,
  formulaMatches,
  generateBioSpec,
  generateOrganicSpec,
  generateSaltSpec,
  generateUrineSpec,
  gradeOrganicAttempt,
  gradeSaltAttempt,
  gradeZoo01Attempt,
  gradeZoo02Attempt,
  ionCharges,
  isAnionConfirmedInference,
  isPositiveCationInference,
  isSolublePair,
  listTestTubeRackHexes,
  normalizeFormulaInput,
  organicStationInferenceFor,
  organicStationLabel,
  organicStationObservationFor,
  pickBioViva,
  pickOrganicViva,
  pickSaltViva,
  pickUrineViva,
  preliminaryAppearanceFor,
  saltFormula,
  saltName,
  saltVivaOptionOrder,
  stationInferenceFor,
  stationLabel,
  stationObservationFor,
  urineStationInferenceFor,
  urineStationObservationFor,
  vivaConclusionLeaksBio,
  vivaConclusionLeaksOrganic,
  vivaConclusionLeaksSalt,
  vivaConclusionLeaksUrine,
  type BioGradeInput,
  type BioSpec,
  type OrganicGradeInput,
  type OrganicGroupId,
  type OrganicSpec,
  type SaltGradeInput,
  type SaltSpec,
  type SaltVivaPoolPrompt,
  type StationLogRow,
  type UrineGradeInput,
  type UrineSpec,
} from '../engine';
import { mulberry32, pickOne } from '@/utils/seededRandom';
import {
  SALT_PRESET,
  TTR_PALETTE_HEXES,
  TEST_TUBE_RACK_PRESETS,
  getTestTubeRackPreset,
} from '../saltAnalysisPresets';
import { SALT_COACH_STEPS, SALT_DEMO_FRAMES } from '../saltAnalysisCoachSteps';
import {
  ORGANIC_COACH_STEPS,
  ORGANIC_CONCLUSIONS,
  ORGANIC_DEMO_FRAMES,
  ORGANIC_PRESET,
} from '../organicGroupsLab';
import {
  BIO_COACH_STEPS,
  BIO_CONCLUSIONS,
  BIO_DEMO_FRAMES,
  BIO_PRESET,
} from '../biomoleculeTestsLab';
import {
  URN_COACH_STEPS,
  URN_CONCLUSIONS,
  URN_DEMO_FRAMES,
  URINE_PRESET,
} from '../urineAnalysisLab';
import { getRackLabWiring } from '../rackLabWiring';
import {
  ANALYSIS_STAGE_LABELS,
  ANALYSIS_STAGE_ORDER,
  deriveAnalysisStage,
} from '../analysisStage';

/* -------------------------------------------------------------------------- */

const BLUE_CLASS_RE =
  /\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|accent|decoration)-(?:blue|sky|cyan|indigo|teal|slate|navy|violet|purple)(?:-\d+)?\b/;
const MALAYALAM_RE = /[\u0D00-\u0D7F]/;
const UNSEEDED_RANDOM = 'Math.' + 'random(';
const ALLOWED_ACTION_EVENTS = [
  'principle_confirmed',
  'setup_complete',
  'reading_recorded',
  'endpoint_reached',
  'focus_locked',
  'auto_demo_step',
  'reset',
];

/** Raw source text of every test-tube-rack module (no node:fs needed). */
const RAW_SOURCE = import.meta.glob('../*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

interface CatalogLab {
  id: string;
  subject: string;
  section: string;
  marks: number | null;
  status: string;
  apparatusId: string | null;
  title: string;
  shortDescription: string;
  aim: string;
  principleAndFormula: { summary: string; formulas: string[]; requiresPreGate?: boolean };
  imperfectionsSupported: string[];
  observationSchema: Array<{ key: string; label: string; unit: string; inputType: string }>;
  graphSchema: unknown;
  recordBlueprint: {
    aim?: string;
    apparatus: string[];
    principle?: string;
    formulas?: string[];
    diagramNote?: string;
    procedure: string[];
    tabularNote?: string;
    calculation?: string;
    result?: string;
  };
  vivaBank?: Array<{ id: string; difficulty: string; question: string; answer: string }>;
  faultDebugger?: Array<{ id: string; symptom: string; cause: string; fix: string }>;
  videoSlot?: unknown;
}

interface ChemistryCatalog {
  subject: string;
  version: string;
  sectionOrder: string[];
  rubric: {
    totalMarks: number;
    recordMarks: number | null;
    vivaMarks: number | null;
    preGateMarks: number | null;
    internalSplitStatus?: string;
    criteria: Array<{
      id: string;
      label: string;
      marks: number | null;
      verified: boolean;
      note?: string;
    }>;
  };
  labs: CatalogLab[];
}

interface IndexFile {
  subjects: Array<{ subject: string; labCount: number }>;
  labs: Array<{
    id: string;
    subject: string;
    status: string;
    marks: number | null;
    apparatusId: string | null;
  }>;
}

const chemistryCatalog = catalogJson as unknown as ChemistryCatalog;
const syllabusIndex = indexJson as unknown as IndexFile;

function catalogLab(id: string): CatalogLab {
  const lab = chemistryCatalog.labs.find((entry) => entry.id === id);
  if (!lab) throw new Error('missing lab ' + id);
  return lab;
}

function specFor(anion: string, cation: string): SaltSpec {
  const formula = saltFormula(anion, cation);
  return {
    anion: anion as SaltSpec['anion'],
    cation: cation as SaltSpec['cation'],
    formula,
    name: saltName(anion, cation),
    appearance: preliminaryAppearanceFor({ anion: anion as SaltSpec['anion'], cation: cation as SaltSpec['cation'] }),
  };
}

function perfectInput(spec: SaltSpec = LEARN_SALT): SaltGradeInput {
  return {
    vivaCorrect: true,
    vivaAnswered: true,
    preliminaryRecorded: true,
    anionSelection: ANION_LABELS[spec.anion],
    anionConfirmRecorded: true,
    anionInferenceMatches: true,
    cationWalkComplete: true,
    cationSelection: CATION_LABELS[spec.cation],
    cationConfirmRecorded: true,
    cationInferenceMatches: true,
    formulaInput: spec.formula,
  };
}

function emptyInput(): SaltGradeInput {
  return {
    vivaCorrect: false,
    vivaAnswered: false,
    preliminaryRecorded: false,
    anionSelection: null,
    anionConfirmRecorded: false,
    anionInferenceMatches: false,
    cationWalkComplete: false,
    cationSelection: null,
    cationConfirmRecorded: false,
    cationInferenceMatches: false,
    formulaInput: '',
  };
}

function poolPrompt(id: string): SaltVivaPoolPrompt {
  const found = SALT_VIVA_POOL.find((entry) => entry.id === id);
  if (!found) throw new Error('missing viva prompt ' + id);
  return found;
}

/** The pre-guard exam pick: one SALT_VIVA_XOR draw over the whole pool (the defect path). */
function preGuardExamPrompt(seed: number): SaltVivaPoolPrompt {
  const rng = mulberry32(((seed >>> 0) ^ SALT_VIVA_XOR) >>> 0);
  return pickOne(rng, SALT_VIVA_POOL);
}

function readinessById(spec: SaltSpec, input: SaltGradeInput): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const item of buildSaltReadinessChecklist(input, spec)) map[item.id] = item.passed;
  return map;
}

/* ================================ 1 ====================================== */

describe('1. Ion constants and XOR salts', () => {
  it('keeps four distinct non-zero XOR salts', () => {
    const salts = [SALT_SPEC_XOR, SALT_VIVA_XOR, SALT_VIVA_ORDER_XOR, SALT_DELAY_XOR];
    expect(new Set(salts).size).toBe(4);
    for (const salt of salts) {
      expect(Number.isInteger(salt)).toBe(true);
      expect(salt).toBeGreaterThan(0);
      expect(salt).toBeLessThanOrEqual(0xffffffff);
    }
    expect(SALT_SPEC_XOR).toBe(0x73616c74);
    expect(SALT_VIVA_XOR).toBe(0x73616c02);
    expect(SALT_VIVA_ORDER_XOR).toBe(0x73616c03);
    expect(SALT_DELAY_XOR).toBe(0x73616c06);
  });

  it('pins the 5 anions, 8 cations and their group membership', () => {
    expect(ANION_IDS).toEqual(['carbonate', 'acetate', 'chloride', 'nitrate', 'sulphate']);
    expect(CATION_IDS).toEqual([
      'ammonium',
      'lead',
      'copper',
      'aluminium',
      'zinc',
      'barium',
      'calcium',
      'magnesium',
    ]);
    expect(stationLabel('ttr-stn-nope')).toBe('');
    for (const anion of ANION_IDS) {
      expect(ANION_LABELS[anion].length).toBeGreaterThan(4);
    }
    for (const cation of CATION_IDS) {
      expect(CATION_LABELS[cation].length).toBeGreaterThan(4);
    }
    expect(CATION_GROUP_OF).toEqual({
      ammonium: 0,
      lead: 1,
      copper: 2,
      aluminium: 3,
      zinc: 4,
      barium: 5,
      calcium: 5,
      magnesium: 6,
    });
    for (const cation of CATION_IDS) {
      expect(CATION_GROUP_OF[cation]).toBeGreaterThanOrEqual(0);
      expect(CATION_GROUP_OF[cation]).toBeLessThanOrEqual(6);
    }
  });

  it('lists the station ids in bench order with unique catalog-verbatim labels', () => {
    expect(SALT_STATION_IDS).toHaveLength(15);
    expect(ANION_STATION_IDS).toHaveLength(6);
    expect(CATION_STATION_IDS).toHaveLength(8);
    expect(CATION_WALK_STATION_IDS).toHaveLength(7);
    const labels = SALT_STATION_IDS.map((id) => stationLabel(id));
    expect(new Set(labels).size).toBe(15);
    for (const label of labels) expect(label.length).toBeGreaterThan(3);
    expect(stationLabel('ttr-stn-dilute-hcl')).toBe('Dilute HCl');
    expect(stationLabel('ttr-stn-bacl2')).toBe('BaCl₂');
    expect(stationLabel('ttr-stn-agno3')).toBe('AgNO₃');
  });
});

/* ================================ 2 ====================================== */

describe('2. Water-soluble whitelist (the exclusion rule)', () => {
  it('keeps every SOLUBLE_PARTNERS row non-empty and the pair list at 29', () => {
    for (const anion of ANION_IDS) {
      expect(SOLUBLE_PARTNERS[anion].length).toBeGreaterThan(0);
    }
    expect(SOLUBLE_PARTNERS.carbonate).toEqual(['ammonium']);
    expect(SOLUBLE_PARTNERS.acetate).toHaveLength(8);
    expect(SOLUBLE_PARTNERS.chloride).toHaveLength(7);
    expect(SOLUBLE_PARTNERS.nitrate).toHaveLength(8);
    expect(SOLUBLE_PARTNERS.sulphate).toHaveLength(5);
    expect(SOLUBLE_SALT_PAIRS).toHaveLength(29);
    const keys = new Set(SOLUBLE_SALT_PAIRS.map((pair) => pair.anion + '|' + pair.cation));
    expect(keys.size).toBe(29);
  });

  it('rejects all 11 insoluble pairs and accepts every whitelist pair', () => {
    const excluded: Array<[string, string]> = [
      ['carbonate', 'lead'],
      ['carbonate', 'copper'],
      ['carbonate', 'aluminium'],
      ['carbonate', 'zinc'],
      ['carbonate', 'barium'],
      ['carbonate', 'calcium'],
      ['carbonate', 'magnesium'],
      ['chloride', 'lead'],
      ['sulphate', 'lead'],
      ['sulphate', 'barium'],
      ['sulphate', 'calcium'],
    ];
    expect(excluded).toHaveLength(11);
    for (const [anion, cation] of excluded) {
      expect(isSolublePair(anion, cation), anion + '+' + cation).toBe(false);
    }
    for (const pair of SOLUBLE_SALT_PAIRS) {
      expect(isSolublePair(pair.anion, pair.cation)).toBe(true);
    }
    expect(isSolublePair('bicarbonate', 'sodium')).toBe(false);
    expect(SOLUBLE_SALT_PAIRS.length + excluded.length).toBe(40);
  });
});

/* ================================ 3 ====================================== */

describe('3. Formula and name tables', () => {
  it('charge-balances all 29 formulas and keeps the 29 names unique', () => {
    const names = new Set<string>();
    for (const pair of SOLUBLE_SALT_PAIRS) {
      const formula = saltFormula(pair.anion, pair.cation);
      const name = saltName(pair.anion, pair.cation);
      expect(formula.length).toBeGreaterThan(3);
      expect(name.length).toBeGreaterThan(6);
      expect(formulaChargeBalanced(pair.anion, pair.cation), pair.anion + '+' + pair.cation).toBe(true);
      names.add(name);
    }
    expect(names.size).toBe(29);
    expect(saltFormula('sulphate', 'copper')).toBe('CuSO₄');
    expect(saltFormula('carbonate', 'ammonium')).toBe('(NH₄)₂CO₃');
    expect(saltFormula('sulphate', 'aluminium')).toBe('Al₂(SO₄)₃');
    expect(saltFormula('nitrate', 'lead')).toBe('Pb(NO₃)₂');
    expect(saltName('sulphate', 'copper')).toBe('Copper(II) sulphate');
    expect(saltFormula('carbonate', 'barium')).toBe('');
    expect(saltName('carbonate', 'barium')).toBe('');
    expect(formulaChargeBalanced('carbonate', 'barium')).toBe(false);
  });

  it('pins the ion charges and ionCharges helper', () => {
    expect(ionCharges('ammonium')).toBe(1);
    for (const ion of ['lead', 'copper', 'zinc', 'barium', 'calcium', 'magnesium']) {
      expect(ionCharges(ion)).toBe(2);
    }
    expect(ionCharges('aluminium')).toBe(3);
    expect(ionCharges('carbonate')).toBe(-2);
    expect(ionCharges('sulphate')).toBe(-2);
    for (const ion of ['acetate', 'chloride', 'nitrate']) expect(ionCharges(ion)).toBe(-1);
    expect(ionCharges('unobtainium')).toBe(0);
  });

  it('normalizes subscript and spacing aliases in formula input', () => {
    expect(normalizeFormulaInput(' Cu SO₄ ')).toBe('CuSO4');
    expect(normalizeFormulaInput('(NH₄)₂CO₃')).toBe('(NH4)2CO3');
    expect(normalizeFormulaInput('Al₂(SO₄)₃')).toBe('Al2(SO4)3');
    expect(formulaMatches('CuSO4', 'CuSO₄')).toBe(true);
    expect(formulaMatches('CuSO₄', 'CuSO₄')).toBe(true);
    expect(formulaMatches('Cu SO4', 'CuSO₄')).toBe(true);
    expect(formulaMatches(' (NH4)2CO3 ', '(NH₄)₂CO₃')).toBe(true);
    expect(formulaMatches('cuso4', 'CuSO₄')).toBe(false);
    expect(formulaMatches('Cu2SO4', 'CuSO₄')).toBe(false);
    expect(formulaMatches('', 'CuSO₄')).toBe(false);
    expect(formulaMatches('CuSO4', '')).toBe(false);
  });
});

/* ================================ 4 ====================================== */

describe('4. Station truth matrix', () => {
  it('pins every CuSO₄ station observation and inference (the guided benchmark)', () => {
    expect(LEARN_SALT).toEqual({
      anion: 'sulphate',
      cation: 'copper',
      formula: 'CuSO₄',
      name: 'Copper(II) sulphate',
      appearance: 'Pale-blue solid; odourless; soluble in water',
    });
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-preliminary')).toBe(
      'Pale-blue solid; odourless; soluble in water',
    );
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-dilute-hcl')).toBe('No visible change');
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-conc-h2so4')).toBe('No characteristic fumes');
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-bacl2')).toBe(
      'White precipitate, insoluble in dilute HCl',
    );
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-agno3')).toBe('No visible change');
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-lime-water')).toBe(
      'No gas to pass — lime water stays clear',
    );
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-anion-confirm')).toBe(
      'White precipitate with BaCl₂, insoluble in dilute HCl',
    );
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-zero-group')).toBe(
      'Pale-blue precipitate, no gas',
    );
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-group-1')).toBe('No precipitate');
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-group-2')).toBe('Black precipitate (CuS)');
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-group-3')).toBe('No precipitate');
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-group-4')).toBe('No precipitate');
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-group-5')).toBe('No precipitate');
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-group-6')).toBe('No precipitate');
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-cation-confirm')).toBe(
      'Deep blue solution with excess NH₄OH',
    );
    expect(stationInferenceFor(LEARN_SALT, 'ttr-stn-dilute-hcl')).toBe('No anion indicated');
    expect(stationInferenceFor(LEARN_SALT, 'ttr-stn-bacl2')).toBe('Sulphate may be present');
    expect(stationInferenceFor(LEARN_SALT, 'ttr-stn-anion-confirm')).toBe('Sulphate confirmed');
    expect(stationInferenceFor(LEARN_SALT, 'ttr-stn-zero-group')).toBe(
      'Ammonium absent — proceed to the group reagents',
    );
    expect(stationInferenceFor(LEARN_SALT, 'ttr-stn-group-1')).toBe(
      'No cation indicated by Group I',
    );
    expect(stationInferenceFor(LEARN_SALT, 'ttr-stn-group-2')).toBe('Copper may be present');
    expect(stationInferenceFor(LEARN_SALT, 'ttr-stn-cation-confirm')).toBe('Copper confirmed');
    expect(stationObservationFor(LEARN_SALT, 'ttr-stn-unknown')).toBe('');
  });

  it('spot-asserts the classic anion truths across the series', () => {
    const ammoniumCarbonate = specFor('carbonate', 'ammonium');
    expect(ammoniumCarbonate.appearance).toBe('White solid; faint sharp smell; soluble in water');
    expect(stationObservationFor(ammoniumCarbonate, 'ttr-stn-dilute-hcl')).toBe(
      'Brisk effervescence — colourless, odourless gas evolved',
    );
    expect(stationObservationFor(ammoniumCarbonate, 'ttr-stn-lime-water')).toBe(
      'Lime water turns milky',
    );
    expect(stationObservationFor(ammoniumCarbonate, 'ttr-stn-anion-confirm')).toBe(
      'Gas from dilute HCl turns lime water milky',
    );

    const ammoniumAcetate = specFor('acetate', 'ammonium');
    expect(stationObservationFor(ammoniumAcetate, 'ttr-stn-conc-h2so4')).toBe(
      'Characteristic vinegar-like smell on warming',
    );
    expect(stationObservationFor(ammoniumAcetate, 'ttr-stn-anion-confirm')).toBe(
      'Vinegar-like smell with conc. H₂SO₄ on warming',
    );

    const ammoniumChloride = specFor('chloride', 'ammonium');
    expect(stationObservationFor(ammoniumChloride, 'ttr-stn-conc-h2so4')).toBe(
      'Pungent colourless fumes; white fumes with a glass rod dipped in NH₄OH',
    );
    expect(stationObservationFor(ammoniumChloride, 'ttr-stn-agno3')).toBe(
      'Curdy white precipitate, soluble in NH₄OH',
    );
    expect(stationObservationFor(ammoniumChloride, 'ttr-stn-anion-confirm')).toBe(
      'Curdy white precipitate with AgNO₃, soluble in NH₄OH',
    );

    const leadNitrate = specFor('nitrate', 'lead');
    expect(stationObservationFor(leadNitrate, 'ttr-stn-conc-h2so4')).toBe(
      'Reddish-brown fumes on strong heating',
    );
    expect(stationObservationFor(leadNitrate, 'ttr-stn-anion-confirm')).toBe(
      'Reddish-brown fumes with conc. H₂SO₄ on strong heating; brown ring with fresh FeSO₄',
    );
  });

  it('spot-asserts the cation walk truths and the honest side-observations', () => {
    const ammoniumNitrate = specFor('nitrate', 'ammonium');
    expect(stationObservationFor(ammoniumNitrate, 'ttr-stn-zero-group')).toBe(
      'Pungent gas with a characteristic smell evolved',
    );
    expect(stationObservationFor(ammoniumNitrate, 'ttr-stn-cation-confirm')).toBe(
      'Pungent gas with a characteristic smell on warming with NaOH',
    );
    expect(stationInferenceFor(ammoniumNitrate, 'ttr-stn-zero-group')).toBe(
      'Ammonium may be present',
    );
    expect(stationInferenceFor(ammoniumNitrate, 'ttr-stn-cation-confirm')).toBe('Ammonium confirmed');

    const leadNitrate = specFor('nitrate', 'lead');
    expect(stationObservationFor(leadNitrate, 'ttr-stn-dilute-hcl')).toBe(
      'No effervescence; white precipitate with dilute HCl',
    );
    expect(stationObservationFor(leadNitrate, 'ttr-stn-group-1')).toBe('White precipitate (PbCl₂)');
    expect(stationObservationFor(leadNitrate, 'ttr-stn-cation-confirm')).toContain('needle crystals');
    expect(stationObservationFor(specFor('chloride', 'aluminium'), 'ttr-stn-group-3')).toBe(
      'White gelatinous precipitate (Al(OH)₃)',
    );
    expect(stationObservationFor(specFor('chloride', 'aluminium'), 'ttr-stn-cation-confirm')).toBe(
      'Gelatinous precipitate soluble in excess NaOH',
    );
    expect(stationObservationFor(specFor('sulphate', 'zinc'), 'ttr-stn-group-4')).toBe(
      'White precipitate (ZnS)',
    );
    expect(stationObservationFor(specFor('sulphate', 'zinc'), 'ttr-stn-cation-confirm')).toBe(
      'White precipitate soluble in dilute HCl',
    );

    const bariumChloride = specFor('chloride', 'barium');
    expect(stationObservationFor(bariumChloride, 'ttr-stn-conc-h2so4')).toContain(
      'white precipitate (BaSO₄)',
    );
    expect(stationObservationFor(bariumChloride, 'ttr-stn-group-5')).toBe(
      'White precipitate (BaCO₃)',
    );
    expect(stationObservationFor(bariumChloride, 'ttr-stn-cation-confirm')).toBe(
      'White precipitate with conc. H₂SO₄, insoluble in dilute HCl',
    );

    const calciumNitrate = specFor('nitrate', 'calcium');
    expect(stationObservationFor(calciumNitrate, 'ttr-stn-group-5')).toBe(
      'White precipitate (CaCO₃)',
    );
    expect(stationObservationFor(calciumNitrate, 'ttr-stn-cation-confirm')).toBe(
      'No precipitate with conc. H₂SO₄ (stays in solution)',
    );

    const magnesiumSulphate = specFor('sulphate', 'magnesium');
    expect(stationObservationFor(magnesiumSulphate, 'ttr-stn-group-6')).toBe(
      'White crystalline precipitate (MgNH₄PO₄)',
    );
    expect(stationObservationFor(magnesiumSulphate, 'ttr-stn-cation-confirm')).toContain(
      'Group VI reagent',
    );
  });

  it('maps the specific confirmatory tests to catalog-menu reagents', () => {
    expect(confirmatoryFor('carbonate')).toContain('lime water');
    expect(confirmatoryFor('acetate')).toContain('vinegar-like smell');
    expect(confirmatoryFor('chloride')).toContain('AgNO₃');
    expect(confirmatoryFor('nitrate')).toContain('brown ring');
    expect(confirmatoryFor('sulphate')).toContain('BaCl₂');
    expect(confirmatoryFor('ammonium')).toContain('NaOH');
    expect(confirmatoryFor('lead')).toContain('needle crystals');
    expect(confirmatoryFor('copper')).toContain('deep blue');
    expect(confirmatoryFor('aluminium')).toContain('excess NaOH');
    expect(confirmatoryFor('zinc')).toContain('dilute HCl');
    expect(confirmatoryFor('barium')).toContain('conc. H₂SO₄');
    expect(confirmatoryFor('calcium')).toContain('no precipitate');
    expect(confirmatoryFor('magnesium')).toContain('Group VI reagent');
    expect(confirmatoryFor('unknown')).toBe('');
  });

  it('derives anion and cation hits from the student’s own recorded rows', () => {
    const rows: StationLogRow[] = [
      { stationId: 'ttr-stn-dilute-hcl', observation: 'x', inference: 'Carbonate may be present' },
      { stationId: 'ttr-stn-anion-confirm', observation: 'x', inference: 'Carbonate confirmed' },
    ];
    expect(anionHitRecorded(rows)).toBe(true);
    expect(anionHitRecorded([])).toBe(false);
    expect(anionHitRecorded([{ stationId: 'ttr-stn-lime-water', observation: 'x', inference: 'Carbonate confirmed' }])).toBe(false);
    expect(isAnionConfirmedInference('Sulphate confirmed')).toBe(true);

    expect(isPositiveCationInference('Copper may be present')).toBe(true);
    expect(isPositiveCationInference('No cation indicated by Group I')).toBe(false);
    expect(cationGroupHitRecorded([{ stationId: 'ttr-stn-zero-group', observation: 'x', inference: 'Ammonium may be present' }])).toBe(true);
    expect(cationGroupHitRecorded([{ stationId: 'ttr-stn-group-1', observation: 'x', inference: 'No cation indicated by Group I' }])).toBe(false);
    // the latest row for a station wins (re-logging a negative clears an earlier positive)
    expect(
      cationGroupHitRecorded([
        { stationId: 'ttr-stn-group-1', observation: 'x', inference: 'Lead(II) may be present' },
        { stationId: 'ttr-stn-group-1', observation: 'y', inference: 'No cation indicated by Group I' },
      ]),
    ).toBe(false);
  });
});

/* ================================ 5 ====================================== */

describe('5. Seeding determinism and bounds', () => {
  it('is deterministic per seed and varies across seeds', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateSaltSpec(seed, 'exam')).toEqual(generateSaltSpec(seed, 'exam'));
    }
    const seen = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      seen.add(JSON.stringify(generateSaltSpec(seed, 'exam')));
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('never seeds a non-exam attempt outside the guided benchmark', () => {
    expect(generateSaltSpec(5, 'learn')).toEqual(LEARN_SALT);
    expect(generateSaltSpec(5, 'auto-demo')).toEqual(LEARN_SALT);
    expect(generateSaltSpec(0, 'learn')).toEqual(LEARN_SALT);
  });

  it('keeps every exam seed inside the 29-pair whitelist over 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateSaltSpec(seed, 'exam');
      expect(isSolublePair(spec.anion, spec.cation), 'seed ' + seed).toBe(true);
      expect(spec.formula).toBe(saltFormula(spec.anion, spec.cation));
      expect(spec.name).toBe(saltName(spec.anion, spec.cation));
      expect(spec.appearance.length).toBeGreaterThan(10);
      expect(Number.isFinite(seed)).toBe(true);
    }
  });

  it('covers every anion and every cation over 200 seeds', () => {
    const anions = new Set<string>();
    const cations = new Set<string>();
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateSaltSpec(seed, 'exam');
      anions.add(spec.anion);
      cations.add(spec.cation);
    }
    expect(anions.size).toBe(5);
    expect(cations.size).toBe(8);
  });
});

/* ================================ 6 ====================================== */

describe('6. Grading (honest marks: viva 2 only)', () => {
  it('awards 2/2 viva and 5/5 readiness for a perfect guided attempt', () => {
    const input = perfectInput();
    const breakdown = gradeSaltAttempt(input);
    expect(breakdown.maxTotal).toBe(2);
    expect(breakdown.earnedTotal).toBe(2);
    expect(breakdown.percentage).toBe(100);
    expect(breakdown.verdict).toBe('distinction');
    expect(breakdown.items).toHaveLength(1);
    expect(breakdown.items[0].id).toBe('viva');
    expect(SALT_ANALYSIS_RUBRIC).toHaveLength(1);
    expect(SALT_ANALYSIS_RUBRIC[0].maxMarks).toBe(2);
    const readiness = buildSaltReadinessChecklist(input, LEARN_SALT);
    expect(readiness.filter((item) => item.passed)).toHaveLength(5);
  });

  it('fails only the anion readiness item on a wrong anion selection', () => {
    const input: SaltGradeInput = {
      ...perfectInput(),
      anionSelection: ANION_LABELS.chloride,
    };
    const breakdown = gradeSaltAttempt(input);
    expect(breakdown.earnedTotal).toBe(2);
    const readiness = readinessById(LEARN_SALT, input);
    expect(readiness.anion).toBe(false);
    expect(readiness.preliminary).toBe(true);
    expect(readiness['cation-walk']).toBe(true);
    expect(readiness.cation).toBe(true);
    // formula still balances the student's OWN selections (Cu + chloride is not a soluble pair here)
    expect(readiness.formula).toBe(false);
  });

  it('keeps the formula item on the self-consistency rule for a wrong but balanced pair', () => {
    const input: SaltGradeInput = {
      ...perfectInput(),
      cationSelection: CATION_LABELS.zinc,
      formulaInput: 'ZnSO4',
    };
    const readiness = readinessById(LEARN_SALT, input);
    expect(readiness.cation).toBe(false);
    expect(readiness.formula).toBe(true);
    expect(gradeSaltAttempt(input).earnedTotal).toBe(2);
    // a mismatched formula for the student's own ions fails the formula item
    expect(readinessById(LEARN_SALT, { ...input, formulaInput: 'ZnSO3' }).formula).toBe(false);
    expect(readinessById(LEARN_SALT, { ...input, formulaInput: '' }).formula).toBe(false);
  });

  it('scores an empty attempt 0 / empty / NaN-free and never exceeds maxTotal', () => {
    const breakdown = gradeSaltAttempt(emptyInput());
    expect(breakdown.earnedTotal).toBe(0);
    expect(breakdown.maxTotal).toBe(2);
    expect(breakdown.verdict).toBe('empty');
    expect(Number.isNaN(breakdown.percentage)).toBe(false);
    expect(breakdown.percentage).toBe(0);
    expect(buildSaltReadinessChecklist(emptyInput(), LEARN_SALT).filter((item) => item.passed)).toHaveLength(0);
    for (const seed of [1, 7, 42, 999]) {
      const spec = generateSaltSpec(seed, 'exam');
      const result = gradeSaltAttempt({ ...perfectInput(spec), vivaCorrect: false, vivaAnswered: true });
      expect(result.earnedTotal).toBeLessThanOrEqual(result.maxTotal);
      expect(result.verdict).toBe('empty');
      expect(Number.isNaN(result.percentage)).toBe(false);
    }
  });
});

/* ================================ 7 ====================================== */

describe('7. Readiness checklist', () => {
  it('ships exactly the 5 pass/fail ids with details and zero marks attached', () => {
    const items = buildSaltReadinessChecklist(perfectInput(), LEARN_SALT);
    expect(items.map((item) => item.id)).toEqual([
      'preliminary',
      'anion',
      'cation-walk',
      'cation',
      'formula',
    ]);
    for (const item of items) {
      expect(typeof item.passed).toBe('boolean');
      expect(item.label.length).toBeGreaterThan(6);
      expect(item.detail.length).toBeGreaterThan(10);
      expect(Object.keys(item).sort()).toEqual(['detail', 'id', 'label', 'passed']);
    }
    const missingPreliminary = readinessById(LEARN_SALT, { ...perfectInput(), preliminaryRecorded: false });
    expect(missingPreliminary.preliminary).toBe(false);
    const shortWalk = readinessById(LEARN_SALT, { ...perfectInput(), cationWalkComplete: false });
    expect(shortWalk['cation-walk']).toBe(false);
    const badInference = readinessById(LEARN_SALT, { ...perfectInput(), cationInferenceMatches: false });
    expect(badInference.cation).toBe(false);
  });
});

/* ================================ 8 ====================================== */

describe('8. Viva pool, seeded pick and option shuffle', () => {
  it('ships four unique MCQs with correctIndex 0 in the pool', () => {
    expect(SALT_VIVA_POOL).toHaveLength(4);
    expect(SALT_VIVA_POOL.map((prompt) => prompt.id)).toEqual([
      'ttr-v1',
      'ttr-v2',
      'ttr-v3',
      'ttr-v4',
    ]);
    for (const prompt of SALT_VIVA_POOL) {
      expect(prompt.correctIndex).toBe(0);
      expect(prompt.options).toHaveLength(4);
      expect(new Set(prompt.options).size).toBe(4);
      expect(prompt.question.length).toBeGreaterThan(10);
      expect(prompt.explanation.length).toBeGreaterThan(20);
    }
    expect(new Set(SALT_VIVA_POOL.map((prompt) => prompt.question)).size).toBe(4);
  });

  it('shuffles options deterministically per seed and never fixes the position', () => {
    expect(saltVivaOptionOrder(123)).toEqual(saltVivaOptionOrder(123));
    const orders = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const order = saltVivaOptionOrder(seed);
      expect([...order].sort()).toEqual([0, 1, 2, 3]);
      orders.add(order.join(','));
    }
    expect(orders.size).toBeGreaterThan(1);

    const positions = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const prompt = pickSaltViva(seed, 'exam');
      expect(prompt).toEqual(pickSaltViva(seed, 'exam'));
      expect(prompt.options).toHaveLength(4);
      expect(new Set(prompt.options).size).toBe(4);
      expect(prompt.correctIndex).toBeGreaterThanOrEqual(0);
      expect(prompt.correctIndex).toBeLessThan(4);
      const source = SALT_VIVA_POOL.find((entry) => entry.id === prompt.id);
      expect(source).toBeDefined();
      expect(prompt.options[prompt.correctIndex]).toBe(source?.options[0]);
      positions.add(prompt.correctIndex);
    }
    expect(positions.size).toBeGreaterThan(1);
  });

  it('pins guided and Watch How to v4 and the exam pick to the pool', () => {
    expect(pickSaltViva(11, 'learn').id).toBe('ttr-v4');
    expect(pickSaltViva(11, 'auto-demo').id).toBe('ttr-v4');
    const picked = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) picked.add(pickSaltViva(seed, 'exam').id);
    expect(picked.size).toBeGreaterThan(1);
    for (const id of picked) {
      expect(['ttr-v1', 'ttr-v2', 'ttr-v3', 'ttr-v4']).toContain(id);
    }
    // the conclusion guard narrows the pick space but every prompt is still reached over 40 seeds
    expect([...picked].sort()).toEqual(['ttr-v1', 'ttr-v2', 'ttr-v3', 'ttr-v4']);
  });

  it('tags each pool prompt with a data-only conclusion (v1 pure method, v2/v3 carbonate, v4 ZnSO₄)', () => {
    expect(SALT_VIVA_POOL.map((prompt) => prompt.conclusion)).toEqual([
      null,
      { kind: 'anion', value: 'carbonate' },
      { kind: 'anion', value: 'carbonate' },
      { kind: 'formula', value: 'ZnSO₄' },
    ]);
    // the tags describe conclusions the authored options already state (no text re-authoring)
    expect(poolPrompt('ttr-v2').options[0]).toBe('carbonate');
    expect(poolPrompt('ttr-v3').options[0]).toBe('carbonate');
    expect(poolPrompt('ttr-v4').options[0]).toBe('ZnSO₄');
    // the rendered prompt shape stays conclusion-free (no extra field reaches the DOM)
    for (const seed of [1, 2, 12]) {
      const prompt = pickSaltViva(seed, 'exam');
      expect(Object.keys(prompt).sort()).toEqual([
        'correctIndex',
        'explanation',
        'id',
        'options',
        'question',
      ]);
    }
    expect(vivaConclusionLeaksSalt({ conclusion: null }, { anion: 'carbonate', formula: '(NH₄)₂CO₃' })).toBe(false);
    expect(
      vivaConclusionLeaksSalt({ conclusion: { kind: 'anion', value: 'carbonate' } }, { anion: 'carbonate', formula: '(NH₄)₂CO₃' }),
    ).toBe(true);
    expect(
      vivaConclusionLeaksSalt({ conclusion: { kind: 'anion', value: 'carbonate' } }, { anion: 'sulphate', formula: 'ZnSO₄' }),
    ).toBe(false);
    expect(
      vivaConclusionLeaksSalt({ conclusion: { kind: 'formula', value: 'ZnSO₄' } }, { anion: 'sulphate', formula: 'ZnSO₄' }),
    ).toBe(true);
    expect(
      vivaConclusionLeaksSalt({ conclusion: { kind: 'formula', value: 'ZnSO₄' } }, { anion: 'sulphate', formula: 'CuSO₄' }),
    ).toBe(false);
  });

  it('reproduces the pre-guard leak: 23 of 200 seeds drew a coincident prompt', () => {
    const coincident: number[] = [];
    const carbonateCoincident: number[] = [];
    const zincSulphateCoincident: number[] = [];
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateSaltSpec(seed, 'exam');
      const pre = preGuardExamPrompt(seed);
      if (!vivaConclusionLeaksSalt(pre, spec)) continue;
      coincident.push(seed);
      if (spec.anion === 'carbonate') carbonateCoincident.push(seed);
      if (spec.formula === 'ZnSO₄') zincSulphateCoincident.push(seed);
    }
    expect(coincident).toHaveLength(23);
    expect(carbonateCoincident.length).toBe(19);
    expect(zincSulphateCoincident.length).toBe(4);
    // pinned reproductions: seed 2 is ammonium carbonate and pre-guard asked ttr-v3
    // ("BaCl₂ gives a white precipitate that dissolves in dilute HCl. The anion is carbonate");
    // seed 12 is ZnSO₄ and pre-guard asked ttr-v4 (answer: "The salt is ZnSO₄").
    expect(generateSaltSpec(2, 'exam').anion).toBe('carbonate');
    expect(generateSaltSpec(2, 'exam').cation).toBe('ammonium');
    expect(preGuardExamPrompt(2).id).toBe('ttr-v3');
    expect(generateSaltSpec(4, 'exam').anion).toBe('carbonate');
    expect(preGuardExamPrompt(4).id).toBe('ttr-v2');
    expect(generateSaltSpec(12, 'exam').formula).toBe('ZnSO₄');
    expect(preGuardExamPrompt(12).id).toBe('ttr-v4');
    expect(generateSaltSpec(79, 'exam').formula).toBe('ZnSO₄');
    expect(preGuardExamPrompt(79).id).toBe('ttr-v4');
    // every pre-guard coincident seed is now resolved by the guard
    for (const seed of coincident) {
      const spec = generateSaltSpec(seed, 'exam');
      const prompt = pickSaltViva(seed, 'exam');
      expect(vivaConclusionLeaksSalt(poolPrompt(prompt.id), spec), 'seed ' + seed).toBe(false);
    }
  });

  it('never lets the exam viva hand over the seeded salt identity over 200 seeds', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateSaltSpec(seed, 'exam');
      const prompt = pickSaltViva(seed, 'exam');
      const source = poolPrompt(prompt.id);
      expect(vivaConclusionLeaksSalt(source, spec), 'seed ' + seed + ' -> ' + prompt.id).toBe(false);
      if (spec.anion === 'carbonate') {
        expect(['ttr-v2', 'ttr-v3'], 'seed ' + seed).not.toContain(prompt.id);
      }
      if (spec.formula === 'ZnSO₄') {
        expect(prompt.id, 'seed ' + seed).not.toBe('ttr-v4');
      }
    }
    // the SALT_VIVA_XOR stream itself is untouched: non-coincident seeds keep their pre-guard prompt
    expect(pickSaltViva(1, 'exam').id).toBe('ttr-v3');
    expect(preGuardExamPrompt(1).id).toBe('ttr-v3');
    expect(pickSaltViva(3, 'exam').id).toBe('ttr-v2');
    expect(preGuardExamPrompt(3).id).toBe('ttr-v2');
    // and the coincident seeds land on the next legal prompt from the same single draw
    expect(pickSaltViva(2, 'exam').id).toBe('ttr-v4');
    expect(pickSaltViva(4, 'exam').id).toBe('ttr-v1');
    expect(pickSaltViva(12, 'exam').id).toBe('ttr-v3');
    expect(pickSaltViva(79, 'exam').id).toBe('ttr-v3');
    // option shuffle is untouched by the guard and the replay is deterministic
    for (const seed of [2, 4, 9, 12, 37, 42, 79, 999, 77777]) {
      const prompt = pickSaltViva(seed, 'exam');
      expect(prompt).toEqual(pickSaltViva(seed, 'exam'));
      expect(prompt.options).toEqual(
        saltVivaOptionOrder(seed).map((index) => poolPrompt(prompt.id).options[index] ?? ''),
      );
      expect(prompt.options[prompt.correctIndex]).toBe(poolPrompt(prompt.id).options[0]);
    }
  });

  it('keeps at least two eligible prompts for every seed (v1 is never excluded)', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateSaltSpec(seed, 'exam');
      const eligible = SALT_VIVA_POOL.filter((prompt) => !vivaConclusionLeaksSalt(prompt, spec));
      expect(eligible.length, 'seed ' + seed).toBeGreaterThanOrEqual(2);
      expect(eligible.map((prompt) => prompt.id)).toContain('ttr-v1');
    }
    expect(
      SALT_VIVA_POOL.filter((prompt) =>
        !vivaConclusionLeaksSalt(prompt, { anion: 'carbonate', formula: '(NH₄)₂CO₃' }),
      ).map((prompt) => prompt.id),
    ).toEqual(['ttr-v1', 'ttr-v4']);
    expect(
      SALT_VIVA_POOL.filter((prompt) =>
        !vivaConclusionLeaksSalt(prompt, { anion: 'sulphate', formula: 'ZnSO₄' }),
      ).map((prompt) => prompt.id),
    ).toEqual(['ttr-v1', 'ttr-v2', 'ttr-v3']);
  });

  it('still reaches every prompt in exam mode for the seeds where it is legal', () => {
    const picked = new Set<string>();
    const carbonatePicks = new Set<string>();
    const zincSulphatePicks = new Set<string>();
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateSaltSpec(seed, 'exam');
      const id = pickSaltViva(seed, 'exam').id;
      picked.add(id);
      if (spec.anion === 'carbonate') carbonatePicks.add(id);
      if (spec.formula === 'ZnSO₄') zincSulphatePicks.add(id);
    }
    expect([...picked].sort()).toEqual(['ttr-v1', 'ttr-v2', 'ttr-v3', 'ttr-v4']);
    expect([...carbonatePicks].sort()).toEqual(['ttr-v1', 'ttr-v4']);
    expect([...zincSulphatePicks].sort()).toEqual(['ttr-v1', 'ttr-v2', 'ttr-v3']);
  });
});

/* ================================ 9 ====================================== */

describe('9. Mess-up stream (dormant)', () => {
  it('returns 0 when OFF and a bounded 300-900 ms delay when enabled', () => {
    for (const seed of [0, 1, 42, 999, 77777]) {
      expect(computeReactionDelayMs(seed, false)).toBe(0);
    }
    for (let seed = 1; seed <= 40; seed += 1) {
      const delay = computeReactionDelayMs(seed, true);
      expect(delay).toBeGreaterThanOrEqual(300);
      expect(delay).toBeLessThanOrEqual(900);
      expect(delay).toBeGreaterThan(0);
      expect(computeReactionDelayMs(seed, true)).toBe(delay);
      expect(Number.isInteger(delay)).toBe(true);
    }
  });
});

/* ================================ 10 ===================================== */

describe('10. Presets parity, coach steps and demo frames', () => {
  it('resolves the che-04 preset and falls back safely for unknown ids', () => {
    expect(getTestTubeRackPreset('che-04-salt-analysis')).toBe(SALT_PRESET);
    expect(getTestTubeRackPreset('che-unknown')).toBe(SALT_PRESET);
    expect(TEST_TUBE_RACK_PRESETS['che-04-salt-analysis']).toBe(SALT_PRESET);
    expect(SALT_PRESET.labId).toBe('che-04-salt-analysis');
    expect(SALT_PRESET.vivaPoolId).toBe('salt');
    expect(SALT_PRESET.submitLabel).toBe('Submit Attempt & Grade (2 Verified Marks)');
    expect(SALT_PRESET.ui.saltBottleLabel).toBe('Given salt');
    expect(SALT_PRESET.ui.stageRailLabels).toEqual(['Salt', 'Anion', 'Cation', 'Report']);
  });

  it('matches the catalog observation keys and labels verbatim', () => {
    const lab = catalogLab('che-04-salt-analysis');
    expect(SALT_PRESET.observationKeys).toEqual(lab.observationSchema.map((col) => col.key));
    expect(SALT_PRESET.observationKeys).toEqual(['test', 'observation', 'inference']);
    const schemaLabels: Record<string, string> = {};
    for (const col of lab.observationSchema) schemaLabels[col.key] = col.label;
    expect(schemaLabels).toEqual({
      test: 'Test / experiment',
      observation: 'Observation',
      inference: 'Inference',
    });
  });

  it('ships 15 stations with complete neutral menus covering every salted truth', () => {
    expect(SALT_PRESET.stations).toHaveLength(15);
    expect(SALT_PRESET.stations.map((station) => station.id)).toEqual([...SALT_STATION_IDS]);
    for (const station of SALT_PRESET.stations) {
      expect(station.examNeutral).toBe(true);
      expect(station.label.length).toBeGreaterThan(3);
      expect(station.hint.length).toBeGreaterThan(15);
      expect(station.observationOptions.length).toBeGreaterThan(0);
      expect(station.inferenceOptions.length).toBeGreaterThan(0);
      expect(new Set(station.observationOptions).size).toBe(station.observationOptions.length);
      expect(new Set(station.inferenceOptions).size).toBe(station.inferenceOptions.length);
      // fixed-order constants: identical across repeated reads
      expect(JSON.stringify(station.observationOptions)).toBe(
        JSON.stringify(buildExpectedMenu(station.id, 'observation')),
      );
      expect(JSON.stringify(station.inferenceOptions)).toBe(
        JSON.stringify(buildExpectedMenu(station.id, 'inference')),
      );
    }
    for (const pair of SOLUBLE_SALT_PAIRS) {
      const spec = specFor(pair.anion, pair.cation);
      for (const station of SALT_PRESET.stations) {
        expect(station.observationOptions, station.id + ' obs ' + pair.anion + '+' + pair.cation).toContain(
          stationObservationFor(spec, station.id),
        );
        expect(station.inferenceOptions, station.id + ' inf ' + pair.anion + '+' + pair.cation).toContain(
          stationInferenceFor(spec, station.id),
        );
      }
    }
    // every catalog reagent name appears in a station label
    for (const name of ['Dilute HCl', 'Conc. H₂SO₄', 'BaCl₂', 'AgNO₃', 'Lime water', '(NH₄)₂HPO₄']) {
      expect(SALT_PRESET.stations.some((station) => station.label.includes(name)), name).toBe(true);
    }
  });

  it('ships neutral conclusion menus + exam-safe formula copy', () => {
    expect(SALT_PRESET.conclusionAnion.id).toBe('ttr-conclusion-anion');
    expect(SALT_PRESET.conclusionCation.id).toBe('ttr-conclusion-cation');
    expect(SALT_PRESET.conclusionAnion.options[0]).toBe('Not identified yet');
    expect(SALT_PRESET.conclusionAnion.options).toHaveLength(6);
    expect(SALT_PRESET.conclusionCation.options).toHaveLength(9);
    for (const anion of ANION_IDS) {
      expect(SALT_PRESET.conclusionAnion.options).toContain(ANION_LABELS[anion]);
    }
    for (const cation of CATION_IDS) {
      expect(SALT_PRESET.conclusionCation.options).toContain(CATION_LABELS[cation]);
    }
    expect(SALT_PRESET.formulaInput.placeholder).toBe('e.g. ZnSO4');
    expect(SALT_PRESET.formulaInput.examPlaceholder.length).toBeGreaterThan(4);
    expect(SALT_PRESET.formulaInput.examPlaceholder).not.toContain('ZnSO4');
  });

  it('ships 7 plain-string Chayakada coach steps with valid targets and closed vocabulary', () => {
    expect(SALT_PRESET.coachSteps).toHaveLength(7);
    expect(SALT_PRESET.coachSteps).toBe(SALT_COACH_STEPS);
    const steps = SALT_PRESET.coachSteps;
    expect(new Set(steps.map((step) => step.id)).size).toBe(7);
    expect(steps.map((step) => step.id)).toEqual([
      'ttr-preliminary',
      'ttr-anion-hcl',
      'ttr-anion-series',
      'ttr-anion-confirm',
      'ttr-cation-walk',
      'ttr-cation-confirm',
      'ttr-conclude',
    ]);
    const validTargets = new Set([
      'ttr-solution-btn',
      ...SALT_STATION_IDS,
      'ttr-conclusion-formula',
    ]);
    for (const step of steps) {
      expect(typeof step.text).toBe('string');
      expect(step.targetId).toBeDefined();
      expect(validTargets.has(step.targetId ?? ''), step.id + ' -> ' + step.targetId).toBe(true);
      const completion = step.completion ?? { type: 'manual' };
      expect(['action', 'readings', 'manual']).toContain(completion.type);
      if (completion.type === 'action') {
        expect(ALLOWED_ACTION_EVENTS).toContain(completion.event);
      }
      if (completion.type === 'readings') {
        expect(completion.count).toBeGreaterThan(0);
      }
    }
    expect(steps[0].completion).toEqual({ type: 'action', event: 'setup_complete' });
    expect(steps[6].completion).toEqual({ type: 'manual' });
    expect(steps[1].mistakes).toBeDefined();
    expect(typeof steps[1].mistakes?.wrong_reading).toBe('string');
    for (const step of steps) {
      expect(MALAYALAM_RE.test(String(step.text))).toBe(false);
    }
  });

  it('ships 6 demo frames without a Step prefix and a consistent CuSO₄ story', () => {
    expect(SALT_PRESET.demoFrames).toHaveLength(6);
    expect(SALT_PRESET.demoFrames).toBe(SALT_DEMO_FRAMES);
    expect(new Set(SALT_DEMO_FRAMES.map((frame) => frame.id)).size).toBe(6);
    for (const frame of SALT_DEMO_FRAMES) {
      expect(frame.caption.startsWith('Step ')).toBe(false);
      expect(frame.caption.length).toBeGreaterThan(30);
      expect(SALT_STATION_IDS).toContain(frame.stationId);
      expect(frame.loggedRows.length).toBeGreaterThan(0);
      for (const row of frame.loggedRows) {
        expect(row.observation).toBe(stationObservationFor(LEARN_SALT, row.stationId));
        expect(row.inference).toBe(stationInferenceFor(LEARN_SALT, row.stationId));
      }
    }
    expect(SALT_DEMO_FRAMES.every((frame) => frame.solutionReady)).toBe(true);
    expect(SALT_DEMO_FRAMES[5].loggedRows.some((row) => row.stationId === 'ttr-stn-cation-confirm')).toBe(true);
  });

  it('derives the 4 analysis stages from apparatus state only and keeps labels exam-safe', () => {
    expect(ANALYSIS_STAGE_ORDER).toEqual(['preliminary', 'anion', 'cation', 'conclude']);
    expect(ANALYSIS_STAGE_LABELS).toEqual({
      preliminary: 'Salt',
      anion: 'Anion',
      cation: 'Cation',
      conclude: 'Report',
    });
    expect(deriveAnalysisStage({ solutionPrepared: false, anionConfirmRecorded: false, cationConfirmRecorded: false })).toBe('preliminary');
    expect(deriveAnalysisStage({ solutionPrepared: true, anionConfirmRecorded: false, cationConfirmRecorded: false })).toBe('anion');
    expect(deriveAnalysisStage({ solutionPrepared: true, anionConfirmRecorded: true, cationConfirmRecorded: false })).toBe('cation');
    expect(deriveAnalysisStage({ solutionPrepared: true, anionConfirmRecorded: true, cationConfirmRecorded: true })).toBe('conclude');
    for (const key of ANALYSIS_STAGE_ORDER) {
      expect(ANION_LABELS.carbonate).not.toContain(ANALYSIS_STAGE_LABELS[key]);
    }
  });

  it('keeps min-h-11 on the form rows from day one', () => {
    const formSource = Object.entries(RAW_SOURCE).find(([path]) => path.endsWith('AnalysisForm.tsx'))?.[1] ?? '';
    expect(formSource.length).toBeGreaterThan(500);
    expect(formSource).toContain('min-h-11');
    expect(formSource).toContain('data-ttr-observation-menu');
    expect(formSource).toContain('data-ttr-inference-menu');
    expect(formSource).toContain('data-ttr-option-set');
    expect(formSource).toContain('ttr-log-btn');
    expect(formSource).toContain('ttr-readiness');
    expect(formSource).toContain('ttr-viva');
    expect(formSource).toContain('ttr-submit-btn');
    expect(formSource).toContain('ttr-conclusion-formula');
  });
});

/* ================================ 11 ===================================== */

describe('11. Catalog, index and zero-blue/raw-source audit', () => {
  it('flips che-04 live with honest marks: null and a registered apparatus', () => {
    const lab = catalogLab('che-04-salt-analysis');
    expect(lab.status).toBe('live');
    expect(lab.marks).toBeNull();
    expect(lab.section).toBe('qualitative');
    expect(lab.apparatusId).toBe('app-lab-table');
    expect(hasApparatus('app-lab-table')).toBe(true);
    expect(lab.imperfectionsSupported).toEqual(['reactionDelay']);
    expect(lab.observationSchema).toEqual([
      { key: 'test', label: 'Test / experiment', unit: '', inputType: 'text' },
      { key: 'observation', label: 'Observation', unit: '', inputType: 'text' },
      { key: 'inference', label: 'Inference', unit: '', inputType: 'text' },
    ]);
    expect(lab.graphSchema).toBeNull();
    expect(Object.keys(lab)).toHaveLength(17);
  });

  it('keeps the chemistry rubric, section order and version byte-identical', () => {
    const rubric = chemistryCatalog.rubric;
    expect(rubric.totalMarks).toBe(40);
    expect(rubric.recordMarks).toBe(4);
    expect(rubric.vivaMarks).toBe(2);
    expect(rubric.preGateMarks).toBe(3);
    expect(rubric.internalSplitStatus).toBe('pending_official_circular_verification');
    const qualitative = rubric.criteria.find((criterion) => criterion.id === 'qualitative');
    expect(qualitative?.marks).toBeNull();
    expect(qualitative?.verified).toBe(false);
    expect(chemistryCatalog.sectionOrder).toEqual(['quantitative', 'qualitative', 'organic']);
    expect(chemistryCatalog.version).toBe('1.0.0');
  });

  it('completes vivaBank, faultDebugger, videoSlot and recordBlueprint for che-04', () => {
    const lab = catalogLab('che-04-salt-analysis');
    expect(lab.vivaBank).toHaveLength(4);
    expect(lab.vivaBank?.map((item) => item.id)).toEqual([
      'che-04-v1',
      'che-04-v2',
      'che-04-v3',
      'che-04-v4',
    ]);
    expect(lab.vivaBank?.map((item) => item.difficulty)).toEqual(['easy', 'easy', 'medium', 'hard']);
    for (const item of lab.vivaBank ?? []) {
      expect(item.question.length).toBeGreaterThan(10);
      expect(item.answer.length).toBeGreaterThan(20);
    }
    expect(lab.faultDebugger).toHaveLength(3);
    expect(lab.faultDebugger?.map((item) => item.id)).toEqual([
      'che-04-f1',
      'che-04-f2',
      'che-04-f3',
    ]);
    for (const item of lab.faultDebugger ?? []) {
      expect(item.symptom.length).toBeGreaterThan(10);
      expect(item.cause.length).toBeGreaterThan(10);
      expect(item.fix.length).toBeGreaterThan(10);
    }
    expect(lab.videoSlot).toBeNull();

    const blueprint = lab.recordBlueprint;
    expect(blueprint.aim).toBe(lab.aim);
    expect(blueprint.principle).toBe(lab.principleAndFormula.summary);
    expect(blueprint.formulas).toEqual(lab.principleAndFormula.formulas);
    expect(blueprint.diagramNote?.length).toBeGreaterThan(40);
    expect(blueprint.tabularNote).toContain('Tabulate every test / experiment');
    expect(blueprint.calculation).toContain('Al₂(SO₄)₃');
    expect(blueprint.result).toContain('The given salt is');
  });

  it('keeps che-04 apparatus/procedure byte-identical (plus the sanctioned FeSO₄ completion, the fresh-pinch clarifier and the typo fix)', () => {
    const lab = catalogLab('che-04-salt-analysis');
    expect(lab.recordBlueprint.apparatus).toEqual([
      'Test tubes, test tube stand and test tube holder',
      'Given water-soluble salt and distilled water',
      'Dilute HCl, conc. H₂SO₄, NaOH, NH₄OH, NH₄Cl and group reagents',
      'Burner, glass rod, watch glass and filter paper',
      'Fresh FeSO₄ solution for the nitrate brown-ring confirmatory test',
    ]);
    expect(lab.recordBlueprint.procedure).toEqual([
      'Note the colour, smell and solubility of the given salt in water; prepare a clear aqueous solution.',
      'Carry out the preliminary tests and systematic anion tests with dilute HCl, conc. H₂SO₄, BaCl₂, AgNO₃ and lime water as appropriate — dilute HCl goes on a fresh pinch of the salt, not on the dissolved solution; confirm the anion with a specific test.',
      'Test the aqueous solution with group reagents from Group I to Group VI, one by one, and record the precipitate or colour change in each case.',
      'Perform the confirmatory test for the cation indicated by the group analysis and confirm it with the anion.',
      'Write the inferences in tabular form and deduce the chemical formula and name of the salt with balanced charges.',
    ]);
    expect(lab.principleAndFormula.formulas[1]).toContain('MgSO₄ / (NH₄)₂HPO₄ (VI)');
    expect(lab.principleAndFormula.formulas[1]).not.toContain('NH₄₂HPO₄');
    expect(lab.principleAndFormula.requiresPreGate).toBeUndefined();
  });

  it('completes che-05 to a 17-key live row while chemistry live reaches 5', () => {
    const che05 = catalogLab('che-05-organic-functional-groups');
    expect(che05.status).toBe('live');
    expect(che05.marks).toBeNull();
    expect(Object.keys(che05)).toHaveLength(17);
    expect(che05.observationSchema.map((col) => col.key)).toEqual([
      'sample',
      'test',
      'reagent',
      'observation',
      'inference',
    ]);
    expect(che05.vivaBank).toHaveLength(4);
    expect(che05.faultDebugger).toHaveLength(3);
    expect(chemistryCatalog.labs).toHaveLength(5);
    for (const id of [
      'che-01-kmno4-oxalic-titration',
      'che-02-acidimetry-titration',
      'che-03-alkalimetry-titration',
    ]) {
      expect(catalogLab(id).status).toBe('live');
    }
    expect(syllabusIndex.labs.find((row) => row.id === 'che-04-salt-analysis')?.status).toBe('live');
    expect(syllabusIndex.labs.find((row) => row.id === 'che-05-organic-functional-groups')?.status).toBe('live');
    expect(syllabusIndex.subjects.find((entry) => entry.subject === 'chemistry')?.labCount).toBe(5);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'chemistry' && entry.status === 'live'),
    ).toHaveLength(5);
  });

  it('keeps the che-04 catalog object free of Malayalam Unicode', () => {
    const lab = catalogLab('che-04-salt-analysis');
    expect(MALAYALAM_RE.test(JSON.stringify(lab))).toBe(false);
  });

  it('uses only non-blue six-digit hex literals in the palette and engine list', () => {
    const engineHexes = listTestTubeRackHexes();
    expect(engineHexes.length).toBeGreaterThan(20);
    for (const hex of engineHexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex), hex).toBe(false);
    }
    expect(engineHexes).toContain('#1A1412');
    expect(engineHexes).toContain('#E09F1F');
    expect(TTR_PALETTE_HEXES.length).toBe(engineHexes.length);
    for (const hex of TTR_PALETTE_HEXES) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    for (const hex of Object.values(SALT_PALETTE)) {
      expect(isBlueDominantHex(hex), hex).toBe(false);
    }
  });

  it('keeps every rig module free of blue utilities, external URLs, Malayalam, governance refs and unseeded randomness', () => {
    const files = Object.entries(RAW_SOURCE);
    expect(files.length).toBeGreaterThanOrEqual(8);
    for (const suffix of [
      'engine.ts',
      'saltAnalysisPresets.ts',
      'saltAnalysisCoachSteps.ts',
      'analysisStage.ts',
      'TestTubeRack.tsx',
      'TestTubeRackSvg.tsx',
      'AnalysisForm.tsx',
      'index.ts',
    ]) {
      expect(
        Object.keys(RAW_SOURCE).some((path) => path.endsWith(suffix)),
        suffix,
      ).toBe(true);
    }
    const privateGovernanceRe = new RegExp('\\b(?:' + 'DEC' + '-\\d+|' + 'TASK' + '-\\d+|' + 'com' + 'ms' + '\\/)');
    const privateFilesRe = new RegExp(
      'AGEN' + 'TS\\.md|opencode\\.json' + 'c|\\.open' + 'code|scri' + 'pts\\/',
    );
    for (const [path, content] of files) {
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
    for (const [path, content] of files) {
      expect(content.includes('roast' + 'Tier'), path).toBe(false);
    }
  });
});

/** Recomputes the expected fixed-order menu from the 29-pair union (seed-independent by construction). */
function buildExpectedMenu(stationId: string, kind: 'observation' | 'inference'): string[] {
  const options: string[] = [];
  for (const pair of SOLUBLE_SALT_PAIRS) {
    const spec = specFor(pair.anion, pair.cation);
    const value = kind === 'observation' ? stationObservationFor(spec, stationId) : stationInferenceFor(spec, stationId);
    if (value && !options.includes(value)) options.push(value);
  }
  return options;
}

/* ================================ 12 ===================================== */

describe('12. Preset XOR salts', () => {
  it('keeps the nine preset salts distinct, non-zero and disjoint from the salt salts', () => {
    const saltSalts = [SALT_SPEC_XOR, SALT_VIVA_XOR, SALT_VIVA_ORDER_XOR, SALT_DELAY_XOR];
    const presetSalts = [
      ORG_SPEC_XOR,
      ORG_VIVA_XOR,
      ORG_VIVA_ORDER_XOR,
      BIO_SPEC_XOR,
      BIO_VIVA_XOR,
      BIO_VIVA_ORDER_XOR,
      URN_SPEC_XOR,
      URN_VIVA_XOR,
      URN_VIVA_ORDER_XOR,
    ];
    expect(presetSalts).toHaveLength(9);
    expect(new Set(presetSalts).size).toBe(9);
    for (const salt of presetSalts) {
      expect(salt).toBeGreaterThan(0);
      expect(saltSalts).not.toContain(salt);
    }
  });
});

/* ================================ 13 ===================================== */

function organicPermutationKey(spec: OrganicSpec): string {
  return ORGANIC_SAMPLE_SLOT_IDS.map((slot) => spec.assignment[slot]).join('>');
}

/** All 5! = 120 assignments of the five groups to the five sample slots. */
function allOrganicSpecs(): OrganicSpec[] {
  const specs: OrganicSpec[] = [];
  const permute = (rest: readonly OrganicGroupId[], prefix: readonly OrganicGroupId[]): void => {
    if (rest.length === 0) {
      const assignment: Record<string, OrganicGroupId> = {};
      ORGANIC_SAMPLE_SLOT_IDS.forEach((slot, index) => {
        assignment[slot] = prefix[index];
      });
      specs.push({ assignment });
      return;
    }
    rest.forEach((group, index) => {
      permute([...rest.slice(0, index), ...rest.slice(index + 1)], [...prefix, group]);
    });
  };
  permute([...ORGANIC_GROUP_IDS], []);
  return specs;
}

describe('13. Organic seeding', () => {
  it('is deterministic per seed and varies across seeds', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateOrganicSpec(seed, 'exam')).toEqual(generateOrganicSpec(seed, 'exam'));
    }
    const distinct = new Set(
      [1, 42, 999, 77777].map((seed) => organicPermutationKey(generateOrganicSpec(seed, 'exam'))),
    );
    expect(distinct.size).toBeGreaterThan(1);
  });

  it('never seeds a non-exam attempt outside the guided benchmark', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateOrganicSpec(seed, 'learn')).toEqual(LEARN_ORGANIC);
      expect(generateOrganicSpec(seed, 'auto-demo')).toEqual(LEARN_ORGANIC);
    }
    expect(LEARN_ORGANIC.assignment).toEqual({
      '1': 'carboxylic-acid',
      '2': 'phenol',
      '3': 'aniline',
      '4': 'aldehyde',
      '5': 'ketone',
    });
  });

  it('covers every slot-group pairing and at least 60 permutations over 1200 seeds', () => {
    const seenGroupsBySlot: Record<string, Set<string>> = {};
    for (const slot of ORGANIC_SAMPLE_SLOT_IDS) seenGroupsBySlot[slot] = new Set();
    const permutations = new Set<string>();
    for (let seed = 1; seed <= 1200; seed += 1) {
      const spec = generateOrganicSpec(seed, 'exam');
      const groups = ORGANIC_SAMPLE_SLOT_IDS.map((slot) => spec.assignment[slot]);
      expect(new Set(groups).size).toBe(5);
      for (const group of groups) expect(ORGANIC_GROUP_IDS).toContain(group);
      ORGANIC_SAMPLE_SLOT_IDS.forEach((slot) =>
        seenGroupsBySlot[slot].add(spec.assignment[slot]),
      );
      permutations.add(groups.join('>'));
    }
    for (const slot of ORGANIC_SAMPLE_SLOT_IDS) {
      expect(seenGroupsBySlot[slot].size).toBe(5);
    }
    expect(permutations.size).toBeGreaterThanOrEqual(60);
  });
});

/* ================================ 14 ===================================== */

describe('14. Organic station truths and menus', () => {
  it('pins every LEARN_ORGANIC (station, sample) observation and inference verbatim', () => {
    const expected: Array<[string, string, string, string]> = [
      ['ttr-org-stn-preliminary', '1', 'Colourless solution; sharp acidic smell', 'Sharp acidic smell — carboxylic acid may be present'],
      ['ttr-org-stn-preliminary', '2', 'Colourless solution; medicinal carbolic smell', 'Medicinal carbolic smell — phenol may be present'],
      ['ttr-org-stn-preliminary', '3', 'Pale oily liquid; fishy amine smell', 'Fishy amine smell — aniline may be present'],
      ['ttr-org-stn-preliminary', '4', 'Colourless solution; pungent aromatic smell', 'Pungent aromatic smell — aldehyde may be present'],
      ['ttr-org-stn-preliminary', '5', 'Colourless solution; sweetish solvent smell', 'Sweetish solvent smell — ketone may be present'],
      ['ttr-org-stn-litmus-nahco3', '1', 'Blue litmus turns red; brisk effervescence with NaHCO₃', 'Carboxylic acid may be present'],
      ['ttr-org-stn-litmus-nahco3', '2', 'No litmus change; no effervescence', 'No carboxylic acid indicated'],
      ['ttr-org-stn-litmus-nahco3', '3', 'No litmus change; no effervescence', 'No carboxylic acid indicated'],
      ['ttr-org-stn-litmus-nahco3', '4', 'No litmus change; no effervescence', 'No carboxylic acid indicated'],
      ['ttr-org-stn-litmus-nahco3', '5', 'No litmus change; no effervescence', 'No carboxylic acid indicated'],
      ['ttr-org-stn-fecl3', '1', 'No characteristic colour', 'No phenol indicated'],
      ['ttr-org-stn-fecl3', '2', 'Violet colour with neutral FeCl₃', 'Phenol may be present'],
      ['ttr-org-stn-fecl3', '3', 'No characteristic colour', 'No phenol indicated'],
      ['ttr-org-stn-fecl3', '4', 'No characteristic colour', 'No phenol indicated'],
      ['ttr-org-stn-fecl3', '5', 'No characteristic colour', 'No phenol indicated'],
      ['ttr-org-stn-isocyanide', '1', 'No characteristic smell', 'No aniline indicated'],
      ['ttr-org-stn-isocyanide', '2', 'No characteristic smell', 'No aniline indicated'],
      ['ttr-org-stn-isocyanide', '3', 'Offensive foul smell of an isocyanide on warming', 'Aniline (aromatic primary amine) may be present'],
      ['ttr-org-stn-isocyanide', '4', 'No characteristic smell', 'No aniline indicated'],
      ['ttr-org-stn-isocyanide', '5', 'No characteristic smell', 'No aniline indicated'],
      ['ttr-org-stn-dye', '1', 'No dye formed', 'Neither phenol nor aniline indicated'],
      ['ttr-org-stn-dye', '2', 'Orange dye formed', 'Phenol or aniline may be present — confirmatory dye test'],
      ['ttr-org-stn-dye', '3', 'Orange-red dye formed', 'Phenol or aniline may be present — confirmatory dye test'],
      ['ttr-org-stn-dye', '4', 'No dye formed', 'Neither phenol nor aniline indicated'],
      ['ttr-org-stn-dye', '5', 'No dye formed', 'Neither phenol nor aniline indicated'],
      ['ttr-org-stn-dnp', '1', 'No precipitate with 2,4-DNP', 'Neither aldehyde nor ketone indicated'],
      ['ttr-org-stn-dnp', '2', 'No precipitate with 2,4-DNP', 'Neither aldehyde nor ketone indicated'],
      ['ttr-org-stn-dnp', '3', 'No precipitate with 2,4-DNP', 'Neither aldehyde nor ketone indicated'],
      ['ttr-org-stn-dnp', '4', 'Orange-red precipitate with 2,4-DNP', 'Aldehyde or ketone may be present'],
      ['ttr-org-stn-dnp', '5', 'Orange-red precipitate with 2,4-DNP', 'Aldehyde or ketone may be present'],
      ['ttr-org-stn-fehling', '1', "No reaction with Fehling's, Tollens' or Schiff's", 'No aldehyde indicated — ketone if DNP-positive'],
      ['ttr-org-stn-fehling', '2', "No reaction with Fehling's, Tollens' or Schiff's", 'No aldehyde indicated — ketone if DNP-positive'],
      ['ttr-org-stn-fehling', '3', "No reaction with Fehling's, Tollens' or Schiff's", 'No aldehyde indicated — ketone if DNP-positive'],
      ['ttr-org-stn-fehling', '4', "Red-brown precipitate with Fehling's; silver mirror with Tollens'; pink with Schiff's", 'Aldehyde may be present'],
      ['ttr-org-stn-fehling', '5', "No reaction with Fehling's, Tollens' or Schiff's", 'No aldehyde indicated — ketone if DNP-positive'],
    ];
    for (const [stationId, slot, observation, inference] of expected) {
      expect(
        organicStationObservationFor(LEARN_ORGANIC, stationId, slot),
        stationId + ' obs ' + slot,
      ).toBe(observation);
      expect(
        organicStationInferenceFor(LEARN_ORGANIC, stationId, slot),
        stationId + ' inf ' + slot,
      ).toBe(inference);
    }
  });

  it('follows the group (not the slot) in a rotated assignment', () => {
    const rotated: OrganicSpec = {
      assignment: {
        '1': 'ketone',
        '2': 'aldehyde',
        '3': 'carboxylic-acid',
        '4': 'aniline',
        '5': 'phenol',
      },
    };
    expect(organicStationObservationFor(rotated, 'ttr-org-stn-litmus-nahco3', '3')).toBe(
      'Blue litmus turns red; brisk effervescence with NaHCO₃',
    );
    expect(organicStationObservationFor(rotated, 'ttr-org-stn-fecl3', '5')).toBe(
      'Violet colour with neutral FeCl₃',
    );
    expect(organicStationObservationFor(rotated, 'ttr-org-stn-isocyanide', '4')).toBe(
      'Offensive foul smell of an isocyanide on warming',
    );
    expect(organicStationObservationFor(rotated, 'ttr-org-stn-dye', '4')).toBe(
      'Orange-red dye formed',
    );
    expect(organicStationObservationFor(rotated, 'ttr-org-stn-dye', '5')).toBe('Orange dye formed');
    expect(organicStationObservationFor(rotated, 'ttr-org-stn-dnp', '1')).toBe(
      'Orange-red precipitate with 2,4-DNP',
    );
    expect(organicStationObservationFor(rotated, 'ttr-org-stn-fehling', '1')).toBe(
      "No reaction with Fehling's, Tollens' or Schiff's",
    );
    expect(organicStationObservationFor(rotated, 'ttr-org-stn-fehling', '2')).toContain(
      'silver mirror',
    );
    expect(organicStationLabel('ttr-org-stn-dye')).toBe(ORGANIC_STATION_LABELS['ttr-org-stn-dye']);
    expect(organicStationLabel('unknown')).toBe('');
  });

  it('ships fixed-order union menus identical across reads and covering every (spec, sample) truth', () => {
    expect(ORGANIC_PRESET.stations).toHaveLength(7);
    expect(ORGANIC_PRESET.stations.map((station) => station.id)).toEqual([...ORGANIC_STATION_IDS]);
    const second = getTestTubeRackPreset('che-05-organic-functional-groups');
    expect(JSON.stringify(ORGANIC_PRESET.stations)).toBe(JSON.stringify(second.stations));
    const byId = (id: string) => {
      const station = ORGANIC_PRESET.stations.find((entry) => entry.id === id);
      if (!station) throw new Error('missing station ' + id);
      return station;
    };
    expect(byId('ttr-org-stn-preliminary').observationOptions).toHaveLength(5);
    expect(byId('ttr-org-stn-litmus-nahco3').observationOptions).toEqual([
      'Blue litmus turns red; brisk effervescence with NaHCO₃',
      'No litmus change; no effervescence',
    ]);
    expect(byId('ttr-org-stn-fecl3').observationOptions).toEqual([
      'No characteristic colour',
      'Violet colour with neutral FeCl₃',
    ]);
    expect(byId('ttr-org-stn-isocyanide').observationOptions).toEqual([
      'No characteristic smell',
      'Offensive foul smell of an isocyanide on warming',
    ]);
    expect(byId('ttr-org-stn-dye').observationOptions).toEqual([
      'No dye formed',
      'Orange dye formed',
      'Orange-red dye formed',
    ]);
    expect(byId('ttr-org-stn-dnp').observationOptions).toEqual([
      'No precipitate with 2,4-DNP',
      'Orange-red precipitate with 2,4-DNP',
    ]);
    expect(byId('ttr-org-stn-fehling').observationOptions).toEqual([
      "No reaction with Fehling's, Tollens' or Schiff's",
      "Red-brown precipitate with Fehling's; silver mirror with Tollens'; pink with Schiff's",
    ]);
    const specs = allOrganicSpecs();
    expect(specs).toHaveLength(120);
    for (const station of ORGANIC_PRESET.stations) {
      expect(station.examNeutral).toBe(true);
      expect(new Set(station.observationOptions).size).toBe(station.observationOptions.length);
      expect(new Set(station.inferenceOptions).size).toBe(station.inferenceOptions.length);
      for (const option of station.observationOptions) {
        expect(
          specs.some((spec) =>
            ORGANIC_SAMPLE_SLOT_IDS.some(
              (slot) => organicStationObservationFor(spec, station.id, slot) === option,
            ),
          ),
          station.id + ' obs option ' + option,
        ).toBe(true);
      }
      for (const option of station.inferenceOptions) {
        expect(
          specs.some((spec) =>
            ORGANIC_SAMPLE_SLOT_IDS.some(
              (slot) => organicStationInferenceFor(spec, station.id, slot) === option,
            ),
          ),
          station.id + ' inf option ' + option,
        ).toBe(true);
      }
    }
    for (const spec of specs) {
      for (const slot of ORGANIC_SAMPLE_SLOT_IDS) {
        for (const station of ORGANIC_PRESET.stations) {
          expect(station.observationOptions).toContain(
            organicStationObservationFor(spec, station.id, slot),
          );
          expect(station.inferenceOptions).toContain(
            organicStationInferenceFor(spec, station.id, slot),
          );
        }
      }
    }
  });
});

/* ================================ 15 ===================================== */

describe('15. Organic viva and guard', () => {
  it('ships four unique MCQs with correctIndex 0 and the declared conclusion tags', () => {
    expect(ORGANIC_VIVA_POOL).toHaveLength(4);
    expect(ORGANIC_VIVA_POOL.map((prompt) => prompt.id)).toEqual([
      'ttr-ov1',
      'ttr-ov2',
      'ttr-ov3',
      'ttr-ov4',
    ]);
    expect(new Set(ORGANIC_VIVA_POOL.map((prompt) => prompt.question)).size).toBe(4);
    for (const prompt of ORGANIC_VIVA_POOL) {
      expect(prompt.correctIndex).toBe(0);
      expect(prompt.options).toHaveLength(4);
      expect(prompt.explanation.length).toBeGreaterThan(30);
    }
    expect(ORGANIC_VIVA_POOL[0].conclusion).toBeNull();
    expect(ORGANIC_VIVA_POOL[1].conclusion).toBeNull();
    expect(ORGANIC_VIVA_POOL[2].conclusion).toEqual({
      kind: 'binding',
      sample: '1',
      group: 'carboxylic-acid',
    });
    expect(ORGANIC_VIVA_POOL[3].conclusion).toEqual({
      kind: 'binding',
      sample: '5',
      group: 'ketone',
    });
  });

  it('shows ov4 in Guided Practice and Watch How', () => {
    expect(pickOrganicViva(123, 'learn').id).toBe('ttr-ov4');
    expect(pickOrganicViva(999, 'auto-demo').id).toBe('ttr-ov4');
  });

  it('never hands over the seeded binding in Exam Test over 200 seeds', () => {
    let leaked = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateOrganicSpec(seed, 'exam');
      const picked = pickOrganicViva(seed, 'exam');
      const poolPrompt = ORGANIC_VIVA_POOL.find((prompt) => prompt.id === picked.id);
      expect(poolPrompt).toBeDefined();
      if (poolPrompt && vivaConclusionLeaksOrganic(poolPrompt, spec)) leaked += 1;
    }
    expect(leaked).toBe(0);
  });

  it('keeps every pool id reachable and option order seeded-deterministic', () => {
    const ids = new Set<string>();
    for (let seed = 1; seed <= 500; seed += 1) ids.add(pickOrganicViva(seed, 'exam').id);
    expect(ids).toEqual(new Set(['ttr-ov1', 'ttr-ov2', 'ttr-ov3', 'ttr-ov4']));
    const first = pickOrganicViva(77, 'exam');
    expect(pickOrganicViva(77, 'exam')).toEqual(first);
    const positions = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) positions.add(pickOrganicViva(seed, 'exam').correctIndex);
    expect(positions.size).toBeGreaterThan(1);
  });
});

/* ================================ 16 ===================================== */

function perfectOrganicInput(): OrganicGradeInput {
  const rows = [];
  for (const slot of ORGANIC_SAMPLE_SLOT_IDS) {
    for (const stationId of ORGANIC_STATION_IDS) {
      rows.push({
        stationId,
        sampleSlot: slot,
        observation: organicStationObservationFor(LEARN_ORGANIC, stationId, slot),
        inference: organicStationInferenceFor(LEARN_ORGANIC, stationId, slot),
      });
    }
  }
  const conclusions: Record<string, string | null> = {};
  for (const slot of ORGANIC_SAMPLE_SLOT_IDS) {
    conclusions[slot] = ORGANIC_GROUP_LABELS[LEARN_ORGANIC.assignment[slot]];
  }
  return { vivaCorrect: true, vivaAnswered: true, rows, conclusions };
}

function emptyOrganicInput(): OrganicGradeInput {
  return { vivaCorrect: false, vivaAnswered: false, rows: [], conclusions: {} };
}

describe('16. Organic grading', () => {
  it('grades only the verified viva line (2 marks) and the 5-item readiness checklist', () => {
    expect(ORGANIC_ANALYSIS_RUBRIC).toHaveLength(1);
    expect(ORGANIC_ANALYSIS_RUBRIC[0].id).toBe('viva');
    expect(ORGANIC_ANALYSIS_RUBRIC[0].maxMarks).toBe(2);
    const input = perfectOrganicInput();
    const breakdown = gradeOrganicAttempt(input);
    expect(breakdown.maxTotal).toBe(2);
    expect(breakdown.earnedTotal).toBe(2);
    expect(breakdown.verdict).toBe('distinction');
    const readiness = buildOrganicReadinessChecklist(input, LEARN_ORGANIC);
    expect(readiness.map((item) => item.id)).toEqual([
      'preliminary',
      'screening',
      'honest-observations',
      'identification',
      'complete-record',
    ]);
    expect(readiness.every((item) => item.passed)).toBe(true);
  });

  it('fails only the identification item when one conclusion is wrong', () => {
    const base = perfectOrganicInput();
    const input: OrganicGradeInput = {
      ...base,
      conclusions: { ...base.conclusions, '3': ORGANIC_GROUP_LABELS.phenol },
    };
    const readiness = buildOrganicReadinessChecklist(input, LEARN_ORGANIC);
    const byId: Record<string, boolean> = {};
    for (const item of readiness) byId[item.id] = item.passed;
    expect(byId).toEqual({
      preliminary: true,
      screening: true,
      'honest-observations': true,
      identification: false,
      'complete-record': true,
    });
  });

  it('scores an empty attempt 0 / empty / NaN-free and never exceeds maxTotal', () => {
    const empty = emptyOrganicInput();
    const breakdown = gradeOrganicAttempt(empty);
    expect(breakdown.earnedTotal).toBe(0);
    expect(breakdown.verdict).toBe('empty');
    expect(Number.isNaN(breakdown.percentage)).toBe(false);
    const readiness = buildOrganicReadinessChecklist(empty, LEARN_ORGANIC);
    expect(readiness.every((item) => item.passed === false)).toBe(true);
    expect(JSON.stringify(breakdown) + JSON.stringify(readiness)).not.toContain('NaN');
    expect(breakdown.earnedTotal).toBeLessThanOrEqual(breakdown.maxTotal);
    const perfect = gradeOrganicAttempt(perfectOrganicInput());
    expect(perfect.earnedTotal).toBeLessThanOrEqual(perfect.maxTotal);
  });
});

/* ================================ 17 ===================================== */

interface ZoologyCatalog {
  version: string;
  sectionOrder: string[];
  rubric: {
    totalMarks: number;
    recordMarks: number | null;
    vivaMarks: number | null;
    preGateMarks: number | null;
    internalSplitStatus?: string;
    criteria: Array<{ id: string; label: string; marks: number | null; verified: boolean; note?: string }>;
  };
  labs: CatalogLab[];
}

const zoologyCatalog = zoologyCatalogJson as unknown as ZoologyCatalog;

function zooLab(id: string): CatalogLab {
  const lab = zoologyCatalog.labs.find((entry) => entry.id === id);
  if (!lab) throw new Error('missing zoo lab ' + id);
  return lab;
}

function bioAssignmentKey(spec: BioSpec): string {
  return BIO_SAMPLE_SLOT_IDS.map((slot) => spec.assignment[slot]).join('>');
}

describe('17. Bio seeding and tables', () => {
  it('pins the 6 fixed A/B/C permutations with D always water', () => {
    expect(BIO_ASSIGNMENTS).toHaveLength(6);
    const keys = BIO_ASSIGNMENTS.map((assignment) =>
      BIO_SAMPLE_SLOT_IDS.map((slot) => assignment[slot]).join('>'),
    );
    expect(new Set(keys).size).toBe(6);
    for (const assignment of BIO_ASSIGNMENTS) {
      expect(assignment.D).toBe('water');
      expect([assignment.A, assignment.B, assignment.C].sort()).toEqual([
        'glucose',
        'protein',
        'starch',
      ]);
    }
  });

  it('is deterministic per seed, varies across seeds and never seeds a non-exam outside LEARN_BIO', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateBioSpec(seed, 'exam')).toEqual(generateBioSpec(seed, 'exam'));
      expect(generateBioSpec(seed, 'learn')).toEqual(LEARN_BIO);
      expect(generateBioSpec(seed, 'auto-demo')).toEqual(LEARN_BIO);
    }
    const distinct = new Set(
      [1, 42, 999, 77777].map((seed) => bioAssignmentKey(generateBioSpec(seed, 'exam'))),
    );
    expect(distinct.size).toBeGreaterThan(1);
  });

  it('reaches all 6 assignments over 120 seeds and pins LEARN_BIO as the record result line', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 120; seed += 1) {
      seen.add(bioAssignmentKey(generateBioSpec(seed, 'exam')));
    }
    expect(seen.size).toBe(6);
    expect(LEARN_BIO.assignment).toEqual({
      A: 'starch',
      B: 'glucose',
      C: 'protein',
      D: 'water',
    });
    expect(BIO_MOLECULE_LABELS.water).toBe('Distilled water (control)');
  });
});

/* ================================ 18 ===================================== */

describe('18. Bio truths, menus and conclusions', () => {
  it('pins the LEARN_BIO matrix verbatim including the D water-control column', () => {
    const preliminary = 'Clear colourless solutions; D is the distilled-water control';
    const preliminaryInference =
      'No visual distinction between the samples — proceed to the chemical tests';
    const expected: Array<[string, string, string, string]> = [
      ['ttr-bio-stn-preliminary', 'A', preliminary, preliminaryInference],
      ['ttr-bio-stn-preliminary', 'B', preliminary, preliminaryInference],
      ['ttr-bio-stn-preliminary', 'C', preliminary, preliminaryInference],
      ['ttr-bio-stn-preliminary', 'D', preliminary, preliminaryInference],
      ['ttr-bio-stn-iodine', 'A', 'Intense blue-black colour', 'Starch present'],
      ['ttr-bio-stn-iodine', 'B', 'Stays yellow-brown (no change)', 'No starch indicated'],
      ['ttr-bio-stn-iodine', 'C', 'Stays yellow-brown (no change)', 'No starch indicated'],
      ['ttr-bio-stn-iodine', 'D', 'Stays yellow-brown (no change)', 'No starch indicated'],
      ['ttr-bio-stn-benedict', 'A', 'Stays clear blue on heating', 'No reducing sugar indicated'],
      ['ttr-bio-stn-benedict', 'B', 'Brick-red precipitate on heating', 'Reducing sugar (glucose) present'],
      ['ttr-bio-stn-benedict', 'C', 'Stays clear blue on heating', 'No reducing sugar indicated'],
      ['ttr-bio-stn-benedict', 'D', 'Stays clear blue on heating', 'No reducing sugar indicated'],
      ['ttr-bio-stn-biuret', 'A', 'Stays pale blue', 'No protein indicated'],
      ['ttr-bio-stn-biuret', 'B', 'Stays pale blue', 'No protein indicated'],
      ['ttr-bio-stn-biuret', 'C', 'Violet-purple colour', 'Protein (albumin) present'],
      ['ttr-bio-stn-biuret', 'D', 'Stays pale blue', 'No protein indicated'],
    ];
    for (const [stationId, slot, observation, inference] of expected) {
      expect(bioStationObservationFor(LEARN_BIO, stationId, slot), stationId + ' obs ' + slot).toBe(
        observation,
      );
      expect(bioStationInferenceFor(LEARN_BIO, stationId, slot), stationId + ' inf ' + slot).toBe(
        inference,
      );
    }
  });

  it('ships fixed 2-option unions, 3 conclusion menus and complete unions', () => {
    expect(BIO_PRESET.stations).toHaveLength(4);
    expect(BIO_PRESET.stations.map((station) => station.id)).toEqual([...BIO_STATION_IDS]);
    const byId = (id: string) => {
      const station = BIO_PRESET.stations.find((entry) => entry.id === id);
      if (!station) throw new Error('missing station ' + id);
      return station;
    };
    for (const station of BIO_PRESET.stations) expect(station.examNeutral).toBe(true);
    expect(byId('ttr-bio-stn-preliminary').observationOptions).toEqual([
      'Clear colourless solutions; D is the distilled-water control',
    ]);
    expect(byId('ttr-bio-stn-iodine').observationOptions).toEqual([
      'Intense blue-black colour',
      'Stays yellow-brown (no change)',
    ]);
    expect(byId('ttr-bio-stn-benedict').observationOptions).toHaveLength(2);
    expect(byId('ttr-bio-stn-benedict').observationOptions).toContain(
      'Brick-red precipitate on heating',
    );
    expect(byId('ttr-bio-stn-biuret').observationOptions).toHaveLength(2);
    expect(byId('ttr-bio-stn-biuret').observationOptions).toContain('Violet-purple colour');
    expect(byId('ttr-bio-stn-iodine').inferenceOptions).toEqual([
      'Starch present',
      'No starch indicated',
    ]);
    expect(byId('ttr-bio-stn-benedict').inferenceOptions).toHaveLength(2);
    expect(byId('ttr-bio-stn-benedict').inferenceOptions).toContain(
      'Reducing sugar (glucose) present',
    );
    expect(byId('ttr-bio-stn-biuret').inferenceOptions).toHaveLength(2);
    expect(byId('ttr-bio-stn-biuret').inferenceOptions).toContain('Protein (albumin) present');
    expect(BIO_PRESET.conclusions).toHaveLength(3);
    expect(BIO_PRESET.conclusions.map((menu) => menu.id)).toEqual([
      'ttr-bio-conclusion-a',
      'ttr-bio-conclusion-b',
      'ttr-bio-conclusion-c',
    ]);
    for (const menu of BIO_PRESET.conclusions) {
      expect(menu.options).toEqual([
        'Not identified yet',
        BIO_MOLECULE_LABELS.starch,
        BIO_MOLECULE_LABELS.glucose,
        BIO_MOLECULE_LABELS.protein,
      ]);
    }
    expect(BIO_PRESET.sampleSlots).toBe(BIO_SAMPLE_SLOTS);
    for (const assignment of BIO_ASSIGNMENTS) {
      const spec: BioSpec = { assignment };
      for (const slot of BIO_SAMPLE_SLOT_IDS) {
        for (const station of BIO_PRESET.stations) {
          expect(station.observationOptions).toContain(
            bioStationObservationFor(spec, station.id, slot),
          );
          expect(station.inferenceOptions).toContain(
            bioStationInferenceFor(spec, station.id, slot),
          );
        }
      }
    }
  });

  it('matches the catalog observation keys and verbatim labels', () => {
    const lab = zooLab('zoo-01-biomolecule-tests');
    expect(BIO_PRESET.observationKeys).toEqual(lab.observationSchema.map((col) => col.key));
    const labels: Record<string, string> = {};
    for (const col of lab.observationSchema) labels[col.key] = col.label;
    expect(labels).toEqual({
      sample: 'Sample',
      test: 'Test performed',
      reagent: 'Reagent used',
      observation: 'Observation (colour / precipitate)',
      inference: 'Inference',
    });
  });
});

/* ================================ 19 ===================================== */

function perfectBioInput(): BioGradeInput {
  return {
    vivaCorrect: true,
    vivaAnswered: true,
    allPairsRecorded: true,
    observationsMatch: true,
    identificationsCorrect: true,
  };
}

function emptyBioInput(): BioGradeInput {
  return {
    vivaCorrect: false,
    vivaAnswered: false,
    allPairsRecorded: false,
    observationsMatch: false,
    identificationsCorrect: false,
  };
}

describe('19. Bio viva, guard and grading', () => {
  it('ships four unique MCQs, shows bv4 in Guided and never leaks over 200 seeds', () => {
    expect(BIO_VIVA_POOL).toHaveLength(4);
    expect(BIO_VIVA_POOL.map((prompt) => prompt.id)).toEqual([
      'ttr-bv1',
      'ttr-bv2',
      'ttr-bv3',
      'ttr-bv4',
    ]);
    for (const prompt of BIO_VIVA_POOL) {
      expect(prompt.correctIndex).toBe(0);
      expect(prompt.options).toHaveLength(4);
    }
    expect(pickBioViva(5, 'learn').id).toBe('ttr-bv4');
    expect(pickBioViva(5, 'auto-demo').id).toBe('ttr-bv4');
    let leaked = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateBioSpec(seed, 'exam');
      const picked = pickBioViva(seed, 'exam');
      const poolPrompt = BIO_VIVA_POOL.find((prompt) => prompt.id === picked.id);
      expect(poolPrompt).toBeDefined();
      if (poolPrompt && vivaConclusionLeaksBio(poolPrompt, spec)) leaked += 1;
    }
    expect(leaked).toBe(0);
    const ids = new Set<string>();
    for (let seed = 1; seed <= 500; seed += 1) ids.add(pickBioViva(seed, 'exam').id);
    expect(ids).toEqual(new Set(['ttr-bv1', 'ttr-bv2', 'ttr-bv3', 'ttr-bv4']));
  });

  it('grades the 4-checkpoint practice rubric with the honest Zoology note', () => {
    expect(ZOO_01_PRACTICE_RUBRIC).toHaveLength(4);
    expect(ZOO_01_PRACTICE_RUBRIC.map((item) => item.id)).toEqual([
      'practice-bio-tests',
      'practice-bio-observations',
      'practice-bio-identify',
      'practice-bio-viva',
    ]);
    expect(ZOO_01_PRACTICE_RUBRIC.reduce((sum, item) => sum + item.maxMarks, 0)).toBe(4);
    for (const item of ZOO_01_PRACTICE_RUBRIC) expect(item.maxMarks).toBe(1);
    expect(ZOO_01_RUBRIC_NOTE).toContain('Not DHSE marks');
    expect(ZOO_01_RUBRIC_NOTE).toContain('pending');
    expect(ZOO_01_RUBRIC_NOTE).toContain('Zoology');
    const full = gradeZoo01Attempt(perfectBioInput());
    expect(full.breakdown.earnedTotal).toBe(4);
    expect(full.breakdown.maxTotal).toBe(4);
    expect(full.breakdown.verdict).toBe('distinction');
    expect(full.notes).toContain('practice_readiness_only');
    expect(full.notes).toContain(ZOO_01_RUBRIC_NOTE);
    expect(full.readinessLabel).toContain('Practice ready');
    const empty = gradeZoo01Attempt(emptyBioInput());
    expect(empty.breakdown.earnedTotal).toBe(0);
    expect(empty.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(empty.breakdown.percentage)).toBe(false);
    expect(JSON.stringify(empty.breakdown) + empty.readinessLabel).not.toContain('NaN');
  });
});

/* ================================ 20 ===================================== */

describe('20. Urine subsets and seeding', () => {
  it('lists all 31 non-empty subsets in fixed canonical order without duplicates', () => {
    expect(URINE_SUBSETS).toHaveLength(31);
    for (const subset of URINE_SUBSETS) {
      expect(subset.length).toBeGreaterThan(0);
      expect(new Set(subset).size).toBe(subset.length);
      for (const id of subset) expect(URINE_CONSTITUENT_IDS).toContain(id);
    }
    expect(new Set(URINE_SUBSETS.map((subset) => subset.join('+'))).size).toBe(31);
    expect(URINE_SUBSETS[0]).toEqual(['albumin']);
    expect(URINE_SUBSETS[1]).toEqual(['glucose']);
    expect(URINE_SUBSETS[2]).toEqual(['albumin', 'glucose']);
    expect(URINE_SUBSETS[30]).toEqual([...URINE_CONSTITUENT_IDS]);
  });

  it('is deterministic per seed, varies across seeds and pins LEARN_URINE', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateUrineSpec(seed, 'exam')).toEqual(generateUrineSpec(seed, 'exam'));
      expect(generateUrineSpec(seed, 'learn')).toEqual(LEARN_URINE);
      expect(generateUrineSpec(seed, 'auto-demo')).toEqual(LEARN_URINE);
    }
    const distinct = new Set(
      [1, 42, 999, 77777].map((seed) => generateUrineSpec(seed, 'exam').constituents.join('+')),
    );
    expect(distinct.size).toBeGreaterThan(1);
    expect(LEARN_URINE.constituents).toEqual(['albumin']);
  });

  it('covers every constituent and at least 20 distinct subsets over 200 seeds', () => {
    const seen = new Set<string>();
    const constituents = new Set<string>();
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateUrineSpec(seed, 'exam');
      expect(spec.constituents.length).toBeGreaterThan(0);
      seen.add(spec.constituents.join('+'));
      for (const id of spec.constituents) constituents.add(id);
    }
    expect(seen.size).toBeGreaterThanOrEqual(20);
    expect(constituents.size).toBe(5);
  });
});

/* ================================ 21 ===================================== */

describe('21. Urine truths and menus', () => {
  it('pins the composed physical union to exactly the four strings', () => {
    const physical = URINE_PRESET.stations.find((station) => station.id === 'ttr-urn-stn-physical');
    expect(physical).toBeDefined();
    expect([...(physical?.observationOptions ?? [])].sort()).toEqual(
      [
        'Pale yellow; clear; fruity smell noted; pH slightly acidic',
        'Pale yellow; clear; no abnormal smell; pH slightly acidic',
        'Pale yellow; slightly turbid; fruity smell noted; pH slightly acidic',
        'Pale yellow; slightly turbid; no abnormal smell; pH slightly acidic',
      ].sort(),
    );
    expect([...(physical?.inferenceOptions ?? [])].sort()).toEqual(
      [
        'Fruity smell suggests ketone bodies may be present',
        'No clue from the physical examination — proceed to the chemical tests',
        'Turbidity and fruity smell — protein and ketone bodies may be present',
        'Turbidity suggests protein (albumin) may be present',
      ].sort(),
    );
    expect(Object.values(URINE_PHYSICAL_OBSERVATIONS)).toHaveLength(4);
  });

  it('pins the LEARN_URINE truths verbatim', () => {
    expect(urineStationObservationFor(LEARN_URINE, 'ttr-urn-stn-physical')).toBe(
      'Pale yellow; slightly turbid; no abnormal smell; pH slightly acidic',
    );
    expect(urineStationInferenceFor(LEARN_URINE, 'ttr-urn-stn-physical')).toBe(
      'Turbidity suggests protein (albumin) may be present',
    );
    expect(urineStationObservationFor(LEARN_URINE, 'ttr-urn-stn-heat-coagulation')).toBe(
      'White coagulum / turbidity in the heated upper part',
    );
    expect(urineStationInferenceFor(LEARN_URINE, 'ttr-urn-stn-heat-coagulation')).toBe(
      'Albumin present',
    );
    expect(urineStationObservationFor(LEARN_URINE, 'ttr-urn-stn-benedict')).toBe(
      'Stays clear blue on boiling',
    );
    expect(urineStationInferenceFor(LEARN_URINE, 'ttr-urn-stn-benedict')).toBe(
      'No reducing sugar indicated',
    );
    expect(urineStationObservationFor(LEARN_URINE, 'ttr-urn-stn-rothera')).toBe(
      'No purple ring — stays unchanged',
    );
    expect(urineStationObservationFor(LEARN_URINE, 'ttr-urn-stn-hay')).toBe(
      'Sulphur powder floats on the surface',
    );
    expect(urineStationObservationFor(LEARN_URINE, 'ttr-urn-stn-benzidine')).toBe('No blue colour');
    expect(urineStationInferenceFor(LEARN_URINE, 'ttr-urn-stn-benzidine')).toBe(
      'No blood indicated',
    );
  });

  it('spot-asserts a glucose + ketone-bodies subset and the per-station unions', () => {
    const spec: UrineSpec = { constituents: ['glucose', 'ketone-bodies'] };
    expect(urineStationObservationFor(spec, 'ttr-urn-stn-physical')).toBe(
      URINE_PHYSICAL_OBSERVATIONS.ketone,
    );
    expect(urineStationObservationFor(spec, 'ttr-urn-stn-benedict')).toBe(
      'Brick-red precipitate on boiling',
    );
    expect(urineStationInferenceFor(spec, 'ttr-urn-stn-benedict')).toBe(
      'Reducing sugar present',
    );
    expect(urineStationObservationFor(spec, 'ttr-urn-stn-rothera')).toBe(
      'Purple ring at the junction',
    );
    expect(urineStationInferenceFor(spec, 'ttr-urn-stn-rothera')).toBe('Ketone bodies present');
    expect(urineStationObservationFor(spec, 'ttr-urn-stn-hay')).toBe(
      'Sulphur powder floats on the surface',
    );
    expect(urineStationObservationFor(spec, 'ttr-urn-stn-benzidine')).toBe('No blue colour');
    for (const station of URINE_PRESET.stations) {
      expect(station.examNeutral).toBe(true);
      if (station.id === 'ttr-urn-stn-physical') {
        expect(station.observationOptions).toHaveLength(4);
        expect(station.inferenceOptions).toHaveLength(4);
      } else {
        expect(station.observationOptions).toHaveLength(2);
        expect(station.inferenceOptions).toHaveLength(2);
      }
    }
    for (const subset of URINE_SUBSETS) {
      const subsetSpec: UrineSpec = { constituents: subset };
      for (const station of URINE_PRESET.stations) {
        expect(station.observationOptions).toContain(
          urineStationObservationFor(subsetSpec, station.id),
        );
        expect(station.inferenceOptions).toContain(
          urineStationInferenceFor(subsetSpec, station.id),
        );
      }
    }
  });
});

/* ================================ 22 ===================================== */

describe('22. Urine viva, guard and grading', () => {
  it('ships four unique MCQs, shows uv4 in Guided and never leaks over 200 seeds', () => {
    expect(URN_VIVA_POOL).toHaveLength(4);
    expect(URN_VIVA_POOL.map((prompt) => prompt.id)).toEqual([
      'ttr-uv1',
      'ttr-uv2',
      'ttr-uv3',
      'ttr-uv4',
    ]);
    for (const prompt of URN_VIVA_POOL) {
      expect(prompt.correctIndex).toBe(0);
      expect(prompt.options).toHaveLength(4);
    }
    expect(pickUrineViva(7, 'learn').id).toBe('ttr-uv4');
    expect(pickUrineViva(7, 'auto-demo').id).toBe('ttr-uv4');
    let leaked = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateUrineSpec(seed, 'exam');
      const picked = pickUrineViva(seed, 'exam');
      const poolPrompt = URN_VIVA_POOL.find((prompt) => prompt.id === picked.id);
      expect(poolPrompt).toBeDefined();
      if (poolPrompt && vivaConclusionLeaksUrine(poolPrompt, spec)) leaked += 1;
    }
    expect(leaked).toBe(0);
    const ids = new Set<string>();
    for (let seed = 1; seed <= 500; seed += 1) ids.add(pickUrineViva(seed, 'exam').id);
    expect(ids).toEqual(new Set(['ttr-uv1', 'ttr-uv2', 'ttr-uv3', 'ttr-uv4']));
    for (const subset of URINE_SUBSETS) {
      const spec: UrineSpec = { constituents: subset };
      const eligible = URN_VIVA_POOL.filter((prompt) => !vivaConclusionLeaksUrine(prompt, spec));
      expect(eligible.length, subset.join('+')).toBeGreaterThanOrEqual(2);
    }
  });

  it('grades the 4-checkpoint practice rubric with the honest Zoology note', () => {
    expect(ZOO_02_PRACTICE_RUBRIC).toHaveLength(4);
    expect(ZOO_02_PRACTICE_RUBRIC.map((item) => item.id)).toEqual([
      'practice-urn-walk',
      'practice-urn-observations',
      'practice-urn-identify',
      'practice-urn-viva',
    ]);
    expect(ZOO_02_PRACTICE_RUBRIC.reduce((sum, item) => sum + item.maxMarks, 0)).toBe(4);
    for (const item of ZOO_02_PRACTICE_RUBRIC) expect(item.maxMarks).toBe(1);
    expect(ZOO_02_RUBRIC_NOTE).toContain('Not DHSE marks');
    expect(ZOO_02_RUBRIC_NOTE).toContain('pending');
    const fullInput: UrineGradeInput = {
      vivaCorrect: true,
      vivaAnswered: true,
      allStationsRecorded: true,
      observationsMatch: true,
      verdictsCorrect: true,
    };
    const full = gradeZoo02Attempt(fullInput);
    expect(full.breakdown.earnedTotal).toBe(4);
    expect(full.breakdown.maxTotal).toBe(4);
    expect(full.notes).toContain('practice_readiness_only');
    expect(full.notes).toContain(ZOO_02_RUBRIC_NOTE);
    const emptyInput: UrineGradeInput = {
      vivaCorrect: false,
      vivaAnswered: false,
      allStationsRecorded: false,
      observationsMatch: false,
      verdictsCorrect: false,
    };
    const empty = gradeZoo02Attempt(emptyInput);
    expect(empty.breakdown.earnedTotal).toBe(0);
    expect(empty.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(empty.breakdown.percentage)).toBe(false);
    expect(JSON.stringify(empty.breakdown) + empty.readinessLabel).not.toContain('NaN');
  });
});

/* ================================ 23 ===================================== */

describe('23. Wiring and presets parity', () => {
  it('resolves all four wirings and presets and falls back safely for unknown ids', () => {
    for (const id of [
      'che-04-salt-analysis',
      'che-05-organic-functional-groups',
      'zoo-01-biomolecule-tests',
      'zoo-02-urine-analysis',
    ]) {
      expect(getRackLabWiring(id).labId).toBe(id);
    }
    expect(getRackLabWiring('che-unknown')).toBe(getRackLabWiring('che-04-salt-analysis'));
    expect(getTestTubeRackPreset('che-04-salt-analysis')).toBe(SALT_PRESET);
    expect(getTestTubeRackPreset('che-05-organic-functional-groups')).toBe(ORGANIC_PRESET);
    expect(getTestTubeRackPreset('zoo-01-biomolecule-tests')).toBe(BIO_PRESET);
    expect(getTestTubeRackPreset('zoo-02-urine-analysis')).toBe(URINE_PRESET);
    expect(getTestTubeRackPreset('zoo-99-unknown')).toBe(SALT_PRESET);
  });

  it('matches each preset observation key order and verbatim labels against its catalog row', () => {
    const pairs: Array<[string, readonly string[]]> = [
      ['che-04-salt-analysis', SALT_PRESET.observationKeys],
      ['che-05-organic-functional-groups', ORGANIC_PRESET.observationKeys],
      ['zoo-01-biomolecule-tests', BIO_PRESET.observationKeys],
      ['zoo-02-urine-analysis', URINE_PRESET.observationKeys],
    ];
    for (const [id, keys] of pairs) {
      const lab = id.startsWith('zoo-') ? zooLab(id) : catalogLab(id);
      expect(keys).toEqual(lab.observationSchema.map((col) => col.key));
    }
    expect(ORGANIC_PRESET.observationKeys).toEqual([
      'sample',
      'test',
      'reagent',
      'observation',
      'inference',
    ]);
    const che05Labels: Record<string, string> = {};
    for (const col of catalogLab('che-05-organic-functional-groups').observationSchema) {
      che05Labels[col.key] = col.label;
    }
    expect(che05Labels.reagent).toBe('Reagent added');
    const zoo02Labels: Record<string, string> = {};
    for (const col of zooLab('zoo-02-urine-analysis').observationSchema) {
      zoo02Labels[col.key] = col.label;
    }
    expect(zoo02Labels).toEqual({
      sample: 'Urine sample',
      test: 'Test performed',
      reagent: 'Reagent used',
      observation: 'Observation',
      inference: 'Inference',
    });
  });

  it('pins catalog-verbatim station labels, unique sample slots and fixed conclusion menus', () => {
    expect(ORGANIC_PRESET.stations.map((station) => station.label)).toEqual([
      'Preliminary',
      'Blue litmus + NaHCO₃',
      'Neutral FeCl₃',
      'Isocyanide test',
      'Dye test',
      '2,4-DNP',
      "Fehling's / Tollens' / Schiff's",
    ]);
    expect(BIO_PRESET.stations.map((station) => station.label)).toEqual([
      'Preliminary',
      'Iodine test',
      "Benedict's test",
      'Biuret test',
    ]);
    expect(URINE_PRESET.stations.map((station) => station.id)).toEqual([...URINE_STATION_IDS]);
    expect(URINE_PRESET.stations.map((station) => station.label)).toEqual([
      'Physical examination',
      'Heat coagulation test',
      "Benedict's test",
      "Rothera's test",
      "Hay's test",
      'Benzidine test',
    ]);
    for (const preset of [ORGANIC_PRESET, BIO_PRESET, URINE_PRESET]) {
      for (const station of preset.stations) {
        expect(station.label.length).toBeGreaterThan(3);
        expect(station.hint.length).toBeGreaterThan(15);
        expect((station.reagent ?? '').length).toBeGreaterThan(3);
      }
      const labels = preset.sampleSlots.map((slot) => slot.label);
      expect(new Set(labels).size).toBe(labels.length);
      const ids = preset.sampleSlots.map((slot) => slot.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(ORGANIC_PRESET.sampleSlots).toBe(ORGANIC_SAMPLE_SLOTS);
    expect(ORGANIC_PRESET.sampleSlots.map((slot) => slot.label)).toEqual([
      'Sample 1',
      'Sample 2',
      'Sample 3',
      'Sample 4',
      'Sample 5',
    ]);
    expect(BIO_PRESET.sampleSlots.map((slot) => slot.label)).toEqual([
      'Sample A',
      'Sample B',
      'Sample C',
      'Sample D',
    ]);
    expect(URINE_PRESET.sampleSlots.map((slot) => slot.label)).toEqual(['Given urine sample']);
    expect(ORGANIC_PRESET.conclusions.map((menu) => menu.id)).toEqual([
      'ttr-org-conclusion-1',
      'ttr-org-conclusion-2',
      'ttr-org-conclusion-3',
      'ttr-org-conclusion-4',
      'ttr-org-conclusion-5',
    ]);
    expect(ORGANIC_PRESET.conclusions[0].options).toEqual([
      'Not identified yet',
      ...ORGANIC_GROUP_IDS.map((group) => ORGANIC_GROUP_LABELS[group]),
    ]);
    expect(URINE_PRESET.conclusions.map((menu) => menu.id)).toEqual([
      'ttr-urn-conclusion-albumin',
      'ttr-urn-conclusion-sugar',
      'ttr-urn-conclusion-ketone',
      'ttr-urn-conclusion-bile-salts',
      'ttr-urn-conclusion-blood',
    ]);
    expect(URINE_PRESET.conclusions[0].label).toBe(
      URINE_CONSTITUENT_LABELS.albumin + ' in the urine sample',
    );
    for (const menu of URN_CONCLUSIONS) {
      expect(menu.options).toEqual(['Not identified yet', 'Present', 'Absent']);
    }
    expect(JSON.stringify(ORGANIC_CONCLUSIONS)).toBe(JSON.stringify(ORGANIC_PRESET.conclusions));
    expect(JSON.stringify(BIO_CONCLUSIONS)).toBe(JSON.stringify(BIO_PRESET.conclusions));
    expect(JSON.stringify(URN_CONCLUSIONS)).toBe(JSON.stringify(URINE_PRESET.conclusions));
  });

  it('ships 7/6/7 plain-string coach steps with unique ids, valid targets and closed vocabulary', () => {
    const checkSteps = (
      steps: readonly {
        id: string;
        targetId?: string;
        text: unknown;
        completion?: { type: string; event?: string; count?: number };
      }[],
      validTargets: readonly string[],
      expectedLength: number,
    ) => {
      expect(steps).toHaveLength(expectedLength);
      expect(new Set(steps.map((step) => step.id)).size).toBe(expectedLength);
      for (const step of steps) {
        expect(typeof step.text).toBe('string');
        expect(MALAYALAM_RE.test(String(step.text))).toBe(false);
        expect(validTargets, step.id + ' -> ' + step.targetId).toContain(step.targetId ?? '');
        const completion = step.completion ?? { type: 'manual' };
        expect(['action', 'readings', 'manual']).toContain(completion.type);
        if (completion.type === 'action') {
          expect(ALLOWED_ACTION_EVENTS).toContain(completion.event ?? '');
        }
        if (completion.type === 'readings') {
          expect(completion.count ?? 0).toBeGreaterThan(0);
        }
      }
    };
    checkSteps(
      ORGANIC_COACH_STEPS,
      ['ttr-org-perform-preliminary', ...ORGANIC_STATION_IDS, 'ttr-org-conclusion-1'],
      7,
    );
    checkSteps(
      BIO_COACH_STEPS,
      ['ttr-bio-perform-preliminary', ...BIO_STATION_IDS, 'ttr-bio-conclusion-a', 'ttr-submit-btn'],
      6,
    );
    checkSteps(
      URN_COACH_STEPS,
      ['ttr-urn-perform-physical', ...URINE_STATION_IDS, 'ttr-urn-conclusion-albumin'],
      7,
    );
    expect(ORGANIC_PRESET.coachSteps).toBe(ORGANIC_COACH_STEPS);
    expect(BIO_PRESET.coachSteps).toBe(BIO_COACH_STEPS);
    expect(URINE_PRESET.coachSteps).toBe(URN_COACH_STEPS);
  });

  it('ships 6 demo frames per preset with no Step prefix and valid stations', () => {
    const families: Array<
      [
        readonly {
          id: string;
          stationId: string;
          caption: string;
          loggedRows: readonly { stationId: string; observation: string; inference: string }[];
        }[],
        readonly string[],
      ]
    > = [
      [ORGANIC_PRESET.demoFrames, ORGANIC_PRESET.stations.map((station) => station.id)],
      [BIO_PRESET.demoFrames, BIO_PRESET.stations.map((station) => station.id)],
      [URINE_PRESET.demoFrames, URINE_PRESET.stations.map((station) => station.id)],
    ];
    for (const [demoFrames, stationIds] of families) {
      expect(demoFrames).toHaveLength(6);
      expect(new Set(demoFrames.map((frame) => frame.id)).size).toBe(6);
      for (const frame of demoFrames) {
        expect(frame.caption.startsWith('Step ')).toBe(false);
        expect(frame.caption.length).toBeGreaterThan(30);
        expect(stationIds).toContain(frame.stationId);
        expect(frame.loggedRows.length).toBeGreaterThan(0);
        for (const row of frame.loggedRows) expect(stationIds).toContain(row.stationId);
      }
    }
    expect(ORGANIC_DEMO_FRAMES).toBe(ORGANIC_PRESET.demoFrames);
    expect(BIO_DEMO_FRAMES).toBe(BIO_PRESET.demoFrames);
    expect(URN_DEMO_FRAMES).toBe(URINE_PRESET.demoFrames);
  });

  it('keeps min-h-11 on the form rows, the sample-set hook and the salt DOM-facing strings', () => {
    const formSource =
      Object.entries(RAW_SOURCE).find(([path]) => path.endsWith('AnalysisForm.tsx'))?.[1] ?? '';
    expect(formSource).toContain('min-h-11');
    expect(formSource).toContain('data-ttr-sample-set');
    expect(SALT_PRESET.submitLabel).toBe('Submit Attempt & Grade (2 Verified Marks)');
    expect(ORGANIC_PRESET.submitLabel).toBe('Submit Attempt & Grade (2 Verified Marks)');
    expect(BIO_PRESET.submitLabel).toBe('Submit Attempt');
    expect(URINE_PRESET.submitLabel).toBe('Submit Attempt');
    expect(getRackLabWiring('che-04-salt-analysis').vivaBadge).toBe('2 verified marks');
    expect(getRackLabWiring('che-05-organic-functional-groups').vivaBadge).toBe('2 verified marks');
    expect(getRackLabWiring('zoo-01-biomolecule-tests').vivaBadge).toBe('Practice self-check');
    expect(getRackLabWiring('zoo-02-urine-analysis').vivaBadge).toBe('Practice self-check');
    expect(getRackLabWiring('zoo-01-biomolecule-tests').vivaFootnote).toBe(ZOO_01_RUBRIC_NOTE);
    expect(getRackLabWiring('zoo-02-urine-analysis').vivaFootnote).toBe(ZOO_02_RUBRIC_NOTE);
  });

  it('wires honest notes, readiness, submit metadata and the linear unlock walk', () => {
    const organicWiring = getRackLabWiring('che-05-organic-functional-groups');
    const conclusions: Record<string, string | null> = {};
    for (const slot of ORGANIC_SAMPLE_SLOT_IDS) {
      conclusions['ttr-org-conclusion-' + slot] = ORGANIC_GROUP_LABELS[LEARN_ORGANIC.assignment[slot]];
    }
    const organicRows: Array<{ stationId: string; sampleId: string; observation: string; inference: string }> = [];
    for (const slot of ORGANIC_SAMPLE_SLOT_IDS) {
      for (const stationId of ORGANIC_STATION_IDS) {
        organicRows.push({
          stationId,
          sampleId: 'ttr-org-sample-' + slot,
          observation: organicStationObservationFor(LEARN_ORGANIC, stationId, slot),
          inference: organicStationInferenceFor(LEARN_ORGANIC, stationId, slot),
        });
      }
    }
    const organicInput = {
      vivaCorrect: true,
      vivaAnswered: true,
      rows: organicRows,
      conclusions,
      formulaInput: '',
    };
    const gradedOrganic = organicWiring.grade(organicInput, LEARN_ORGANIC);
    expect(gradedOrganic.breakdown.maxTotal).toBe(2);
    expect(gradedOrganic.breakdown.earnedTotal).toBe(2);
    expect(gradedOrganic.notes).toEqual(['practice-readiness-items:5/5']);
    expect(organicWiring.buildReadiness(organicInput, LEARN_ORGANIC)).toHaveLength(5);
    const organicMeta = organicWiring.buildSubmitMeta(organicInput, LEARN_ORGANIC, 123);
    expect(JSON.parse(String(organicMeta.trueAssignment))).toEqual({
      '1': 'Carboxylic acid (RCOOH)',
      '2': 'Phenol (ArOH)',
      '3': 'Aniline (ArNH₂)',
      '4': 'Aldehyde (RCHO)',
      '5': 'Ketone (R₂CO)',
    });
    expect(organicMeta.attemptId).toBe('LHM-0000007B');
    expect(organicWiring.conclusions(ORGANIC_PRESET)).toHaveLength(5);
    expect(organicWiring.formulaInput).toBeNull();
    expect(organicWiring.stages.order).toEqual(['samples', 'screening', 'report']);
    const organicStart = organicWiring.computeStationUnlocked(ORGANIC_PRESET, false, []);
    expect(organicStart['ttr-org-stn-preliminary']).toBe(true);
    expect(organicStart['ttr-org-stn-litmus-nahco3']).toBe(false);
    const organicStep1 = organicWiring.computeStationUnlocked(ORGANIC_PRESET, false, [
      { stationId: 'ttr-org-stn-preliminary', sampleId: 'ttr-org-sample-1', observation: '', inference: '' },
    ]);
    expect(organicStep1['ttr-org-stn-litmus-nahco3']).toBe(true);
    expect(organicStep1['ttr-org-stn-fecl3']).toBe(false);

    const saltWiring = getRackLabWiring('che-04-salt-analysis');
    expect(saltWiring.conclusions(SALT_PRESET)).toHaveLength(2);
    expect(saltWiring.formulaInput).toBe(SALT_PRESET.formulaInput);
    expect(saltWiring.stages.order).toEqual(ANALYSIS_STAGE_ORDER);
    expect(saltWiring.stages.labels).toBe(ANALYSIS_STAGE_LABELS);
    expect(saltWiring.stages.derive({ setupDone: false, rows: [] })).toBe('preliminary');
    const saltMeta = saltWiring.buildSubmitMeta(
      { vivaCorrect: false, vivaAnswered: false, rows: [], conclusions: {}, formulaInput: '' },
      LEARN_SALT,
      123,
    );
    expect(Object.keys(saltMeta)).toEqual([
      'trueAnion',
      'trueCation',
      'trueFormula',
      'trueName',
      'selectedAnion',
      'selectedCation',
      'selectedFormula',
      'attemptId',
    ]);
    expect(saltMeta.trueFormula).toBe('CuSO₄');
    const saltStart = saltWiring.computeStationUnlocked(SALT_PRESET, false, []);
    expect(saltStart['ttr-stn-preliminary']).toBe(true);
    expect(saltStart['ttr-stn-dilute-hcl']).toBe(false);
    const saltReady = saltWiring.computeStationUnlocked(SALT_PRESET, true, []);
    expect(saltReady['ttr-stn-dilute-hcl']).toBe(true);
    expect(saltReady['ttr-stn-zero-group']).toBe(false);

    const bioWiring = getRackLabWiring('zoo-01-biomolecule-tests');
    const bioMeta = bioWiring.buildSubmitMeta(
      { vivaCorrect: false, vivaAnswered: false, rows: [], conclusions: {}, formulaInput: '' },
      LEARN_BIO,
      123,
    );
    expect(JSON.parse(String(bioMeta.trueAssignment))).toEqual({
      A: 'Starch',
      B: 'Glucose (reducing sugar)',
      C: 'Protein (albumin)',
      D: 'Distilled water (control)',
    });
    expect(bioWiring.stages.order).toEqual(['setup', 'tests', 'report']);
    expect(bioWiring.vivaFootnote).toBe(ZOO_01_RUBRIC_NOTE);

    const urineWiring = getRackLabWiring('zoo-02-urine-analysis');
    const urineMeta = urineWiring.buildSubmitMeta(
      { vivaCorrect: false, vivaAnswered: false, rows: [], conclusions: {}, formulaInput: '' },
      LEARN_URINE,
      123,
    );
    expect(JSON.parse(String(urineMeta.trueConstituents))).toEqual(['Albumin']);
    expect(urineWiring.stages.order).toEqual(['physical', 'tests', 'report']);
    expect(urineWiring.vivaFootnote).toBe(ZOO_02_RUBRIC_NOTE);

    const bioGraded = bioWiring.grade(
      {
        vivaCorrect: true,
        vivaAnswered: true,
        rows: [],
        conclusions: {},
        formulaInput: '',
      },
      LEARN_BIO,
    );
    expect(bioGraded.breakdown.maxTotal).toBe(4);
    expect(bioGraded.breakdown.earnedTotal).toBe(1);
    expect(bioGraded.notes).toContain(ZOO_01_RUBRIC_NOTE);
  });
});

/* ================================ 24 ===================================== */

describe('24. Catalog, index and relabel parity', () => {
  it('completes che-05 to a 17-key live row with honest marks and verbatim content', () => {
    const lab = catalogLab('che-05-organic-functional-groups');
    expect(lab.status).toBe('live');
    expect(lab.marks).toBeNull();
    expect(lab.section).toBe('organic');
    expect(lab.apparatusId).toBe('app-test-tube-rack');
    expect(lab.imperfectionsSupported).toEqual(['reactionDelay']);
    expect(Object.keys(lab)).toHaveLength(17);
    expect(lab.vivaBank?.map((item) => item.id)).toEqual([
      'che-05-v1',
      'che-05-v2',
      'che-05-v3',
      'che-05-v4',
    ]);
    expect(lab.vivaBank?.map((item) => item.difficulty)).toEqual([
      'easy',
      'easy',
      'medium',
      'hard',
    ]);
    expect(lab.faultDebugger?.map((item) => item.id)).toEqual([
      'che-05-f1',
      'che-05-f2',
      'che-05-f3',
    ]);
    for (const item of lab.vivaBank ?? []) {
      expect(item.question.length).toBeGreaterThan(10);
      expect(item.answer.length).toBeGreaterThan(20);
    }
    for (const item of lab.faultDebugger ?? []) {
      expect(item.symptom.length).toBeGreaterThan(10);
      expect(item.cause.length).toBeGreaterThan(10);
      expect(item.fix.length).toBeGreaterThan(10);
    }
    expect(lab.videoSlot).toBeNull();
    expect(lab.graphSchema).toBeNull();
    expect(lab.observationSchema).toEqual([
      { key: 'sample', label: 'Sample', unit: '', inputType: 'text' },
      { key: 'test', label: 'Test performed', unit: '', inputType: 'text' },
      { key: 'reagent', label: 'Reagent added', unit: '', inputType: 'text' },
      { key: 'observation', label: 'Observation', unit: '', inputType: 'text' },
      { key: 'inference', label: 'Inference (functional group)', unit: '', inputType: 'text' },
    ]);
    const blueprint = lab.recordBlueprint;
    expect(blueprint.aim).toBe(lab.aim);
    expect(blueprint.principle).toBe(lab.principleAndFormula.summary);
    expect(blueprint.formulas).toEqual(lab.principleAndFormula.formulas);
    expect(blueprint.diagramNote?.length).toBeGreaterThan(60);
    expect(blueprint.tabularNote).toContain('Tabulate the sample, the test performed, the reagent added');
    expect(blueprint.calculation).toContain('RCOOH + NaHCO₃');
    expect(blueprint.result).toContain('Sample 1 contains ______ (functional group)');
    expect(blueprint.apparatus).toEqual([
      'Test tubes, test tube stand, holder and droppers',
      'Five organic samples and distilled water',
      "Blue litmus paper, NaHCO₃, neutral FeCl₃, 2,4-DNP, Fehling's, Tollens' and Schiff's reagents",
      'Diazotised sulphanilic acid, β-naphthol, CHCl₃ and alcoholic KOH',
      'Water bath, burner and test tube clamp',
    ]);
    expect(blueprint.procedure).toEqual([
      'Label the five given samples and note their colour and smell.',
      'Test each sample with blue litmus and then with a pinch of NaHCO₃; brisk effervescence confirms a carboxylic acid.',
      'Add neutral FeCl₃ solution to each remaining sample; a violet colour confirms phenol. Confirm with the dye test using diazotised sulphanilic acid and β-naphthol.',
      'Warm a sample with CHCl₃ and alcoholic KOH; the offensive mustard-oil smell of an isocyanide confirms aniline. Perform the dye test as a confirmatory test.',
      'For the remaining samples add 2,4-DNP reagent; an orange-red precipitate indicates an aldehyde or ketone. Warm with Fehling\'s solution (and Tollens\' / Schiff\'s reagent) — a red-brown precipitate or silver mirror confirms an aldehyde; no reaction confirms a ketone.',
    ]);
  });

  it('flips zoo-01 live with every other field intact', () => {
    const lab = zooLab('zoo-01-biomolecule-tests');
    expect(lab.status).toBe('live');
    expect(lab.marks).toBeNull();
    expect(lab.section).toBe('biochemistry');
    expect(lab.apparatusId).toBe('app-lab-table');
    expect(lab.imperfectionsSupported).toEqual(['reactionDelay']);
    expect(Object.keys(lab)).toHaveLength(17);
    expect(lab.vivaBank?.map((item) => item.id)).toEqual([
      'zoo-01-v1',
      'zoo-01-v2',
      'zoo-01-v3',
      'zoo-01-v4',
    ]);
    expect(lab.faultDebugger?.map((item) => item.id)).toEqual([
      'zoo-01-f1',
      'zoo-01-f2',
      'zoo-01-f3',
    ]);
    expect(lab.videoSlot).toBeNull();
    expect(lab.title).toBe('Biomolecule Tests: Starch, Reducing Sugar & Protein');
    expect(lab.recordBlueprint.result).toContain('Sample A contains starch');
    expect(lab.observationSchema).toHaveLength(5);
  });

  it('completes zoo-02 to a 17-key live row with verbatim content', () => {
    const lab = zooLab('zoo-02-urine-analysis');
    expect(lab.status).toBe('live');
    expect(lab.marks).toBeNull();
    expect(lab.section).toBe('biochemistry');
    expect(lab.apparatusId).toBe('app-lab-table');
    expect(lab.imperfectionsSupported).toEqual(['reactionDelay']);
    expect(Object.keys(lab)).toHaveLength(17);
    expect(lab.vivaBank?.map((item) => item.id)).toEqual([
      'zoo-02-v1',
      'zoo-02-v2',
      'zoo-02-v3',
      'zoo-02-v4',
    ]);
    expect(lab.vivaBank?.map((item) => item.difficulty)).toEqual([
      'easy',
      'easy',
      'medium',
      'hard',
    ]);
    expect(lab.faultDebugger?.map((item) => item.id)).toEqual([
      'zoo-02-f1',
      'zoo-02-f2',
      'zoo-02-f3',
    ]);
    expect(lab.videoSlot).toBeNull();
    const blueprint = lab.recordBlueprint;
    expect(blueprint.aim).toBe(lab.aim);
    expect(blueprint.principle).toBe(lab.principleAndFormula.summary);
    expect(blueprint.formulas).toEqual(lab.principleAndFormula.formulas);
    expect(blueprint.diagramNote?.length).toBeGreaterThan(60);
    expect(blueprint.tabularNote).toContain('Tabulate the urine sample, the test performed, the reagent used');
    expect(blueprint.calculation).toContain('turbidity in the heated upper part means albumin');
    expect(blueprint.result).toContain('The given urine sample contains ______');
    expect(blueprint.apparatus).toEqual([
      'Test tubes, test tube stand, holder, droppers and glass rod',
      'Given urine samples and distilled water',
      "Dilute acetic acid, Benedict's reagent, sodium nitroprusside, ammonium sulphate, liquor ammonia, sulphur powder and benzidine reagent",
      'Burner, boiling water bath, thermometer and filter paper',
    ]);
    expect(blueprint.procedure).toEqual([
      'Note the colour, smell and appearance (clear/turbid) and test the pH of each urine sample with litmus or pH paper.',
      'Heat coagulation test for albumin: acidify 5 mL urine with a few drops of dilute acetic acid and heat the upper part of the tube gently; note turbidity or a white coagulum.',
      "Benedict's test for sugar: add 1 mL urine to 2 mL Benedict's reagent and boil in a water bath for 2 minutes; note any green, yellow, orange or brick-red precipitate.",
      "Rothera's test for ketone bodies: saturate 5 mL urine with ammonium sulphate, add a little sodium nitroprusside and then liquor ammonia slowly along the side; a purple permanganate ring at the junction indicates ketone bodies.",
      "Hay's test for bile salts: sprinkle a pinch of sulphur powder on the surface of urine in a test tube; if the particles sink, bile salts are present.",
      'Benzidine test for blood: add benzidine reagent and hydrogen peroxide to urine; a blue or blue-green colour indicates blood. Record all observations in a table with inferences.',
    ]);
  });

  it('flips the three index rows live, keeps labCount 5/4 and the zoology rubric byte-identical', () => {
    for (const id of [
      'che-05-organic-functional-groups',
      'zoo-01-biomolecule-tests',
      'zoo-02-urine-analysis',
    ]) {
      expect(syllabusIndex.labs.find((row) => row.id === id)?.status, id).toBe('live');
    }
    expect(syllabusIndex.subjects.find((entry) => entry.subject === 'chemistry')?.labCount).toBe(5);
    expect(syllabusIndex.subjects.find((entry) => entry.subject === 'zoology')?.labCount).toBe(4);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'chemistry' && entry.status === 'live'),
    ).toHaveLength(5);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'zoology' && entry.status === 'live'),
    ).toHaveLength(4);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'physics' && entry.status === 'live'),
    ).toHaveLength(19);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'botany' && entry.status === 'live'),
    ).toHaveLength(10);
    expect(zoologyCatalog.rubric.totalMarks).toBe(20);
    expect(zoologyCatalog.rubric.recordMarks).toBeNull();
    expect(zoologyCatalog.rubric.vivaMarks).toBeNull();
    expect(zoologyCatalog.rubric.preGateMarks).toBeNull();
    expect(zoologyCatalog.rubric.internalSplitStatus).toBe('pending_official_circular_verification');
    for (const criterion of zoologyCatalog.rubric.criteria) {
      if (criterion.id === 'total') expect(criterion.marks).toBe(20);
      else expect(criterion.marks).toBeNull();
    }
    expect(zoologyCatalog.sectionOrder).toEqual(['biochemistry', 'spotter', 'histology-models']);
    expect(zoologyCatalog.version).toBe('1.0.0');
    expect(zooLab('zoo-03-specimen-spotters').status).toBe('live');
    expect(zooLab('zoo-04-histology-models').status).toBe('live');
  });

  it('applies the declared organic-criterion relabel in the catalog, its index mirror and SECTION_LABELS', () => {
    const organicCriterion = chemistryCatalog.rubric.criteria.find(
      (criterion) => criterion.id === 'organic',
    );
    expect(organicCriterion?.label).toBe('Organic functional group tests');
    expect(organicCriterion?.note).toBe(
      'Record- and viva-linked content: the PE question paper carries no separate organic question, so no exam sub-marks apply (record-book organic reactions + viva awareness only).',
    );
    expect(organicCriterion?.marks).toBeNull();
    expect(organicCriterion?.verified).toBe(false);
    const indexChemistry = syllabusIndex.subjects.find(
      (entry) => entry.subject === 'chemistry',
    ) as unknown as {
      rubric: {
        criteria: Array<{
          id: string;
          label: string;
          note?: string;
          marks: number | null;
          verified: boolean;
        }>;
      };
    };
    const mirrored = indexChemistry.rubric.criteria.find((criterion) => criterion.id === 'organic');
    expect(mirrored?.label).toBe(organicCriterion?.label);
    expect(mirrored?.note).toBe(organicCriterion?.note);
    expect(mirrored?.marks).toBeNull();
    expect(mirrored?.verified).toBe(false);
    expect(SECTION_LABELS.organic.label).toBe('Organic');
    expect(SECTION_LABELS.organic.long).toBe('Organic, Functional group tests — Record & viva linked');
  });

  it('keeps all three catalog rows free of Malayalam Unicode', () => {
    for (const lab of [
      catalogLab('che-05-organic-functional-groups'),
      zooLab('zoo-01-biomolecule-tests'),
      zooLab('zoo-02-urine-analysis'),
    ]) {
      expect(MALAYALAM_RE.test(JSON.stringify(lab)), lab.id).toBe(false);
    }
  });

  it('covers the four new rig modules with the raw-source audit and keeps every hex zero-blue', () => {
    for (const suffix of [
      'organicGroupsLab.ts',
      'biomoleculeTestsLab.ts',
      'urineAnalysisLab.ts',
      'rackLabWiring.ts',
    ]) {
      expect(
        Object.keys(RAW_SOURCE).some((path) => path.endsWith(suffix)),
        suffix,
      ).toBe(true);
    }
    for (const hex of Object.values(RACK_PALETTE_ADDITIONS)) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex), hex).toBe(false);
    }
    const allHexes = listTestTubeRackHexes();
    expect(allHexes).toContain('#CFCFCF');
    expect(allHexes).toContain('#E08A3C');
    for (const hex of allHexes) expect(isBlueDominantHex(hex), hex).toBe(false);
    expect(TTR_PALETTE_HEXES.length).toBe(allHexes.length);
  });
});
