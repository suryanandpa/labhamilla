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
  balanceArrangementOrder,
  balanceExtremesDiv,
  balanceInterpolatedMassG,
  balanceRestDiv,
  balanceTrueRestDiv,
  boxMassRangeG,
  composeBoxMass,
  computeBalanceZeroDiv,
  generateBalanceSpec,
  gradeBalanceAttempt,
  isBracketingPair,
  listBalanceScaleHexes,
  parseDivInput,
  parseMassInput,
  pickBalanceViva,
  type BalanceAttemptInput,
  type BalanceAttemptRow,
  type BalanceChip,
  type BalanceRowTruth,
  type BalanceSpec,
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
    expect(Object.keys(BALANCE_SCALE_PRESETS)).toHaveLength(1);
    expect(BALANCE_PRESET.labId).toBe('phy-a-02-common-balance');
    expect(BALANCE_PRESET.vivaPoolId).toBe('balance');
    expect(getBalanceScalePreset('does-not-exist')).toBe(BALANCE_PRESET);
    expect(getBalanceScalePreset('')).toBe(BALANCE_PRESET);
    expect(getBalanceScalePreset('phy-a-03-parallelogram-law')).toBe(BALANCE_PRESET);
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
    expect(physicsCatalog.labs).toHaveLength(26);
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

  it('keeps the parallelogram-law and moment-bar rows byte-identical shell-ready', () => {
    for (const id of ['phy-a-03-parallelogram-law', 'phy-a-04-moment-bar']) {
      const sibling = physicsCatalog.labs.find((entry) => entry.id === id);
      expect(sibling).toBeDefined();
      if (!sibling) continue;
      expect(sibling.status).toBe('shell-ready');
      expect(sibling.apparatusId).toBe('app-balance-scale');
      expect(sibling.marks).toBe(18);
      expect(sibling.section).toBe('A');
      expect(Object.keys(sibling)).toHaveLength(14);
      expect(sibling.vivaBank).toBeUndefined();
      expect(sibling.faultDebugger).toBeUndefined();
      expect(sibling.videoSlot).toBeUndefined();
      expect(sibling.graphSchema).toBeNull();
      expect(Object.keys(sibling.recordBlueprint)).toEqual(['apparatus', 'procedure']);

      const indexRow = syllabusIndex.labs.find((entry) => entry.id === id);
      expect(indexRow?.status).toBe('shell-ready');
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

  it('leaves the rubric block untouched and takes physics to its 14th live row', () => {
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
    expect(physicsRows).toHaveLength(26);
    const physicsSubject = syllabusIndex.subjects.find((entry) => entry.subject === 'physics');
    expect(physicsSubject?.labCount).toBe(26);
    expect(
      syllabusIndex.labs.filter((entry) => entry.subject === 'physics' && entry.status === 'live'),
    ).toHaveLength(14);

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
