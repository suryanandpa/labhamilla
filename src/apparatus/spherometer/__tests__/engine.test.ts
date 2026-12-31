import { describe, expect, it } from 'vitest';
import catalogJson from '@data/syllabus/physics/catalog.json';
import indexJson from '@/data/syllabusIndex.data.json';
import { hasApparatus } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import {
  CSD_COUNT,
  LC_MM,
  LEARN_SPECIMEN,
  MAX_OPEN_MM,
  MEASURED_SLOT_IDS,
  PITCH_MM,
  VIVA_POOL,
  applyZeroCorrection,
  clampParallaxDeg,
  clampSpindleGap,
  combineMmReading,
  computeParallaxShiftMm,
  computeScaleMmReading,
  computeZeroErrorMm,
  decomposeMmReading,
  formatMm,
  formatSignedMm,
  generateSpecimen,
  getSlotTargetMm,
  gradeSpherometerAttempt,
  initialParallaxDeg,
  listSpherometerHexes,
  meanDepressionMm,
  meanPlateThicknessMm,
  pickVivaPrompt,
  radiusOfCurvatureMm,
  zeroErrorFromCoincidence,
  type MeasuredSlotId,
} from '../engine';
import { SPHEROMETER_COACH_STEPS, SPHEROMETER_DEMO_FRAMES } from '../spherometerCoachSteps';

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
    tabularNote?: string;
    calculation: string;
    result: string;
  };
  vivaBank: Array<{ id: string; difficulty: string; question: string; answer: string }>;
  faultDebugger: Array<{ id: string; symptom: string; cause: string; fix: string }>;
  videoSlot: unknown;
}

interface CatalogFile {
  subject: string;
  version: string;
  rubric: {
    totalMarks: number;
    recordMarks: number;
    criteria: Array<{ id: string; label: string; marks: number | null; count?: number; verified: boolean }>;
  };
  labs: CatalogLab[];
}

interface IndexLabRow {
  id: string;
  subject: string;
  section: string;
  marks: number | null;
  status: string;
  apparatusId: string | null;
  title: string;
  shortDescription: string;
}

interface IndexFile {
  subjects: Array<{ subject: string; labCount: number }>;
  labs: IndexLabRow[];
}

const physicsCatalog = catalogJson as unknown as CatalogFile;
const syllabusIndex = indexJson as unknown as IndexFile;

const MALAYALAM_RE = /[\u0D00-\u0D7F]/;

function perfectAttempt() {
  const specimen = generateSpecimen(42, 'learn');
  const viva = pickVivaPrompt(42);
  return {
    specimen,
    trueZeroErrorMm: 0.03,
    formulaChecks: { lcFormula: true, readingFormula: true, zeroRule: true, radiusFormula: true },
    enteredLcMm: '0.01',
    enteredZeroErrorMm: '+0.03',
    loggedReadings: MEASURED_SLOT_IDS.map((slotId) => ({
      slotId,
      correctedMm: specimen.dimensionsMm[slotId],
    })),
    meanPlateRaw: '4.31 mm',
    meanHRaw: '3.24 mm',
    radius: { rawValue: '92.36 mm', unit: 'mm' as const },
    vivaSelectedIndex: viva.correctIndex,
    vivaCorrectIndex: viva.correctIndex,
  };
}

describe('Spherometer constants & integer decomposition', () => {
  it('defines exact Kerala SCERT least count (pitch 1 mm, 100 divisions, LC 0.01 mm)', () => {
    expect(PITCH_MM).toBe(1.0);
    expect(CSD_COUNT).toBe(100);
    expect(LC_MM).toBe(0.01);
  });

  it('decomposes hundredths into PSR + CSR with zero float drift', () => {
    expect(decomposeMmReading(0.0)).toEqual({ totalMm: 0, hundredths: 0, psrMm: 0, csr: 0 });
    expect(decomposeMmReading(4.34)).toEqual({ totalMm: 4.34, hundredths: 434, psrMm: 4, csr: 34 });
    expect(decomposeMmReading(3.96)).toEqual({ totalMm: 3.96, hundredths: 396, psrMm: 3, csr: 96 });
    expect(decomposeMmReading(1.0)).toEqual({ totalMm: 1, hundredths: 100, psrMm: 1, csr: 0 });
    expect(formatMm(4.3)).toBe('4.30');
    expect(formatMm(-0)).toBe('0.00');
    expect(combineMmReading(4, 34)).toBe(4.34);
    expect(combineMmReading(3, 96)).toBe(3.96);
  });

  it('decomposes negative readings physically (PSR = -1.0, CSR = 96)', () => {
    expect(decomposeMmReading(-0.04)).toEqual({ totalMm: -0.04, hundredths: -4, psrMm: -1, csr: 96 });
    expect(combineMmReading(-1, 96)).toBe(-0.04);
    expect(zeroErrorFromCoincidence('positive', 4)).toBe(0.04);
    expect(zeroErrorFromCoincidence('negative', 96)).toBe(-0.04);
    expect(zeroErrorFromCoincidence('none', 5)).toBe(0);
    expect(formatSignedMm(0.03)).toBe('+0.03');
    expect(formatSignedMm(-0.03)).toBe('-0.03');
    expect(formatSignedMm(0)).toBe('0.00');
    expect(formatSignedMm(-0)).toBe('0.00');
  });
});

describe('radius formula, zero-error sign convention, parallax & determinism', () => {
  it('computes R = l^2/(6h) + h/2 with the right-triangle identity', () => {
    const l = 42;
    const h = 3.24;
    const R = radiusOfCurvatureMm(l, h);
    expect(R).toBeCloseTo(92.360740, 4);
    // Identity from (l/sqrt(3))^2 = h(2R - h)  ->  l^2 = 3h(2R - h).
    expect(3 * h * (2 * R - h)).toBeCloseTo(l * l, 6);
    expect(radiusOfCurvatureMm(42, 0)).toBe(0);
    expect(radiusOfCurvatureMm(42, -2)).toBe(0);
    expect(radiusOfCurvatureMm(0, 3)).toBe(0);
    expect(radiusOfCurvatureMm(Number.NaN, 3)).toBe(0);
  });

  it('applies signed zero correction (corrected = observed - zeroError) in both directions', () => {
    const posObs = computeScaleMmReading(4.31, 0.03, 0);
    expect(posObs.totalMm).toBe(4.34);
    expect(applyZeroCorrection(posObs.totalMm, 0.03)).toBe(4.31);

    const negObs = computeScaleMmReading(4.31, -0.03, 0);
    expect(negObs.totalMm).toBe(4.28);
    expect(applyZeroCorrection(negObs.totalMm, -0.03)).toBe(4.31);

    // Plane reference with positive zero error +0.04 mm.
    expect(computeScaleMmReading(0, 0.04, 0)).toEqual({
      totalMm: 0.04,
      hundredths: 4,
      psrMm: 0,
      csr: 4,
    });

    // Plane reference with negative zero error -0.04 mm.
    const closedNeg = computeScaleMmReading(0, -0.04, 0);
    expect(closedNeg).toEqual({ totalMm: -0.04, hundredths: -4, psrMm: -1, csr: 96 });
    expect(applyZeroCorrection(closedNeg.totalMm, -0.04)).toBe(0);
  });

  it('generates deterministic exam specimens within school-lab bounds', () => {
    const a = generateSpecimen(123456, 'exam');
    const b = generateSpecimen(123456, 'exam');
    const c = generateSpecimen(654321, 'exam');
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(generateSpecimen(7, 'learn')).toEqual(LEARN_SPECIMEN);
    expect(generateSpecimen(7, 'auto-demo')).toEqual(LEARN_SPECIMEN);

    for (const seed of [1, 42, 999, 77777]) {
      const specimen = generateSpecimen(seed, 'exam');
      const d = specimen.dimensionsMm;
      expect(specimen.lH).toBeGreaterThanOrEqual(380);
      expect(specimen.lH).toBeLessThanOrEqual(460);
      expect(specimen.lMm).toBeGreaterThanOrEqual(38);
      expect(specimen.lMm).toBeLessThanOrEqual(46);
      expect(specimen.lMm / 10).toBeGreaterThanOrEqual(3.8);
      expect(specimen.lMm / 10).toBeLessThanOrEqual(4.6);
      for (const plateSlot of ['plate-1', 'plate-2', 'plate-3'] as const) {
        expect(d[plateSlot]).toBeGreaterThanOrEqual(2.98);
        expect(d[plateSlot]).toBeLessThanOrEqual(7.02);
      }
      for (const curveSlot of ['curve-1', 'curve-2', 'curve-3'] as const) {
        expect(d[curveSlot]).toBeGreaterThanOrEqual(1.8);
        expect(d[curveSlot]).toBeLessThanOrEqual(5.2);
      }

      const ze = computeZeroErrorMm(seed, true);
      expect(ze).not.toBe(0);
      expect(Math.abs(ze)).toBeGreaterThanOrEqual(0.01);
      expect(Math.abs(ze)).toBeLessThanOrEqual(0.05);
      expect(computeZeroErrorMm(seed, false)).toBe(0);

      const deg = initialParallaxDeg(seed, true);
      expect(Math.abs(deg)).toBeGreaterThanOrEqual(10);
      expect(Math.abs(deg)).toBeLessThanOrEqual(16);
      expect(initialParallaxDeg(seed, false)).toBe(0);
    }
  });

  it('keeps R finite and positive across 60 exam seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const specimen = generateSpecimen(seed, 'exam');
      const h = meanDepressionMm(specimen);
      const R = radiusOfCurvatureMm(specimen.lMm, h);
      expect(Number.isFinite(R)).toBe(true);
      expect(R).toBeGreaterThan(0);
    }
  });

  it('enforces hard screw stop, parallax clamping and the guided benchmark', () => {
    expect(clampSpindleGap(1.2, 4.31)).toBe(4.31);
    expect(clampSpindleGap(-1, 0)).toBe(0);
    expect(clampSpindleGap(99, 4.31)).toBe(MAX_OPEN_MM);
    expect(clampSpindleGap(4.31, 4.31)).toBe(4.31);

    expect(getSlotTargetMm(LEARN_SPECIMEN, 'plane-ref')).toBe(0);
    expect(getSlotTargetMm(LEARN_SPECIMEN, 'plate-1')).toBe(4.3);

    expect(clampParallaxDeg(45)).toBe(20);
    expect(clampParallaxDeg(-50)).toBe(-20);
    expect(computeParallaxShiftMm(0, true)).toBe(0);
    expect(computeParallaxShiftMm(20, true)).toBe(0.02);
    expect(computeParallaxShiftMm(-20, true)).toBe(-0.02);
    expect(computeParallaxShiftMm(20, false)).toBe(0);

    expect(LEARN_SPECIMEN.lMm).toBe(42);
    expect(LEARN_SPECIMEN.lH).toBe(420);
    expect(meanPlateThicknessMm(LEARN_SPECIMEN)).toBeCloseTo(4.31, 9);
    expect(meanDepressionMm(LEARN_SPECIMEN)).toBeCloseTo(3.24, 9);
    expect(radiusOfCurvatureMm(LEARN_SPECIMEN.lMm, meanDepressionMm(LEARN_SPECIMEN))).toBeCloseTo(
      92.360740,
      4,
    );
  });
});

describe('gradeSpherometerAttempt (18-mark DHSE rubric wiring)', () => {
  it('awards perfect 18/18 for the guided benchmark in mm', () => {
    const result = gradeSpherometerAttempt(perfectAttempt());
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(result.zeroErrorSignFlipped).toBe(false);
    expect(result.notes).toEqual([]);
    expect(result.trueValues.meanPlateThicknessMm).toBeCloseTo(4.31, 9);
    expect(result.trueValues.meanHMm).toBeCloseTo(3.24, 9);
    expect(result.trueValues.radiusMm).toBeCloseTo(92.360740, 4);
    expect(result.trueValues.legMm).toBe(42);
  });

  it('accepts the radius in cm via the unit selector (9.24 cm -> 18/18)', () => {
    const base = perfectAttempt();
    const result = gradeSpherometerAttempt({
      ...base,
      radius: { rawValue: '9.24 cm', unit: 'cm' },
    });
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.items.find((item) => item.id === 'calculation')?.earned).toBe(4);
  });

  it('catches flipped zero-error sign and drops the setup zero-error mark', () => {
    const base = perfectAttempt();
    const result = gradeSpherometerAttempt({
      ...base,
      enteredZeroErrorMm: '-0.03',
    });
    expect(result.zeroErrorSignFlipped).toBe(true);
    expect(result.notes).toContain('zero_error_sign_flipped');
    expect(result.breakdown.items.find((item) => item.id === 'setup')?.earned).toBe(1);
    expect(result.breakdown.earnedTotal).toBe(17);
  });

  it('penalizes missing/wrong units and wrong radius answers', () => {
    const base = perfectAttempt();

    const missingUnit = gradeSpherometerAttempt({ ...base, meanPlateRaw: '4.31' });
    expect(missingUnit.notes).toContain('missing_or_wrong_unit');
    expect(missingUnit.breakdown.items.find((item) => item.id === 'calculation')?.earned).toBeLessThanOrEqual(2);
    expect(missingUnit.breakdown.earnedTotal).toBe(16);

    const unsupportedRadiusUnit = gradeSpherometerAttempt({
      ...base,
      radius: { rawValue: '92.36 kg', unit: 'mm' },
    });
    expect(unsupportedRadiusUnit.notes).toContain('missing_or_wrong_unit');
    expect(unsupportedRadiusUnit.breakdown.items.find((item) => item.id === 'calculation')?.earned).toBeLessThanOrEqual(2);

    const wrongRadius = gradeSpherometerAttempt({
      ...base,
      radius: { rawValue: '120 mm', unit: 'mm' },
    });
    expect(wrongRadius.breakdown.items.find((item) => item.id === 'calculation')?.earned).toBe(3);
    expect(wrongRadius.breakdown.earnedTotal).toBe(17);
  });

  it('deducts performance marks for trials recorded outside ±0.02 mm', () => {
    const base = perfectAttempt();
    const loggedReadings = base.loggedReadings.map((entry) =>
      entry.slotId === 'curve-1' ? { ...entry, correctedMm: entry.correctedMm + 0.05 } : entry,
    );
    const result = gradeSpherometerAttempt({ ...base, loggedReadings });
    expect(result.breakdown.items.find((item) => item.id === 'performance')?.earned).toBe(5);
    expect(result.breakdown.earnedTotal).toBe(17);
  });

  it('handles an empty attempt at 0/18 with zero NaNs', () => {
    const result = gradeSpherometerAttempt({
      specimen: LEARN_SPECIMEN,
      trueZeroErrorMm: 0,
      formulaChecks: { lcFormula: false, readingFormula: false, zeroRule: false, radiusFormula: false },
      enteredLcMm: '',
      enteredZeroErrorMm: '',
      loggedReadings: [],
      meanPlateRaw: '',
      meanHRaw: '',
      radius: { rawValue: '', unit: 'mm' },
      vivaSelectedIndex: null,
      vivaCorrectIndex: 0,
    });
    expect(result.breakdown.earnedTotal).toBe(0);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(result.breakdown.percentage)).toBe(false);
    expect(result.breakdown.items).toHaveLength(5);
    for (const item of result.breakdown.items) {
      expect(Number.isFinite(item.earned)).toBe(true);
      expect(Number.isFinite(item.maxMarks)).toBe(true);
      expect(Number.isFinite(item.ratio)).toBe(true);
    }
  });

  it('keeps every breakdown number finite across 60 seeded exam attempts', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const specimen = generateSpecimen(seed, 'exam');
      const trueZeroErrorMm = computeZeroErrorMm(seed, true);
      const viva = pickVivaPrompt(seed);
      const d = specimen.dimensionsMm;
      const meanT = meanPlateThicknessMm(specimen);
      const meanH = meanDepressionMm(specimen);
      const R = radiusOfCurvatureMm(specimen.lMm, meanH);
      const result = gradeSpherometerAttempt({
        specimen,
        trueZeroErrorMm,
        formulaChecks: { lcFormula: true, readingFormula: true, zeroRule: true, radiusFormula: true },
        enteredLcMm: '0.01',
        enteredZeroErrorMm: formatSignedMm(trueZeroErrorMm),
        loggedReadings: MEASURED_SLOT_IDS.map((slotId: MeasuredSlotId) => ({
          slotId,
          correctedMm: d[slotId],
        })),
        meanPlateRaw: meanT.toFixed(3) + ' mm',
        meanHRaw: meanH.toFixed(3) + ' mm',
        radius: { rawValue: R.toFixed(3) + ' mm', unit: 'mm' },
        vivaSelectedIndex: viva.correctIndex,
        vivaCorrectIndex: viva.correctIndex,
      });
      const { breakdown } = result;
      expect(Number.isFinite(breakdown.earnedTotal)).toBe(true);
      expect(Number.isFinite(breakdown.maxTotal)).toBe(true);
      expect(Number.isFinite(breakdown.percentage)).toBe(true);
      expect(Number.isNaN(breakdown.percentage)).toBe(false);
      expect(breakdown.maxTotal).toBe(18);
      expect(breakdown.earnedTotal).toBeGreaterThanOrEqual(0);
      expect(breakdown.earnedTotal).toBeLessThanOrEqual(18);
      for (const item of breakdown.items) {
        expect(Number.isFinite(item.earned)).toBe(true);
        expect(Number.isFinite(item.maxMarks)).toBe(true);
        expect(Number.isFinite(item.ratio)).toBe(true);
      }
    }
  });
});

describe('viva pool', () => {
  it('has 4 unique deterministic prompts with valid correctIndex values', () => {
    expect(VIVA_POOL).toHaveLength(4);
    expect(new Set(VIVA_POOL.map((p) => p.id)).size).toBe(4);
    expect(new Set(VIVA_POOL.map((p) => p.question)).size).toBe(4);
    for (const prompt of VIVA_POOL) {
      expect(prompt.options.length).toBeGreaterThanOrEqual(2);
      expect(prompt.correctIndex).toBeGreaterThanOrEqual(0);
      expect(prompt.correctIndex).toBeLessThan(prompt.options.length);
      expect(prompt.explanation.length).toBeGreaterThan(0);
    }
    for (const seed of [1, 42, 999, 77777]) {
      expect(pickVivaPrompt(seed).id).toBe(pickVivaPrompt(seed).id);
      expect(VIVA_POOL.map((p) => p.id)).toContain(pickVivaPrompt(seed).id);
    }
    const picks = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) picks.add(pickVivaPrompt(seed).id);
    expect(picks.size).toBeGreaterThan(1);
  });
});

describe('catalog, index & registry parity', () => {
  it('adds phy-a-14-spherometer with verified 18-mark rubric and intact index rows', () => {
    expect(physicsCatalog.labs).toHaveLength(26);
    expect(physicsCatalog.version).toBe('1.0.0');

    const sp = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-14-spherometer');
    expect(sp).toBeDefined();
    if (!sp) return;

    expect(sp.subject).toBe('physics');
    expect(sp.section).toBe('A');
    expect(sp.marks).toBe(18);
    expect(sp.status).toBe('live');
    expect(sp.apparatusId).toBe('app-spherometer');
    expect(hasApparatus(sp.apparatusId)).toBe(true);
    expect(sp.imperfectionsSupported).toEqual(['zeroError', 'parallaxOffset']);
    expect(sp.observationSchema.map((col) => col.key)).toEqual(['trial', 'position', 'psr', 'csr', 'reading']);
    expect(sp.vivaBank).toHaveLength(4);
    expect(new Set(sp.vivaBank.map((v) => v.id)).size).toBe(4);
    expect(sp.faultDebugger).toHaveLength(3);
    expect(new Set(sp.faultDebugger.map((f) => f.id)).size).toBe(3);
    expect(sp.graphSchema).toBeNull();
    expect(sp.videoSlot).toBeNull();
    expect(sp.recordBlueprint.aim.length).toBeGreaterThan(0);
    expect(sp.recordBlueprint.apparatus.length).toBeGreaterThan(0);
    expect(sp.recordBlueprint.principle.length).toBeGreaterThan(0);
    expect(sp.recordBlueprint.formulas.some((line) => line.includes('R = l² / (6h) + h / 2'))).toBe(true);
    expect(sp.recordBlueprint.diagramNote.length).toBeGreaterThan(0);
    expect(sp.recordBlueprint.procedure.length).toBeGreaterThan(0);
    expect(sp.recordBlueprint.tabularNote?.length ?? 0).toBeGreaterThan(0);
    expect(sp.recordBlueprint.calculation.length).toBeGreaterThan(0);
    expect(sp.recordBlueprint.result.length).toBeGreaterThan(0);

    // Physics rubric stays verified 5 + 2 + 6 + 4 + 1 = 18, paper 40 with 4 record marks.
    expect(physicsCatalog.rubric.totalMarks).toBe(40);
    expect(physicsCatalog.rubric.recordMarks).toBe(4);
    const byId = new Map(physicsCatalog.rubric.criteria.map((c) => [c.id, c]));
    expect(byId.get('formula-principle')?.marks).toBe(5);
    expect(byId.get('apparatus-setup')?.marks).toBe(2);
    expect(byId.get('performance-observations')?.marks).toBe(6);
    expect(byId.get('calculation-result')?.marks).toBe(4);
    expect(byId.get('viva')?.marks).toBe(1);
    for (const id of ['formula-principle', 'apparatus-setup', 'performance-observations', 'calculation-result', 'viva']) {
      expect(byId.get(id)?.verified).toBe(true);
    }

    const row = syllabusIndex.labs.find((entry) => entry.id === 'phy-a-14-spherometer');
    expect(row?.status).toBe('live');
    expect(row?.marks).toBe(18);
    expect(row?.section).toBe('A');
    expect(row?.apparatusId).toBe('app-spherometer');
    const physicsRows = syllabusIndex.labs.filter((entry) => entry.subject === 'physics');
    expect(physicsRows).toHaveLength(26);
    const physicsSubject = syllabusIndex.subjects.find((subject) => subject.subject === 'physics');
    expect(physicsSubject?.labCount).toBe(26);
    expect(physicsSubject?.labCount).toBe(physicsRows.length);

    const flagship = syllabusIndex.labs.find((entry) => entry.id === 'phy-a-01-vernier-callipers');
    expect(flagship?.status).toBe('live');
    expect(flagship?.apparatusId).toBe('app-vernier-callipers');
  });
});

describe('zero-blue & copy hygiene', () => {
  it('uses only non-blue six-digit hex colours', () => {
    const hexes = listSpherometerHexes();
    expect(hexes.length).toBeGreaterThan(10);
    for (const hex of hexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    expect(hexes).toContain('#1A1412');
    expect(hexes).toContain('#F3722C');
  });

  it('keeps all copy English / Latin-script Manglish with clean demo frames and 6 coach steps', () => {
    const lab = physicsCatalog.labs.find((entry) => entry.id === 'phy-a-14-spherometer');
    const blobs = [
      JSON.stringify(SPHEROMETER_COACH_STEPS),
      JSON.stringify(SPHEROMETER_DEMO_FRAMES),
      JSON.stringify(VIVA_POOL),
      JSON.stringify(lab),
    ];
    for (const blob of blobs) {
      expect(blob).not.toMatch(MALAYALAM_RE);
    }

    expect(SPHEROMETER_DEMO_FRAMES).toHaveLength(6);
    for (const frame of SPHEROMETER_DEMO_FRAMES) {
      expect(frame.caption).not.toContain('Step ');
      expect(frame.caption.startsWith('Step')).toBe(false);
    }

    expect(SPHEROMETER_COACH_STEPS).toHaveLength(6);
    expect(new Set(SPHEROMETER_COACH_STEPS.map((step) => step.id)).size).toBe(6);
    expect(SPHEROMETER_COACH_STEPS.map((step) => step.id)).toEqual([
      'sp-plane-ref',
      'sp-pick-bench',
      'sp-read-loupe',
      'sp-log-reading',
      'sp-all-slots',
      'sp-calc-submit',
    ]);
    for (const step of SPHEROMETER_COACH_STEPS) {
      expect(step.targetId).toBeTruthy();
      if (typeof step.text !== 'string') {
        expect(step.text.classroom.length).toBeGreaterThan(0);
        expect(step.text.chayakada.length).toBeGreaterThan(0);
        expect(step.text.unfiltered.length).toBeGreaterThan(0);
      }
    }
  });
});
