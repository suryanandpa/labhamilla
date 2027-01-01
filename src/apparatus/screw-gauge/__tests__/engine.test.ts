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
  crossSectionAreaMm2,
  decomposeMmReading,
  formatMm,
  formatSignedMm,
  generateSpecimen,
  getSlotTargetMm,
  gradeScrewGaugeAttempt,
  initialParallaxDeg,
  listScrewGaugeHexes,
  meanPlateThicknessMm,
  meanWireDiameterMm,
  pickVivaPrompt,
  toHundredths,
  zeroErrorFromCoincidence,
  type MeasuredSlotId,
} from '../engine';
import { SCREW_GAUGE_COACH_STEPS, SCREW_GAUGE_DEMO_FRAMES } from '../screwGaugeCoachSteps';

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
    formulaChecks: { lcFormula: true, readingFormula: true, zeroRule: true, areaFormulas: true },
    enteredLcMm: '0.01',
    enteredZeroErrorMm: '+0.03',
    loggedReadings: MEASURED_SLOT_IDS.map((slotId) => ({
      slotId,
      correctedMm: specimen.dimensionsMm[slotId],
    })),
    meanDiameterRaw: '0.82 mm',
    areaRaw: '0.53',
    meanPlateRaw: '3.43 mm',
    vivaSelectedIndex: viva.correctIndex,
    vivaCorrectIndex: viva.correctIndex,
  };
}

describe('Screw Gauge constants & integer decomposition', () => {
  it('defines exact Kerala SCERT least count (pitch 0.5 mm, 50 divisions, LC 0.01 mm)', () => {
    expect(PITCH_MM).toBe(0.5);
    expect(CSD_COUNT).toBe(50);
    expect(LC_MM).toBe(0.01);
  });

  it('decomposes hundredths into PSR + CSR with zero float drift', () => {
    expect(decomposeMmReading(0.0)).toEqual({ totalMm: 0, hundredths: 0, psrMm: 0, csr: 0 });
    expect(decomposeMmReading(0.47)).toEqual({ totalMm: 0.47, hundredths: 47, psrMm: 0, csr: 47 });
    expect(decomposeMmReading(0.57)).toEqual({ totalMm: 0.57, hundredths: 57, psrMm: 0.5, csr: 7 });
    expect(decomposeMmReading(1.0)).toEqual({ totalMm: 1, hundredths: 100, psrMm: 1, csr: 0 });
    expect(formatMm(2.3)).toBe('2.30');
    expect(formatMm(-0)).toBe('0.00');
    expect(combineMmReading(0, 47)).toBe(0.47);
    expect(combineMmReading(0.5, 7)).toBe(0.57);
  });

  it('decomposes negative closed-face readings physically (PSR = -0.5, CSR = 47)', () => {
    expect(decomposeMmReading(-0.03)).toEqual({ totalMm: -0.03, hundredths: -3, psrMm: -0.5, csr: 47 });
    expect(combineMmReading(-0.5, 47)).toBe(-0.03);
    expect(zeroErrorFromCoincidence('positive', 4)).toBe(0.04);
    expect(zeroErrorFromCoincidence('negative', 47)).toBe(-0.03);
    expect(zeroErrorFromCoincidence('none', 5)).toBe(0);
    expect(formatSignedMm(0.03)).toBe('+0.03');
    expect(formatSignedMm(-0.03)).toBe('-0.03');
    expect(formatSignedMm(0)).toBe('0.00');
    expect(formatSignedMm(-0)).toBe('0.00');
  });
});

describe('zero-error sign convention, parallax, clamping & determinism', () => {
  it('applies signed zero correction (corrected = observed - zeroError) in both directions', () => {
    const posObs = computeScaleMmReading(0.82, 0.03, 0);
    expect(posObs.totalMm).toBe(0.85);
    expect(applyZeroCorrection(posObs.totalMm, 0.03)).toBe(0.82);

    const negObs = computeScaleMmReading(0.82, -0.03, 0);
    expect(negObs.totalMm).toBe(0.79);
    expect(applyZeroCorrection(negObs.totalMm, -0.03)).toBe(0.82);

    // Closed faces with positive zero error +0.04 mm.
    expect(computeScaleMmReading(0, 0.04, 0)).toEqual({
      totalMm: 0.04,
      hundredths: 4,
      psrMm: 0,
      csr: 4,
    });

    // Closed faces with negative zero error -0.04 mm.
    const closedNeg = computeScaleMmReading(0, -0.04, 0);
    expect(closedNeg).toEqual({ totalMm: -0.04, hundredths: -4, psrMm: -0.5, csr: 46 });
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
      const d = generateSpecimen(seed, 'exam').dimensionsMm;
      for (const wireSlot of ['wire-1a', 'wire-1b', 'wire-2a', 'wire-2b'] as const) {
        expect(d[wireSlot]).toBeGreaterThanOrEqual(0.38);
        expect(d[wireSlot]).toBeLessThanOrEqual(0.97);
      }
      for (const plateSlot of ['plate-1', 'plate-2'] as const) {
        expect(d[plateSlot]).toBeGreaterThanOrEqual(1.98);
        expect(d[plateSlot]).toBeLessThanOrEqual(4.52);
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

  it('enforces hard spindle stop and parallax clamping', () => {
    expect(clampSpindleGap(1.2, 2.14)).toBe(2.14);
    expect(clampSpindleGap(-1, 0)).toBe(0);
    expect(clampSpindleGap(99, 2.14)).toBe(MAX_OPEN_MM);
    expect(clampSpindleGap(0.82, 0.82)).toBe(0.82);

    expect(getSlotTargetMm(LEARN_SPECIMEN, 'zero-check')).toBe(0);
    expect(getSlotTargetMm(LEARN_SPECIMEN, 'wire-1a')).toBe(0.82);

    expect(clampParallaxDeg(45)).toBe(20);
    expect(clampParallaxDeg(-50)).toBe(-20);
    expect(computeParallaxShiftMm(0, true)).toBe(0);
    expect(computeParallaxShiftMm(20, true)).toBe(0.02);
    expect(computeParallaxShiftMm(-20, true)).toBe(-0.02);
    expect(computeParallaxShiftMm(20, false)).toBe(0);
  });

  it('computes the learn benchmark means and wire cross-section area', () => {
    expect(meanWireDiameterMm(LEARN_SPECIMEN)).toBeCloseTo(0.82, 9);
    expect(meanPlateThicknessMm(LEARN_SPECIMEN)).toBeCloseTo(3.43, 9);
    expect(crossSectionAreaMm2(0.82)).toBeCloseTo((Math.PI * 0.82 * 0.82) / 4, 9);
    expect(crossSectionAreaMm2(0.82)).toBeCloseTo(0.5281, 3);
    expect(crossSectionAreaMm2(0)).toBe(0);
    expect(crossSectionAreaMm2(-0.5)).toBe(0);
    expect(crossSectionAreaMm2(Number.NaN)).toBe(0);
    expect(toHundredths(0.82)).toBe(82);
  });
});

describe('gradeScrewGaugeAttempt (18-mark DHSE rubric wiring)', () => {
  it('awards perfect 18/18 for the guided benchmark', () => {
    const result = gradeScrewGaugeAttempt(perfectAttempt());
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(result.zeroErrorSignFlipped).toBe(false);
    expect(result.notes).toEqual([]);
    expect(result.trueValues.meanDiameterMm).toBeCloseTo(0.82, 9);
    expect(result.trueValues.meanPlateThicknessMm).toBeCloseTo(3.43, 9);
    expect(result.trueValues.areaMm2).toBeCloseTo(0.5281, 3);
  });

  it('catches flipped zero-error sign and drops the setup zero-error mark', () => {
    const result = gradeScrewGaugeAttempt({
      ...perfectAttempt(),
      enteredZeroErrorMm: '-0.03',
    });
    expect(result.zeroErrorSignFlipped).toBe(true);
    expect(result.notes).toContain('zero_error_sign_flipped');
    expect(result.breakdown.items.find((item) => item.id === 'setup')?.earned).toBe(1);
    expect(result.breakdown.earnedTotal).toBe(17);
  });

  it('penalizes missing/wrong units and an area off by more than 2%', () => {
    const missingUnit = gradeScrewGaugeAttempt({
      ...perfectAttempt(),
      meanDiameterRaw: '0.82',
    });
    expect(missingUnit.notes).toContain('missing_or_wrong_unit');
    expect(missingUnit.breakdown.items.find((item) => item.id === 'calculation')?.earned).toBeLessThanOrEqual(2);
    expect(missingUnit.breakdown.earnedTotal).toBe(16);

    const wrongArea = gradeScrewGaugeAttempt({
      ...perfectAttempt(),
      areaRaw: '0.70',
    });
    expect(wrongArea.notes).not.toContain('missing_or_wrong_unit');
    expect(wrongArea.breakdown.items.find((item) => item.id === 'calculation')?.earned).toBeLessThanOrEqual(3);
    expect(wrongArea.breakdown.earnedTotal).toBe(17);

    const wrongPlateUnit = gradeScrewGaugeAttempt({
      ...perfectAttempt(),
      meanPlateRaw: '3.43',
    });
    expect(wrongPlateUnit.notes).toContain('missing_or_wrong_unit');
    expect(wrongPlateUnit.breakdown.earnedTotal).toBe(16);
  });

  it('deducts performance marks for slots recorded outside ±0.02 mm', () => {
    const base = perfectAttempt();
    const loggedReadings = base.loggedReadings.map((entry) =>
      entry.slotId === 'wire-1a' ? { ...entry, correctedMm: entry.correctedMm + 0.05 } : entry,
    );
    const result = gradeScrewGaugeAttempt({ ...base, loggedReadings });
    expect(result.breakdown.items.find((item) => item.id === 'performance')?.earned).toBe(5);
    expect(result.breakdown.earnedTotal).toBe(17);
  });

  it('handles an empty attempt at 0/18 with zero NaNs', () => {
    const result = gradeScrewGaugeAttempt({
      specimen: LEARN_SPECIMEN,
      trueZeroErrorMm: 0,
      formulaChecks: { lcFormula: false, readingFormula: false, zeroRule: false, areaFormulas: false },
      enteredLcMm: '',
      enteredZeroErrorMm: '',
      loggedReadings: [],
      meanDiameterRaw: '',
      areaRaw: '',
      meanPlateRaw: '',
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
      const meanD = meanWireDiameterMm(specimen);
      const meanT = meanPlateThicknessMm(specimen);
      const result = gradeScrewGaugeAttempt({
        specimen,
        trueZeroErrorMm,
        formulaChecks: { lcFormula: true, readingFormula: true, zeroRule: true, areaFormulas: true },
        enteredLcMm: '0.01',
        enteredZeroErrorMm: formatSignedMm(trueZeroErrorMm),
        loggedReadings: MEASURED_SLOT_IDS.map((slotId: MeasuredSlotId) => ({
          slotId,
          correctedMm: d[slotId],
        })),
        meanDiameterRaw: meanD.toFixed(3) + ' mm',
        areaRaw: crossSectionAreaMm2(meanD).toFixed(4),
        meanPlateRaw: meanT.toFixed(3) + ' mm',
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
  it('adds both physics Section A labs with verified 18-mark rubric and intact index rows', () => {
    expect(physicsCatalog.labs).toHaveLength(19);
    expect(physicsCatalog.version).toBe('1.0.0');

    const sg = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-13-screw-gauge');
    const sp = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-14-spherometer');
    expect(sg).toBeDefined();
    expect(sp).toBeDefined();
    if (!sg || !sp) return;

    expect(sg.subject).toBe('physics');
    expect(sg.section).toBe('A');
    expect(sg.marks).toBe(18);
    expect(sg.status).toBe('live');
    expect(sg.apparatusId).toBe('app-screw-gauge');
    expect(hasApparatus(sg.apparatusId)).toBe(true);
    expect(sg.imperfectionsSupported).toEqual(['zeroError', 'parallaxOffset']);
    expect(sg.observationSchema.map((col) => col.key)).toEqual(['trial', 'dimension', 'psr', 'csr', 'reading']);
    expect(sg.vivaBank).toHaveLength(4);
    expect(new Set(sg.vivaBank.map((v) => v.id)).size).toBe(4);
    expect(sg.faultDebugger).toHaveLength(3);
    expect(new Set(sg.faultDebugger.map((f) => f.id)).size).toBe(3);
    expect(sg.graphSchema).toBeNull();
    expect(sg.videoSlot).toBeNull();
    expect(sg.recordBlueprint.aim.length).toBeGreaterThan(0);
    expect(sg.recordBlueprint.apparatus.length).toBeGreaterThan(0);
    expect(sg.recordBlueprint.principle.length).toBeGreaterThan(0);
    expect(sg.recordBlueprint.formulas.length).toBeGreaterThan(0);
    expect(sg.recordBlueprint.diagramNote.length).toBeGreaterThan(0);
    expect(sg.recordBlueprint.procedure.length).toBeGreaterThan(0);
    expect(sg.recordBlueprint.tabularNote?.length ?? 0).toBeGreaterThan(0);
    expect(sg.recordBlueprint.calculation.length).toBeGreaterThan(0);
    expect(sg.recordBlueprint.result.length).toBeGreaterThan(0);

    expect(sp.marks).toBe(18);
    expect(sp.status).toBe('live');
    expect(sp.apparatusId).toBe('app-spherometer');
    expect(hasApparatus(sp.apparatusId)).toBe(true);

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

    // Index rows: both live, physics labCount parity at 26, flagship row untouched.
    const rowSg = syllabusIndex.labs.find((row) => row.id === 'phy-a-13-screw-gauge');
    const rowSp = syllabusIndex.labs.find((row) => row.id === 'phy-a-14-spherometer');
    expect(rowSg?.status).toBe('live');
    expect(rowSg?.marks).toBe(18);
    expect(rowSg?.section).toBe('A');
    expect(rowSg?.apparatusId).toBe('app-screw-gauge');
    expect(rowSp?.status).toBe('live');
    expect(rowSp?.marks).toBe(18);
    expect(rowSp?.section).toBe('A');
    expect(rowSp?.apparatusId).toBe('app-spherometer');
    const physicsRows = syllabusIndex.labs.filter((row) => row.subject === 'physics');
    expect(physicsRows).toHaveLength(19);
    const physicsSubject = syllabusIndex.subjects.find((subject) => subject.subject === 'physics');
    expect(physicsSubject?.labCount).toBe(19);
    expect(physicsSubject?.labCount).toBe(physicsRows.length);

    const ids = physicsCatalog.labs.map((lab) => lab.id);
    expect(ids.indexOf('phy-a-13-screw-gauge')).toBe(ids.indexOf('phy-a-12-rate-of-cooling') + 1);
    expect(ids.indexOf('phy-a-14-spherometer')).toBe(ids.indexOf('phy-a-13-screw-gauge') + 1);
    expect(ids.indexOf('phy-b-01-ohms-law')).toBe(ids.indexOf('phy-a-14-spherometer') + 1);

    const flagship = syllabusIndex.labs.find((row) => row.id === 'phy-a-01-vernier-callipers');
    expect(flagship?.status).toBe('live');
    expect(flagship?.apparatusId).toBe('app-vernier-callipers');
  });
});

describe('zero-blue & copy hygiene', () => {
  it('uses only non-blue six-digit hex colours', () => {
    const hexes = listScrewGaugeHexes();
    expect(hexes.length).toBeGreaterThan(10);
    for (const hex of hexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    expect(hexes).toContain('#1A1412');
    expect(hexes).toContain('#F3722C');
  });

  it('keeps all copy English / Latin-script Manglish with clean demo frames and 6 coach steps', () => {
    const lab = physicsCatalog.labs.find((entry) => entry.id === 'phy-a-13-screw-gauge');
    const blobs = [
      JSON.stringify(SCREW_GAUGE_COACH_STEPS),
      JSON.stringify(SCREW_GAUGE_DEMO_FRAMES),
      JSON.stringify(VIVA_POOL),
      JSON.stringify(lab),
    ];
    for (const blob of blobs) {
      expect(blob).not.toMatch(MALAYALAM_RE);
    }

    expect(SCREW_GAUGE_DEMO_FRAMES).toHaveLength(6);
    for (const frame of SCREW_GAUGE_DEMO_FRAMES) {
      expect(frame.caption).not.toContain('Step ');
      expect(frame.caption.startsWith('Step')).toBe(false);
    }

    expect(SCREW_GAUGE_COACH_STEPS).toHaveLength(6);
    expect(new Set(SCREW_GAUGE_COACH_STEPS.map((step) => step.id)).size).toBe(6);
    expect(SCREW_GAUGE_COACH_STEPS.map((step) => step.id)).toEqual([
      'sg-zero-check',
      'sg-pick-wire',
      'sg-read-loupe',
      'sg-log-reading',
      'sg-all-slots',
      'sg-calc-submit',
    ]);
    for (const step of SCREW_GAUGE_COACH_STEPS) {
      expect(step.targetId).toBeTruthy();
      if (typeof step.text !== 'string') {
        expect(step.text.classroom.length).toBeGreaterThan(0);
        expect(step.text.chayakada.length).toBeGreaterThan(0);
        expect(step.text.unfiltered.length).toBeGreaterThan(0);
      }
    }
  });
});
