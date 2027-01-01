import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import catalogJson from '@data/syllabus/physics/catalog.json';
import indexJson from '@/data/syllabusIndex.data.json';
import { hasApparatus } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import {
  BS_ARRANGEMENT_IDS,
  BS_DELTA_LARGE_G,
  BS_DELTA_MAX_G,
  BS_DELTA_SMALL_G,
  BS_LC_DIV,
  BS_MASS_LC_G,
  BS_MASS_MAX_CENTI,
  BS_MASS_MIN_CENTI,
  BS_MASS_TOL_G,
  BS_MILLI_MAX,
  BS_MILLI_MIN,
  BS_ORDER_XOR,
  BS_REST_TOL_DIV,
  BS_SCALE_MAX_DIV,
  BS_SCALE_MIN_DIV,
  BS_SENSITIVITY_DIV_PER_G,
  BS_SWING_AMPLITUDE_DIV,
  BS_TRIAL_COUNT,
  BS_VIVA_POOL,
  BS_VIVA_XOR,
  BS_WEIGHT_BOX,
  BS_ZERO_XOR,
  LEARN_BALANCE,
  LEARN_MOMENT,
  LEARN_PARALLELOGRAM,
  MOM_ARRANGEMENT_IDS,
  MOM_CG_CM,
  MOM_DIST_MAX_CM,
  MOM_DIST_MIN_CM,
  MOM_DIST_TOL_CM,
  MOM_D_POSITIONS,
  MOM_GUARD_BAND_G,
  MOM_GUIDED_W_G,
  MOM_MASS_MAX_G,
  MOM_MASS_MIN_G,
  MOM_MASS_TOL_G,
  MOM_ORDER_XOR,
  MOM_SPEC_XOR,
  MOM_TRIAL_COUNT,
  MOM_VIVA_POOL,
  MOM_VIVA_XOR,
  MOM_W_MAX_G,
  MOM_W_MIN_G,
  MOM_W_TOL_G,
  MOM_ZERO_TOL_CM,
  PLG_ARRANGEMENT_IDS,
  PLG_FAMILIES,
  PLG_FAMILY_IDS,
  PLG_GUARD_BAND_GWT,
  PLG_GUIDED_W_GWT,
  PLG_ORDER_XOR,
  PLG_PQ_TOL_GWT,
  PLG_RCALC_TOL_GWT,
  PLG_SPEC_XOR,
  PLG_THETA_TOL_DEG,
  PLG_TRIAL_COUNT,
  PLG_VIVA_POOL,
  PLG_VIVA_XOR,
  PLG_W_TOL_GWT,
  PLG_MB_PALETTE_ADDITIONS,
  balanceArrangementOrder,
  balanceExtremesDiv,
  balanceInterpolatedMassG,
  balanceRestDiv,
  balanceTrueRestDiv,
  boxMassRangeG,
  composeBoxMass,
  computeBalanceZeroDiv,
  computeMomentZeroCm,
  enumerateMomentChips,
  generateBalanceSpec,
  generateMomentSpec,
  generateParallelogramSpec,
  gradeBalanceAttempt,
  gradeMomentAttempt,
  gradeParallelogramAttempt,
  isBracketingPair,
  listBalanceScaleHexes,
  momentArrangementOrder,
  momentNetGcm,
  parallelogramArrangementOrder,
  parallelogramRealizable,
  parallelogramResultantGwt,
  parallelogramThetaDeg,
  parseCmInput,
  parseDegreeInput,
  parseDivInput,
  parseGWtInput,
  parseMassInput,
  pickBalanceViva,
  pickMomentViva,
  pickParallelogramViva,
  type BalanceAttemptInput,
  type BalanceAttemptRow,
  type BalanceChip,
  type BalanceRowTruth,
  type BalanceSpec,
  type MomentAttemptInput,
  type MomentAttemptRow,
  type MomentChip,
  type MomentFormulaChecks,
  type MomentRowTruth,
  type MomentSpec,
  type ParallelogramAttemptInput,
  type ParallelogramAttemptRow,
  type ParallelogramChip,
  type ParallelogramFormulaChecks,
  type ParallelogramRowTruth,
  type ParallelogramSpec,
} from '../engine';
import {
  BALANCE_COACH_STEPS,
  BALANCE_DEMO_FRAMES,
} from '../balanceScaleCoachSteps';
import {
  BALANCE_POINTER_SCALE_SPEC,
  BALANCE_PRESET,
  BALANCE_SCALE_PRESETS,
  BS_PALETTE_HEXES,
  getBalanceScalePreset,
  listBalanceScalePresetHexes,
} from '../balanceScalePresets';
import {
  PARALLELOGRAM_COACH_STEPS,
  PARALLELOGRAM_PRESET,
  PLG_DEMO_FRAMES,
} from '../parallelogramLawLab';
import {
  MB_DEMO_FRAMES,
  MOMENT_BAR_PRESET,
  MOMENT_COACH_STEPS,
} from '../momentBarLab';
import { BalanceScaleSvg } from '../BalanceScaleSvg';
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

/** Raw source text of every balance-scale module (no node:fs needed). */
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

function signed(value: number): string {
  return (value > 0 ? '+' : '') + value.toFixed(1);
}

function chipTruth(chip: BalanceChip): BalanceRowTruth {
  return {
    smallerMassG: chip.baseMassG,
    largerMassG: chip.largerMassG,
    restSmallerDiv: chip.restSmallerDiv,
    restLargerDiv: chip.restLargerDiv,
    pegged: false,
  };
}

function perfectRows(spec: BalanceSpec): BalanceAttemptRow[] {
  return spec.chips.map((chip) => ({
    trialSlot: chip.chip,
    panMassRaw: chip.baseMassG.toFixed(2) + ' g',
    restLeftRaw: signed(chip.restSmallerDiv) + ' div',
    restRightRaw: signed(chip.restLargerDiv) + ' div',
  }));
}

function perfectInput(spec: BalanceSpec = LEARN_BALANCE): BalanceAttemptInput {
  return {
    spec,
    trueZeroDiv: 0,
    formulaFlags: {
      massAtBalance: true,
      restPositionMean: true,
      zeroRestPrinciple: true,
      comparatorPrinciple: true,
    },
    arrangementVerified: true,
    enteredZeroDiv: 0,
    rows: perfectRows(spec),
    truths: spec.chips.map(chipTruth),
    massResult: spec.trueMassG.toFixed(3) + ' g',
    vivaCorrect: true,
  };
}

/* ================================ 1 ===================================== */

describe('1. Common-balance constants and XOR salts', () => {
  it('locks the pointer-scale, sensitivity, grid and tolerance constants', () => {
    expect(BS_SCALE_MIN_DIV).toBe(-10);
    expect(BS_SCALE_MAX_DIV).toBe(10);
    expect(BS_LC_DIV).toBe(0.1);
    expect(BS_SENSITIVITY_DIV_PER_G).toBe(100);
    expect(BS_SWING_AMPLITUDE_DIV).toBe(2.0);
    expect(BS_MASS_MIN_CENTI).toBe(2000);
    expect(BS_MASS_MAX_CENTI).toBe(5999);
    expect(BS_MILLI_MIN).toBe(1);
    expect(BS_MILLI_MAX).toBe(9);
    expect(BS_DELTA_SMALL_G).toBe(0.05);
    expect(BS_DELTA_LARGE_G).toBe(0.1);
    expect(BS_DELTA_MAX_G).toBe(0.1);
    expect(BS_MASS_LC_G).toBe(0.01);
    expect(BS_MASS_TOL_G).toBe(0.01);
    expect(BS_REST_TOL_DIV).toBe(0.1);
    expect(BS_TRIAL_COUNT).toBe(6);
  });

  it('ships the 16-chip standard weight box summing to 110 g + 1.10 g', () => {
    expect(BS_WEIGHT_BOX).toHaveLength(16);
    expect(new Set(BS_WEIGHT_BOX.map((chip) => chip.id)).size).toBe(16);
    const gSide = BS_WEIGHT_BOX.slice(0, 8).reduce((sum, chip) => sum + chip.grams, 0);
    const mgSide = BS_WEIGHT_BOX.slice(8).reduce((sum, chip) => sum + chip.grams, 0);
    expect(gSide).toBe(110);
    expect(mgSide).toBeCloseTo(1.1, 9);
    expect(gSide + mgSide).toBeCloseTo(111.1, 9);
    expect(BS_WEIGHT_BOX.map((chip) => chip.label)).toEqual([
      '50 g',
      '20 g',
      '20 g',
      '10 g',
      '5 g',
      '2 g',
      '2 g',
      '1 g',
      '500 mg',
      '200 mg',
      '200 mg',
      '100 mg',
      '50 mg',
      '20 mg',
      '20 mg',
      '10 mg',
    ]);
    expect(boxMassRangeG()).toEqual({ min: 0, max: 111.1 });
  });

  it('keeps the three XOR salts distinct, non-zero and unique across every rig', () => {
    const salts = [BS_ZERO_XOR, BS_VIVA_XOR, BS_ORDER_XOR];
    expect(new Set(salts).size).toBe(3);
    for (const salt of salts) {
      expect(Number.isInteger(salt)).toBe(true);
      expect(salt).toBeGreaterThan(0);
    }
    expect(BS_ZERO_XOR).toBe(0x62736101);
    expect(BS_VIVA_XOR).toBe(0x62736102);
    expect(BS_ORDER_XOR).toBe(0x62736103);

    const otherLiterals = new Set<string>();
    // The rig's own engine is keyed '../engine.ts'; every other rig is '../../<rig>/engine.ts'.
    const otherEngines = Object.entries(OTHER_RIG_ENGINES).filter(([path]) =>
      path.startsWith('../../'),
    );
    expect(otherEngines.length).toBeGreaterThanOrEqual(5);
    for (const [, content] of otherEngines) {
      for (const literal of content.match(/0x[0-9a-fA-F]{8}/g) ?? []) {
        otherLiterals.add(literal.toLowerCase());
      }
    }
    for (const salt of salts) {
      expect(otherLiterals.has('0x' + salt.toString(16).padStart(8, '0'))).toBe(false);
    }
  });
});

/* ================================ 2 ===================================== */

describe('2. Pointer math (derivations verified)', () => {
  it('is linear in the mass difference with the pointer-right-is-body-heavier sign convention', () => {
    const M = LEARN_BALANCE.trueMassG;
    expect(balanceRestDiv(25.34, M)).toBe(0.5);
    expect(balanceRestDiv(25.39, M)).toBe(-4.5);
    expect(balanceRestDiv(M, M)).toBe(0);
    expect(balanceTrueRestDiv(25.34, M)).toBe(0.5);
    // Linear: doubling the mass difference doubles the rest (inside the scale).
    expect(balanceTrueRestDiv(25.33, M)).toBe(1.5);
    expect(balanceTrueRestDiv(25.36, M)).toBe(-1.5);
    // Positive for the body side heavier (W < M), negative for the pan heavier (W > M).
    expect(balanceRestDiv(25.3, M)).toBeGreaterThan(0);
    expect(balanceRestDiv(25.4, M)).toBeLessThan(0);
    // Zero offset shifts the rest linearly.
    expect(balanceRestDiv(25.34, M, 0.2)).toBe(0.7);
  });

  it('clamps the displayed rest into the +/-10 div scale while the true rest stays unclamped', () => {
    const M = LEARN_BALANCE.trueMassG;
    expect(balanceRestDiv(20, M)).toBe(10);
    expect(balanceTrueRestDiv(20, M)).toBe(534.5);
    expect(balanceRestDiv(40, M)).toBe(-10);
    expect(balanceTrueRestDiv(40, M)).toBe(-1465.5);
    expect(balanceRestDiv(25.39, M)).toBe(-4.5);
  });

  it('is NaN-safe and returns 0 for degenerate inputs', () => {
    expect(balanceRestDiv(NaN, 25)).toBe(0);
    expect(balanceRestDiv(25, NaN)).toBe(0);
    expect(balanceRestDiv(25, 25, NaN)).toBe(0);
    expect(balanceRestDiv(25, Infinity)).toBe(0);
    expect(balanceRestDiv(-1, 25)).toBe(0);
    expect(balanceRestDiv(25, 0)).toBe(0);
    expect(balanceRestDiv(25, -5)).toBe(0);
    expect(balanceTrueRestDiv(NaN, 25)).toBe(0);
    expect(balanceTrueRestDiv(-3, 25)).toBe(0);
    expect(balanceExtremesDiv(NaN)).toEqual({ leftDiv: 0, rightDiv: 0 });
    expect(balanceExtremesDiv(0, NaN)).toEqual({ leftDiv: 0, rightDiv: 0 });
  });

  it('recovers the rest position from the swing extremes on every LEARN chip (catalog formula 2)', () => {
    for (const chip of LEARN_BALANCE.chips) {
      const smaller = balanceExtremesDiv(chip.restSmallerDiv);
      expect((smaller.leftDiv + smaller.rightDiv) / 2).toBe(chip.restSmallerDiv);
      const larger = balanceExtremesDiv(chip.restLargerDiv);
      expect((larger.leftDiv + larger.rightDiv) / 2).toBe(chip.restLargerDiv);
    }
    // The §1.1 table: W1 = 25.34 g turns at -1.5 and +2.5; W2 = 25.39 g at -6.5 and -2.5.
    expect(balanceExtremesDiv(0.5)).toEqual({ leftDiv: -1.5, rightDiv: 2.5 });
    expect(balanceExtremesDiv(-4.5)).toEqual({ leftDiv: -6.5, rightDiv: -2.5 });
    // Unloaded beam: symmetric about zero.
    expect(balanceExtremesDiv(0)).toEqual({ leftDiv: -2.0, rightDiv: 2.0 });
    // Extremes clamp at the printed ends.
    expect(balanceExtremesDiv(9.5)).toEqual({ leftDiv: 7.5, rightDiv: 10 });
    expect(balanceExtremesDiv(-9.5)).toEqual({ leftDiv: -10, rightDiv: -7.5 });
  });

  it('interpolates every LEARN chip to exactly 25.345 g (catalog formula 1 at the oscillation bench)', () => {
    for (const chip of LEARN_BALANCE.chips) {
      const mass = balanceInterpolatedMassG(
        chip.baseMassG,
        chip.largerMassG,
        chip.restSmallerDiv,
        chip.restLargerDiv,
      );
      expect(mass).toBe(25.345);
    }
    // Chip 1 by hand: 25.34 + 0.05 x 0.5 / (0.5 + 4.5) = 25.345.
    expect(balanceInterpolatedMassG(25.34, 25.39, 0.5, -4.5)).toBe(25.345);
    // Chip 6 by hand: 25.29 + 0.10 x 5.5 / 10.0 = 25.345.
    expect(balanceInterpolatedMassG(25.29, 25.39, 5.5, -4.5)).toBe(25.345);
  });

  it('returns 0 from the interpolation on degenerate inputs', () => {
    expect(balanceInterpolatedMassG(25.34, 25.39, 0.5, 0.5)).toBe(0);
    expect(balanceInterpolatedMassG(25.39, 25.34, 0.5, -4.5)).toBe(0);
    expect(balanceInterpolatedMassG(25.34, 25.34, 0.5, -4.5)).toBe(0);
    expect(balanceInterpolatedMassG(NaN, 25.39, 0.5, -4.5)).toBe(0);
    expect(balanceInterpolatedMassG(25.34, 25.39, NaN, -4.5)).toBe(0);
    expect(balanceInterpolatedMassG(25.34, Infinity, 0.5, -4.5)).toBe(0);
  });

  it('answers the bracketing-pair truth table', () => {
    expect(isBracketingPair(0.5, -4.5)).toBe(true);
    expect(isBracketingPair(9.9, -9.9)).toBe(true);
    expect(isBracketingPair(-4.5, 0.5)).toBe(false);
    expect(isBracketingPair(0.5, 0.5)).toBe(false);
    expect(isBracketingPair(-1, -4.5)).toBe(false);
    expect(isBracketingPair(0, -4.5)).toBe(false);
    expect(isBracketingPair(0.5, 0)).toBe(false);
    expect(isBracketingPair(10, -4.5)).toBe(false);
    expect(isBracketingPair(0.5, -10)).toBe(false);
    expect(isBracketingPair(NaN, -4.5)).toBe(false);
    expect(isBracketingPair(0.5, NaN)).toBe(false);
  });
});

/* ================================ 3 ===================================== */

describe('3. Standard weight box composability', () => {
  it('composes EVERY 0.01 g-grid value in [0, 111.10] g exactly', () => {
    for (let centi = 0; centi <= 11110; centi += 1) {
      const target = centi / 100;
      const picked = composeBoxMass(target);
      expect(picked, target + ' g').not.toBeNull();
      if (!picked) continue;
      const sum = picked.reduce((total, chip) => total + Math.round(chip.grams * 100), 0);
      expect(sum, target + ' g').toBe(centi);
      expect(new Set(picked.map((chip) => chip.id)).size).toBe(picked.length);
    }
  });

  it('returns null off the 0.01 g grid and outside the box', () => {
    expect(composeBoxMass(111.11)).toBeNull();
    expect(composeBoxMass(-0.01)).toBeNull();
    expect(composeBoxMass(NaN)).toBeNull();
    expect(composeBoxMass(Infinity)).toBeNull();
    expect(composeBoxMass(0.005)).toBeNull();
    expect(composeBoxMass(25.345)).toBeNull();
    expect(composeBoxMass(111.1)).not.toBeNull();
    expect(composeBoxMass(0)).toEqual([]);
  });

  it('matches the documented greedy spot-checks', () => {
    expect(composeBoxMass(25.34)?.map((chip) => chip.label)).toEqual([
      '20 g',
      '5 g',
      '200 mg',
      '100 mg',
      '20 mg',
      '20 mg',
    ]);
    expect(composeBoxMass(0.04)?.map((chip) => chip.label)).toEqual(['20 mg', '20 mg']);
    expect(composeBoxMass(0.09)?.map((chip) => chip.label)).toEqual(['50 mg', '20 mg', '20 mg']);
    const big = composeBoxMass(59.99);
    expect(big).not.toBeNull();
    if (big) {
      expect(big.reduce((total, chip) => total + Math.round(chip.grams * 100), 0)).toBe(5999);
    }
  });
});

/* ================================ 4 ===================================== */

describe('4. Seeded determinism, bounds and the never-composable mass', () => {
  it('is deterministic per seed and differs across seeds; non-exam modes return the learn table', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateBalanceSpec(seed, 'exam')).toEqual(generateBalanceSpec(seed, 'exam'));
    }
    const first = JSON.stringify(generateBalanceSpec(1, 'exam'));
    const second = JSON.stringify(generateBalanceSpec(42, 'exam'));
    expect(first).not.toBe(second);
    expect(generateBalanceSpec(42, 'learn')).toBe(LEARN_BALANCE);
    expect(generateBalanceSpec(42, 'auto-demo')).toBe(LEARN_BALANCE);
    expect(generateBalanceSpec(0, 'exam')).toEqual(generateBalanceSpec(1, 'exam'));
  });

  it('pins the LEARN_BALANCE guided table exactly', () => {
    expect(LEARN_BALANCE.trueMassG).toBe(25.345);
    expect(LEARN_BALANCE.floorMassG).toBe(25.34);
    expect(LEARN_BALANCE.chips).toHaveLength(6);
    expect(LEARN_BALANCE.chips.map((chip) => chip.chip)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(LEARN_BALANCE.chips.map((chip) => chip.baseMassG)).toEqual([
      25.34, 25.33, 25.32, 25.31, 25.3, 25.29,
    ]);
    expect(LEARN_BALANCE.chips.map((chip) => chip.largerMassG)).toEqual([
      25.39, 25.38, 25.37, 25.36, 25.35, 25.39,
    ]);
    expect(LEARN_BALANCE.chips.map((chip) => chip.recommendedDeltaG)).toEqual([
      0.05, 0.05, 0.05, 0.05, 0.05, 0.1,
    ]);
    expect(LEARN_BALANCE.chips.map((chip) => chip.restSmallerDiv)).toEqual([
      0.5, 1.5, 2.5, 3.5, 4.5, 5.5,
    ]);
    expect(LEARN_BALANCE.chips.map((chip) => chip.restLargerDiv)).toEqual([
      -4.5, -3.5, -2.5, -1.5, -0.5, -4.5,
    ]);
    for (const chip of LEARN_BALANCE.chips) {
      expect(chip.restSmallerDiv).toBe(balanceRestDiv(chip.baseMassG, LEARN_BALANCE.trueMassG));
      expect(chip.restLargerDiv).toBe(balanceRestDiv(chip.largerMassG, LEARN_BALANCE.trueMassG));
    }
  });

  it('keeps every seeded exam balance inside the proven bounds across 60+ seeds', () => {
    const seeds = Array.from({ length: 70 }, (_, index) => index * 37 + 1);
    for (const seed of seeds) {
      const spec = generateBalanceSpec(seed, 'exam');
      const M = spec.trueMassG;
      expect(Number.isFinite(M)).toBe(true);
      expect(M).toBeGreaterThanOrEqual(20.001 - 1e-9);
      expect(M).toBeLessThanOrEqual(59.999 + 1e-9);
      expect(Math.abs(M * 1000 - Math.round(M * 1000))).toBeLessThan(1e-6);
      expect(Math.round(M * 1000) % 10).not.toBe(0);
      // The mass is NEVER exactly composable — the bracketing story is always real.
      expect(composeBoxMass(M)).toBeNull();
      // Floor is the 0.01 g grid mass just below M.
      expect(composeBoxMass(spec.floorMassG)).not.toBeNull();
      expect(spec.floorMassG).toBeLessThan(M);
      expect(M - spec.floorMassG).toBeLessThanOrEqual(0.009 + 1e-9);

      expect(spec.chips).toHaveLength(6);
      const bases = spec.chips.map((chip) => chip.baseMassG);
      for (let index = 0; index < spec.chips.length; index += 1) {
        const chip = spec.chips[index];
        expect(chip.chip).toBe(index + 1);
        expect(Number.isFinite(chip.baseMassG)).toBe(true);
        expect(Number.isFinite(chip.largerMassG)).toBe(true);
        expect(Number.isFinite(chip.restSmallerDiv)).toBe(true);
        expect(Number.isFinite(chip.restLargerDiv)).toBe(true);
        // Base on the 0.01 g grid, descending 10 mg per chip, always composable.
        expect(Math.abs(chip.baseMassG * 100 - Math.round(chip.baseMassG * 100))).toBeLessThan(1e-6);
        expect(composeBoxMass(chip.baseMassG)).not.toBeNull();
        if (index > 0) {
          expect(bases[index - 1] - chip.baseMassG).toBeCloseTo(0.01, 9);
        }
        // Rests 1-decimal exact in [0.1, 7.5] and [-5.0, -0.1].
        expect(Math.abs(chip.restSmallerDiv * 10 - Math.round(chip.restSmallerDiv * 10))).toBeLessThan(1e-8);
        expect(Math.abs(chip.restLargerDiv * 10 - Math.round(chip.restLargerDiv * 10))).toBeLessThan(1e-8);
        expect(chip.restSmallerDiv).toBeGreaterThanOrEqual(0.1 - 1e-9);
        expect(chip.restSmallerDiv).toBeLessThanOrEqual(7.5 + 1e-9);
        expect(chip.restLargerDiv).toBeGreaterThanOrEqual(-5.0 - 1e-9);
        expect(chip.restLargerDiv).toBeLessThanOrEqual(-0.1 + 1e-9);
        // Recommended step and the resulting mass.
        expect([BS_DELTA_SMALL_G, BS_DELTA_LARGE_G]).toContain(chip.recommendedDeltaG);
        expect(chip.largerMassG - chip.baseMassG).toBeCloseTo(chip.recommendedDeltaG, 9);
        expect(chip.restSmallerDiv).toBeCloseTo(balanceRestDiv(chip.baseMassG, M), 9);
        expect(chip.restLargerDiv).toBeCloseTo(balanceRestDiv(chip.largerMassG, M), 9);
        // The pair strictly brackets and never pegs the pointer.
        expect(isBracketingPair(chip.restSmallerDiv, chip.restLargerDiv)).toBe(true);
        expect(Math.abs(chip.restSmallerDiv) + BS_SWING_AMPLITUDE_DIV).toBeLessThanOrEqual(9.5 + 1e-9);
        expect(Math.abs(chip.restLargerDiv) + BS_SWING_AMPLITUDE_DIV).toBeLessThanOrEqual(9.5 + 1e-9);
        // Interpolation recovers M exactly on every chip.
        expect(
          balanceInterpolatedMassG(
            chip.baseMassG,
            chip.largerMassG,
            chip.restSmallerDiv,
            chip.restLargerDiv,
          ),
        ).toBeCloseTo(M, 9);
      }
      // Six distinct descending base masses.
      expect(new Set(bases).size).toBe(6);
    }
  });
});

/* ================================ 5 ===================================== */

describe('5. Grading (18-mark DHSE scheme)', () => {
  it('awards 18/18 with breakdown 5/2/6/4/1 for the perfect guided attempt', () => {
    const result = gradeBalanceAttempt(perfectInput());
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(result.breakdown.items.map((item) => item.maxMarks)).toEqual([5, 2, 6, 4, 1]);
    expect(itemEarned(result, 'formula')).toBe(5);
    expect(itemEarned(result, 'setup')).toBe(2);
    expect(itemEarned(result, 'performance')).toBe(6);
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(itemEarned(result, 'viva')).toBe(1);
    expect(result.trueValues.trueMassG).toBe(25.345);
    expect(result.notes).toEqual([]);
  });

  it('also awards 18/18 for a perfect seeded exam attempt', () => {
    for (const seed of [42, 7, 1234]) {
      const spec = generateBalanceSpec(seed, 'exam');
      const result = gradeBalanceAttempt(perfectInput(spec));
      expect(result.breakdown.earnedTotal).toBe(18);
      expect(result.breakdown.verdict).toBe('distinction');
      expect(result.trueValues.trueMassG).toBe(spec.trueMassG);
    }
  });

  it('scores setup at most 1 when the arrangement tap or the typed zero is off', () => {
    const wrongArrangement = gradeBalanceAttempt({
      ...perfectInput(),
      arrangementVerified: false,
    });
    expect(itemEarned(wrongArrangement, 'setup')).toBe(1);
    expect(wrongArrangement.breakdown.earnedTotal).toBe(17);

    const wrongZero = gradeBalanceAttempt({ ...perfectInput(), enteredZeroDiv: 0.2 });
    expect(itemEarned(wrongZero, 'setup')).toBe(1);

    const blankZero = gradeBalanceAttempt({ ...perfectInput(), enteredZeroDiv: null });
    expect(itemEarned(blankZero, 'setup')).toBe(1);

    // Within one least count (0.1 div) still earns the mark.
    const edgeZero = gradeBalanceAttempt({ ...perfectInput(), enteredZeroDiv: -0.1 });
    expect(itemEarned(edgeZero, 'setup')).toBe(2);
  });

  it('drops a row when the typed pan mass or a typed rest is outside its least count', () => {
    const base = perfectInput();
    const offMassRows = perfectRows(LEARN_BALANCE);
    offMassRows[0] = { ...offMassRows[0], panMassRaw: '25.36 g' };
    const offMass = gradeBalanceAttempt({ ...base, rows: offMassRows });
    expect(offMass.rowResults[0].massOk).toBe(false);
    expect(offMass.rowResults[0].ok).toBe(false);
    expect(offMass.rowResults[1].ok).toBe(true);
    expect(itemEarned(offMass, 'performance')).toBe(5);
    expect(itemEarned(offMass, 'calculation')).toBe(4);

    const offRestRows = perfectRows(LEARN_BALANCE);
    offRestRows[2] = { ...offRestRows[2], restLeftRaw: '+2.7 div' };
    const offRest = gradeBalanceAttempt({ ...base, rows: offRestRows });
    expect(offRest.rowResults[2].restSmallerOk).toBe(false);
    expect(offRest.rowResults[2].restLargerOk).toBe(true);
    expect(offRest.rowResults[2].ok).toBe(false);
    expect(itemEarned(offRest, 'performance')).toBe(5);

    // One least count either side still passes.
    const edgeRows = perfectRows(LEARN_BALANCE);
    edgeRows[0] = { ...edgeRows[0], panMassRaw: '25.35 g', restLeftRaw: '+0.6 div' };
    const edge = gradeBalanceAttempt({ ...base, rows: edgeRows });
    expect(edge.rowResults[0].ok).toBe(true);
    expect(itemEarned(edge, 'performance')).toBe(6);
  });

  it('scores a same-sign captured pair 0 with the pair_not_bracketing note', () => {
    const input = perfectInput();
    const truths = input.truths.map((truth, index) =>
      index === 0
        ? { ...truth, restLargerDiv: 1.5, largerMassG: truth.smallerMassG + 0.05 }
        : truth,
    );
    const result = gradeBalanceAttempt({ ...input, truths });
    expect(result.rowResults[0].bracketingOk).toBe(false);
    expect(result.rowResults[0].ok).toBe(false);
    expect(result.notes).toContain('pair_not_bracketing');
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('scores a pegged or incomplete captured pair 0', () => {
    const input = perfectInput();
    const peggedTruths = input.truths.map((truth, index) =>
      index === 1 ? { ...truth, pegged: true } : truth,
    );
    const pegged = gradeBalanceAttempt({ ...input, truths: peggedTruths });
    expect(pegged.rowResults[1].bracketingOk).toBe(false);
    expect(pegged.rowResults[1].ok).toBe(false);
    expect(pegged.notes).toContain('pair_not_bracketing');

    // One release only: the truth collapses to a single mass -> never brackets.
    const singleTruth: BalanceRowTruth[] = input.truths.map((truth, index) =>
      index === 2
        ? {
            smallerMassG: truth.smallerMassG,
            largerMassG: truth.smallerMassG,
            restSmallerDiv: truth.restSmallerDiv,
            restLargerDiv: truth.restSmallerDiv,
            pegged: false,
          }
        : truth,
    );
    const single = gradeBalanceAttempt({ ...input, truths: singleTruth });
    expect(single.rowResults[2].bracketingOk).toBe(false);
    expect(single.rowResults[2].ok).toBe(false);

    // No row truth at all -> same verdict, zero crash.
    const missing = gradeBalanceAttempt({ ...input, truths: [] });
    expect(missing.rowResults.every((verdict) => verdict.ok === false)).toBe(true);
    expect(missing.notes).toContain('pair_not_bracketing');
    expect(itemEarned(missing, 'performance')).toBe(0);
  });

  it('flags trial_slot_reused for a repeated chip and scores that row zero', () => {
    const rows = perfectRows(LEARN_BALANCE);
    rows[1] = { ...rows[0] };
    const result = gradeBalanceAttempt({ ...perfectInput(), rows });
    expect(result.notes).toContain('trial_slot_reused');
    expect(result.rowResults[1].reused).toBe(true);
    expect(result.rowResults[1].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('loses exactly the 3 mass marks on a wrong result and the unit mark on a dead billing', () => {
    const wrongMass = gradeBalanceAttempt({ ...perfectInput(), massResult: '30.000 g' });
    expect(itemEarned(wrongMass, 'calculation')).toBe(1);
    expect(wrongMass.breakdown.earnedTotal).toBe(15);
    expect(wrongMass.notes).not.toContain('missing_or_wrong_unit');

    const rightMass = gradeBalanceAttempt({ ...perfectInput(), massResult: '25.345 g' });
    expect(itemEarned(rightMass, 'calculation')).toBe(4);

    // A bare number is read against the fixed g label (valid by construction).
    const bareMass = gradeBalanceAttempt({ ...perfectInput(), massResult: '25.345' });
    expect(itemEarned(bareMass, 'calculation')).toBe(4);

    // Wrong unit tail -> zero calculation marks and the missing_or_wrong_unit note.
    const wrongUnit = gradeBalanceAttempt({ ...perfectInput(), massResult: '25.345 kg' });
    expect(itemEarned(wrongUnit, 'calculation')).toBe(0);
    expect(wrongUnit.notes).toContain('missing_or_wrong_unit');

    const blankMass = gradeBalanceAttempt({ ...perfectInput(), massResult: '' });
    expect(itemEarned(blankMass, 'calculation')).toBe(0);
    expect(blankMass.breakdown.earnedTotal).toBe(14);

    // Within one box least count (0.01 g) still earns the 3 marks.
    const edgeMass = gradeBalanceAttempt({ ...perfectInput(), massResult: '25.355 g' });
    expect(itemEarned(edgeMass, 'calculation')).toBe(4);
  });

  it('scores formula checks at the declared 2 + 1 + 1 + 1 weighting', () => {
    const input = perfectInput();
    const onlyMass = gradeBalanceAttempt({
      ...input,
      formulaFlags: {
        massAtBalance: true,
        restPositionMean: false,
        zeroRestPrinciple: false,
        comparatorPrinciple: false,
      },
    });
    expect(itemEarned(onlyMass, 'formula')).toBe(2);
    const threeOne = gradeBalanceAttempt({
      ...input,
      formulaFlags: {
        massAtBalance: false,
        restPositionMean: true,
        zeroRestPrinciple: true,
        comparatorPrinciple: true,
      },
    });
    expect(itemEarned(threeOne, 'formula')).toBe(3);
  });

  it('scores an empty attempt 0/18 with verdict empty and zero NaNs', () => {
    const result = gradeBalanceAttempt({
      spec: LEARN_BALANCE,
      trueZeroDiv: 0,
      formulaFlags: {
        massAtBalance: false,
        restPositionMean: false,
        zeroRestPrinciple: false,
        comparatorPrinciple: false,
      },
      arrangementVerified: false,
      enteredZeroDiv: null,
      rows: [],
      truths: [],
      massResult: '',
      vivaCorrect: false,
    });
    expect(result.breakdown.earnedTotal).toBe(0);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(result.breakdown.percentage)).toBe(false);
    expect(result.breakdown.percentage).toBe(0);
    expect(result.rowResults).toEqual([]);
  });

  it('never exceeds maxTotal and stays finite over seeded attempts and garbage input', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateBalanceSpec(seed, 'exam');
      const result = gradeBalanceAttempt({
        ...perfectInput(spec),
        rows: perfectRows(spec).map((row, index) =>
          index % 2 === 0 ? { ...row, panMassRaw: String(seed + index), restLeftRaw: 'x' } : row,
        ),
        massResult: String(seed) + ' g',
        vivaCorrect: seed % 3 === 0,
      });
      expect(result.breakdown.earnedTotal).toBeLessThanOrEqual(18);
      expect(Number.isFinite(result.breakdown.percentage)).toBe(true);
      for (const item of result.breakdown.items) {
        expect(item.earned).toBeGreaterThanOrEqual(0);
        expect(item.earned).toBeLessThanOrEqual(item.maxMarks);
        expect(Number.isFinite(item.earned)).toBe(true);
      }
    }
  });
});

/* ================================ 6 ===================================== */

describe('6. Zero entry and the dormant mess-up stream', () => {
  it('keeps the dormant unloaded-rest stream in +/-[0.1, 0.2] div only when enabled', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      expect(computeBalanceZeroDiv(seed, false)).toBe(0);
      const value = computeBalanceZeroDiv(seed, true);
      expect(value).not.toBe(0);
      expect(Math.abs(value)).toBeGreaterThanOrEqual(0.1 - 1e-9);
      expect(Math.abs(value)).toBeLessThanOrEqual(0.2 + 1e-9);
      expect(value).toBe(computeBalanceZeroDiv(seed, true));
    }
  });

  it('grades the typed zero against the clean-bench zero within one least count', () => {
    const okResult = gradeBalanceAttempt({ ...perfectInput(), enteredZeroDiv: 0 });
    expect(itemEarned(okResult, 'setup')).toBe(2);
    const tolerant = gradeBalanceAttempt({ ...perfectInput(), enteredZeroDiv: 0.1 });
    expect(itemEarned(tolerant, 'setup')).toBe(2);
    const strict = gradeBalanceAttempt({ ...perfectInput(), enteredZeroDiv: 0.2 });
    expect(itemEarned(strict, 'setup')).toBe(1);
  });
});

/* ================================ 7 ===================================== */

describe('7. Viva pool, seeded shuffle and the eligibility guard', () => {
  it('ships 4 unique MCQ prompts with valid correctIndex values', () => {
    expect(BS_VIVA_POOL).toHaveLength(4);
    expect(BS_VIVA_POOL.map((prompt) => prompt.id)).toEqual([
      'bs-v1',
      'bs-v2',
      'bs-v3',
      'bs-v4',
    ]);
    for (const prompt of BS_VIVA_POOL) {
      expect(prompt.correctIndex).toBe(0);
      expect(prompt.options).toHaveLength(4);
      expect(new Set(prompt.options).size).toBe(4);
      expect(prompt.question.length).toBeGreaterThan(10);
      expect(prompt.explanation.length).toBeGreaterThan(10);
      expect(JSON.stringify(prompt)).not.toMatch(MALAYALAM_RE);
      expect(prompt.explanation).not.toMatch(MALAYALAM_RE);
    }
  });

  it('picks deterministically and shuffles options so the answer is never positionally fixed', () => {
    for (const [seed, mode] of [
      [42, 'learn'],
      [7, 'exam'],
      [999, 'exam'],
    ] as const) {
      expect(pickBalanceViva(seed, mode, 41.5)).toEqual(pickBalanceViva(seed, mode, 41.5));
    }
    const positions = new Set<number>();
    const ids = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const prompt = pickBalanceViva(seed, 'learn');
      positions.add(prompt.correctIndex);
      ids.add(prompt.id);
      const base = BS_VIVA_POOL.find((entry) => entry.id === prompt.id);
      expect(base).toBeDefined();
      if (base) {
        expect(prompt.options[prompt.correctIndex]).toBe(base.options[base.correctIndex]);
        expect([...prompt.options].sort()).toEqual([...base.options].sort());
      }
    }
    expect(positions.size).toBeGreaterThan(1);
    expect(ids.size).toBe(4);
  });

  it('never picks the worked-number prompt bs-v3 in exam when the seeded mass sits near 25.345 g', () => {
    let insideBand = 0;
    const examIds = new Set<string>();
    for (let seed = 1; seed <= 400; seed += 1) {
      const spec = generateBalanceSpec(seed, 'exam');
      const prompt = pickBalanceViva(seed, 'exam', spec.trueMassG);
      examIds.add(prompt.id);
      if (Math.abs(spec.trueMassG - 25.345) <= 0.25) {
        insideBand += 1;
        expect(prompt.id).not.toBe('bs-v3');
      }
    }
    expect(insideBand).toBeGreaterThan(0);
    // Outside the guarded band the full pool stays reachable, and nothing shrinks away.
    expect(examIds.size).toBe(4);
    expect(examIds.has('bs-v3')).toBe(true);

    // Guided Practice / Watch How always run the full pool (their bench IS 25.345 g).
    const guidedIds = new Set<string>();
    for (let seed = 1; seed <= 200; seed += 1) {
      guidedIds.add(pickBalanceViva(seed, 'learn', 25.345).id);
    }
    expect(guidedIds.size).toBe(4);
    expect(guidedIds.has('bs-v3')).toBe(true);

    // Even at the exact benchmark mass the guided pool returns bs-v3 for some seed.
    const watch = new Set<string>();
    for (let seed = 1; seed <= 200; seed += 1) {
      watch.add(pickBalanceViva(seed, 'auto-demo', 25.345).id);
    }
    expect(watch.has('bs-v3')).toBe(true);
  });
});

/* ================================ 8 ===================================== */

describe('8. Arrangement shuffle', () => {
  it('shuffles the 3 bench-arrangement diagrams deterministically', () => {
    expect(BS_ARRANGEMENT_IDS).toEqual([
      'bs-arr-correct',
      'bs-arr-body-right',
      'bs-arr-weights-split',
    ]);
    expect(balanceArrangementOrder(42)).toEqual(balanceArrangementOrder(42));
    const orders = new Set<string>();
    for (let seed = 1; seed <= 30; seed += 1) {
      const order = balanceArrangementOrder(seed);
      expect(order).toHaveLength(3);
      expect([...order].sort()).toEqual([...BS_ARRANGEMENT_IDS].sort());
      orders.add(order.join('|'));
    }
    expect(orders.size).toBeGreaterThan(1);
    expect(BALANCE_PRESET.arrangementOptions.correctId).toBe('bs-arr-correct');
    expect(BALANCE_PRESET.arrangementOptions.ids).toEqual([...BS_ARRANGEMENT_IDS]);
    expect(BALANCE_PRESET.arrangementOptions.captions).toHaveLength(3);
  });
});

/* ================================ 9 ===================================== */

describe('9. Self-contained mass and division parsers', () => {
  it('parses mass cells with the g / gram / grams tails only', () => {
    expect(parseMassInput('25.34')).toBe(25.34);
    expect(parseMassInput('25.34 g')).toBe(25.34);
    expect(parseMassInput('25.345 grams')).toBe(25.345);
    expect(parseMassInput(' 31 G ')).toBe(31);
    expect(parseMassInput('25.34 gram')).toBe(25.34);
    expect(parseMassInput('−4.5 g')).toBe(-4.5);
    expect(parseMassInput('25.34 kg')).toBeNull();
    expect(parseMassInput('25.34 mg')).toBeNull();
    expect(parseMassInput('')).toBeNull();
    expect(parseMassInput('g')).toBeNull();
    expect(parseMassInput('abc')).toBeNull();
    expect(parseMassInput('25.34 g extra')).toBeNull();
  });

  it('parses rest-position cells in divisions with an optional div tail', () => {
    expect(parseDivInput('+0.5')).toBe(0.5);
    expect(parseDivInput('−4.5 div')).toBe(-4.5);
    expect(parseDivInput('0 divisions')).toBe(0);
    expect(parseDivInput('0 div')).toBe(0);
    expect(parseDivInput('1.5')).toBe(1.5);
    expect(parseDivInput('-2.5 div')).toBe(-2.5);
    expect(parseDivInput('left')).toBeNull();
    expect(parseDivInput('')).toBeNull();
    expect(parseDivInput('div')).toBeNull();
    expect(parseDivInput('1.5 cm')).toBeNull();
  });
});

/* ================================ 10 ==================================== */

describe('10. Presets, coach steps and demo frames', () => {
  it('resolves the common-balance lab id and falls back to the preset for unknown ids', () => {
    expect(getBalanceScalePreset('phy-a-02-common-balance')).toBe(BALANCE_PRESET);
    expect(Object.keys(BALANCE_SCALE_PRESETS)).toHaveLength(3);
    expect(BALANCE_PRESET.labId).toBe('phy-a-02-common-balance');
    expect(BALANCE_PRESET.vivaPoolId).toBe('balance');
    expect(getBalanceScalePreset('does-not-exist')).toBe(BALANCE_PRESET);
    expect(getBalanceScalePreset('')).toBe(BALANCE_PRESET);
    expect(getBalanceScalePreset('not-a-balance-lab')).toBe(BALANCE_PRESET);
  });

  it('locks the pointer-scale spec, instrument badge, weight box and zero entry', () => {
    expect(BALANCE_POINTER_SCALE_SPEC).toEqual({
      id: 'bs-scale',
      min: -10,
      max: 10,
      majorStep: 1,
      minorStep: 0.5,
      unit: 'div',
      label: 'Pointer scale',
      subLabel: 'Pointer scale · −10 to +10 div',
    });
    expect(BALANCE_PRESET.scaleSpec).toBe(BALANCE_POINTER_SCALE_SPEC);
    expect(BALANCE_PRESET.supplyBadge).toBe(
      'Sensitive common balance · pointer scale −10 to +10 div',
    );
    expect(BALANCE_PRESET.weightBox).toBe(BS_WEIGHT_BOX);
    expect(BALANCE_PRESET.weightBox).toHaveLength(16);
    expect(BALANCE_PRESET.zeroInput).toEqual({
      label: 'Resting position of the unloaded beam (div)',
      unit: 'div',
      ariaLabel: 'Resting position of the unloaded beam in divisions',
      placeholder: 'e.g. 0 div…',
      examPlaceholder: 'value in div',
    });
    expect(BALANCE_PRESET.coachSteps).toBe(BALANCE_COACH_STEPS);
    expect(BALANCE_PRESET.demoFrames).toBe(BALANCE_DEMO_FRAMES);
  });

  it('keeps observationKeys and log labels verbatim with catalog.json', () => {
    const lab = physicsCatalog.labs.find((entry) => entry.id === 'phy-a-02-common-balance');
    expect(lab).toBeDefined();
    if (!lab) return;
    expect(BALANCE_PRESET.observationKeys).toEqual([
      'trial',
      'pan_mass',
      'rest_left',
      'rest_right',
    ]);
    expect(lab.observationSchema.map((col) => col.key)).toEqual([
      ...BALANCE_PRESET.observationKeys,
    ]);
    expect(BALANCE_PRESET.logFields.map((field) => field.key)).toEqual([
      ...BALANCE_PRESET.observationKeys,
    ]);
    expect(BALANCE_PRESET.logFields.map((field) => field.label)).toEqual([
      'Trial',
      'Mass in pan',
      'Rest position (smaller mass)',
      'Rest position (larger mass)',
    ]);
    expect(BALANCE_PRESET.logFields.map((field) => field.label)).toEqual(
      lab.observationSchema.map((col) => col.label),
    );
    expect(BALANCE_PRESET.logFields.map((field) => field.unit)).toEqual(
      lab.observationSchema.map((col) => col.unit),
    );
    expect(BALANCE_PRESET.logFields[0].engineFilled).toBe(true);
    expect(BALANCE_PRESET.logFields[0].inputMode).toBe('numeric');
    expect(BALANCE_PRESET.logFields.slice(1).every((field) => field.inputMode === 'decimal')).toBe(
      true,
    );
  });

  it('keeps the 5-mark formula checklist with catalogue-verbatim labels', () => {
    const lab = physicsCatalog.labs.find((entry) => entry.id === 'phy-a-02-common-balance');
    expect(lab).toBeDefined();
    if (!lab) return;
    expect(BALANCE_PRESET.formulaOptions).toHaveLength(4);
    expect(BALANCE_PRESET.formulaOptions.map((item) => item.key)).toEqual([
      'massAtBalance',
      'restPositionMean',
      'zeroRestPrinciple',
      'comparatorPrinciple',
    ]);
    expect(BALANCE_PRESET.formulaOptions.map((item) => item.marks)).toEqual([
      '2m',
      '1m',
      '1m',
      '1m',
    ]);
    expect(BALANCE_PRESET.formulaOptions[0].label).toBe(lab.principleAndFormula.formulas[0]);
    expect(BALANCE_PRESET.formulaOptions[1].label).toBe(lab.principleAndFormula.formulas[1]);
    // The last two are the row's own summary statements.
    expect(BALANCE_PRESET.formulaOptions[2].label).toBe(
      'The beam is balanced when it comes to rest at the zero mark',
    );
    expect(BALANCE_PRESET.formulaOptions[3].label).toBe(
      'The rest position shows on which side the excess mass lies',
    );
    expect(lab.principleAndFormula.summary).toContain(BALANCE_PRESET.formulaOptions[2].label);
    expect(lab.principleAndFormula.summary).toContain('shows on which side the excess mass lies');
  });

  it('keeps the single fixed-g mass result field and exam-neutral placeholders', () => {
    expect(BALANCE_PRESET.resultsConfig).toHaveLength(1);
    const mass = BALANCE_PRESET.resultsConfig[0];
    expect(mass.key).toBe('mass');
    expect(mass.unit).toBe('g');
    expect(mass.fixedLabel).toBe(true);
    expect(mass.label).toBe('Mass of the given solid (from the interpolation)');
    expect(mass.ariaLabel).toBe('Mass of the given solid in grams');
    for (const field of [...BALANCE_PRESET.logFields, ...BALANCE_PRESET.resultsConfig]) {
      expect(field.examPlaceholder.length).toBeGreaterThan(0);
      expect(field.placeholder.length).toBeGreaterThan(0);
      expect(field.ariaLabel.length).toBeGreaterThan(0);
    }
    const ariaLabels = [
      BALANCE_PRESET.zeroInput.ariaLabel,
      ...BALANCE_PRESET.logFields.map((field) => field.ariaLabel),
      ...BALANCE_PRESET.resultsConfig.map((field) => field.ariaLabel),
    ];
    expect(new Set(ariaLabels).size).toBe(ariaLabels.length);
  });

  it('ships 7 plain-string Chayakada coach steps with unique ids and valid triggers', () => {
    const ids = [
      'bs-zero-check',
      'bs-verify-arrangement',
      'bs-compose-release',
      'bs-step-flip',
      'bs-log-trial',
      'bs-all-trials',
      'bs-interp-submit',
    ];
    const targets = [
      'bs-zero-input',
      'bs-verify-options',
      'bs-release-btn',
      'bs-weight-chips',
      'bs-log-btn',
      'bs-trial-chips',
      'bs-results',
    ];
    expect(BALANCE_COACH_STEPS).toHaveLength(7);
    expect(BALANCE_COACH_STEPS.map((step) => step.id)).toEqual(ids);
    expect(new Set(BALANCE_COACH_STEPS.map((step) => step.id)).size).toBe(7);
    expect(BALANCE_COACH_STEPS.map((step) => step.targetId)).toEqual(targets);
    for (const step of BALANCE_COACH_STEPS) {
      // Single permanent voice: plain-string copy (no tier objects authored).
      expect(typeof step.text).toBe('string');
      expect((step.text as string).length).toBeGreaterThan(0);
      if (step.clue !== undefined) {
        expect(typeof step.clue).toBe('string');
        expect((step.clue as string).length).toBeGreaterThan(0);
      }
      for (const message of Object.values(step.mistakes ?? {})) {
        expect(typeof message).toBe('string');
        expect((message as string).length).toBeGreaterThan(0);
      }
      const completion = step.completion ?? { type: 'manual' };
      if (completion.type === 'action') {
        expect(ALLOWED_ACTION_EVENTS).toContain(completion.event);
        expect(['setup_complete', 'reading_recorded', 'auto_demo_step']).toContain(
          completion.event,
        );
      } else if (completion.type === 'readings') {
        expect(completion.count).toBeGreaterThan(0);
        expect(completion.count).toBeLessThanOrEqual(BS_TRIAL_COUNT);
      } else {
        expect(completion.type).toBe('manual');
      }
    }
    expect(JSON.stringify(BALANCE_COACH_STEPS)).not.toMatch(MALAYALAM_RE);
    expect(BALANCE_COACH_STEPS[1].completion).toEqual({
      type: 'action',
      event: 'setup_complete',
    });
    expect(BALANCE_COACH_STEPS[3].completion).toEqual({ type: 'readings', count: 1 });
    expect(BALANCE_COACH_STEPS[4].completion).toEqual({ type: 'readings', count: 2 });
    expect(BALANCE_COACH_STEPS[5].completion).toEqual({ type: 'readings', count: 6 });
    expect(BALANCE_COACH_STEPS[1].mistakes?.wrong_arrangement).toBeTruthy();
    expect(BALANCE_COACH_STEPS[3].mistakes?.wrong_reading).toBeTruthy();
    expect(BALANCE_COACH_STEPS[0].text).toContain('(left + right) / 2');
    expect(BALANCE_COACH_STEPS[6].text).toContain('M = W₁ + (W₂ − W₁)·R₁ / (R₁ − R₂)');
  });

  it('ships 6 demo frames without Step prefixes over the guided 25.345 g story', () => {
    expect(BALANCE_DEMO_FRAMES).toHaveLength(6);
    expect(BALANCE_DEMO_FRAMES.map((frame) => frame.frameKind)).toEqual([
      'zero',
      'arrangement',
      'weighing',
      'weighing',
      'weighing',
      'weighing',
    ]);
    expect(BALANCE_DEMO_FRAMES.map((frame) => frame.trialChip)).toEqual([0, 0, 1, 1, 3, 3]);
    expect(BALANCE_DEMO_FRAMES.map((frame) => frame.panMassG)).toEqual([
      0, 0, 25.34, 25.39, 25.32, 25.37,
    ]);
    for (const frame of BALANCE_DEMO_FRAMES) {
      expect(frame.caption.length).toBeGreaterThan(20);
      expect(frame.caption).not.toContain('Step ');
      expect(frame.caption.startsWith('Step')).toBe(false);
      expect(frame.caption).not.toMatch(MALAYALAM_RE);
    }
    // Frames 3-6 park the pans on the documented true rests of the guided bench.
    expect(BALANCE_DEMO_FRAMES[2].caption).toContain('−1.5 and +2.5');
    expect(balanceRestDiv(BALANCE_DEMO_FRAMES[2].panMassG, LEARN_BALANCE.trueMassG)).toBe(0.5);
    expect(balanceRestDiv(BALANCE_DEMO_FRAMES[3].panMassG, LEARN_BALANCE.trueMassG)).toBe(-4.5);
    expect(balanceRestDiv(BALANCE_DEMO_FRAMES[4].panMassG, LEARN_BALANCE.trueMassG)).toBe(2.5);
    expect(balanceRestDiv(BALANCE_DEMO_FRAMES[5].panMassG, LEARN_BALANCE.trueMassG)).toBe(-2.5);
    expect(BALANCE_DEMO_FRAMES[5].caption).toContain('25.345 g');
    for (const frame of BALANCE_DEMO_FRAMES) {
      if (frame.frameKind === 'weighing') {
        expect(composeBoxMass(frame.panMassG)).not.toBeNull();
      }
    }
  });

  it('keeps min-h-11 touch targets in the form rows and the bench controls', () => {
    const formSource = Object.entries(RAW_SOURCE).find(([path]) => path.includes('ReadingForm'));
    const benchSource = Object.entries(RAW_SOURCE).find(([path]) => path.includes('BalanceScale.tsx'));
    expect(formSource).toBeDefined();
    expect(benchSource).toBeDefined();
    expect((formSource?.[1].match(/min-h-11/g) ?? []).length).toBeGreaterThanOrEqual(8);
    expect((benchSource?.[1].match(/min-h-11/g) ?? []).length).toBeGreaterThanOrEqual(5);
  });
});

/* ================================ 11 ==================================== */

describe('11. Catalog and index parity + zero-blue and raw-source audit', () => {
  const lab = physicsCatalog.labs.find((entry) => entry.id === 'phy-a-02-common-balance');

  it('flips phy-a-02 live with 18 marks on app-balance-scale and keeps 26 catalog labs', () => {
    expect(lab).toBeDefined();
    if (!lab) return;
    expect(physicsCatalog.labs).toHaveLength(19);
    expect(physicsCatalog.version).toBe('1.0.0');
    expect(physicsCatalog.sectionOrder).toEqual(['A', 'B']);
    expect(lab.subject).toBe('physics');
    expect(lab.section).toBe('A');
    expect(lab.marks).toBe(18);
    expect(lab.status).toBe('live');
    expect(lab.apparatusId).toBe('app-balance-scale');
    expect(hasApparatus('app-balance-scale')).toBe(true);
    expect(lab.title).toBe('Common Balance');
    expect(lab.shortDescription).toBe(
      'Determine the mass of a given solid accurately using a sensitive common balance.',
    );
    expect(lab.imperfectionsSupported).toEqual(['zeroError']);
    expect(lab.graphSchema).toBeNull();
    expect(lab.videoSlot).toBeNull();
    expect(Object.keys(lab)).toHaveLength(17);
    expect(JSON.stringify(lab)).not.toMatch(MALAYALAM_RE);
  });

  it('pins the observationSchema keys, labels, units, decimals and sig figs verbatim', () => {
    expect(lab?.observationSchema).toEqual([
      { key: 'trial', label: 'Trial', unit: '', inputType: 'integer' },
      {
        key: 'pan_mass',
        label: 'Mass in pan',
        unit: 'g',
        inputType: 'decimal',
        decimals: 2,
        sigFigs: 4,
      },
      {
        key: 'rest_left',
        label: 'Rest position (smaller mass)',
        unit: 'div',
        inputType: 'decimal',
        decimals: 1,
      },
      {
        key: 'rest_right',
        label: 'Rest position (larger mass)',
        unit: 'div',
        inputType: 'decimal',
        decimals: 1,
      },
    ]);
  });

  it('pins the aim, principle, formulas and the completed recordBlueprint verbatim', () => {
    expect(lab?.aim).toBe(
      'To determine the mass of a given solid using a common balance and to find its rest position accurately by the oscillation method.',
    );
    expect(lab?.principleAndFormula.summary).toBe(
      'A common balance compares an unknown mass with standard masses. The beam is balanced when it comes to rest at the zero mark. With a small difference in mass the pointer oscillates; the mean of the extreme positions on either side (the rest position) shows on which side the excess mass lies, and hence the mass of the body is found.',
    );
    expect(lab?.principleAndFormula.formulas).toEqual([
      'Mass of body = total mass in the pan at balance',
      'Rest position = (left extreme + right extreme) / 2',
    ]);
    expect(Object.keys(lab?.recordBlueprint ?? {})).toEqual([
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
    expect(lab?.recordBlueprint.aim).toBe(lab?.aim);
    expect(lab?.recordBlueprint.principle).toBe(lab?.principleAndFormula.summary);
    expect(lab?.recordBlueprint.formulas).toEqual(lab?.principleAndFormula.formulas);
    // Pre-task arrays stay byte-identical.
    expect(lab?.recordBlueprint.apparatus).toEqual([
      'Common balance',
      'Standard weights (box of weights)',
      'Given solid',
    ]);
    expect(lab?.recordBlueprint.procedure).toEqual([
      'Adjust the balance with the pointer at rest exactly at the zero mark before weighing.',
      'Place the given solid in the left pan and add standard weights to the right pan until the pointer rests near zero.',
      'Note the extreme positions of the pointer on both sides and compute the rest position for one trial.',
      'Repeat after slightly changing the weights to confirm the mass of the solid.',
    ]);
    expect(lab?.recordBlueprint.diagramNote).toBe(
      'Draw the common balance with its central pillar, beam and hanging pointer, the graduated scale below the pointer with its zero at the middle, the two pans with the given solid in the left pan, and the box of standard weights beside the bench.',
    );
    expect(lab?.recordBlueprint.tabularNote).toBe(
      'Record the resting position of the unloaded beam once above the table. Tabulate trial number, the mass in the pan for the smaller weighing (g), the rest position with the smaller mass (div) and the rest position with the larger mass (div).',
    );
    expect(lab?.recordBlueprint.calculation).toBe(
      'For each trial interpolate between the bracketing weighings: M = W₁ + (W₂ − W₁) × R₁ / (R₁ − R₂), where W₁ is the smaller mass in the pan, W₂ the larger, R₁ the rest position with the smaller mass and R₂ that with the larger. Take the mean of the trial values.',
    );
    expect(lab?.recordBlueprint.result).toBe(
      'Mass of the given solid = ______ g (mean of the interpolated trials, with the unloaded rest position at zero).',
    );
  });

  it('adds 4 unique vivaBank items and 3 unique faultDebugger items with the documented ids', () => {
    expect(lab?.vivaBank).toHaveLength(4);
    expect(new Set(lab?.vivaBank.map((item) => item.id)).size).toBe(4);
    expect(lab?.vivaBank.map((item) => item.id)).toEqual([
      'phy-a-02-v1',
      'phy-a-02-v2',
      'phy-a-02-v3',
      'phy-a-02-v4',
    ]);
    expect(lab?.vivaBank.map((item) => item.difficulty)).toEqual([
      'easy',
      'easy',
      'medium',
      'hard',
    ]);
    for (const item of lab?.vivaBank ?? []) {
      expect(item.question.length).toBeGreaterThan(0);
      expect(item.answer.length).toBeGreaterThan(0);
    }
    expect(lab?.faultDebugger).toHaveLength(3);
    expect(new Set(lab?.faultDebugger.map((item) => item.id)).size).toBe(3);
    expect(lab?.faultDebugger.map((item) => item.id)).toEqual([
      'phy-a-02-f1',
      'phy-a-02-f2',
      'phy-a-02-f3',
    ]);
    for (const item of lab?.faultDebugger ?? []) {
      expect(item.symptom.length).toBeGreaterThan(0);
      expect(item.cause.length).toBeGreaterThan(0);
      expect(item.fix.length).toBeGreaterThan(0);
    }
    expect(JSON.stringify(lab?.vivaBank)).not.toMatch(MALAYALAM_RE);
    expect(JSON.stringify(lab?.faultDebugger)).not.toMatch(MALAYALAM_RE);
  });

  it('flips the parallelogram-law and moment-bar rows to live-row parity', () => {
    for (const id of ['phy-a-03-parallelogram-law', 'phy-a-04-moment-bar']) {
      const sibling = physicsCatalog.labs.find((entry) => entry.id === id);
      expect(sibling).toBeDefined();
      if (!sibling) continue;
      expect(sibling.status).toBe('live');
      expect(sibling.apparatusId).toBe('app-balance-scale');
      expect(sibling.marks).toBe(18);
      expect(sibling.section).toBe('A');
      expect(Object.keys(sibling)).toHaveLength(17);
      expect(sibling.vivaBank).toHaveLength(4);
      expect(sibling.faultDebugger).toHaveLength(3);
      expect(sibling.videoSlot).toBeNull();
      expect(sibling.graphSchema).toBeNull();
      expect(Object.keys(sibling.recordBlueprint)).toEqual([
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

      const indexRow = syllabusIndex.labs.find((entry) => entry.id === id);
      expect(indexRow?.status).toBe('live');
      expect(indexRow?.apparatusId).toBe('app-balance-scale');
    }
    const a03 = physicsCatalog.labs.find((entry) => entry.id === 'phy-a-03-parallelogram-law');
    expect(a03?.title).toBe('Parallelogram Law of Forces');
    expect(a03?.observationSchema.map((col) => col.unit)).toEqual([
      'g wt',
      'g wt',
      'degree',
      'g wt',
      'g wt',
    ]);
    const a04 = physicsCatalog.labs.find((entry) => entry.id === 'phy-a-04-moment-bar');
    expect(a04?.title).toBe('Moment Bar');
    expect(a04?.observationSchema.map((col) => col.key)).toEqual([
      'w1',
      'l1',
      'w2',
      'l2',
      'w_unknown',
    ]);
  });

  it('leaves the rubric block untouched and takes physics to its 16th live row', () => {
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

    const row = syllabusIndex.labs.find((entry) => entry.id === 'phy-a-02-common-balance');
    expect(row?.status).toBe('live');
    expect(row?.marks).toBe(18);
    expect(row?.section).toBe('A');
    expect(row?.apparatusId).toBe('app-balance-scale');
    expect(row?.title).toBe('Common Balance');
    expect(row?.shortDescription).toBe(
      'Determine the mass of a given solid accurately using a sensitive common balance.',
    );

    const physicsRows = syllabusIndex.labs.filter((entry) => entry.subject === 'physics');
    expect(physicsRows).toHaveLength(19);
    const physicsSubject = syllabusIndex.subjects.find((entry) => entry.subject === 'physics');
    expect(physicsSubject?.labCount).toBe(19);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'physics' && entry.status === 'live'),
    ).toHaveLength(19);

    for (const id of ['phy-a-01-vernier-callipers', 'phy-a-13-screw-gauge', 'phy-a-14-spherometer']) {
      const sibling = physicsCatalog.labs.find((entry) => entry.id === id);
      expect(sibling?.status).toBe('live');
      const siblingRow = syllabusIndex.labs.find((entry) => entry.id === id);
      expect(siblingRow?.status).toBe('live');
    }
  });

  it('uses only non-blue six-digit hex literals in every palette', () => {
    const engineHexes = listBalanceScaleHexes();
    expect(engineHexes.length).toBeGreaterThan(10);
    for (const hex of engineHexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    expect(engineHexes).toContain('#1A1412');
    expect(engineHexes).toContain('#F3722C');

    const presetHexes = listBalanceScalePresetHexes();
    expect(presetHexes.length).toBeGreaterThanOrEqual(engineHexes.length);
    for (const hex of presetHexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    for (const hex of BS_PALETTE_HEXES) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
  });

  it('keeps every rig module free of blue utilities, external URLs, Malayalam, governance refs and unseeded randomness', () => {
    const files = Object.entries(RAW_SOURCE);
    expect(files.length).toBeGreaterThanOrEqual(6);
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

/* ================================ 12 ==================================== */

describe('12. Exam Test DOM guard on the rendered rig surfaces', () => {
  const examSvg = renderToString(
    createElement(BalanceScaleSvg, {
      scaleSpec: BALANCE_PRESET.scaleSpec,
      examMode: true,
      solidPlaced: true,
      placedChips: composeBoxMass(25.34) ?? [],
      pointerDiv: 0.5,
      extremes: balanceExtremesDiv(0.5),
    }),
  );

  const guidedSvg = renderToString(
    createElement(BalanceScaleSvg, {
      scaleSpec: BALANCE_PRESET.scaleSpec,
      examMode: false,
      solidPlaced: false,
      placedChips: [],
      pointerDiv: 0,
      extremes: null,
    }),
  );

  const examForm = renderToString(
    createElement(ReadingForm, {
      preset: BALANCE_PRESET,
      examMode: true,
      zeroChecked: false,
      zeroInput: '',
      onZeroInputChange: () => undefined,
      onSaveZero: () => undefined,
      setupFeedback: null,
      arrangementOrder: balanceArrangementOrder(42),
      arrangementChoice: null,
      onSelectArrangement: () => undefined,
      formulaChecks: {},
      onFormulaChecksChange: () => undefined,
      activeTrial: 1,
      loggedSlots: new Set<number>(),
      fieldValues: {},
      onFieldChange: () => undefined,
      onLogReading: () => undefined,
      readingFeedback: null,
      previewPills: [],
      resultValues: {},
      onResultChange: () => undefined,
      vivaPrompt: pickBalanceViva(42, 'exam', 41.5),
      vivaSelectedIndex: null,
      onVivaSelect: () => undefined,
      onSubmitAttempt: () => undefined,
    }),
  );

  it('renders the bench chrome ids and hides callouts, rest prints and truth attrs in exam', () => {
    expect(examSvg).toContain('id="bs-bench-svg"');
    expect(examSvg).toContain('data-bs-balance-svg="true"');
    expect(examSvg).toContain('id="bs-scale"');
    expect(examSvg).toContain('id="bs-pointer"');
    expect(examSvg).toContain('id="bs-extreme-markers"');
    // Callout tags never render in Exam Test.
    expect(examSvg).not.toContain('data-callout-tag');
    expect(guidedSvg).toContain('data-callout-tag');
    expect(guidedSvg).not.toContain('id="bs-extreme-markers"');
    // The instrument prints the turning points only — never the rest position or the true mass.
    for (const surface of [examSvg, guidedSvg, examForm]) {
      expect(surface).not.toMatch(MALAYALAM_RE);
      expect(surface).not.toContain('trueMass');
      expect(surface).not.toContain('data-correct');
      expect(surface).not.toContain('data-answer');
      expect(surface).not.toContain('data-bs-truth');
      expect(surface).not.toContain('bs-reveal');
      expect(surface).not.toContain('rest position is');
      expect(surface).not.toMatch(/rest\s*=?\s*[0-9]/i);
    }
  });

  it('renders the setup, log, results, viva and submit controls with the declared ids', () => {
    expect(examForm).toContain('id="bs-zero-input"');
    expect(examForm).toContain('id="bs-zero-save-btn"');
    expect(examForm).toContain('id="bs-verify-options"');
    expect(examForm).toContain('id="bs-log-btn"');
    expect(examForm).toContain('id="bs-results"');
    expect(examForm).toContain('id="bs-viva"');
    expect(examForm).toContain('id="bs-submit-btn"');
    expect(examForm).toContain('min-h-11');
    // Exam placeholders are neutral; the guided parsing helper is replaced by the neutral line.
    expect(examForm).toContain('Enter each reading with its unit.');
    expect(examForm).not.toContain('parsing previews appear here');
    expect(examForm).not.toContain('Practice T3');
    // The catalogue labels render verbatim in every mode.
    expect(examForm).toContain('Mass in pan');
    expect(examForm).toContain('Rest position (smaller mass)');
    expect(examForm).toContain('Rest position (larger mass)');
    // No seed-bearing truth strings in the exam form (the seed 41.5 g probe never appears).
    expect(examForm).not.toContain('41.5');
  });
});

/* ================================ 13 ==================================== */

describe('13. Parallelogram and moment-bar constants + XOR salts', () => {
  it('locks the parallelogram-law constants', () => {
    expect(PLG_TRIAL_COUNT).toBe(6);
    expect(PLG_PQ_TOL_GWT).toBe(0.01);
    expect(PLG_THETA_TOL_DEG).toBe(0.1);
    expect(PLG_RCALC_TOL_GWT).toBe(0.01);
    expect(PLG_W_TOL_GWT).toBe(0.1);
    expect(PLG_GUIDED_W_GWT).toBe(70.0);
    expect(PLG_GUARD_BAND_GWT).toBe(2.5);
    expect([...PLG_FAMILY_IDS]).toEqual(['f35', 'f65', 'f70', 'f85']);
  });

  it('locks the moment-bar constants and the 7-position d menu', () => {
    expect(MOM_TRIAL_COUNT).toBe(6);
    expect(MOM_W_MIN_G).toBe(40);
    expect(MOM_W_MAX_G).toBe(90);
    expect(MOM_DIST_MIN_CM).toBe(20);
    expect(MOM_DIST_MAX_CM).toBe(50);
    expect(MOM_MASS_MIN_G).toBe(10);
    expect(MOM_MASS_MAX_G).toBe(100);
    expect(MOM_MASS_TOL_G).toBe(0.1);
    expect(MOM_DIST_TOL_CM).toBe(0.1);
    expect(MOM_W_TOL_G).toBe(0.1);
    expect(MOM_CG_CM).toBe(50.0);
    expect(MOM_ZERO_TOL_CM).toBe(0.1);
    expect(MOM_GUIDED_W_G).toBe(60);
    expect(MOM_GUARD_BAND_G).toBe(2.5);
    expect([...MOM_D_POSITIONS]).toEqual([20, 25, 30, 35, 40, 45, 50]);
  });

  it('keeps the six new XOR salts distinct, non-zero and unique across every rig', () => {
    const newSalts = [
      PLG_SPEC_XOR,
      PLG_VIVA_XOR,
      PLG_ORDER_XOR,
      MOM_SPEC_XOR,
      MOM_VIVA_XOR,
      MOM_ORDER_XOR,
    ];
    expect(newSalts).toEqual([
      0x706c6701, 0x706c6702, 0x706c6703, 0x6d6f6d01, 0x6d6f6d02, 0x6d6f6d03,
    ]);
    expect(new Set(newSalts).size).toBe(6);
    for (const salt of newSalts) {
      expect(Number.isInteger(salt)).toBe(true);
      expect(salt).toBeGreaterThan(0);
    }
    const existing = [BS_ZERO_XOR, BS_VIVA_XOR, BS_ORDER_XOR];
    for (const salt of newSalts) {
      expect(existing).not.toContain(salt);
    }

    const otherLiterals = new Set<string>();
    const otherEngines = Object.entries(OTHER_RIG_ENGINES).filter(([path]) =>
      path.startsWith('../../'),
    );
    expect(otherEngines.length).toBeGreaterThanOrEqual(5);
    for (const [, content] of otherEngines) {
      for (const literal of content.match(/0x[0-9a-fA-F]{8}/g) ?? []) {
        otherLiterals.add(literal.toLowerCase());
      }
    }
    for (const salt of newSalts) {
      expect(otherLiterals.has('0x' + salt.toString(16).padStart(8, '0'))).toBe(false);
    }
  });
});

/* ================================ 14 ==================================== */

function plgBaseIdentityHolds(p: number, q: number, w: number, theta: number): boolean {
  if (theta === 60) return p * p + q * q + p * q === w * w;
  if (theta === 90) return p * p + q * q === w * w;
  return p * p + q * q - p * q === w * w;
}

function plgScaledIdentityHolds(pGwt: number, qGwt: number, wGwt: number, theta: number): boolean {
  const p = Math.round(pGwt * 10);
  const q = Math.round(qGwt * 10);
  const w = Math.round(wGwt * 10);
  if (
    Math.abs(pGwt * 10 - p) > 1e-6 ||
    Math.abs(qGwt * 10 - q) > 1e-6 ||
    Math.abs(wGwt * 10 - w) > 1e-6
  ) {
    return false;
  }
  return plgBaseIdentityHolds(p, q, w, theta);
}

describe('14. PLG families, realizability and the guided benchmark', () => {
  it('pins the curated family counts, j-ranges and exact decagram identities', () => {
    expect(PLG_FAMILIES.f35.settings).toHaveLength(7);
    expect(PLG_FAMILIES.f65.settings).toHaveLength(9);
    expect(PLG_FAMILIES.f70.settings).toHaveLength(7);
    expect(PLG_FAMILIES.f85.settings).toHaveLength(9);
    expect([PLG_FAMILIES.f35.jMin, PLG_FAMILIES.f35.jMax]).toEqual([10, 27]);
    expect([PLG_FAMILIES.f65.jMin, PLG_FAMILIES.f65.jMax]).toEqual([7, 17]);
    expect([PLG_FAMILIES.f70.jMin, PLG_FAMILIES.f70.jMax]).toEqual([5, 13]);
    expect([PLG_FAMILIES.f85.jMin, PLG_FAMILIES.f85.jMax]).toEqual([8, 13]);

    for (const familyId of PLG_FAMILY_IDS) {
      const family = PLG_FAMILIES[familyId];
      expect(family.id).toBe(familyId);
      const seen = new Set<string>();
      for (const setting of family.settings) {
        expect(
          plgBaseIdentityHolds(
            setting.pBaseGwt,
            setting.qBaseGwt,
            family.baseWGwt,
            setting.thetaDeg,
          ),
          familyId + ' ' + setting.pBaseGwt + ',' + setting.qBaseGwt,
        ).toBe(true);
        expect(
          parallelogramRealizable(setting.pBaseGwt, setting.qBaseGwt, family.baseWGwt),
          familyId + ' realizable ' + setting.pBaseGwt + ',' + setting.qBaseGwt,
        ).toBe(true);
        if (setting.thetaDeg === 120) {
          const ratio = setting.pBaseGwt / setting.qBaseGwt;
          expect(ratio).toBeGreaterThan(0.5);
          expect(ratio).toBeLessThan(2);
        }
        const key = setting.pBaseGwt + ':' + setting.qBaseGwt + ':' + setting.thetaDeg;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
      }
    }
  });

  it('pins the (75, 35, 65) counter-example as not realizable', () => {
    // It closes the force triangle at 120 degrees but the Q thread would run downhill.
    expect(75 * 75 + 35 * 35 - 75 * 35).toBe(65 * 65);
    expect(parallelogramRealizable(75, 35, 65)).toBe(false);
    expect(parallelogramThetaDeg(75, 35, 65)).toBeNull();
  });

  it('locks the LEARN_PARALLELOGRAM guided benchmark verbatim', () => {
    expect(LEARN_PARALLELOGRAM).toEqual({
      trueWeightGwt: 70,
      familyId: 'f70',
      chips: [
        { chip: 1, forcePGwt: 30, forceQGwt: 50, thetaDeg: 60, resultantGwt: 70 },
        { chip: 2, forcePGwt: 50, forceQGwt: 30, thetaDeg: 60, resultantGwt: 70 },
        { chip: 3, forcePGwt: 42, forceQGwt: 56, thetaDeg: 90, resultantGwt: 70 },
        { chip: 4, forcePGwt: 56, forceQGwt: 42, thetaDeg: 90, resultantGwt: 70 },
        { chip: 5, forcePGwt: 70, forceQGwt: 70, thetaDeg: 120, resultantGwt: 70 },
        { chip: 6, forcePGwt: 80, forceQGwt: 50, thetaDeg: 120, resultantGwt: 70 },
      ],
    });
    for (const chip of LEARN_PARALLELOGRAM.chips) {
      expect(
        plgScaledIdentityHolds(chip.forcePGwt, chip.forceQGwt, 70, chip.thetaDeg),
      ).toBe(true);
      expect(chip.resultantGwt).toBe(70);
      expect(parallelogramRealizable(chip.forcePGwt, chip.forceQGwt, 70)).toBe(true);
    }
  });
});

/* ================================ 15 ==================================== */

describe('15. PLG seeded determinism and bounds (60+ seeds)', () => {
  const SEEDS = [1, 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 42, 43, 47, 53, 59, 61,
    67, 71, 73, 79, 83, 89, 97, 101, 103, 107, 109, 113, 127, 131, 137, 139, 149, 151, 157,
    163, 167, 173, 179, 181, 191, 193, 197, 199, 211, 223, 227, 229, 233, 239, 241, 251, 257,
    263, 269, 271];

  it('is deep-equal across repeated calls and differs across seeds', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateParallelogramSpec(seed, 'exam')).toEqual(
        generateParallelogramSpec(seed, 'exam'),
      );
    }
    const serials = new Set([1, 2, 3, 4, 5].map((seed) => JSON.stringify(generateParallelogramSpec(seed, 'exam'))));
    expect(serials.size).toBeGreaterThan(1);
  });

  it('returns LEARN_PARALLELOGRAM outside Exam Test', () => {
    expect(generateParallelogramSpec(42, 'learn')).toBe(LEARN_PARALLELOGRAM);
    expect(generateParallelogramSpec(42, 'auto-demo')).toBe(LEARN_PARALLELOGRAM);
  });

  it('holds the proven bounds over 60 seeded draws', () => {
    const weights = new Set<number>();
    for (const seed of SEEDS) {
      const spec: ParallelogramSpec = generateParallelogramSpec(seed, 'exam');
      expect(Number.isFinite(spec.trueWeightGwt)).toBe(true);
      expect(spec.trueWeightGwt).toBeGreaterThanOrEqual(35.0);
      expect(spec.trueWeightGwt).toBeLessThanOrEqual(110.5);
      expect(Math.abs(spec.trueWeightGwt * 10 - Math.round(spec.trueWeightGwt * 10))).toBeLessThan(1e-6);
      weights.add(spec.trueWeightGwt);
      expect(spec.chips).toHaveLength(6);
      const chipSet = new Set(spec.chips.map((chip) => chip.forcePGwt + ':' + chip.forceQGwt + ':' + chip.thetaDeg));
      expect(chipSet.size).toBe(6);
      spec.chips.forEach((chip, index) => {
        expect(chip.chip).toBe(index + 1);
        expect([60, 90, 120]).toContain(chip.thetaDeg);
        expect(chip.forcePGwt).toBeGreaterThanOrEqual(10.0);
        expect(chip.forcePGwt).toBeLessThanOrEqual(110.5);
        expect(chip.forceQGwt).toBeGreaterThanOrEqual(10.0);
        expect(chip.forceQGwt).toBeLessThanOrEqual(110.5);
        expect(composeBoxMass(chip.forcePGwt)).not.toBeNull();
        expect(composeBoxMass(chip.forceQGwt)).not.toBeNull();
        expect(
          plgScaledIdentityHolds(chip.forcePGwt, chip.forceQGwt, spec.trueWeightGwt, chip.thetaDeg),
        ).toBe(true);
        expect(parallelogramRealizable(chip.forcePGwt, chip.forceQGwt, spec.trueWeightGwt)).toBe(true);
        expect(chip.resultantGwt).toBe(spec.trueWeightGwt);
        for (const value of [chip.forcePGwt, chip.forceQGwt, chip.resultantGwt]) {
          expect(Number.isFinite(value)).toBe(true);
        }
      });
    }
    expect(weights.size).toBeGreaterThanOrEqual(10);
  });
});

/* ================================ 16 ==================================== */

describe('16. PLG steady rule and free composition', () => {
  it('answers the four-inequality realizability truth table', () => {
    expect(parallelogramRealizable(30, 50, 70)).toBe(true);
    expect(parallelogramRealizable(42, 56, 70)).toBe(true);
    expect(parallelogramRealizable(3, 4, 5)).toBe(true);
    expect(parallelogramRealizable(1, 1, 0.5)).toBe(true);
    // Boundary: P^2 = Q^2 + W^2 (3-4-5) is not strictly acute.
    expect(parallelogramRealizable(5, 3, 4)).toBe(false);
    expect(parallelogramRealizable(3, 5, 4)).toBe(false);
    // Boundary: the triangle fails to close.
    expect(parallelogramRealizable(1, 1, 2)).toBe(false);
    expect(parallelogramRealizable(3, 4, 1)).toBe(false);
    // Off-grid, non-positive and non-finite inputs are rejected.
    expect(parallelogramRealizable(30.005, 50, 70)).toBe(false);
    expect(parallelogramRealizable(0, 50, 50)).toBe(false);
    expect(parallelogramRealizable(30, 50, -70)).toBe(false);
    expect(parallelogramRealizable(NaN, 50, 70)).toBe(false);
    expect(parallelogramRealizable(30, Infinity, 70)).toBe(false);
  });

  it('computes the general equilibrium angle to 0.1 degrees (null when invalid)', () => {
    expect(parallelogramThetaDeg(30, 50, 70)).toBe(60);
    expect(parallelogramThetaDeg(42, 56, 70)).toBe(90);
    expect(parallelogramThetaDeg(70, 70, 70)).toBe(120);
    expect(parallelogramThetaDeg(80, 50, 70)).toBe(120);
    expect(parallelogramThetaDeg(60, 40, 70)).toBe(93.6);
    expect(parallelogramThetaDeg(13, 84, 85)).toBe(90);
    expect(parallelogramThetaDeg(30, 50, 20)).toBeNull();
    expect(parallelogramThetaDeg(NaN, 50, 70)).toBeNull();
  });

  it('applies the resultant formula and stays NaN-safe', () => {
    expect(parallelogramResultantGwt(30, 50, 60)).toBeCloseTo(70, 9);
    expect(parallelogramResultantGwt(42, 56, 90)).toBeCloseTo(70, 9);
    expect(parallelogramResultantGwt(70, 70, 120)).toBeCloseTo(70, 9);
    expect(parallelogramResultantGwt(30, 50, 90)).toBeCloseTo(Math.sqrt(3400), 6);
    expect(parallelogramResultantGwt(NaN, 50, 60)).toBe(0);
    expect(parallelogramResultantGwt(30, 50, NaN)).toBe(0);
    expect(parallelogramResultantGwt(-30, 50, 60)).toBe(0);
    expect(parallelogramResultantGwt(0, 0, 60)).toBe(0);
  });

  it('keeps the honest rounded-angle resultant within 0.1 g wt over a bounded sweep', () => {
    let checked = 0;
    for (let p = 20; p <= 60; p += 4) {
      for (let q = 20; q <= 60; q += 4) {
        for (const w of [50, 60, 70, 80, 90]) {
          if (!parallelogramRealizable(p, q, w)) continue;
          const thetaTrue = parallelogramThetaDeg(p, q, w);
          expect(thetaTrue).not.toBeNull();
          if (thetaTrue === null) continue;
          const rounded = parallelogramResultantGwt(p, q, thetaTrue);
          expect(Math.abs(rounded - w), p + ',' + q + ',' + w).toBeLessThanOrEqual(0.1 + 1e-9);
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
});

/* ================================ 17 ==================================== */

function plgTruthFor(chip: ParallelogramChip): ParallelogramRowTruth {
  return {
    forcePGwt: chip.forcePGwt,
    forceQGwt: chip.forceQGwt,
    thetaDeg: chip.thetaDeg,
    steady: true,
  };
}

function plgRowsFor(spec: ParallelogramSpec): ParallelogramAttemptRow[] {
  return spec.chips.map((chip) => ({
    trialSlot: chip.chip,
    pRaw: chip.forcePGwt.toFixed(1) + ' g wt',
    qRaw: chip.forceQGwt.toFixed(1) + ' g wt',
    thetaRaw: chip.thetaDeg.toFixed(1) + '°',
    rCalcRaw: chip.resultantGwt.toFixed(2) + ' g wt',
    wObsRaw: spec.trueWeightGwt.toFixed(1) + ' g wt',
  }));
}

function perfectParallelogramInput(
  spec: ParallelogramSpec = LEARN_PARALLELOGRAM,
): ParallelogramAttemptInput {
  const formulaFlags: ParallelogramFormulaChecks = {
    resultantFormula: true,
    equilibriumIdentity: true,
    parallelogramDiagonal: true,
    ringEquilibrium: true,
  };
  return {
    spec,
    formulaFlags,
    arrangementVerified: true,
    directionsMarked: true,
    rows: plgRowsFor(spec),
    truths: spec.chips.map(plgTruthFor),
    weightResult: spec.trueWeightGwt.toFixed(1) + ' g wt',
    vivaCorrect: true,
  };
}

describe('17. PLG 18-mark grading', () => {
  it('awards 18/18 distinction on a perfect guided attempt (5/2/6/4/1)', () => {
    const result = gradeParallelogramAttempt(perfectParallelogramInput());
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(itemEarned(result, 'formula')).toBe(5);
    expect(itemEarned(result, 'setup')).toBe(2);
    expect(itemEarned(result, 'performance')).toBe(6);
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(itemEarned(result, 'viva')).toBe(1);
    expect(result.trueValues.trueWeightGwt).toBe(70);
    expect(result.notes).toEqual([]);
  });

  it('fails a row when theta is off by more than 0.1 degrees', () => {
    const input = perfectParallelogramInput();
    const rows = input.rows.map((row, index) =>
      index === 0 ? { ...row, thetaRaw: '60.3°' } : row,
    );
    const result = gradeParallelogramAttempt({ ...input, rows });
    expect(result.rowResults[0].thetaOk).toBe(false);
    expect(result.rowResults[0].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('fails a row when r_calc is not self-consistent with the typed row', () => {
    const input = perfectParallelogramInput();
    const rows = input.rows.map((row, index) =>
      index === 0 ? { ...row, rCalcRaw: '70.05 g wt' } : row,
    );
    const result = gradeParallelogramAttempt({ ...input, rows });
    expect(result.rowResults[0].rCalcOk).toBe(false);
    expect(result.rowResults[0].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('fails a row when w_obs is off by more than 0.1 g wt', () => {
    const input = perfectParallelogramInput();
    const rows = input.rows.map((row, index) =>
      index === 0 ? { ...row, wObsRaw: '70.2 g wt' } : row,
    );
    const result = gradeParallelogramAttempt({ ...input, rows });
    expect(result.rowResults[0].wObsOk).toBe(false);
    expect(result.rowResults[0].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('scores a non-steady captured row zero with ring_not_steady', () => {
    const input = perfectParallelogramInput();
    const truths = input.truths.map((truth, index) =>
      index === 0
        ? { forcePGwt: NaN, forceQGwt: NaN, thetaDeg: NaN, steady: false }
        : truth,
    );
    const result = gradeParallelogramAttempt({ ...input, truths });
    expect(result.notes).toContain('ring_not_steady');
    expect(result.rowResults[0].steadyOk).toBe(false);
    expect(result.rowResults[0].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('scores a repeated trial slot zero with force_set_reused', () => {
    const input = perfectParallelogramInput();
    const rows = input.rows.map((row, index) =>
      index === 1 ? { ...row, trialSlot: input.rows[0].trialSlot } : row,
    );
    const result = gradeParallelogramAttempt({ ...input, rows });
    expect(result.notes).toContain('force_set_reused');
    expect(result.rowResults[1].reused).toBe(true);
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('loses exactly the 3 calculation marks when the mean is wrong', () => {
    const input = perfectParallelogramInput();
    const result = gradeParallelogramAttempt({ ...input, weightResult: '72.5 g wt' });
    expect(itemEarned(result, 'calculation')).toBe(1);
    expect(result.breakdown.earnedTotal).toBe(15);
  });

  it('flags a dead unit tail with missing_or_wrong_unit and drops the unit mark', () => {
    const input = perfectParallelogramInput();
    const result = gradeParallelogramAttempt({ ...input, weightResult: '70.0 kg' });
    expect(result.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(result, 'calculation')).toBe(0);
  });

  it('scores an empty attempt zero with an empty verdict and a finite percentage', () => {
    const result = gradeParallelogramAttempt({
      spec: LEARN_PARALLELOGRAM,
      formulaFlags: {
        resultantFormula: false,
        equilibriumIdentity: false,
        parallelogramDiagonal: false,
        ringEquilibrium: false,
      },
      arrangementVerified: false,
      directionsMarked: false,
      rows: [],
      truths: [],
      weightResult: '',
      vivaCorrect: false,
    });
    expect(result.breakdown.earnedTotal).toBe(0);
    expect(result.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(result.breakdown.percentage)).toBe(false);
    expect(result.breakdown.percentage).toBe(0);
  });

  it('never exceeds maxTotal over seeded draws and garbage input', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const spec = generateParallelogramSpec(seed, 'exam');
      const rows: ParallelogramAttemptRow[] = spec.chips.map((chip) => ({
        trialSlot: chip.chip,
        pRaw: seed % 2 === 0 ? 'abc' : chip.forcePGwt.toFixed(1),
        qRaw: seed % 3 === 0 ? '' : 'NaN',
        thetaRaw: 'sixty',
        rCalcRaw: 'Infinity',
        wObsRaw: '-oops',
      }));
      const result = gradeParallelogramAttempt({
        spec,
        formulaFlags: {
          resultantFormula: true,
          equilibriumIdentity: false,
          parallelogramDiagonal: true,
          ringEquilibrium: false,
        },
        arrangementVerified: true,
        directionsMarked: false,
        rows,
        truths: spec.chips.map(plgTruthFor),
        weightResult: 'garbage',
        vivaCorrect: true,
      });
      expect(result.breakdown.earnedTotal).toBeLessThanOrEqual(result.breakdown.maxTotal);
      expect(result.breakdown.maxTotal).toBe(18);
      expect(Number.isFinite(result.breakdown.percentage)).toBe(true);
    }
  });
});

/* ================================ 18 ==================================== */

describe('18. PLG viva pool, shuffle and the day-one eligibility guard', () => {
  it('ships 4 unique prompts with authored-correct options', () => {
    expect(PLG_VIVA_POOL).toHaveLength(4);
    expect(new Set(PLG_VIVA_POOL.map((prompt) => prompt.id)).size).toBe(4);
    expect(PLG_VIVA_POOL.map((prompt) => prompt.id)).toEqual(['plv1', 'plv2', 'plv3', 'plv4']);
    for (const prompt of PLG_VIVA_POOL) {
      expect(prompt.options).toHaveLength(4);
      expect(prompt.correctIndex).toBe(0);
      expect(prompt.question.length).toBeGreaterThan(10);
      expect(prompt.explanation.length).toBeGreaterThan(10);
      expect(JSON.stringify(prompt)).not.toMatch(MALAYALAM_RE);
    }
    const plv3 = PLG_VIVA_POOL.find((prompt) => prompt.id === 'plv3');
    expect(plv3?.options[0]).toBe('70 g wt');
  });

  it('keeps all 4 prompts reachable and guided/Watch keep the full pool', () => {
    const ids = new Set<string>();
    let sawPlv3 = false;
    for (let seed = 1; seed <= 500; seed += 1) {
      const picked = pickParallelogramViva(seed, 'learn', 70);
      ids.add(picked.id);
      if (picked.id === 'plv3') sawPlv3 = true;
    }
    expect(ids.size).toBe(4);
    expect(sawPlv3).toBe(true);
  });

  it('never serves the worked 70 g wt prompt on a guarded exam seed (0/200)', () => {
    let guardedSeeds = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateParallelogramSpec(seed, 'exam');
      const guarded = Math.abs(spec.trueWeightGwt - 70.0) <= 2.5;
      const picked = pickParallelogramViva(seed, 'exam', spec.trueWeightGwt);
      const eligible = guarded
        ? PLG_VIVA_POOL.filter((prompt) => prompt.id !== 'plv3')
        : PLG_VIVA_POOL;
      expect(eligible.length).toBeGreaterThanOrEqual(3);
      expect(eligible.map((prompt) => prompt.id)).toContain(picked.id);
      if (guarded) {
        guardedSeeds += 1;
        expect(picked.id).not.toBe('plv3');
        expect(picked.options.join(' ')).not.toContain('70 g wt');
        expect(picked.question).not.toContain('30 g wt');
      }
    }
    expect(guardedSeeds).toBeGreaterThan(0);
  });

  it('shuffles options deterministically with correctIndex following the shuffle', () => {
    for (const seed of [1, 42, 999]) {
      const first = pickParallelogramViva(seed, 'learn');
      const second = pickParallelogramViva(seed, 'learn');
      expect(first).toEqual(second);
      const base = PLG_VIVA_POOL.find((prompt) => prompt.id === first.id);
      expect(base).toBeDefined();
      if (!base) continue;
      expect(first.options[first.correctIndex]).toBe(base.options[base.correctIndex]);
      expect([...first.options].sort()).toEqual([...base.options].sort());
    }
    const positions = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      positions.add(pickParallelogramViva(seed, 'learn').correctIndex);
    }
    expect(positions.size).toBeGreaterThan(1);
  });
});

/* ================================ 19 ==================================== */

describe('19. PLG arrangement order and the rig-local parsers', () => {
  it('shuffles the 3 force-board arrangements deterministically with a fixed correct id', () => {
    expect([...PLG_ARRANGEMENT_IDS]).toEqual([
      'bs-pl-arr-correct',
      'bs-pl-arr-single-pulley',
      'bs-pl-arr-w-on-pulley',
    ]);
    const first = parallelogramArrangementOrder(42);
    expect(first).toEqual(parallelogramArrangementOrder(42));
    expect([...first].sort()).toEqual([...PLG_ARRANGEMENT_IDS].sort());
    expect(PARALLELOGRAM_PRESET.arrangementOptions.correctId).toBe('bs-pl-arr-correct');
    expect(PARALLELOGRAM_PRESET.arrangementOptions.ids).toBe(PLG_ARRANGEMENT_IDS);
  });

  it('parses g wt entries and rejects foreign units', () => {
    expect(parseGWtInput('70')).toBe(70);
    expect(parseGWtInput('70 g')).toBe(70);
    expect(parseGWtInput('70 g wt')).toBe(70);
    expect(parseGWtInput('70.0 gwt')).toBe(70);
    expect(parseGWtInput('30.0 G WT')).toBe(30);
    expect(parseGWtInput('−70 g wt')).toBe(-70);
    expect(parseGWtInput('70 kg')).toBeNull();
    expect(parseGWtInput('70 mg')).toBeNull();
    expect(parseGWtInput('g wt')).toBeNull();
    expect(parseGWtInput('')).toBeNull();
    expect(parseGWtInput('seventy')).toBeNull();
  });

  it('parses degree entries and rejects text', () => {
    expect(parseDegreeInput('60')).toBe(60);
    expect(parseDegreeInput('60 degree')).toBe(60);
    expect(parseDegreeInput('60 degrees')).toBe(60);
    expect(parseDegreeInput('60°')).toBe(60);
    expect(parseDegreeInput('60.0 deg')).toBe(60);
    expect(parseDegreeInput('120°')).toBe(120);
    expect(parseDegreeInput('sixty')).toBeNull();
    expect(parseDegreeInput('')).toBeNull();
  });
});

/* ================================ 20 ==================================== */

describe('20. MB enumeration, exactness and seeding', () => {
  it('enumerates only exact chips in canonical order with no duplicates (full grid >= 6)', () => {
    const sample = enumerateMomentChips(40, 20);
    expect(sample.length).toBeGreaterThanOrEqual(6);
    expect(sample).toContainEqual({ w1G: 20, l1Cm: 20, w2G: 20, l2Cm: 20 });

    // Exhaustive build-time check over the full 51 x 7 grid (plain boolean loop, no
    // per-entry assertions, so 400k+ entries stay fast).
    let minLength = Number.MAX_SAFE_INTEGER;
    const failures: string[] = [];
    for (let w = MOM_W_MIN_G; w <= MOM_W_MAX_G; w += 1) {
      for (const d of MOM_D_POSITIONS) {
        const chips = enumerateMomentChips(w, d);
        if (chips.length < 6) failures.push(w + 'x' + d + ' length ' + chips.length);
        minLength = Math.min(minLength, chips.length);
        const keys = new Set<string>();
        let previous: [number, number, number, number] | null = null;
        for (const chip of chips) {
          const key = chip.w1G + ':' + chip.l1Cm + ':' + chip.w2G + ':' + chip.l2Cm;
          const valid =
            Number.isInteger(chip.w1G) &&
            Number.isInteger(chip.l1Cm) &&
            Number.isInteger(chip.w2G) &&
            Number.isInteger(chip.l2Cm) &&
            chip.w1G >= MOM_MASS_MIN_G &&
            chip.w1G <= MOM_MASS_MAX_G &&
            chip.w2G >= MOM_MASS_MIN_G &&
            chip.w2G <= MOM_MASS_MAX_G &&
            chip.l1Cm >= MOM_DIST_MIN_CM &&
            chip.l1Cm <= MOM_DIST_MAX_CM &&
            chip.l2Cm >= MOM_DIST_MIN_CM &&
            chip.l2Cm <= MOM_DIST_MAX_CM &&
            chip.w1G * chip.l1Cm + chip.w2G * chip.l2Cm === w * d &&
            !keys.has(key);
          if (!valid) {
            failures.push(w + 'x' + d + ' invalid ' + key);
            break;
          }
          keys.add(key);
          if (previous) {
            const [pw1, pl1, pw2, pl2] = previous;
            const ordered =
              chip.w1G > pw1 ||
              (chip.w1G === pw1 &&
                (chip.l1Cm > pl1 ||
                  (chip.l1Cm === pl1 &&
                    (chip.w2G > pw2 || (chip.w2G === pw2 && chip.l2Cm >= pl2)))));
            if (!ordered) {
              failures.push(w + 'x' + d + ' unordered ' + key);
              break;
            }
          }
          previous = [chip.w1G, chip.l1Cm, chip.w2G, chip.l2Cm];
        }
      }
    }
    expect(failures).toEqual([]);
    expect(minLength).toBeGreaterThanOrEqual(6);
    expect(enumerateMomentChips(40.5, 20)).toEqual([]);
    expect(enumerateMomentChips(NaN, 20)).toEqual([]);
  });

  it('seeds deterministically with 6 distinct d values and exact chips', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateMomentSpec(seed, 'exam')).toEqual(generateMomentSpec(seed, 'exam'));
    }
    const serials = new Set([1, 2, 3, 4, 5].map((seed) => JSON.stringify(generateMomentSpec(seed, 'exam'))));
    expect(serials.size).toBeGreaterThan(1);
    expect(generateMomentSpec(42, 'learn')).toBe(LEARN_MOMENT);
    expect(generateMomentSpec(42, 'auto-demo')).toBe(LEARN_MOMENT);

    for (let seed = 1; seed <= 60; seed += 1) {
      const spec: MomentSpec = generateMomentSpec(seed, 'exam');
      expect(Number.isInteger(spec.trueMassG)).toBe(true);
      expect(spec.trueMassG).toBeGreaterThanOrEqual(40);
      expect(spec.trueMassG).toBeLessThanOrEqual(90);
      expect(spec.chips).toHaveLength(6);
      const dValues = new Set(spec.chips.map((chip) => chip.dCm));
      expect(dValues.size).toBe(6);
      const chipKeys = new Set(spec.chips.map((chip) => JSON.stringify(chip)));
      expect(chipKeys.size).toBe(6);
      spec.chips.forEach((chip, index) => {
        expect(chip.chip).toBe(index + 1);
        expect([...MOM_D_POSITIONS]).toContain(chip.dCm);
        expect(chip.w1G * chip.l1Cm + chip.w2G * chip.l2Cm).toBe(spec.trueMassG * chip.dCm);
        expect(chip.w1G).toBeGreaterThanOrEqual(10);
        expect(chip.w1G).toBeLessThanOrEqual(100);
        expect(chip.w2G).toBeGreaterThanOrEqual(10);
        expect(chip.w2G).toBeLessThanOrEqual(100);
        expect(chip.l1Cm).toBeGreaterThanOrEqual(20);
        expect(chip.l1Cm).toBeLessThanOrEqual(50);
        expect(chip.l2Cm).toBeGreaterThanOrEqual(20);
        expect(chip.l2Cm).toBeLessThanOrEqual(50);
        expect(composeBoxMass(chip.w1G)).not.toBeNull();
        expect(composeBoxMass(chip.w2G)).not.toBeNull();
        for (const value of [chip.w1G, chip.l1Cm, chip.w2G, chip.l2Cm, chip.dCm]) {
          expect(Number.isFinite(value)).toBe(true);
        }
      });
    }
  });
});

/* ================================ 21 ==================================== */

describe('21. MB guided benchmark and the dormant zero stream', () => {
  it('locks LEARN_MOMENT verbatim and recomputes 60 g on every row', () => {
    expect(LEARN_MOMENT).toEqual({
      trueMassG: 60,
      chips: [
        { chip: 1, w1G: 40, l1Cm: 30, w2G: 20, l2Cm: 45, dCm: 35 },
        { chip: 2, w1G: 30, l1Cm: 40, w2G: 30, l2Cm: 40, dCm: 40 },
        { chip: 3, w1G: 30, l1Cm: 25, w2G: 25, l2Cm: 30, dCm: 25 },
        { chip: 4, w1G: 60, l1Cm: 35, w2G: 30, l2Cm: 30, dCm: 50 },
        { chip: 5, w1G: 30, l1Cm: 20, w2G: 20, l2Cm: 30, dCm: 20 },
        { chip: 6, w1G: 45, l1Cm: 40, w2G: 30, l2Cm: 30, dCm: 45 },
      ],
    });
    for (const chip of LEARN_MOMENT.chips) {
      const mass = (chip.w1G * chip.l1Cm + chip.w2G * chip.l2Cm) / chip.dCm;
      expect(mass).toBe(60);
      expect(momentNetGcm(chip.w1G, chip.l1Cm, chip.w2G, chip.l2Cm, 60, chip.dCm)).toBe(0);
      // Scale positions: 50 + l for the known hooks, 50 - d for the unknown hook.
      const w1Pos = MOM_CG_CM + chip.l1Cm;
      const w2Pos = MOM_CG_CM + chip.l2Cm;
      const unknownPos = MOM_CG_CM - chip.dCm;
      expect(w1Pos).toBeGreaterThanOrEqual(0);
      expect(w1Pos).toBeLessThanOrEqual(100);
      expect(w2Pos).toBeGreaterThanOrEqual(0);
      expect(w2Pos).toBeLessThanOrEqual(100);
      expect(unknownPos).toBeGreaterThanOrEqual(0);
      expect(unknownPos).toBeLessThanOrEqual(100);
    }
    // Chip 1 scale positions by hand: 80.0, 95.0 and 15.0 cm.
    const chip1 = LEARN_MOMENT.chips[0];
    expect(MOM_CG_CM + chip1.l1Cm).toBe(80.0);
    expect(MOM_CG_CM + chip1.l2Cm).toBe(95.0);
    expect(MOM_CG_CM - chip1.dCm).toBe(15.0);
  });

  it('keeps the dormant moment zero stream in +/-[0.1, 0.2] cm and 0 when OFF', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const value = computeMomentZeroCm(seed, true);
      expect(value).not.toBe(0);
      const magnitude = Math.abs(value);
      expect(Math.abs(magnitude - 0.1) < 1e-9 || Math.abs(magnitude - 0.2) < 1e-9).toBe(true);
      expect(computeMomentZeroCm(seed, true)).toBe(value);
      expect(computeMomentZeroCm(seed, false)).toBe(0);
    }
  });
});

/* ================================ 22 ==================================== */

function mbTruthFor(chip: MomentChip): MomentRowTruth {
  return {
    w1G: chip.w1G,
    l1Cm: chip.l1Cm,
    w2G: chip.w2G,
    l2Cm: chip.l2Cm,
    dCm: chip.dCm,
    level: true,
  };
}

function mbRowsFor(spec: MomentSpec): MomentAttemptRow[] {
  return spec.chips.map((chip) => ({
    trialSlot: chip.chip,
    w1Raw: chip.w1G.toFixed(1) + ' g',
    l1Raw: chip.l1Cm.toFixed(1) + ' cm',
    w2Raw: chip.w2G.toFixed(1) + ' g',
    l2Raw: chip.l2Cm.toFixed(1) + ' cm',
    wUnknownRaw: spec.trueMassG.toFixed(1) + ' g',
  }));
}

function perfectMomentInput(spec: MomentSpec = LEARN_MOMENT): MomentAttemptInput {
  const formulaFlags: MomentFormulaChecks = {
    momentsBalance: true,
    unknownMoment: true,
    rotationalEquilibrium: true,
    pivotMoments: true,
  };
  return {
    spec,
    trueBalancePointCm: MOM_CG_CM,
    formulaFlags,
    arrangementVerified: true,
    enteredBalancePointCm: 50,
    rows: mbRowsFor(spec),
    truths: spec.chips.map(mbTruthFor),
    massResult: spec.trueMassG.toFixed(1) + ' g',
    vivaCorrect: true,
  };
}

describe('22. MB 18-mark grading', () => {
  it('awards 18/18 distinction on a perfect guided attempt (5/2/6/4/1)', () => {
    const result = gradeMomentAttempt(perfectMomentInput());
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(itemEarned(result, 'formula')).toBe(5);
    expect(itemEarned(result, 'setup')).toBe(2);
    expect(itemEarned(result, 'performance')).toBe(6);
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(itemEarned(result, 'viva')).toBe(1);
    expect(result.trueValues.trueMassG).toBe(60);
    expect(result.notes).toEqual([]);
  });

  it('earns the balance-point setup mark only within +/-0.1 cm of 50.0', () => {
    const input = perfectMomentInput();
    const ok = gradeMomentAttempt({ ...input, enteredBalancePointCm: 49.9 });
    expect(itemEarned(ok, 'setup')).toBe(2);
    const near = gradeMomentAttempt({ ...input, enteredBalancePointCm: 50.1 });
    expect(itemEarned(near, 'setup')).toBe(2);
    const off = gradeMomentAttempt({ ...input, enteredBalancePointCm: 50.3 });
    expect(itemEarned(off, 'setup')).toBe(1);
    expect(off.breakdown.earnedTotal).toBe(17);
    const missing = gradeMomentAttempt({ ...input, enteredBalancePointCm: null });
    expect(itemEarned(missing, 'setup')).toBe(1);
  });

  it('fails a row when a distance is off by more than 0.1 cm', () => {
    const input = perfectMomentInput();
    const rows = input.rows.map((row, index) =>
      index === 0 ? { ...row, l1Raw: '30.3 cm' } : row,
    );
    const result = gradeMomentAttempt({ ...input, rows });
    expect(result.rowResults[0].l1Ok).toBe(false);
    expect(result.rowResults[0].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('fails a row when a mass is off by more than 0.1 g', () => {
    const input = perfectMomentInput();
    const rows = input.rows.map((row, index) =>
      index === 0 ? { ...row, w1Raw: '40.3 g' } : row,
    );
    const result = gradeMomentAttempt({ ...input, rows });
    expect(result.rowResults[0].w1Ok).toBe(false);
    expect(result.rowResults[0].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('fails a row when w_unknown is off by more than 0.1 g', () => {
    const input = perfectMomentInput();
    const rows = input.rows.map((row, index) =>
      index === 0 ? { ...row, wUnknownRaw: '60.3 g' } : row,
    );
    const result = gradeMomentAttempt({ ...input, rows });
    expect(result.rowResults[0].wUnknownOk).toBe(false);
    expect(result.rowResults[0].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('scores a tipped captured row zero with bar_not_level', () => {
    const input = perfectMomentInput();
    const truths = input.truths.map((truth, index) =>
      index === 0 ? { ...truth, level: false } : truth,
    );
    const result = gradeMomentAttempt({ ...input, truths });
    expect(result.notes).toContain('bar_not_level');
    expect(result.rowResults[0].levelOk).toBe(false);
    expect(result.rowResults[0].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('scores a repeated chip slot zero with chip_slot_reused', () => {
    const input = perfectMomentInput();
    const rows = input.rows.map((row, index) =>
      index === 1 ? { ...row, trialSlot: input.rows[0].trialSlot } : row,
    );
    const result = gradeMomentAttempt({ ...input, rows });
    expect(result.notes).toContain('chip_slot_reused');
    expect(result.rowResults[1].reused).toBe(true);
    expect(itemEarned(result, 'performance')).toBe(5);
  });

  it('loses exactly the 3 calculation marks when the mean is wrong', () => {
    const input = perfectMomentInput();
    const result = gradeMomentAttempt({ ...input, massResult: '63.0 g' });
    expect(itemEarned(result, 'calculation')).toBe(1);
    expect(result.breakdown.earnedTotal).toBe(15);
  });

  it('flags a dead unit tail with missing_or_wrong_unit', () => {
    const input = perfectMomentInput();
    const result = gradeMomentAttempt({ ...input, massResult: '60.0 kg' });
    expect(result.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(result, 'calculation')).toBe(0);
  });

  it('scores an empty attempt zero with an empty verdict and a finite percentage', () => {
    const result = gradeMomentAttempt({
      spec: LEARN_MOMENT,
      trueBalancePointCm: 50,
      formulaFlags: {
        momentsBalance: false,
        unknownMoment: false,
        rotationalEquilibrium: false,
        pivotMoments: false,
      },
      arrangementVerified: false,
      enteredBalancePointCm: null,
      rows: [],
      truths: [],
      massResult: '',
      vivaCorrect: false,
    });
    expect(result.breakdown.earnedTotal).toBe(0);
    expect(result.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(result.breakdown.percentage)).toBe(false);
    expect(result.breakdown.percentage).toBe(0);
  });

  it('never exceeds maxTotal over seeded draws and garbage input', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const spec = generateMomentSpec(seed, 'exam');
      const rows: MomentAttemptRow[] = spec.chips.map((chip) => ({
        trialSlot: chip.chip,
        w1Raw: 'abc',
        l1Raw: seed % 2 === 0 ? '' : '30 m',
        w2Raw: 'NaN',
        l2Raw: '30 mm',
        wUnknownRaw: '-oops',
      }));
      const result = gradeMomentAttempt({
        spec,
        trueBalancePointCm: 50,
        formulaFlags: {
          momentsBalance: true,
          unknownMoment: true,
          rotationalEquilibrium: false,
          pivotMoments: false,
        },
        arrangementVerified: true,
        enteredBalancePointCm: 49.2,
        rows,
        truths: spec.chips.map(mbTruthFor),
        massResult: 'Infinity',
        vivaCorrect: false,
      });
      expect(result.breakdown.earnedTotal).toBeLessThanOrEqual(result.breakdown.maxTotal);
      expect(result.breakdown.maxTotal).toBe(18);
      expect(Number.isFinite(result.breakdown.percentage)).toBe(true);
    }
  });
});

/* ================================ 23 ==================================== */

describe('23. MB viva, guard, arrangement and centimetre parser', () => {
  it('ships 4 unique prompts with authored-correct options', () => {
    expect(MOM_VIVA_POOL).toHaveLength(4);
    expect(new Set(MOM_VIVA_POOL.map((prompt) => prompt.id)).size).toBe(4);
    expect(MOM_VIVA_POOL.map((prompt) => prompt.id)).toEqual(['mbv1', 'mbv2', 'mbv3', 'mbv4']);
    for (const prompt of MOM_VIVA_POOL) {
      expect(prompt.options).toHaveLength(4);
      expect(prompt.correctIndex).toBe(0);
      expect(prompt.question.length).toBeGreaterThan(10);
      expect(prompt.explanation.length).toBeGreaterThan(10);
      expect(JSON.stringify(prompt)).not.toMatch(MALAYALAM_RE);
    }
    const mbv3 = MOM_VIVA_POOL.find((prompt) => prompt.id === 'mbv3');
    expect(mbv3?.options[0]).toBe('60 g');
  });

  it('keeps all 4 prompts reachable and never serves mbv3 on a guarded exam seed (0/200)', () => {
    const ids = new Set<string>();
    for (let seed = 1; seed <= 500; seed += 1) {
      ids.add(pickMomentViva(seed, 'learn', 60).id);
    }
    expect(ids.size).toBe(4);

    let guardedSeeds = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const spec = generateMomentSpec(seed, 'exam');
      const guarded = Math.abs(spec.trueMassG - 60) <= 2.5;
      const picked = pickMomentViva(seed, 'exam', spec.trueMassG);
      const eligible = guarded
        ? MOM_VIVA_POOL.filter((prompt) => prompt.id !== 'mbv3')
        : MOM_VIVA_POOL;
      expect(eligible.length).toBeGreaterThanOrEqual(3);
      expect(eligible.map((prompt) => prompt.id)).toContain(picked.id);
      if (guarded) {
        guardedSeeds += 1;
        expect(picked.id).not.toBe('mbv3');
        expect(picked.options.join(' ')).not.toContain('60 g');
        expect(picked.question).not.toContain('40 g at 30 cm');
      }
    }
    expect(guardedSeeds).toBeGreaterThan(0);
  });

  it('shuffles options deterministically with correctIndex following the shuffle', () => {
    for (const seed of [1, 42, 999]) {
      const first = pickMomentViva(seed, 'learn');
      const second = pickMomentViva(seed, 'learn');
      expect(first).toEqual(second);
      const base = MOM_VIVA_POOL.find((prompt) => prompt.id === first.id);
      expect(base).toBeDefined();
      if (!base) continue;
      expect(first.options[first.correctIndex]).toBe(base.options[base.correctIndex]);
      expect([...first.options].sort()).toEqual([...base.options].sort());
    }
    const positions = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      positions.add(pickMomentViva(seed, 'learn').correctIndex);
    }
    expect(positions.size).toBeGreaterThan(1);
  });

  it('shuffles the moment-bar arrangements deterministically with a fixed correct id', () => {
    expect([...MOM_ARRANGEMENT_IDS]).toEqual([
      'bs-mb-arr-correct',
      'bs-mb-arr-unknown-right',
      'bs-mb-arr-edge-at-end',
    ]);
    const first = momentArrangementOrder(42);
    expect(first).toEqual(momentArrangementOrder(42));
    expect([...first].sort()).toEqual([...MOM_ARRANGEMENT_IDS].sort());
    expect(MOMENT_BAR_PRESET.arrangementOptions.correctId).toBe('bs-mb-arr-correct');
    expect(MOMENT_BAR_PRESET.arrangementOptions.ids).toBe(MOM_ARRANGEMENT_IDS);
  });

  it('parses centimetre entries and reuses parseMassInput for the gram cells', () => {
    expect(parseCmInput('30.0')).toBe(30);
    expect(parseCmInput('30 cm')).toBe(30);
    expect(parseCmInput('30.0 centimetres')).toBe(30);
    expect(parseCmInput('30.0 centimeters')).toBe(30);
    expect(parseCmInput('−30 cm')).toBe(-30);
    expect(parseCmInput('30 m')).toBeNull();
    expect(parseCmInput('30 mm')).toBeNull();
    expect(parseCmInput('')).toBeNull();
    expect(parseCmInput('thirty')).toBeNull();
    // The mb gram cells ride on the existing in-engine mass parser.
    expect(parseMassInput('40.0 g')).toBe(40);
    expect(parseMassInput('40.0')).toBe(40);
    expect(parseMassInput('40.0 kg')).toBeNull();
  });
});

/* ================================ 24 ==================================== */

describe('24. Preset parity x2, catalog/index parity x2 and audits', () => {
  it('resolves all three labs with overload narrowing and falls back for unknown ids', () => {
    const balance = getBalanceScalePreset('phy-a-02-common-balance');
    expect(balance).toBe(BALANCE_PRESET);
    expect(balance.scaleSpec).toBe(BALANCE_POINTER_SCALE_SPEC);

    const plg = getBalanceScalePreset('phy-a-03-parallelogram-law');
    expect(plg).toBe(PARALLELOGRAM_PRESET);
    const plgVariant: 'force-board' = plg.benchVariant;
    expect(plgVariant).toBe('force-board');
    expect(plg.vivaPoolId).toBe('parallelogram');

    const mom = getBalanceScalePreset('phy-a-04-moment-bar');
    expect(mom).toBe(MOMENT_BAR_PRESET);
    const momVariant: 'moment-bar' = mom.benchVariant;
    expect(momVariant).toBe('moment-bar');
    const momZeroUnit: 'cm' = mom.zeroInput.unit;
    expect(momZeroUnit).toBe('cm');
    expect(mom.zeroInput.id).toBe('bs-mb-zero-input');
    expect(mom.vivaPoolId).toBe('moment');

    expect(getBalanceScalePreset('unknown-lab')).toBe(BALANCE_PRESET);
    expect(Object.keys(BALANCE_SCALE_PRESETS)).toEqual([
      'phy-a-02-common-balance',
      'phy-a-03-parallelogram-law',
      'phy-a-04-moment-bar',
    ]);
  });

  it('keeps both new presets verbatim with their catalog observation schemas', () => {
    expect(PARALLELOGRAM_PRESET.labId).toBe('phy-a-03-parallelogram-law');
    expect(PARALLELOGRAM_PRESET.supplyBadge).toBe(
      'Vertical force board · two smooth pulleys · protractor LC 0.1°',
    );
    expect(PARALLELOGRAM_PRESET.observationKeys).toEqual(['p', 'q', 'theta', 'r_calc', 'w_obs']);
    expect(PARALLELOGRAM_PRESET.coachSteps).toBe(PARALLELOGRAM_COACH_STEPS);
    expect(PARALLELOGRAM_PRESET.demoFrames).toBe(PLG_DEMO_FRAMES);

    expect(MOMENT_BAR_PRESET.labId).toBe('phy-a-04-moment-bar');
    expect(MOMENT_BAR_PRESET.supplyBadge).toBe(
      'Metre-scale moment bar · knife-edge · LC 0.1 cm',
    );
    expect(MOMENT_BAR_PRESET.observationKeys).toEqual(['w1', 'l1', 'w2', 'l2', 'w_unknown']);
    expect(MOMENT_BAR_PRESET.weightBox).toBe(BS_WEIGHT_BOX);
    expect(MOMENT_BAR_PRESET.coachSteps).toBe(MOMENT_COACH_STEPS);
    expect(MOMENT_BAR_PRESET.demoFrames).toBe(MB_DEMO_FRAMES);

    const a03 = physicsCatalog.labs.find((entry) => entry.id === 'phy-a-03-parallelogram-law');
    const a04 = physicsCatalog.labs.find((entry) => entry.id === 'phy-a-04-moment-bar');
    expect(a03).toBeDefined();
    expect(a04).toBeDefined();
    if (!a03 || !a04) return;

    expect(PARALLELOGRAM_PRESET.logFields.map((field) => field.key)).toEqual([
      ...PARALLELOGRAM_PRESET.observationKeys,
    ]);
    expect(PARALLELOGRAM_PRESET.logFields.map((field) => field.label)).toEqual(
      a03.observationSchema.map((col) => col.label),
    );
    expect(PARALLELOGRAM_PRESET.logFields.map((field) => field.unit)).toEqual(
      a03.observationSchema.map((col) => col.unit),
    );
    expect(a03.observationSchema.map((col) => col.key)).toEqual([
      'p',
      'q',
      'theta',
      'r_calc',
      'w_obs',
    ]);
    expect(a03.observationSchema.map((col) => col.label)).toEqual([
      'Force P',
      'Force Q',
      'Angle between P and Q (θ)',
      'Resultant R (calculated)',
      'Unknown weight W (observed)',
    ]);
    expect(a03.observationSchema.map((col) => col.unit)).toEqual([
      'g wt',
      'g wt',
      'degree',
      'g wt',
      'g wt',
    ]);
    expect(a03.observationSchema.map((col) => col.decimals)).toEqual([1, 1, 1, 2, 1]);

    expect(MOMENT_BAR_PRESET.logFields.map((field) => field.key)).toEqual([
      ...MOMENT_BAR_PRESET.observationKeys,
    ]);
    expect(MOMENT_BAR_PRESET.logFields.map((field) => field.label)).toEqual(
      a04.observationSchema.map((col) => col.label),
    );
    expect(MOMENT_BAR_PRESET.logFields.map((field) => field.unit)).toEqual(
      a04.observationSchema.map((col) => col.unit),
    );
    expect(a04.observationSchema.map((col) => col.key)).toEqual([
      'w1',
      'l1',
      'w2',
      'l2',
      'w_unknown',
    ]);
    expect(a04.observationSchema.map((col) => col.label)).toEqual([
      'Mass W₁',
      'Distance l₁ from pivot',
      'Mass W₂',
      'Distance l₂ from pivot',
      'Unknown mass W',
    ]);
    expect(a04.observationSchema.map((col) => col.unit)).toEqual(['g', 'cm', 'g', 'cm', 'g']);
    expect(a04.observationSchema.map((col) => col.decimals)).toEqual([1, 1, 1, 1, 1]);

    // Formula checklists: 4 options, 2m + 1m + 1m + 1m, leading labels catalog-verbatim.
    for (const [preset, lab] of [
      [PARALLELOGRAM_PRESET, a03] as const,
      [MOMENT_BAR_PRESET, a04] as const,
    ]) {
      expect(preset.formulaOptions).toHaveLength(4);
      expect(preset.formulaOptions.map((item) => item.marks)).toEqual(['2m', '1m', '1m', '1m']);
      expect(preset.formulaOptions[0].label).toBe(lab.principleAndFormula.formulas[0]);
      expect(preset.formulaOptions[1].label).toBe(lab.principleAndFormula.formulas[1]);
      // The last two labels are the row's own summary sentences.
      expect(lab.principleAndFormula.summary).toContain(preset.formulaOptions[2].label);
      expect(lab.principleAndFormula.summary).toContain(preset.formulaOptions[3].label);
    }
    // The two summary-sentence labels on each lab are the headline's catalog sentences.
    expect(a03.principleAndFormula.summary).toContain(
      'their resultant is represented by the diagonal through that point',
    );
    expect(a03.principleAndFormula.summary).toContain(
      'a central ring is held in equilibrium by weights P, Q and the unknown weight W',
    );
    expect(a04.principleAndFormula.summary).toContain(
      'the algebraic sum of the moments of all forces about any point is zero',
    );
    expect(a04.principleAndFormula.summary).toContain(
      'the sum of the clockwise moments equals the sum of the anticlockwise moments about the pivot',
    );

    // Results: one fixed-label cell per lab.
    expect(PARALLELOGRAM_PRESET.resultsConfig).toHaveLength(1);
    expect(PARALLELOGRAM_PRESET.resultsConfig[0].unit).toBe('g wt');
    expect(PARALLELOGRAM_PRESET.resultsConfig[0].fixedLabel).toBe(true);
    expect(MOMENT_BAR_PRESET.resultsConfig).toHaveLength(1);
    expect(MOMENT_BAR_PRESET.resultsConfig[0].unit).toBe('g');
    expect(MOMENT_BAR_PRESET.resultsConfig[0].fixedLabel).toBe(true);

    // Every new preset string is Malayalam-free.
    for (const surface of [PARALLELOGRAM_PRESET, MOMENT_BAR_PRESET]) {
      const serialised = JSON.stringify(surface);
      expect(serialised).not.toMatch(MALAYALAM_RE);
      expect(serialised.includes('Math.' + 'random')).toBe(false);
    }
  });

  it('ships 7 coach steps and 6 demo frames per lab with the closed event vocabulary', () => {
    for (const [steps, targets] of [
      [
        PARALLELOGRAM_COACH_STEPS,
        [
          'bs-verify-options',
          'bs-pl-steady-btn',
          'bs-pl-mark-btn',
          'bs-pl-angle-readout',
          'bs-log-btn',
          'bs-pl-trial-chips',
          'bs-results',
        ],
      ],
      [
        MOMENT_COACH_STEPS,
        [
          'bs-mb-zero-input',
          'bs-verify-options',
          'bs-mb-steady-btn',
          'bs-mb-bench-svg',
          'bs-log-btn',
          'bs-mb-trial-chips',
          'bs-results',
        ],
      ],
    ] as const) {
      expect(steps).toHaveLength(7);
      expect(new Set(steps.map((step) => step.id)).size).toBe(7);
      expect(steps.map((step) => step.targetId)).toEqual([...targets]);
      for (const step of steps) {
        expect(typeof step.text).toBe('string');
        expect((step.text as string).length).toBeGreaterThan(10);
        if (step.clue !== undefined) {
          expect(typeof step.clue).toBe('string');
        }
        const completion = step.completion ?? { type: 'manual' };
        if (completion.type === 'action') {
          expect(['setup_complete', 'reading_recorded', 'auto_demo_step']).toContain(
            completion.event,
          );
        } else if (completion.type === 'readings') {
          expect(completion.count).toBeGreaterThan(0);
          expect(completion.count).toBeLessThanOrEqual(6);
        } else {
          expect(completion.type).toBe('manual');
        }
        for (const message of Object.values(step.mistakes ?? {})) {
          expect(typeof message).toBe('string');
        }
      }
      expect(JSON.stringify(steps)).not.toMatch(MALAYALAM_RE);
    }

    for (const frames of [PLG_DEMO_FRAMES, MB_DEMO_FRAMES]) {
      expect(frames).toHaveLength(6);
      for (const frame of frames) {
        expect(frame.caption.length).toBeGreaterThan(20);
        expect(frame.caption).not.toContain('Step ');
        expect(frame.caption.startsWith('Step')).toBe(false);
        expect(frame.caption).not.toMatch(MALAYALAM_RE);
      }
      expect(frames[0].frameKind).not.toBe(frames[1].frameKind);
    }
    expect(PLG_DEMO_FRAMES.map((frame) => frame.frameKind)).toEqual([
      'arrangement',
      'steady',
      'mark',
      'calculate',
      'steady',
      'results',
    ]);
    expect(MB_DEMO_FRAMES.map((frame) => frame.frameKind)).toEqual([
      'zero',
      'arrangement',
      'hang',
      'read',
      'calculate',
      'results',
    ]);
  });

  it('keeps the form touch targets and the stacked-row caption classes from day one', () => {
    const formSource = Object.entries(RAW_SOURCE).find(([path]) => path.includes('ReadingForm'));
    const benchSource = Object.entries(RAW_SOURCE).find(([path]) => path.includes('BalanceScale.tsx'));
    expect(formSource).toBeDefined();
    expect(benchSource).toBeDefined();
    expect((formSource?.[1].match(/min-h-11/g) ?? []).length).toBeGreaterThanOrEqual(11);
    expect((benchSource?.[1].match(/min-h-11/g) ?? []).length).toBeGreaterThanOrEqual(11);
    expect(formSource?.[1]).toContain('grid-cols-1');
    expect(formSource?.[1]).toContain('sm:grid-cols-3');
    expect(formSource?.[1]).toContain('min-w-0 flex-1 break-words');
    expect(Object.keys(RAW_SOURCE).some((path) => path.includes('parallelogramLawLab'))).toBe(true);
    expect(Object.keys(RAW_SOURCE).some((path) => path.includes('momentBarLab'))).toBe(true);
  });

  it('flips both catalog rows and index rows live with byte-preserved apparatus and procedure', () => {
    for (const [id, prefix] of [
      ['phy-a-03-parallelogram-law', 'phy-a-03'],
      ['phy-a-04-moment-bar', 'phy-a-04'],
    ] as const) {
      const row = physicsCatalog.labs.find((entry) => entry.id === id);
      expect(row).toBeDefined();
      if (!row) continue;
      expect(row.status).toBe('live');
      expect(row.marks).toBe(18);
      expect(row.section).toBe('A');
      expect(row.apparatusId).toBe('app-balance-scale');
      expect(Object.keys(row)).toHaveLength(17);
      expect(row.vivaBank.map((item) => item.id)).toEqual([
        prefix + '-v1',
        prefix + '-v2',
        prefix + '-v3',
        prefix + '-v4',
      ]);
      expect(row.vivaBank.map((item) => item.difficulty)).toEqual([
        'easy',
        'easy',
        'medium',
        'hard',
      ]);
      expect(row.faultDebugger.map((item) => item.id)).toEqual([
        prefix + '-f1',
        prefix + '-f2',
        prefix + '-f3',
      ]);
      expect(row.faultDebugger).toHaveLength(3);
      expect(row.videoSlot).toBeNull();
      expect(Object.keys(row.recordBlueprint)).toEqual([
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
      expect(row.recordBlueprint.aim).toBe(row.aim);
      expect(row.recordBlueprint.principle).toBe(row.principleAndFormula.summary);
      expect(row.recordBlueprint.formulas).toEqual(row.principleAndFormula.formulas);
      expect(JSON.stringify(row)).not.toMatch(MALAYALAM_RE);

      const indexRow = syllabusIndex.labs.find((entry) => entry.id === id);
      expect(indexRow?.status).toBe('live');
      expect(indexRow?.apparatusId).toBe('app-balance-scale');
    }

    const a03 = physicsCatalog.labs.find((entry) => entry.id === 'phy-a-03-parallelogram-law');
    expect(a03?.recordBlueprint.apparatus).toEqual([
      'Force board / drawing board with paper',
      'Two smooth pulleys',
      'Slotted weights, hangers, thread and a light ring',
      'Protractor, scale and pencil',
    ]);
    expect(a03?.recordBlueprint.procedure).toEqual([
      'Fix the white paper on the board and arrange two pulleys carrying weights P and Q, with the unknown W hanging from the central ring.',
      'Wait until the ring is steady, then mark the directions of the three threads on the paper.',
      'Remove the paper and draw lines along the marked directions; choose a scale and mark P and Q as adjacent sides.',
      'Complete the parallelogram, measure the diagonal R and compare it with the experimental weight W.',
    ]);
    const a04 = physicsCatalog.labs.find((entry) => entry.id === 'phy-a-04-moment-bar');
    expect(a04?.recordBlueprint.apparatus).toEqual([
      'Metre scale (moment bar)',
      'Knife-edge stand / wedge',
      'Known and unknown masses with thread loops',
    ]);
    expect(a04?.recordBlueprint.procedure).toEqual([
      'Balance the metre scale horizontally on the knife-edge and note its centre of gravity.',
      'Hang a known mass W₁ on one side at a measured distance l₁ from the pivot.',
      'Adjust a second known mass W₂ on the other side (or the unknown mass W on the first side) until the scale is horizontal again; record the distances.',
      'Repeat for different positions, verify Σ clockwise moments = Σ anticlockwise moments and compute the unknown mass.',
    ]);

    // Physics index counts: 26 catalog labs, 18 live rows after this task.
    expect(syllabusIndex.labs.filter((entry) => entry.subject === 'physics')).toHaveLength(19);
    expect(syllabusIndex.subjects.find((entry) => entry.subject === 'physics')?.labCount).toBe(19);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'physics' && entry.status === 'live'),
    ).toHaveLength(19);
    for (const id of [
      'phy-a-01-vernier-callipers',
      'phy-a-02-common-balance',
      'phy-a-13-screw-gauge',
      'phy-a-14-spherometer',
      'phy-b-01-ohms-law',
      'phy-b-08-prism',
    ]) {
      expect(syllabusIndex.labs.find((entry) => entry.id === id)?.status, id).toBe('live');
    }
  });

  it('keeps every widened palette hex warm and every new module clean', () => {
    const additions = [...PLG_MB_PALETTE_ADDITIONS];
    expect(additions).toHaveLength(4);
    const widened = listBalanceScaleHexes();
    for (const hex of additions) {
      expect(widened).toContain(hex);
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    for (const hex of widened) {
      expect(isBlueDominantHex(hex), hex).toBe(false);
    }
    // The pre-task engine hexes stay present (additive widening only).
    expect(widened).toContain('#1A1412');
    expect(widened).toContain('#F3722C');
    expect(widened.length).toBe(23 + 4);
  });

  it('renders the new exam scenes without callouts, truth attrs or reveal cards', () => {
    const forceScene = {
      forcePGwt: 30,
      forceQGwt: 50,
      steady: true,
      thetaDeg: 60,
      alphaDeg: 38.2,
      betaDeg: 21.8,
      marked: true,
      pHung: true,
      qHung: true,
    };
    const examForce = renderToString(
      createElement(BalanceScaleSvg, {
        benchVariant: 'force-board',
        examMode: true,
        scene: forceScene,
      }),
    );
    const guidedForce = renderToString(
      createElement(BalanceScaleSvg, {
        benchVariant: 'force-board',
        examMode: false,
        scene: forceScene,
      }),
    );
    expect(examForce).toContain('id="bs-pl-bench-svg"');
    expect(examForce).toContain('data-bs-pl-bench-apparatus="true"');
    expect(examForce).toContain('id="bs-pl-direction-marks"');
    expect(examForce).not.toContain('data-callout-tag');
    expect(guidedForce).toContain('data-callout-tag');
    expect(examForce).not.toMatch(MALAYALAM_RE);
    expect(examForce).not.toContain('trueWeight');

    const momentScene = {
      level: true,
      tiltDeg: 0,
      w1PosCm: 80,
      w2PosCm: 95,
      unknownPosCm: 15,
      w1G: 40,
      w2G: 20,
      unknownG: 60,
      pivotCm: 50,
      captured: true,
    };
    const examMoment = renderToString(
      createElement(BalanceScaleSvg, {
        benchVariant: 'moment-bar',
        examMode: true,
        scene: momentScene,
      }),
    );
    const guidedMoment = renderToString(
      createElement(BalanceScaleSvg, {
        benchVariant: 'moment-bar',
        examMode: false,
        scene: momentScene,
      }),
    );
    expect(examMoment).toContain('id="bs-mb-bench-svg"');
    expect(examMoment).toContain('data-bs-mb-bench-apparatus="true"');
    expect(examMoment).not.toContain('data-callout-tag');
    expect(guidedMoment).toContain('data-callout-tag');
    expect(examMoment).not.toMatch(MALAYALAM_RE);
    expect(examMoment).not.toContain('trueMass');
  });

  it('renders the new exam forms with their own ids and no truth leak', () => {
    const plgForm = renderToString(
      createElement(ReadingForm, {
        preset: PARALLELOGRAM_PRESET,
        examMode: true,
        zeroChecked: false,
        zeroInput: '',
        onZeroInputChange: () => undefined,
        onSaveZero: () => undefined,
        setupFeedback: null,
        arrangementOrder: parallelogramArrangementOrder(42),
        arrangementChoice: null,
        onSelectArrangement: () => undefined,
        formulaChecks: {},
        onFormulaChecksChange: () => undefined,
        activeTrial: 1,
        loggedSlots: new Set<number>(),
        fieldValues: {},
        onFieldChange: () => undefined,
        onLogReading: () => undefined,
        readingFeedback: null,
        previewPills: [],
        resultValues: {},
        onResultChange: () => undefined,
        vivaPrompt: pickParallelogramViva(42, 'exam', 41.5),
        vivaSelectedIndex: null,
        onVivaSelect: () => undefined,
        onSubmitAttempt: () => undefined,
      }),
    );
    expect(plgForm).toContain('id="bs-verify-options"');
    expect(plgForm).toContain('id="bs-log-btn"');
    expect(plgForm).toContain('id="bs-results"');
    expect(plgForm).toContain('id="bs-viva"');
    expect(plgForm).toContain('id="bs-submit-btn"');
    expect(plgForm).toContain('Force P');
    expect(plgForm).toContain('Angle between P and Q (θ)');
    expect(plgForm).toContain('Resultant R (calculated)');
    expect(plgForm).toContain('Unknown weight W (observed)');
    expect(plgForm).toContain('Not marked yet');
    expect(plgForm).not.toContain('id="bs-zero-input"');
    expect(plgForm).not.toContain('bs-pl-reveal');
    expect(plgForm).toContain('Enter each reading with its unit.');
    expect(plgForm).not.toContain('trueWeight');
    expect(plgForm).not.toContain('41.5');
    expect(plgForm).not.toMatch(MALAYALAM_RE);

    const momForm = renderToString(
      createElement(ReadingForm, {
        preset: MOMENT_BAR_PRESET,
        examMode: true,
        zeroChecked: false,
        zeroInput: '',
        onZeroInputChange: () => undefined,
        onSaveZero: () => undefined,
        setupFeedback: null,
        arrangementOrder: momentArrangementOrder(42),
        arrangementChoice: null,
        onSelectArrangement: () => undefined,
        formulaChecks: {},
        onFormulaChecksChange: () => undefined,
        activeTrial: 1,
        loggedSlots: new Set<number>(),
        fieldValues: {},
        onFieldChange: () => undefined,
        onLogReading: () => undefined,
        readingFeedback: null,
        previewPills: [],
        resultValues: {},
        onResultChange: () => undefined,
        vivaPrompt: pickMomentViva(42, 'exam', 41),
        vivaSelectedIndex: null,
        onVivaSelect: () => undefined,
        onSubmitAttempt: () => undefined,
      }),
    );
    expect(momForm).toContain('id="bs-mb-zero-input"');
    expect(momForm).toContain('id="bs-mb-zero-save-btn"');
    expect(momForm).toContain('id="bs-verify-options"');
    expect(momForm).toContain('id="bs-log-btn"');
    expect(momForm).toContain('id="bs-results"');
    expect(momForm).toContain('id="bs-viva"');
    expect(momForm).toContain('id="bs-submit-btn"');
    expect(momForm).toContain('Mass W₁');
    expect(momForm).toContain('Distance l₁ from pivot');
    expect(momForm).toContain('Unknown mass W');
    expect(momForm).not.toContain('id="bs-zero-input"');
    expect(momForm).not.toContain('bs-mb-reveal');
    expect(momForm).not.toContain('trueMass');
    expect(momForm).not.toContain('41.5');
    expect(momForm).not.toMatch(MALAYALAM_RE);
  });
});
