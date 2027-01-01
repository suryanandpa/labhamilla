import { describe, expect, it } from 'vitest';
import catalogJson from '@data/syllabus/physics/catalog.json';
import indexJson from '@/data/syllabusIndex.data.json';
import { hasApparatus } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import {
  AMMETER_LC_MA,
  AMMETER_MAX_MA,
  CIRCUIT_OPTION_IDS,
  CIRCUIT_ORDER_XOR,
  CIRCUIT_VIVA_POOL,
  EMF_V,
  LEARN_WIRE,
  MAX_PARALLAX_DEG,
  PARALLAX_XOR,
  RHEOSTAT_MAX_OHMS,
  TRIAL_COUNT,
  VIVA_XOR,
  VOLTMETER_LC_V,
  VOLTMETER_MAX_V,
  ZERO_ERROR_XOR,
  applyZeroCorrection,
  clampParallaxDeg,
  clampRheostatOhms,
  circuitOptionOrder,
  composeResistivityInput,
  computeZeroErrorMa,
  crossSectionAreaMm2,
  currentAtA,
  displayedReadings,
  formatSignedMa,
  generateExamWire,
  generateWire,
  gradeOhmsLawAttempt,
  initialParallaxDeg,
  listCircuitBenchHexes,
  parallaxShiftMa,
  parallaxShiftV,
  parseResistivityInput,
  pickVivaPrompt,
  rheostatFloorOhms,
  resistivityOhmM,
  voltageAcrossWire,
  type CircuitAttemptRow,
  type CircuitRowTruth,
  type OhmsLawAttemptInput,
} from '../engine';
import { CIRCUIT_COACH_STEPS, CIRCUIT_DEMO_FRAMES } from '../circuitCoachSteps';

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
  graphSchema: {
    xKey: string;
    yKey: string;
    title: string;
    xLabel: string;
    yLabel: string;
    curveType: string;
    analysisHint?: string;
  } | null;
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
    vivaMarks: number | null;
    criteria: Array<{ id: string; label: string; marks: number | null; verified: boolean }>;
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
const BLUE_CLASS_RE =
  /\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|accent|decoration)-(?:blue|sky|cyan|indigo|teal|slate|navy|violet|purple)(?:-\d+)?\b/;
const UNSEEDED_RANDOM = 'Math.' + 'random(';

/** Raw source text of every circuit-bench module (no node:fs needed). */
const RAW_SOURCE = import.meta.glob('../*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

function perfectAttempt(): OhmsLawAttemptInput {
  const wire = LEARN_WIRE;
  return {
    wire,
    trueZeroErrorMa: 0,
    formulaFlags: { ohmsLaw: true, slopeRule: true, resistivityFormulas: true, meanRule: true },
    circuitVerified: true,
    enteredZeroErrorMa: 0,
    rows: wire.trials.map((trial, index) => ({
      trialSlot: index + 1,
      currentRaw: trial.currentA.toFixed(2) + ' A',
      voltageRaw: trial.voltageV.toFixed(2) + ' V',
      resistanceRaw: '10 Ω',
    })),
    truths: wire.trials.map((trial) => ({ currentA: trial.currentA, voltageV: trial.voltageV })),
    meanResistance: '10 Ω',
    areaMm2: '0.0908',
    resistivity: '1.13e-6 Ω·m',
    vivaCorrect: true,
  };
}

function itemEarned(result: ReturnType<typeof gradeOhmsLawAttempt>, id: string): number {
  return result.breakdown.items.find((item) => item.id === id)?.earned ?? -1;
}

describe('1. Circuit constants', () => {
  it('locks the bench constants and XOR salts', () => {
    expect(EMF_V).toBe(2.0);
    expect(RHEOSTAT_MAX_OHMS).toBe(95);
    expect(AMMETER_MAX_MA).toBe(100);
    expect(AMMETER_LC_MA).toBe(2);
    expect(VOLTMETER_MAX_V).toBe(3);
    expect(VOLTMETER_LC_V).toBe(0.05);
    expect(MAX_PARALLAX_DEG).toBe(20);
    expect(TRIAL_COUNT).toBe(6);
    expect(ZERO_ERROR_XOR).toBe(0x6f686d73);
    expect(PARALLAX_XOR).toBe(0x70617278);
    expect(VIVA_XOR).toBe(0x76697661);
    expect(CIRCUIT_ORDER_XOR).toBe(0x63697263);
  });
});

describe('2. Circuit math', () => {
  it('computes series current, wire voltage, rheostat floor and clamping', () => {
    expect(currentAtA(90, 10)).toBe(0.02);
    expect(voltageAcrossWire(0.02, 10)).toBe(0.2);
    expect(currentAtA(10, 10)).toBe(0.1);
    expect(voltageAcrossWire(0.1, 10)).toBe(1);

    expect(clampRheostatOhms(0, 10)).toBe(10);
    expect(clampRheostatOhms(50, 10)).toBe(50);
    expect(clampRheostatOhms(999, 10)).toBe(95);
    for (let r = 6; r <= 14; r += 1) {
      expect(rheostatFloorOhms(r)).toBe(20 - r);
      expect(clampRheostatOhms(0, r)).toBe(20 - r);
      expect(clampRheostatOhms(12, r)).toBe(Math.max(20 - r, 12));
    }
    expect(clampRheostatOhms(Number.NaN, 10)).toBe(10);
  });

  it('computes area of cross-section and resistivity in ohm-metre', () => {
    expect(crossSectionAreaMm2(0.34)).toBeCloseTo(0.0908, 4);
    expect(crossSectionAreaMm2(0.34)).toBeCloseTo((Math.PI * 0.34 * 0.34) / 4, 10);
    expect(resistivityOhmM(10, 0.34, 0.8)).toBeCloseTo(1.1349e-6, 9);
  });

  it('returns 0, never NaN, for degenerate inputs', () => {
    expect(currentAtA(Number.NaN, 10)).toBe(0);
    expect(currentAtA(90, Number.NaN)).toBe(0);
    expect(currentAtA(-10, 10)).toBe(0);
    expect(voltageAcrossWire(Number.NaN, 10)).toBe(0);
    expect(voltageAcrossWire(0.02, Number.POSITIVE_INFINITY)).toBe(0);
    expect(crossSectionAreaMm2(0)).toBe(0);
    expect(crossSectionAreaMm2(-0.5)).toBe(0);
    expect(crossSectionAreaMm2(Number.NaN)).toBe(0);
    expect(resistivityOhmM(10, 0, 0.8)).toBe(0);
    expect(resistivityOhmM(10, 0.34, 0)).toBe(0);
    expect(resistivityOhmM(Number.NaN, 0.34, 0.8)).toBe(0);
    expect(resistivityOhmM(Number.POSITIVE_INFINITY, 0.34, 0.8)).toBe(0);
    expect(Number.isNaN(currentAtA(Number.NaN, Number.NaN))).toBe(false);
  });
});

describe('3. Displayed-reading convention', () => {
  it('shifts only the ammeter for a zero error and keeps the voltmeter untouched', () => {
    const shown = displayedReadings({ currentA: 0.02, voltageV: 0.2 }, 3, 0);
    expect(shown.displayedCurrentA).toBeCloseTo(0.023, 10);
    expect(shown.displayedVoltageV).toBeCloseTo(0.2, 10);
  });

  it('quantises parallax shift in whole least counts (max 2 LC)', () => {
    expect(parallaxShiftMa(12)).toBe(0.004);
    expect(parallaxShiftMa(-20)).toBe(-0.004);
    expect(parallaxShiftMa(0)).toBe(0);
    expect(parallaxShiftMa(20)).toBe(0.004);
    expect(parallaxShiftV(12)).toBe(0.1);
    expect(parallaxShiftV(-20)).toBe(-0.1);
    expect(parallaxShiftV(0)).toBe(0);
  });

  it('applyZeroCorrection removes the seeded zero error and recovers the true current', () => {
    const pos = displayedReadings({ currentA: 0.02, voltageV: 0.2 }, 4, 0);
    expect(applyZeroCorrection(pos.displayedCurrentA, 4)).toBeCloseTo(0.02, 10);

    const neg = displayedReadings({ currentA: 0.06, voltageV: 0.6 }, -5, 0);
    expect(applyZeroCorrection(neg.displayedCurrentA, -5)).toBeCloseTo(0.06, 10);

    // A centred eye plus corrected zero matches the true pair.
    const shifted = displayedReadings({ currentA: 0.04, voltageV: 0.4 }, 3, 0);
    expect(applyZeroCorrection(shifted.displayedCurrentA, 3)).toBeCloseTo(0.04, 10);
    expect(shifted.displayedVoltageV).toBeCloseTo(0.4, 10);
  });
});

describe('4. Seeded determinism, bounds and LEARN_WIRE', () => {
  it('is deterministic per seed and differs across seeds', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateExamWire(seed)).toEqual(generateExamWire(seed));
    }
    expect(generateExamWire(1)).not.toEqual(generateExamWire(2));
    expect(generateExamWire(8)).toBeDefined();
  });

  it('keeps every seeded wire inside the DHSE bounds across 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const wire = generateExamWire(seed);
      expect(wire.resistanceOhms).toBeGreaterThanOrEqual(6);
      expect(wire.resistanceOhms).toBeLessThanOrEqual(14);
      expect(wire.lengthM).toBeGreaterThanOrEqual(0.6);
      expect(wire.lengthM).toBeLessThanOrEqual(1.0);
      expect(wire.diameterMm).toBeGreaterThanOrEqual(0.28);
      expect(wire.diameterMm).toBeLessThanOrEqual(0.48);
      expect(wire.trials).toHaveLength(TRIAL_COUNT);

      for (let k = 0; k < wire.trials.length; k += 1) {
        const trial = wire.trials[k];
        expect(trial.trial).toBe(k + 1);
        expect(trial.currentA).toBeGreaterThanOrEqual(0.02 - 1e-9);
        expect(trial.currentA).toBeLessThanOrEqual(0.1 + 1e-9);
        expect(Math.round(trial.currentA * 1000)).toBeGreaterThanOrEqual(20);
        expect(Math.round(trial.currentA * 1000)).toBeLessThanOrEqual(100);
        if (k > 0) {
          expect(trial.currentA).toBeGreaterThan(wire.trials[k - 1].currentA);
          expect(Math.round((trial.currentA - wire.trials[k - 1].currentA) * 1000)).toBeGreaterThanOrEqual(10);
        }
        expect(trial.rheostatOhms).toBeGreaterThanOrEqual(20 - wire.resistanceOhms - 1e-6);
        expect(trial.rheostatOhms).toBeLessThanOrEqual(RHEOSTAT_MAX_OHMS);
        expect(currentAtA(trial.rheostatOhms, wire.resistanceOhms)).toBeCloseTo(trial.currentA, 6);
        expect(trial.voltageV).toBeCloseTo(trial.currentA * wire.resistanceOhms, 6);
      }

      const rho = resistivityOhmM(wire.resistanceOhms, wire.diameterMm, wire.lengthM);
      expect(Number.isFinite(rho)).toBe(true);
      expect(rho).toBeGreaterThan(3.6e-7);
      expect(rho).toBeLessThan(4.3e-6);
    }
  });

  it('pins the LEARN_WIRE benchmark table exactly', () => {
    expect(LEARN_WIRE.resistanceOhms).toBe(10);
    expect(LEARN_WIRE.lengthM).toBe(0.8);
    expect(LEARN_WIRE.diameterMm).toBe(0.34);
    expect(LEARN_WIRE.trials).toHaveLength(6);

    const currentsMa = [20, 30, 40, 60, 80, 100];
    const rheostats = [90, 56.6667, 40, 23.3333, 15, 10];
    LEARN_WIRE.trials.forEach((trial, index) => {
      expect(trial.trial).toBe(index + 1);
      expect(trial.currentA).toBeCloseTo(currentsMa[index] / 1000, 9);
      expect(trial.voltageV).toBeCloseTo((currentsMa[index] / 1000) * 10, 9);
      expect(trial.rheostatOhms).toBeCloseTo(rheostats[index], 3);
    });
    expect(crossSectionAreaMm2(0.34)).toBeCloseTo(0.0908, 4);
    expect(resistivityOhmM(10, 0.34, 0.8)).toBeCloseTo(1.135e-6, 9);

    expect(generateWire(7, 'learn')).toEqual(LEARN_WIRE);
    expect(generateWire(7, 'auto-demo')).toEqual(LEARN_WIRE);
    expect(generateWire(42, 'exam')).toEqual(generateExamWire(42));
  });
});

describe('5. Mess-up streams', () => {
  it('seeds signed zero error in +/-[3, 5] mA only when enabled', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const zero = computeZeroErrorMa(seed, true);
      expect(zero).not.toBe(0);
      expect(Math.abs(zero)).toBeGreaterThanOrEqual(3);
      expect(Math.abs(zero)).toBeLessThanOrEqual(5);
      expect(Number.isInteger(zero)).toBe(true);
      expect(computeZeroErrorMa(seed, true)).toBe(zero);
      expect(computeZeroErrorMa(seed, false)).toBe(0);
    }
    expect(formatSignedMa(3)).toBe('+3 mA');
    expect(formatSignedMa(-4)).toBe('-4 mA');
    expect(formatSignedMa(0)).toBe('0 mA');
  });

  it('seeds eye-level parallax in +/-[10, 16] degrees and clamps to +/-20', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const deg = initialParallaxDeg(seed, true);
      expect(deg).not.toBe(0);
      expect(Math.abs(deg)).toBeGreaterThanOrEqual(10);
      expect(Math.abs(deg)).toBeLessThanOrEqual(16);
      expect(initialParallaxDeg(seed, true)).toBe(deg);
      expect(initialParallaxDeg(seed, false)).toBe(0);
      expect(Number.isInteger(deg)).toBe(true);
    }
    expect(clampParallaxDeg(45)).toBe(20);
    expect(clampParallaxDeg(-50)).toBe(-20);
    expect(clampParallaxDeg(0)).toBe(0);
    expect(clampParallaxDeg(Number.NaN)).toBe(0);
  });
});

describe('6. 18-mark Ohm law grading', () => {
  it('awards 18/18 with breakdown 5/2/6/4/1 for the perfect learn attempt', () => {
    const result = gradeOhmsLawAttempt(perfectAttempt());
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(itemEarned(result, 'formula')).toBe(5);
    expect(itemEarned(result, 'setup')).toBe(2);
    expect(itemEarned(result, 'performance')).toBe(6);
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(itemEarned(result, 'viva')).toBe(1);
    expect(result.notes).toEqual([]);
    expect(result.trueValues.resistanceOhms).toBe(10);
    expect(result.trueValues.areaMm2).toBeCloseTo(0.0908, 4);
    expect(result.trueValues.resistivityOhmM).toBeCloseTo(1.1349e-6, 9);

    // Milliampere current cells are unit-aware too.
    const base = perfectAttempt();
    const maRows: CircuitAttemptRow[] = base.rows.map((row, index) => ({
      ...row,
      currentRaw: (LEARN_WIRE.trials[index].currentA * 1000).toFixed(0) + ' mA',
    }));
    const maResult = gradeOhmsLawAttempt({ ...base, rows: maRows });
    expect(itemEarned(maResult, 'performance')).toBe(6);
    expect(maResult.breakdown.earnedTotal).toBe(18);
  });

  it('flags a flipped zero-error sign (17 marks + zero_error_sign_flipped)', () => {
    const result = gradeOhmsLawAttempt({
      ...perfectAttempt(),
      trueZeroErrorMa: 3,
      enteredZeroErrorMa: -3,
    });
    expect(result.zeroErrorSignFlipped).toBe(true);
    expect(result.notes).toContain('zero_error_sign_flipped');
    expect(itemEarned(result, 'setup')).toBe(1);
    expect(result.breakdown.earnedTotal).toBe(17);

    const okZero = gradeOhmsLawAttempt({
      ...perfectAttempt(),
      trueZeroErrorMa: 3,
      enteredZeroErrorMa: 2,
    });
    expect(okZero.zeroErrorSignFlipped).toBe(false);
    expect(itemEarned(okZero, 'setup')).toBe(2);
    expect(okZero.breakdown.earnedTotal).toBe(18);
  });

  it('drops the setup mark for a wrong circuit tap', () => {
    const result = gradeOhmsLawAttempt({ ...perfectAttempt(), circuitVerified: false });
    expect(itemEarned(result, 'setup')).toBeLessThanOrEqual(1);
    expect(itemEarned(result, 'setup')).toBe(1);
    expect(result.breakdown.earnedTotal).toBe(17);
  });

  it('accepts ohm aliases, rejects a unit-less mean R, and handles rho unit conversions', () => {
    const alias = gradeOhmsLawAttempt({ ...perfectAttempt(), meanResistance: '10 ohm' });
    expect(itemEarned(alias, 'calculation')).toBe(4);
    expect(alias.notes).not.toContain('missing_or_wrong_unit');
    expect(alias.breakdown.earnedTotal).toBe(18);

    const noUnit = gradeOhmsLawAttempt({ ...perfectAttempt(), meanResistance: '10' });
    expect(noUnit.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(noUnit, 'calculation')).toBeLessThanOrEqual(3);

    const ohmCm = gradeOhmsLawAttempt({ ...perfectAttempt(), resistivity: '1.13e-4 Ω·cm' });
    expect(ohmCm.notes).not.toContain('missing_or_wrong_unit');
    expect(itemEarned(ohmCm, 'calculation')).toBe(4);
    expect(ohmCm.breakdown.earnedTotal).toBe(18);

    for (const raw of [
      '1.1349e-6 ohm m',
      '1.1349e-6 ohm-m',
      '1.1349e-6 Ω m',
      '1.1349e-6 Ω·m',
      '1.1349e-4 ohm cm',
      '1.1349e-4 ohm-cm',
      '1.1349e-4 Ω cm',
    ]) {
      const res = gradeOhmsLawAttempt({ ...perfectAttempt(), resistivity: raw });
      expect(itemEarned(res, 'calculation'), raw).toBe(4);
    }

    expect(parseResistivityInput('1.13e-6 Ω·m')).toEqual({ valueOhmM: 1.13e-6, unitOk: true });
    expect(parseResistivityInput('1.13e-4 Ω·cm').valueOhmM).toBeCloseTo(1.13e-6, 12);
    expect(parseResistivityInput('1.13e-6 joules').unitOk).toBe(false);
    expect(parseResistivityInput('').valueOhmM).toBeNull();
    expect(composeResistivityInput('1.13e-4', 'Ω·cm')).toBe('1.13e-4 Ω·cm');
    expect(composeResistivityInput('1.13e-6 Ω·m', 'Ω·cm')).toBe('1.13e-6 Ω·m');
    expect(composeResistivityInput('', 'Ω·m')).toBe('');
  });

  it('penalises area off by more than 2% and resistivity off by more than 5%', () => {
    const badArea = gradeOhmsLawAttempt({ ...perfectAttempt(), areaMm2: '0.12' });
    expect(itemEarned(badArea, 'calculation')).toBeLessThanOrEqual(3);

    const badRho = gradeOhmsLawAttempt({ ...perfectAttempt(), resistivity: '2.0e-6 Ω·m' });
    expect(itemEarned(badRho, 'calculation')).toBeLessThanOrEqual(3);

    const badRhoUnit = gradeOhmsLawAttempt({ ...perfectAttempt(), resistivity: '1.13e-6 joules' });
    expect(badRhoUnit.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(badRhoUnit, 'calculation')).toBeLessThanOrEqual(3);
  });

  it('drops one performance mark when a logged row disagrees with the live truth by > 1 LC', () => {
    const base = perfectAttempt();
    const driftedRows: CircuitAttemptRow[] = base.rows.map((row, index) =>
      index === 2 ? { ...row, currentRaw: '0.055 A' } : row,
    );
    const result = gradeOhmsLawAttempt({ ...base, rows: driftedRows });
    expect(itemEarned(result, 'performance')).toBe(5);
    expect(result.rowResults[2].currentOk).toBe(false);
    expect(result.rowResults[2].ok).toBe(false);
    expect(result.breakdown.earnedTotal).toBe(17);
  });

  it('flags trial_slot_reused for a repeated chip and scores that row zero', () => {
    const base = perfectAttempt();
    const result = gradeOhmsLawAttempt({
      ...base,
      rows: [
        ...base.rows,
        { trialSlot: 2, currentRaw: '0.03 A', voltageRaw: '0.30 V', resistanceRaw: '10 Ω' },
      ],
      truths: [...base.truths, { currentA: 0.03, voltageV: 0.3 }],
    });
    expect(result.notes).toContain('trial_slot_reused');
    expect(result.rowResults[6].reused).toBe(true);
    expect(result.rowResults[6].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(6);
  });

  it('scores an empty attempt 0/18 with verdict empty and zero NaNs', () => {
    const result = gradeOhmsLawAttempt({
      wire: LEARN_WIRE,
      trueZeroErrorMa: 0,
      formulaFlags: { ohmsLaw: false, slopeRule: false, resistivityFormulas: false, meanRule: false },
      circuitVerified: false,
      enteredZeroErrorMa: null,
      rows: [],
      truths: [],
      meanResistance: '',
      areaMm2: '',
      resistivity: '',
      vivaCorrect: false,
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

  it('keeps every breakdown number finite over 60 seeded exam attempts', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const wire = generateExamWire(seed);
      const trueZero = computeZeroErrorMa(seed, true);
      const viva = pickVivaPrompt(seed);
      const rows: CircuitAttemptRow[] = [];
      const truths: CircuitRowTruth[] = [];
      wire.trials.forEach((trial, index) => {
        if (seed % 3 === 0 && index >= 4) return;
        const currentRaw =
          seed % 4 === 0
            ? trial.currentA.toFixed(4) + ' A'
            : seed % 4 === 1
              ? (trial.currentA * 1000).toFixed(1) + ' mA'
              : trial.currentA.toFixed(3) + ' A';
        rows.push({
          trialSlot: trial.trial,
          currentRaw,
          voltageRaw: trial.voltageV.toFixed(2) + ' V',
          resistanceRaw: (trial.voltageV / trial.currentA).toFixed(1) + ' Ω',
        });
        truths.push({ currentA: trial.currentA, voltageV: trial.voltageV });
      });

      const result = gradeOhmsLawAttempt({
        wire,
        trueZeroErrorMa: trueZero,
        formulaFlags: {
          ohmsLaw: true,
          slopeRule: seed % 2 === 0,
          resistivityFormulas: true,
          meanRule: seed % 5 !== 0,
        },
        circuitVerified: seed % 2 === 0,
        enteredZeroErrorMa: seed % 4 === 0 ? trueZero : -trueZero,
        rows,
        truths,
        meanResistance: wire.resistanceOhms.toFixed(2) + ' Ω',
        areaMm2: crossSectionAreaMm2(wire.diameterMm).toFixed(4),
        resistivity: resistivityOhmM(wire.resistanceOhms, wire.diameterMm, wire.lengthM).toExponential(2) + ' Ω·m',
        vivaCorrect: seed % 2 === 1 && viva.id.length > 0,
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
      for (const row of result.rowResults) {
        expect(typeof row.ok).toBe('boolean');
        expect(Number.isFinite(row.trialSlot)).toBe(true);
      }
    }
  });
});

describe('7. Viva pool and seeded shuffles', () => {
  it('has 4 unique prompts with valid shuffled correctIndex values', () => {
    expect(CIRCUIT_VIVA_POOL).toHaveLength(4);
    expect(new Set(CIRCUIT_VIVA_POOL.map((prompt) => prompt.id)).size).toBe(4);
    expect(new Set(CIRCUIT_VIVA_POOL.map((prompt) => prompt.question)).size).toBe(4);
    for (const prompt of CIRCUIT_VIVA_POOL) {
      expect(prompt.options.length).toBeGreaterThanOrEqual(2);
      expect(prompt.correctIndex).toBeGreaterThanOrEqual(0);
      expect(prompt.correctIndex).toBeLessThan(prompt.options.length);
      expect(prompt.explanation.length).toBeGreaterThan(0);
    }

    for (const seed of [1, 42, 999, 77777]) {
      const a = pickVivaPrompt(seed);
      const b = pickVivaPrompt(seed);
      expect(a).toEqual(b);
      expect(a.correctIndex).toBeGreaterThanOrEqual(0);
      expect(a.correctIndex).toBeLessThan(a.options.length);
      expect(CIRCUIT_VIVA_POOL.map((prompt) => prompt.id)).toContain(a.id);
    }
  });

  it('shuffles options so the correct answer is never positionally fixed', () => {
    const picks = new Set<string>();
    const positions = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const picked = pickVivaPrompt(seed);
      picks.add(picked.id);
      positions.add(picked.correctIndex);
      const base = CIRCUIT_VIVA_POOL.find((prompt) => prompt.id === picked.id);
      expect(base).toBeDefined();
      if (!base) continue;
      expect(picked.options[picked.correctIndex]).toBe(base.options[base.correctIndex]);
      expect([...picked.options].sort()).toEqual([...base.options].sort());
    }
    expect(picks.size).toBeGreaterThan(1);
    expect(positions.size).toBeGreaterThan(1);

    for (const seed of [1, 42, 999]) {
      const order = circuitOptionOrder(seed);
      expect(order).toHaveLength(3);
      expect([...order].sort()).toEqual([...CIRCUIT_OPTION_IDS].sort());
      expect(circuitOptionOrder(seed)).toEqual(order);
    }
    const orders = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) orders.add(circuitOptionOrder(seed).join(','));
    expect(orders.size).toBeGreaterThan(1);
  });
});

describe('8. Catalog, index & registry parity', () => {
  it('flips phy-b-01-ohms-law live with the complete DHSE content', () => {
    expect(physicsCatalog.labs).toHaveLength(26);
    expect(physicsCatalog.version).toBe('1.0.0');

    const lab = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-01-ohms-law');
    expect(lab).toBeDefined();
    if (!lab) return;

    expect(lab.subject).toBe('physics');
    expect(lab.section).toBe('B');
    expect(lab.marks).toBe(18);
    expect(lab.status).toBe('live');
    expect(lab.apparatusId).toBe('app-circuit-bench');
    expect(hasApparatus(lab.apparatusId)).toBe(true);
    expect(lab.imperfectionsSupported).toEqual(['zeroError', 'parallaxOffset']);

    expect(lab.observationSchema.map((col) => col.key)).toEqual(['current', 'voltage', 'resistance']);
    expect(lab.observationSchema.map((col) => col.label)).toEqual([
      'Current I',
      'Potential difference V',
      'Resistance R = V / I',
    ]);
    expect(lab.observationSchema.map((col) => col.unit)).toEqual(['A', 'V', 'Ω']);

    expect(lab.graphSchema?.xKey).toBe('current');
    expect(lab.graphSchema?.yKey).toBe('voltage');
    expect(lab.graphSchema?.title).toBe('Voltage against current');
    expect(lab.graphSchema?.xLabel).toBe('Current I (A)');
    expect(lab.graphSchema?.yLabel).toBe('Potential difference V (V)');
    expect(lab.graphSchema?.curveType).toBe('linear');

    expect(lab.vivaBank).toHaveLength(4);
    expect(new Set(lab.vivaBank.map((item) => item.id)).size).toBe(4);
    expect(lab.vivaBank.map((item) => item.id)).toEqual([
      'phy-b-01-v1',
      'phy-b-01-v2',
      'phy-b-01-v3',
      'phy-b-01-v4',
    ]);
    expect(lab.faultDebugger).toHaveLength(3);
    expect(new Set(lab.faultDebugger.map((item) => item.id)).size).toBe(3);
    expect(lab.videoSlot).toBeNull();

    // recordBlueprint is complete; apparatus + procedure stay byte-identical to pre-task values.
    expect(lab.recordBlueprint.aim.length).toBeGreaterThan(0);
    expect(lab.recordBlueprint.principle.length).toBeGreaterThan(0);
    expect(lab.recordBlueprint.formulas).toHaveLength(4);
    expect(lab.recordBlueprint.diagramNote.length).toBeGreaterThan(0);
    expect(lab.recordBlueprint.tabularNote?.length ?? 0).toBeGreaterThan(0);
    expect(lab.recordBlueprint.calculation.length).toBeGreaterThan(0);
    expect(lab.recordBlueprint.result.length).toBeGreaterThan(0);
    expect(lab.recordBlueprint.apparatus).toEqual([
      'Resistance wire mounted on a board',
      'Battery (DC source), rheostat, key',
      'Ammeter, voltmeter and connecting wires',
      'Screw gauge and metre scale',
    ]);
    expect(lab.recordBlueprint.procedure).toEqual([
      'Connect the resistance wire, ammeter, rheostat, key and battery in series, with the voltmeter in parallel across the wire.',
      'Check that the ammeter and voltmeter read zero and that the connections are tight.',
      'Vary the current in steps with the rheostat and record the ammeter and voltmeter readings each time.',
      'Plot V against I, find the slope, measure the length and diameter of the wire and compute its resistivity.',
    ]);

    // Rubric untouched: 5 + 2 + 6 + 4 + 1 verified, paper 40, record 4, viva null.
    expect(physicsCatalog.rubric.totalMarks).toBe(40);
    expect(physicsCatalog.rubric.recordMarks).toBe(4);
    expect(physicsCatalog.rubric.vivaMarks).toBeNull();
    const byId = new Map(physicsCatalog.rubric.criteria.map((c) => [c.id, c]));
    expect(byId.get('formula-principle')?.marks).toBe(5);
    expect(byId.get('apparatus-setup')?.marks).toBe(2);
    expect(byId.get('performance-observations')?.marks).toBe(6);
    expect(byId.get('calculation-result')?.marks).toBe(4);
    expect(byId.get('viva')?.marks).toBe(1);
    for (const id of [
      'formula-principle',
      'apparatus-setup',
      'performance-observations',
      'calculation-result',
      'viva',
    ]) {
      expect(byId.get(id)?.verified).toBe(true);
    }

    // Index row flipped live; labCount parity 26; flagship row untouched.
    const row = syllabusIndex.labs.find((entry) => entry.id === 'phy-b-01-ohms-law');
    expect(row?.status).toBe('live');
    expect(row?.marks).toBe(18);
    expect(row?.section).toBe('B');
    expect(row?.apparatusId).toBe('app-circuit-bench');
    const physicsRows = syllabusIndex.labs.filter((entry) => entry.subject === 'physics');
    expect(physicsRows).toHaveLength(26);
    const physicsSubject = syllabusIndex.subjects.find((entry) => entry.subject === 'physics');
    expect(physicsSubject?.labCount).toBe(26);
    expect(physicsSubject?.labCount).toBe(physicsRows.length);
    const flagship = syllabusIndex.labs.find((entry) => entry.id === 'phy-a-01-vernier-callipers');
    expect(flagship?.status).toBe('live');
    expect(flagship?.apparatusId).toBe('app-vernier-callipers');

    // Zero Malayalam in the new catalog object.
    expect(JSON.stringify(lab)).not.toMatch(MALAYALAM_RE);
  });
});

describe('9. Zero-blue audit', () => {
  it('uses only non-blue six-digit hex literals', () => {
    const hexes = listCircuitBenchHexes();
    expect(hexes.length).toBeGreaterThan(10);
    for (const hex of hexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    expect(hexes).toContain('#1A1412');
    expect(hexes).toContain('#F3722C');
  });

  it('keeps every rig module free of blue utilities, external URLs, Malayalam and unseeded randomness', () => {
    const files = Object.entries(RAW_SOURCE);
    expect(files.length).toBeGreaterThanOrEqual(6);
    for (const [path, content] of files) {
      expect(content.length, path).toBeGreaterThan(50);
      expect(BLUE_CLASS_RE.test(content), path).toBe(false);
      expect(MALAYALAM_RE.test(content), path).toBe(false);
      expect(content.includes(UNSEEDED_RANDOM), path).toBe(false);
      expect(/<img[^>]+src=["']https?:/i.test(content), path).toBe(false);
      expect(/src=\{?["']https?:/i.test(content), path).toBe(false);
      expect(/\b(?:DEC-\d+|TASK-\d+|comms\/)/.test(content), path).toBe(false);
      const hexes = content.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of hexes) {
        expect(isBlueDominantHex(hex), path + ' -> ' + hex).toBe(false);
      }
    }
  });

  it('keeps SI unit casing in MeterDials sub-labels via a normal-case range tail', () => {
    const source = RAW_SOURCE['../MeterDials.tsx'] ?? '';
    expect(source).toContain("indexOf(' · ')");
    expect(source).toContain('<span className="normal-case">{text.slice(splitAt + 3)}</span>');
    expect(source).toContain('<SubLabel text={meter.subLabel} />');
  });
});

describe('10. Copy hygiene', () => {
  it('keeps all coach tiers, clues, mistakes, viva and demo copy Malayalam-free', () => {
    const blobs = [
      JSON.stringify(CIRCUIT_COACH_STEPS),
      JSON.stringify(CIRCUIT_DEMO_FRAMES),
      JSON.stringify(CIRCUIT_VIVA_POOL),
    ];
    for (const blob of blobs) expect(blob).not.toMatch(MALAYALAM_RE);

    expect(CIRCUIT_COACH_STEPS).toHaveLength(6);
    expect(CIRCUIT_COACH_STEPS.map((step) => step.id)).toEqual([
      'cb-zero-check',
      'cb-verify-circuit',
      'cb-close-key',
      'cb-log-trial',
      'cb-all-trials',
      'cb-calc-submit',
    ]);
    expect(new Set(CIRCUIT_COACH_STEPS.map((step) => step.id)).size).toBe(6);
    expect(CIRCUIT_COACH_STEPS.map((step) => step.targetId)).toEqual([
      'circuit-bench-meters',
      'circuit-bench-svg',
      'circuit-bench-key',
      'circuit-log-btn',
      'circuit-log-btn',
      'circuit-results',
    ]);
    for (const step of CIRCUIT_COACH_STEPS) {
      expect(step.targetId).toBeTruthy();
      expect(typeof step.text).not.toBe('string');
      if (typeof step.text !== 'string') {
        expect(step.text.classroom.length).toBeGreaterThan(0);
        expect(step.text.chayakada.length).toBeGreaterThan(0);
        expect(step.text.unfiltered.length).toBeGreaterThan(0);
      }
    }

    const first = CIRCUIT_COACH_STEPS[0];
    expect(first.mistakes?.zero_error_sign_flipped).toBeDefined();
    expect(first.mistakes?.forgot_zero_check).toBeDefined();
    expect(CIRCUIT_COACH_STEPS[1].mistakes?.wrong_circuit).toBeDefined();
    expect(CIRCUIT_COACH_STEPS[3].mistakes?.wrong_reading).toBeDefined();
    expect(CIRCUIT_COACH_STEPS[1].completion).toEqual({ type: 'action', event: 'setup_complete' });
    expect(CIRCUIT_COACH_STEPS[3].completion).toEqual({ type: 'readings', count: 1 });
    expect(CIRCUIT_COACH_STEPS[4].completion).toEqual({ type: 'readings', count: 6 });
  });

  it('ships 6 demo frames without Step prefixes and the documented graph point counts', () => {
    expect(CIRCUIT_DEMO_FRAMES).toHaveLength(6);
    expect(CIRCUIT_DEMO_FRAMES.map((frame) => frame.keyClosed)).toEqual([
      false,
      false,
      true,
      true,
      true,
      true,
    ]);
    expect(CIRCUIT_DEMO_FRAMES.map((frame) => frame.rheostatOhms)).toEqual([
      95,
      95,
      90,
      40,
      10,
      23.3333,
    ]);
    expect(CIRCUIT_DEMO_FRAMES.map((frame) => frame.graphPointCount)).toEqual([0, 1, 3, 6, 6, 6]);
    for (const frame of CIRCUIT_DEMO_FRAMES) {
      expect(frame.caption.length).toBeGreaterThan(0);
      expect(frame.caption).not.toContain('Step ');
      expect(frame.caption.startsWith('Step')).toBe(false);
    }
  });
});
