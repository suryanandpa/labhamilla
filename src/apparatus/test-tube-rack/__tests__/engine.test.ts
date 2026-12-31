import { describe, expect, it } from 'vitest';
import catalogJson from '@data/syllabus/chemistry/catalog.json';
import indexJson from '@/data/syllabusIndex.data.json';
import { hasApparatus } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import {
  ANION_IDS,
  ANION_LABELS,
  ANION_STATION_IDS,
  CATION_GROUP_OF,
  CATION_IDS,
  CATION_LABELS,
  CATION_STATION_IDS,
  CATION_WALK_STATION_IDS,
  LEARN_SALT,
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
  anionHitRecorded,
  buildSaltReadinessChecklist,
  cationGroupHitRecorded,
  computeReactionDelayMs,
  confirmatoryFor,
  formulaChargeBalanced,
  formulaMatches,
  generateSaltSpec,
  gradeSaltAttempt,
  ionCharges,
  isAnionConfirmedInference,
  isPositiveCationInference,
  isSolublePair,
  listTestTubeRackHexes,
  normalizeFormulaInput,
  pickSaltViva,
  preliminaryAppearanceFor,
  saltFormula,
  saltName,
  saltVivaOptionOrder,
  stationInferenceFor,
  stationLabel,
  stationObservationFor,
  vivaConclusionLeaksSalt,
  type SaltGradeInput,
  type SaltSpec,
  type SaltVivaPoolPrompt,
  type StationLogRow,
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
    criteria: Array<{ id: string; label: string; marks: number | null; verified: boolean }>;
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
    expect(lab.apparatusId).toBe('app-test-tube-rack');
    expect(hasApparatus('app-test-tube-rack')).toBe(true);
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

  it('keeps che-04 apparatus/procedure byte-identical (plus the sanctioned FeSO₄ completion) and the typo fix', () => {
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
      'Carry out the preliminary tests and systematic anion tests with dilute HCl, conc. H₂SO₄, BaCl₂, AgNO₃ and lime water as appropriate; confirm the anion with a specific test.',
      'Test the aqueous solution with group reagents from Group I to Group VI, one by one, and record the precipitate or colour change in each case.',
      'Perform the confirmatory test for the cation indicated by the group analysis and confirm it with the anion.',
      'Write the inferences in tabular form and deduce the chemical formula and name of the salt with balanced charges.',
    ]);
    expect(lab.principleAndFormula.formulas[1]).toContain('MgSO₄ / (NH₄)₂HPO₄ (VI)');
    expect(lab.principleAndFormula.formulas[1]).not.toContain('NH₄₂HPO₄');
    expect(lab.principleAndFormula.requiresPreGate).toBeUndefined();
  });

  it('keeps che-05 and the other chemistry rows intact while chemistry live reaches 4', () => {
    const che05 = catalogLab('che-05-organic-functional-groups');
    expect(che05.status).toBe('shell-ready');
    expect(che05.marks).toBeNull();
    expect(Object.keys(che05)).toHaveLength(14);
    expect(che05.observationSchema.map((col) => col.key)).toEqual([
      'sample',
      'test',
      'reagent',
      'observation',
      'inference',
    ]);
    expect(che05.vivaBank).toBeUndefined();
    expect(che05.faultDebugger).toBeUndefined();
    expect(chemistryCatalog.labs).toHaveLength(5);
    for (const id of [
      'che-01-kmno4-oxalic-titration',
      'che-02-acidimetry-titration',
      'che-03-alkalimetry-titration',
    ]) {
      expect(catalogLab(id).status).toBe('live');
    }
    expect(syllabusIndex.labs.find((row) => row.id === 'che-04-salt-analysis')?.status).toBe('live');
    expect(syllabusIndex.labs.find((row) => row.id === 'che-05-organic-functional-groups')?.status).toBe('shell-ready');
    expect(syllabusIndex.subjects.find((entry) => entry.subject === 'chemistry')?.labCount).toBe(5);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'chemistry' && entry.status === 'live'),
    ).toHaveLength(4);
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
