import { describe, expect, it } from 'vitest';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import chemistryCatalog from '@data/syllabus/chemistry/catalog.json';
import syllabusIndex from '@/data/syllabusIndex.data.json';
import {
  EMPTY_PRE_GATE_CHECKS,
  FLASK_FILL,
  FLASK_STATE_LABELS,
  PRE_GATE_ITEMS,
  TITRATION_VIVA_BANK,
  buildReadinessChecklist,
  countPreGateChecks,
  deriveFlaskState,
  emptyPreGateChecksFor,
  generateTitrationSpec,
  isEndpointReached,
  isPreGateComplete,
  listTitrationHexes,
  pickTitrationViva,
  preGateEarnedMarks,
  preGateItemsFor,
  resultsFromTitre,
  trialObservationValues,
  vivaBankFor,
  type FlaskState,
} from '../engine';
import {
  TITRATION_COACH_STEPS,
  TITRATION_DEMO_FRAMES,
  coachStepsFor,
  demoFramesFor,
} from '../titrationCoachSteps';
import {
  CHE_01_PRESET,
  CHE_02_PRESET,
  CHE_03_PRESET,
  EQUIVALENT_MASSES,
  TITRATION_PRESETS,
  getTitrationPreset,
  listPresetHexes,
  type TitrationPreset,
} from '../titrationPresets';

interface CatalogLab {
  id: string;
  status: string;
  marks: number | null;
  apparatusId: string;
  imperfectionsSupported: string[];
  observationSchema?: Array<{ key: string }>;
  vivaBank?: Array<{ id: string; difficulty: string; question: string; answer: string }>;
  faultDebugger?: Array<{ id: string; symptom: string; cause: string; fix: string }>;
  principleAndFormula?: { summary: string; formulas: string[] };
  recordBlueprint?: {
    aim?: string;
    apparatus?: string[];
    principle?: string;
    formulas?: string[];
    diagramNote?: string;
    procedure?: string[];
    tabularNote?: string;
    calculation?: string;
    result?: string;
  };
}

interface CatalogShape {
  rubric: {
    totalMarks: number;
    recordMarks: number;
    vivaMarks: number;
    preGateMarks: number;
    internalSplitStatus: string;
    criteria: Array<{ id: string; marks: number | null; verified: boolean }>;
  };
  labs: CatalogLab[];
}

const catalog = chemistryCatalog as unknown as CatalogShape;
const index = syllabusIndex as unknown as { labs: Array<{ id: string; status: string }> };
const catalogLab = (id: string): CatalogLab => {
  const lab = catalog.labs.find((entry) => entry.id === id);
  if (!lab) throw new Error('missing catalog lab ' + id);
  return lab;
};

const ALL_PRESETS: readonly TitrationPreset[] = [CHE_01_PRESET, CHE_02_PRESET, CHE_03_PRESET];
const MALAYALAM = /[\u0D00-\u0D7F]/;

const comfortInput = (overrides: Partial<Parameters<typeof deriveFlaskState>[0]> = {}) => ({
  deliveredHundredths: 1600,
  vTrueHundredths: 1600,
  acidAdded: true,
  temperatureC: 27,
  swirled: true,
  ...overrides,
});

function collectStrings(value: unknown, sink: string[]): void {
  if (typeof value === 'string') {
    if (value.length > 0) sink.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, sink);
    return;
  }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value as Record<string, unknown>)) collectStrings(item, sink);
  }
}

/* -------------------------------------------------------------------------- */

describe('1. Preset lookup', () => {
  it('resolves all three lab ids from TITRATION_PRESETS', () => {
    expect(Object.keys(TITRATION_PRESETS).sort()).toEqual([
      'che-01-kmno4-oxalic-titration',
      'che-02-acidimetry-titration',
      'che-03-alkalimetry-titration',
    ]);
    for (const preset of ALL_PRESETS) {
      expect(getTitrationPreset(preset.labId)).toBe(preset);
      expect(TITRATION_PRESETS[preset.labId]).toBe(preset);
    }
  });

  it('falls back to the che-01 preset for unknown lab ids', () => {
    expect(getTitrationPreset('not-a-real-lab')).toBe(CHE_01_PRESET);
    expect(getTitrationPreset('')).toBe(CHE_01_PRESET);
    expect(getTitrationPreset('che-99-unknown')).toBe(CHE_01_PRESET);
  });

  it('keeps che-01 on the titration rig and che-02/che-03 on the Lab Table', () => {
    const rigLabs = catalog.labs
      .filter((lab) => lab.apparatusId === 'app-titration-rig')
      .map((lab) => lab.id);
    const tableLabs = catalog.labs
      .filter((lab) => lab.apparatusId === 'app-lab-table')
      .map((lab) => lab.id);
    expect(rigLabs).toContain(CHE_01_PRESET.labId);
    for (const preset of [CHE_02_PRESET, CHE_03_PRESET]) {
      expect(tableLabs).toContain(preset.labId);
    }
  });
});

/* -------------------------------------------------------------------------- */

describe('2. Meniscus direction per preset', () => {
  it('reads che-01 at the upper meniscus', () => {
    expect(CHE_01_PRESET.titrant.meniscusRead).toBe('upper');
    expect(CHE_01_PRESET.titrant.meniscusLabel).toBe('Upper meniscus');
  });

  it('reads che-02 and che-03 at the lower meniscus', () => {
    for (const preset of [CHE_02_PRESET, CHE_03_PRESET]) {
      expect(preset.titrant.meniscusRead).toBe('lower');
      expect(preset.titrant.meniscusLabel).toBe('Lower meniscus');
    }
  });
});

/* -------------------------------------------------------------------------- */

describe('3. Indicator identity & endpoint colour path', () => {
  it('che-02 uses phenolphthalein: colourless -> permanent pale pink', () => {
    expect(CHE_02_PRESET.indicator.kind).toBe('phenolphthalein');
    expect(CHE_02_PRESET.indicator.name).toBe('Phenolphthalein');
    expect(CHE_02_PRESET.indicator.dropsButtonLabel).toBeTruthy();
    expect(CHE_02_PRESET.flaskLabels.colourless).toBeTruthy();
    expect(CHE_02_PRESET.flaskLabels['pale-pink']).toBe('Permanent pale pink');
    expect(deriveFlaskState(comfortInput({ deliveredHundredths: 0 }), CHE_02_PRESET)).toBe('colourless');
    expect(deriveFlaskState(comfortInput(), CHE_02_PRESET)).toBe('pale-pink');
    expect(CHE_02_PRESET.flaskLabels['pale-pink']).not.toMatch(MALAYALAM);
  });

  it('che-03 uses methyl orange: yellow -> permanent orange, overshoot pink-red', () => {
    expect(CHE_03_PRESET.indicator.kind).toBe('methyl-orange');
    expect(CHE_03_PRESET.indicator.name).toBe('Methyl orange');
    expect(CHE_03_PRESET.indicator.dropsButtonLabel).toBeTruthy();
    expect(CHE_03_PRESET.flaskLabels.colourless).toBe('Yellow (methyl orange in NaOH)');
    expect(CHE_03_PRESET.flaskLabels['pale-pink']).toBe('Permanent orange');
    expect(CHE_03_PRESET.flaskLabels['overshoot-magenta']).toBe('Pink-red (overshot)');
    expect(deriveFlaskState(comfortInput({ deliveredHundredths: 0 }), CHE_03_PRESET)).toBe('colourless');
    expect(deriveFlaskState(comfortInput(), CHE_03_PRESET)).toBe('pale-pink');
    expect(deriveFlaskState(comfortInput({ deliveredHundredths: 1760 }), CHE_03_PRESET)).toBe('overshoot-magenta');
    for (const value of Object.values(CHE_03_PRESET.flaskLabels)) {
      expect(value).not.toMatch(MALAYALAM);
    }
  });

  it('keeps che-01 as a self-indicator and che-02/03 without external warming', () => {
    expect(CHE_01_PRESET.indicator.kind).toBe('self');
    expect(CHE_01_PRESET.indicator.dropsButtonLabel).toBeNull();
    expect(CHE_01_PRESET.requiresWarmth).toBe(true);
    expect(CHE_02_PRESET.requiresWarmth).toBe(false);
    expect(CHE_03_PRESET.requiresWarmth).toBe(false);
  });
});

/* -------------------------------------------------------------------------- */

describe('4. che-01 regression (math & palette)', () => {
  it('defaults every spec roll to the explicit che-01 preset across modes and seeds', () => {
    for (const mode of ['learn', 'auto-demo', 'exam'] as const) {
      for (let seed = 1; seed <= 60; seed += 1) {
        expect(generateTitrationSpec(seed, mode)).toEqual(
          generateTitrationSpec(seed, mode, CHE_01_PRESET),
        );
      }
    }
  });

  it('keeps the che-01 benchmarks, palette count and flask defaults unchanged', () => {
    expect(resultsFromTitre(0.1, 1600)).toEqual({ n2: 0.08, massPerLitre: 5.04 });
    expect(listTitrationHexes()).toHaveLength(8);
    for (const state of Object.keys(FLASK_FILL) as FlaskState[]) {
      expect(CHE_01_PRESET.flaskFills[state]).toBe(FLASK_FILL[state]);
      expect(CHE_01_PRESET.flaskLabels[state]).toBe(FLASK_STATE_LABELS[state]);
    }
    expect(CHE_01_PRESET.equivalentMass.value).toBe(63);
    expect(CHE_01_PRESET.guided).toEqual({ n1: 0.1, vTrueHundredths: 1600 });
    expect(TITRATION_DEMO_FRAMES).toBe(demoFramesFor(CHE_01_PRESET));
    expect(TITRATION_COACH_STEPS).toBe(coachStepsFor(CHE_01_PRESET));
  });
});

/* -------------------------------------------------------------------------- */

describe('5. che-02/03 seeded exam specs', () => {
  it('rolls deterministic in-range specs with exact N2 and mass/L for che-02', () => {
    const preset = CHE_02_PRESET;
    const n1Values = new Set<number>();
    for (let seed = 1; seed <= 60; seed += 1) {
      const a = generateTitrationSpec(seed, 'exam', preset);
      const b = generateTitrationSpec(seed, 'exam', preset);
      expect(a).toEqual(b);
      expect(a.n1).toBeGreaterThanOrEqual(0.08);
      expect(a.n1).toBeLessThanOrEqual(0.12);
      expect(Number.isInteger(Math.round(a.n1 * 100))).toBe(true);
      expect(a.vTrueHundredths).toBeGreaterThanOrEqual(1200);
      expect(a.vTrueHundredths).toBeLessThanOrEqual(2400);
      expect(a.vTrueHundredths % 20).toBe(0);
      expect(a.n2True).toBeCloseTo((a.n1 * (a.vTrueHundredths / 100)) / 20, 10);
      expect(a.massPerLitreTrue).toBeCloseTo(a.n2True * 36.5, 3);
      expect(a.equivalentWeight).toBe(36.5);
      expect(Number.isFinite(a.n1)).toBe(true);
      expect(Number.isFinite(a.n2True)).toBe(true);
      expect(Number.isFinite(a.massPerLitreTrue)).toBe(true);
      n1Values.add(a.n1);
    }
    expect(n1Values.size).toBe(5);

    const guided = generateTitrationSpec(7, 'learn', preset);
    expect(guided.n1).toBe(0.1);
    expect(guided.vTrueHundredths).toBe(1600);
    expect(guided.n2True).toBeCloseTo(0.08, 10);
    expect(guided.massPerLitreTrue).toBeCloseTo(2.92, 10);
  });

  it('rolls deterministic in-range specs with exact N2 and mass/L for che-03', () => {
    const preset = CHE_03_PRESET;
    for (let seed = 1; seed <= 60; seed += 1) {
      const a = generateTitrationSpec(seed, 'exam', preset);
      const b = generateTitrationSpec(seed, 'exam', preset);
      expect(a).toEqual(b);
      expect(Math.round(a.n1 * 100)).toBeGreaterThanOrEqual(8);
      expect(Math.round(a.n1 * 100)).toBeLessThanOrEqual(12);
      expect(a.vTrueHundredths).toBeGreaterThanOrEqual(1200);
      expect(a.vTrueHundredths).toBeLessThanOrEqual(2400);
      expect(a.vTrueHundredths % 20).toBe(0);
      expect(a.n2True).toBeCloseTo((a.n1 * (a.vTrueHundredths / 100)) / 20, 10);
      expect(a.massPerLitreTrue).toBeCloseTo(a.n2True * 40, 3);
      expect(a.equivalentWeight).toBe(40);
      expect(Number.isFinite(a.n2True)).toBe(true);
      expect(Number.isFinite(a.massPerLitreTrue)).toBe(true);
    }
    const guided = generateTitrationSpec(7, 'auto-demo', preset);
    expect(guided.n1).toBe(0.1);
    expect(guided.vTrueHundredths).toBe(1600);
    expect(guided.n2True).toBeCloseTo(0.08, 10);
    expect(guided.massPerLitreTrue).toBeCloseTo(3.2, 10);
    expect(resultsFromTitre(0.1, 1600, 20, 40).massPerLitre).toBeCloseTo(3.2, 10);
    expect(resultsFromTitre(0.1, 1600, 20, 36.5).massPerLitre).toBeCloseTo(2.92, 10);
  });
});

/* -------------------------------------------------------------------------- */

describe('6. External-indicator flask state machine', () => {
  it('walks colourless -> endpoint -> overshoot for che-02 and che-03 without temperature gate', () => {
    for (const preset of [CHE_02_PRESET, CHE_03_PRESET]) {
      expect(deriveFlaskState(comfortInput({ deliveredHundredths: 0 }), preset)).toBe('colourless');
      for (const d of [1590, 1595, 1600, 1605, 1610]) {
        expect(deriveFlaskState(comfortInput({ deliveredHundredths: d }), preset)).toBe('pale-pink');
        expect(deriveFlaskState(comfortInput({ deliveredHundredths: d, swirled: false }), preset)).toBe(
          'transient-pink',
        );
      }
      expect(deriveFlaskState(comfortInput({ deliveredHundredths: 1700, swirled: true }), preset)).toBe(
        'overshoot-magenta',
      );
      expect(deriveFlaskState(comfortInput({ deliveredHundredths: 1760, swirled: true }), preset)).toBe(
        'overshoot-magenta',
      );
      expect(deriveFlaskState(comfortInput({ deliveredHundredths: 2100, swirled: true }), preset)).toBe(
        'overshoot-magenta',
      );
      expect(deriveFlaskState(comfortInput({ deliveredHundredths: 1600, temperatureC: 20 }), preset)).toBe(
        'pale-pink',
      );
    }
  });

  it('never reaches the endpoint without the indicator (acidAdded=false)', () => {
    for (const preset of [CHE_02_PRESET, CHE_03_PRESET]) {
      const noIndicator = comfortInput({ acidAdded: false });
      expect(deriveFlaskState(noIndicator, preset)).not.toBe('pale-pink');
      expect(isEndpointReached(noIndicator, preset)).toBe(false);
      expect(deriveFlaskState(noIndicator, preset)).not.toBe('muddy-brown');
      expect(
        deriveFlaskState(comfortInput({ acidAdded: false, deliveredHundredths: 2100 }), preset),
      ).not.toBe('muddy-brown');
    }
  });

  it('keeps the che-01 muddy-brown path reachable', () => {
    expect(
      deriveFlaskState(comfortInput({ deliveredHundredths: 1751, temperatureC: 65 }), CHE_01_PRESET),
    ).toBe('muddy-brown');
    expect(
      deriveFlaskState(comfortInput({ deliveredHundredths: 50, acidAdded: false }), CHE_01_PRESET),
    ).toBe('muddy-brown');
    expect(
      deriveFlaskState(comfortInput({ deliveredHundredths: 1600, temperatureC: 65 }), CHE_01_PRESET),
    ).toBe('pale-pink');
  });
});

/* -------------------------------------------------------------------------- */

describe('7. Observation keys (catalog verified)', () => {
  it('matches the chemistry catalog observationSchema key order for every preset', () => {
    for (const preset of ALL_PRESETS) {
      const lab = catalogLab(preset.labId);
      const schemaKeys = (lab.observationSchema ?? []).map((column) => column.key);
      expect(schemaKeys.length).toBe(5);
      expect([...preset.observationKeys]).toEqual(schemaKeys);
      expect(preset.titrand.observationVolumeKey).toBe(schemaKeys[1]);
    }
  });

  it('emits row keys in preset catalog order with identical formatting', () => {
    for (const preset of ALL_PRESETS) {
      const values = trialObservationValues(
        { trial: 2, initialHundredths: 0, finalHundredths: 1600 },
        preset,
      );
      expect(Object.keys(values)).toEqual([...preset.observationKeys]);
      expect(values[preset.observationKeys[0]]).toBe(2);
      expect(values[preset.observationKeys[1]]).toBe('20');
      expect(values[preset.observationKeys[2]]).toBe('0.00');
      expect(values[preset.observationKeys[3]]).toBe('16.00');
      expect(values[preset.observationKeys[4]]).toBe('16.00');
    }
  });
});

/* -------------------------------------------------------------------------- */

describe('8. Catalog + index flips (honest marks: null)', () => {
  it('flips only che-02/che-03 to live with marks null and apparatus on the Lab Table', () => {
    for (const id of ['che-02-acidimetry-titration', 'che-03-alkalimetry-titration']) {
      const lab = catalogLab(id);
      expect(lab.status).toBe('live');
      expect(lab.marks).toBeNull();
      expect(lab.apparatusId).toBe('app-lab-table');
      expect(lab.imperfectionsSupported).toEqual([
        'buretteOvershoot',
        'parallaxOffset',
        'reactionDelay',
      ]);
    }
    expect(catalogLab('che-01-kmno4-oxalic-titration').status).toBe('live');
    expect(catalogLab('che-01-kmno4-oxalic-titration').apparatusId).toBe('app-titration-rig');
    expect(catalogLab('che-04-salt-analysis').status).toBe('live');
    expect(catalogLab('che-05-organic-functional-groups').status).toBe('live');
  });

  it('keeps the verified 4/2/3 rubric and null quantitative sub-marks untouched', () => {
    const rubric = catalog.rubric;
    expect(rubric.recordMarks).toBe(4);
    expect(rubric.vivaMarks).toBe(2);
    expect(rubric.preGateMarks).toBe(3);
    expect(rubric.totalMarks).toBe(40);
    expect(rubric.internalSplitStatus).toBe('pending_official_circular_verification');
    const quantitative = rubric.criteria.find((criterion) => criterion.id === 'quantitative');
    expect(quantitative?.marks).toBeNull();
    expect(quantitative?.verified).toBe(false);
  });

  it('completes vivaBank, faultDebugger and recordBlueprint for che-02 and che-03', () => {
    for (const id of ['che-02-acidimetry-titration', 'che-03-alkalimetry-titration']) {
      const lab = catalogLab(id);
      expect(lab.vivaBank).toHaveLength(4);
      expect(new Set((lab.vivaBank ?? []).map((item) => item.id)).size).toBe(4);
      expect(lab.faultDebugger).toHaveLength(3);
      expect(new Set((lab.faultDebugger ?? []).map((item) => item.id)).size).toBe(3);
      const blueprint = lab.recordBlueprint;
      expect(blueprint?.aim).toBeTruthy();
      expect(blueprint?.principle).toBeTruthy();
      expect(blueprint?.formulas?.length).toBeGreaterThan(0);
      expect(blueprint?.diagramNote).toContain('lower meniscus');
      expect(blueprint?.tabularNote).toContain('Report the mean of concordant values only');
      expect(blueprint?.procedure?.length).toBeGreaterThan(0);
      expect(blueprint?.apparatus?.length).toBeGreaterThan(0);
      expect(blueprint?.calculation).toBeTruthy();
      expect(blueprint?.result).toContain('Normality of the given solution');
    }
    expect(catalogLab('che-02-acidimetry-titration').recordBlueprint?.calculation).toContain('36.5');
    expect(catalogLab('che-03-alkalimetry-titration').recordBlueprint?.calculation).toContain('40');
  });

  it('applies the three surgical che-03 indicator wording fixes', () => {
    const lab = catalogLab('che-03-alkalimetry-titration');
    expect(lab.principleAndFormula?.summary?.toLowerCase()).toContain('methyl orange');
    expect(lab.principleAndFormula?.summary).toContain('permanent orange');
    expect(lab.principleAndFormula?.summary).toContain('accepted alternative');
    expect(lab.principleAndFormula?.summary).not.toContain('pipetted into the conical flask with phenolphthalein');
    expect(lab.recordBlueprint?.apparatus).toContain('Given NaOH solution and methyl orange indicator');
    expect(lab.recordBlueprint?.procedure?.some((step) => step.includes('methyl orange; the solution turns yellow'))).toBe(
      true,
    );
    expect(
      lab.recordBlueprint?.procedure?.some((step) => step.includes('permanent orange; note the final reading (lower meniscus)')),
    ).toBe(true);
  });

  it('flips che-02 and che-03 rows in syllabusIndex.data.json to live', () => {
    expect(index.labs.find((row) => row.id === 'che-02-acidimetry-titration')?.status).toBe('live');
    expect(index.labs.find((row) => row.id === 'che-03-alkalimetry-titration')?.status).toBe('live');
    expect(index.labs.find((row) => row.id === 'che-01-kmno4-oxalic-titration')?.status).toBe('live');
    expect(index.labs.find((row) => row.id === 'che-04-salt-analysis')?.status).toBe('live');
    expect(index.labs.find((row) => row.id === 'che-05-organic-functional-groups')?.status).toBe('live');
  });
});

/* -------------------------------------------------------------------------- */

describe('9. Viva banks', () => {
  it('provides 4 valid unique prompts per preset and keeps the che-01 default export', () => {
    expect(TITRATION_VIVA_BANK).toBe(CHE_01_PRESET.vivaBank);
    for (const preset of ALL_PRESETS) {
      const bank = vivaBankFor(preset);
      expect(bank).toBe(preset.vivaBank);
      expect(bank).toHaveLength(4);
      expect(new Set(bank.map((prompt) => prompt.id)).size).toBe(4);
      for (const prompt of bank) {
        expect(prompt.question.length).toBeGreaterThan(10);
        expect(prompt.options.length).toBeGreaterThanOrEqual(2);
        expect(prompt.correctIndex).toBeGreaterThanOrEqual(0);
        expect(prompt.correctIndex).toBeLessThan(prompt.options.length);
        expect(prompt.explanation.length).toBeGreaterThan(20);
        expect(prompt.question).not.toMatch(MALAYALAM);
      }
    }
  });

  it('returns the numerical prompt in Guided Practice / Watch How and is deterministic in Exam Test', () => {
    for (const preset of ALL_PRESETS) {
      const bank = preset.vivaBank;
      for (const mode of ['learn', 'auto-demo'] as const) {
        const guided = pickTitrationViva(13, mode, preset);
        expect(guided).toBe(bank[3]);
        expect(guided.question).toContain('20');
      }
      const seen = new Set<string>();
      for (let seed = 1; seed <= 40; seed += 1) {
        const a = pickTitrationViva(seed, 'exam', preset);
        expect(a).toEqual(pickTitrationViva(seed, 'exam', preset));
        expect(bank).toContain(a);
        seen.add(a.id);
      }
      expect(seen.size).toBe(4);
    }
  });

  it('keeps MCQ option sets distinct across the three presets', () => {
    const signatures = ALL_PRESETS.map((preset) =>
      preset.vivaBank.map((prompt) => prompt.options.join('|')).join('//'),
    );
    expect(new Set(signatures).size).toBe(3);
    const numericalAnswers = ALL_PRESETS.map(
      (preset) => preset.vivaBank[3]?.options[preset.vivaBank[3]?.correctIndex ?? 0],
    );
    expect(new Set(numericalAnswers).size).toBe(3);
  });
});

/* -------------------------------------------------------------------------- */

describe('10. Pre-gate & readiness items', () => {
  it('provides 4 confirmations per preset and awards 3 verified gate marks', () => {
    for (const preset of ALL_PRESETS) {
      const items = preGateItemsFor(preset);
      expect(items).toHaveLength(4);
      expect(new Set(items.map((item) => item.key)).size).toBe(4);
      const empty = emptyPreGateChecksFor(preset);
      expect(countPreGateChecks(empty, preset)).toBe(0);
      expect(isPreGateComplete(empty, preset)).toBe(false);
      expect(preGateEarnedMarks(empty, preset)).toBe(0);
      const allTicked: Record<string, boolean> = {};
      for (const item of items) allTicked[item.key] = true;
      expect(countPreGateChecks(allTicked, preset)).toBe(4);
      expect(isPreGateComplete(allTicked, preset)).toBe(true);
      expect(preGateEarnedMarks(allTicked, preset)).toBe(3);
    }
  });

  it('keeps the che-01 pre-gate keys and defaults verbatim', () => {
    expect(PRE_GATE_ITEMS.map((item) => item.key)).toEqual([
      'examinerSupplied',
      'acidAndHeat',
      'selfIndicatorUpperMeniscus',
      'normalityFormula',
    ]);
    expect(countPreGateChecks(EMPTY_PRE_GATE_CHECKS)).toBe(0);
    expect(isPreGateComplete(EMPTY_PRE_GATE_CHECKS)).toBe(false);
    const partial = {
      ...EMPTY_PRE_GATE_CHECKS,
      examinerSupplied: true,
      acidAndHeat: true,
      selfIndicatorUpperMeniscus: true,
    };
    expect(countPreGateChecks(partial)).toBe(3);
    expect(preGateEarnedMarks(partial)).toBe(0);
    expect(preGateEarnedMarks({ ...partial, normalityFormula: true })).toBe(3);
    expect(CHE_01_PRESET.preGateItems).toBe(PRE_GATE_ITEMS);
  });

  it('relabels readiness items for external indicators while keeping che-01 text', () => {
    const base = {
      acidAdded: true,
      warmedIdeally: true,
      concordantCount: 2,
      normalityOk: true,
      massOk: true,
      endpointQuality: 'pale-pink' as const,
    };
    const che01 = buildReadinessChecklist(base);
    expect(che01.map((item) => item.id)).toEqual(['acid', 'heat', 'concordance', 'calculation', 'endpoint']);
    expect(che01.find((item) => item.id === 'acid')?.label).toBe('Dilute H2SO4 added (~10 mL)');
    expect(che01.find((item) => item.id === 'heat')?.label).toBe('Flask warmed to 60-70 C');
    expect(che01.every((item) => item.passed)).toBe(true);

    for (const preset of [CHE_02_PRESET, CHE_03_PRESET]) {
      const items = buildReadinessChecklist(base, preset);
      expect(items.map((item) => item.id)).toEqual(['acid', 'heat', 'concordance', 'calculation', 'endpoint']);
      expect(items.find((item) => item.id === 'acid')?.label).toBe('Indicator added (1–2 drops)');
      expect(items.find((item) => item.id === 'heat')?.label).toBe('Burette read at the LOWER meniscus');
      expect(items.every((item) => item.passed)).toBe(true);
      const failed = buildReadinessChecklist(
        { ...base, normalityOk: false, massOk: false, endpointQuality: 'none' },
        preset,
      );
      expect(failed.find((item) => item.id === 'calculation')?.detail).toContain(
        String(preset.equivalentMass.value),
      );
      for (const item of failed) {
        expect(typeof item.label).toBe('string');
        expect(item.label).not.toMatch(MALAYALAM);
      }
    }
  });
});

/* -------------------------------------------------------------------------- */

describe('11. Zero-blue preset palette', () => {
  it('lists every preset hex and every one passes the isBlueDominantHex gate', () => {
    const hexes = listPresetHexes();
    expect(hexes.length).toBeGreaterThanOrEqual(8);
    for (const hex of hexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex), hex).toBe(false);
    }
  });

  it('covers every titrant and flask hex declared by all three presets', () => {
    const listed = new Set(listPresetHexes());
    for (const preset of ALL_PRESETS) {
      for (const hex of [
        preset.titrant.liquidHex,
        preset.titrant.deepHex,
        preset.titrant.meniscusRimHex,
        ...Object.values(preset.flaskFills),
      ]) {
        expect(listed.has(hex), hex).toBe(true);
        expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
        expect(isBlueDominantHex(hex), hex).toBe(false);
      }
    }
    expect(listed.has('#F2C544')).toBe(true);
    expect(listed.has('#E08A2E')).toBe(true);
    expect(listed.has('#C0392B')).toBe(true);
  });
});

/* -------------------------------------------------------------------------- */

describe('12. Copy hygiene, demo frames & constants', () => {
  it('has zero Malayalam Unicode across every preset string', () => {
    for (const preset of ALL_PRESETS) {
      const strings: string[] = [];
      collectStrings(
        {
          titrant: { name: preset.titrant.name, label: preset.titrant.meniscusLabel },
          titrand: preset.titrand,
          indicator: preset.indicator,
          flaskLabels: preset.flaskLabels,
          preGateItems: preset.preGateItems,
          vivaBank: preset.vivaBank,
          coachSteps: preset.coachSteps,
          demoFrames: preset.demoFrames,
          ui: preset.ui,
        },
        strings,
      );
      const readiness = buildReadinessChecklist(
        {
          acidAdded: false,
          warmedIdeally: false,
          concordantCount: 0,
          normalityOk: false,
          massOk: false,
          endpointQuality: 'overshoot',
        },
        preset,
      );
      collectStrings(readiness, strings);
      expect(strings.length).toBeGreaterThan(50);
      for (const text of strings) {
        expect(MALAYALAM.test(text), text).toBe(false);
      }
    }
  });

  it('ships 7 demo frames per preset with matching ids and no "Step " caption prefix', () => {
    const expectedIds = TITRATION_DEMO_FRAMES.map((frame) => frame.id);
    for (const preset of ALL_PRESETS) {
      const frames = demoFramesFor(preset);
      expect(frames).toBe(preset.demoFrames);
      expect(frames).toHaveLength(7);
      expect(frames.map((frame) => frame.id)).toEqual(expectedIds);
      for (const frame of frames) {
        expect(frame.caption.startsWith('Step ')).toBe(false);
        expect(frame.caption.length).toBeGreaterThan(30);
      }
      expect(frames[4]?.deliveredHundredths).toBe(1500);
      expect(frames[5]?.deliveredHundredths).toBe(1600);
      expect(frames[6]?.showResult).toBe(true);
      expect(frames[6]?.loggedTrials).toBe(2);
      expect(
        deriveFlaskState(
          {
            deliveredHundredths: frames[4]?.deliveredHundredths ?? 0,
            vTrueHundredths: 1600,
            acidAdded: frames[4]?.acidAdded ?? false,
            temperatureC: frames[4]?.temperatureC ?? 0,
            swirled: frames[4]?.swirled ?? false,
          },
          preset,
        ),
      ).toBe('transient-pink');
      expect(
        deriveFlaskState(
          {
            deliveredHundredths: frames[5]?.deliveredHundredths ?? 0,
            vTrueHundredths: 1600,
            acidAdded: frames[5]?.acidAdded ?? false,
            temperatureC: frames[5]?.temperatureC ?? 0,
            swirled: frames[5]?.swirled ?? false,
          },
          preset,
        ),
      ).toBe('pale-pink');
    }
  });

  it('keeps 7 coach steps per preset with identical ids, targets, triggers and mistake keys', () => {
    const shape = (steps: readonly (typeof TITRATION_COACH_STEPS)[number][]) =>
      steps.map((step) => ({
        id: step.id,
        targetId: step.targetId,
        completion: step.completion,
        mistakeKeys: Object.keys(step.mistakes ?? {}).sort(),
      }));
    const che01Shape = shape(TITRATION_COACH_STEPS);
    expect(che01Shape).toHaveLength(7);
    for (const preset of ALL_PRESETS) {
      const steps = coachStepsFor(preset);
      expect(steps).toBe(preset.coachSteps);
      expect(steps).toHaveLength(7);
      expect(shape(steps)).toEqual(che01Shape);
    }
  });

  it('exports the complete-neutralisation equivalent masses table', () => {
    expect(EQUIVALENT_MASSES).toEqual({ HCl: 36.5, NaOH: 40, H2SO4: 49, Na2CO3: 53 });
    expect(CHE_02_PRESET.equivalentMass).toEqual({ solute: 'HCl', value: 36.5 });
    expect(CHE_03_PRESET.equivalentMass).toEqual({ solute: 'NaOH', value: 40 });
    expect(CHE_01_PRESET.equivalentMass.value).toBe(63);
  });
});
