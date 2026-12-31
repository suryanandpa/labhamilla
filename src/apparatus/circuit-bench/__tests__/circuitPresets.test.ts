import { describe, expect, it } from 'vitest';
import catalogJson from '@data/syllabus/physics/catalog.json';
import indexJson from '@/data/syllabusIndex.data.json';
import { hasApparatus } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import { checkMeasurement, convertUnit, normalizeUnit, unitsForDimension } from '@/utils/unitChecker';
import {
  CIRCUIT_COACH_STEPS,
  CIRCUIT_DEMO_FRAMES,
  DIODE_COACH_STEPS,
  DIODE_DEMO_FRAMES,
  GALVANOMETER_COACH_STEPS,
  GALVANOMETER_DEMO_FRAMES,
} from '../circuitCoachSteps';
import {
  CIRCUIT_OPTION_IDS,
  CIRCUIT_VIVA_POOL,
  DIODE_KNEE_CHOICES,
  DIODE_OPTION_IDS,
  DIODE_PSU_MAX_V,
  DIODE_SAT_MAX_UA,
  DIODE_SAT_MIN_UA,
  EMF_V,
  GALV_FULL_SCALE_MA,
  GALV_LC_DIV,
  GALV_RBOX_MAX_OHMS,
  GALV_RBOX_MIN_OHMS,
  GALV_SCALE_DIV,
  GALV_SHUNT_MAX_OHMS,
  GALV_SHUNT_MIN_OHMS,
  GALV_TARGET_RANGES_A,
  GALV_ZERO_XOR,
  GALV_VIVA_XOR,
  GALV_ORDER_XOR,
  DIODE_ZERO_XOR,
  DIODE_VIVA_XOR,
  DIODE_ORDER_XOR,
  DIODE_VJ,
  ZENER_IZ_TARGET_MA,
  ZENER_VZ_CHOICES,
  GALVANOMETER_OPTION_IDS,
  GALVANOMETER_VIVA_POOL,
  DIODE_VIVA_POOL,
  LEARN_DIODE,
  LEARN_GALV,
  LEARN_WIRE,
  ammeterShuntOhms,
  clampRBoxOhms,
  clampShuntOhms,
  computeDiodeZeroErrorUa,
  computeZeroErrorDiv,
  deflectionDiv,
  diodeOperatingPoint,
  diodeOptionOrder,
  figureOfMeritMaPerDiv,
  forwardCurrentMa,
  forwardOperatingPoint,
  galvOptionOrder,
  galvanometerCurrentMa,
  galvanometerShuntCurrentMa,
  generateDiodeSpec,
  generateGalvSpec,
  gradeDiodeAttempt,
  gradeGalvanometerAttempt,
  gradeOhmsLawAttempt,
  halfDeflectionExactDiv,
  halfDeflectionTargetDiv,
  needleDeflectionDiv,
  parseDeflectionInput,
  pickDiodeViva,
  pickGalvanometerViva,
  psuForForward,
  reverseCurrentUa,
  satCurrentFromKneeV,
  shuntForHalfDeflection,
  zenerCurrentMa,
  zenerVoltageV,
  type DiodeAttemptInput,
  type DiodeAttemptRow,
  type DiodeRowTruth,
  type DiodeSpec,
  type GalvanometerAttemptInput,
  type GalvanometerAttemptRow,
  type GalvanometerRowTruth,
  type GalvanometerSpec,
  type OhmsLawAttemptInput,
} from '../engine';
import {
  CIRCUIT_PRESETS,
  DIODE_PRESET,
  GALVANOMETER_PRESET,
  OHMS_LAW_PRESET,
  getCircuitPreset,
  listPresetHexes,
} from '../circuitPresets';

interface CatalogLabLite {
  id: string;
  subject: string;
  section: string;
  marks: number | null;
  status: string;
  apparatusId: string | null;
  observationSchema: Array<{ key: string; label: string; unit: string }>;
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

interface CatalogFileLite {
  version: string;
  rubric: {
    totalMarks: number;
    recordMarks: number;
    vivaMarks: number | null;
    criteria: Array<{ id: string; marks: number | null; verified: boolean }>;
  };
  labs: CatalogLabLite[];
}

interface IndexFileLite {
  subjects: Array<{ subject: string; labCount: number }>;
  labs: Array<{ id: string; subject: string; status: string; marks: number | null; section: string; apparatusId: string | null }>;
}

const physicsCatalog = catalogJson as unknown as CatalogFileLite;
const syllabusIndex = indexJson as unknown as IndexFileLite;

const MALAYALAM_RE = /[\u0D00-\u0D7F]/;
const BLUE_CLASS_RE =
  /\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|accent|decoration)-(?:blue|sky|cyan|indigo|teal|slate|navy|violet|purple)(?:-\d+)?\b/;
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

const RAW_SOURCE = import.meta.glob('../*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

/* ------------------------------- Helpers -------------------------------- */

function galvShuntedNeedle(spec: GalvanometerSpec, rBoxOhms: number, shuntOhms: number): number {
  return needleDeflectionDiv(
    galvanometerShuntCurrentMa(rBoxOhms, spec.gOhms, shuntOhms, spec.emfV),
  );
}

function galvTruths(spec: GalvanometerSpec): GalvanometerRowTruth[] {
  return spec.trials.map((trial) => ({
    rBoxOhms: trial.rBoxOhms,
    engagedShuntOhms: trial.shuntEngOhms,
    displayedDeflectionDiv: galvShuntedNeedle(spec, trial.rBoxOhms, trial.shuntEngOhms),
  }));
}

function perfectGalvInput(spec: GalvanometerSpec = LEARN_GALV): GalvanometerAttemptInput {
  const truths = galvTruths(spec);
  const rows: GalvanometerAttemptRow[] = spec.trials.map((trial, index) => {
    const truth = truths[index];
    const gCell = (trial.rBoxOhms * trial.shuntEngOhms) / (trial.rBoxOhms - trial.shuntEngOhms);
    return {
      trialSlot: trial.trial,
      resistanceRaw: trial.rBoxOhms.toFixed(0) + ' Ω',
      shuntRaw: trial.shuntEngOhms.toFixed(1) + ' Ω',
      deflectionRaw: Math.round(truth.displayedDeflectionDiv) + ' div',
      gRaw: gCell.toFixed(2) + ' Ω',
    };
  });
  return {
    spec,
    trueZeroErrorDiv: 0,
    formulaFlags: {
      seriesCurrent: true,
      halfRelation: true,
      halfCondition: true,
      figureOfMerit: true,
      ammeterShunt: true,
    },
    circuitVerified: true,
    enteredZeroErrorDiv: 0,
    rows,
    truths,
    meanG: spec.gOhms.toFixed(0) + ' Ω',
    figureOfMerit: figureOfMeritMaPerDiv(
      spec.emfV,
      spec.trials[0].rBoxOhms,
      spec.gOhms,
    ).toFixed(3),
    ammeterShunt: spec.ammeterShuntOhms.toFixed(2) + ' Ω',
    vivaCorrect: true,
  };
}

function itemEarned(result: { breakdown: { items: Array<{ id: string; earned: number }> } }, id: string): number {
  return result.breakdown.items.find((item) => item.id === id)?.earned ?? -1;
}

function diodeTruth(spec: DiodeSpec, chipIndex: number): DiodeRowTruth {
  const chip = spec.chips[chipIndex];
  const op = diodeOperatingPoint(chip.psuV, chip.bias, chip.component, spec);
  return {
    bias: op.bias,
    component: op.component,
    voltageV: op.voltageV,
    current: op.current,
    currentUnit: op.currentUnit,
  };
}

function perfectDiodeInput(spec: DiodeSpec = LEARN_DIODE): DiodeAttemptInput {
  const rows: DiodeAttemptRow[] = spec.chips.map((chip) => {
    if (chip.bias === 'forward') {
      return {
        chip: chip.chip,
        bias: 'forward' as const,
        component: 'diode' as const,
        vfRaw: chip.vfV.toFixed(2) + ' V',
        ifRaw: chip.ifMa.toFixed(2) + ' mA',
        vrRaw: '',
        irRaw: '',
      };
    }
    return {
      chip: chip.chip,
      bias: 'reverse' as const,
      component: chip.component,
      vfRaw: '',
      ifRaw: '',
      vrRaw: chip.vrV.toFixed(1) + ' V',
      irRaw: chip.irUa.toFixed(1) + ' µA',
    };
  });
  const truths = spec.chips.map((_, index) => diodeTruth(spec, index));
  return {
    spec,
    trueZeroErrorUa: 0,
    formulaFlags: {
      forwardEq: true,
      kneeDefinition: true,
      reverseSaturation: true,
      zenerRegulation: true,
      seriesResistance: true,
    },
    circuitVerified: true,
    enteredZeroErrorUa: 0,
    rows,
    truths,
    kneeV: spec.kneeV.toFixed(2),
    satUa: spec.satUa.toFixed(0) + ' µA',
    vzV: spec.vzV.toFixed(1),
    vivaCorrect: true,
  };
}

/* ================================ 1 ===================================== */

describe('1. Preset lookup', () => {
  it('resolves all three lab ids and keeps the registry wiring intact', () => {
    expect(getCircuitPreset('phy-b-01-ohms-law')).toBe(OHMS_LAW_PRESET);
    expect(getCircuitPreset('phy-b-04-galvanometer')).toBe(GALVANOMETER_PRESET);
    expect(getCircuitPreset('phy-b-11-diode-zener')).toBe(DIODE_PRESET);
    expect(Object.keys(CIRCUIT_PRESETS)).toHaveLength(3);
    expect(GALVANOMETER_PRESET.benchVariant).toBe('galvanometer');
    expect(DIODE_PRESET.benchVariant).toBe('diode');
    expect(OHMS_LAW_PRESET.vivaPoolId).toBe('ohms-law');
    expect(GALVANOMETER_PRESET.vivaPoolId).toBe('galvanometer');
    expect(DIODE_PRESET.vivaPoolId).toBe('diode');
  });

  it('falls back to the ohm\'s-law preset for unknown lab ids (never throws)', () => {
    expect(getCircuitPreset('does-not-exist')).toBe(OHMS_LAW_PRESET);
    expect(getCircuitPreset('')).toBe(OHMS_LAW_PRESET);
    expect(getCircuitPreset('che-01-kmno4-oxalic-titration')).toBe(OHMS_LAW_PRESET);
  });

  it('covers exactly the catalog labs wired to app-circuit-bench and matches observation keys', () => {
    const benchLabs = physicsCatalog.labs.filter((lab) => lab.apparatusId === 'app-circuit-bench');
    const benchIds = benchLabs.map((lab) => lab.id).sort();
    expect(benchIds).toEqual(Object.keys(CIRCUIT_PRESETS).sort());
    for (const preset of Object.values(CIRCUIT_PRESETS)) {
      const lab = physicsCatalog.labs.find((entry) => entry.id === preset.labId);
      expect(lab).toBeDefined();
      expect(lab?.observationSchema.map((col) => col.key)).toEqual([...preset.observationKeys]);
    }
    expect(OHMS_LAW_PRESET.observationKeys).toEqual(['current', 'voltage', 'resistance']);
    expect(GALVANOMETER_PRESET.observationKeys).toEqual([
      'resistance',
      'shunt',
      'deflection',
      'resistance_g',
    ]);
    expect(DIODE_PRESET.observationKeys).toEqual(['vf', 'if_ma', 'vr', 'ir']);
  });
});

/* ================================ 2 ===================================== */

describe("2. ohm's-law regression (preset references, never copies)", () => {
  it('references the existing coach steps, demo frames and viva pool by identity', () => {
    expect(OHMS_LAW_PRESET.coachSteps).toBe(CIRCUIT_COACH_STEPS);
    expect(OHMS_LAW_PRESET.demoFrames).toBe(CIRCUIT_DEMO_FRAMES);
    expect(OHMS_LAW_PRESET.vivaPoolId).toBe('ohms-law');
    expect(OHMS_LAW_PRESET.eyeLevelControl).toBe(true);
    expect(GALVANOMETER_PRESET.eyeLevelControl).toBe(false);
    expect(DIODE_PRESET.eyeLevelControl).toBe(false);
    expect(OHMS_LAW_PRESET.supplyBadge).toBe('E = 2.0 V');
    expect(GALVANOMETER_PRESET.supplyBadge).toBe('E = 2.0 V');
    expect(DIODE_PRESET.supplyBadge).toBe('PSU 0–12 V');
  });

  it('keeps the ohm\'s-law meter pair and observation keys byte-identical', () => {
    expect(OHMS_LAW_PRESET.meters).toEqual([
      {
        id: 'circuit-ammeter',
        min: 0,
        max: 100,
        majorStep: 20,
        minorStep: 2,
        unit: 'mA',
        label: 'Ammeter (series)',
        subLabel: 'Ammeter (series) · 0–100 mA',
      },
      {
        id: 'circuit-voltmeter',
        min: 0,
        max: 3,
        majorStep: 1,
        minorStep: 0.05,
        unit: 'V',
        label: 'Voltmeter (parallel)',
        subLabel: 'Voltmeter (parallel) · 0–3 V',
      },
    ]);
    expect(OHMS_LAW_PRESET.formulaOptions.map((f) => [f.key, f.marks])).toEqual([
      ['ohmsLaw', '1m'],
      ['slopeRule', '1m'],
      ['resistivityFormulas', '2m'],
      ['meanRule', '1m'],
    ]);
    expect(OHMS_LAW_PRESET.circuitOptions).toEqual({
      ids: CIRCUIT_OPTION_IDS,
      correctId: 'series-parallel',
      captions: ['Circuit A', 'Circuit B', 'Circuit C'],
    });
    expect(DIODE_PRESET.meters.slice(0, 2)).toEqual(OHMS_LAW_PRESET.meters);
  });

  it('keeps the ohm\'s-law benchmark and 18-mark grader intact (byte-preservation spot-check)', () => {
    const attempt: OhmsLawAttemptInput = {
      wire: LEARN_WIRE,
      trueZeroErrorMa: 0,
      formulaFlags: { ohmsLaw: true, slopeRule: true, resistivityFormulas: true, meanRule: true },
      circuitVerified: true,
      enteredZeroErrorMa: 0,
      rows: LEARN_WIRE.trials.map((trial, index) => ({
        trialSlot: index + 1,
        currentRaw: trial.currentA.toFixed(2) + ' A',
        voltageRaw: trial.voltageV.toFixed(2) + ' V',
        resistanceRaw: '10 Ω',
      })),
      truths: LEARN_WIRE.trials.map((trial) => ({
        currentA: trial.currentA,
        voltageV: trial.voltageV,
      })),
      meanResistance: '10 Ω',
      areaMm2: '0.0908',
      resistivity: '1.13e-6 Ω·m',
      vivaCorrect: true,
    };
    const result = gradeOhmsLawAttempt(attempt);
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(EMF_V).toBe(2);
  });
});

/* ================================ 3 ===================================== */

describe('3. Galvanometer math', () => {
  it('locks the bench constants', () => {
    expect(GALV_SCALE_DIV).toBe(30);
    expect(GALV_LC_DIV).toBe(1);
    expect(GALV_FULL_SCALE_MA).toBe(3);
    expect(GALV_RBOX_MIN_OHMS).toBe(700);
    expect(GALV_RBOX_MAX_OHMS).toBe(1400);
    expect(GALV_SHUNT_MIN_OHMS).toBe(10);
    expect(GALV_SHUNT_MAX_OHMS).toBe(400);
    expect(GALV_TARGET_RANGES_A).toEqual([1.5, 3]);
    expect(GALV_ZERO_XOR).toBe(0x67616c76);
    expect(GALV_VIVA_XOR).toBe(0x67616c02);
    expect(GALV_ORDER_XOR).toBe(0x67616c03);
  });

  it('computes the series current, deflection and half-deflection shunt', () => {
    expect(galvanometerCurrentMa(900, 100, 2)).toBe(2);
    expect(galvanometerCurrentMa(1000, 100, 2)).toBeCloseTo(1.81818, 5);
    expect(deflectionDiv(2)).toBe(20);
    expect(deflectionDiv(1.8181818)).toBe(18);
    expect(shuntForHalfDeflection(900, 100)).toBe(90);
    expect(shuntForHalfDeflection(1000, 100)).toBeCloseTo(90.90909, 4);
    expect(halfDeflectionExactDiv(900, 100)).toBe(10);
    expect(halfDeflectionTargetDiv(900, 100)).toBe(10);
    expect(halfDeflectionTargetDiv(1000, 100)).toBe(9);
    expect(ammeterShuntOhms(100, 3, 3)).toBeCloseTo(0.1001, 4);
    expect(ammeterShuntOhms(100, 3, 1.5)).toBeCloseTo(0.2004, 4);
    expect(figureOfMeritMaPerDiv(2, 900, 100)).toBeCloseTo(0.1, 9);
    expect(needleDeflectionDiv(galvanometerShuntCurrentMa(900, 100, 90, 2))).toBeCloseTo(10, 9);
    expect(galvanometerShuntCurrentMa(900, 100, 90, 2)).toBeCloseTo(1, 9);
  });

  it('pins the guided LEARN_GALV table and recovers G = RS/(R - S) from every row', () => {
    expect(LEARN_GALV.emfV).toBe(2);
    expect(LEARN_GALV.gOhms).toBe(100);
    expect(LEARN_GALV.targetRangeA).toBe(3);
    expect(LEARN_GALV.ammeterShuntOhms).toBeCloseTo(0.1001, 4);
    expect(LEARN_GALV.trials.map((t) => t.rBoxOhms)).toEqual([900, 1000, 1080, 1150, 1200, 1230]);
    expect(LEARN_GALV.trials.map((t) => t.theta0Div)).toEqual([20, 18, 17, 16, 15, 15]);
    expect(LEARN_GALV.trials.map((t) => t.shuntEngOhms)).toEqual([90, 90.9, 91.5, 92, 92.3, 92.5]);
    expect(LEARN_GALV.trials.map((t) => t.halfTargetDiv)).toEqual([10, 9, 8, 8, 8, 8]);
    for (const trial of LEARN_GALV.trials) {
      const recovered = (trial.rBoxOhms * trial.shuntEngOhms) / (trial.rBoxOhms - trial.shuntEngOhms);
      expect(recovered).toBeCloseTo(100, 1);
      expect(Math.abs(recovered - 100)).toBeLessThan(0.1);
      // The physical needle with the engaged shunt lands on the half-deflection target.
      expect(Math.abs(galvShuntedNeedle(LEARN_GALV, trial.rBoxOhms, trial.shuntEngOhms) - trial.halfTargetDiv)).toBeLessThanOrEqual(GALV_LC_DIV);
    }
    expect(computeZeroErrorDiv(1, false)).toBe(0);
  });

  it('clamps the resistance boxes and parses deflections; degenerate inputs are 0, never NaN', () => {
    expect(clampRBoxOhms(500)).toBe(700);
    expect(clampRBoxOhms(500, 670)).toBe(670);
    expect(clampRBoxOhms(9999)).toBe(1400);
    expect(clampRBoxOhms(905.6)).toBe(906);
    expect(clampRBoxOhms(Number.NaN)).toBe(700);
    expect(clampShuntOhms(92.34)).toBe(92.3);
    expect(clampShuntOhms(92.36)).toBe(92.4);
    expect(clampShuntOhms(1)).toBe(10);
    expect(clampShuntOhms(999)).toBe(400);
    expect(clampShuntOhms(Number.NaN)).toBe(10);

    expect(parseDeflectionInput('8')).toBe(8);
    expect(parseDeflectionInput('8 div')).toBe(8);
    expect(parseDeflectionInput(' 8 DIV ')).toBe(8);
    expect(parseDeflectionInput('\u22122 div')).toBe(-2);
    expect(parseDeflectionInput('')).toBeNull();
    expect(parseDeflectionInput('abc')).toBeNull();

    expect(galvanometerCurrentMa(Number.NaN, 100)).toBe(0);
    expect(galvanometerCurrentMa(0, 0)).toBe(0);
    expect(galvanometerCurrentMa(-900, 100)).toBe(0);
    expect(galvanometerShuntCurrentMa(900, 100, Number.NaN)).toBe(0);
    expect(galvanometerShuntCurrentMa(0, 0, 0)).toBe(0);
    expect(shuntForHalfDeflection(Number.NaN, 100)).toBe(0);
    expect(shuntForHalfDeflection(0, 0)).toBe(0);
    expect(ammeterShuntOhms(100, 3, 0.002)).toBe(0);
    expect(ammeterShuntOhms(Number.NaN, 3, 3)).toBe(0);
    expect(ammeterShuntOhms(0, 3, 3)).toBe(0);
    expect(figureOfMeritMaPerDiv(2, 0, 0)).toBe(0);
    expect(deflectionDiv(Number.NaN)).toBe(0);
    expect(deflectionDiv(-2)).toBe(0);
    expect(Number.isNaN(halfDeflectionExactDiv(0, 0))).toBe(false);
    expect(Number.isNaN(halfDeflectionTargetDiv(Number.NaN, 100))).toBe(false);
  });
});

/* ================================ 4 ===================================== */

describe('4. Galvanometer seeding', () => {
  it('is deterministic per seed and differs across seeds', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateGalvSpec(seed, 'exam')).toEqual(generateGalvSpec(seed, 'exam'));
    }
    expect(generateGalvSpec(1, 'exam')).not.toEqual(generateGalvSpec(2, 'exam'));
    expect(generateGalvSpec(7, 'learn')).toBe(LEARN_GALV);
    expect(generateGalvSpec(7, 'auto-demo')).toBe(LEARN_GALV);
  });

  it('keeps every seeded galvanometer inside the DHSE bounds across 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateGalvSpec(seed, 'exam');
      expect(spec.emfV).toBe(2);
      expect(spec.gOhms).toBeGreaterThanOrEqual(70);
      expect(spec.gOhms).toBeLessThanOrEqual(130);
      expect(spec.gOhms % 10).toBe(0);
      expect(GALV_TARGET_RANGES_A).toContain(spec.targetRangeA);
      expect(spec.ammeterShuntOhms).toBeGreaterThanOrEqual(0.07);
      expect(spec.ammeterShuntOhms).toBeLessThanOrEqual(0.27);
      expect(Number.isFinite(spec.ammeterShuntOhms)).toBe(true);
      expect(spec.trials).toHaveLength(6);

      spec.trials.forEach((trial, index) => {
        expect(trial.trial).toBe(index + 1);
        expect(Number.isInteger(trial.rBoxOhms)).toBe(true);
        expect(trial.rBoxOhms).toBeGreaterThanOrEqual(670);
        expect(trial.rBoxOhms).toBeLessThanOrEqual(1263);
        const t = trial.rBoxOhms + spec.gOhms;
        expect(t).toBeGreaterThanOrEqual(800);
        expect(t).toBeLessThanOrEqual(1333);
        if (index > 0) {
          const prev = spec.trials[index - 1];
          expect(t - (prev.rBoxOhms + spec.gOhms)).toBeGreaterThanOrEqual(80);
          expect(t - (prev.rBoxOhms + spec.gOhms)).toBeLessThanOrEqual(100);
          expect(trial.rBoxOhms).toBeGreaterThan(prev.rBoxOhms);
        }
        const thetaExact = galvanometerCurrentMa(trial.rBoxOhms, spec.gOhms, spec.emfV) * 10;
        expect(thetaExact).toBeGreaterThanOrEqual(15);
        expect(thetaExact).toBeLessThanOrEqual(25);
        expect(trial.theta0Div).toBe(Math.round(thetaExact));
        expect(trial.theta0Div).toBeGreaterThanOrEqual(15);
        expect(trial.theta0Div).toBeLessThanOrEqual(25);
        expect(trial.halfTargetDiv).toBe(Math.round(thetaExact / 2));
        // S_eng is 0.1-ohm representable and sits in (0.7 G, G).
        expect(Math.abs(trial.shuntEngOhms * 10 - Math.round(trial.shuntEngOhms * 10))).toBeLessThan(1e-9);
        expect(trial.shuntEngOhms).toBeGreaterThan(0.7 * spec.gOhms);
        expect(trial.shuntEngOhms).toBeLessThan(spec.gOhms);
        for (const value of [trial.rBoxOhms, trial.theta0Div, trial.shuntEngOhms, trial.halfTargetDiv]) {
          expect(Number.isFinite(value)).toBe(true);
        }
        // The physical needle at the engaged shunt sits within 1 div of theta0/2.
        const needle = galvShuntedNeedle(spec, trial.rBoxOhms, trial.shuntEngOhms);
        expect(Math.abs(needle - thetaExact / 2)).toBeLessThanOrEqual(GALV_LC_DIV);
      });
    }
  });
});

/* ================================ 5 ===================================== */

describe('5. Galvanometer grading', () => {
  it('awards 18/18 with breakdown 5/2/6/4/1 for the perfect guided attempt', () => {
    const result = gradeGalvanometerAttempt(perfectGalvInput());
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(itemEarned(result, 'formula')).toBe(5);
    expect(itemEarned(result, 'setup')).toBe(2);
    expect(itemEarned(result, 'performance')).toBe(6);
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(itemEarned(result, 'viva')).toBe(1);
    expect(result.notes).toEqual([]);
    expect(result.trueValues.gOhms).toBe(100);
    expect(result.trueValues.figureOfMeritMaPerDiv).toBeCloseTo(0.1, 9);
    expect(result.trueValues.ammeterShuntOhms).toBeCloseTo(0.1001, 4);
    expect(result.trueValues.targetRangeA).toBe(3);
    expect(result.rowResults).toHaveLength(6);
    expect(result.rowResults.every((row) => row.ok)).toBe(true);
  });

  it('drops the performance mark when a row was logged at full deflection (half-condition missed)', () => {
    const base = perfectGalvInput();
    const fullDeflection = deflectionDiv(galvanometerCurrentMa(900, 100, EMF_V));
    const result = gradeGalvanometerAttempt({
      ...base,
      truths: base.truths.map((truth, index) =>
        index === 0 ? { ...truth, displayedDeflectionDiv: fullDeflection } : truth,
      ),
      rows: base.rows.map((row, index) =>
        index === 0 ? { ...row, deflectionRaw: fullDeflection + ' div' } : row,
      ),
    });
    expect(result.rowResults[0].halfOk).toBe(false);
    expect(result.rowResults[0].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(5);
    expect(result.breakdown.earnedTotal).toBe(17);
  });

  it('drops one row when deflection is off by 2 div, S off by > 0.1 ohm, or the G cell is inconsistent', () => {
    const base = perfectGalvInput();

    const badDeflection = gradeGalvanometerAttempt({
      ...base,
      rows: base.rows.map((row, index) =>
        index === 1
          ? { ...row, deflectionRaw: Math.round(base.truths[1].displayedDeflectionDiv) + 2 + ' div' }
          : row,
      ),
    });
    expect(badDeflection.rowResults[1].deflectionOk).toBe(false);
    expect(itemEarned(badDeflection, 'performance')).toBe(5);

    const badShunt = gradeGalvanometerAttempt({
      ...base,
      rows: base.rows.map((row, index) =>
        index === 2 ? { ...row, shuntRaw: (base.spec.trials[2].shuntEngOhms + 0.2).toFixed(1) + ' Ω' } : row,
      ),
    });
    expect(badShunt.rowResults[2].shuntOk).toBe(false);
    expect(itemEarned(badShunt, 'performance')).toBe(5);

    const badG = gradeGalvanometerAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 3 ? { ...row, gRaw: '140 Ω' } : row)),
    });
    expect(badG.rowResults[3].gOk).toBe(false);
    expect(itemEarned(badG, 'performance')).toBe(5);

    const wrongR = gradeGalvanometerAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 4 ? { ...row, resistanceRaw: '1210 Ω' } : row)),
    });
    expect(wrongR.rowResults[4].resistanceOk).toBe(false);
    expect(itemEarned(wrongR, 'performance')).toBe(5);
  });

  it('flags trial_slot_reused for a repeated chip and scores that row zero', () => {
    const base = perfectGalvInput();
    const result = gradeGalvanometerAttempt({
      ...base,
      rows: [
        ...base.rows,
        {
          trialSlot: 2,
          resistanceRaw: '1000 Ω',
          shuntRaw: '90.9 Ω',
          deflectionRaw: '9 div',
          gRaw: '100 Ω',
        },
      ],
      truths: [
        ...base.truths,
        { rBoxOhms: 1000, engagedShuntOhms: 90.9, displayedDeflectionDiv: 9 },
      ],
    });
    expect(result.notes).toContain('trial_slot_reused');
    expect(result.rowResults[6].reused).toBe(true);
    expect(result.rowResults[6].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(6);
  });

  it('grades the results block: mean G alias / bare unit, k tolerance, shunt tolerance and the unit mark', () => {
    const base = perfectGalvInput();
    const alias = gradeGalvanometerAttempt({ ...base, meanG: '100 ohm' });
    expect(itemEarned(alias, 'calculation')).toBe(4);
    expect(alias.notes).not.toContain('missing_or_wrong_unit');

    const noUnit = gradeGalvanometerAttempt({ ...base, meanG: '100' });
    expect(noUnit.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(noUnit, 'calculation')).toBeLessThanOrEqual(3);

    const badMean = gradeGalvanometerAttempt({ ...base, meanG: '150 Ω' });
    expect(itemEarned(badMean, 'calculation')).toBeLessThanOrEqual(3);

    const kWithLabel = gradeGalvanometerAttempt({ ...base, figureOfMerit: '0.1 mA/div' });
    expect(itemEarned(kWithLabel, 'calculation')).toBe(4);

    const badK = gradeGalvanometerAttempt({ ...base, figureOfMerit: '0.2' });
    expect(itemEarned(badK, 'calculation')).toBeLessThanOrEqual(3);

    const badShunt = gradeGalvanometerAttempt({ ...base, ammeterShunt: '0.5 Ω' });
    expect(itemEarned(badShunt, 'calculation')).toBeLessThanOrEqual(3);

    const badCircuit = gradeGalvanometerAttempt({ ...base, circuitVerified: false });
    expect(itemEarned(badCircuit, 'setup')).toBe(1);

    const badZero = gradeGalvanometerAttempt({ ...base, enteredZeroErrorDiv: 3 });
    expect(itemEarned(badZero, 'setup')).toBe(1);

    const wrongFlags = gradeGalvanometerAttempt({
      ...base,
      formulaFlags: {
        seriesCurrent: true,
        halfRelation: false,
        halfCondition: true,
        figureOfMerit: false,
        ammeterShunt: true,
      },
    });
    expect(itemEarned(wrongFlags, 'formula')).toBe(3);
  });

  it('scores an empty attempt 0/18 with verdict empty and zero NaNs', () => {
    const result = gradeGalvanometerAttempt({
      spec: LEARN_GALV,
      trueZeroErrorDiv: 0,
      formulaFlags: {
        seriesCurrent: false,
        halfRelation: false,
        halfCondition: false,
        figureOfMerit: false,
        ammeterShunt: false,
      },
      circuitVerified: false,
      enteredZeroErrorDiv: null,
      rows: [],
      truths: [],
      meanG: '',
      figureOfMerit: '',
      ammeterShunt: '',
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
      const spec = generateGalvSpec(seed, 'exam');
      const truths = galvTruths(spec);
      const rows: GalvanometerAttemptRow[] = spec.trials.map((trial, index) => {
        if (seed % 5 === 0 && index >= 5) {
          return {
            trialSlot: trial.trial,
            resistanceRaw: '',
            shuntRaw: '',
            deflectionRaw: '',
            gRaw: '',
          };
        }
        const truth = truths[index];
        const gCell = (trial.rBoxOhms * trial.shuntEngOhms) / (trial.rBoxOhms - trial.shuntEngOhms);
        return {
          trialSlot: trial.trial,
          resistanceRaw: seed % 3 === 0 ? trial.rBoxOhms.toFixed(0) + ' ohm' : trial.rBoxOhms + ' Ω',
          shuntRaw:
            seed % 4 === 0 ? trial.shuntEngOhms.toFixed(1) : trial.shuntEngOhms.toFixed(1) + ' Ω',
          deflectionRaw:
            seed % 2 === 0
              ? Math.round(truth.displayedDeflectionDiv) + ' div'
              : String(Math.round(truth.displayedDeflectionDiv)),
          gRaw: gCell.toFixed(2) + ' Ω',
        };
      });
      const result = gradeGalvanometerAttempt({
        spec,
        trueZeroErrorDiv: computeZeroErrorDiv(seed, true),
        formulaFlags: {
          seriesCurrent: true,
          halfRelation: seed % 2 === 0,
          halfCondition: true,
          figureOfMerit: seed % 3 !== 0,
          ammeterShunt: true,
        },
        circuitVerified: seed % 2 === 0,
        enteredZeroErrorDiv: seed % 4 === 0 ? 0 : 1,
        rows,
        truths,
        meanG: spec.gOhms.toFixed(0) + ' Ω',
        figureOfMerit: figureOfMeritMaPerDiv(spec.emfV, spec.trials[0].rBoxOhms, spec.gOhms).toFixed(3),
        ammeterShunt: spec.ammeterShuntOhms.toFixed(2) + ' Ω',
        vivaCorrect: seed % 2 === 1,
      });
      const { breakdown } = result;
      expect(Number.isFinite(breakdown.earnedTotal)).toBe(true);
      expect(Number.isFinite(breakdown.maxTotal)).toBe(true);
      expect(Number.isNaN(breakdown.percentage)).toBe(false);
      expect(breakdown.maxTotal).toBe(18);
      expect(breakdown.earnedTotal).toBeGreaterThanOrEqual(0);
      expect(breakdown.earnedTotal).toBeLessThanOrEqual(18);
      for (const item of breakdown.items) {
        expect(Number.isFinite(item.earned)).toBe(true);
        expect(Number.isFinite(item.ratio)).toBe(true);
      }
      for (const row of result.rowResults) {
        expect(typeof row.ok).toBe('boolean');
        expect(Number.isFinite(row.trialSlot)).toBe(true);
      }
    }
  });
});

/* ================================ 6 ===================================== */

describe('6. Diode model', () => {
  it('locks the bench constants', () => {
    expect(DIODE_VJ).toBe(0.05);
    expect(DIODE_PSU_MAX_V).toBe(12);
    expect(DIODE_KNEE_CHOICES).toEqual([0.55, 0.6, 0.65, 0.7]);
    expect(ZENER_VZ_CHOICES).toEqual([5.1, 6.2, 8.2]);
    expect(ZENER_IZ_TARGET_MA).toBe(3);
    expect(DIODE_SAT_MIN_UA).toBe(3);
    expect(DIODE_SAT_MAX_UA).toBe(9);
    expect(DIODE_ZERO_XOR).toBe(0x64696f64);
    expect(DIODE_VIVA_XOR).toBe(0x64696f02);
    expect(DIODE_ORDER_XOR).toBe(0x64696f03);
  });

  it('anchors the Shockley curve at 1.00 mA at the knee and rises monotonically', () => {
    expect(satCurrentFromKneeV(0.6)).toBeCloseTo(6.144e-9, 11);
    expect(forwardCurrentMa(0.6, 0.6)).toBeCloseTo(1.0, 4);
    expect(forwardCurrentMa(0.4, 0.6)).toBeCloseTo(0.018, 3);
    expect(forwardCurrentMa(0.65, 0.6)).toBeCloseTo(2.72, 2);
    const ladder = [0.2, 0.3, 0.4, 0.5, 0.6, 0.65, 0.68].map((v) => forwardCurrentMa(v, 0.6));
    for (let i = 1; i < ladder.length; i += 1) {
      expect(ladder[i]).toBeGreaterThan(ladder[i - 1]);
    }
    // Below the knee the current is negligibly small; well below it the curve is µA-scale.
    expect(forwardCurrentMa(0.45, 0.6)).toBeLessThanOrEqual(0.05);
    expect(forwardCurrentMa(0.2, 0.6)).toBeLessThanOrEqual(0.0004);
    expect(forwardCurrentMa(-1, 0.6)).toBe(0);
    // Reverse saturation is bias-independent.
    expect(reverseCurrentUa(6)).toBe(6);
    expect(reverseCurrentUa(Number.NaN)).toBe(0);
  });

  it('clamps the Zener at V_Z and solves the PSU for forward operating points', () => {
    expect(zenerVoltageV(8.1, 5.1)).toBe(5.1);
    expect(zenerCurrentMa(8.1, 5.1)).toBeCloseTo(3.0, 9);
    expect(zenerVoltageV(3, 5.1)).toBe(3);
    expect(zenerCurrentMa(3, 5.1)).toBeCloseTo(0.006, 9);
    expect(zenerCurrentMa(3, 5.1)).toBeLessThan(0.05);
    expect(zenerCurrentMa(8.1, 5.1, 6)).toBeCloseTo(3.0, 9);
    expect(zenerVoltageV(0, 5.1)).toBe(0);
    expect(zenerCurrentMa(Number.NaN, 5.1)).toBe(0);
    expect(zenerCurrentMa(8.1, 0)).toBe(0);

    expect(psuForForward(0.65, 2.72)).toBeCloseTo(3.37, 6);
    expect(psuForForward(0.6, 1.0)).toBeCloseTo(1.6, 9);
    expect(psuForForward(Number.NaN, 1)).toBe(0);
    expect(psuForForward(-1, 1)).toBe(0);

    for (const chip of LEARN_DIODE.chips) {
      if (chip.bias !== 'forward') continue;
      expect(chip.psuV).toBeLessThanOrEqual(DIODE_PSU_MAX_V);
      const op = forwardOperatingPoint(chip.psuV, LEARN_DIODE.kneeV);
      expect(op.vfV).toBeCloseTo(chip.vfV, 4);
      expect(op.ifMa).toBeCloseTo(chip.ifMa, 3);
      expect(Number.isFinite(op.vfV)).toBe(true);
      expect(Number.isFinite(op.ifMa)).toBe(true);
    }
    expect(psuForForward(0.65, forwardCurrentMa(0.65, LEARN_DIODE.kneeV))).toBeCloseTo(3.3683, 3);
    expect(forwardOperatingPoint(Number.NaN, 0.6)).toEqual({ vfV: 0, ifMa: 0 });
    expect(forwardOperatingPoint(0, 0.6)).toEqual({ vfV: 0, ifMa: 0 });
    expect(forwardOperatingPoint(1.6, Number.NaN)).toEqual({ vfV: 0, ifMa: 0 });
  });

  it('derives the live operating point for both biases and both components', () => {
    const forward = diodeOperatingPoint(1.6, 'forward', 'diode', LEARN_DIODE);
    expect(forward.voltageV).toBeCloseTo(0.6, 4);
    expect(forward.current).toBeCloseTo(1.0, 4);
    expect(forward.currentUnit).toBe('mA');

    const reverseSi = diodeOperatingPoint(10, 'reverse', 'diode', LEARN_DIODE);
    expect(reverseSi.voltageV).toBeCloseTo(9.994, 3);
    expect(reverseSi.current).toBeCloseTo(6, 9);
    expect(reverseSi.currentUnit).toBe('µA');

    const zener = diodeOperatingPoint(8.1, 'reverse', 'zener', LEARN_DIODE);
    expect(zener.voltageV).toBeCloseTo(5.1, 9);
    expect(zener.current).toBeCloseTo(3000, 6);
    expect(zener.currentUnit).toBe('µA');

    const preZener = diodeOperatingPoint(3, 'reverse', 'zener', LEARN_DIODE);
    expect(preZener.voltageV).toBeCloseTo(3, 9);
    expect(preZener.current).toBeLessThan(10);

    const dead = diodeOperatingPoint(Number.NaN, 'forward', 'diode', LEARN_DIODE);
    expect(dead.voltageV).toBe(0);
    expect(dead.current).toBe(0);
    expect(diodeOperatingPoint(50, 'forward', 'diode', LEARN_DIODE).psuV).toBe(DIODE_PSU_MAX_V);
  });

  it('pins the guided LEARN_DIODE table', () => {
    expect(LEARN_DIODE.kneeV).toBe(0.6);
    expect(LEARN_DIODE.satUa).toBe(6);
    expect(LEARN_DIODE.vzV).toBe(5.1);
    expect(LEARN_DIODE.chips).toHaveLength(6);
    expect(LEARN_DIODE.chips.map((chip) => chip.psuV)).toEqual([
      expect.closeTo(0.2, 2),
      expect.closeTo(0.4183, 3),
      expect.closeTo(1.6, 4),
      expect.closeTo(3.3683, 3),
      expect.closeTo(10, 6),
      expect.closeTo(8.1, 6),
    ]);
    expect(LEARN_DIODE.chips[0].ifMa).toBeLessThan(0.001);
    expect(LEARN_DIODE.chips[1].ifMa).toBeCloseTo(0.0183, 3);
    expect(LEARN_DIODE.chips[2].ifMa).toBeCloseTo(1.0, 4);
    expect(LEARN_DIODE.chips[3].ifMa).toBeCloseTo(2.7183, 3);
    expect(LEARN_DIODE.chips[4].vrV).toBeCloseTo(9.994, 3);
    expect(LEARN_DIODE.chips[4].irUa).toBe(6);
    expect(LEARN_DIODE.chips[5].bias).toBe('reverse');
    expect(LEARN_DIODE.chips[5].component).toBe('zener');
    expect(LEARN_DIODE.chips[5].vrV).toBe(5.1);
    expect(LEARN_DIODE.chips[5].irUa).toBeCloseTo(3000, 6);
    for (const chip of LEARN_DIODE.chips) {
      for (const value of [chip.psuV, chip.vfV, chip.ifMa, chip.vrV, chip.irUa]) {
        expect(Number.isFinite(value)).toBe(true);
      }
    }
  });
});

/* ================================ 7 ===================================== */

describe('7. Diode seeding', () => {
  it('is deterministic per seed and differs across seeds', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateDiodeSpec(seed, 'exam')).toEqual(generateDiodeSpec(seed, 'exam'));
    }
    expect(generateDiodeSpec(1, 'exam')).not.toEqual(generateDiodeSpec(2, 'exam'));
    expect(generateDiodeSpec(9, 'learn')).toBe(LEARN_DIODE);
    expect(generateDiodeSpec(9, 'auto-demo')).toBe(LEARN_DIODE);
    expect(computeDiodeZeroErrorUa(1, false)).toBe(0);
  });

  it('keeps every seeded diode spec inside the DHSE bounds across 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateDiodeSpec(seed, 'exam');
      expect(DIODE_KNEE_CHOICES).toContain(spec.kneeV);
      expect(ZENER_VZ_CHOICES).toContain(spec.vzV);
      expect(Number.isInteger(spec.satUa)).toBe(true);
      expect(spec.satUa).toBeGreaterThanOrEqual(DIODE_SAT_MIN_UA);
      expect(spec.satUa).toBeLessThanOrEqual(DIODE_SAT_MAX_UA);
      expect(spec.chips).toHaveLength(6);

      const forwardOffsets = [-0.30, -0.15, 0, 0.08];
      spec.chips.forEach((chip, index) => {
        expect(chip.chip).toBe(index + 1);
        expect(chip.psuV).toBeGreaterThanOrEqual(0.2);
        expect(chip.psuV).toBeLessThanOrEqual(11.2);
        expect(chip.psuV).toBeLessThanOrEqual(DIODE_PSU_MAX_V);
        for (const value of [chip.psuV, chip.vfV, chip.ifMa, chip.vrV, chip.irUa]) {
          expect(Number.isFinite(value)).toBe(true);
        }
        if (index < 4) {
          expect(chip.bias).toBe('forward');
          expect(chip.component).toBe('diode');
          expect(chip.vfV).toBeCloseTo(spec.kneeV + forwardOffsets[index], 9);
          expect(chip.ifMa).toBeGreaterThan(0);
          expect(chip.ifMa).toBeCloseTo(
            forwardCurrentMa(spec.kneeV + forwardOffsets[index], spec.kneeV),
            5,
          );
          expect(chip.psuV).toBeCloseTo(psuForForward(chip.vfV, chip.ifMa), 6);
          if (index === 3) {
            expect(chip.ifMa).toBeGreaterThanOrEqual(2.2);
            expect(chip.ifMa).toBeLessThanOrEqual(5.0);
          }
        }
      });

      const chip5 = spec.chips[4];
      expect(chip5.bias).toBe('reverse');
      expect(chip5.component).toBe('diode');
      expect(chip5.psuV).toBeCloseTo(10, 9);
      expect(chip5.vrV).toBeCloseTo(10 - spec.satUa * 1e-3, 6);
      expect(chip5.irUa).toBe(spec.satUa);

      const chip6 = spec.chips[5];
      expect(chip6.bias).toBe('reverse');
      expect(chip6.component).toBe('zener');
      expect(chip6.psuV).toBeCloseTo(spec.vzV + 3, 9);
      expect(chip6.irUa).toBeCloseTo(3000, 6);
      expect(Math.abs(chip6.vrV - spec.vzV)).toBeLessThanOrEqual(0.05);
    }
  });
});

/* ================================ 8 ===================================== */

describe('8. Diode grading', () => {
  it('awards 18/18 with breakdown 5/2/6/4/1 for the perfect guided attempt', () => {
    const result = gradeDiodeAttempt(perfectDiodeInput());
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(itemEarned(result, 'formula')).toBe(5);
    expect(itemEarned(result, 'setup')).toBe(2);
    expect(itemEarned(result, 'performance')).toBe(6);
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(itemEarned(result, 'viva')).toBe(1);
    expect(result.notes).toEqual([]);
    expect(result.trueValues).toEqual({ kneeV: 0.6, satUa: 6, vzV: 5.1 });
    expect(result.rowResults).toHaveLength(6);
    expect(result.rowResults.every((row) => row.ok)).toBe(true);
  });

  it('drops the setup mark when the reverse chips use the wrong bias or component', () => {
    const base = perfectDiodeInput();
    const wrongBias = gradeDiodeAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 4 ? { ...row, bias: 'forward' } : row)),
    });
    expect(itemEarned(wrongBias, 'setup')).toBeLessThanOrEqual(1);
    expect(itemEarned(wrongBias, 'setup')).toBe(1);

    const wrongComponent = gradeDiodeAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 5 ? { ...row, component: 'diode' } : row)),
    });
    expect(itemEarned(wrongComponent, 'setup')).toBe(1);

    const missingReverseRow = gradeDiodeAttempt({
      ...base,
      rows: base.rows.filter((row) => row.chip !== 5),
      truths: base.truths.filter((_, index) => index !== 4),
    });
    expect(itemEarned(missingReverseRow, 'setup')).toBe(1);

    const badCircuit = gradeDiodeAttempt({ ...base, circuitVerified: false });
    expect(itemEarned(badCircuit, 'setup')).toBe(1);
  });

  it('loses a row mark when voltage or current is off by more than one least count', () => {
    const base = perfectDiodeInput();

    const badKneeRow = gradeDiodeAttempt({
      ...base,
      rows: base.rows.map((row, index) =>
        index === 2 ? { ...row, vfRaw: '0.70 V' } : row,
      ),
    });
    expect(badKneeRow.rowResults[2].voltageOk).toBe(false);
    expect(badKneeRow.rowResults[2].ok).toBe(false);
    expect(itemEarned(badKneeRow, 'performance')).toBe(5);

    const badForwardCurrent = gradeDiodeAttempt({
      ...base,
      rows: base.rows.map((row, index) =>
        index === 3 ? { ...row, ifRaw: '8.00 mA' } : row,
      ),
    });
    expect(badForwardCurrent.rowResults[3].currentOk).toBe(false);
    expect(itemEarned(badForwardCurrent, 'performance')).toBe(5);

    const badReverseV = gradeDiodeAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 4 ? { ...row, vrRaw: '8.0 V' } : row)),
    });
    expect(badReverseV.rowResults[4].voltageOk).toBe(false);

    const badSatUa = gradeDiodeAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 4 ? { ...row, irRaw: '12 µA' } : row)),
    });
    expect(badSatUa.rowResults[4].currentOk).toBe(false);
    expect(itemEarned(badSatUa, 'performance')).toBe(5);
  });

  it('grades the ir column in both µA and mA forms', () => {
    const base = perfectDiodeInput();
    for (const raw of ['3000 µA', '3 mA', '3mA']) {
      const res = gradeDiodeAttempt({
        ...base,
        rows: base.rows.map((row, index) => (index === 5 ? { ...row, irRaw: raw } : row)),
      });
      expect(res.rowResults[5].currentOk, raw).toBe(true);
      expect(itemEarned(res, 'performance')).toBe(6);
    }
    for (const raw of ['6 µA', '0.006 mA', '0.000006 A']) {
      const res = gradeDiodeAttempt({
        ...base,
        rows: base.rows.map((row, index) => (index === 4 ? { ...row, irRaw: raw } : row)),
      });
      expect(res.rowResults[4].currentOk, raw).toBe(true);
    }
  });

  it('flags trial_slot_reused for a repeated chip and scores that row zero', () => {
    const base = perfectDiodeInput();
    const result = gradeDiodeAttempt({
      ...base,
      rows: [...base.rows, { ...base.rows[0] }],
      truths: [...base.truths, { ...base.truths[0] }],
    });
    expect(result.notes).toContain('trial_slot_reused');
    expect(result.rowResults[6].reused).toBe(true);
    expect(result.rowResults[6].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(6);
  });

  it('grades the results block: knee, saturation unit, V_Z and the unit mark', () => {
    const base = perfectDiodeInput();

    const aliasKnee = gradeDiodeAttempt({ ...base, kneeV: '0.60 V' });
    expect(itemEarned(aliasKnee, 'calculation')).toBe(4);

    const badKnee = gradeDiodeAttempt({ ...base, kneeV: '0.75' });
    expect(itemEarned(badKnee, 'calculation')).toBeLessThanOrEqual(3);

    const badSat = gradeDiodeAttempt({ ...base, satUa: '12 µA' });
    expect(itemEarned(badSat, 'calculation')).toBeLessThanOrEqual(3);

    const maSat = gradeDiodeAttempt({ ...base, satUa: '0.006 mA' });
    expect(itemEarned(maSat, 'calculation')).toBe(4);

    const bareSat = gradeDiodeAttempt({ ...base, satUa: '6' });
    expect(bareSat.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(bareSat, 'calculation')).toBeLessThanOrEqual(3);

    const badVz = gradeDiodeAttempt({ ...base, vzV: '6.0' });
    expect(itemEarned(badVz, 'calculation')).toBeLessThanOrEqual(3);

    const wrongFlags = gradeDiodeAttempt({
      ...base,
      formulaFlags: {
        forwardEq: true,
        kneeDefinition: true,
        reverseSaturation: false,
        zenerRegulation: true,
        seriesResistance: false,
      },
    });
    expect(itemEarned(wrongFlags, 'formula')).toBe(3);
  });

  it('scores an empty attempt 0/18 with verdict empty and zero NaNs', () => {
    const result = gradeDiodeAttempt({
      spec: LEARN_DIODE,
      trueZeroErrorUa: 0,
      formulaFlags: {
        forwardEq: false,
        kneeDefinition: false,
        reverseSaturation: false,
        zenerRegulation: false,
        seriesResistance: false,
      },
      circuitVerified: false,
      enteredZeroErrorUa: null,
      rows: [],
      truths: [],
      kneeV: '',
      satUa: '',
      vzV: '',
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
      const spec = generateDiodeSpec(seed, 'exam');
      const truths = spec.chips.map((_, index) => diodeTruth(spec, index));
      const rows: DiodeAttemptRow[] = spec.chips.map((chip) => {
        if (chip.bias === 'forward') {
          return {
            chip: chip.chip,
            bias: 'forward',
            component: 'diode',
            vfRaw: seed % 3 === 0 ? chip.vfV.toFixed(2) : chip.vfV.toFixed(2) + ' V',
            ifRaw: chip.ifMa.toFixed(2) + ' mA',
            vrRaw: '',
            irRaw: '',
          };
        }
        return {
          chip: chip.chip,
          bias: 'reverse',
          component: chip.component,
          vfRaw: '',
          ifRaw: '',
          vrRaw: chip.vrV.toFixed(1) + ' V',
          irRaw:
            chip.component === 'zener' && seed % 2 === 0
              ? '3 mA'
              : chip.irUa.toFixed(1) + ' µA',
        };
      });
      const result = gradeDiodeAttempt({
        spec,
        trueZeroErrorUa: computeDiodeZeroErrorUa(seed, true),
        formulaFlags: {
          forwardEq: true,
          kneeDefinition: seed % 2 === 0,
          reverseSaturation: true,
          zenerRegulation: seed % 3 !== 0,
          seriesResistance: true,
        },
        circuitVerified: seed % 2 === 0,
        enteredZeroErrorUa: seed % 4 === 0 ? 0 : 1,
        rows,
        truths,
        kneeV: spec.kneeV.toFixed(2),
        satUa: spec.satUa.toFixed(0) + ' µA',
        vzV: spec.vzV.toFixed(1),
        vivaCorrect: seed % 2 === 1,
      });
      const { breakdown } = result;
      expect(Number.isFinite(breakdown.earnedTotal)).toBe(true);
      expect(Number.isFinite(breakdown.maxTotal)).toBe(true);
      expect(Number.isNaN(breakdown.percentage)).toBe(false);
      expect(breakdown.maxTotal).toBe(18);
      expect(breakdown.earnedTotal).toBeGreaterThanOrEqual(0);
      expect(breakdown.earnedTotal).toBeLessThanOrEqual(18);
      for (const item of breakdown.items) {
        expect(Number.isFinite(item.earned)).toBe(true);
        expect(Number.isFinite(item.ratio)).toBe(true);
      }
      for (const row of result.rowResults) {
        expect(typeof row.ok).toBe('boolean');
        expect(Number.isFinite(row.chip)).toBe(true);
      }
    }
  });
});

/* ================================ 9 ===================================== */

describe('9. Viva pools and seeded option orders', () => {
  it('provides 4 unique prompts per new lab with valid pool indices', () => {
    for (const pool of [GALVANOMETER_VIVA_POOL, DIODE_VIVA_POOL]) {
      expect(pool).toHaveLength(4);
      expect(new Set(pool.map((prompt) => prompt.id)).size).toBe(4);
      expect(new Set(pool.map((prompt) => prompt.question)).size).toBe(4);
      for (const prompt of pool) {
        expect(prompt.options.length).toBeGreaterThanOrEqual(2);
        expect(prompt.correctIndex).toBeGreaterThanOrEqual(0);
        expect(prompt.correctIndex).toBeLessThan(prompt.options.length);
        expect(prompt.explanation.length).toBeGreaterThan(0);
      }
    }
    expect(CIRCUIT_VIVA_POOL).toHaveLength(4);
    const allQuestions = new Set([
      ...CIRCUIT_VIVA_POOL.map((p) => p.question),
      ...GALVANOMETER_VIVA_POOL.map((p) => p.question),
      ...DIODE_VIVA_POOL.map((p) => p.question),
    ]);
    expect(allQuestions.size).toBe(12);
  });

  it('shuffles deterministic options with a valid, non-fixed correctIndex', () => {
    for (const [pick, pool] of [
      [pickGalvanometerViva, GALVANOMETER_VIVA_POOL],
      [pickDiodeViva, DIODE_VIVA_POOL],
    ] as const) {
      for (const seed of [1, 42, 999, 77777]) {
        const a = pick(seed);
        const b = pick(seed);
        expect(a).toEqual(b);
        expect(a.correctIndex).toBeGreaterThanOrEqual(0);
        expect(a.correctIndex).toBeLessThan(a.options.length);
        const base = pool.find((prompt) => prompt.id === a.id);
        expect(base).toBeDefined();
        if (!base) continue;
        expect(a.options[a.correctIndex]).toBe(base.options[base.correctIndex]);
        expect([...a.options].sort()).toEqual([...base.options].sort());
      }
      const picks = new Set<string>();
      const positions = new Set<number>();
      for (let seed = 1; seed <= 40; seed += 1) {
        const picked = pick(seed);
        picks.add(picked.id);
        positions.add(picked.correctIndex);
      }
      expect(picks.size).toBeGreaterThan(1);
      expect(positions.size).toBeGreaterThan(1);
    }
  });

  it('shuffles the circuit-verify mini diagrams with each preset\'s own salt', () => {
    for (const [order, ids] of [
      [galvOptionOrder, GALVANOMETER_OPTION_IDS],
      [diodeOptionOrder, DIODE_OPTION_IDS],
    ] as const) {
      for (const seed of [1, 42, 999]) {
        const first = order(seed);
        expect(first).toHaveLength(3);
        expect([...first].sort()).toEqual([...ids].sort());
        expect(order(seed)).toEqual(first);
      }
      const orders = new Set<string>();
      for (let seed = 1; seed <= 40; seed += 1) orders.add(order(seed).join(','));
      expect(orders.size).toBeGreaterThan(1);
    }
    expect([...GALVANOMETER_OPTION_IDS].sort()).not.toEqual([...CIRCUIT_OPTION_IDS].sort());
    expect([...DIODE_OPTION_IDS].sort()).not.toEqual([...GALVANOMETER_OPTION_IDS].sort());
  });
});

/* ================================ 10 ==================================== */

describe('10. Catalog + index parity', () => {
  it('flips both rows live with the verified DHSE metadata', () => {
    expect(physicsCatalog.labs).toHaveLength(26);
    expect(physicsCatalog.version).toBe('1.0.0');

    const galv = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-04-galvanometer');
    const diode = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-11-diode-zener');
    expect(galv).toBeDefined();
    expect(diode).toBeDefined();
    if (!galv || !diode) return;

    for (const lab of [galv, diode]) {
      expect(lab.subject).toBe('physics');
      expect(lab.section).toBe('B');
      expect(lab.marks).toBe(18);
      expect(lab.status).toBe('live');
      expect(lab.apparatusId).toBe('app-circuit-bench');
      expect(hasApparatus(lab.apparatusId)).toBe(true);
      expect(lab.vivaBank).toHaveLength(4);
      expect(new Set(lab.vivaBank.map((item) => item.id)).size).toBe(4);
      expect(lab.faultDebugger).toHaveLength(3);
      expect(new Set(lab.faultDebugger.map((item) => item.id)).size).toBe(3);
      expect(lab.videoSlot).toBeNull();
      expect(JSON.stringify(lab)).not.toMatch(MALAYALAM_RE);
    }

    // Observation schema keys + units verbatim.
    expect(galv.observationSchema.map((col) => col.key)).toEqual([
      'resistance',
      'shunt',
      'deflection',
      'resistance_g',
    ]);
    expect(galv.observationSchema.map((col) => col.unit)).toEqual(['Ω', 'Ω', 'div', 'Ω']);
    expect(galv.observationSchema.map((col) => col.label)).toEqual([
      'Series resistance R',
      'Shunt resistance S',
      'Half deflection θ',
      'Galvanometer resistance G',
    ]);
    expect(galv.graphSchema).toBeNull();
    expect(galv.vivaBank.map((item) => item.id)).toEqual([
      'phy-b-04-v1',
      'phy-b-04-v2',
      'phy-b-04-v3',
      'phy-b-04-v4',
    ]);
    expect(galv.vivaBank.map((item) => item.difficulty)).toEqual([
      'easy',
      'easy',
      'medium',
      'medium',
    ]);
    expect(galv.faultDebugger.map((item) => item.id)).toEqual([
      'phy-b-04-f1',
      'phy-b-04-f2',
      'phy-b-04-f3',
    ]);

    expect(diode.observationSchema.map((col) => col.key)).toEqual(['vf', 'if_ma', 'vr', 'ir']);
    expect(diode.observationSchema.map((col) => col.unit)).toEqual(['V', 'mA', 'V', 'µA']);
    expect(diode.observationSchema.map((col) => col.label)).toEqual([
      'Forward voltage V_f',
      'Forward current I_f',
      'Reverse voltage V_r',
      'Reverse current I_r',
    ]);
    expect(diode.vivaBank.map((item) => item.id)).toEqual([
      'phy-b-11-v1',
      'phy-b-11-v2',
      'phy-b-11-v3',
      'phy-b-11-v4',
    ]);
    expect(diode.vivaBank.map((item) => item.difficulty)).toEqual([
      'easy',
      'easy',
      'medium',
      'medium',
    ]);
    expect(diode.faultDebugger.map((item) => item.id)).toEqual([
      'phy-b-11-f1',
      'phy-b-11-f2',
      'phy-b-11-f3',
    ]);
    expect(diode.graphSchema).not.toBeNull();
  });

  it('completes both recordBlueprints while keeping apparatus + procedure byte-identical', () => {
    const galv = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-04-galvanometer');
    const diode = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-11-diode-zener');
    if (!galv || !diode) throw new Error('catalog rows missing');

    for (const lab of [galv, diode]) {
      expect(lab.recordBlueprint.aim.length).toBeGreaterThan(0);
      expect(lab.recordBlueprint.principle.length).toBeGreaterThan(0);
      expect(lab.recordBlueprint.formulas).toHaveLength(3);
      expect(lab.recordBlueprint.diagramNote.length).toBeGreaterThan(0);
      expect(lab.recordBlueprint.tabularNote?.length ?? 0).toBeGreaterThan(0);
      expect(lab.recordBlueprint.calculation.length).toBeGreaterThan(0);
      expect(lab.recordBlueprint.result.length).toBeGreaterThan(0);
    }

    expect(galv.recordBlueprint.apparatus).toEqual([
      'Galvanometer with pointer scale',
      'Resistance box, shunt box and cell',
      'High-resistance box, keys and connecting wires',
    ]);
    expect(galv.recordBlueprint.procedure).toEqual([
      'Connect the high resistance R in series with the galvanometer, through a battery and key, and note the initial deflection.',
      'Connect a suitable shunt S across the galvanometer and adjust it until the deflection becomes exactly half.',
      'Record R and S and repeat with a different series resistance to get consistent values of G.',
      'Calculate the shunt required to convert the galvanometer into an ammeter of the given range.',
    ]);
    expect(galv.recordBlueprint.formulas).toEqual([
      'G = R S / (R − S)',
      'I_g = k θ (figure of merit)',
      'Shunt for ammeter range I: S = I_g G / (I − I_g)',
    ]);
    expect(galv.recordBlueprint.aim).toBe(
      'To determine the resistance of a given galvanometer by the half-deflection method and hence convert it into an ammeter of a given range.',
    );

    expect(diode.recordBlueprint.apparatus).toEqual([
      'p-n junction diode and Zener diode',
      'Regulated DC power supply (0–12 V)',
      'Voltmeter, milliammeter/microammeter, rheostat, key',
      'Series resistance (1 kΩ) and connecting wires',
    ]);
    expect(diode.recordBlueprint.procedure).toEqual([
      'Connect the diode in forward bias with the series resistance, voltmeter across the diode and milliammeter in series.',
      'Increase the forward voltage in small steps and record V_f and I_f up to a safe current.',
      'Reverse the diode connections, use the microammeter and record the reverse voltage and current; for the Zener diode continue until the breakdown voltage is reached.',
      'Plot the forward and reverse characteristics and mark the knee voltage and Zener breakdown voltage.',
    ]);
    expect(diode.recordBlueprint.formulas).toEqual([
      'Forward: I = I₀ (e^(eV/kT) − 1)',
      'Zener regulation: V_out ≈ V_Z',
      'Series resistance R_s = (V_in − V_Z) / I_Z',
    ]);
  });

  it('keeps the rubric block, phy-b-01 row and index rows untouched apart from the two flips', () => {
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

    const ohms = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-01-ohms-law');
    expect(ohms?.status).toBe('live');
    expect(ohms?.marks).toBe(18);
    expect(ohms?.vivaBank.map((item) => item.id)).toEqual([
      'phy-b-01-v1',
      'phy-b-01-v2',
      'phy-b-01-v3',
      'phy-b-01-v4',
    ]);
    expect(ohms?.faultDebugger).toHaveLength(3);

    const rowIds: Record<string, string> = {
      'phy-b-01-ohms-law': 'live',
      'phy-b-04-galvanometer': 'live',
      'phy-b-11-diode-zener': 'live',
      'phy-a-01-vernier-callipers': 'live',
    };
    for (const [id, status] of Object.entries(rowIds)) {
      const row = syllabusIndex.labs.find((entry) => entry.id === id);
      expect(row?.status, id).toBe(status);
    }
    const galvRow = syllabusIndex.labs.find((entry) => entry.id === 'phy-b-04-galvanometer');
    const diodeRow = syllabusIndex.labs.find((entry) => entry.id === 'phy-b-11-diode-zener');
    expect(galvRow?.apparatusId).toBe('app-circuit-bench');
    expect(galvRow?.marks).toBe(18);
    expect(galvRow?.section).toBe('B');
    expect(diodeRow?.apparatusId).toBe('app-circuit-bench');
    expect(diodeRow?.marks).toBe(18);

    const physicsRows = syllabusIndex.labs.filter((entry) => entry.subject === 'physics');
    expect(physicsRows).toHaveLength(26);
    const physicsSubject = syllabusIndex.subjects.find((entry) => entry.subject === 'physics');
    expect(physicsSubject?.labCount).toBe(26);
    expect(syllabusIndex.labs.filter((entry) => entry.subject === 'physics' && entry.status === 'live')).toHaveLength(12);
  });
});

/* ================================ 11 ==================================== */

describe('11. µA unit support', () => {
  it('normalises microamp aliases and converts across the current ladder', () => {
    expect(normalizeUnit('µA')).toBe('µA');
    expect(normalizeUnit('µa')).toBe('µA');
    expect(normalizeUnit('uA')).toBe('µA');
    expect(normalizeUnit('microamp')).toBe('µA');
    expect(convertUnit(1500, 'µA', 'mA')).toBe(1.5);
    expect(convertUnit(1.5, 'mA', 'µA')).toBe(1500);
    expect(unitsForDimension('current')).toEqual(['A', 'mA', 'µA']);
    expect(checkMeasurement('6 µA', { value: 6, unit: 'µA' }).status).toBe('ok');
    expect(checkMeasurement('10 A', { value: 10, unit: 'Ω' }).status).toBe('unit-mismatch');
  });
});

/* ================================ 12 ==================================== */

describe('12. Zero-blue audit', () => {
  it('lists only non-blue six-digit hex literals across the presets and engine hexes', () => {
    const hexes = listPresetHexes();
    expect(hexes.length).toBeGreaterThan(10);
    for (const hex of hexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex), hex).toBe(false);
    }
    expect(hexes).toContain('#1A1412');
    expect(hexes).toContain('#F3722C');
  });

  it('keeps every circuit-bench module free of blue utilities, external URLs, Malayalam and unseeded randomness', () => {
    const files = Object.entries(RAW_SOURCE);
    expect(files.length).toBeGreaterThanOrEqual(7);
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
});

/* ================================ 13 ==================================== */

describe('13. Copy hygiene', () => {
  it('keeps every new coach step, demo frame, viva pool and preset string Malayalam-free', () => {
    const blobs = [
      JSON.stringify(GALVANOMETER_COACH_STEPS),
      JSON.stringify(GALVANOMETER_DEMO_FRAMES),
      JSON.stringify(DIODE_COACH_STEPS),
      JSON.stringify(DIODE_DEMO_FRAMES),
      JSON.stringify(GALVANOMETER_VIVA_POOL),
      JSON.stringify(DIODE_VIVA_POOL),
      JSON.stringify(GALVANOMETER_PRESET.formulaOptions),
      JSON.stringify(DIODE_PRESET.formulaOptions),
      JSON.stringify(GALVANOMETER_PRESET.logFields),
      JSON.stringify(DIODE_PRESET.logFields),
      JSON.stringify(GALVANOMETER_PRESET.resultsConfig),
      JSON.stringify(DIODE_PRESET.resultsConfig),
      JSON.stringify(GALVANOMETER_PRESET.zeroInput),
      JSON.stringify(GALVANOMETER_PRESET.circuitOptions),
      JSON.stringify(DIODE_PRESET.zeroInput),
      JSON.stringify(DIODE_PRESET.circuitOptions),
    ];
    for (const blob of blobs) expect(blob).not.toMatch(MALAYALAM_RE);
  });

  it('ships 6 galvanometer coach steps with plain-string Chayakada copy and valid targets', () => {
    expect(GALVANOMETER_COACH_STEPS).toHaveLength(6);
    expect(GALVANOMETER_COACH_STEPS.map((step) => step.id)).toEqual([
      'galv-zero-check',
      'galv-verify-circuit',
      'galv-initial-deflection',
      'galv-half-adjust',
      'galv-all-trials',
      'galv-calc-submit',
    ]);
    expect(new Set(GALVANOMETER_COACH_STEPS.map((step) => step.id)).size).toBe(6);
    expect(GALVANOMETER_COACH_STEPS.map((step) => step.targetId)).toEqual([
      'circuit-bench-meters',
      'circuit-bench-svg',
      'circuit-bench-key',
      'circuit-shunt-slider',
      'circuit-log-btn',
      'circuit-results',
    ]);
    for (const step of GALVANOMETER_COACH_STEPS) {
      expect(typeof step.text).toBe('string');
      expect((step.text as string).length).toBeGreaterThan(0);
      if (step.clue !== undefined) expect(typeof step.clue).toBe('string');
      for (const entry of Object.values(step.mistakes ?? {})) {
        expect(typeof entry).toBe('string');
      }
      const completion = step.completion ?? { type: 'manual' };
      if (completion.type === 'action') {
        expect(ALLOWED_ACTION_EVENTS).toContain(completion.event);
      }
    }
    expect(GALVANOMETER_COACH_STEPS[1].completion).toEqual({
      type: 'action',
      event: 'setup_complete',
    });
    expect(GALVANOMETER_COACH_STEPS[3].completion).toEqual({ type: 'readings', count: 1 });
    expect(GALVANOMETER_COACH_STEPS[4].completion).toEqual({ type: 'readings', count: 6 });
    expect(GALVANOMETER_COACH_STEPS[3].mistakes?.wrong_reading).toBeDefined();
    expect(GALVANOMETER_COACH_STEPS[1].mistakes?.wrong_circuit).toBeDefined();
  });

  it('ships 7 diode coach steps with plain-string Chayakada copy and valid targets', () => {
    expect(DIODE_COACH_STEPS).toHaveLength(7);
    expect(DIODE_COACH_STEPS.map((step) => step.id)).toEqual([
      'dio-verify-circuit',
      'dio-forward-low',
      'dio-forward-knee',
      'dio-reverse-si',
      'dio-zener-swap',
      'dio-graph',
      'dio-calc-submit',
    ]);
    expect(new Set(DIODE_COACH_STEPS.map((step) => step.id)).size).toBe(7);
    expect(DIODE_COACH_STEPS.map((step) => step.targetId)).toEqual([
      'circuit-bench-svg',
      'circuit-log-btn',
      'circuit-log-btn',
      'circuit-bias-switch',
      'circuit-component-switch',
      'diode-forward-graph',
      'circuit-results',
    ]);
    for (const step of DIODE_COACH_STEPS) {
      expect(typeof step.text).toBe('string');
      expect((step.text as string).length).toBeGreaterThan(0);
      if (step.clue !== undefined) expect(typeof step.clue).toBe('string');
      for (const entry of Object.values(step.mistakes ?? {})) {
        expect(typeof entry).toBe('string');
      }
      const completion = step.completion ?? { type: 'manual' };
      if (completion.type === 'action') {
        expect(ALLOWED_ACTION_EVENTS).toContain(completion.event);
      }
    }
    expect(DIODE_COACH_STEPS[0].completion).toEqual({ type: 'action', event: 'setup_complete' });
    expect(DIODE_COACH_STEPS[1].completion).toEqual({ type: 'readings', count: 2 });
    expect(DIODE_COACH_STEPS[2].completion).toEqual({ type: 'readings', count: 4 });
    expect(DIODE_COACH_STEPS[3].completion).toEqual({ type: 'readings', count: 5 });
    expect(DIODE_COACH_STEPS[4].completion).toEqual({ type: 'readings', count: 6 });
    expect(DIODE_COACH_STEPS[0].mistakes?.wrong_circuit).toBeDefined();
  });

  it('ships 6 galvanometer and 7 diode demo frames with no Step prefix', () => {
    expect(GALVANOMETER_DEMO_FRAMES).toHaveLength(6);
    expect(GALVANOMETER_DEMO_FRAMES.map((frame) => frame.keyClosed)).toEqual([
      false,
      false,
      true,
      true,
      true,
      true,
    ]);
    expect(GALVANOMETER_DEMO_FRAMES.map((frame) => frame.shuntConnected)).toEqual([
      false,
      false,
      false,
      true,
      true,
      true,
    ]);
    expect(GALVANOMETER_DEMO_FRAMES.map((frame) => frame.rBoxOhms)).toEqual([
      900, 900, 900, 900, 1150, 1230,
    ]);
    expect(GALVANOMETER_DEMO_FRAMES.map((frame) => frame.shuntOhms)).toEqual([
      90, 90, 90, 90, 92, 92.5,
    ]);

    expect(DIODE_DEMO_FRAMES).toHaveLength(7);
    expect(DIODE_DEMO_FRAMES.map((frame) => frame.bias)).toEqual([
      'forward',
      'forward',
      'forward',
      'forward',
      'reverse',
      'reverse',
      'reverse',
    ]);
    expect(DIODE_DEMO_FRAMES.map((frame) => frame.component)).toEqual([
      'diode',
      'diode',
      'diode',
      'diode',
      'diode',
      'zener',
      'zener',
    ]);
    expect(DIODE_DEMO_FRAMES.map((frame) => frame.forwardPointCount)).toEqual([
      1, 2, 3, 4, 4, 4, 4,
    ]);
    expect(DIODE_DEMO_FRAMES.map((frame) => frame.reversePointCount)).toEqual([
      0, 0, 0, 0, 1, 2, 2,
    ]);
    expect(DIODE_DEMO_FRAMES[3].psuV).toBeCloseTo(
      psuForForward(0.65, forwardCurrentMa(0.65, LEARN_DIODE.kneeV)),
      6,
    );
    expect(DIODE_DEMO_FRAMES[5].psuV).toBeCloseTo(LEARN_DIODE.chips[5].psuV, 9);

    for (const frame of [...GALVANOMETER_DEMO_FRAMES, ...DIODE_DEMO_FRAMES]) {
      expect(frame.caption.length).toBeGreaterThan(0);
      expect(frame.caption).not.toContain('Step ');
      expect(frame.caption.startsWith('Step')).toBe(false);
    }
  });
});
