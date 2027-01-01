import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import catalogJson from '@data/syllabus/physics/catalog.json';
import indexJson from '@/data/syllabusIndex.data.json';
import { hasApparatus } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import {
  G_STANDARD_MPS2,
  G_TOL_PCT,
  K_TOL_PCT,
  LEARN_PENDULUM,
  LEARN_SPRING,
  MAX_PARALLAX_DEG,
  OSC_PARALLAX_XOR,
  OSC_ZERO_XOR,
  PD_ARRANGEMENT_IDS,
  PD_ORDER_XOR,
  PD_VIVA_XOR,
  PENDULUM_VIVA_POOL,
  PENDULUM_VIVA_SKIP_BAND_MPS2,
  PENDULUM_VIVA_WORKED_G_MPS2,
  SPRING_VIVA_SKIP_BAND_NM,
  SPRING_VIVA_WORKED_K_NM,
  PEND_G_MAX_CENTI,
  PEND_G_MIN_CENTI,
  PEND_LENGTH_MAX_CM,
  PEND_LENGTH_MIN_CM,
  PEND_AMPLITUDE_MAX_DEG,
  PEND_AMPLITUDE_MIN_DEG,
  PEND_L_BASE_CHOICES,
  PEND_L_STEP_CHOICES,
  PEND_L_TOL_CM,
  PEND_TIME_TOL_S,
  PEND_T2_TOL_S2,
  PEND_T_TOL_S,
  SLOPE_TOL_PCT,
  SPRING_LOAD_BASE_CHOICES,
  SPRING_LOAD_MAX_G,
  SPRING_LOAD_MIN_G,
  SPRING_LOAD_STEP_G,
  SPRING_LOAD_TOL_G,
  SPRING_K_MAX_HALF,
  SPRING_K_MIN_HALF,
  SPRING_REST_POINTER_CM,
  SPRING_TIME_TOL_S,
  SPRING_X_TOL_CM,
  SPRING_T_TOL_S,
  SPR_ARRANGEMENT_IDS,
  SPR_ORDER_XOR,
  SPR_VIVA_XOR,
  SPRING_VIVA_POOL,
  STOPWATCH_ACCELERATION,
  STOPWATCH_OSC_COUNT,
  TRIAL_COUNT,
  clampParallaxDeg,
  clampPendulumAmplitudeDeg,
  clampPendulumLengthCm,
  clampSpringLoadG,
  computeRestPointerErrorCm,
  computeStopwatchZeroErrorS,
  excludedPendulumVivaId,
  excludedSpringVivaId,
  generatePendulumSpec,
  generateSpringSpec,
  gradePendulumAttempt,
  gradeSpringAttempt,
  initialParallaxDeg,
  listOscillationHexes,
  parallaxShiftCm,
  parseGramsInput,
  parsePlainNumber,
  parseReadingInUnit,
  parseSecondsInput,
  parseSquaredSecondsInput,
  pdArrangementOrder,
  pendulumGFromSlope,
  pendulumPeriodS,
  pendulumSlopeS2PerM,
  pendulumTSquared,
  pendulumTime10S,
  pickPendulumViva,
  pickSpringViva,
  spArrangementOrder,
  springExtensionCm,
  springKOsc,
  springKFromSlope,
  springPeriodS,
  springSlopeGCm,
  springTime10S,
  type PendulumAttemptInput,
  type PendulumAttemptRow,
  type PendulumRowTruth,
  type PendulumSpec,
  type SpringAttemptInput,
  type SpringAttemptRow,
  type SpringChip,
  type SpringRowTruth,
  type SpringSpec,
} from '../engine';
import {
  PENDULUM_COACH_STEPS,
  PENDULUM_DEMO_FRAMES,
  SPRING_COACH_STEPS,
  SPRING_DEMO_FRAMES,
} from '../oscillationCoachSteps';
import {
  OSCILLATION_PRESETS,
  OSC_PALETTE_HEXES,
  PENDULUM_PRESET,
  SPRING_PRESET,
  getOscillationPreset,
  listOscillationPresetHexes,
} from '../oscillationPresets';
import { OscillationSvg } from '../OscillationSvg';
import { ReadingForm } from '../ReadingForm';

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
  observationSchema: Array<{
    key: string;
    label: string;
    unit: string;
    inputType: string;
    decimals?: number;
    sigFigs?: number;
  }>;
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
  sectionOrder: string[];
  rubric: {
    totalMarks: number;
    recordMarks: number;
    vivaMarks: number | null;
    preGateMarks: number | null;
    criteria: Array<{ id: string; label: string; marks: number | null; verified: boolean }>;
    rules: string[];
  };
  labs: CatalogLab[];
}

interface IndexFile {
  subjects: Array<{ subject: string; labCount: number }>;
  labs: Array<{
    id: string;
    subject: string;
    section: string;
    marks: number | null;
    status: string;
    apparatusId: string | null;
    title: string;
    shortDescription: string;
  }>;
}

const physicsCatalog = catalogJson as unknown as CatalogFile;
const syllabusIndex = indexJson as unknown as IndexFile;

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

/** Raw source text of every oscillation-rig module (no node:fs needed). */
const RAW_SOURCE = import.meta.glob('../*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

/** Raw source of every other rig's engine, to prove the XOR salts are unique repo-wide. */
const OTHER_RIG_ENGINES = import.meta.glob('../../*/engine.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

function itemEarned(
  result: { breakdown: { items: Array<{ id: string; earned: number; maxMarks: number }> } },
  id: string,
): number {
  return result.breakdown.items.find((item) => item.id === id)?.earned ?? -1;
}

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

function springTruth(chip: SpringChip): SpringRowTruth {
  return {
    chip: chip.chip,
    loadG: chip.loadG,
    xTrueCm: chip.xTrueCm,
    time10TrueS: chip.time10TrueS,
    periodTrueS: chip.periodTrueS,
  };
}

function perfectSpringRows(spec: SpringSpec): SpringAttemptRow[] {
  return spec.chips.map((chip) => {
    const display = roundTo(chip.time10TrueS, 2);
    return {
      trialSlot: chip.chip,
      loadRaw: chip.loadG + ' g',
      extensionRaw: roundTo(chip.xTrueCm, 2).toFixed(2) + ' cm',
      time10Raw: display.toFixed(2) + ' s',
      periodRaw: (display / 10).toFixed(3) + ' s',
    };
  });
}

function perfectSpringInput(spec: SpringSpec = LEARN_SPRING): SpringAttemptInput {
  return {
    spec,
    trueZeroErrorCm: 0,
    formulaFlags: {
      hookesFx: true,
      kFromLoad: true,
      periodMk: true,
      kOscFormula: true,
      hookePrinciple: true,
    },
    arrangementVerified: true,
    enteredZeroCm: SPRING_REST_POINTER_CM,
    rows: perfectSpringRows(spec),
    truths: spec.chips.map(springTruth),
    kLoadResult: '49.0',
    kOscResult: '48.95',
    vivaCorrect: true,
  };
}

function pendulumTruth(chip: PendulumSpec['chips'][number]): PendulumRowTruth {
  return {
    chip: chip.chip,
    lengthCm: chip.lengthCm,
    time10TrueS: chip.time10TrueS,
    periodTrueS: chip.periodTrueS,
    tSquaredTrueS2: chip.tSquaredTrueS2,
  };
}

function perfectPendulumRows(spec: PendulumSpec): PendulumAttemptRow[] {
  return spec.chips.map((chip) => {
    const display = roundTo(chip.time10TrueS, 2);
    const typedT = display / 10;
    return {
      trialSlot: chip.chip,
      lengthRaw: chip.lengthCm.toFixed(1) + ' cm',
      time10Raw: display.toFixed(2) + ' s',
      periodRaw: typedT.toFixed(3) + ' s',
      tSquaredRaw: roundTo(typedT * typedT, 3).toFixed(3) + ' s²',
    };
  });
}

/** Own-points slope in s^2 per metre from the student's first and last typed cells. */
function ownPointsPendulumResults(rows: readonly PendulumAttemptRow[]): {
  slope: string;
  g: string;
} {
  const first = rows[0];
  const last = rows[rows.length - 1];
  const x1 = (parseReadingInUnit(first?.lengthRaw ?? '', 'cm') ?? 0) / 100;
  const x2 = (parseReadingInUnit(last?.lengthRaw ?? '', 'cm') ?? 0) / 100;
  const y1 = parseSquaredSecondsInput(first?.tSquaredRaw ?? '') ?? 0;
  const y2 = parseSquaredSecondsInput(last?.tSquaredRaw ?? '') ?? 0;
  const slope = x2 > x1 ? (y2 - y1) / (x2 - x1) : 0;
  const g = slope > 0 ? (4 * Math.PI * Math.PI) / slope : 0;
  return { slope: slope.toFixed(3), g: g.toFixed(3) };
}

function perfectPendulumInput(spec: PendulumSpec = LEARN_PENDULUM): PendulumAttemptInput {
  const rows = perfectPendulumRows(spec);
  const own = ownPointsPendulumResults(rows);
  return {
    spec,
    trueZeroErrorS: 0,
    formulaFlags: {
      periodFormula: true,
      t2Line: true,
      gSlope: true,
      smallAngle: true,
      effectiveLength: true,
    },
    arrangementVerified: true,
    enteredZeroS: 0,
    rows,
    truths: spec.chips.map(pendulumTruth),
    slopeResult: own.slope,
    gResult: own.g,
    vivaCorrect: true,
  };
}

function sampleFormProps(
  preset: typeof SPRING_PRESET,
  examMode: boolean,
): Parameters<typeof ReadingForm>[0] {
  return {
    preset,
    examMode,
    zeroChecked: false,
    zeroInput: '',
    onZeroInputChange: () => undefined,
    onSaveZero: () => undefined,
    zeroFeedback: null,
    benchZeroText: 'Clean bench resting pointer: 20.00 cm',
    formulaChecks: {},
    onFormulaChecksChange: () => undefined,
    arrangementOrder: [...preset.arrangementOptions.ids],
    arrangementChoice: null,
    onSelectArrangement: () => undefined,
    arrangementFeedback: null,
    activeTrial: 1,
    loggedSlots: new Set<number>(),
    onSelectTrial: () => undefined,
    fieldValues: {},
    onFieldChange: () => undefined,
    onLogReading: () => undefined,
    readingFeedback: null,
    previewPills: [],
    resultValues: {},
    onResultChange: () => undefined,
    resultBadge: preset.supplyBadge ?? undefined,
    vivaPrompt: preset.benchVariant === 'spring' ? pickSpringViva(42) : pickPendulumViva(42),
    vivaSelectedIndex: null,
    onVivaSelect: () => undefined,
    onSubmitAttempt: () => undefined,
  };
}

/* ================================ 1 ===================================== */

describe('1. Oscillation-rig constants and XOR salts', () => {
  it('locks the trial, stopwatch, parallax, grid and tolerance constants', () => {
    expect(TRIAL_COUNT).toBe(6);
    expect(MAX_PARALLAX_DEG).toBe(20);
    expect(STOPWATCH_OSC_COUNT).toBe(10);
    expect(STOPWATCH_ACCELERATION).toBe(8);
    expect(G_STANDARD_MPS2).toBe(9.8);
    expect(SPRING_K_MIN_HALF).toBe(80);
    expect(SPRING_K_MAX_HALF).toBe(120);
    expect(SPRING_LOAD_BASE_CHOICES).toEqual([50, 100]);
    expect(SPRING_LOAD_STEP_G).toBe(50);
    expect(SPRING_REST_POINTER_CM).toBe(20);
    expect(PEND_G_MIN_CENTI).toBe(970);
    expect(PEND_G_MAX_CENTI).toBe(990);
    expect(PEND_L_BASE_CHOICES).toEqual([60, 65, 70]);
    expect(PEND_L_STEP_CHOICES).toEqual([8, 10]);
    expect(SPRING_LOAD_TOL_G).toBe(1);
    expect(SPRING_X_TOL_CM).toBe(0.01);
    expect(SPRING_TIME_TOL_S).toBe(0.01);
    expect(SPRING_T_TOL_S).toBe(0.001);
    expect(PEND_L_TOL_CM).toBe(0.1);
    expect(PEND_TIME_TOL_S).toBe(0.01);
    expect(PEND_T_TOL_S).toBe(0.001);
    expect(PEND_T2_TOL_S2).toBe(0.003);
    expect(K_TOL_PCT).toBe(2);
    expect(SLOPE_TOL_PCT).toBe(2);
    expect(G_TOL_PCT).toBe(2);
  });

  it('keeps the six XOR salts distinct, non-zero and unique across every rig', () => {
    const salts = [
      SPR_VIVA_XOR,
      SPR_ORDER_XOR,
      PD_VIVA_XOR,
      PD_ORDER_XOR,
      OSC_PARALLAX_XOR,
      OSC_ZERO_XOR,
    ];
    expect(new Set(salts).size).toBe(6);
    for (const salt of salts) {
      expect(salt).toBeGreaterThan(0);
      expect(Number.isInteger(salt)).toBe(true);
    }
    for (const [path, content] of Object.entries(OTHER_RIG_ENGINES)) {
      // Own engine resolves to '../engine.ts' from this test folder — skip it.
      if (path === '../engine.ts' || path.includes('oscillation-rig')) continue;
      for (const salt of salts) {
        const literal = '0x' + salt.toString(16);
        expect(content.toLowerCase().includes(literal), path + ' -> ' + literal).toBe(false);
      }
    }
  });
});

/* ================================ 2 ===================================== */

describe('2. Spring math (derivations verified)', () => {
  it('reproduces the guided extension column exactly and is linear in the load', () => {
    expect(springExtensionCm(50, 49)).toBeCloseTo(1.0, 10);
    expect(springExtensionCm(100, 49)).toBeCloseTo(2.0, 10);
    expect(springExtensionCm(150, 49)).toBeCloseTo(3.0, 10);
    expect(springExtensionCm(200, 49)).toBeCloseTo(4.0, 10);
    expect(springExtensionCm(250, 49)).toBeCloseTo(5.0, 10);
    expect(springExtensionCm(300, 49)).toBeCloseTo(6.0, 10);
    expect(springExtensionCm(200, 49) / springExtensionCm(100, 49)).toBeCloseTo(2, 10);
  });

  it('inverts the slope pair: k = 0.98 x slope and slope = k / 0.98', () => {
    expect(springSlopeGCm(49)).toBeCloseTo(50, 10);
    expect(springKFromSlope(50)).toBeCloseTo(49, 10);
    expect(springKFromSlope(springSlopeGCm(57.5))).toBeCloseTo(57.5, 10);
  });

  it('computes the oscillation period and time10 from T = 2 pi sqrt(m / k)', () => {
    expect(springPeriodS(100, 49)).toBeCloseTo(0.283845379, 8);
    expect(springTime10S(100, 49)).toBeCloseTo(2.83845379, 7);
    expect(springTime10S(50, 49)).toBeCloseTo(10 * springPeriodS(50, 49), 10);
    expect(springPeriodS(100, 49)).toBeCloseTo(0.283845, 6);
  });

  it('recovers k from the display-rounded gate time with k = 4 pi^2 m / T^2', () => {
    expect(springKOsc(100, 2.84)).toBeCloseTo(48.946659, 5);
    expect(Math.abs(springKOsc(100, 2.84) - 49) / 49).toBeLessThan(0.02);
  });

  it('is NaN-safe and returns 0 for degenerate inputs', () => {
    expect(springExtensionCm(50, 0)).toBe(0);
    expect(springExtensionCm(50, -2)).toBe(0);
    expect(springExtensionCm(-5, 49)).toBe(0);
    expect(springExtensionCm(Number.NaN, 49)).toBe(0);
    expect(springPeriodS(100, 0)).toBe(0);
    expect(springPeriodS(-1, 49)).toBe(0);
    expect(springSlopeGCm(0)).toBe(0);
    expect(springKFromSlope(0)).toBe(0);
    expect(springKOsc(100, 0)).toBe(0);
    expect(springKOsc(0, 2.8)).toBe(0);
    expect(Number.isNaN(springKOsc(Number.NaN, 2.8))).toBe(false);
  });

  it('clamps the load dial onto the 50 g grid inside [50, 350] g', () => {
    expect(clampSpringLoadG(0)).toBe(SPRING_LOAD_MIN_G);
    expect(clampSpringLoadG(999)).toBe(SPRING_LOAD_MAX_G);
    expect(clampSpringLoadG(123)).toBe(100);
    expect(clampSpringLoadG(126)).toBe(150);
    expect(SPRING_LOAD_MAX_G).toBe(350);
  });
});

/* ================================ 3 ===================================== */

describe('3. Pendulum math (derivations verified)', () => {
  it('gives the classic one-metre pendulum period of about 2.007 s', () => {
    expect(pendulumPeriodS(100, 9.8)).toBeCloseTo(2.00709, 5);
    expect(pendulumTime10S(100, 9.8)).toBeCloseTo(20.0709, 4);
  });

  it('computes T^2 = 4 pi^2 L / g and the slope 4 pi^2 / g', () => {
    expect(pendulumTSquared(70, 9.8)).toBeCloseTo(2.819887, 6);
    expect(pendulumSlopeS2PerM(9.8)).toBeCloseTo(4.02841, 5);
    expect(pendulumGFromSlope(pendulumSlopeS2PerM(9.8))).toBeCloseTo(9.8, 6);
  });

  it('is NaN-safe and returns 0 for degenerate inputs', () => {
    expect(pendulumPeriodS(100, 0)).toBe(0);
    expect(pendulumPeriodS(100, -9.8)).toBe(0);
    expect(pendulumPeriodS(-10, 9.8)).toBe(0);
    expect(pendulumTSquared(100, 0)).toBe(0);
    expect(pendulumSlopeS2PerM(0)).toBe(0);
    expect(pendulumGFromSlope(0)).toBe(0);
    expect(pendulumGFromSlope(-1)).toBe(0);
    expect(Number.isNaN(pendulumGFromSlope(Number.NaN))).toBe(false);
  });

  it('clamps the length and amplitude dials', () => {
    expect(clampPendulumLengthCm(0)).toBe(PEND_LENGTH_MIN_CM);
    expect(clampPendulumLengthCm(500)).toBe(PEND_LENGTH_MAX_CM);
    expect(clampPendulumLengthCm(72.6)).toBe(73);
    expect(clampPendulumAmplitudeDeg(0)).toBe(PEND_AMPLITUDE_MIN_DEG);
    expect(clampPendulumAmplitudeDeg(99)).toBe(PEND_AMPLITUDE_MAX_DEG);
  });
});

/* ================================ 4 ===================================== */

describe('4. Spring seeding, bounds and the honest k recovery', () => {
  it('is deterministic per seed, differs across seeds and returns the learn table off-exam', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateSpringSpec(seed, 'exam')).toEqual(generateSpringSpec(seed, 'exam'));
    }
    const ks = new Set([1, 42, 999, 77777].map((seed) => generateSpringSpec(seed, 'exam').k));
    expect(ks.size).toBeGreaterThan(1);
    expect(generateSpringSpec(123, 'learn')).toEqual(LEARN_SPRING);
    expect(generateSpringSpec(123, 'auto-demo')).toEqual(LEARN_SPRING);
  });

  it('pins the LEARN_SPRING guided table exactly', () => {
    expect(LEARN_SPRING.k).toBe(49);
    expect(LEARN_SPRING.chips.map((chip) => chip.chip)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(LEARN_SPRING.chips.map((chip) => chip.loadG)).toEqual([50, 100, 150, 200, 250, 300]);
    expect(LEARN_SPRING.chips.map((chip) => chip.xTrueCm)).toEqual([1, 2, 3, 4, 5, 6]);
    const time10 = [2.00709, 2.838454, 3.476382, 4.01418, 4.48799, 4.916346];
    LEARN_SPRING.chips.forEach((chip, index) => {
      expect(chip.time10TrueS).toBeCloseTo(time10[index] as number, 6);
      expect(chip.periodTrueS).toBeCloseTo((time10[index] as number) / 10, 7);
    });
  });

  it('keeps every seeded exam spring inside the proven bounds across 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateSpringSpec(seed, 'exam');
      expect(spec.k).toBeGreaterThanOrEqual(40);
      expect(spec.k).toBeLessThanOrEqual(60);
      expect(Number.isInteger(spec.k * 2)).toBe(true);
      expect(spec.chips).toHaveLength(6);
      let previousLoad = 0;
      let kOscSum = 0;
      for (const chip of spec.chips) {
        expect(Number.isInteger(chip.loadG)).toBe(true);
        expect(chip.loadG).toBeGreaterThan(previousLoad);
        expect(chip.loadG).toBeGreaterThanOrEqual(50);
        expect(chip.loadG).toBeLessThanOrEqual(350);
        previousLoad = chip.loadG;
        expect(chip.xTrueCm).toBeGreaterThanOrEqual(0.8166);
        expect(chip.xTrueCm).toBeLessThanOrEqual(8.575);
        expect(chip.time10TrueS).toBeGreaterThanOrEqual(1.8137);
        expect(chip.time10TrueS).toBeLessThanOrEqual(5.8806);
        for (const value of [chip.loadG, chip.xTrueCm, chip.time10TrueS, chip.periodTrueS]) {
          expect(Number.isFinite(value)).toBe(true);
        }
        expect(Math.abs(roundTo(chip.xTrueCm, 2) - chip.xTrueCm)).toBeLessThanOrEqual(0.005 + 1e-9);
        expect(Math.abs(roundTo(chip.time10TrueS, 2) - chip.time10TrueS)).toBeLessThanOrEqual(
          0.005 + 1e-9,
        );
        kOscSum += springKOsc(chip.loadG, roundTo(chip.time10TrueS, 2));
      }
      const meanKOsc = kOscSum / 6;
      expect(Math.abs(meanKOsc - spec.k) / spec.k).toBeLessThanOrEqual(0.0025);
    }
  });
});

/* ================================ 5 ===================================== */

describe('5. Pendulum seeding, bounds and the double-rounding T^2 bound', () => {
  it('is deterministic per seed, differs across seeds and returns the learn table off-exam', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generatePendulumSpec(seed, 'exam')).toEqual(generatePendulumSpec(seed, 'exam'));
    }
    const gs = new Set([1, 42, 999, 77777].map((seed) => generatePendulumSpec(seed, 'exam').g));
    expect(gs.size).toBeGreaterThan(1);
    expect(generatePendulumSpec(123, 'learn')).toEqual(LEARN_PENDULUM);
  });

  it('pins the LEARN_PENDULUM guided table exactly', () => {
    expect(LEARN_PENDULUM.g).toBe(9.8);
    expect(LEARN_PENDULUM.slopeS2PerM).toBeCloseTo(4.02841, 5);
    expect(LEARN_PENDULUM.chips.map((chip) => chip.lengthCm)).toEqual([70, 80, 90, 100, 110, 120]);
    const time10 = [16.792519, 17.951958, 19.040927, 20.070899, 21.050537, 21.986569];
    const tSquared = [2.819887, 3.222728, 3.625569, 4.02841, 4.431251, 4.834092];
    LEARN_PENDULUM.chips.forEach((chip, index) => {
      expect(chip.time10TrueS).toBeCloseTo(time10[index] as number, 5);
      expect(chip.periodTrueS).toBeCloseTo((time10[index] as number) / 10, 6);
      expect(chip.tSquaredTrueS2).toBeCloseTo(tSquared[index] as number, 5);
    });
  });

  it('keeps every seeded exam pendulum inside the proven bounds across 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generatePendulumSpec(seed, 'exam');
      expect(spec.g).toBeGreaterThanOrEqual(9.7);
      expect(spec.g).toBeLessThanOrEqual(9.9);
      expect(Number.isInteger(Math.round(spec.g * 100))).toBe(true);
      expect(spec.slopeS2PerM).toBeGreaterThanOrEqual(3.9877);
      expect(spec.slopeS2PerM).toBeLessThanOrEqual(4.07);
      expect(spec.chips).toHaveLength(6);
      let previousLength = 0;
      for (const chip of spec.chips) {
        expect(Number.isInteger(chip.lengthCm)).toBe(true);
        expect(chip.lengthCm).toBeGreaterThan(previousLength);
        expect(chip.lengthCm).toBeGreaterThanOrEqual(60);
        expect(chip.lengthCm).toBeLessThanOrEqual(120);
        previousLength = chip.lengthCm;
        expect(chip.time10TrueS).toBeGreaterThanOrEqual(15.4681);
        expect(chip.time10TrueS).toBeLessThanOrEqual(22.0997);
        expect(chip.tSquaredTrueS2).toBeGreaterThanOrEqual(2.3926);
        expect(chip.tSquaredTrueS2).toBeLessThanOrEqual(4.884);
        for (const value of [
          chip.lengthCm,
          chip.time10TrueS,
          chip.periodTrueS,
          chip.tSquaredTrueS2,
        ]) {
          expect(Number.isFinite(value)).toBe(true);
        }
        // The honest student reads the 2-dp gate display and divides by 10.
        const typedT = roundTo(chip.time10TrueS, 2) / 10;
        expect(Math.abs(typedT - chip.periodTrueS)).toBeLessThanOrEqual(0.0005 + 1e-9);
        // Double-rounding bound: typed T^2 sits inside the ±0.003 s^2 row tolerance.
        const typedT2 = roundTo(typedT * typedT, 3);
        expect(Math.abs(typedT2 - chip.tSquaredTrueS2) + 0.0005).toBeLessThanOrEqual(0.003 + 1e-9);
      }
    }
  });
});

/* ================================ 6 ===================================== */

describe('6. Spring grading (18-mark DHSE scheme)', () => {
  it('awards 18/18 with breakdown 5/2/6/4/1 for the perfect guided attempt', () => {
    const result = gradeSpringAttempt(perfectSpringInput());
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(result.breakdown.items.map((item) => item.earned)).toEqual([5, 2, 6, 4, 1]);
    expect(result.rowResults.every((row) => row.ok)).toBe(true);
    expect(result.notes).toEqual([]);
    expect(result.trueValues.k).toBe(49);
  });

  it('also awards 18/18 for a perfect seeded exam attempt across 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateSpringSpec(seed, 'exam');
      const rows = perfectSpringRows(spec);
      const kOscMean =
        spec.chips.reduce(
          (sum, chip, index) =>
            sum + springKOsc(chip.loadG, parseSecondsInput(rows[index]?.time10Raw ?? '') ?? 0),
          0,
        ) / 6;
      const result = gradeSpringAttempt({
        ...perfectSpringInput(spec),
        kLoadResult: spec.k.toFixed(2),
        kOscResult: kOscMean.toFixed(3),
      });
      expect(result.breakdown.earnedTotal, 'seed ' + seed).toBe(18);
    }
  });

  it('scores setup at most 1 when the arrangement tap or the typed zero is off', () => {
    const wrongArr = gradeSpringAttempt({ ...perfectSpringInput(), arrangementVerified: false });
    expect(itemEarned(wrongArr, 'setup')).toBe(1);
    expect(wrongArr.breakdown.earnedTotal).toBe(17);
    const wrongZero = gradeSpringAttempt({ ...perfectSpringInput(), enteredZeroCm: 20.5 });
    expect(itemEarned(wrongZero, 'setup')).toBe(1);
    expect(wrongZero.breakdown.earnedTotal).toBe(17);
    const blankZero = gradeSpringAttempt({ ...perfectSpringInput(), enteredZeroCm: null });
    expect(itemEarned(blankZero, 'setup')).toBe(1);
  });

  it('drops a row when the extension is off by more than 0.01 cm and notes extension_off', () => {
    const input = perfectSpringInput();
    const rows = input.rows.map((row) =>
      row.trialSlot === 2 ? { ...row, extensionRaw: '2.50 cm' } : row,
    );
    const result = gradeSpringAttempt({ ...input, rows });
    expect(itemEarned(result, 'performance')).toBe(5);
    expect(result.rowResults[1]?.extensionOk).toBe(false);
    expect(result.rowResults[1]?.ok).toBe(false);
    expect(result.notes).toContain('extension_off');
    expect(result.breakdown.earnedTotal).toBe(17);
  });

  it('grades load, time10 and period cells against the truth captured at logging', () => {
    const input = perfectSpringInput();
    const rows = input.rows.map((row, index) => {
      if (index === 0) return { ...row, loadRaw: '60 g' };
      if (index === 1) return { ...row, time10Raw: '3.50 s' };
      if (index === 2) return { ...row, periodRaw: '0.400 s' };
      return row;
    });
    const result = gradeSpringAttempt({ ...input, rows });
    expect(itemEarned(result, 'performance')).toBe(3);
    expect(result.notes).toEqual(
      expect.arrayContaining(['load_off', 'time10_off', 'period_off']),
    );
  });

  it('flags trial_slot_reused for a repeated chip and scores that row zero', () => {
    const input = perfectSpringInput();
    const rows = input.rows.map((row, index) => (index === 1 ? { ...row, trialSlot: 1 } : row));
    const result = gradeSpringAttempt({ ...input, rows });
    expect(result.rowResults[1]?.reused).toBe(true);
    expect(result.rowResults[1]?.ok).toBe(false);
    expect(result.notes).toContain('trial_slot_reused');
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('weights kLoad at 2 marks (16/18 alone) and kOsc at 1 mark (17/18 alone)', () => {
    const kLoadWrong = gradeSpringAttempt({ ...perfectSpringInput(), kLoadResult: '40' });
    expect(itemEarned(kLoadWrong, 'calculation')).toBe(2);
    expect(kLoadWrong.breakdown.earnedTotal).toBe(16);
    const kOscWrong = gradeSpringAttempt({ ...perfectSpringInput(), kOscResult: '30' });
    expect(itemEarned(kOscWrong, 'calculation')).toBe(3);
    expect(kOscWrong.breakdown.earnedTotal).toBe(17);
  });

  it('accepts a bare 49 in the fixed-label kLoad cell with the units mark intact', () => {
    const result = gradeSpringAttempt({
      ...perfectSpringInput(),
      kLoadResult: '49',
      kOscResult: '49.00',
    });
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(result.breakdown.earnedTotal).toBe(18);
  });

  it('scores the formula checks at 1 mark each', () => {
    const input = perfectSpringInput();
    const result = gradeSpringAttempt({
      ...input,
      formulaFlags: { ...input.formulaFlags, periodMk: false, hookePrinciple: false },
    });
    expect(itemEarned(result, 'formula')).toBe(3);
  });

  it('scores an empty attempt 0/18 with verdict empty and zero NaNs', () => {
    const result = gradeSpringAttempt({
      spec: LEARN_SPRING,
      trueZeroErrorCm: 0,
      formulaFlags: {
        hookesFx: false,
        kFromLoad: false,
        periodMk: false,
        kOscFormula: false,
        hookePrinciple: false,
      },
      arrangementVerified: false,
      enteredZeroCm: null,
      rows: [],
      truths: [],
      kLoadResult: '',
      kOscResult: '',
      vivaCorrect: false,
    });
    expect(result.breakdown.earnedTotal).toBe(0);
    expect(result.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(result.breakdown.percentage)).toBe(false);
    expect(Number.isNaN(result.breakdown.items[0]?.earned ?? Number.NaN)).toBe(false);
  });

  it('never exceeds maxTotal and stays finite over seeded attempts and garbage input', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateSpringSpec(seed, 'exam');
      const result = gradeSpringAttempt({
        ...perfectSpringInput(spec),
        kLoadResult: seed % 2 === 0 ? 'garbage' : '999999',
        kOscResult: seed % 3 === 0 ? '' : 'NaN',
        enteredZeroCm: seed % 5 === 0 ? Number.NaN : 20,
      });
      expect(result.breakdown.earnedTotal).toBeGreaterThanOrEqual(0);
      expect(result.breakdown.earnedTotal).toBeLessThanOrEqual(18);
      expect(Number.isFinite(result.breakdown.earnedTotal)).toBe(true);
      for (const item of result.breakdown.items) {
        expect(Number.isFinite(item.earned), 'seed ' + seed).toBe(true);
      }
      for (const row of result.rowResults) {
        expect(Number.isFinite(row.trialSlot)).toBe(true);
      }
    }
  });
});

/* ================================ 7 ===================================== */

describe('7. Pendulum grading (18-mark DHSE scheme)', () => {
  it('awards 18/18 with breakdown 5/2/6/4/1 for the perfect guided attempt', () => {
    const result = gradePendulumAttempt(perfectPendulumInput());
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(result.breakdown.items.map((item) => item.earned)).toEqual([5, 2, 6, 4, 1]);
    expect(result.rowResults.every((row) => row.ok)).toBe(true);
    expect(result.notes).toEqual([]);
    expect(result.trueValues.g).toBe(9.8);
    expect(result.trueValues.slopeS2PerM).toBeCloseTo(4.02841, 5);
  });

  it('also awards 18/18 for a perfect seeded exam attempt across 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generatePendulumSpec(seed, 'exam');
      const result = gradePendulumAttempt(perfectPendulumInput(spec));
      expect(result.breakdown.earnedTotal, 'seed ' + seed).toBe(18);
    }
  });

  it('recovers g from the guided own-points line (slope 4.034 -> g 9.786)', () => {
    const rows = perfectPendulumRows(LEARN_PENDULUM);
    const own = ownPointsPendulumResults(rows);
    expect(parsePlainNumber(own.slope)).toBeCloseTo(4.034, 3);
    expect(parsePlainNumber(own.g)).toBeCloseTo(9.786, 3);
    const result = gradePendulumAttempt({
      ...perfectPendulumInput(),
      rows,
      slopeResult: own.slope,
      gResult: own.g,
    });
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(result.breakdown.earnedTotal).toBe(18);
  });

  it('passes slope 4.03 and 4.028 but fails 3.90 at the true 4.02841', () => {
    const pass1 = gradePendulumAttempt({
      ...perfectPendulumInput(),
      slopeResult: '4.03',
      gResult: '9.80',
    });
    expect(itemEarned(pass1, 'calculation')).toBe(4);
    const pass2 = gradePendulumAttempt({
      ...perfectPendulumInput(),
      slopeResult: '4.028',
      gResult: '9.80',
    });
    expect(itemEarned(pass2, 'calculation')).toBe(4);
    const fail = gradePendulumAttempt({
      ...perfectPendulumInput(),
      slopeResult: '3.90',
      gResult: '9.80',
    });
    expect(itemEarned(fail, 'calculation')).toBe(3);
    expect(fail.breakdown.earnedTotal).toBe(17);
  });

  it('weights g at 2 marks (16/18 alone) and slope at 1 mark (17/18 alone)', () => {
    const gWrong = gradePendulumAttempt({
      ...perfectPendulumInput(),
      gResult: '5.00',
    });
    expect(itemEarned(gWrong, 'calculation')).toBe(2);
    expect(gWrong.breakdown.earnedTotal).toBe(16);
    const slopeWrong = gradePendulumAttempt({
      ...perfectPendulumInput(),
      slopeResult: '3.50',
    });
    expect(itemEarned(slopeWrong, 'calculation')).toBe(3);
    expect(slopeWrong.breakdown.earnedTotal).toBe(17);
  });

  it('drops a row when T^2 is off by more than 0.003 s^2 and notes t_squared_off', () => {
    const input = perfectPendulumInput();
    const rows = input.rows.map((row) =>
      row.trialSlot === 3 ? { ...row, tSquaredRaw: '3.700 s²' } : row,
    );
    const result = gradePendulumAttempt({ ...input, rows });
    expect(itemEarned(result, 'performance')).toBe(5);
    expect(result.rowResults[2]?.tSquaredOk).toBe(false);
    expect(result.notes).toContain('t_squared_off');
  });

  it('drops a row when the length, time10 or period cell is outside its least count', () => {
    const input = perfectPendulumInput();
    const rows = input.rows.map((row, index) => {
      if (index === 0) return { ...row, lengthRaw: '72.0 cm' };
      if (index === 1) return { ...row, time10Raw: '19.00 s' };
      if (index === 2) return { ...row, periodRaw: '2.000 s' };
      return row;
    });
    const result = gradePendulumAttempt({ ...input, rows });
    expect(itemEarned(result, 'performance')).toBe(3);
    expect(result.notes).toEqual(expect.arrayContaining(['length_off', 'time10_off', 'period_off']));
  });

  it('flags trial_slot_reused and scores setup at most 1 when the zero check is off', () => {
    const input = perfectPendulumInput();
    const rows = input.rows.map((row, index) => (index === 2 ? { ...row, trialSlot: 1 } : row));
    const reused = gradePendulumAttempt({ ...input, rows });
    expect(reused.notes).toContain('trial_slot_reused');
    expect(itemEarned(reused, 'performance')).toBe(5);
    const wrongZero = gradePendulumAttempt({ ...input, enteredZeroS: 0.2 });
    expect(itemEarned(wrongZero, 'setup')).toBe(1);
    const sila = gradePendulumAttempt({ ...input, enteredZeroS: 0.01 });
    expect(itemEarned(sila, 'setup')).toBe(2);
  });

  it('scores an empty attempt 0/18 with verdict empty and zero NaNs', () => {
    const result = gradePendulumAttempt({
      spec: LEARN_PENDULUM,
      trueZeroErrorS: 0,
      formulaFlags: {
        periodFormula: false,
        t2Line: false,
        gSlope: false,
        smallAngle: false,
        effectiveLength: false,
      },
      arrangementVerified: false,
      enteredZeroS: null,
      rows: [],
      truths: [],
      slopeResult: '',
      gResult: '',
      vivaCorrect: false,
    });
    expect(result.breakdown.earnedTotal).toBe(0);
    expect(result.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(result.breakdown.percentage)).toBe(false);
  });

  it('stays finite and inside 18 marks over seeded attempts and garbage input', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generatePendulumSpec(seed, 'exam');
      const result = gradePendulumAttempt({
        ...perfectPendulumInput(spec),
        slopeResult: seed % 2 === 0 ? 'garbage' : '999999',
        gResult: seed % 3 === 0 ? '' : 'NaN',
        enteredZeroS: seed % 5 === 0 ? Number.NaN : 0,
      });
      expect(result.breakdown.earnedTotal).toBeGreaterThanOrEqual(0);
      expect(result.breakdown.earnedTotal).toBeLessThanOrEqual(18);
      for (const item of result.breakdown.items) {
        expect(Number.isFinite(item.earned), 'seed ' + seed).toBe(true);
      }
      for (const row of result.rowResults) {
        expect(Number.isFinite(row.trialSlot)).toBe(true);
      }
    }
  });
});

/* ================================ 8 ===================================== */

describe('8. Viva pools, seeded picks and option shuffles', () => {
  it('ships 4 unique MCQ prompts per pool with valid correctIndex values', () => {
    for (const pool of [SPRING_VIVA_POOL, PENDULUM_VIVA_POOL]) {
      expect(pool).toHaveLength(4);
      expect(new Set(pool.map((prompt) => prompt.id)).size).toBe(4);
      for (const prompt of pool) {
        expect(prompt.options).toHaveLength(4);
        expect(new Set(prompt.options).size).toBe(4);
        expect(prompt.correctIndex).toBe(0);
        expect(prompt.question.length).toBeGreaterThan(10);
        expect(prompt.explanation.length).toBeGreaterThan(10);
        expect(MALAYALAM_RE.test(prompt.question)).toBe(false);
      }
    }
    expect(SPRING_VIVA_POOL.map((prompt) => prompt.id)).toEqual(['sp-v1', 'sp-v2', 'sp-v3', 'sp-v4']);
    expect(PENDULUM_VIVA_POOL.map((prompt) => prompt.id)).toEqual([
      'pd-v1',
      'pd-v2',
      'pd-v3',
      'pd-v4',
    ]);
  });

  it('picks deterministically and shuffles options so the answer follows the shuffle', () => {
    for (const [pick, pool] of [
      [pickSpringViva, SPRING_VIVA_POOL],
      [pickPendulumViva, PENDULUM_VIVA_POOL],
    ] as const) {
      for (const seed of [1, 42, 999, 77777]) {
        expect(pick(seed)).toEqual(pick(seed));
      }
      const correctIndexes = new Set<number>();
      const pickedIds = new Set<string>();
      for (let seed = 1; seed <= 40; seed += 1) {
        const picked = pick(seed);
        const base = pool.find((prompt) => prompt.id === picked.id);
        expect(base).toBeDefined();
        expect(picked.options[picked.correctIndex]).toBe(base?.options[0]);
        expect(picked.correctIndex).toBeGreaterThanOrEqual(0);
        expect(picked.correctIndex).toBeLessThanOrEqual(3);
        correctIndexes.add(picked.correctIndex);
        pickedIds.add(picked.id);
      }
      // Never positionally fixed: the correct option lands in more than one slot.
      expect(correctIndexes.size).toBeGreaterThan(1);
      expect(pickedIds.size).toBeGreaterThan(1);
    }
  });

  it('keeps the two pools option sets disjoint', () => {
    const springOptions = new Set(SPRING_VIVA_POOL.flatMap((prompt) => [...prompt.options]));
    const pendulumOptions = PENDULUM_VIVA_POOL.flatMap((prompt) => [...prompt.options]);
    for (const option of pendulumOptions) {
      expect(springOptions.has(option)).toBe(false);
    }
  });
});

/* ================================ 9 ===================================== */

describe('9. Arrangement shuffle', () => {
  it('shuffles both 3-option bench arrangements deterministically', () => {
    const seen = new Set<string>();
    for (const seed of [1, 42, 999, 77777]) {
      expect(spArrangementOrder(seed)).toEqual(spArrangementOrder(seed));
      expect(pdArrangementOrder(seed)).toEqual(pdArrangementOrder(seed));
    }
    for (let seed = 1; seed <= 40; seed += 1) {
      const springOrder = spArrangementOrder(seed);
      const pendulumOrder = pdArrangementOrder(seed);
      expect([...springOrder].sort()).toEqual([...SPR_ARRANGEMENT_IDS].sort());
      expect([...pendulumOrder].sort()).toEqual([...PD_ARRANGEMENT_IDS].sort());
      expect(springOrder).toContain('sp-correct');
      expect(pendulumOrder).toContain('pd-correct');
      seen.add(springOrder.join(','));
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});

/* ================================ 10 ==================================== */

describe('10. Dormant mess-up streams and parallax (clean bench locked)', () => {
  it('keeps the dormant resting-pointer stream in +/-[0.02, 0.05] cm only when enabled', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      expect(computeRestPointerErrorCm(seed, false)).toBe(0);
      const value = computeRestPointerErrorCm(seed, true);
      expect(value).not.toBe(0);
      expect(Math.abs(value)).toBeGreaterThanOrEqual(0.02);
      expect(Math.abs(value)).toBeLessThanOrEqual(0.05 + 1e-9);
      expect(computeRestPointerErrorCm(seed, true)).toBe(value);
    }
  });

  it('keeps the dormant stopwatch-zero stream in +/-[0.01, 0.02] s only when enabled', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      expect(computeStopwatchZeroErrorS(seed, false)).toBe(0);
      const value = computeStopwatchZeroErrorS(seed, true);
      expect(value).not.toBe(0);
      expect(Math.abs(value)).toBeGreaterThanOrEqual(0.01);
      expect(Math.abs(value)).toBeLessThanOrEqual(0.02 + 1e-9);
    }
  });

  it('keeps the eye level at zero when parallax is OFF and in +/-[10, 16] when ON', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      expect(initialParallaxDeg(seed, false)).toBe(0);
      const value = initialParallaxDeg(seed, true);
      expect(Math.abs(value)).toBeGreaterThanOrEqual(10);
      expect(Math.abs(value)).toBeLessThanOrEqual(16);
    }
  });

  it('shifts the apparent reading by one LC per 10 degrees, capped at two LC', () => {
    expect(parallaxShiftCm(0, 0.01)).toBe(0);
    expect(parallaxShiftCm(4, 0.01)).toBe(0);
    expect(parallaxShiftCm(10, 0.01)).toBeCloseTo(0.01, 10);
    expect(parallaxShiftCm(20, 0.01)).toBeCloseTo(0.02, 10);
    expect(parallaxShiftCm(-20, 0.01)).toBeCloseTo(-0.02, 10);
    expect(parallaxShiftCm(20, 0.1)).toBeCloseTo(0.2, 10);
    expect(parallaxShiftCm(20, 0)).toBe(0);
    expect(clampParallaxDeg(99)).toBe(20);
    expect(clampParallaxDeg(-99)).toBe(-20);
    expect(clampParallaxDeg(3.4)).toBe(3);
    expect(clampParallaxDeg(Number.NaN)).toBe(0);
  });
});

/* ================================ 11 ==================================== */

describe('11. Self-contained gram / second / squared-second parsers', () => {
  it('parses seconds cells with the s / sec / second / seconds tails only', () => {
    expect(parseSecondsInput('16.79')).toBe(16.79);
    expect(parseSecondsInput('16.79 s')).toBe(16.79);
    expect(parseSecondsInput('16.79 sec')).toBe(16.79);
    expect(parseSecondsInput('16.79 seconds')).toBe(16.79);
    expect(parseSecondsInput('16.79 second')).toBe(16.79);
    expect(parseSecondsInput('16.79 m')).toBeNull();
    expect(parseSecondsInput('')).toBeNull();
    expect(parseSecondsInput('abc')).toBeNull();
  });

  it('parses squared-seconds cells with the s² / s2 / s^2 tails', () => {
    expect(parseSquaredSecondsInput('2.82')).toBe(2.82);
    expect(parseSquaredSecondsInput('2.82 s²')).toBe(2.82);
    expect(parseSquaredSecondsInput('2.82 s2')).toBe(2.82);
    expect(parseSquaredSecondsInput('2.82 s^2')).toBe(2.82);
    expect(parseSquaredSecondsInput('2.82 sec²')).toBe(2.82);
    expect(parseSquaredSecondsInput('2.82 seconds squared')).toBe(2.82);
    expect(parseSquaredSecondsInput('2.82 m²')).toBeNull();
  });

  it('parses gram cells with the g / gm / gram / grams tails only', () => {
    expect(parseGramsInput('50')).toBe(50);
    expect(parseGramsInput('50 g')).toBe(50);
    expect(parseGramsInput('50 gm')).toBe(50);
    expect(parseGramsInput('50 gram')).toBe(50);
    expect(parseGramsInput('50 grams')).toBe(50);
    expect(parseGramsInput('50 kg')).toBeNull();
    expect(parseGramsInput('50 mg')).toBeNull();
  });

  it('parses fixed-label plain numbers bare-only and normalises the unicode minus', () => {
    expect(parsePlainNumber('49')).toBe(49);
    expect(parsePlainNumber('−0.5')).toBe(-0.5);
    expect(parsePlainNumber('1.7e-6')).toBe(1.7e-6);
    expect(parsePlainNumber('49 N/m')).toBeNull();
    expect(parsePlainNumber('49.0.1')).toBeNull();
    expect(parseGramsInput('−50 g')).toBe(-50);
    expect(parseSecondsInput('−1.5 s')).toBe(-1.5);
  });

  it('parses cm cells against the shared cm unit', () => {
    expect(parseReadingInUnit('20.00', 'cm')).toBe(20);
    expect(parseReadingInUnit('20.00 cm', 'cm')).toBe(20);
    expect(parseReadingInUnit('200 mm', 'cm')).toBeCloseTo(20, 10);
    expect(parseReadingInUnit('2 m', 'cm')).toBeCloseTo(200, 10);
    expect(parseReadingInUnit('20 s', 'cm')).toBeNull();
    expect(parseReadingInUnit('', 'cm')).toBeNull();
  });
});

/* ================================ 12 ==================================== */

describe('12. Presets, coach steps, demo frames and source shape', () => {
  it('resolves both lab ids and falls back to the spring preset for unknown ids', () => {
    expect(getOscillationPreset('phy-a-05-helical-spring')).toBe(SPRING_PRESET);
    expect(getOscillationPreset('phy-a-06-simple-pendulum')).toBe(PENDULUM_PRESET);
    expect(getOscillationPreset('phy-a-unknown')).toBe(SPRING_PRESET);
    expect(Object.keys(OSCILLATION_PRESETS)).toEqual([
      'phy-a-05-helical-spring',
      'phy-a-06-simple-pendulum',
    ]);
    expect(SPRING_PRESET.benchVariant).toBe('spring');
    expect(PENDULUM_PRESET.benchVariant).toBe('pendulum');
    expect(SPRING_PRESET.supplyBadge).toBe('g = 9.8 m/s²');
    expect(PENDULUM_PRESET.supplyBadge).toBeNull();
    expect(SPRING_PRESET.eyeLevelControl).toBe(true);
    expect(PENDULUM_PRESET.eyeLevelControl).toBe(true);
  });

  it('keeps observation keys, labels, units, decimals and sig figs verbatim with catalog.json', () => {
    const springRow = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-05-helical-spring');
    const pendulumRow = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-06-simple-pendulum');
    expect(SPRING_PRESET.observationKeys).toEqual(['load', 'extension', 'time10', 'period']);
    expect(PENDULUM_PRESET.observationKeys).toEqual(['length', 'time10', 'period', 't_squared']);
    for (const [preset, row] of [
      [SPRING_PRESET, springRow],
      [PENDULUM_PRESET, pendulumRow],
    ] as const) {
      expect(preset.observationKeys).toEqual(row?.observationSchema.map((field) => field.key));
      expect(preset.logFields.map((field) => field.key)).toEqual(preset.observationKeys);
      preset.logFields.forEach((field, index) => {
        const schema = row?.observationSchema[index];
        expect(field.label).toBe(schema?.label);
        expect(field.unit).toBe(schema?.unit);
        expect(field.fixedLabel).toBe(true);
      });
    }
    expect(springRow?.observationSchema.map((field) => [field.decimals, field.sigFigs])).toEqual([
      [0, undefined],
      [2, 3],
      [2, undefined],
      [3, undefined],
    ]);
    expect(pendulumRow?.observationSchema.map((field) => [field.decimals, field.sigFigs])).toEqual([
      [1, 4],
      [2, undefined],
      [3, undefined],
      [3, undefined],
    ]);
    expect(SPRING_PRESET.zeroInput.unit).toBe('cm');
    expect(PENDULUM_PRESET.zeroInput.unit).toBe('s');
    expect(SPRING_PRESET.zeroInput.label).toBe('Pointer reading with the hanger alone (cm)');
    expect(PENDULUM_PRESET.zeroInput.label).toBe('Stopwatch zero check (s)');
  });

  it('keeps the 5-mark formula checklists with unique keys and catalog-verbatim labels', () => {
    const springRow = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-05-helical-spring');
    const pendulumRow = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-06-simple-pendulum');
    for (const preset of [SPRING_PRESET, PENDULUM_PRESET]) {
      expect(preset.formulaOptions).toHaveLength(5);
      expect(new Set(preset.formulaOptions.map((item) => item.key)).size).toBe(5);
      for (const item of preset.formulaOptions) {
        expect(item.marks).toBe('1m');
        expect(MALAYALAM_RE.test(item.label)).toBe(false);
      }
    }
    expect(SPRING_PRESET.formulaOptions.slice(0, 4).map((item) => item.label)).toEqual(
      springRow?.principleAndFormula.formulas,
    );
    expect(SPRING_PRESET.formulaOptions[4]?.label).toBe(springRow?.principleAndFormula.summary);
    expect(PENDULUM_PRESET.formulaOptions.slice(0, 3).map((item) => item.label)).toEqual(
      pendulumRow?.principleAndFormula.formulas,
    );
  });

  it('locks the result fields, unit labels and graph blocks to the catalog graphSchema', () => {
    expect(SPRING_PRESET.resultsConfig.map((item) => item.key)).toEqual(['kLoad', 'kOsc']);
    expect(PENDULUM_PRESET.resultsConfig.map((item) => item.key)).toEqual(['slope', 'gFromSlope']);
    for (const item of [...SPRING_PRESET.resultsConfig, ...PENDULUM_PRESET.resultsConfig]) {
      expect(item.fixedLabel).toBe(true);
      expect(item.unit.length).toBeGreaterThan(0);
    }
    expect(SPRING_PRESET.resultsConfig[0]?.unit).toBe('N/m');
    expect(SPRING_PRESET.resultsConfig[1]?.unit).toBe('N/m');
    expect(PENDULUM_PRESET.resultsConfig[0]?.unit).toBe('s²/m');
    expect(PENDULUM_PRESET.resultsConfig[1]?.unit).toBe('m/s²');
    const springRow = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-05-helical-spring');
    const pendulumRow = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-06-simple-pendulum');
    for (const [preset, row] of [
      [SPRING_PRESET, springRow],
      [PENDULUM_PRESET, pendulumRow],
    ] as const) {
      expect(preset.graph).toEqual({
        xKey: row?.graphSchema.xKey,
        yKey: row?.graphSchema.yKey,
        title: row?.graphSchema.title,
        xLabel: row?.graphSchema.xLabel,
        yLabel: row?.graphSchema.yLabel,
      });
    }
    expect(SPRING_PRESET.graph).toEqual({
      xKey: 'extension',
      yKey: 'load',
      title: 'Load against extension',
      xLabel: 'Extension x (cm)',
      yLabel: 'Load F (g wt)',
    });
    expect(PENDULUM_PRESET.graph).toEqual({
      xKey: 'length',
      yKey: 't_squared',
      title: 'L against T²',
      xLabel: 'Length L (cm)',
      yLabel: 'T² (s²)',
    });
    expect(SPRING_PRESET.arrangementOptions.correctId).toBe('sp-correct');
    expect(PENDULUM_PRESET.arrangementOptions.correctId).toBe('pd-correct');
    expect(SPRING_PRESET.arrangementOptions.captions).toEqual([
      'Arrangement A',
      'Arrangement B',
      'Arrangement C',
    ]);
  });

  it('ships 7 plain-string Chayakada coach steps per lab with unique ids and valid triggers', () => {
    const targets = [
      'osc-zero-input',
      'osc-verify-options',
      'osc-sp-load-dial',
      'osc-pd-length-dial',
      'osc-pd-amplitude-dial',
      'osc-eye-slider',
      'osc-stopwatch-start',
      'osc-log-btn',
      'osc-results',
    ];
    for (const [steps, preset] of [
      [SPRING_COACH_STEPS, SPRING_PRESET],
      [PENDULUM_COACH_STEPS, PENDULUM_PRESET],
    ] as const) {
      expect(steps).toHaveLength(7);
      expect(new Set(steps.map((step) => step.id)).size).toBe(7);
      expect(preset.coachSteps).toBe(steps);
      for (const step of steps) {
        expect(typeof step.text).toBe('string');
        expect(MALAYALAM_RE.test(String(step.text))).toBe(false);
        expect(step.targetId).toBeDefined();
        expect(targets).toContain(step.targetId);
        const completion = step.completion ?? { type: 'manual' };
        if (completion.type === 'action') {
          expect(ALLOWED_ACTION_EVENTS).toContain(completion.event);
        } else if (completion.type === 'readings') {
          expect(completion.count).toBeGreaterThan(0);
        }
      }
    }
    expect(SPRING_COACH_STEPS.map((step) => step.id)).toEqual([
      'osc-sp-zero',
      'osc-sp-verify',
      'osc-sp-load',
      'osc-sp-eye',
      'osc-sp-time',
      'osc-sp-rows',
      'osc-sp-calc',
    ]);
    expect(PENDULUM_COACH_STEPS.map((step) => step.id)).toEqual([
      'osc-pd-zero',
      'osc-pd-verify',
      'osc-pd-set-l',
      'osc-pd-displace',
      'osc-pd-time',
      'osc-pd-rows',
      'osc-pd-calc',
    ]);
  });

  it('ships 6 demo frames per branch whose frozen displays equal the guided gate values', () => {
    const springGate = [2.01, 3.48, 4.92];
    const pendulumGate = [16.79, 20.07];
    expect(SPRING_DEMO_FRAMES).toHaveLength(6);
    expect(PENDULUM_DEMO_FRAMES).toHaveLength(6);
    expect(
      SPRING_DEMO_FRAMES.filter((frame) => frame.stopwatch === 'frozen').map(
        (frame) => frame.frozenTime10S,
      ),
    ).toEqual(springGate);
    expect(
      PENDULUM_DEMO_FRAMES.filter((frame) => frame.stopwatch === 'frozen').map(
        (frame) => frame.frozenTime10S,
      ),
    ).toEqual(pendulumGate);
    for (const frame of [...SPRING_DEMO_FRAMES, ...PENDULUM_DEMO_FRAMES]) {
      expect(frame.caption.startsWith('Step ')).toBe(false);
      expect(MALAYALAM_RE.test(frame.caption)).toBe(false);
    }
    for (const frame of SPRING_DEMO_FRAMES) {
      const chip = LEARN_SPRING.chips[frame.chip - 1];
      expect(chip?.loadG).toBe(frame.loadG);
      if (frame.stopwatch === 'frozen') {
        expect(roundTo(chip?.time10TrueS ?? 0, 2)).toBe(frame.frozenTime10S);
      }
    }
    for (const frame of PENDULUM_DEMO_FRAMES) {
      const chip = LEARN_PENDULUM.chips[frame.chip - 1];
      expect(chip?.lengthCm).toBe(frame.lengthCm);
      if (frame.stopwatch === 'frozen') {
        expect(roundTo(chip?.time10TrueS ?? 0, 2)).toBe(frame.frozenTime10S);
      }
    }
  });

  it('keeps min-h-11 touch targets in the form rows and bench controls', () => {
    const formSource = RAW_SOURCE['../ReadingForm.tsx'] ?? '';
    const rigSource = RAW_SOURCE['../OscillationRig.tsx'] ?? '';
    expect(formSource.includes('min-h-11')).toBe(true);
    expect(rigSource.includes('min-h-11')).toBe(true);
    // The prophylactic stacked-row caption pattern for mobile widths.
    expect(formSource.includes('grid grid-cols-1 gap-2')).toBe(true);
    expect(formSource.includes('sm:flex-col')).toBe(true);
    expect(formSource.includes('micro-label min-w-0 flex-1 break-words')).toBe(true);
  });
});

/* ================================ 13 ==================================== */

describe('13. Catalog and index parity + zero-blue and raw-source audit', () => {
  it('flips both oscillation labs live with 18 marks on app-oscillation-rig', () => {
    const spring = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-05-helical-spring');
    const pendulum = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-06-simple-pendulum');
    for (const row of [spring, pendulum]) {
      expect(row?.status).toBe('live');
      expect(row?.marks).toBe(18);
      expect(row?.section).toBe('A');
      expect(row?.subject).toBe('physics');
      expect(row?.apparatusId).toBe('app-oscillation-rig');
      expect(row?.imperfectionsSupported).toEqual(['zeroError', 'parallaxOffset']);
      expect(hasApparatus(row?.apparatusId)).toBe(true);
    }
    expect(spring?.title).toBe('Helical Spring — Load–Extension & Oscillation');
    expect(spring?.shortDescription).toBe(
      'Find the spring constant from load–extension readings and verify it from the oscillation period.',
    );
    expect(pendulum?.title).toBe('Simple Pendulum — L–T² Graph for g');
    expect(pendulum?.shortDescription).toBe(
      'Find the acceleration due to gravity by plotting the length L against the square of the period T².',
    );
  });

  it('pins the observationSchema, aim, formulas and completed recordBlueprint verbatim', () => {
    const spring = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-05-helical-spring');
    const pendulum = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-06-simple-pendulum');
    expect(spring?.aim).toBe(
      'To determine the spring constant of a helical spring by the load–extension method and by the oscillation method, and to compare the two values.',
    );
    expect(spring?.principleAndFormula.formulas).toEqual([
      'F = k x',
      'k = m g / x',
      'T = 2π √(m / k)',
      'k = 4π² m / T²',
    ]);
    expect(spring?.recordBlueprint.aim).toBe(spring?.aim);
    expect(spring?.recordBlueprint.principle).toBe(spring?.principleAndFormula.summary);
    expect(spring?.recordBlueprint.formulas).toEqual(spring?.principleAndFormula.formulas);
    expect(spring?.recordBlueprint.apparatus).toEqual([
      'Helical spring with rigid support',
      'Slotted weights with hanger',
      'Metre scale, pointer and stopwatch',
    ]);
    expect(spring?.recordBlueprint.procedure).toEqual([
      'Suspend the spring from the rigid support and note the position of the pointer with the hanger alone.',
      'Add loads one by one and record the extension for each load, then unload carefully.',
      'For the oscillation method, pull the load slightly down and time 10 oscillations; repeat for different loads.',
      'Plot load against extension and compute k; also compute k from T² and compare.',
    ]);
    expect(spring?.recordBlueprint.calculation).toContain('k = 0.98 × slope');
    expect(spring?.recordBlueprint.diagramNote).toContain('resting pointer position (hanger alone)');
    expect(spring?.recordBlueprint.tabularNote).toContain('plot load (g wt) against extension (cm)');

    expect(pendulum?.aim).toBe(
      'To determine the acceleration due to gravity at a place using a simple pendulum by plotting a graph of length L against the square of the time period T².',
    );
    expect(pendulum?.principleAndFormula.formulas).toEqual([
      'T = 2π √(L / g)',
      'T² = (4π² / g) L',
      'g = 4π² / slope',
    ]);
    expect(pendulum?.recordBlueprint.aim).toBe(pendulum?.aim);
    expect(pendulum?.recordBlueprint.principle).toBe(pendulum?.principleAndFormula.summary);
    expect(pendulum?.recordBlueprint.formulas).toEqual(pendulum?.principleAndFormula.formulas);
    expect(pendulum?.recordBlueprint.apparatus).toEqual([
      'Simple pendulum (bob and thread) with clamp stand',
      'Metre scale',
      'Stopwatch',
    ]);
    expect(pendulum?.recordBlueprint.procedure).toEqual([
      'Suspend the bob by a thread of length about 1 m and measure the effective length L from the clamp to the centre of the bob.',
      'Displace the bob slightly (less than 10°) and time 10 oscillations with a stopwatch; repeat for the same length.',
      'Change the length in steps and record T for each length.',
      'Plot L against T², draw the best straight line and find g from its slope.',
    ]);
    expect(pendulum?.recordBlueprint.diagramNote).toContain('centre of the bob');
    expect(pendulum?.recordBlueprint.tabularNote).toContain('plot T² against L');
    expect(pendulum?.recordBlueprint.calculation).toContain('g = 4π² / slope');
  });

  it('adds 4 unique vivaBank items, 3 unique faultDebugger items, videoSlot null and 17 keys per row', () => {
    for (const [id, prefix] of [
      ['phy-a-05-helical-spring', 'phy-a-05'],
      ['phy-a-06-simple-pendulum', 'phy-a-06'],
    ] as const) {
      const row = physicsCatalog.labs.find((lab) => lab.id === id);
      expect(Object.keys(row ?? {})).toHaveLength(17);
      expect(row?.vivaBank.map((item) => item.id)).toEqual([
        prefix + '-v1',
        prefix + '-v2',
        prefix + '-v3',
        prefix + '-v4',
      ]);
      expect(new Set(row?.vivaBank.map((item) => item.question)).size).toBe(4);
      expect(row?.faultDebugger.map((item) => item.id)).toEqual([
        prefix + '-f1',
        prefix + '-f2',
        prefix + '-f3',
      ]);
      expect(new Set(row?.faultDebugger.map((item) => item.symptom)).size).toBe(3);
      expect(row?.videoSlot).toBeNull();
      expect(MALAYALAM_RE.test(JSON.stringify(row))).toBe(false);
    }
  });

  it('keeps phy-a-07 shell-ready and byte-pinned, leaves the rubric untouched and takes physics to 16 live rows', () => {
    expect(physicsCatalog.rubric.totalMarks).toBe(40);
    expect(physicsCatalog.rubric.recordMarks).toBe(4);
    expect(physicsCatalog.rubric.vivaMarks).toBeNull();
    expect(physicsCatalog.rubric.preGateMarks).toBeNull();
    const byId = new Map(physicsCatalog.rubric.criteria.map((c) => [c.id, c]));
    expect(physicsCatalog.rubric.criteria.map((c) => c.marks)).toEqual([5, 2, 6, 4, 1, 4]);
    for (const id of [
      'formula-principle',
      'apparatus-setup',
      'performance-observations',
      'calculation-result',
      'viva',
      'record-book',
    ]) {
      expect(byId.get(id)?.verified).toBe(true);
    }
    expect(physicsCatalog.rubric.rules).toHaveLength(4);

    const anchor = physicsCatalog.labs.find((lab) => lab.id === 'phy-a-07-resonance-column');
    expect(anchor?.status).toBe('shell-ready');
    expect(anchor?.apparatusId).toBe('app-acoustic-rig');
    expect(anchor?.shortDescription).toBe(
      'Find the velocity of sound in air using a resonance column and compare the frequencies of two tuning forks.',
    );
    expect(Object.keys(anchor ?? {})).toHaveLength(14);

    for (const id of ['phy-a-05-helical-spring', 'phy-a-06-simple-pendulum']) {
      const row = syllabusIndex.labs.find((entry) => entry.id === id);
      expect(row?.status).toBe('live');
      expect(row?.marks).toBe(18);
      expect(row?.apparatusId).toBe('app-oscillation-rig');
    }
    expect(syllabusIndex.labs.filter((entry) => entry.subject === 'physics')).toHaveLength(26);
    expect(syllabusIndex.subjects.find((entry) => entry.subject === 'physics')?.labCount).toBe(26);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'physics' && entry.status === 'live'),
    ).toHaveLength(16);
    // Other subjects stay untouched.
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'chemistry' && entry.status === 'live'),
    ).toHaveLength(4);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'botany' && entry.status === 'live'),
    ).toHaveLength(5);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'zoology' && entry.status === 'live'),
    ).toHaveLength(2);
  });

  it('uses only non-blue six-digit hex literals in every palette and module', () => {
    const engineHexes = listOscillationHexes();
    expect(engineHexes.length).toBeGreaterThan(10);
    for (const hex of engineHexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    expect(engineHexes).toContain('#1A1412');
    expect(engineHexes).toContain('#F3722C');

    const presetHexes = listOscillationPresetHexes();
    expect(presetHexes.length).toBeGreaterThanOrEqual(engineHexes.length);
    for (const hex of presetHexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    for (const hex of OSC_PALETTE_HEXES) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
  });

  it('keeps every rig module free of blue utilities, external URLs, Malayalam, governance refs and unseeded randomness', () => {
    const files = Object.entries(RAW_SOURCE);
    expect(files.length).toBeGreaterThanOrEqual(7);
    for (const [path, content] of files) {
      expect(content.length, path).toBeGreaterThan(50);
      expect(BLUE_CLASS_RE.test(content), path).toBe(false);
      expect(MALAYALAM_RE.test(content), path).toBe(false);
      expect(content.includes(UNSEEDED_RANDOM), path).toBe(false);
      expect(/<img[^>]+src=["']https?:/i.test(content), path).toBe(false);
      expect(/src=\{?["']https?:/i.test(content), path).toBe(false);
      expect(/<image[^>]+href=["']https?:/i.test(content), path).toBe(false);
      expect(/https?:\/\//i.test(content), path).toBe(false);
      const privateGovernanceRe = new RegExp(
        '\\b(?:' + 'DEC' + '-\\d+|' + 'TASK' + '-\\d+|' + 'com' + 'ms' + '\\/)',
      );
      expect(privateGovernanceRe.test(content), path).toBe(false);
      const privateFilesRe = new RegExp(
        'AGEN' + 'TS\\.md|opencode\\.json' + 'c|\\.open' + 'code|scri' + 'pts\\/',
      );
      expect(privateFilesRe.test(content), path).toBe(false);
      const hexes = content.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of hexes) {
        expect(isBlueDominantHex(hex), path + ' -> ' + hex).toBe(false);
      }
    }
  });

  it('keeps the rig modules deterministic (no Math.random) and single-voice', () => {
    for (const [path, content] of Object.entries(RAW_SOURCE)) {
      expect(content.includes('Math.' + 'random'), path).toBe(false);
      expect(content.includes('roastTier'), path).toBe(false);
      expect(content.includes('classroom'), path).toBe(false);
      expect(content.includes('unfiltered'), path).toBe(false);
    }
  });
});

/* ================================ 14 ==================================== */

describe('14. Exam Test DOM guard on the rendered rig surfaces', () => {
  const examSpringSvg = renderToString(
    createElement(OscillationSvg, {
      benchVariant: 'spring',
      examMode: true,
      eyeDeg: 0,
      stopwatchDisplayS: 0,
      stopwatchPhase: 'idle',
      oscCount: 0,
      spring: { loadG: 50, apparentPointerCm: 21.0 },
    }),
  );
  const guidedSpringSvg = renderToString(
    createElement(OscillationSvg, {
      benchVariant: 'spring',
      examMode: false,
      eyeDeg: 0,
      stopwatchDisplayS: 2.01,
      stopwatchPhase: 'frozen',
      oscCount: 10,
      spring: { loadG: 50, apparentPointerCm: 21.0 },
    }),
  );
  const examPendulumSvg = renderToString(
    createElement(OscillationSvg, {
      benchVariant: 'pendulum',
      examMode: true,
      eyeDeg: 0,
      stopwatchDisplayS: 0,
      stopwatchPhase: 'idle',
      oscCount: 0,
      pendulum: { lengthCm: 70, amplitudeDeg: 8, apparentLengthCm: 70 },
    }),
  );
  const examSpringForm = renderToString(
    createElement(ReadingForm, sampleFormProps(SPRING_PRESET, true)),
  );
  const examPendulumForm = renderToString(
    createElement(ReadingForm, sampleFormProps(PENDULUM_PRESET, true)),
  );
  const guidedSpringForm = renderToString(
    createElement(ReadingForm, sampleFormProps(SPRING_PRESET, false)),
  );

  it('renders the bench chrome ids and hides callouts in exam', () => {
    expect(examSpringSvg).toContain('data-osc-svg="true"');
    expect(examSpringSvg).toContain('id="osc-sp-pointer-scale"');
    expect(examSpringSvg).toContain('id="osc-stopwatch"');
    expect(examSpringSvg).toContain('id="osc-osc-counter"');
    expect(examSpringSvg).not.toContain('data-callout-tag');
    expect(guidedSpringSvg).toContain('data-callout-tag');
    expect(examPendulumSvg).toContain('id="osc-pd-bob"');
    expect(examPendulumSvg).toContain('id="osc-pd-protractor"');
    expect(examPendulumSvg).toContain('id="osc-pd-length-scale"');
    expect(examPendulumSvg).not.toContain('data-callout-tag');
    // Idle stopwatch reads 0.00 s and 0/10 before any run.
    expect(examSpringSvg).toContain('0.00 s');
    expect(examSpringSvg).toContain('0/10');
    expect(guidedSpringSvg).toContain('2.01 s');
    expect(guidedSpringSvg).toContain('10/10');
  });

  it('renders no expected-value text, reveal card or truth attribute on any surface', () => {
    for (const surface of [examSpringSvg, guidedSpringSvg, examPendulumSvg, examSpringForm, examPendulumForm, guidedSpringForm]) {
      expect(surface).not.toMatch(MALAYALAM_RE);
      expect(surface).not.toContain('data-correct');
      expect(surface).not.toContain('data-answer');
      expect(surface).not.toContain('data-osc-true');
      expect(surface).not.toContain('osc-reveal');
      expect(surface).not.toContain('osc-sp-reveal');
      expect(surface).not.toContain('osc-pd-reveal');
    }
    // The pendulum route never prints the examiner g badge or a g value.
    expect(examPendulumForm).not.toContain('osc-sp-g-badge');
    expect(examPendulumSvg).not.toContain('m/s²');
    // Exam forms are exam-neutral: fixed unit boxes render, guided preview helper does not.
    expect(examSpringForm).toContain('Enter each reading with its unit.');
    expect(examSpringForm).not.toContain('parsing previews appear here');
    expect(examSpringForm).toContain('id="osc-zero-input"');
    expect(examSpringForm).toContain('id="osc-zero-save-btn"');
    expect(examSpringForm).toContain('id="osc-verify-options"');
    expect(examSpringForm).toContain('id="osc-formula-checks"');
    expect(examSpringForm).toContain('id="osc-trial-chips"');
    expect(examSpringForm).toContain('id="osc-log-btn"');
    expect(examSpringForm).toContain('id="osc-results"');
    expect(examSpringForm).toContain('id="osc-viva"');
    expect(examSpringForm).toContain('id="osc-submit-btn"');
    expect(examSpringForm).toContain('min-h-11');
    expect(examPendulumForm).toContain('Effective length L');
    expect(examPendulumForm).toContain('T²');
    expect(examSpringForm).toContain('Time for 10 oscillations');
    // The spring results card carries the fixed examiner g badge in every mode.
    expect(examSpringForm).toContain('g = 9.8 m/s²');
    // The guided form keeps its parsing preview helper line.
    expect(guidedSpringForm).toContain('parsing previews appear here');
  });
});

/* ================================ 20 ==================================== */

describe('20. Exam viva worked-number guard', () => {
  const SWEEP = 1200;

  it('reproduces the pre-guard leak: colliding seeds could serve the worked prompt', () => {
    // Seed 76 seeds k = 49.0 N/m and, on the historic full-pool draw, sp-v2 (concludes 49 N/m).
    const springSeeds = [76, 85, 240];
    for (const seed of springSeeds) {
      expect(generateSpringSpec(seed, 'exam').k).toBe(SPRING_VIVA_WORKED_K_NM);
      // The guided / legacy full-pool draw (identical stream, no exclusion) IS the leak.
      expect(pickSpringViva(seed, 'learn').id).toBe('sp-v2');
      expect(pickSpringViva(seed, 'learn', SPRING_VIVA_WORKED_K_NM).id).toBe('sp-v2');
    }
    // Seed 11 seeds g = 9.80 m/s^2 and the full-pool draw lands on pd-v3 (concludes ~9.80).
    for (const seed of [11, 26]) {
      expect(generatePendulumSpec(seed, 'exam').g).toBe(PENDULUM_VIVA_WORKED_G_MPS2);
      expect(pickPendulumViva(seed, 'learn').id).toBe('pd-v3');
      expect(pickPendulumViva(seed, 'learn', PENDULUM_VIVA_WORKED_G_MPS2).id).toBe('pd-v3');
    }
  });

  it('guards the exam pick: the worked prompt never ships on a colliding seed', () => {
    for (const seed of [76, 85, 240]) {
      const k = generateSpringSpec(seed, 'exam').k;
      expect(pickSpringViva(seed, 'exam', k).id).not.toBe('sp-v2');
      // The derived-truth call path (no explicit truth argument) agrees with the bench spec.
      expect(pickSpringViva(seed, 'exam')).toEqual(pickSpringViva(seed, 'exam', k));
    }
    for (const seed of [11, 26]) {
      const g = generatePendulumSpec(seed, 'exam').g;
      expect(pickPendulumViva(seed, 'exam', g).id).not.toBe('pd-v3');
      expect(pickPendulumViva(seed, 'exam')).toEqual(pickPendulumViva(seed, 'exam', g));
    }
  });

  it('exclusion bands are the 1.0 N/m k band and the 0.20 m/s^2 g band', () => {
    expect(SPRING_VIVA_WORKED_K_NM).toBe(49);
    expect(SPRING_VIVA_SKIP_BAND_NM).toBe(1);
    expect(PENDULUM_VIVA_WORKED_G_MPS2).toBe(9.8);
    expect(PENDULUM_VIVA_SKIP_BAND_MPS2).toBe(0.2);
    expect(excludedSpringVivaId(49)).toBe('sp-v2');
    expect(excludedSpringVivaId(48)).toBe('sp-v2');
    expect(excludedSpringVivaId(50)).toBe('sp-v2');
    expect(excludedSpringVivaId(47.5)).toBeNull();
    expect(excludedSpringVivaId(50.5)).toBeNull();
    expect(excludedSpringVivaId(Number.NaN)).toBe('sp-v2');
    expect(excludedPendulumVivaId(9.8)).toBe('pd-v3');
    expect(excludedPendulumVivaId(9.6)).toBe('pd-v3');
    expect(excludedPendulumVivaId(10.0)).toBe('pd-v3');
    expect(excludedPendulumVivaId(9.59)).toBeNull();
    expect(excludedPendulumVivaId(10.01)).toBeNull();
    expect(excludedPendulumVivaId(Number.POSITIVE_INFINITY)).toBe('pd-v3');
  });

  it('sweeps every seed: exam pick never states a worked value inside the truth band', () => {
    let springBlocked = 0;
    let pendulumBlocked = 0;
    for (let seed = 1; seed <= SWEEP; seed += 1) {
      const springSpec = generateSpringSpec(seed, 'exam');
      const examSpring = pickSpringViva(seed, 'exam', springSpec.k);
      const inSpringBand =
        Math.abs(springSpec.k - SPRING_VIVA_WORKED_K_NM) <= SPRING_VIVA_SKIP_BAND_NM + 1e-9;
      if (inSpringBand) {
        springBlocked += 1;
        expect(examSpring.id, 'spring seed ' + seed).not.toBe('sp-v2');
      } else {
        // Non-colliding seeds keep the historic single full-pool draw, untouched.
        expect(examSpring, 'spring seed ' + seed).toEqual(pickSpringViva(seed, 'learn'));
      }
      // If the worked prompt does ship in exam, its conclusion is off the seeded truth band.
      if (examSpring.id === 'sp-v2') {
        expect(
          Math.abs(springSpec.k - SPRING_VIVA_WORKED_K_NM),
          'spring seed ' + seed,
        ).toBeGreaterThan(SPRING_VIVA_SKIP_BAND_NM);
      }

      const pendSpec = generatePendulumSpec(seed, 'exam');
      const examPend = pickPendulumViva(seed, 'exam', pendSpec.g);
      const inPendBand =
        Math.abs(pendSpec.g - PENDULUM_VIVA_WORKED_G_MPS2) <= PENDULUM_VIVA_SKIP_BAND_MPS2 + 1e-9;
      if (inPendBand) {
        pendulumBlocked += 1;
        expect(examPend.id, 'pendulum seed ' + seed).not.toBe('pd-v3');
      } else {
        expect(examPend, 'pendulum seed ' + seed).toEqual(pickPendulumViva(seed, 'learn'));
      }
      if (examPend.id === 'pd-v3') {
        expect(
          Math.abs(pendSpec.g - PENDULUM_VIVA_WORKED_G_MPS2),
          'pendulum seed ' + seed,
        ).toBeGreaterThan(PENDULUM_VIVA_SKIP_BAND_MPS2);
      }
    }
    // Both bands were genuinely exercised by the sweep (not vacuous).
    expect(springBlocked).toBeGreaterThan(50);
    expect(pendulumBlocked).toBeGreaterThan(50);
  });

  it('preserves coverage: method prompts always reachable, worked prompt reachable off-band', () => {
    const springMethodIds = new Set(['sp-v1', 'sp-v3', 'sp-v4']);
    const pendMethodIds = new Set(['pd-v1', 'pd-v2', 'pd-v4']);
    const examSpringSeen = new Set<string>();
    const examPendSeen = new Set<string>();
    const guidedSeen = new Set<string>();
    let springOffBand = 0;
    let pendOffBand = 0;
    for (let seed = 1; seed <= 400; seed += 1) {
      const springSpec = generateSpringSpec(seed, 'exam');
      const examSpring = pickSpringViva(seed, 'exam', springSpec.k);
      const pendSpec = generatePendulumSpec(seed, 'exam');
      const examPend = pickPendulumViva(seed, 'exam', pendSpec.g);
      examSpringSeen.add(examSpring.id);
      examPendSeen.add(examPend.id);
      const springInBand =
        Math.abs(springSpec.k - SPRING_VIVA_WORKED_K_NM) <= SPRING_VIVA_SKIP_BAND_NM + 1e-9;
      const pendInBand =
        Math.abs(pendSpec.g - PENDULUM_VIVA_WORKED_G_MPS2) <= PENDULUM_VIVA_SKIP_BAND_MPS2 + 1e-9;
      if (springInBand) {
        expect(springMethodIds.has(examSpring.id), 'spring seed ' + seed).toBe(true);
      } else {
        springOffBand += 1;
      }
      if (pendInBand) {
        expect(pendMethodIds.has(examPend.id), 'pendulum seed ' + seed).toBe(true);
      } else {
        pendOffBand += 1;
      }
      guidedSeen.add(pickSpringViva(seed, 'learn').id);
      guidedSeen.add(pickPendulumViva(seed, 'learn').id);
    }
    for (const id of springMethodIds) expect(examSpringSeen.has(id), id).toBe(true);
    for (const id of pendMethodIds) expect(examPendSeen.has(id), id).toBe(true);
    // sp-v2 remains reachable in exam on non-colliding seeds.
    expect(examSpringSeen.has('sp-v2')).toBe(true);
    expect(springOffBand).toBeGreaterThan(0);
    // Every seeded g lies in [9.70, 9.90], i.e. always within the 0.20 m/s^2 skip band around
    // the 9.80 worked value — so the band-driven guard withholds pd-v3 on every exam seed.
    // That is exactly the exam-honesty outcome: 9.80 sits inside the ±2% g pass cell of every
    // seeded truth. No seed is off-band, so pd-v3 never appears in exam today.
    expect(pendOffBand).toBe(0);
    expect(examPendSeen.has('pd-v3')).toBe(false);
    for (let seed = 1; seed <= 400; seed += 1) {
      const g = generatePendulumSpec(seed, 'exam').g;
      expect(PEND_G_MIN_CENTI / 100).toBeLessThanOrEqual(g);
      expect(g).toBeLessThanOrEqual(PEND_G_MAX_CENTI / 100);
      expect(
        Math.abs(g - PENDULUM_VIVA_WORKED_G_MPS2),
        'g seed ' + seed,
      ).toBeLessThanOrEqual(PENDULUM_VIVA_SKIP_BAND_MPS2 + 1e-9);
    }
    // ... and always reachable in guided mode (full pool, untouched).
    expect(guidedSeen.has('sp-v2')).toBe(true);
    expect(guidedSeen.has('pd-v3')).toBe(true);
  });

  it('keeps the guard band-driven: an off-band truth re-admits both worked prompts in exam', () => {
    // Not a hard-deleted prompt: with a truth clearly outside the band (a future wider seed
    // range, or a custom bench truth) the full 4-prompt pool comes back in exam.
    const examSpringIds = new Set<string>();
    const examPendIds = new Set<string>();
    for (let seed = 1; seed <= 200; seed += 1) {
      const spring = pickSpringViva(seed, 'exam', 55);
      const pend = pickPendulumViva(seed, 'exam', 9.0);
      examSpringIds.add(spring.id);
      examPendIds.add(pend.id);
      expect(spring).toEqual(pickSpringViva(seed, 'learn'));
      expect(pend).toEqual(pickPendulumViva(seed, 'learn'));
    }
    expect(examSpringIds.has('sp-v2')).toBe(true);
    expect(examPendIds.has('pd-v3')).toBe(true);
    expect(examSpringIds.size).toBe(4);
    expect(examPendIds.size).toBe(4);
  });

  it('leaves guided and auto-demo picks pinned to the historic full-pool draw', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const guidedSpring = pickSpringViva(seed);
      const learnSpring = pickSpringViva(seed, 'learn');
      const demoSpring = pickSpringViva(seed, 'auto-demo');
      expect(guidedSpring).toEqual(learnSpring);
      expect(demoSpring).toEqual(learnSpring);
      // Guided ignores the truth argument entirely (benchmark truth shown by design).
      expect(pickSpringViva(seed, 'learn', 49)).toEqual(learnSpring);
      expect(pickSpringViva(seed, 'auto-demo', 49)).toEqual(learnSpring);

      const guidedPend = pickPendulumViva(seed);
      const learnPend = pickPendulumViva(seed, 'learn');
      const demoPend = pickPendulumViva(seed, 'auto-demo');
      expect(guidedPend).toEqual(learnPend);
      expect(demoPend).toEqual(learnPend);
      expect(pickPendulumViva(seed, 'learn', 9.8)).toEqual(learnPend);
      expect(pickPendulumViva(seed, 'auto-demo', 9.8)).toEqual(learnPend);
    }
    // The full 4-prompt pool stays intact in guided mode: every prompt id is reachable.
    const guidedSpringIds = new Set<string>();
    const guidedPendIds = new Set<string>();
    for (let seed = 1; seed <= 120; seed += 1) {
      guidedSpringIds.add(pickSpringViva(seed).id);
      guidedPendIds.add(pickPendulumViva(seed).id);
    }
    expect([...guidedSpringIds].sort()).toEqual(SPRING_VIVA_POOL.map((p) => p.id).sort());
    expect([...guidedPendIds].sort()).toEqual(PENDULUM_VIVA_POOL.map((p) => p.id).sort());
  });

  it('replays deterministically for both pickers across modes and truths', () => {
    for (const seed of [1, 11, 42, 76, 999, 77777]) {
      for (const pick of [pickSpringViva, pickPendulumViva]) {
        const a = pick(seed, 'exam');
        const b = pick(seed, 'exam');
        expect(a).toEqual(b);
        const c = pick(seed, 'exam', 49);
        const d = pick(seed, 'exam', 49);
        expect(c).toEqual(d);
        expect(pick(seed, 'learn')).toEqual(pick(seed, 'learn'));
      }
    }
  });
});
