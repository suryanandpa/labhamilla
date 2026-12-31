import { describe, expect, it } from 'vitest';
import catalogJson from '@data/syllabus/physics/catalog.json';
import indexJson from '@/data/syllabusIndex.data.json';
import { hasApparatus } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import {
  CCL_ARRANGEMENT_IDS,
  CCL_ORDER_XOR,
  CCL_VIVA_POOL,
  CCL_VIVA_XOR,
  CL_ARRANGEMENT_IDS,
  CL_ORDER_XOR,
  CL_VIVA_POOL,
  CL_VIVA_XOR,
  LEARN_CONCAVE,
  LEARN_CONVEX,
  LEARN_LIQUID,
  LEARN_MIRROR,
  LEARN_PRISM,
  LL_ARRANGEMENT_IDS,
  LL_ORDER_XOR,
  LL_VIVA_POOL,
  LL_VIVA_XOR,
  MIR_ARRANGEMENT_IDS,
  MIR_ORDER_XOR,
  MIR_VIVA_POOL,
  MIR_VIVA_XOR,
  OB_EYE_MAX_DEG,
  OB_EYE_TEST_MIN_DEG,
  OB_INDEX_LC_CM,
  OB_MIRROR_CM,
  OB_PARALLAX_TOL_MM,
  OB_PARALLAX_XOR,
  OB_RAIL_CM,
  OB_STAND_CM,
  OB_STEP_CM,
  OB_ZERO_XOR,
  PR_ARRANGEMENT_IDS,
  PR_ORDER_XOR,
  PR_VIVA_POOL,
  PR_VIVA_XOR,
  PRISM_A_DEG,
  PRISM_DMIN_TOL_DEG,
  PRISM_D_TOL_DEG,
  PRISM_I_BASE_MAX_DEG,
  PRISM_I_BASE_MIN_DEG,
  PRISM_I_DIAL_MAX_DEG,
  PRISM_I_DIAL_MIN_DEG,
  PRISM_I_STEP_CHOICES,
  PRISM_I_TOL_DEG,
  PRISM_LC_DEG,
  PRISM_MU_MAX_THOUSANDTHS,
  PRISM_MU_MIN_THOUSANDTHS,
  PRISM_PARK_MAX_DEG,
  PRISM_PARK_MIN_DEG,
  PRISM_PARK_TOL_DEG,
  PRISM_SIGHT_CAP_DEG,
  TRIAL_COUNT,
  absF2FromCombination,
  cclArrangementOrder,
  clampEyeDeg,
  clampPrismIncidenceDeg,
  clampPrismParkDeg,
  clampRailCm,
  clArrangementOrder,
  combinationFocalCm,
  computeIndexCorrectionCm,
  computeProtractorZeroDeg,
  f2SignedFromCombination,
  focalFromReadingsCm,
  generateConcaveSpec,
  generateConvexSpec,
  generateLiquidSpec,
  generateMirrorSpec,
  generatePrismSpec,
  gradeConcaveAttempt,
  gradeConvexAttempt,
  gradeLiquidAttempt,
  gradeMirrorAttempt,
  gradePrismAttempt,
  initialEyeOffsetDeg,
  liquidRefractiveIndex,
  listOpticalBenchHexes,
  llArrangementOrder,
  mirArrangementOrder,
  obParallaxGapMm,
  parseDegreeInput,
  parseDimensionlessInput,
  parseIndexInput,
  parseReadingInUnit,
  parseReciprocalCmInput,
  pickConcaveViva,
  pickConvexViva,
  pickLiquidViva,
  pickMirrorViva,
  pickPrismViva,
  prArrangementOrder,
  prismMinDeviationDeg,
  prismMinIncidenceDeg,
  prismRefractiveIndex,
  prismSightingGapDeg,
  prismTrace,
  realImageDistanceCm,
  type ConcaveAttemptInput,
  type ConcaveAttemptRow,
  type ConcaveSpec,
  type ConvexAttemptInput,
  type ConvexAttemptRow,
  type ConvexSpec,
  type LiquidAttemptInput,
  type LiquidAttemptRow,
  type LiquidSpec,
  type MirrorAttemptInput,
  type MirrorAttemptRow,
  type MirrorSpec,
  type ObRowTruth,
  type PrismAttemptInput,
  type PrismAttemptRow,
  type PrismRowTruth,
  type PrismSpec,
} from '../engine';
import {
  CONCAVE_COACH_STEPS,
  CONCAVE_DEMO_FRAMES,
  CONVEX_COACH_STEPS,
  CONVEX_DEMO_FRAMES,
  LIQUID_COACH_STEPS,
  LIQUID_DEMO_FRAMES,
  MIRROR_COACH_STEPS,
  MIRROR_DEMO_FRAMES,
  PRISM_COACH_STEPS,
  PRISM_DEMO_FRAMES,
  type OpticalBenchDemoFrame,
} from '../opticalBenchCoachSteps';
import {
  CONCAVE_PRESET,
  CONVEX_PRESET,
  LIQUID_PRESET,
  MIRROR_PRESET,
  OB_PALETTE_HEXES,
  OPTICAL_BENCH_PRESETS,
  PRISM_PRESET,
  PRISM_ZERO_INPUT,
  buildSupplyBadges,
  getOpticalBenchPreset,
  listOpticalBenchPresetHexes,
} from '../opticalBenchPresets';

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
  }>;
  graphSchema: {
    xKey: string;
    yKey: string;
    title: string;
    xLabel: string;
    yLabel: string;
    curveType: string;
    analysisHint: string;
  } | null;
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

/** Raw source text of every optical-bench module (no node:fs needed). */
const RAW_SOURCE = import.meta.glob('../*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function rewriteCmV3(value: number): string {
  return round1(value).toFixed(1) + ' cm';
}

function itemEarned(
  result: { breakdown: { items: Array<{ id: string; earned: number }> } },
  id: string,
): number {
  return result.breakdown.items.find((item) => item.id === id)?.earned ?? -1;
}

/* ------------------------------ Convex helpers ---------------------------- */

function convexTruths(spec: ConvexSpec): ObRowTruth[] {
  return spec.chips.map((chip) => ({
    uCm: chip.uCm,
    vCm: chip.vCm,
    imageParkCm: round1(chip.vCm),
  }));
}

function perfectConvexRows(spec: ConvexSpec): ConvexAttemptRow[] {
  return spec.chips.map((chip) => {
    const vTyped = round1(chip.vCm);
    return {
      trialSlot: chip.chip,
      uRaw: chip.uCm.toFixed(1) + ' cm',
      vRaw: vTyped.toFixed(1) + ' cm',
      invURaw: (1 / chip.uCm).toFixed(4),
      invVRaw: (1 / vTyped).toFixed(4),
    };
  });
}

function convexInterceptFromRows(rows: readonly ConvexAttemptRow[]): number {
  const pts = rows.map((row) => ({
    x: parseReciprocalCmInput(row.invURaw) ?? 0,
    y: parseReciprocalCmInput(row.invVRaw) ?? 0,
  }));
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
  }
  const mx = sx / pts.length;
  const my = sy / pts.length;
  let sxx = 0;
  let sxy = 0;
  for (const p of pts) {
    sxx += (p.x - mx) * (p.x - mx);
    sxy += (p.x - mx) * (p.y - my);
  }
  const slope = sxy / sxx;
  return my - slope * mx;
}

function perfectConvexMagnification(spec: ConvexSpec): number {
  const chip = spec.chips[0];
  return round1(chip.vCm) / chip.uCm;
}

function perfectConvexInput(spec: ConvexSpec = LEARN_CONVEX): ConvexAttemptInput {
  const rows = perfectConvexRows(spec);
  const intercept = convexInterceptFromRows(rows);
  const graphF = intercept > 0 ? 1 / intercept : spec.fCm;
  return {
    spec,
    trueIndexCorrectionCm: 0,
    formulaFlags: {
      inverseLens: true,
      focalMagnitude: true,
      magnificationFormula: true,
      invGraphIntercept: true,
      noParallaxPrinciple: true,
    },
    arrangementVerified: true,
    enteredIndexCorrectionCm: 0,
    rows,
    truths: convexTruths(spec),
    meanF: spec.fCm.toFixed(2) + ' cm',
    graphF: graphF.toFixed(2) + ' cm',
    magnification: perfectConvexMagnification(spec).toFixed(2),
    vivaCorrect: true,
  };
}

function emptyConvexInput(spec: ConvexSpec = LEARN_CONVEX): ConvexAttemptInput {
  return {
    spec,
    trueIndexCorrectionCm: 0,
    formulaFlags: {
      inverseLens: false,
      focalMagnitude: false,
      magnificationFormula: false,
      invGraphIntercept: false,
      noParallaxPrinciple: false,
    },
    arrangementVerified: false,
    enteredIndexCorrectionCm: null,
    rows: [],
    truths: [],
    meanF: '',
    graphF: '',
    magnification: '',
    vivaCorrect: false,
  };
}

/* ------------------------------ Mirror helpers ---------------------------- */

function mirrorTruths(spec: MirrorSpec): ObRowTruth[] {
  return spec.chips.map((chip) => ({
    uCm: chip.uCm,
    vCm: chip.vCm,
    imageParkCm: round1(chip.vCm),
  }));
}

function perfectMirrorRows(spec: MirrorSpec): MirrorAttemptRow[] {
  return spec.chips.map((chip) => {
    const vTyped = round1(chip.vCm);
    const fTyped = focalFromReadingsCm(chip.uCm, vTyped);
    return {
      trialSlot: chip.chip,
      uRaw: chip.uCm.toFixed(1) + ' cm',
      vRaw: vTyped.toFixed(1) + ' cm',
      focalRaw: fTyped.toFixed(1) + ' cm',
    };
  });
}

function mirrorOwnCrossingF(rows: readonly MirrorAttemptRow[]): number {
  let sum = 0;
  let count = 0;
  for (const row of rows) {
    const u = parseReadingInUnit(row.uRaw, 'cm');
    const v = parseReadingInUnit(row.vRaw, 'cm');
    if (u !== null && v !== null) {
      const f = focalFromReadingsCm(u, v);
      if (f > 0) {
        sum += f;
        count += 1;
      }
    }
  }
  return count > 0 ? sum / count : 0;
}

function perfectMirrorInput(spec: MirrorSpec = LEARN_MIRROR): MirrorAttemptInput {
  const rows = perfectMirrorRows(spec);
  return {
    spec,
    trueIndexCorrectionCm: 0,
    formulaFlags: {
      mirrorFormula: true,
      focalMagnitude: true,
      distantObject: true,
      crossing2f: true,
      noParallaxPrinciple: true,
    },
    arrangementVerified: true,
    enteredIndexCorrectionCm: 0,
    rows,
    truths: mirrorTruths(spec),
    meanF: spec.fCm.toFixed(2) + ' cm',
    graphF: mirrorOwnCrossingF(rows).toFixed(2) + ' cm',
    vivaCorrect: true,
  };
}

function emptyMirrorInput(spec: MirrorSpec = LEARN_MIRROR): MirrorAttemptInput {
  return {
    spec,
    trueIndexCorrectionCm: 0,
    formulaFlags: {
      mirrorFormula: false,
      focalMagnitude: false,
      distantObject: false,
      crossing2f: false,
      noParallaxPrinciple: false,
    },
    arrangementVerified: false,
    enteredIndexCorrectionCm: null,
    rows: [],
    truths: [],
    meanF: '',
    graphF: '',
    vivaCorrect: false,
  };
}

/* ---------------------------- Combination helpers ------------------------- */

interface CombinationRowCells {
  row: ConcaveAttemptRow;
  f2Cell: number;
  nCell: number;
}

function combinationCells(spec: ConcaveSpec | LiquidSpec): CombinationRowCells[] {
  return spec.chips.map((chip) => {
    const uTyped = round1(chip.uCm);
    const vTyped = round1(chip.vCm);
    const ownF = focalFromReadingsCm(uTyped, vTyped);
    const f2Cell = f2SignedFromCombination(spec.f1Cm, ownF);
    const f2Typed = Number(f2Cell.toFixed(1));
    const R = 'RCm' in spec ? spec.RCm : 0;
    const nCell = R > 0 ? liquidRefractiveIndex(R, Math.abs(f2Typed)) : 0;
    return {
      row: {
        trialSlot: chip.chip,
        f1Raw: spec.f1Cm.toFixed(1) + ' cm',
        FRaw: rewriteCmV3(ownF),
        f2Raw: f2Typed.toFixed(1) + ' cm',
      },
      f2Cell: f2Typed,
      nCell,
    };
  });
}

function comboTruths(spec: ConcaveSpec | LiquidSpec): ObRowTruth[] {
  return spec.chips.map((chip) => ({
    uCm: chip.uCm,
    vCm: chip.vCm,
    imageParkCm: round1(chip.vCm),
  }));
}

function perfectConcaveInput(spec: ConcaveSpec = LEARN_CONCAVE): ConcaveAttemptInput {
  const cells = combinationCells(spec);
  return {
    spec,
    trueIndexCorrectionCm: 0,
    formulaFlags: {
      contactPower: true,
      f2Formula: true,
      outOfContact: true,
      convexAid: true,
      noParallaxPrinciple: true,
    },
    arrangementVerified: true,
    enteredIndexCorrectionCm: 0,
    rows: cells.map((c) => c.row),
    truths: comboTruths(spec),
    meanF2: spec.f2SignedCm.toFixed(1) + ' cm',
    meanF: spec.FCm.toFixed(2) + ' cm',
    vivaCorrect: true,
  };
}

function emptyConcaveInput(spec: ConcaveSpec = LEARN_CONCAVE): ConcaveAttemptInput {
  return {
    spec,
    trueIndexCorrectionCm: 0,
    formulaFlags: {
      contactPower: false,
      f2Formula: false,
      outOfContact: false,
      convexAid: false,
      noParallaxPrinciple: false,
    },
    arrangementVerified: false,
    enteredIndexCorrectionCm: null,
    rows: [],
    truths: [],
    meanF2: '',
    meanF: '',
    vivaCorrect: false,
  };
}

function perfectLiquidInput(spec: LiquidSpec = LEARN_LIQUID): LiquidAttemptInput {
  const cells = combinationCells(spec);
  const rows: LiquidAttemptRow[] = cells.map((c) => ({
    ...c.row,
    nRaw: c.nCell.toFixed(3),
  }));
  const meanAbsF2 =
    cells.reduce((sum, c) => sum + Math.abs(c.f2Cell), 0) / Math.max(1, cells.length);
  const ownN = liquidRefractiveIndex(spec.RCm, meanAbsF2);
  return {
    spec,
    trueIndexCorrectionCm: 0,
    formulaFlags: {
      contactPower: true,
      f2Formula: true,
      refractiveIndex: true,
      planoConcave: true,
      autoCollimation: true,
    },
    arrangementVerified: true,
    enteredIndexCorrectionCm: 0,
    rows,
    truths: comboTruths(spec),
    meanF: spec.FCm.toFixed(2) + ' cm',
    meanF2: spec.f2SignedCm.toFixed(1) + ' cm',
    n: ownN.toFixed(3),
    vivaCorrect: true,
  };
}

function emptyLiquidInput(spec: LiquidSpec = LEARN_LIQUID): LiquidAttemptInput {
  return {
    spec,
    trueIndexCorrectionCm: 0,
    formulaFlags: {
      contactPower: false,
      f2Formula: false,
      refractiveIndex: false,
      planoConcave: false,
      autoCollimation: false,
    },
    arrangementVerified: false,
    enteredIndexCorrectionCm: null,
    rows: [],
    truths: [],
    meanF: '',
    meanF2: '',
    n: '',
    vivaCorrect: false,
  };
}

/* ------------------------------- Prism helpers ---------------------------- */

function prismTruths(spec: PrismSpec): PrismRowTruth[] {
  return spec.chips.map((chip) => ({
    iDeg: chip.iDeg,
    i2Deg: chip.i2Deg,
    parkDeg: Math.round(chip.i2Deg),
    dDeg: chip.dDeg,
  }));
}

function perfectPrismRows(spec: PrismSpec): PrismAttemptRow[] {
  return spec.chips.map((chip) => ({
    trialSlot: chip.chip,
    iRaw: chip.iDeg + '°',
    dRaw: Math.round(chip.dDeg) + '°',
  }));
}

function perfectPrismInput(spec: PrismSpec = LEARN_PRISM): PrismAttemptInput {
  return {
    spec,
    trueZeroCorrectionDeg: 0,
    formulaFlags: {
      angleSum: true,
      deviationSum: true,
      refractiveIndex: true,
      minDeviationSymmetry: true,
      uCurvePrinciple: true,
    },
    arrangementVerified: true,
    enteredZeroCorrectionDeg: 0,
    rows: perfectPrismRows(spec),
    truths: prismTruths(spec),
    dMin: String(Math.round(spec.dMinDeg)),
    n: spec.mu.toFixed(3),
    vivaCorrect: true,
  };
}

function emptyPrismInput(spec: PrismSpec = LEARN_PRISM): PrismAttemptInput {
  return {
    spec,
    trueZeroCorrectionDeg: 0,
    formulaFlags: {
      angleSum: false,
      deviationSum: false,
      refractiveIndex: false,
      minDeviationSymmetry: false,
      uCurvePrinciple: false,
    },
    arrangementVerified: false,
    enteredZeroCorrectionDeg: null,
    rows: [],
    truths: [],
    dMin: '',
    n: '',
    vivaCorrect: false,
  };
}

/* ================================ 1 ===================================== */

describe('1. Optical-bench constants', () => {
  it('locks the shared 150 cm rail bench constants', () => {
    expect(OB_RAIL_CM).toBe(150);
    expect(OB_STAND_CM).toBe(70);
    expect(OB_MIRROR_CM).toBe(140);
    expect(OB_STEP_CM).toBe(0.1);
    expect(OB_EYE_MAX_DEG).toBe(20);
    expect(OB_EYE_TEST_MIN_DEG).toBe(5);
    expect(OB_PARALLAX_TOL_MM).toBe(0.5);
    expect(OB_INDEX_LC_CM).toBe(0.1);
    expect(TRIAL_COUNT).toBe(6);
  });

  it('keeps all twelve XOR salts distinct and 32-bit', () => {
    const salts = [
      OB_ZERO_XOR,
      OB_PARALLAX_XOR,
      CL_VIVA_XOR,
      CL_ORDER_XOR,
      MIR_VIVA_XOR,
      MIR_ORDER_XOR,
      CCL_VIVA_XOR,
      CCL_ORDER_XOR,
      LL_VIVA_XOR,
      LL_ORDER_XOR,
      PR_VIVA_XOR,
      PR_ORDER_XOR,
    ];
    expect(new Set(salts).size).toBe(12);
    for (const salt of salts) {
      expect(Number.isInteger(salt)).toBe(true);
      expect(salt).toBeGreaterThan(0);
      expect(salt).toBeLessThanOrEqual(0xffffffff);
    }
  });
});

/* ================================ 2 ===================================== */

describe('2. Bench math', () => {
  it('computes real image distances v = u f/(u - f) and rejects virtual geometry', () => {
    expect(realImageDistanceCm(30, 20)).toBe(60);
    expect(realImageDistanceCm(70, 20)).toBe(28);
    expect(realImageDistanceCm(45, 20)).toBe(36);
    expect(realImageDistanceCm(60, 20)).toBe(30);
    expect(realImageDistanceCm(40, 20)).toBe(40);
    expect(realImageDistanceCm(20, 20)).toBe(0);
    expect(realImageDistanceCm(10, 20)).toBe(0);
    expect(realImageDistanceCm(0, 20)).toBe(0);
    expect(realImageDistanceCm(Number.NaN, 20)).toBe(0);
    expect(realImageDistanceCm(30, 0)).toBe(0);
  });

  it('recovers f = u v/(u + v) from every guided conjugate pair', () => {
    for (const chip of LEARN_CONVEX.chips) {
      expect(focalFromReadingsCm(chip.uCm, chip.vCm)).toBeCloseTo(20, 9);
    }
    for (const chip of LEARN_MIRROR.chips) {
      expect(focalFromReadingsCm(chip.uCm, chip.vCm)).toBeCloseTo(15, 9);
    }
    // 35 x 26.25 / 61.25 = 15.0 exactly on the 0.1 grid
    expect(focalFromReadingsCm(35, 26.25)).toBe(15);
    expect(focalFromReadingsCm(0, 30)).toBe(0);
    expect(focalFromReadingsCm(30, 0)).toBe(0);
    expect(focalFromReadingsCm(Number.POSITIVE_INFINITY, 30)).toBe(0);
  });

  it('handles the contact combination and liquid-lens formulas with signs', () => {
    expect(combinationFocalCm(20, -60)).toBe(30);
    expect(f2SignedFromCombination(20, 30)).toBe(-60);
    expect(absF2FromCombination(20, 30)).toBe(60);
    expect(liquidRefractiveIndex(18, 60)).toBeCloseTo(1.3, 12);
    expect(combinationFocalCm(20, -20)).toBe(0);
    expect(combinationFocalCm(20, -10)).toBe(0);
    expect(combinationFocalCm(0, -60)).toBe(0);
    expect(f2SignedFromCombination(20, 20)).toBe(0);
    expect(f2SignedFromCombination(0, 30)).toBe(0);
    expect(absF2FromCombination(30, 30)).toBe(0);
    expect(absF2FromCombination(30, 20)).toBe(0);
    expect(liquidRefractiveIndex(0, 60)).toBe(0);
    expect(liquidRefractiveIndex(18, 0)).toBe(0);
    expect(liquidRefractiveIndex(Number.NaN, 60)).toBe(0);
  });

  it('snaps rail positions onto the 0.1 cm grid inside the domain', () => {
    expect(clampRailCm(42.04, 0, 70)).toBe(42);
    expect(clampRailCm(42.06, 0, 70)).toBe(42.1);
    expect(clampRailCm(999, 0, 150)).toBe(150);
    expect(clampRailCm(-5, 0, 70)).toBe(0);
    expect(clampRailCm(Number.NaN, 70, 150)).toBe(70);
    expect(clampRailCm(72, 70, 70)).toBe(70);
  });

  it('computes the relative parallax shift: zero at eye 0, sign-flips, grows with eye level', () => {
    expect(obParallaxGapMm(70, 70, 15)).toBe(0);
    expect(obParallaxGapMm(71, 70, 0)).toBe(0);
    expect(obParallaxGapMm(71, 70, 15)).toBeGreaterThan(0);
    expect(obParallaxGapMm(69, 70, 15)).toBeLessThan(0);
    expect(Math.abs(obParallaxGapMm(71, 70, 20))).toBeGreaterThan(
      Math.abs(obParallaxGapMm(71, 70, 10)),
    );
    expect(Math.abs(obParallaxGapMm(71, 70, 10))).toBeGreaterThan(0);
    expect(obParallaxGapMm(71, 70, -20)).toBe(obParallaxGapMm(71, 70, 20));
    // far-off park is capped like a needle stop
    expect(Math.abs(obParallaxGapMm(70 + 60, 70, 20))).toBeLessThanOrEqual(24);
    expect(obParallaxGapMm(Number.NaN, 70, 15)).toBe(0);
    expect(obParallaxGapMm(71, Number.NaN, 15)).toBe(0);
    expect(obParallaxGapMm(71, 70, Number.NaN)).toBe(0);
    expect(Number.isNaN(obParallaxGapMm(70.1, 70, 20))).toBe(false);
  });
});

/* ================================ 3 ===================================== */

describe('3. Convex lens seeding & bounds', () => {
  it('is deterministic per seed and varies across seeds', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateConvexSpec(seed, 'exam')).toEqual(generateConvexSpec(seed, 'exam'));
    }
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      seen.add(JSON.stringify(generateConvexSpec(seed, 'exam')));
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(generateConvexSpec(5, 'learn')).toEqual(LEARN_CONVEX);
    expect(generateConvexSpec(5, 'auto-demo')).toEqual(LEARN_CONVEX);
  });

  it('locks the guided convex benchmark to the exact conjugate pairs', () => {
    expect(LEARN_CONVEX.fCm).toBe(20);
    expect(LEARN_CONVEX.chips).toEqual([
      { chip: 1, uCm: 28, vCm: 70 },
      { chip: 2, uCm: 30, vCm: 60 },
      { chip: 3, uCm: 40, vCm: 40 },
      { chip: 4, uCm: 45, vCm: 36 },
      { chip: 5, uCm: 60, vCm: 30 },
      { chip: 6, uCm: 70, vCm: 28 },
    ]);
  });

  it('keeps every exam seed inside the proven bounds over 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateConvexSpec(seed, 'exam');
      expect(spec.fCm).toBeGreaterThanOrEqual(15);
      expect(spec.fCm).toBeLessThanOrEqual(25);
      expect(Number.isFinite(spec.fCm)).toBe(true);
      expect(spec.chips).toHaveLength(TRIAL_COUNT);
      let prevU = 0;
      let step = 0;
      spec.chips.forEach((chip, index) => {
        expect(chip.chip).toBe(index + 1);
        expect(chip.uCm).toBeGreaterThan(spec.fCm + 14);
        expect(chip.uCm).toBeLessThanOrEqual(68 + 1e-9);
        expect(chip.vCm).toBeGreaterThan(spec.fCm);
        expect(chip.vCm).toBeLessThanOrEqual(66.7 + 1e-9);
        expect(Math.abs(round1(chip.vCm) - chip.vCm)).toBeLessThanOrEqual(0.05 + 1e-9);
        expect(70 - chip.uCm).toBeGreaterThanOrEqual(2 - 1e-9);
        expect(70 + chip.vCm).toBeLessThanOrEqual(136.7 + 0.01);
        expect(Number.isFinite(chip.uCm)).toBe(true);
        expect(Number.isFinite(chip.vCm)).toBe(true);
        if (index > 0) {
          const delta = round1(chip.uCm - prevU);
          if (index === 1) step = delta;
          expect(delta).toBe(step);
          expect([3, 5]).toContain(delta);
        }
        prevU = chip.uCm;
      });
    }
  });
});

/* ================================ 4 ===================================== */

describe('4. Concave mirror seeding & bounds', () => {
  it('is deterministic per seed and varies across seeds', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateMirrorSpec(seed, 'exam')).toEqual(generateMirrorSpec(seed, 'exam'));
    }
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      seen.add(JSON.stringify(generateMirrorSpec(seed, 'exam')));
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(generateMirrorSpec(5, 'learn')).toEqual(LEARN_MIRROR);
  });

  it('locks the guided mirror benchmark with chip 2 at the 2f crossing', () => {
    expect(LEARN_MIRROR.fCm).toBe(15);
    expect(LEARN_MIRROR.chips[1]).toEqual({ chip: 2, uCm: 30, vCm: 30 });
    expect(LEARN_MIRROR.chips).toEqual([
      { chip: 1, uCm: 25, vCm: 37.5 },
      { chip: 2, uCm: 30, vCm: 30 },
      { chip: 3, uCm: 35, vCm: 26.25 },
      { chip: 4, uCm: 40, vCm: 24 },
      { chip: 5, uCm: 45, vCm: 22.5 },
      { chip: 6, uCm: 60, vCm: 20 },
    ]);
  });

  it('keeps every mirror exam seed inside the proven bounds over 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateMirrorSpec(seed, 'exam');
      expect(spec.fCm).toBeGreaterThanOrEqual(12);
      expect(spec.fCm).toBeLessThanOrEqual(22);
      expect(spec.chips).toHaveLength(TRIAL_COUNT);
      let prevU = 0;
      let step = 0;
      spec.chips.forEach((chip, index) => {
        expect(chip.chip).toBe(index + 1);
        expect(chip.uCm).toBeGreaterThan(spec.fCm + 14);
        expect(chip.uCm).toBeLessThanOrEqual(68 + 1e-9);
        expect(chip.vCm).toBeGreaterThan(spec.fCm);
        expect(chip.vCm).toBeLessThanOrEqual(54.3 + 1e-9);
        expect(Math.abs(round1(chip.vCm) - chip.vCm)).toBeLessThanOrEqual(0.05 + 1e-9);
        expect(140 - chip.uCm).toBeGreaterThanOrEqual(72 - 1e-9);
        expect(140 - chip.vCm).toBeGreaterThanOrEqual(85.7 - 0.01);
        expect(Number.isFinite(chip.uCm)).toBe(true);
        expect(Number.isFinite(chip.vCm)).toBe(true);
        if (index > 0) {
          const delta = round1(chip.uCm - prevU);
          if (index === 1) step = delta;
          expect(delta).toBe(step);
          expect([3, 5]).toContain(delta);
        }
        prevU = chip.uCm;
      });
    }
  });
});

/* ================================ 5 ===================================== */

describe('5. Concave lens & liquid lens seeding & bounds', () => {
  it('locks the guided combination benchmarks', () => {
    expect(LEARN_CONCAVE.f1Cm).toBe(20);
    expect(LEARN_CONCAVE.f2SignedCm).toBe(-60);
    expect(LEARN_CONCAVE.FCm).toBe(30);
    for (const chip of LEARN_CONCAVE.chips) {
      expect(focalFromReadingsCm(chip.uCm, chip.vCm)).toBe(30);
    }
    expect(LEARN_CONCAVE.chips.map((c) => c.uCm)).toEqual([50, 52.5, 54, 55, 60, 70]);
    expect(LEARN_LIQUID.f1Cm).toBe(20);
    expect(LEARN_LIQUID.RCm).toBe(18);
    expect(LEARN_LIQUID.f2SignedCm).toBe(-60);
    expect(LEARN_LIQUID.FCm).toBe(30);
    expect(LEARN_LIQUID.n).toBeCloseTo(1.3, 12);
    expect(LEARN_LIQUID.chips).toEqual(LEARN_CONCAVE.chips);
  });

  it('is deterministic per seed and varies across seeds for both combination labs', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateConcaveSpec(seed, 'exam')).toEqual(generateConcaveSpec(seed, 'exam'));
      expect(generateLiquidSpec(seed, 'exam')).toEqual(generateLiquidSpec(seed, 'exam'));
    }
    const concaveSeen = new Set<string>();
    const liquidSeen = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      concaveSeen.add(JSON.stringify(generateConcaveSpec(seed, 'exam')));
      liquidSeen.add(JSON.stringify(generateLiquidSpec(seed, 'exam')));
    }
    expect(concaveSeen.size).toBeGreaterThan(1);
    expect(liquidSeen.size).toBeGreaterThan(1);
    expect(generateConcaveSpec(3, 'learn')).toEqual(LEARN_CONCAVE);
    expect(generateLiquidSpec(3, 'learn')).toEqual(LEARN_LIQUID);
  });

  it('keeps every concave + liquid exam seed inside the proven bounds over 60 seeds', () => {
    const mults = [3.0, 3.5, 4.0, 5.0, 6.0];
    for (let seed = 1; seed <= 60; seed += 1) {
      const concave = generateConcaveSpec(seed, 'exam');
      const liquid = generateLiquidSpec(seed, 'exam');
      for (const spec of [concave, liquid] as Array<ConcaveSpec | LiquidSpec>) {
        expect(spec.f1Cm).toBeGreaterThanOrEqual(15);
        expect(spec.f1Cm).toBeLessThanOrEqual(20);
        const absF2 = Math.abs(spec.f2SignedCm);
        expect(spec.f2SignedCm).toBeLessThan(0);
        expect(absF2).toBeGreaterThanOrEqual(45);
        expect(absF2).toBeLessThanOrEqual(120);
        expect(
          mults.some((m) => Math.abs(absF2 / spec.f1Cm - m) < 1e-6),
          'mult in ' + mults.join('/'),
        ).toBe(true);
        expect(spec.FCm).toBeGreaterThanOrEqual(18);
        expect(spec.FCm).toBeLessThanOrEqual(30);
        expect(combinationFocalCm(spec.f1Cm, spec.f2SignedCm)).toBeCloseTo(spec.FCm, 9);
        expect(spec.chips).toHaveLength(TRIAL_COUNT);
        const q = (80 * spec.FCm) / (80 - spec.FCm);
        let prevU = 0;
        spec.chips.forEach((chip, index) => {
          expect(chip.chip).toBe(index + 1);
          expect(chip.uCm).toBeGreaterThan(q + 0.49);
          expect(chip.uCm).toBeLessThanOrEqual(68 + 1e-9);
          expect(chip.vCm).toBeGreaterThan(spec.FCm);
          expect(chip.vCm).toBeLessThanOrEqual(80 + 1e-9);
          expect(70 + chip.vCm).toBeLessThan(150);
          expect(Math.abs(round1(chip.vCm) - chip.vCm)).toBeLessThanOrEqual(0.05 + 1e-9);
          expect(Number.isFinite(chip.uCm)).toBe(true);
          expect(Number.isFinite(chip.vCm)).toBe(true);
          if (index > 0) expect(round1(chip.uCm - prevU)).toBe(3);
          prevU = chip.uCm;
        });
      }
      expect(liquid.RCm).toBeGreaterThanOrEqual(12);
      expect(liquid.RCm).toBeLessThanOrEqual(24);
      expect(liquid.n).toBeGreaterThanOrEqual(1.1);
      // spec's rounded ceiling 1.53 is the exact 1 + 24/45 bound (~1.5333)
      expect(liquid.n).toBeLessThanOrEqual(1 + 24 / 45 + 1e-9);
      expect(liquid.n).toBeCloseTo(liquidRefractiveIndex(liquid.RCm, Math.abs(liquid.f2SignedCm)), 9);
    }
  });
});

/* ================================ 6 ===================================== */

describe('6. Dormant mess-up streams', () => {
  it('keeps the bench clean when disabled and bounded when enabled', () => {
    expect(computeIndexCorrectionCm(7, false)).toBe(0);
    expect(initialEyeOffsetDeg(7, false)).toBe(0);
    for (let seed = 1; seed <= 40; seed += 1) {
      const index = computeIndexCorrectionCm(seed, true);
      expect(index).not.toBe(0);
      expect(Math.abs(index)).toBeGreaterThanOrEqual(0.1 - 1e-9);
      expect(Math.abs(index)).toBeLessThanOrEqual(0.2 + 1e-9);
      expect(computeIndexCorrectionCm(seed, true)).toBe(index);
      const eye = initialEyeOffsetDeg(seed, true);
      expect(Number.isInteger(eye)).toBe(true);
      expect(Math.abs(eye)).toBeGreaterThanOrEqual(10);
      expect(Math.abs(eye)).toBeLessThanOrEqual(16);
      expect(initialEyeOffsetDeg(seed, true)).toBe(eye);
    }
  });

  it('clamps the eye-level angle into ±20 degrees', () => {
    expect(clampEyeDeg(45)).toBe(20);
    expect(clampEyeDeg(-99)).toBe(-20);
    expect(clampEyeDeg(0)).toBe(0);
    expect(clampEyeDeg(Number.NaN)).toBe(0);
    expect(clampEyeDeg(15.4)).toBe(15);
  });
});

/* ================================ 7 ===================================== */

describe('7. Convex lens grading', () => {
  it('awards 18/18 distinction with the 5/2/6/4/1 breakdown for a perfect guided attempt', () => {
    const result = gradeConvexAttempt(perfectConvexInput());
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.percentage).toBe(100);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(itemEarned(result, 'formula')).toBe(5);
    expect(itemEarned(result, 'setup')).toBe(2);
    expect(itemEarned(result, 'performance')).toBe(6);
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(itemEarned(result, 'viva')).toBe(1);
    expect(result.notes).toEqual([]);
    expect(result.trueValues.fCm).toBe(20);
    expect(result.trueValues.invFCm).toBeCloseTo(0.05, 12);
  });

  it('drops the setup mark when the wrong arrangement is tapped', () => {
    const input = perfectConvexInput();
    const result = gradeConvexAttempt({ ...input, arrangementVerified: false });
    expect(itemEarned(result, 'setup')).toBe(1);
    expect(result.breakdown.earnedTotal).toBe(17);
    const noIndex = gradeConvexAttempt({ ...perfectConvexInput(), enteredIndexCorrectionCm: 0.5 });
    expect(itemEarned(noIndex, 'setup')).toBe(1);
    const both = gradeConvexAttempt({
      ...perfectConvexInput(),
      arrangementVerified: false,
      enteredIndexCorrectionCm: null,
    });
    expect(itemEarned(both, 'setup')).toBe(0);
  });

  it('enforces the per-row u, v, reciprocal and parked-needle conditions', () => {
    const base = perfectConvexInput();
    // typed u off by 0.5 cm
    const uOff = gradeConvexAttempt({
      ...base,
      rows: base.rows.map((row, i) =>
        i === 0 ? { ...row, uRaw: (LEARN_CONVEX.chips[0].uCm + 0.5).toFixed(1) + ' cm' } : row,
      ),
    });
    expect(uOff.rowResults[0].uOk).toBe(false);
    expect(uOff.rowResults[0].ok).toBe(false);
    expect(itemEarned(uOff, 'performance')).toBe(5);

    // typed v off by 0.4 cm
    const vOff = gradeConvexAttempt({
      ...base,
      rows: base.rows.map((row, i) =>
        i === 1 ? { ...row, vRaw: (LEARN_CONVEX.chips[1].vCm - 0.4).toFixed(1) + ' cm' } : row,
      ),
    });
    expect(vOff.rowResults[1].vOk).toBe(false);
    expect(itemEarned(vOff, 'performance')).toBe(5);

    // reciprocal cell off by more than 1e-4
    const invOff = gradeConvexAttempt({
      ...base,
      rows: base.rows.map((row, i) =>
        i === 2 ? { ...row, invVRaw: (1 / LEARN_CONVEX.chips[2].vCm + 0.001).toFixed(4) } : row,
      ),
    });
    expect(invOff.rowResults[2].invVOk).toBe(false);
    expect(invOff.rowResults[2].ok).toBe(false);
    expect(itemEarned(invOff, 'performance')).toBe(5);

    // image needle not parked at the no-parallax position
    const unparked = gradeConvexAttempt({
      ...base,
      truths: base.truths.map((truth, i) =>
        i === 3 ? { ...truth, imageParkCm: truth.vCm + 0.5 } : truth,
      ),
    });
    expect(unparked.rowResults[3].parkedOk).toBe(false);
    expect(unparked.notes).toContain('parallax_not_removed');
    expect(itemEarned(unparked, 'performance')).toBe(5);
  });

  it('flags a repeated trial chip as trial_slot_reused', () => {
    const base = perfectConvexInput();
    const result = gradeConvexAttempt({
      ...base,
      rows: base.rows.map((row, i) => (i === 1 ? { ...row, trialSlot: 1 } : row)),
    });
    expect(result.rowResults[1].reused).toBe(true);
    expect(result.notes).toContain('trial_slot_reused');
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('grades mean f ±2%, graph f ±5% and m self-consistency with the unit mark', () => {
    const bare = gradeConvexAttempt({ ...perfectConvexInput(), meanF: '20' });
    expect(bare.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(bare, 'calculation')).toBe(2);

    const badGraph = gradeConvexAttempt({ ...perfectConvexInput(), graphF: '25.0 cm' });
    expect(itemEarned(badGraph, 'calculation')).toBe(3);

    const badM = gradeConvexAttempt({ ...perfectConvexInput(), magnification: '9.99' });
    expect(itemEarned(badM, 'calculation')).toBe(3);

    const wrongMean = gradeConvexAttempt({ ...perfectConvexInput(), meanF: '30.00 cm' });
    expect(itemEarned(wrongMean, 'calculation')).toBe(3);
    expect(wrongMean.breakdown.earnedTotal).toBe(17);
  });

  it('scores an empty attempt 0 with verdict empty and no NaN', () => {
    const result = gradeConvexAttempt(emptyConvexInput());
    expect(result.breakdown.earnedTotal).toBe(0);
    expect(result.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(result.breakdown.percentage)).toBe(false);
    expect(result.breakdown.percentage).toBe(0);
  });

  it('grades every seeded exam attempt finitely over 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateConvexSpec(seed, 'exam');
      const perfect = gradeConvexAttempt(perfectConvexInput(spec));
      expect(Number.isNaN(perfect.breakdown.percentage)).toBe(false);
      expect(perfect.breakdown.earnedTotal).toBe(18);
      const empty = gradeConvexAttempt(emptyConvexInput(spec));
      expect(empty.breakdown.earnedTotal).toBe(0);
      expect(Number.isNaN(empty.breakdown.percentage)).toBe(false);
    }
  });
});

/* ================================ 8 ===================================== */

describe('8. Concave mirror grading', () => {
  it('awards 18/18 for a perfect guided attempt with the 5/2/6/4/1 breakdown', () => {
    const result = gradeMirrorAttempt(perfectMirrorInput());
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(itemEarned(result, 'formula')).toBe(5);
    expect(itemEarned(result, 'setup')).toBe(2);
    expect(itemEarned(result, 'performance')).toBe(6);
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(itemEarned(result, 'viva')).toBe(1);
    expect(result.notes).toEqual([]);
    expect(result.trueValues.fCm).toBe(15);
  });

  it('checks the focal cell against the student’s own u and v cells (±5%)', () => {
    const base = perfectMirrorInput();
    const badFocal = gradeMirrorAttempt({
      ...base,
      rows: base.rows.map((row, i) => (i === 0 ? { ...row, focalRaw: '9.0 cm' } : row)),
    });
    expect(badFocal.rowResults[0].focalOk).toBe(false);
    expect(itemEarned(badFocal, 'performance')).toBe(5);

    const uOff = gradeMirrorAttempt({
      ...base,
      rows: base.rows.map((row, i) =>
        i === 2 ? { ...row, uRaw: (LEARN_MIRROR.chips[2].uCm + 0.6).toFixed(1) + ' cm' } : row,
      ),
    });
    expect(uOff.rowResults[2].uOk).toBe(false);

    const unparked = gradeMirrorAttempt({
      ...base,
      truths: base.truths.map((truth, i) =>
        i === 5 ? { ...truth, imageParkCm: truth.vCm - 0.4 } : truth,
      ),
    });
    expect(unparked.rowResults[5].parkedOk).toBe(false);
    expect(unparked.notes).toContain('parallax_not_removed');
  });

  it('weights the mean f result at 2 marks (16/18 when only mean f is wrong)', () => {
    const result = gradeMirrorAttempt({ ...perfectMirrorInput(), meanF: '30.00 cm' });
    expect(itemEarned(result, 'calculation')).toBe(2);
    expect(result.breakdown.earnedTotal).toBe(16);
    expect(result.breakdown.items.find((item) => item.id === 'calculation')?.maxMarks).toBe(4);
  });

  it('checks the graph-crossing f (±5%), units and the trial slot', () => {
    const badGraph = gradeMirrorAttempt({ ...perfectMirrorInput(), graphF: '21.0 cm' });
    expect(itemEarned(badGraph, 'calculation')).toBe(3);

    const bare = gradeMirrorAttempt({ ...perfectMirrorInput(), meanF: '15' });
    expect(bare.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(bare, 'calculation')).toBe(1);

    const base = perfectMirrorInput();
    const reused = gradeMirrorAttempt({
      ...base,
      rows: base.rows.map((row, i) => (i === 4 ? { ...row, trialSlot: 2 } : row)),
    });
    expect(reused.rowResults[4].reused).toBe(true);
    expect(reused.notes).toContain('trial_slot_reused');
    expect(itemEarned(reused, 'performance')).toBe(5);
  });

  it('scores an empty mirror attempt 0 / empty / NaN-free', () => {
    const result = gradeMirrorAttempt(emptyMirrorInput());
    expect(result.breakdown.earnedTotal).toBe(0);
    expect(result.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(result.breakdown.percentage)).toBe(false);
  });

  it('grades every seeded mirror attempt finitely over 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateMirrorSpec(seed, 'exam');
      const perfect = gradeMirrorAttempt(perfectMirrorInput(spec));
      expect(perfect.breakdown.earnedTotal).toBe(18);
      expect(Number.isNaN(perfect.breakdown.percentage)).toBe(false);
      const empty = gradeMirrorAttempt(emptyMirrorInput(spec));
      expect(empty.breakdown.earnedTotal).toBe(0);
      expect(Number.isNaN(empty.breakdown.percentage)).toBe(false);
    }
  });
});

/* ================================ 9 ===================================== */

describe('9. Concave lens & liquid lens grading', () => {
  it('awards 18/18 for perfect guided combination attempts', () => {
    const concave = gradeConcaveAttempt(perfectConcaveInput());
    expect(concave.breakdown.earnedTotal).toBe(18);
    expect(concave.breakdown.verdict).toBe('distinction');
    expect(itemEarned(concave, 'calculation')).toBe(4);
    expect(concave.notes).toEqual([]);
    expect(concave.trueValues).toEqual({ f1Cm: 20, f2SignedCm: -60, FCm: 30 });

    const liquid = gradeLiquidAttempt(perfectLiquidInput());
    expect(liquid.breakdown.earnedTotal).toBe(18);
    expect(liquid.breakdown.verdict).toBe('distinction');
    expect(itemEarned(liquid, 'calculation')).toBe(4);
    expect(liquid.notes).toEqual([]);
    expect(liquid.trueValues.n).toBeCloseTo(1.3, 12);
  });

  it('enforces the concave f1 badge, row F and signed f2 rules', () => {
    const base = perfectConcaveInput();
    const badF1 = gradeConcaveAttempt({
      ...base,
      rows: base.rows.map((row, i) => (i === 0 ? { ...row, f1Raw: '25.0 cm' } : row)),
    });
    expect(badF1.rowResults[0].f1Ok).toBe(false);
    expect(itemEarned(badF1, 'performance')).toBe(5);

    const badF = gradeConcaveAttempt({
      ...base,
      rows: base.rows.map((row, i) => (i === 1 ? { ...row, FRaw: '33.0 cm' } : row)),
    });
    expect(badF.rowResults[1].FOk).toBe(false);

    // a positive f2 in the contact method scores the row condition 0
    const positiveF2 = gradeConcaveAttempt({
      ...base,
      rows: base.rows.map((row, i) => (i === 2 ? { ...row, f2Raw: '60.0 cm' } : row)),
    });
    expect(positiveF2.rowResults[2].f2Ok).toBe(false);
    expect(positiveF2.rowResults[2].ok).toBe(false);

    const unparked = gradeConcaveAttempt({
      ...base,
      truths: base.truths.map((truth, i) =>
        i === 0 ? { ...truth, imageParkCm: truth.vCm + 0.5 } : truth,
      ),
    });
    expect(unparked.notes).toContain('parallax_not_removed');
  });

  it('weights the mean f2 at 2 marks and checks mean F and signed units for 07', () => {
    const wrongF2 = gradeConcaveAttempt({ ...perfectConcaveInput(), meanF2: '-70.0 cm' });
    expect(itemEarned(wrongF2, 'calculation')).toBe(2);
    expect(wrongF2.breakdown.earnedTotal).toBe(16);

    const wrongF = gradeConcaveAttempt({ ...perfectConcaveInput(), meanF: '26.0 cm' });
    expect(itemEarned(wrongF, 'calculation')).toBe(3);

    // a positive sign on the headline f2 is wrong
    const positive = gradeConcaveAttempt({ ...perfectConcaveInput(), meanF2: '60.0 cm' });
    expect(itemEarned(positive, 'calculation')).toBe(2);

    const bare = gradeConcaveAttempt({ ...perfectConcaveInput(), meanF2: '-60.0' });
    expect(bare.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(bare, 'calculation')).toBe(1);
  });

  it('enforces the liquid n self-consistency in rows and the ±2% n result', () => {
    const base = perfectLiquidInput();
    const badN = gradeLiquidAttempt({
      ...base,
      rows: base.rows.map((row, i) => (i === 0 ? { ...row, nRaw: '1.900' } : row)),
    });
    expect(badN.rowResults[0].nOk).toBe(false);
    expect(itemEarned(badN, 'performance')).toBe(5);

    const badF1 = gradeLiquidAttempt({
      ...base,
      rows: base.rows.map((row, i) => (i === 3 ? { ...row, f1Raw: '12.0 cm' } : row)),
    });
    expect(badF1.rowResults[3].f1Ok).toBe(false);

    const badResultN = gradeLiquidAttempt({ ...perfectLiquidInput(), n: '1.450' });
    expect(itemEarned(badResultN, 'calculation')).toBe(3);
    expect(badResultN.breakdown.earnedTotal).toBe(17);

    const wrongMeanF = gradeLiquidAttempt({ ...perfectLiquidInput(), meanF: '24.0 cm' });
    expect(itemEarned(wrongMeanF, 'calculation')).toBe(3);

    const wrongMeanF2 = gradeLiquidAttempt({ ...perfectLiquidInput(), meanF2: '-70.0 cm' });
    expect(itemEarned(wrongMeanF2, 'calculation')).toBe(3);

    const reused = gradeLiquidAttempt({
      ...base,
      rows: base.rows.map((row, i) => (i === 5 ? { ...row, trialSlot: 3 } : row)),
    });
    expect(reused.notes).toContain('trial_slot_reused');
    expect(itemEarned(reused, 'performance')).toBe(5);
  });

  it('scores empty combination attempts 0 / empty / NaN-free', () => {
    const concave = gradeConcaveAttempt(emptyConcaveInput());
    expect(concave.breakdown.earnedTotal).toBe(0);
    expect(concave.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(concave.breakdown.percentage)).toBe(false);
    const liquid = gradeLiquidAttempt(emptyLiquidInput());
    expect(liquid.breakdown.earnedTotal).toBe(0);
    expect(liquid.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(liquid.breakdown.percentage)).toBe(false);
  });

  it('grades every seeded concave + liquid attempt finitely over 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const concaveSpec = generateConcaveSpec(seed, 'exam');
      const perfectConcave = gradeConcaveAttempt(perfectConcaveInput(concaveSpec));
      expect(perfectConcave.breakdown.earnedTotal).toBe(18);
      expect(Number.isNaN(perfectConcave.breakdown.percentage)).toBe(false);
      const emptyConcave = gradeConcaveAttempt(emptyConcaveInput(concaveSpec));
      expect(emptyConcave.breakdown.earnedTotal).toBe(0);

      const liquidSpec = generateLiquidSpec(seed, 'exam');
      const perfectLiquid = gradeLiquidAttempt(perfectLiquidInput(liquidSpec));
      expect(perfectLiquid.breakdown.earnedTotal).toBe(18);
      expect(Number.isNaN(perfectLiquid.breakdown.percentage)).toBe(false);
      const emptyLiquid = gradeLiquidAttempt(emptyLiquidInput(liquidSpec));
      expect(emptyLiquid.breakdown.earnedTotal).toBe(0);
    }
  });
});

/* ================================ 10 ==================================== */

describe('10. Viva pools, arrangement shuffles & parser helpers', () => {
  it('ships four unique MCQs per pool with valid index, options and explanation', () => {
    for (const pool of [CL_VIVA_POOL, MIR_VIVA_POOL, CCL_VIVA_POOL, LL_VIVA_POOL]) {
      expect(pool).toHaveLength(4);
      expect(new Set(pool.map((p) => p.id)).size).toBe(4);
      for (const prompt of pool) {
        expect(prompt.correctIndex).toBe(0);
        expect(prompt.options).toHaveLength(4);
        expect(new Set(prompt.options).size).toBe(4);
        expect(prompt.question.length).toBeGreaterThan(8);
        expect(prompt.explanation.length).toBeGreaterThan(8);
      }
    }
    const questions = new Set(
      [...CL_VIVA_POOL, ...MIR_VIVA_POOL, ...CCL_VIVA_POOL, ...LL_VIVA_POOL].map((p) => p.question),
    );
    expect(questions.size).toBe(16);
  });

  it('shuffles the viva options deterministically and never fixes the correct position', () => {
    const pickers = [pickConvexViva, pickMirrorViva, pickConcaveViva, pickLiquidViva];
    for (const pick of pickers) {
      expect(pick(123)).toEqual(pick(123));
      const positions = new Set<number>();
      for (let seed = 1; seed <= 40; seed += 1) {
        const prompt = pick(seed);
        expect(prompt.correctIndex).toBeGreaterThanOrEqual(0);
        expect(prompt.correctIndex).toBeLessThan(prompt.options.length);
        expect(prompt.options).toHaveLength(4);
        positions.add(prompt.correctIndex);
      }
      expect(positions.size).toBeGreaterThan(1);
    }
  });

  it('keeps the four pools distinct and the correct answer text intact after the shuffle', () => {
    const pools = [CL_VIVA_POOL, MIR_VIVA_POOL, CCL_VIVA_POOL, LL_VIVA_POOL];
    const idSets = pools.map((pool) => pool.map((p) => p.id).join(','));
    expect(new Set(idSets).size).toBe(4);
    const picked = pickConvexViva(9);
    const source = CL_VIVA_POOL.find((p) => p.id === picked.id);
    expect(source).toBeDefined();
    expect(picked.options[picked.correctIndex]).toBe(source?.options[0]);
  });

  it('shuffles the three arrangement options deterministically as a permutation', () => {
    const shuffles: Array<{ fn: (seed: number) => readonly string[]; ids: readonly string[] }> = [
      { fn: clArrangementOrder, ids: CL_ARRANGEMENT_IDS },
      { fn: mirArrangementOrder, ids: MIR_ARRANGEMENT_IDS },
      { fn: cclArrangementOrder, ids: CCL_ARRANGEMENT_IDS },
      { fn: llArrangementOrder, ids: LL_ARRANGEMENT_IDS },
    ];
    for (const { fn, ids } of shuffles) {
      expect(ids).toHaveLength(3);
      expect(new Set(ids).size).toBe(3);
      expect(ids[0]).toMatch(/-correct$/);
      expect(fn(42)).toEqual(fn(42));
      const orders = new Set<string>();
      for (let seed = 1; seed <= 20; seed += 1) {
        const order = fn(seed);
        expect([...order].sort()).toEqual([...ids].sort());
        orders.add(order.join(','));
      }
      expect(orders.size).toBeGreaterThan(1);
    }
  });

  it('parses cm readings, cm⁻¹ reciprocals and dimensionless cells self-contained', () => {
    expect(parseReadingInUnit('28.0 cm', 'cm')).toBe(28);
    expect(parseReadingInUnit('0.28 m', 'cm')).toBeCloseTo(28, 9);
    expect(parseReadingInUnit('28', 'cm')).toBe(28);
    expect(parseReadingInUnit('', 'cm')).toBeNull();
    expect(parseReadingInUnit('28 kg', 'cm')).toBeNull();

    expect(parseReciprocalCmInput('0.0357')).toBeCloseTo(0.0357, 12);
    expect(parseReciprocalCmInput('0.0357 cm⁻¹')).toBeCloseTo(0.0357, 12);
    expect(parseReciprocalCmInput('0.0357 cm^-1')).toBeCloseTo(0.0357, 12);
    expect(parseReciprocalCmInput('0.0357 1/cm')).toBeCloseTo(0.0357, 12);
    expect(parseReciprocalCmInput('0.0357 cm')).toBeNull();
    expect(parseReciprocalCmInput('abc')).toBeNull();

    expect(parseDimensionlessInput('2.50')).toBe(2.5);
    expect(parseDimensionlessInput('−60.0')).toBe(-60);
    expect(parseDimensionlessInput('-1.300')).toBe(-1.3);
    expect(parseDimensionlessInput('1.300 cm')).toBeNull();
    expect(parseDimensionlessInput('')).toBeNull();

    expect(parseIndexInput('0.0 cm')).toBe(0);
    expect(parseIndexInput('0.1')).toBe(0.1);
    expect(parseIndexInput('x')).toBeNull();
  });
});

/* ================================ 11 ==================================== */

describe('11. Presets', () => {
  const labIds = [
    'phy-b-05-convex-lens',
    'phy-b-06-concave-mirror',
    'phy-b-07-concave-lens',
    'phy-b-10-liquid-lens',
  ] as const;

  it('resolves all five lab ids and falls back to the convex preset for unknown ids', () => {
    const allLabIds = [...labIds, 'phy-b-08-prism'] as const;
    for (const id of allLabIds) {
      expect(OPTICAL_BENCH_PRESETS[id].labId).toBe(id);
      expect(getOpticalBenchPreset(id)).toBe(OPTICAL_BENCH_PRESETS[id]);
    }
    expect(getOpticalBenchPreset('phy-unknown')).toBe(CONVEX_PRESET);
    expect(getOpticalBenchPreset('')).toBe(CONVEX_PRESET);
    expect(CONVEX_PRESET.benchVariant).toBe('lens');
    expect(MIRROR_PRESET.benchVariant).toBe('mirror');
    expect(CONCAVE_PRESET.benchVariant).toBe('combination');
    expect(LIQUID_PRESET.benchVariant).toBe('combination');
    expect(CONVEX_PRESET.element.variant).toBe('lens');
    expect(MIRROR_PRESET.element.variant).toBe('mirror');
    expect(CONCAVE_PRESET.element.variant).toBe('lens-pair');
    expect(LIQUID_PRESET.element.variant).toBe('liquid-stack');
    // prism pin board: the new scene branch on the same registered rig
    expect(PRISM_PRESET.labId).toBe('phy-b-08-prism');
    expect(PRISM_PRESET.benchVariant).toBe('prism-board');
    expect(PRISM_PRESET.element.variant).toBe('prism');
    expect(PRISM_PRESET.element.standCm).toBe(0);
    expect(PRISM_PRESET.element.id).toBe('ob-prism-board');
    expect(PRISM_PRESET.vivaPoolId).toBe('prism');
    expect(PRISM_PRESET.eyeLevelControl).toBe(true);
    expect(PRISM_PRESET.zeroInput).toBe(PRISM_ZERO_INPUT);
    expect(PRISM_PRESET.zeroInput.unit).toBe('degree');
  });

  it('keeps observationKeys, log labels and units in exact catalog parity', () => {
    const expected: Record<string, { keys: string[]; units: string[] }> = {
      'phy-b-05-convex-lens': { keys: ['u', 'v', 'inv_u', 'inv_v'], units: ['cm', 'cm', 'cm⁻¹', 'cm⁻¹'] },
      'phy-b-06-concave-mirror': { keys: ['u', 'v', 'focal'], units: ['cm', 'cm', 'cm'] },
      'phy-b-07-concave-lens': { keys: ['f1', 'F', 'f2'], units: ['cm', 'cm', 'cm'] },
      'phy-b-10-liquid-lens': { keys: ['f1', 'F', 'f2', 'n'], units: ['cm', 'cm', 'cm', ''] },
    };
    for (const id of labIds) {
      const preset = getOpticalBenchPreset(id);
      const catalogLab = physicsCatalog.labs.find((lab) => lab.id === id);
      expect(catalogLab, id).toBeDefined();
      const schema = catalogLab?.observationSchema ?? [];
      expect(preset.observationKeys, id).toEqual(expected[id].keys);
      expect(preset.observationKeys, id).toEqual(schema.map((col) => col.key));
      expect(preset.logFields.map((f) => f.key), id).toEqual(expected[id].keys);
      expect(preset.logFields.map((f) => f.unit), id).toEqual(expected[id].units);
      expect(preset.logFields.map((f) => f.label), id).toEqual(schema.map((col) => col.label));
      for (const field of preset.logFields) {
        expect(field.ariaLabel.length).toBeGreaterThan(4);
        expect(field.placeholder.length).toBeGreaterThan(0);
        expect(field.examPlaceholder.length).toBeGreaterThan(0);
      }
    }
    expect(CONVEX_PRESET.logFields.find((f) => f.key === 'inv_u')?.fixedLabel).toBe(true);
    expect(CONVEX_PRESET.logFields.find((f) => f.key === 'inv_v')?.fixedLabel).toBe(true);
    // slider aria-labels must differ from log-input aria-labels (nit-5 by construction)
    for (const id of labIds) {
      const preset = getOpticalBenchPreset(id);
      const labels = new Set(preset.logFields.map((f) => f.ariaLabel));
      labels.add(preset.zeroInput.ariaLabel);
      for (const item of preset.resultsConfig) labels.add(item.ariaLabel);
      expect(labels.size).toBe(preset.logFields.length + 1 + preset.resultsConfig.length);
      expect(labels.has('Object needle position in centimetres')).toBe(false);
      expect(labels.has('Image needle position in centimetres')).toBe(false);
    }
    // prism pin board: i / d degree cells in exact catalog parity
    const prismPreset = getOpticalBenchPreset('phy-b-08-prism');
    const prismCatalogLab = physicsCatalog.labs.find((lab) => lab.id === 'phy-b-08-prism');
    expect(prismCatalogLab).toBeDefined();
    const prismSchema = prismCatalogLab?.observationSchema ?? [];
    expect(prismPreset.observationKeys).toEqual(['i', 'd']);
    expect(prismPreset.observationKeys).toEqual(prismSchema.map((col) => col.key));
    expect(prismPreset.logFields.map((f) => f.key)).toEqual(['i', 'd']);
    expect(prismPreset.logFields.map((f) => f.unit)).toEqual(['degree', 'degree']);
    expect(prismPreset.logFields.map((f) => f.label)).toEqual([
      'Angle of incidence i',
      'Angle of deviation d',
    ]);
    expect(prismPreset.logFields.map((f) => f.label)).toEqual(prismSchema.map((col) => col.label));
    expect(prismSchema.map((col) => col.decimals)).toEqual([0, 0]);
    expect(prismPreset.logFields.every((f) => f.fixedLabel === true)).toBe(true);
    expect(prismPreset.logFields.every((f) => f.inputMode === 'decimal')).toBe(true);
    for (const field of prismPreset.logFields) {
      expect(field.ariaLabel).toBe(field.label + ' in degrees');
      expect(field.placeholder.length).toBeGreaterThan(0);
      expect(field.examPlaceholder.length).toBeGreaterThan(0);
    }
    const prismLabels = new Set(prismPreset.logFields.map((f) => f.ariaLabel));
    prismLabels.add(prismPreset.zeroInput.ariaLabel);
    for (const item of prismPreset.resultsConfig) prismLabels.add(item.ariaLabel);
    expect(prismLabels.size).toBe(
      prismPreset.logFields.length + 1 + prismPreset.resultsConfig.length,
    );
    // dial aria-labels stay distinct from every log/results aria-label (nit-5 by construction)
    expect(prismLabels.has('Incidence dial angle in degrees')).toBe(false);
    expect(prismLabels.has('Emergent pins alignment in degrees')).toBe(false);
    expect(prismLabels.has('Sighting eye level in degrees')).toBe(false);
  });

  it('wires five 1-mark formula options per lab with the corrected out-of-contact relation', () => {
    for (const id of labIds) {
      const preset = getOpticalBenchPreset(id);
      const options = preset.formulaOptions;
      expect(options, id).toHaveLength(5);
      expect(new Set(options.map((o) => o.key)).size).toBe(5);
      for (const option of options) {
        expect(option.marks).toBe('1m');
        expect(option.label.length).toBeGreaterThan(4);
      }
    }
    expect(CONCAVE_PRESET.formulaOptions.map((o) => o.label)).toContain(
      'Out of contact (separation d): 1/F = 1/f₁ + 1/f₂ − d / (f₁ f₂)',
    );
    expect(LIQUID_PRESET.formulaOptions.map((o) => o.label)).toContain(
      'n = 1 + R / f₂ (f₂ in magnitude)',
    );
    expect(CONCAVE_PRESET.formulaOptions.find((o) => o.key === 'outOfContact')?.label).toBe(
      'Out of contact (separation d): 1/F = 1/f₁ + 1/f₂ − d / (f₁ f₂)',
    );
    // prism five, catalog-verbatim labels (5 x 1m)
    expect(PRISM_PRESET.formulaOptions.map((o) => o.key)).toEqual([
      'angleSum',
      'deviationSum',
      'refractiveIndex',
      'minDeviationSymmetry',
      'uCurvePrinciple',
    ]);
    expect(PRISM_PRESET.formulaOptions.map((o) => o.label)).toEqual([
      'A = r₁ + r₂',
      'd = i₁ + i₂ − A',
      'n = sin((A + D) / 2) / sin(A / 2)',
      'At minimum deviation: r₁ = r₂ = A / 2',
      'As i increases, d first decreases to a minimum and then increases — the i–d curve is U-shaped',
    ]);
    expect(PRISM_PRESET.formulaOptions.every((o) => o.marks === '1m')).toBe(true);
    const prismLab = physicsCatalog.labs.find((lab) => lab.id === 'phy-b-08-prism');
    expect(prismLab?.principleAndFormula.formulas).toEqual([
      'A = r₁ + r₂',
      'd = i₁ + i₂ − A',
      'n = sin((A + D) / 2) / sin(A / 2)',
      'At minimum deviation: r₁ = r₂ = A / 2',
    ]);
    expect(PRISM_PRESET.formulaOptions.slice(0, 4).map((o) => o.label)).toEqual(
      prismLab?.principleAndFormula.formulas,
    );
    expect(prismLab?.principleAndFormula.summary).toContain('U-shaped');
    expect(PRISM_PRESET.formulaOptions[4].label).toContain('U-shaped');
  });

  it('items the results configs and examiner badges per lab', () => {
    expect(CONVEX_PRESET.resultsConfig.map((r) => r.key)).toEqual([
      'meanF',
      'graphF',
      'magnification',
    ]);
    expect(MIRROR_PRESET.resultsConfig.map((r) => r.key)).toEqual(['meanF', 'graphF']);
    expect(CONCAVE_PRESET.resultsConfig.map((r) => r.key)).toEqual(['meanF2', 'meanF']);
    expect(LIQUID_PRESET.resultsConfig.map((r) => r.key)).toEqual(['meanF', 'meanF2', 'n']);

    expect(CONVEX_PRESET.supplyBadges).toHaveLength(0);
    expect(MIRROR_PRESET.supplyBadges).toHaveLength(0);
    expect(CONCAVE_PRESET.supplyBadges).toHaveLength(1);
    expect(LIQUID_PRESET.supplyBadges).toHaveLength(2);
    expect(buildSupplyBadges(CONCAVE_PRESET, { f1Cm: 20 })).toEqual([
      'Given convex lens f₁ = 20.0 cm',
    ]);
    expect(buildSupplyBadges(LIQUID_PRESET, { f1Cm: 18.4, RCm: 18 })).toEqual([
      'Given convex lens f₁ = 18.4 cm',
      'Radius of curvature R = 18.0 cm (spherometer)',
    ]);
    expect(buildSupplyBadges(CONVEX_PRESET, { f1Cm: 20, RCm: 18 })).toEqual([]);
    // prism results + the A = {A} badge template
    expect(PRISM_PRESET.resultsConfig.map((r) => r.key)).toEqual(['dMin', 'n']);
    expect(PRISM_PRESET.resultsConfig[0].unit).toBe('degree');
    expect(PRISM_PRESET.resultsConfig[0].fixedLabel).toBe(true);
    expect(PRISM_PRESET.resultsConfig[0].label).toContain('lowest point of your i–d curve');
    expect(PRISM_PRESET.resultsConfig[1].unit).toBe('');
    expect(PRISM_PRESET.resultsConfig[1].fixedLabel).toBe(true);
    expect(PRISM_PRESET.resultsConfig[1].label).toBe(
      'Refractive index n = sin((A + D)/2) / sin(A/2)',
    );
    expect(PRISM_PRESET.supplyBadges).toEqual(['Prism angle A = {A}°']);
    expect(buildSupplyBadges(PRISM_PRESET, { aDeg: 60 })).toEqual(['Prism angle A = 60°']);
    expect(buildSupplyBadges(PRISM_PRESET, {})).toEqual(['Prism angle A = 0°']);
    expect(buildSupplyBadges(CONVEX_PRESET, { f1Cm: 20, RCm: 18, aDeg: 60 })).toEqual([]);
  });

  it('keeps every micro-label sublabel free of trailing units', () => {
    for (const id of labIds) {
      const preset = getOpticalBenchPreset(id);
      expect(preset.element.subLabel.toLowerCase()).not.toContain(' cm');
      expect(preset.element.subLabel.toLowerCase()).not.toContain('cm');
      expect(preset.element.label.length).toBeGreaterThan(4);
      expect(preset.eyeLevelControl).toBe(true);
      expect(preset.zeroInput.unit).toBe('cm');
    }
    expect(CONVEX_PRESET.element.standCm).toBe(70);
    expect(CONCAVE_PRESET.element.standCm).toBe(70);
    expect(LIQUID_PRESET.element.standCm).toBe(70);
    expect(MIRROR_PRESET.element.standCm).toBe(140);
    // prism pin board sublabel carries no trailing unit (nit-4 by construction)
    expect(PRISM_PRESET.element.subLabel).toBe('Pin board · top view');
    expect(PRISM_PRESET.element.subLabel.toLowerCase()).not.toContain('cm');
    expect(PRISM_PRESET.element.subLabel.toLowerCase()).not.toContain('°');
    expect(PRISM_PRESET.element.label).toBe('Glass prism on the drawing board');
    expect(PRISM_PRESET.eyeLevelControl).toBe(true);
    expect(PRISM_PRESET.zeroInput.unit).toBe('degree');
    expect(PRISM_PRESET.element.standCm).toBe(0);
  });

  it('ships 7 plain-string coach steps and 6 demo frames per lab with valid targets and events', () => {
    const presets = [CONVEX_PRESET, MIRROR_PRESET, CONCAVE_PRESET, LIQUID_PRESET];
    const targets = new Set([
      'ob-distant-screen',
      'ob-bench-svg',
      'ob-eye-slider',
      'ob-image-slider',
      'ob-log-btn',
      'ob-results',
      'ob-index-input',
    ]);
    for (const preset of presets) {
      expect(preset.coachSteps).toHaveLength(7);
      expect(new Set(preset.coachSteps.map((s) => s.id)).size).toBe(7);
      for (const step of preset.coachSteps) {
        expect(typeof step.text).toBe('string');
        expect((step.text as string).length).toBeGreaterThan(10);
        expect(targets.has(step.targetId ?? '')).toBe(true);
        if (step.clue !== undefined) {
          expect(typeof step.clue).toBe('string');
          expect((step.clue as string).length).toBeGreaterThan(4);
        }
        for (const entry of Object.values(step.mistakes ?? {})) expect(typeof entry).toBe('string');
        const completion = step.completion ?? { type: 'manual' };
        if (completion.type === 'action') {
          expect(ALLOWED_ACTION_EVENTS).toContain(completion.event);
        }
      }
      expect(preset.demoFrames).toHaveLength(6);
      const needleFrames = preset.demoFrames as readonly OpticalBenchDemoFrame[];
      for (const frame of needleFrames) {
        expect(frame.caption.length).toBeGreaterThan(10);
        expect(frame.caption).not.toContain('Step ');
        expect(frame.caption.startsWith('Step')).toBe(false);
        expect(frame.chip).toBeGreaterThanOrEqual(1);
        expect(frame.chip).toBeLessThanOrEqual(TRIAL_COUNT);
        expect(Math.abs(frame.eyeDeg)).toBeLessThanOrEqual(20);
        expect(Number.isFinite(frame.objectCm)).toBe(true);
        expect(Number.isFinite(frame.imageCm)).toBe(true);
      }
      expect(JSON.stringify(preset.coachSteps)).not.toMatch(MALAYALAM_RE);
      expect(JSON.stringify(preset.demoFrames)).not.toMatch(MALAYALAM_RE);
      expect(JSON.stringify(preset.formulaOptions)).not.toMatch(MALAYALAM_RE);
    }
    expect(CONVEX_COACH_STEPS.map((s) => s.id)).toEqual([
      'ob-cl-rough-f',
      'ob-cl-verify',
      'ob-cl-eye-test',
      'ob-cl-find-v',
      'ob-cl-log-rows',
      'ob-cl-all-rows',
      'ob-cl-calc-submit',
    ]);
    expect(MIRROR_COACH_STEPS[1].completion).toEqual({ type: 'action', event: 'setup_complete' });
    expect(CONCAVE_COACH_STEPS[2].completion).toEqual({ type: 'readings', count: 1 });
    expect(LIQUID_COACH_STEPS[6].targetId).toBe('ob-results');
    expect(CONVEX_DEMO_FRAMES).toHaveLength(6);
    expect(MIRROR_DEMO_FRAMES).toHaveLength(6);
    expect(CONCAVE_DEMO_FRAMES).toHaveLength(6);
    expect(LIQUID_DEMO_FRAMES).toHaveLength(6);
    // prism pin board: 7 plain-string coach steps + 6 demo frames
    const prismTargets = new Set([
      'ob-index-input',
      'ob-prism-board',
      'ob-prism-i-dial',
      'ob-prism-eye-slider',
      'ob-prism-pins-slider',
      'ob-log-btn',
      'ob-results',
    ]);
    const prismSteps = PRISM_PRESET.coachSteps;
    expect(prismSteps).toHaveLength(7);
    expect(prismSteps.map((s) => s.id)).toEqual([
      'ob-pr-zero-check',
      'ob-pr-verify',
      'ob-pr-set-i',
      'ob-pr-sight',
      'ob-pr-align',
      'ob-pr-all-rows',
      'ob-pr-calc-submit',
    ]);
    for (const step of prismSteps) {
      expect(typeof step.text).toBe('string');
      expect((step.text as string).length).toBeGreaterThan(10);
      expect(prismTargets.has(step.targetId ?? '')).toBe(true);
      if (step.clue !== undefined) {
        expect(typeof step.clue).toBe('string');
        expect((step.clue as string).length).toBeGreaterThan(4);
      }
      for (const entry of Object.values(step.mistakes ?? {})) expect(typeof entry).toBe('string');
      const completion = step.completion ?? { type: 'manual' };
      if (completion.type === 'action') {
        expect(ALLOWED_ACTION_EVENTS).toContain(completion.event);
      }
    }
    expect(prismSteps[1].completion).toEqual({ type: 'action', event: 'setup_complete' });
    expect(prismSteps[4].completion).toEqual({ type: 'readings', count: 1 });
    expect(prismSteps[5].completion).toEqual({ type: 'readings', count: 6 });
    expect(JSON.stringify(prismSteps)).not.toMatch(MALAYALAM_RE);
    expect(JSON.stringify(PRISM_PRESET.demoFrames)).not.toMatch(MALAYALAM_RE);
    expect(JSON.stringify(PRISM_PRESET.formulaOptions)).not.toMatch(MALAYALAM_RE);
    expect(PRISM_COACH_STEPS).toHaveLength(7);
    expect(PRISM_DEMO_FRAMES).toHaveLength(6);
    for (const frame of PRISM_DEMO_FRAMES) {
      expect(typeof frame.caption).toBe('string');
      expect(frame.caption.length).toBeGreaterThan(10);
      expect(frame.caption).not.toContain('Step ');
      expect(frame.caption.startsWith('Step')).toBe(false);
      expect(frame.chip).toBeGreaterThanOrEqual(1);
      expect(frame.chip).toBeLessThanOrEqual(TRIAL_COUNT);
      expect(Math.abs(frame.eyeDeg)).toBeLessThanOrEqual(OB_EYE_MAX_DEG);
      expect(Number.isInteger(frame.incidenceDeg)).toBe(true);
      expect(Number.isInteger(frame.parkDeg)).toBe(true);
      expect(JSON.stringify(frame)).not.toMatch(MALAYALAM_RE);
    }
  });

  it('wires the demo frames onto the true no-parallax parks and real rail domains', () => {
    const convexPark = { chip: 1, objectCm: 42.0, imageCm: 140.0, eyeDeg: -15 };
    expect(CONVEX_DEMO_FRAMES[3]).toMatchObject(convexPark);
    expect(CONVEX_DEMO_FRAMES[3].caption).toContain('no parallax');
    const mirrorPark = { chip: 1, objectCm: 115.0, imageCm: 102.5, eyeDeg: 15 };
    expect(MIRROR_DEMO_FRAMES[3]).toMatchObject(mirrorPark);
    expect(CONCAVE_DEMO_FRAMES[2]).toMatchObject({ imageCm: 145.0, eyeDeg: -15 });
    expect(LIQUID_DEMO_FRAMES[4]).toMatchObject({ chip: 3, objectCm: 16.0, imageCm: 137.5 });
    // every demo frame's eye level swings to the parked frame's side
    expect(Math.abs(CONVEX_DEMO_FRAMES[1].eyeDeg)).toBeGreaterThanOrEqual(OB_EYE_TEST_MIN_DEG);
    expect(Math.abs(MIRROR_DEMO_FRAMES[2].eyeDeg)).toBeGreaterThanOrEqual(OB_EYE_TEST_MIN_DEG);
    // frame positions stay inside the needle domains
    for (const id of labIds) {
      const preset = getOpticalBenchPreset(id);
      const isMirror = preset.benchVariant === 'mirror';
      const objMax = preset.element.standCm;
      const imgMin = isMirror ? 0 : preset.element.standCm;
      const imgMax = isMirror ? 140 : 150;
      for (const frame of preset.demoFrames as readonly OpticalBenchDemoFrame[]) {
        expect(frame.objectCm).toBeGreaterThanOrEqual(0);
        expect(frame.objectCm).toBeLessThanOrEqual(objMax);
        expect(frame.imageCm).toBeGreaterThanOrEqual(imgMin);
        expect(frame.imageCm).toBeLessThanOrEqual(imgMax);
      }
    }
    // prism demo frames sit inside the dial domains and park on round(true i2)
    for (const frame of PRISM_DEMO_FRAMES) {
      expect(frame.incidenceDeg).toBeGreaterThanOrEqual(PRISM_I_DIAL_MIN_DEG);
      expect(frame.incidenceDeg).toBeLessThanOrEqual(PRISM_I_DIAL_MAX_DEG);
      expect(frame.parkDeg).toBeGreaterThanOrEqual(PRISM_PARK_MIN_DEG);
      expect(frame.parkDeg).toBeLessThanOrEqual(PRISM_PARK_MAX_DEG);
      expect(frame.incidenceDeg).toBeGreaterThanOrEqual(PRISM_I_DIAL_MIN_DEG);
      expect(Math.abs(frame.eyeDeg)).toBeLessThanOrEqual(OB_EYE_MAX_DEG);
    }
    expect(PRISM_DEMO_FRAMES[3]).toMatchObject({
      chip: 1,
      incidenceDeg: 40,
      parkDeg: 58,
      eyeDeg: 15,
    });
    expect(PRISM_DEMO_FRAMES[4]).toMatchObject({ chip: 3, incidenceDeg: 50, parkDeg: 47 });
    expect(PRISM_DEMO_FRAMES[5]).toMatchObject({ chip: 6, incidenceDeg: 65, parkDeg: 36 });
    const parkChecks: Array<[number, number]> = [
      [40, 58],
      [50, 47],
      [65, 36],
    ];
    for (const [inc, park] of parkChecks) {
      const trace = prismTrace(inc, LEARN_PRISM.mu, LEARN_PRISM.aDeg);
      expect(trace, 'i=' + inc).not.toBeNull();
      expect(Math.round(trace?.i2Deg ?? 0)).toBe(park);
    }
    // frames 5 and 6 sit on the guided chip incidences (chips 3 and 6)
    expect(PRISM_DEMO_FRAMES[4].incidenceDeg).toBe(LEARN_PRISM.chips[2].iDeg);
    expect(PRISM_DEMO_FRAMES[5].incidenceDeg).toBe(LEARN_PRISM.chips[5].iDeg);
  });

  it('wires the graph panels: 05 best-fit, 06 points-only, 07/10 none', () => {
    expect(CONVEX_PRESET.graph).toEqual({
      xKey: 'inv_u',
      yKey: 'inv_v',
      title: '1/v against 1/u',
      xLabel: '1/u (cm⁻¹)',
      yLabel: '1/v (cm⁻¹)',
      bestFit: true,
    });
    expect(MIRROR_PRESET.graph?.bestFit).toBe(false);
    expect(MIRROR_PRESET.graph?.xKey).toBe('u');
    expect(MIRROR_PRESET.graph?.yKey).toBe('v');
    expect(CONCAVE_PRESET.graph).toBeNull();
    expect(LIQUID_PRESET.graph).toBeNull();
    // graph keys mirror the catalog graphSchema
    const convexCatalog = physicsCatalog.labs.find((lab) => lab.id === 'phy-b-05-convex-lens');
    const mirrorCatalog = physicsCatalog.labs.find((lab) => lab.id === 'phy-b-06-concave-mirror');
    expect(CONVEX_PRESET.graph?.xKey).toBe(convexCatalog?.graphSchema?.xKey);
    expect(CONVEX_PRESET.graph?.yKey).toBe(convexCatalog?.graphSchema?.yKey);
    expect(CONVEX_PRESET.graph?.title).toBe(convexCatalog?.graphSchema?.title);
    expect(MIRROR_PRESET.graph?.xKey).toBe(mirrorCatalog?.graphSchema?.xKey);
    expect(MIRROR_PRESET.graph?.title).toBe(mirrorCatalog?.graphSchema?.title);
    // prism: points only — the U-curve never carries a fit line or fit/slope pills
    expect(PRISM_PRESET.graph).toEqual({
      xKey: 'i',
      yKey: 'd',
      title: 'Angle of deviation against angle of incidence',
      xLabel: 'Angle of incidence i (°)',
      yLabel: 'Angle of deviation d (°)',
      bestFit: false,
    });
    expect(PRISM_PRESET.graph?.bestFit).toBe(false);
    const prismCatalog = physicsCatalog.labs.find((lab) => lab.id === 'phy-b-08-prism');
    expect(PRISM_PRESET.graph?.xKey).toBe(prismCatalog?.graphSchema?.xKey);
    expect(PRISM_PRESET.graph?.yKey).toBe(prismCatalog?.graphSchema?.yKey);
    expect(PRISM_PRESET.graph?.title).toBe(prismCatalog?.graphSchema?.title);
    expect(PRISM_PRESET.graph?.xLabel).toBe(prismCatalog?.graphSchema?.xLabel);
    expect(PRISM_PRESET.graph?.yLabel).toBe(prismCatalog?.graphSchema?.yLabel);
    const prismBoardSource =
      Object.entries(RAW_SOURCE).find(([path]) => path.endsWith('PrismBoard.tsx'))?.[1] ?? '';
    expect(prismBoardSource.length).toBeGreaterThan(100);
    expect(prismBoardSource).toContain('showBestFit={false}');
    expect(prismBoardSource).not.toContain('Best fit');
    expect(prismBoardSource).not.toContain('Slope');
    expect(prismBoardSource).not.toContain('fitLabel');
    expect(prismBoardSource).not.toContain('slopeLabel');
    expect(prismBoardSource).not.toContain('leastSquaresFit');
  });
});

/* ================================ 12 ==================================== */

describe('12. Catalog + index parity, zero-blue and raw-source audit', () => {
  const ids = [
    'phy-b-05-convex-lens',
    'phy-b-06-concave-mirror',
    'phy-b-07-concave-lens',
    'phy-b-10-liquid-lens',
    'phy-b-08-prism',
  ];
  const prefix: Record<string, string> = {
    'phy-b-05-convex-lens': 'phy-b-05',
    'phy-b-06-concave-mirror': 'phy-b-06',
    'phy-b-07-concave-lens': 'phy-b-07',
    'phy-b-10-liquid-lens': 'phy-b-10',
    'phy-b-08-prism': 'phy-b-08',
  };

  it('flips the five rows live with 18 marks, section B and the optical-bench apparatus', () => {
    for (const id of ids) {
      const lab = physicsCatalog.labs.find((entry) => entry.id === id);
      expect(lab, id).toBeDefined();
      expect(lab?.status, id).toBe('live');
      expect(lab?.marks, id).toBe(18);
      expect(lab?.section, id).toBe('B');
      expect(lab?.apparatusId, id).toBe('app-optical-bench');
      expect(lab?.subject, id).toBe('physics');
      expect(hasApparatus('app-optical-bench')).toBe(true);
      expect(JSON.stringify(lab)).not.toMatch(MALAYALAM_RE);
    }
    expect(physicsCatalog.labs).toHaveLength(26);
  });

  it('pins the observationSchema keys, labels and units verbatim', () => {
    const expected: Record<string, Array<[string, string, string]>> = {
      'phy-b-05-convex-lens': [
        ['u', 'Object distance u', 'cm'],
        ['v', 'Image distance v', 'cm'],
        ['inv_u', '1/u', 'cm⁻¹'],
        ['inv_v', '1/v', 'cm⁻¹'],
      ],
      'phy-b-06-concave-mirror': [
        ['u', 'Object distance u', 'cm'],
        ['v', 'Image distance v', 'cm'],
        ['focal', 'Focal length f', 'cm'],
      ],
      'phy-b-07-concave-lens': [
        ['f1', 'Focal length of convex lens f₁', 'cm'],
        ['F', 'Combined focal length F', 'cm'],
        ['f2', 'Focal length of concave lens f₂', 'cm'],
      ],
      'phy-b-10-liquid-lens': [
        ['f1', 'Focal length of convex lens f₁', 'cm'],
        ['F', 'Combined focal length F', 'cm'],
        ['f2', 'Focal length of liquid lens f₂', 'cm'],
        ['n', 'Refractive index of liquid n', ''],
      ],
      'phy-b-08-prism': [
        ['i', 'Angle of incidence i', 'degree'],
        ['d', 'Angle of deviation d', 'degree'],
      ],
    };
    for (const id of ids) {
      const lab = physicsCatalog.labs.find((entry) => entry.id === id);
      expect(
        lab?.observationSchema.map((col) => [col.key, col.label, col.unit]),
        id,
      ).toEqual(expected[id]);
    }
  });

  it('carries the three sanctioned corrections verbatim', () => {
    const convex = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-05-convex-lens');
    expect(convex?.graphSchema?.analysisHint).toBe(
      'The line has a slope of −1; its intercepts on both axes give 1/f, so f = 1 / intercept.',
    );
    const concave = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-07-concave-lens');
    expect(concave?.principleAndFormula.formulas[2]).toBe(
      'Out of contact (separation d): 1/F = 1/f₁ + 1/f₂ − d / (f₁ f₂)',
    );
    const liquid = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-10-liquid-lens');
    expect(liquid?.shortDescription).toContain('plano-concave');
    expect(liquid?.shortDescription).not.toContain('plano-convex');
    expect(liquid?.principleAndFormula.summary).toContain('plano-concave');
    expect(liquid?.principleAndFormula.summary).not.toContain('plano-convex');
    const liquidRow = syllabusIndex.labs.find((entry) => entry.id === 'phy-b-10-liquid-lens');
    expect(liquidRow?.shortDescription).toContain('plano-concave');
    expect(liquidRow?.shortDescription).not.toContain('plano-convex');
  });

  it('completes vivaBank (4), faultDebugger (3) and videoSlot on all five rows', () => {
    for (const id of ids) {
      const lab = physicsCatalog.labs.find((entry) => entry.id === id);
      expect(lab?.vivaBank, id).toHaveLength(4);
      expect(lab?.faultDebugger, id).toHaveLength(3);
      expect(lab?.videoSlot, id).toBeNull();
      const p = prefix[id];
      expect(lab?.vivaBank.map((item) => item.id)).toEqual([
        p + '-v1',
        p + '-v2',
        p + '-v3',
        p + '-v4',
      ]);
      expect(lab?.faultDebugger.map((item) => item.id)).toEqual([
        p + '-f1',
        p + '-f2',
        p + '-f3',
      ]);
      expect(lab?.vivaBank.map((item) => item.difficulty)).toEqual([
        'easy',
        'easy',
        'medium',
        'medium',
      ]);
      for (const item of lab?.vivaBank ?? []) {
        expect(item.question.length).toBeGreaterThan(8);
        expect(item.answer.length).toBeGreaterThan(8);
      }
      for (const item of lab?.faultDebugger ?? []) {
        expect(item.symptom.length).toBeGreaterThan(8);
        expect(item.cause.length).toBeGreaterThan(8);
        expect(item.fix.length).toBeGreaterThan(8);
      }
    }
  });

  it('completes recordBlueprint while keeping apparatus and procedure byte-identical', () => {
    const preserved: Record<string, { apparatus: string[]; procedure: string[] }> = {
      'phy-b-05-convex-lens': {
        apparatus: ['Optical bench with uprights', 'Convex lens with holder', 'Two needles with holders'],
        procedure: [
          'Find the rough focal length of the lens by focusing the image of a distant object on a screen.',
          'Place the lens at the centre of the bench, the object needle beyond 2F and adjust the image needle until parallax between it and the inverted image disappears.',
          'Note the positions of the object needle, lens and image needle and compute u and v.',
          'Repeat for different object distances, compute f each time and plot 1/v against 1/u.',
        ],
      },
      'phy-b-06-concave-mirror': {
        apparatus: ['Concave mirror with holder', 'Optical bench with two needles', 'Metre scale and screen'],
        procedure: [
          'Place the concave mirror on the bench and find its rough focal length by focusing a distant object on a screen.',
          'Place the object needle beyond the centre of curvature and adjust the image needle until the parallax with the inverted real image vanishes.',
          'Record the positions of the mirror, object needle and image needle to obtain u and v.',
          'Repeat for different object distances, compute f each time and plot u against v.',
        ],
      },
      'phy-b-07-concave-lens': {
        apparatus: [
          'Convex lens and concave lens with holders',
          'Optical bench with two needles',
          'Metre scale',
        ],
        procedure: [
          'Find the focal length f₁ of the convex lens by the u–v method.',
          'Place the concave lens in contact with the convex lens and find the focal length F of the combination by the same method.',
          'Repeat with the lenses separated by a known distance for the out-of-contact method.',
          'Compute f₂ from the combined focal length and compare the values from both methods.',
        ],
      },
      'phy-b-10-liquid-lens': {
        apparatus: [
          'Convex lens with holder, plane mirror',
          'Given liquid (water) and a dropper',
          'Optical bench / needle arrangement, metre scale',
        ],
        procedure: [
          'Find the focal length f₁ of the convex lens using a plane mirror and a pin or the u–v method.',
          'Place a few drops of the liquid on the lens, put the plane mirror in contact with the liquid to spread it evenly, then remove the mirror.',
          'Find the focal length F of the convex lens–liquid lens combination by the same method.',
          'Compute f₂ and the refractive index of the liquid using the radius of curvature of the lens surface.',
        ],
      },
      'phy-b-08-prism': {
        apparatus: [
          'Glass prism',
          'Drawing board, white paper and pins',
          'Protractor, scale and pencil',
        ],
        procedure: [
          'Draw the outline ABC of the prism on the paper and mark a normal at point Q on face AB.',
          'Fix two pins P₁ and P₂ on one side of the incident ray and look from the other face through the prism to fix pins P₃ and P₄ in line with the refracted image.',
          'Join the pin marks to trace the ray, measure the angle of incidence and the angle of deviation, and produce the emergent ray backwards to measure d.',
          'Repeat for different angles of incidence, plot the i–d curve and find n from the minimum deviation.',
        ],
      },
    };
    for (const id of ids) {
      const lab = physicsCatalog.labs.find((entry) => entry.id === id);
      const blueprint = lab?.recordBlueprint;
      expect(blueprint?.apparatus, id).toEqual(preserved[id].apparatus);
      expect(blueprint?.procedure, id).toEqual(preserved[id].procedure);
      expect(blueprint?.aim, id).toBe(lab?.aim);
      expect(blueprint?.principle, id).toBe(lab?.principleAndFormula.summary);
      expect(blueprint?.formulas, id).toEqual(lab?.principleAndFormula.formulas);
      expect(blueprint?.diagramNote.length, id).toBeGreaterThan(40);
      expect(blueprint?.tabularNote.length, id).toBeGreaterThan(40);
      expect(blueprint?.calculation.length, id).toBeGreaterThan(40);
      expect(blueprint?.result.length, id).toBeGreaterThan(30);
    }
  });

  it('flips the prism live with the completed 17-key shape and leaves the travelling-microscope row byte-identical and shell-ready', () => {
    const prism = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-08-prism');
    const tm = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-09-travelling-microscope');
    // prism row: live, 17 keys, completed viva / fault / video shape
    expect(prism?.status).toBe('live');
    expect(Object.keys(prism ?? {})).toHaveLength(17);
    expect(prism?.shortDescription).toBe(
      'Plot the angle of deviation against the angle of incidence for a prism and find its refractive index at minimum deviation.',
    );
    expect(prism?.vivaBank.map((item) => item.id)).toEqual([
      'phy-b-08-v1',
      'phy-b-08-v2',
      'phy-b-08-v3',
      'phy-b-08-v4',
    ]);
    expect(prism?.faultDebugger).toHaveLength(3);
    expect(prism?.faultDebugger.map((item) => item.id)).toEqual([
      'phy-b-08-f1',
      'phy-b-08-f2',
      'phy-b-08-f3',
    ]);
    expect(prism?.videoSlot).toBeNull();
    // travelling microscope row: untouched shell-ready 14-key object
    expect(tm?.status).toBe('shell-ready');
    expect(Object.keys(tm ?? {})).toHaveLength(14);
    expect(tm?.vivaBank).toBeUndefined();
    expect(tm?.faultDebugger).toBeUndefined();
    expect(tm?.videoSlot).toBeUndefined();
    expect(Object.keys(tm?.recordBlueprint ?? {})).toEqual(['apparatus', 'procedure']);
    expect(tm?.shortDescription).toBe(
      'Measure the real and apparent thickness of a glass slab with a travelling microscope and find its refractive index.',
    );
    expect(tm?.observationSchema.map((col) => [col.key, col.label, col.unit])).toEqual([
      ['x1', 'Microscope reading on the mark x₁', 'cm'],
      ['x2', 'Reading on top of the slab x₂', 'cm'],
      ['x3', 'Reading on bottom of the slab x₃', 'cm'],
      ['n', 'Refractive index n', ''],
    ]);
    expect(tm?.graphSchema).toBeNull();
    const prismRow = syllabusIndex.labs.find((entry) => entry.id === 'phy-b-08-prism');
    const tmRow = syllabusIndex.labs.find((entry) => entry.id === 'phy-b-09-travelling-microscope');
    expect(prismRow?.status).toBe('live');
    expect(tmRow?.status).toBe('shell-ready');
    expect(tmRow?.shortDescription).toBe(
      'Measure the real and apparent thickness of a glass slab with a travelling microscope and find its refractive index.',
    );
  });

  it('keeps the physics rubric, section order and version untouched', () => {
    expect(physicsCatalog.rubric.totalMarks).toBe(40);
    expect(physicsCatalog.rubric.recordMarks).toBe(4);
    expect(physicsCatalog.rubric.criteria.map((c) => c.marks)).toEqual([5, 2, 6, 4, 1, 4]);
    expect(physicsCatalog.rubric.criteria.every((c) => c.verified)).toBe(true);
    expect(physicsCatalog.sectionOrder).toEqual(['A', 'B']);
    expect(physicsCatalog.version).toBe('1.0.0');
  });

  it('flips the five index rows live while the other live physics rows and counts stay put', () => {
    for (const id of ids) {
      const row = syllabusIndex.labs.find((entry) => entry.id === id);
      expect(row?.status, id).toBe('live');
      expect(row?.marks, id).toBe(18);
      expect(row?.apparatusId, id).toBe('app-optical-bench');
    }
    for (const id of [
      'phy-b-01-ohms-law',
      'phy-b-02-metre-bridge',
      'phy-b-03-potentiometer',
      'phy-b-04-galvanometer',
      'phy-b-08-prism',
      'phy-b-11-diode-zener',
    ]) {
      expect(syllabusIndex.labs.find((entry) => entry.id === id)?.status, id).toBe('live');
    }
    expect(syllabusIndex.labs.filter((entry) => entry.subject === 'physics')).toHaveLength(26);
    expect(syllabusIndex.labs.filter((entry) => entry.subject === 'physics' && entry.status === 'live')).toHaveLength(13);
    expect(syllabusIndex.subjects.find((entry) => entry.subject === 'physics')?.labCount).toBe(26);
  });

  it('uses only non-blue six-digit hex literals in every palette', () => {
    const engineHexes = listOpticalBenchHexes();
    expect(engineHexes.length).toBeGreaterThan(10);
    for (const hex of engineHexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    expect(engineHexes).toContain('#1A1412');
    expect(engineHexes).toContain('#F3722C');
    const presetHexes = listOpticalBenchPresetHexes();
    expect(presetHexes.length).toBeGreaterThanOrEqual(engineHexes.length);
    for (const hex of presetHexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    for (const hex of OB_PALETTE_HEXES) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
  });

  it('keeps every rig module free of blue utilities, external URLs, Malayalam, governance refs and unseeded randomness', () => {
    const files = Object.entries(RAW_SOURCE);
    expect(files.length).toBeGreaterThanOrEqual(11);
    for (const suffix of ['CoachStrip.tsx', 'PrismBoard.tsx', 'PrismBoardSvg.tsx']) {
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
  });

  it('keeps the rig modules deterministic (no unseeded random) and single-voice', () => {
    for (const [path, content] of Object.entries(RAW_SOURCE)) {
      expect(content.includes('Math.' + 'random'), path).toBe(false);
      expect(content.includes('roastTier'), path).toBe(false);
    }
  });
});

/* ================================ 13 ==================================== */

describe('13. Prism pin-board constants, salts & dormant zero stream', () => {
  it('locks the prism constants (A = 60, mu grid, dial domains, tolerances)', () => {
    expect(PRISM_A_DEG).toBe(60);
    expect(PRISM_MU_MIN_THOUSANDTHS).toBe(1450);
    expect(PRISM_MU_MAX_THOUSANDTHS).toBe(1600);
    expect(PRISM_I_BASE_MIN_DEG).toBe(40);
    expect(PRISM_I_BASE_MAX_DEG).toBe(44);
    expect(PRISM_I_STEP_CHOICES).toEqual([4, 5]);
    expect(PRISM_I_DIAL_MIN_DEG).toBe(40);
    expect(PRISM_I_DIAL_MAX_DEG).toBe(75);
    expect(PRISM_PARK_MIN_DEG).toBe(25);
    expect(PRISM_PARK_MAX_DEG).toBe(75);
    expect(PRISM_LC_DEG).toBe(1);
    expect(PRISM_I_TOL_DEG).toBe(1);
    expect(PRISM_D_TOL_DEG).toBe(0.5);
    expect(PRISM_PARK_TOL_DEG).toBe(0.5);
    expect(PRISM_DMIN_TOL_DEG).toBe(1);
    expect(PRISM_SIGHT_CAP_DEG).toBe(20);
    // anti-TIR-probe floor: the dial never reaches the worst-case emergence boundary
    expect(PRISM_I_DIAL_MIN_DEG).toBeGreaterThan(35.6);
    expect(prismTrace(PRISM_I_DIAL_MIN_DEG, 1.6, PRISM_A_DEG)).not.toBeNull();
    expect(prismTrace(35.5, 1.6, PRISM_A_DEG)).toBeNull();
  });

  it('keeps the two new prism XOR salts distinct from the ten needle-bench salts', () => {
    const all = [
      OB_ZERO_XOR,
      OB_PARALLAX_XOR,
      CL_VIVA_XOR,
      CL_ORDER_XOR,
      MIR_VIVA_XOR,
      MIR_ORDER_XOR,
      CCL_VIVA_XOR,
      CCL_ORDER_XOR,
      LL_VIVA_XOR,
      LL_ORDER_XOR,
      PR_VIVA_XOR,
      PR_ORDER_XOR,
    ];
    expect(new Set(all).size).toBe(12);
    for (const salt of [PR_VIVA_XOR, PR_ORDER_XOR]) {
      expect(Number.isInteger(salt)).toBe(true);
      expect(salt).toBeGreaterThan(0);
      expect(salt).toBeLessThanOrEqual(0xffffffff);
    }
    expect(PR_VIVA_XOR).not.toBe(PR_ORDER_XOR);
  });

  it('keeps the protractor zero stream dormant at 0 and bounded ±[1, 2] when enabled', () => {
    expect(computeProtractorZeroDeg(7, false)).toBe(0);
    for (let seed = 1; seed <= 40; seed += 1) {
      const value = computeProtractorZeroDeg(seed, true);
      expect(Number.isInteger(value)).toBe(true);
      expect(Math.abs(value)).toBeGreaterThanOrEqual(1);
      expect(Math.abs(value)).toBeLessThanOrEqual(2);
      expect(computeProtractorZeroDeg(seed, true)).toBe(value);
    }
  });
});

/* ================================ 14 ==================================== */

describe('14. Prism math (two-face chain, minimum deviation, drift, degree parser)', () => {
  it('traces the two-face Snell chain on every guided chip', () => {
    const expected = [
      [40, 25.374, 34.626, 58.466, 38.466],
      [45, 28.126, 31.874, 52.381, 37.381],
      [50, 30.71, 29.29, 47.209, 37.209],
      [55, 33.1, 26.9, 42.738, 37.738],
      [60, 35.264, 24.736, 38.877, 38.877],
      [65, 37.172, 22.828, 35.588, 40.588],
    ] as const;
    for (const [i, r1, r2, i2, d] of expected) {
      const trace = prismTrace(i, 1.5, 60);
      expect(trace, 'i=' + i).not.toBeNull();
      expect(trace?.r1Deg ?? 0).toBeCloseTo(r1, 3);
      expect(trace?.r2Deg ?? 0).toBeCloseTo(r2, 3);
      expect(trace?.i2Deg ?? 0).toBeCloseTo(i2, 3);
      expect(trace?.dDeg ?? 0).toBeCloseTo(d, 3);
      expect(trace?.dDeg ?? 0).toBeCloseTo(i + (trace?.i2Deg ?? 0) - 60, 9);
      expect((trace?.r1Deg ?? 0) + (trace?.r2Deg ?? 0)).toBeCloseTo(60, 9);
    }
  });

  it('returns null on total internal reflection and degenerate input (never NaN)', () => {
    expect(prismTrace(30, 1.6, 60)).toBeNull();
    expect(prismTrace(35, 1.6, 60)).toBeNull();
    expect(prismTrace(40, 1.6, 60)).not.toBeNull();
    expect(prismTrace(Number.NaN, 1.5, 60)).toBeNull();
    expect(prismTrace(40, Number.NaN, 60)).toBeNull();
    expect(prismTrace(40, 1.5, Number.NaN)).toBeNull();
    expect(prismTrace(0, 1.5, 60)).toBeNull();
    expect(prismTrace(-40, 1.5, 60)).toBeNull();
    expect(prismTrace(90, 1.5, 60)).toBeNull();
    expect(prismTrace(40, 1, 60)).toBeNull();
    expect(prismTrace(40, 1.5, 0)).toBeNull();
    expect(prismTrace(40, 1.5, 180)).toBeNull();
    expect(prismTrace(40, 1.5, 5)).toBeNull();
  });

  it('inverts the minimum-deviation formulas (D_m, i_min, n) and recovers the guided index', () => {
    expect(prismMinDeviationDeg(1.5, 60)).toBeCloseTo(37.1808, 4);
    expect(prismMinIncidenceDeg(60, 37.1808)).toBeCloseTo(48.5904, 4);
    expect(prismRefractiveIndex(60, 37.1808)).toBeCloseTo(1.5, 4);
    expect(prismRefractiveIndex(60, 37)).toBeCloseTo(1.498, 3);
    expect(prismMinDeviationDeg(Number.NaN, 60)).toBe(0);
    expect(prismMinDeviationDeg(1.5, 0)).toBe(0);
    expect(prismMinDeviationDeg(1.5, 180)).toBe(0);
    expect(prismMinDeviationDeg(0.5, 60)).toBe(0);
    expect(prismMinIncidenceDeg(0, 37)).toBe(0);
    expect(prismMinIncidenceDeg(60, Number.NaN)).toBe(0);
    expect(prismRefractiveIndex(0, 37)).toBe(0);
    expect(prismRefractiveIndex(60, Number.NaN)).toBe(0);
  });

  it('snaps both dials to integer degrees inside their domains', () => {
    expect(clampPrismIncidenceDeg(39.6)).toBe(40);
    expect(clampPrismIncidenceDeg(50.4)).toBe(50);
    expect(clampPrismIncidenceDeg(90)).toBe(75);
    expect(clampPrismIncidenceDeg(40)).toBe(40);
    expect(clampPrismIncidenceDeg(Number.NaN)).toBe(40);
    expect(clampPrismParkDeg(10)).toBe(25);
    expect(clampPrismParkDeg(58)).toBe(58);
    expect(clampPrismParkDeg(99)).toBe(75);
    expect(clampPrismParkDeg(Number.NaN)).toBe(25);
  });

  it('computes the relative sighting drift: zero at eye 0, sign-flips, grows with |eye|', () => {
    expect(prismSightingGapDeg(58, 58.4656, 0)).toBe(0);
    expect(prismSightingGapDeg(58, 58.4656, 15)).toBeLessThan(0);
    expect(prismSightingGapDeg(60, 58.4656, 15)).toBeGreaterThan(0);
    expect(prismSightingGapDeg(58, 58.4656, 15)).toBe(prismSightingGapDeg(58, 58.4656, -15));
    expect(Math.abs(prismSightingGapDeg(70, 58.4656, 20))).toBeGreaterThan(
      Math.abs(prismSightingGapDeg(70, 58.4656, 10)),
    );
    expect(Math.abs(prismSightingGapDeg(0, 60, 20))).toBeLessThanOrEqual(PRISM_SIGHT_CAP_DEG);
    expect(prismSightingGapDeg(Number.NaN, 58, 15)).toBe(0);
    expect(prismSightingGapDeg(58, Number.NaN, 15)).toBe(0);
    expect(prismSightingGapDeg(58, 58.4656, Number.NaN)).toBe(0);
    expect(Number.isNaN(prismSightingGapDeg(58.4656, 58.4656, 15))).toBe(false);
    expect(prismSightingGapDeg(58.4656, 58.4656, 15)).toBe(0);
  });

  it('parses degree cells: bare numbers, the ° sign, deg/degree/degrees; rejects other units', () => {
    expect(parseDegreeInput('40')).toBe(40);
    expect(parseDegreeInput('37.5')).toBe(37.5);
    expect(parseDegreeInput('38°')).toBe(38);
    expect(parseDegreeInput('38 °')).toBe(38);
    expect(parseDegreeInput('38 deg')).toBe(38);
    expect(parseDegreeInput('38 DEG')).toBe(38);
    expect(parseDegreeInput('38 degree')).toBe(38);
    expect(parseDegreeInput('38 degrees')).toBe(38);
    expect(parseDegreeInput('−2°')).toBe(-2);
    expect(parseDegreeInput('-2')).toBe(-2);
    expect(parseDegreeInput('38 cm')).toBeNull();
    expect(parseDegreeInput('38 rad')).toBeNull();
    expect(parseDegreeInput('')).toBeNull();
    expect(parseDegreeInput('abc')).toBeNull();
    expect(parseDegreeInput('°')).toBeNull();
  });
});

/* ================================ 15 ==================================== */

describe('15. Prism seeding & bounds', () => {
  it('is deterministic per seed and varies across seeds', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generatePrismSpec(seed, 'exam')).toEqual(generatePrismSpec(seed, 'exam'));
    }
    const seen = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      seen.add(JSON.stringify(generatePrismSpec(seed, 'exam')));
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(generatePrismSpec(5, 'learn')).toEqual(LEARN_PRISM);
    expect(generatePrismSpec(5, 'auto-demo')).toEqual(LEARN_PRISM);
  });

  it('locks the guided prism benchmark to the exact table', () => {
    expect(LEARN_PRISM.mu).toBe(1.5);
    expect(LEARN_PRISM.aDeg).toBe(60);
    expect(LEARN_PRISM.dMinDeg).toBeCloseTo(37.1808, 4);
    expect(LEARN_PRISM.iMinDeg).toBeCloseTo(48.5904, 4);
    expect(LEARN_PRISM.chips).toHaveLength(TRIAL_COUNT);
    expect(LEARN_PRISM.chips.map((c) => c.iDeg)).toEqual([40, 45, 50, 55, 60, 65]);
    const expected = [
      [58.466, 38.466],
      [52.381, 37.381],
      [47.209, 37.209],
      [42.738, 37.738],
      [38.877, 38.877],
      [35.588, 40.588],
    ] as const;
    LEARN_PRISM.chips.forEach((chip, index) => {
      expect(chip.chip).toBe(index + 1);
      expect(chip.i2Deg).toBeCloseTo(expected[index][0], 3);
      expect(chip.dDeg).toBeCloseTo(expected[index][1], 3);
    });
  });

  it('keeps every prism exam seed inside the proven bounds over 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generatePrismSpec(seed, 'exam');
      expect(spec.aDeg).toBe(60);
      expect(spec.mu).toBeGreaterThanOrEqual(1.45 - 1e-9);
      expect(spec.mu).toBeLessThanOrEqual(1.6 + 1e-9);
      expect(Math.round(spec.mu * 1000) / 1000).toBeCloseTo(spec.mu, 9);
      // analytic bounds: D_m in [32.9377, 46.2602], i_min in [46.4688, 53.1301]
      expect(spec.dMinDeg).toBeGreaterThanOrEqual(32.93);
      expect(spec.dMinDeg).toBeLessThanOrEqual(46.27);
      expect(spec.iMinDeg).toBeGreaterThanOrEqual(46.46);
      expect(spec.iMinDeg).toBeLessThanOrEqual(53.14);
      expect(spec.iMinDeg).toBeCloseTo((60 + spec.dMinDeg) / 2, 9);
      expect(spec.chips).toHaveLength(TRIAL_COUNT);
      let prevI = 0;
      let step = 0;
      spec.chips.forEach((chip, index) => {
        expect(chip.chip).toBe(index + 1);
        expect(Number.isInteger(chip.iDeg)).toBe(true);
        expect(chip.iDeg).toBeGreaterThanOrEqual(40);
        expect(chip.iDeg).toBeLessThanOrEqual(69);
        if (index > 0) {
          const delta = chip.iDeg - prevI;
          if (index === 1) step = delta;
          expect(delta).toBe(step);
          expect([4, 5]).toContain(delta);
        } else {
          expect(chip.iDeg).toBeGreaterThanOrEqual(PRISM_I_BASE_MIN_DEG);
          expect(chip.iDeg).toBeLessThanOrEqual(PRISM_I_BASE_MAX_DEG);
        }
        prevI = chip.iDeg;
        // every chip is emergent by construction (i >= 40 clears the 35.60 deg worst-case floor)
        const trace = prismTrace(chip.iDeg, spec.mu, spec.aDeg);
        expect(trace).not.toBeNull();
        expect(chip.i2Deg).toBeCloseTo(trace?.i2Deg ?? 0, 9);
        expect(chip.dDeg).toBeCloseTo(trace?.dDeg ?? 0, 9);
        expect(chip.dDeg).toBeGreaterThanOrEqual(32.9);
        expect(chip.dDeg).toBeLessThanOrEqual(51.4);
        expect(Math.abs(Math.round(chip.dDeg) - chip.dDeg)).toBeLessThanOrEqual(0.5 + 1e-9);
        expect(Math.abs(Math.round(chip.i2Deg) - chip.i2Deg)).toBeLessThanOrEqual(0.5 + 1e-9);
        expect(Number.isFinite(chip.iDeg)).toBe(true);
        expect(Number.isFinite(chip.i2Deg)).toBe(true);
        expect(Number.isFinite(chip.dDeg)).toBe(true);
      });
      // the dip of the U is always bracketed inside the chip window
      expect(spec.chips[0].iDeg).toBeLessThanOrEqual(spec.iMinDeg);
      expect(spec.iMinDeg).toBeLessThanOrEqual(spec.chips[TRIAL_COUNT - 1].iDeg);
      expect(Number.isFinite(spec.dMinDeg)).toBe(true);
      expect(Number.isFinite(spec.iMinDeg)).toBe(true);
    }
  });
});

/* ================================ 16 ==================================== */

describe('16. Prism grading', () => {
  it('awards 18/18 distinction with the 5/2/6/4/1 breakdown for a perfect guided attempt', () => {
    const result = gradePrismAttempt(perfectPrismInput());
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.percentage).toBe(100);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(itemEarned(result, 'formula')).toBe(5);
    expect(itemEarned(result, 'setup')).toBe(2);
    expect(itemEarned(result, 'performance')).toBe(6);
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(itemEarned(result, 'viva')).toBe(1);
    expect(result.notes).toEqual([]);
    expect(result.trueValues.mu).toBeCloseTo(1.5, 9);
    expect(result.trueValues.aDeg).toBe(60);
    expect(result.trueValues.dMinDeg).toBeCloseTo(37.1808, 4);
    expect(result.rowResults).toHaveLength(TRIAL_COUNT);
  });

  it('drops the setup mark for a wrong arrangement or a bad protractor zero', () => {
    const wrongArrangement = gradePrismAttempt({
      ...perfectPrismInput(),
      arrangementVerified: false,
    });
    expect(itemEarned(wrongArrangement, 'setup')).toBe(1);
    expect(wrongArrangement.breakdown.earnedTotal).toBe(17);
    const wrongZero = gradePrismAttempt({ ...perfectPrismInput(), enteredZeroCorrectionDeg: 2 });
    expect(itemEarned(wrongZero, 'setup')).toBe(1);
    const both = gradePrismAttempt({
      ...perfectPrismInput(),
      arrangementVerified: false,
      enteredZeroCorrectionDeg: null,
    });
    expect(itemEarned(both, 'setup')).toBe(0);
    const withinLc = gradePrismAttempt({ ...perfectPrismInput(), enteredZeroCorrectionDeg: 1 });
    expect(itemEarned(withinLc, 'setup')).toBe(2);
  });

  it('enforces the per-row typed-i, typed-d and pin-park conditions', () => {
    const base = perfectPrismInput();
    const iOff = gradePrismAttempt({
      ...base,
      rows: base.rows.map((row, i) => (i === 0 ? { ...row, iRaw: '45' } : row)),
    });
    expect(iOff.rowResults[0].iOk).toBe(false);
    expect(iOff.rowResults[0].ok).toBe(false);
    expect(itemEarned(iOff, 'performance')).toBe(5);

    const dOff = gradePrismAttempt({
      ...base,
      rows: base.rows.map((row, i) => (i === 1 ? { ...row, dRaw: '40' } : row)),
    });
    expect(dOff.rowResults[1].dOk).toBe(false);
    expect(itemEarned(dOff, 'performance')).toBe(5);

    const unparked = gradePrismAttempt({
      ...base,
      truths: base.truths.map((truth, i) =>
        i === 3 ? { ...truth, parkDeg: Math.round(truth.i2Deg) + 2 } : truth,
      ),
    });
    expect(unparked.rowResults[3].parkOk).toBe(false);
    expect(unparked.rowResults[3].ok).toBe(false);
    expect(unparked.notes).toContain('pins_not_aligned');
    expect(itemEarned(unparked, 'performance')).toBe(5);

    const reused = gradePrismAttempt({
      ...base,
      rows: base.rows.map((row, i) => (i === 2 ? { ...row, trialSlot: 1 } : row)),
    });
    expect(reused.rowResults[2].reused).toBe(true);
    expect(reused.notes).toContain('trial_slot_reused');
    expect(itemEarned(reused, 'performance')).toBe(5);
  });

  it('weights n at 2 marks, tolerances D at ±1° and accepts a bare number in the degree cell', () => {
    const base = perfectPrismInput();
    const badN = gradePrismAttempt({ ...base, n: '1.90' });
    expect(itemEarned(badN, 'calculation')).toBe(2);
    expect(badN.breakdown.earnedTotal).toBe(16);
    expect(badN.breakdown.items.find((item) => item.id === 'calculation')?.maxMarks).toBe(4);
    expect(itemEarned(gradePrismAttempt({ ...base, n: '1.53' }), 'calculation')).toBe(4);
    expect(itemEarned(gradePrismAttempt({ ...base, n: '1.40' }), 'calculation')).toBe(2);
    expect(itemEarned(gradePrismAttempt({ ...base, dMin: '37' }), 'calculation')).toBe(4);
    expect(itemEarned(gradePrismAttempt({ ...base, dMin: '37.2' }), 'calculation')).toBe(4);
    const badD = gradePrismAttempt({ ...base, dMin: '35' });
    expect(badD.breakdown.earnedTotal).toBe(17);
    expect(itemEarned(badD, 'calculation')).toBe(3);
    const bare = gradePrismAttempt({ ...base, dMin: '37', n: '1.50' });
    expect(itemEarned(bare, 'calculation')).toBe(4);
    expect(bare.notes).not.toContain('missing_or_wrong_unit');
    const wrongUnit = gradePrismAttempt({ ...base, dMin: '37 cm' });
    expect(itemEarned(wrongUnit, 'calculation')).toBe(2);
    expect(wrongUnit.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(gradePrismAttempt({ ...base, dMin: '', n: '' }), 'calculation')).toBe(0);
    expect(gradePrismAttempt({ ...base, vivaCorrect: false }).breakdown.earnedTotal).toBe(17);
  });

  it('scores an empty attempt 0 / empty / NaN-free', () => {
    const result = gradePrismAttempt(emptyPrismInput());
    expect(result.breakdown.earnedTotal).toBe(0);
    expect(result.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(result.breakdown.percentage)).toBe(false);
    expect(result.breakdown.percentage).toBe(0);
  });

  it('grades every seeded prism attempt finitely over 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generatePrismSpec(seed, 'exam');
      const perfect = gradePrismAttempt(perfectPrismInput(spec));
      expect(perfect.breakdown.earnedTotal).toBe(18);
      expect(Number.isNaN(perfect.breakdown.percentage)).toBe(false);
      for (const item of perfect.breakdown.items) expect(Number.isFinite(item.earned)).toBe(true);
      for (const verdict of perfect.rowResults) {
        expect(verdict.ok).toBe(true);
        expect(Number.isFinite(verdict.trialSlot)).toBe(true);
      }
      const empty = gradePrismAttempt(emptyPrismInput(spec));
      expect(empty.breakdown.earnedTotal).toBe(0);
      expect(Number.isNaN(empty.breakdown.percentage)).toBe(false);
    }
  });
});

/* ================================ 17 ==================================== */

describe('17. Prism viva pool & arrangement shuffle', () => {
  it('ships four unique prism MCQs distinct from the needle-bench pools', () => {
    expect(PR_VIVA_POOL).toHaveLength(4);
    expect(PR_VIVA_POOL.map((p) => p.id)).toEqual(['pr-v1', 'pr-v2', 'pr-v3', 'pr-v4']);
    for (const prompt of PR_VIVA_POOL) {
      expect(prompt.correctIndex).toBe(0);
      expect(prompt.options).toHaveLength(4);
      expect(new Set(prompt.options).size).toBe(4);
      expect(prompt.question.length).toBeGreaterThan(8);
      expect(prompt.explanation.length).toBeGreaterThan(8);
    }
    const questions = new Set(
      [...CL_VIVA_POOL, ...MIR_VIVA_POOL, ...CCL_VIVA_POOL, ...LL_VIVA_POOL, ...PR_VIVA_POOL].map(
        (p) => p.question,
      ),
    );
    expect(questions.size).toBe(20);
    const optionSets = [CL_VIVA_POOL, MIR_VIVA_POOL, CCL_VIVA_POOL, LL_VIVA_POOL].map((pool) =>
      JSON.stringify(pool.map((p) => p.options)),
    );
    expect(optionSets).not.toContain(JSON.stringify(PR_VIVA_POOL.map((p) => p.options)));
  });

  it('shuffles the prism viva options deterministically and never fixes the position', () => {
    expect(pickPrismViva(123)).toEqual(pickPrismViva(123));
    const positions = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const prompt = pickPrismViva(seed);
      expect(prompt.correctIndex).toBeGreaterThanOrEqual(0);
      expect(prompt.correctIndex).toBeLessThan(prompt.options.length);
      expect(prompt.options).toHaveLength(4);
      positions.add(prompt.correctIndex);
      const source = PR_VIVA_POOL.find((p) => p.id === prompt.id);
      expect(source).toBeDefined();
      expect(prompt.options[prompt.correctIndex]).toBe(source?.options[0]);
    }
    expect(positions.size).toBeGreaterThan(1);
  });

  it('shuffles the three prism arrangement options deterministically as a permutation', () => {
    expect(PR_ARRANGEMENT_IDS).toHaveLength(3);
    expect(new Set(PR_ARRANGEMENT_IDS).size).toBe(3);
    expect(PR_ARRANGEMENT_IDS[0]).toBe('pr-correct');
    expect(PRISM_PRESET.arrangementOptions.correctId).toBe('pr-correct');
    expect([...PRISM_PRESET.arrangementOptions.ids]).toEqual([...PR_ARRANGEMENT_IDS]);
    expect(prArrangementOrder(42)).toEqual(prArrangementOrder(42));
    const orders = new Set<string>();
    for (let seed = 1; seed <= 20; seed += 1) {
      const order = prArrangementOrder(seed);
      expect([...order].sort()).toEqual([...PR_ARRANGEMENT_IDS].sort());
      orders.add(order.join(','));
    }
    expect(orders.size).toBeGreaterThan(1);
  });
});
