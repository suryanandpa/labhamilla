import { describe, expect, it } from 'vitest';
import catalogJson from '@data/syllabus/physics/catalog.json';
import indexJson from '@/data/syllabusIndex.data.json';
import { hasApparatus } from '@/apparatus/registry';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import {
  BRIDGE_OPTION_IDS,
  BRIDGE_ORDER_XOR,
  BRIDGE_RBOX_MAX_OHMS,
  BRIDGE_RBOX_MIN_OHMS,
  BRIDGE_VIVA_POOL,
  BRIDGE_VIVA_XOR,
  GALV_LC_DIV,
  GALV_MAX_DIV,
  GALV_MIN_DIV,
  GALV_DIV_PER_VOLT,
  LEARN_BRIDGE,
  LEARN_POT,
  MAX_PARALLAX_DEG,
  MB_EMF_V,
  MB_JOCKEY_MAX_CM,
  MB_JOCKEY_MIN_CM,
  MB_JOCKEY_STEP_CM,
  MB_PARALLAX_XOR,
  MB_WIRE_CM,
  MB_ZERO_XOR,
  POT_OPTION_IDS,
  POT_ORDER_XOR,
  POT_RBOX_MAX_OHMS,
  POT_RBOX_MIN_OHMS,
  POT_VIVA_POOL,
  POT_VIVA_XOR,
  TRIAL_COUNT,
  bridgeDeflectionDiv,
  bridgeNullCm,
  bridgeOptionOrder,
  clampBridgeRBoxOhms,
  clampParallaxDeg,
  clampPotRBoxOhms,
  composeResistivityInput,
  computeZeroErrorDiv,
  crossSectionAreaMm2,
  generateBridgeSpec,
  generatePotSpec,
  gradeBridgeAttempt,
  gradePotAttempt,
  initialParallaxDeg,
  internalFromReadings,
  listMetreBridgeHexes,
  parallaxShiftDiv,
  parseDivInput,
  parseAreaMm2Input,
  parseGradientInput,
  parseReadingInUnit,
  parseResistivityInput,
  pickBridgeViva,
  pickPotViva,
  potDeflectionDiv,
  potGradientVPerCm,
  potNullCm,
  potOptionOrder,
  potSecondaryV,
  resistivityOhmM,
  unknownFromReadings,
  type BridgeAttemptInput,
  type BridgeAttemptRow,
  type BridgeFormulaChecks,
  type BridgeRowTruth,
  type BridgeSpec,
  type PotAttemptInput,
  type PotAttemptRow,
  type PotFormulaChecks,
  type PotRowTruth,
  type PotSpec,
} from '../engine';
import {
  BRIDGE_COACH_STEPS,
  BRIDGE_DEMO_FRAMES,
  POT_COACH_STEPS,
  POT_DEMO_FRAMES,
} from '../metreBridgeCoachSteps';
import {
  BRIDGE_PRESET,
  GALVANOMETER_METER_SPEC,
  MB_PALETTE_HEXES,
  METRE_BRIDGE_PRESETS,
  POT_PRESET,
  getMetreBridgePreset,
  listPresetHexes,
} from '../metreBridgePresets';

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

/** Raw source text of every metre-bridge module (no node:fs needed). */
const RAW_SOURCE = import.meta.glob('../*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

function tidy12(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value === 0) return 0;
  return Number(value.toPrecision(12));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function itemEarned(
  result: { breakdown: { items: Array<{ id: string; earned: number }> } },
  id: string,
): number {
  return result.breakdown.items.find((item) => item.id === id)?.earned ?? -1;
}

/* ------------------------------ Bridge helpers ---------------------------- */

function bridgeTruths(spec: BridgeSpec): BridgeRowTruth[] {
  return spec.chips.map((chip) => ({
    rBoxOhms: chip.rBoxOhms,
    nullCm: chip.nullCm,
    gapOrder: chip.gapOrder,
  }));
}

function perfectBridgeRows(spec: BridgeSpec): BridgeAttemptRow[] {
  return spec.chips.map((chip) => {
    const typedL = round1(chip.nullCm);
    const typedS = unknownFromReadings(chip.rBoxOhms, typedL, chip.gapOrder);
    return {
      trialSlot: chip.chip,
      resistanceRaw: chip.rBoxOhms.toFixed(1) + ' Ω',
      lengthRaw: typedL.toFixed(1) + ' cm',
      unknownRaw: typedS.toFixed(2) + ' Ω',
    };
  });
}

function perfectBridgeInput(spec: BridgeSpec = LEARN_BRIDGE): BridgeAttemptInput {
  const area = crossSectionAreaMm2(spec.diameterMm);
  const rho = resistivityOhmM(spec.sOhms, spec.diameterMm, spec.lengthM);
  return {
    spec,
    trueZeroErrorDiv: 0,
    formulaFlags: {
      wheatstoneBalance: true,
      sFormula: true,
      resistivityFormulas: true,
      interchangeRule: true,
    },
    circuitVerified: true,
    enteredZeroErrorDiv: 0,
    rows: perfectBridgeRows(spec),
    truths: bridgeTruths(spec),
    meanS: '15.00 Ω',
    areaMm2: area.toFixed(4),
    resistivity: rho.toPrecision(4) + ' Ω·m',
    vivaCorrect: true,
  };
}

/* --------------------------- Potentiometer helpers ------------------------ */

function potTruths(spec: PotSpec): PotRowTruth[] {
  return spec.chips.map((chip) => ({
    rBoxOhms: chip.rBoxOhms,
    l0Cm: spec.openNullCm,
    lCm: chip.nullCm,
    shuntClosed: true,
  }));
}

function perfectPotRows(spec: PotSpec): PotAttemptRow[] {
  return spec.chips.map((chip) => {
    const typedL0 = round1(spec.openNullCm);
    const typedL = round1(chip.nullCm);
    const computedR = internalFromReadings(chip.rBoxOhms, typedL0, typedL);
    return {
      trialSlot: chip.chip,
      resistanceRaw: chip.rBoxOhms.toFixed(0) + ' Ω',
      l0Raw: typedL0.toFixed(1) + ' cm',
      lRaw: typedL.toFixed(1) + ' cm',
      internalRaw: computedR.toFixed(2) + ' Ω',
    };
  });
}

function perfectPotInput(spec: PotSpec = LEARN_POT): PotAttemptInput {
  return {
    spec,
    trueZeroErrorDiv: 0,
    formulaFlags: {
      emfBalance: true,
      terminalV: true,
      internalR: true,
      gradient: true,
      noCurrentPrinciple: true,
    },
    circuitVerified: true,
    enteredZeroErrorDiv: 0,
    rows: perfectPotRows(spec),
    truths: potTruths(spec),
    meanR: '5.00 Ω',
    gradient: '0.0200',
    cellEmf: '1.20 V',
    vivaCorrect: true,
  };
}

/* ================================ 1 ===================================== */

describe('1. Metre-bridge constants', () => {
  it('locks the shared wire bench constants and XOR salts', () => {
    expect(MB_EMF_V).toBe(2.0);
    expect(MB_WIRE_CM).toBe(100);
    expect(MB_JOCKEY_MIN_CM).toBe(0);
    expect(MB_JOCKEY_MAX_CM).toBe(100);
    expect(MB_JOCKEY_STEP_CM).toBe(0.1);
    expect(TRIAL_COUNT).toBe(6);
    expect(MAX_PARALLAX_DEG).toBe(20);
    expect(GALV_MIN_DIV).toBe(-30);
    expect(GALV_MAX_DIV).toBe(30);
    expect(GALV_LC_DIV).toBe(1);
    expect(GALV_DIV_PER_VOLT).toBe(1000);
    expect(BRIDGE_RBOX_MIN_OHMS).toBe(0.1);
    expect(BRIDGE_RBOX_MAX_OHMS).toBe(99.9);
    expect(POT_RBOX_MIN_OHMS).toBe(1);
    expect(POT_RBOX_MAX_OHMS).toBe(99);

    expect(MB_ZERO_XOR).toBe(0x6d627267);
    expect(MB_PARALLAX_XOR).toBe(0x6d627061);
    expect(BRIDGE_VIVA_XOR).toBe(0x6d627202);
    expect(BRIDGE_ORDER_XOR).toBe(0x6d627203);
    expect(POT_VIVA_XOR).toBe(0x706f7402);
    expect(POT_ORDER_XOR).toBe(0x706f7403);

    const salts = [
      MB_ZERO_XOR,
      MB_PARALLAX_XOR,
      BRIDGE_VIVA_XOR,
      BRIDGE_ORDER_XOR,
      POT_VIVA_XOR,
      POT_ORDER_XOR,
    ];
    expect(new Set(salts).size).toBe(6);
  });
});

/* ================================ 2 ===================================== */

describe('2. Bridge math', () => {
  it('computes the ideal balance length in both gap orders', () => {
    expect(bridgeNullCm(10, 15, 'normal')).toBe(40);
    expect(bridgeNullCm(10, 15, 'interchanged')).toBe(60);
    expect(bridgeNullCm(25, 15, 'normal')).toBe(62.5);
    expect(bridgeNullCm(25, 15, 'interchanged')).toBe(37.5);
    expect(bridgeNullCm(15, 15, 'normal')).toBe(50);
    expect(bridgeNullCm(15, 15, 'interchanged')).toBe(50);
    // Interchange identity: l2 = 100 - l exactly on the clean bench.
    expect(bridgeNullCm(25, 15, 'interchanged')).toBe(tidy12(100 - bridgeNullCm(25, 15, 'normal')));
    expect(bridgeNullCm(10, 15, 'interchanged')).toBe(tidy12(100 - bridgeNullCm(10, 15, 'normal')));
  });

  it('shows opposite deflections at the two wire ends and zero at the null', () => {
    const atZeroEnd = bridgeDeflectionDiv(0, 10, 15, 'normal');
    const atHundredEnd = bridgeDeflectionDiv(100, 10, 15, 'normal');
    expect(atZeroEnd).toBeGreaterThan(0);
    expect(atHundredEnd).toBeLessThan(0);
    expect(atZeroEnd).toBe(GALV_MAX_DIV);
    expect(atHundredEnd).toBe(GALV_MIN_DIV);
    expect(bridgeDeflectionDiv(40, 10, 15, 'normal')).toBe(0);
    expect(bridgeDeflectionDiv(0, 25, 15, 'interchanged')).toBe(GALV_MAX_DIV);
    expect(bridgeDeflectionDiv(100, 25, 15, 'interchanged')).toBe(GALV_MIN_DIV);
    expect(bridgeDeflectionDiv(37.5, 25, 15, 'interchanged')).toBe(0);
    expect(bridgeDeflectionDiv(40.1, 10, 15, 'normal')).toBe(-2);
    expect(bridgeDeflectionDiv(39.9, 10, 15, 'normal')).toBe(2);
  });

  it('pins the sub-grid needle-zero band shut (±0.025 cm vs the 0.1 cm jockey grid)', () => {
    // 20 div/cm at the 0.02 V/cm gradient -> 0.4 div at 0.02 cm is still rounded to zero,
    // while 0.03 cm gives 0.6 div (leaves zero): the band is narrower than the grid step.
    expect(bridgeDeflectionDiv(40.02, 10, 15, 'normal')).toBe(0);
    expect(bridgeDeflectionDiv(40.03, 10, 15, 'normal')).toBe(-1);
    expect(bridgeDeflectionDiv(39.98, 10, 15, 'normal')).toBe(0);
    expect(bridgeDeflectionDiv(39.97, 10, 15, 'normal')).toBe(1);
  });

  it('recovers S = 15 from every guided row in BOTH gap orders', () => {
    expect(unknownFromReadings(10, 40, 'normal')).toBe(15);
    expect(unknownFromReadings(15, 50, 'normal')).toBe(15);
    expect(unknownFromReadings(25, 62.5, 'normal')).toBe(15);
    expect(unknownFromReadings(25, 37.5, 'interchanged')).toBe(15);
    expect(unknownFromReadings(15, 50, 'interchanged')).toBe(15);
    expect(unknownFromReadings(10, 60, 'interchanged')).toBe(15);
  });

  it('clamps the resistance box to [0.1, 99.9] ohm on the 0.1 ohm step', () => {
    expect(clampBridgeRBoxOhms(0)).toBe(0.1);
    expect(clampBridgeRBoxOhms(-5)).toBe(0.1);
    expect(clampBridgeRBoxOhms(0.14)).toBe(0.1);
    expect(clampBridgeRBoxOhms(0.16)).toBe(0.2);
    expect(clampBridgeRBoxOhms(12.34)).toBe(12.3);
    expect(clampBridgeRBoxOhms(99.94)).toBe(99.9);
    expect(clampBridgeRBoxOhms(150)).toBe(99.9);
    expect(clampBridgeRBoxOhms(Number.NaN)).toBe(0.1);
  });

  it('computes area and resistivity and is NaN-safe on degenerate inputs', () => {
    expect(crossSectionAreaMm2(0.34)).toBeCloseTo(0.0908, 4);
    expect(crossSectionAreaMm2(0.34)).toBeCloseTo((Math.PI * 0.34 * 0.34) / 4, 10);
    expect(resistivityOhmM(15, 0.34, 0.8)).toBeCloseTo(1.7024e-6, 9);
    expect(resistivityOhmM(15, 0.34, 0.8)).toBeCloseTo(
      (15 * Math.PI * 0.34 * 0.34 * 1e-6) / (4 * 0.8),
      12,
    );

    expect(bridgeNullCm(Number.NaN, 15, 'normal')).toBe(0);
    expect(bridgeNullCm(10, Number.NaN, 'normal')).toBe(0);
    expect(bridgeNullCm(0, 0, 'normal')).toBe(0);
    expect(bridgeNullCm(-10, 15, 'normal')).toBe(0);
    expect(bridgeDeflectionDiv(Number.NaN, 10, 15, 'normal')).toBe(0);
    expect(bridgeDeflectionDiv(40, 0, 0, 'normal')).toBe(0);
    expect(unknownFromReadings(Number.NaN, 40, 'normal')).toBe(0);
    expect(unknownFromReadings(10, 0, 'normal')).toBe(0);
    expect(unknownFromReadings(10, 100, 'normal')).toBe(0);
    expect(unknownFromReadings(10, 100, 'interchanged')).toBe(0);
    expect(unknownFromReadings(0, 40, 'normal')).toBe(0);
    expect(crossSectionAreaMm2(0)).toBe(0);
    expect(crossSectionAreaMm2(-0.5)).toBe(0);
    expect(crossSectionAreaMm2(Number.NaN)).toBe(0);
    expect(resistivityOhmM(15, 0, 0.8)).toBe(0);
    expect(resistivityOhmM(15, 0.34, 0)).toBe(0);
    expect(resistivityOhmM(0, 0.34, 0.8)).toBe(0);
    expect(resistivityOhmM(Number.NaN, 0.34, 0.8)).toBe(0);
    expect(resistivityOhmM(Number.POSITIVE_INFINITY, 0.34, 0.8)).toBe(0);
    expect(Number.isNaN(unknownFromReadings(Number.NaN, Number.NaN, 'normal'))).toBe(false);
  });
});

/* ================================ 3 ===================================== */

describe('3. Potentiometer math', () => {
  it('locks the gradient, secondary voltage, null and internal-resistance formulas', () => {
    expect(potGradientVPerCm()).toBe(0.02);
    expect(potSecondaryV(1.2, 5, 10, false)).toBeCloseTo(1.2, 12);
    expect(potSecondaryV(1.2, 5, 10, true)).toBeCloseTo(0.8, 12);
    expect(potNullCm(1.2, 0.02)).toBe(60);
    expect(potNullCm(0.8, 0.02)).toBe(40);
    expect(internalFromReadings(10, 60, 40)).toBe(5);
    expect(internalFromReadings(5, 60, 30)).toBe(5);
    expect(internalFromReadings(35, 60, 52.5)).toBe(5);
    // Same algebra in the R(l0/l - 1) form.
    expect(internalFromReadings(10, 60, 40)).toBeCloseTo(10 * (60 / 40 - 1), 12);
  });

  it('recovers r = 5.00 from every guided row, with l < l0 and null ascending in R', () => {
    expect(LEARN_POT.cellEmfV).toBe(1.2);
    expect(LEARN_POT.internalOhms).toBe(5);
    expect(LEARN_POT.openNullCm).toBe(60);
    expect(LEARN_POT.gradientVPerCm).toBe(0.02);
    expect(LEARN_POT.chips.map((chip) => chip.rBoxOhms)).toEqual([5, 10, 15, 20, 25, 35]);
    expect(LEARN_POT.chips.map((chip) => chip.nullCm)).toEqual([30, 40, 45, 48, 50, 52.5]);
    LEARN_POT.chips.forEach((chip, index) => {
      expect(chip.chip).toBe(index + 1);
      expect(chip.nullCm).toBeLessThan(LEARN_POT.openNullCm);
      if (index > 0) {
        expect(chip.nullCm).toBeGreaterThan(LEARN_POT.chips[index - 1].nullCm);
      }
      expect(internalFromReadings(chip.rBoxOhms, LEARN_POT.openNullCm, chip.nullCm)).toBe(5);
      const v = potSecondaryV(1.2, 5, chip.rBoxOhms, true);
      expect(potNullCm(v, 0.02)).toBeCloseTo(chip.nullCm, 9);
    });
  });

  it('pins the potentiometer end-tap polarity and the sub-grid null band', () => {
    const v = potSecondaryV(1.2, 5, 10, true); // 0.8 V -> null at 40 cm
    expect(potDeflectionDiv(0, v, 0.02)).toBeLessThan(0);
    expect(potDeflectionDiv(100, v, 0.02)).toBeGreaterThan(0);
    expect(potDeflectionDiv(40, v, 0.02)).toBe(0);
    expect(potDeflectionDiv(40.1, v, 0.02)).toBe(2);
    expect(potDeflectionDiv(39.9, v, 0.02)).toBe(-2);
    // 20 div/cm -> ±0.02 cm still reads zero; ±0.03 cm leaves zero.
    expect(potDeflectionDiv(40.02, v, 0.02)).toBe(0);
    expect(potDeflectionDiv(40.03, v, 0.02)).toBe(1);
    expect(potDeflectionDiv(39.98, v, 0.02)).toBe(0);
    expect(potDeflectionDiv(39.97, v, 0.02)).toBe(-1);
  });

  it('clamps the shunt box and stays NaN-safe on degenerate inputs', () => {
    expect(clampPotRBoxOhms(0)).toBe(1);
    expect(clampPotRBoxOhms(0.4)).toBe(1);
    expect(clampPotRBoxOhms(1.4)).toBe(1);
    expect(clampPotRBoxOhms(1.6)).toBe(2);
    expect(clampPotRBoxOhms(99.6)).toBe(99);
    expect(clampPotRBoxOhms(500)).toBe(99);
    expect(clampPotRBoxOhms(Number.NaN)).toBe(1);

    expect(potGradientVPerCm(0, 100)).toBe(0);
    expect(potGradientVPerCm(2, 0)).toBe(0);
    expect(potGradientVPerCm(Number.NaN, 100)).toBe(0);
    expect(potSecondaryV(Number.NaN, 5, 10, true)).toBe(0);
    expect(potSecondaryV(0, 5, 10, true)).toBe(0);
    expect(potSecondaryV(1.2, 5, 0, true)).toBe(0);
    expect(potSecondaryV(1.2, -10, 10, true)).toBe(0);
    expect(potNullCm(1.2, 0)).toBe(0);
    expect(potNullCm(0, 0.02)).toBe(0);
    expect(potNullCm(Number.NaN, 0.02)).toBe(0);
    expect(potDeflectionDiv(Number.NaN, 0.8, 0.02)).toBe(0);
    expect(potDeflectionDiv(40, 0.8, 0)).toBe(0);
    expect(internalFromReadings(10, 60, 0)).toBe(0);
    expect(internalFromReadings(0, 60, 40)).toBe(0);
    expect(internalFromReadings(Number.NaN, 60, 40)).toBe(0);
    expect(Number.isNaN(potDeflectionDiv(Number.NaN, Number.NaN, Number.NaN))).toBe(false);
  });
});

/* ================================ 4 ===================================== */

describe('4. Seeded determinism, bounds and the parked-null property', () => {
  it('is deterministic per seed and differs across seeds; non-exam modes return the learn table', () => {
    for (const seed of [1, 42, 999, 77777]) {
      expect(generateBridgeSpec(seed, 'exam')).toEqual(generateBridgeSpec(seed, 'exam'));
      expect(generatePotSpec(seed, 'exam')).toEqual(generatePotSpec(seed, 'exam'));
    }
    expect(generateBridgeSpec(1, 'exam')).not.toEqual(generateBridgeSpec(2, 'exam'));
    expect(generatePotSpec(1, 'exam')).not.toEqual(generatePotSpec(2, 'exam'));
    expect(generateBridgeSpec(7, 'learn')).toBe(LEARN_BRIDGE);
    expect(generateBridgeSpec(7, 'auto-demo')).toBe(LEARN_BRIDGE);
    expect(generatePotSpec(7, 'learn')).toBe(LEARN_POT);
    expect(generatePotSpec(7, 'auto-demo')).toBe(LEARN_POT);
  });

  it('pins the LEARN_BRIDGE guided table exactly (hard-coded §1 table)', () => {
    expect(LEARN_BRIDGE.emfV).toBe(2);
    expect(LEARN_BRIDGE.sOhms).toBe(15);
    expect(LEARN_BRIDGE.lengthM).toBe(0.8);
    expect(LEARN_BRIDGE.diameterMm).toBe(0.34);
    expect(LEARN_BRIDGE.chips).toHaveLength(6);
    expect(LEARN_BRIDGE.chips.map((chip) => chip.chip)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(LEARN_BRIDGE.chips.map((chip) => chip.gapOrder)).toEqual([
      'normal',
      'normal',
      'normal',
      'interchanged',
      'interchanged',
      'interchanged',
    ]);
    expect(LEARN_BRIDGE.chips.map((chip) => chip.rBoxOhms)).toEqual([10, 15, 25, 25, 15, 10]);
    expect(LEARN_BRIDGE.chips.map((chip) => chip.targetCm)).toEqual([40, 50, 62.5, 37.5, 50, 60]);
    expect(LEARN_BRIDGE.chips.map((chip) => chip.nullCm)).toEqual([40, 50, 62.5, 37.5, 50, 60]);
    expect(crossSectionAreaMm2(0.34)).toBeCloseTo(0.0908, 4);
    expect(resistivityOhmM(15, 0.34, 0.8)).toBeCloseTo(1.7e-6, 7);
  });

  it('keeps every seeded bridge inside the DHSE bounds across 60 seeds', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateBridgeSpec(seed, 'exam');
      expect(spec.emfV).toBe(2);
      expect(spec.sOhms).toBeGreaterThanOrEqual(9);
      expect(spec.sOhms).toBeLessThanOrEqual(21);
      expect(spec.sOhms * 10).toBeCloseTo(Math.round(spec.sOhms * 10), 9);
      expect(spec.lengthM).toBeGreaterThanOrEqual(0.6);
      expect(spec.lengthM).toBeLessThanOrEqual(1.0);
      expect(spec.diameterMm).toBeGreaterThanOrEqual(0.28);
      expect(spec.diameterMm).toBeLessThanOrEqual(0.48);
      expect(spec.chips).toHaveLength(6);

      const rho = resistivityOhmM(spec.sOhms, spec.diameterMm, spec.lengthM);
      expect(rho).toBeGreaterThanOrEqual(5e-7);
      expect(rho).toBeLessThanOrEqual(7e-6);

      for (let k = 0; k < 6; k += 1) {
        const chip = spec.chips[k];
        expect(chip.chip).toBe(k + 1);
        expect(chip.gapOrder).toBe(k < 3 ? 'normal' : 'interchanged');
        expect(chip.rBoxOhms).toBeGreaterThanOrEqual(6);
        expect(chip.rBoxOhms).toBeLessThanOrEqual(49);
        expect(chip.rBoxOhms).toBeGreaterThanOrEqual(BRIDGE_RBOX_MIN_OHMS);
        expect(chip.rBoxOhms).toBeLessThanOrEqual(BRIDGE_RBOX_MAX_OHMS);
        // 0.1-ohm representable
        expect(
          Math.abs(chip.rBoxOhms * 10 - Math.round(chip.rBoxOhms * 10)),
        ).toBeLessThan(1e-9);
        // True null sits within 0.25 cm of the chip target (and within 0.2 by construction).
        expect(Math.abs(chip.nullCm - chip.targetCm)).toBeLessThanOrEqual(0.25 + 1e-9);
        // Nearest 0.1 cm park is within 0.05 cm (inside the ±0.1 cm row tolerance).
        const park = round1(chip.nullCm);
        expect(Math.abs(park - chip.nullCm)).toBeLessThanOrEqual(0.05 + 1e-9);
        // Parked-null property: needle reads zero at the true null, ≤1 div at the nearest park,
        // and the zero band is narrower than the 0.1 cm grid step.
        expect(bridgeDeflectionDiv(chip.nullCm, chip.rBoxOhms, spec.sOhms, chip.gapOrder)).toBe(0);
        expect(
          Math.abs(bridgeDeflectionDiv(park, chip.rBoxOhms, spec.sOhms, chip.gapOrder)),
        ).toBeLessThanOrEqual(1);
        expect(
          bridgeDeflectionDiv(chip.nullCm + 0.03, chip.rBoxOhms, spec.sOhms, chip.gapOrder),
        ).not.toBe(0);
        expect(
          bridgeDeflectionDiv(chip.nullCm - 0.03, chip.rBoxOhms, spec.sOhms, chip.gapOrder),
        ).not.toBe(0);
        const zeroSteps = [park - 0.1, park, park + 0.1].filter(
          (x) =>
            x >= 0 &&
            x <= 100 &&
            bridgeDeflectionDiv(x, chip.rBoxOhms, spec.sOhms, chip.gapOrder) === 0,
        ).length;
        expect(zeroSteps).toBeLessThanOrEqual(1);
        for (const value of [chip.rBoxOhms, chip.targetCm, chip.nullCm]) {
          expect(Number.isFinite(value)).toBe(true);
        }
      }

      // Chips 4-6 mirror chips 1-3 with R reversed and null = 100 - l_true exactly.
      for (let k = 0; k < 3; k += 1) {
        const normal = spec.chips[k];
        const inter = spec.chips[5 - k];
        expect(inter.rBoxOhms).toBe(normal.rBoxOhms);
        expect(inter.nullCm).toBe(tidy12(100 - normal.nullCm));
      }
    }
  });

  it('pins the LEARN_POT guided table and keeps every seeded pot inside bounds across 60 seeds', () => {
    expect(LEARN_POT.cellEmfV).toBe(1.2);
    expect(LEARN_POT.internalOhms).toBe(5);
    expect(LEARN_POT.gradientVPerCm).toBe(0.02);
    expect(LEARN_POT.openNullCm).toBe(60);
    expect(LEARN_POT.chips.map((chip) => chip.rBoxOhms)).toEqual([5, 10, 15, 20, 25, 35]);
    expect(LEARN_POT.chips.map((chip) => chip.nullCm)).toEqual([30, 40, 45, 48, 50, 52.5]);

    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generatePotSpec(seed, 'exam');
      expect(spec.driverEmfV).toBe(2);
      expect(spec.gradientVPerCm).toBe(0.02);
      expect(spec.cellEmfV).toBeGreaterThanOrEqual(0.8);
      expect(spec.cellEmfV).toBeLessThanOrEqual(1.4);
      expect(spec.internalOhms).toBeGreaterThanOrEqual(1);
      expect(spec.internalOhms).toBeLessThanOrEqual(6);
      expect(spec.openNullCm).toBeGreaterThanOrEqual(40);
      expect(spec.openNullCm).toBeLessThanOrEqual(70);
      // l0 on the 0.5 cm grid
      expect(Math.abs(spec.openNullCm * 2 - Math.round(spec.openNullCm * 2))).toBeLessThan(1e-9);
      expect(spec.openNullCm).toBeCloseTo(spec.cellEmfV * 50, 9);
      expect(spec.chips).toHaveLength(6);

      let step: number | null = null;
      for (let k = 0; k < 6; k += 1) {
        const chip = spec.chips[k];
        expect(chip.chip).toBe(k + 1);
        expect(Number.isInteger(chip.rBoxOhms)).toBe(true);
        expect(chip.rBoxOhms).toBeGreaterThanOrEqual(5);
        expect(chip.rBoxOhms).toBeLessThanOrEqual(75);
        expect(chip.rBoxOhms).toBeGreaterThanOrEqual(POT_RBOX_MIN_OHMS);
        expect(chip.rBoxOhms).toBeLessThanOrEqual(POT_RBOX_MAX_OHMS);
        if (k > 0) {
          const delta = chip.rBoxOhms - spec.chips[k - 1].rBoxOhms;
          if (step === null) step = delta;
          expect(delta).toBe(step);
          expect([5, 10]).toContain(delta);
        }
        expect(chip.nullCm).toBeGreaterThan(15);
        expect(chip.nullCm).toBeLessThan(spec.openNullCm);
        if (k > 0) {
          expect(chip.nullCm).toBeGreaterThan(spec.chips[k - 1].nullCm);
        }
        // Nearest 0.1 cm park within 0.05 cm, parked needle within 1 div, null reads 0.
        const park = round1(chip.nullCm);
        expect(Math.abs(park - chip.nullCm)).toBeLessThanOrEqual(0.05 + 1e-9);
        const v = potSecondaryV(spec.cellEmfV, spec.internalOhms, chip.rBoxOhms, true);
        expect(potDeflectionDiv(chip.nullCm, v, spec.gradientVPerCm)).toBe(0);
        expect(Math.abs(potDeflectionDiv(park, v, spec.gradientVPerCm))).toBeLessThanOrEqual(1);
        expect(potDeflectionDiv(chip.nullCm + 0.03, v, spec.gradientVPerCm)).not.toBe(0);
        expect(potDeflectionDiv(chip.nullCm - 0.03, v, spec.gradientVPerCm)).not.toBe(0);
        const zeroSteps = [park - 0.1, park, park + 0.1].filter(
          (x) =>
            x > 0 &&
            x < 100 &&
            potDeflectionDiv(x, v, spec.gradientVPerCm) === 0,
        ).length;
        expect(zeroSteps).toBeLessThanOrEqual(1);
        for (const value of [chip.rBoxOhms, chip.nullCm]) {
          expect(Number.isFinite(value)).toBe(true);
        }
      }
      for (const value of [spec.cellEmfV, spec.internalOhms, spec.openNullCm, spec.gradientVPerCm]) {
        expect(Number.isFinite(value)).toBe(true);
      }
    }
  });
});

/* ================================ 5 ===================================== */

describe('5. Dormant mess-up streams', () => {
  it('generates signed zero errors in ±[1, 2] div only when enabled', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const zero = computeZeroErrorDiv(seed, true);
      expect([-2, -1, 1, 2]).toContain(zero);
      expect(computeZeroErrorDiv(seed, false)).toBe(0);
      expect(computeZeroErrorDiv(seed, true)).toBe(zero);
    }
  });

  it('generates signed parallax offsets in ±[10, 16]° only when enabled and clamps/shifts in whole LC', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const deg = initialParallaxDeg(seed, true);
      expect(Math.abs(deg)).toBeGreaterThanOrEqual(10);
      expect(Math.abs(deg)).toBeLessThanOrEqual(16);
      expect(initialParallaxDeg(seed, false)).toBe(0);
      expect(initialParallaxDeg(seed, true)).toBe(deg);
    }
    expect(clampParallaxDeg(45)).toBe(20);
    expect(clampParallaxDeg(-45)).toBe(-20);
    expect(clampParallaxDeg(0)).toBe(0);
    expect(clampParallaxDeg(Number.NaN)).toBe(0);
    expect(parallaxShiftDiv(12)).toBe(1);
    expect(parallaxShiftDiv(25)).toBe(2);
    expect(parallaxShiftDiv(0)).toBe(0);
    expect(parallaxShiftDiv(10)).toBe(1);
    expect(parallaxShiftDiv(20)).toBe(2);
    expect(parallaxShiftDiv(-12)).toBe(-1);
    expect(parallaxShiftDiv(-25)).toBe(-2);
    expect(parallaxShiftDiv(4)).toBe(0);
  });
});

/* ================================ 6 ===================================== */

describe('6. Bridge grading (18-mark DHSE scheme)', () => {
  it('awards 18/18 with breakdown 5/2/6/4/1 for the perfect guided attempt', () => {
    const result = gradeBridgeAttempt(perfectBridgeInput());
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(itemEarned(result, 'formula')).toBe(5);
    expect(itemEarned(result, 'setup')).toBe(2);
    expect(itemEarned(result, 'performance')).toBe(6);
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(itemEarned(result, 'viva')).toBe(1);
    expect(result.notes).toEqual([]);
    expect(result.rowResults).toHaveLength(6);
    expect(result.rowResults.every((row) => row.ok)).toBe(true);
    expect(result.trueValues.sOhms).toBe(15);
    expect(result.trueValues.areaMm2).toBeCloseTo(0.0908, 4);
    expect(result.trueValues.resistivityOhmM).toBeCloseTo(1.7024e-6, 9);
  });

  it('also awards 18/18 for a perfect seeded exam attempt (seed 42)', () => {
    const spec = generateBridgeSpec(42, 'exam');
    const result = gradeBridgeAttempt({
      ...perfectBridgeInput(spec),
      meanS: spec.sOhms.toFixed(2) + ' Ω',
    });
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
  });

  it('scores setup ≤ 1 when the circuit tap is wrong or the resting zero is off', () => {
    const base = perfectBridgeInput();
    const wrongCircuit = gradeBridgeAttempt({ ...base, circuitVerified: false });
    expect(itemEarned(wrongCircuit, 'setup')).toBe(1);
    expect(wrongCircuit.breakdown.earnedTotal).toBe(17);

    const wrongZero = gradeBridgeAttempt({ ...base, enteredZeroErrorDiv: 2 });
    expect(itemEarned(wrongZero, 'setup')).toBe(1);

    const neither = gradeBridgeAttempt({
      ...base,
      circuitVerified: false,
      enteredZeroErrorDiv: null,
    });
    expect(itemEarned(neither, 'setup')).toBe(0);
  });

  it('scores a chip-4 row logged without the gap flip 0 with note gap_order_mismatch', () => {
    const base = perfectBridgeInput();
    const result = gradeBridgeAttempt({
      ...base,
      rows: base.rows.map((row, index) =>
        index === 3 ? { ...row, resistanceRaw: '25.0 Ω', lengthRaw: '62.5 cm', unknownRaw: '15.00 Ω' } : row,
      ),
      truths: base.truths.map((truth, index) =>
        index === 3 ? { ...truth, rBoxOhms: 25, nullCm: 62.5, gapOrder: 'normal' as const } : truth,
      ),
    });
    expect(result.rowResults[3].gapOk).toBe(false);
    expect(result.rowResults[3].ok).toBe(false);
    expect(result.notes).toContain('gap_order_mismatch');
    expect(itemEarned(result, 'performance')).toBe(5);
    expect(result.breakdown.earnedTotal).toBe(17);
  });

  it('drops the row when l is off by > 0.1 cm, R off by > 0.1 Ω, or the S cell is inconsistent', () => {
    const base = perfectBridgeInput();

    const badL = gradeBridgeAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 0 ? { ...row, lengthRaw: '40.2 cm' } : row)),
    });
    expect(badL.rowResults[0].lengthOk).toBe(false);
    expect(badL.rowResults[0].ok).toBe(false);
    expect(itemEarned(badL, 'performance')).toBe(5);

    const badR = gradeBridgeAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 1 ? { ...row, resistanceRaw: '15.2 Ω' } : row)),
    });
    expect(badR.rowResults[1].resistanceOk).toBe(false);
    expect(itemEarned(badR, 'performance')).toBe(5);

    const badS = gradeBridgeAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 2 ? { ...row, unknownRaw: '20.00 Ω' } : row)),
    });
    expect(badS.rowResults[2].unknownOk).toBe(false);
    expect(badS.rowResults[2].ok).toBe(false);
    expect(itemEarned(badS, 'performance')).toBe(5);
  });

  it('flags trial_slot_reused for a repeated chip and scores that row zero', () => {
    const base = perfectBridgeInput();
    const result = gradeBridgeAttempt({
      ...base,
      rows: [
        ...base.rows,
        {
          trialSlot: 2,
          resistanceRaw: '15.0 Ω',
          lengthRaw: '50.0 cm',
          unknownRaw: '15.00 Ω',
        },
      ],
      truths: [...base.truths, { rBoxOhms: 15, nullCm: 50, gapOrder: 'normal' }],
    });
    expect(result.notes).toContain('trial_slot_reused');
    expect(result.rowResults[6].reused).toBe(true);
    expect(result.rowResults[6].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(6);
  });

  it('grades the results block: mean S alias/bare, area ±2%, resistivity ±5% with Ω·cm, unit mark', () => {
    const base = perfectBridgeInput();

    const alias = gradeBridgeAttempt({ ...base, meanS: '15 ohm' });
    expect(itemEarned(alias, 'calculation')).toBe(4);
    expect(alias.notes).not.toContain('missing_or_wrong_unit');

    const noUnit = gradeBridgeAttempt({ ...base, meanS: '15' });
    expect(noUnit.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(noUnit, 'calculation')).toBeLessThanOrEqual(3);

    const badMean = gradeBridgeAttempt({ ...base, meanS: '17.0 Ω' });
    expect(itemEarned(badMean, 'calculation')).toBeLessThanOrEqual(3);

    const badArea = gradeBridgeAttempt({ ...base, areaMm2: '0.10' });
    expect(itemEarned(badArea, 'calculation')).toBeLessThanOrEqual(3);

    const rho = '1.70e-6 Ω·m';
    expect(itemEarned(gradeBridgeAttempt({ ...base, resistivity: rho }), 'calculation')).toBe(4);
    expect(
      itemEarned(gradeBridgeAttempt({ ...base, resistivity: '1.70e-4 Ω·cm' }), 'calculation'),
    ).toBe(4);
    expect(
      itemEarned(gradeBridgeAttempt({ ...base, resistivity: '1.70e-6' }), 'calculation'),
    ).toBe(4);
    expect(
      itemEarned(gradeBridgeAttempt({ ...base, resistivity: '1.70e-6 ohm m' }), 'calculation'),
    ).toBe(4);
    expect(
      itemEarned(gradeBridgeAttempt({ ...base, resistivity: '3e-6 Ω·m' }), 'calculation'),
    ).toBeLessThanOrEqual(3);

    // Alias input composes the selected unit when none was typed.
    expect(composeResistivityInput('1.70e-6', 'Ω·m')).toBe('1.70e-6 Ω·m');
    expect(composeResistivityInput('1.70e-4', 'Ω·cm')).toBe('1.70e-4 Ω·cm');
    expect(composeResistivityInput('1.70e-6 Ω·m', 'Ω·cm')).toBe('1.70e-6 Ω·m');
    expect(composeResistivityInput('', 'Ω·m')).toBe('');

    const badCircuit = gradeBridgeAttempt({ ...base, circuitVerified: false });
    expect(itemEarned(badCircuit, 'setup')).toBe(1);

    const wrongFlags: BridgeFormulaChecks = {
      wheatstoneBalance: true,
      sFormula: false,
      resistivityFormulas: true,
      interchangeRule: false,
    };
    const partialFormulas = gradeBridgeAttempt({ ...base, formulaFlags: wrongFlags });
    expect(itemEarned(partialFormulas, 'formula')).toBe(3);
  });

  it('parses readings, divisions, area, resistivity and gradient safely', () => {
    expect(parseReadingInUnit('15.0 Ω', 'Ω')).toBe(15);
    expect(parseReadingInUnit('15 ohm', 'Ω')).toBe(15);
    expect(parseReadingInUnit('15', 'Ω')).toBe(15);
    expect(parseReadingInUnit('40.0 cm', 'cm')).toBe(40);
    expect(parseReadingInUnit('0.40 m', 'cm')).toBeCloseTo(40, 9);
    expect(parseReadingInUnit('1.2 V', 'V')).toBe(1.2);
    expect(parseReadingInUnit('abc', 'Ω')).toBeNull();
    expect(parseReadingInUnit('15 kg', 'Ω')).toBeNull();
    expect(parseDivInput('0')).toBe(0);
    expect(parseDivInput('+1 div')).toBe(1);
    expect(parseDivInput('\u22122 div')).toBe(-2);
    expect(parseDivInput('')).toBeNull();
    expect(parseAreaMm2Input('0.0908')).toBeCloseTo(0.0908, 9);
    expect(parseAreaMm2Input('0.0908 mm²')).toBeCloseTo(0.0908, 9);
    expect(parseAreaMm2Input('')).toBeNull();
    expect(parseResistivityInput('1.70e-6 Ω·m')).toEqual({ valueOhmM: 1.70e-6, unitOk: true });
    expect(parseResistivityInput('1.70e-4 Ω·cm').valueOhmM).toBeCloseTo(1.70e-6, 12);
    expect(parseResistivityInput('1.70e-6 Ω·cm').valueOhmM).toBeCloseTo(1.70e-8, 14);
    expect(parseResistivityInput('1.7 kg').unitOk).toBe(false);
    expect(parseGradientInput('0.0200')).toBe(0.02);
    expect(parseGradientInput('0.02 V/cm')).toBe(0.02);
    expect(parseGradientInput('2.0e-2 V/cm')).toBe(0.02);
    expect(parseGradientInput('0.02 kg')).toBeNull();
    expect(parseGradientInput('')).toBeNull();
  });

  it('scores an empty attempt 0/18 with verdict empty and zero NaNs', () => {
    const result = gradeBridgeAttempt({
      spec: LEARN_BRIDGE,
      trueZeroErrorDiv: 0,
      formulaFlags: {
        wheatstoneBalance: false,
        sFormula: false,
        resistivityFormulas: false,
        interchangeRule: false,
      },
      circuitVerified: false,
      enteredZeroErrorDiv: null,
      rows: [],
      truths: [],
      meanS: '',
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

  it('keeps every breakdown and row number finite over 60 seeded exam attempts', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generateBridgeSpec(seed, 'exam');
      const base = perfectBridgeInput(spec);
      const result = gradeBridgeAttempt({
        ...base,
        trueZeroErrorDiv: computeZeroErrorDiv(seed, true),
        enteredZeroErrorDiv: seed % 4 === 0 ? 0 : 1,
        circuitVerified: seed % 2 === 0,
        formulaFlags: {
          wheatstoneBalance: true,
          sFormula: seed % 2 === 0,
          resistivityFormulas: true,
          interchangeRule: seed % 3 !== 0,
        },
        rows:
          seed % 5 === 0
            ? base.rows.slice(0, 4)
            : base.rows.map((row, index) => (index === 0 ? { ...row, resistanceRaw: '' } : row)),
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
      expect(Number.isFinite(result.trueValues.sOhms)).toBe(true);
      expect(Number.isFinite(result.trueValues.areaMm2)).toBe(true);
      expect(Number.isFinite(result.trueValues.resistivityOhmM)).toBe(true);
    }
  });
});

/* ================================ 7 ===================================== */

describe('7. Potentiometer grading (18-mark DHSE scheme)', () => {
  it('awards 18/18 with breakdown 5/2/6/4/1 for the perfect guided attempt', () => {
    const result = gradePotAttempt(perfectPotInput());
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(itemEarned(result, 'formula')).toBe(5);
    expect(itemEarned(result, 'setup')).toBe(2);
    expect(itemEarned(result, 'performance')).toBe(6);
    expect(itemEarned(result, 'calculation')).toBe(4);
    expect(itemEarned(result, 'viva')).toBe(1);
    expect(result.notes).toEqual([]);
    expect(result.rowResults).toHaveLength(6);
    expect(result.rowResults.every((row) => row.ok)).toBe(true);
    expect(result.trueValues.internalOhms).toBe(5);
    expect(result.trueValues.gradientVPerCm).toBe(0.02);
    expect(result.trueValues.cellEmfV).toBe(1.2);
    expect(result.trueValues.openNullCm).toBe(60);
  });

  it('also awards 18/18 for a perfect seeded exam attempt (seed 42)', () => {
    const spec = generatePotSpec(42, 'exam');
    const result = gradePotAttempt({
      ...perfectPotInput(spec),
      meanR: spec.internalOhms.toFixed(1) + ' Ω',
      gradient: spec.gradientVPerCm.toFixed(4),
      cellEmf: (spec.gradientVPerCm * spec.openNullCm).toFixed(2) + ' V',
    });
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
  });

  it('scores setup ≤ 1 when the circuit tap is wrong or the resting zero is off', () => {
    const base = perfectPotInput();
    const wrongCircuit = gradePotAttempt({ ...base, circuitVerified: false });
    expect(itemEarned(wrongCircuit, 'setup')).toBe(1);
    expect(itemEarned(wrongCircuit, 'performance')).toBe(6);

    const wrongZero = gradePotAttempt({ ...base, enteredZeroErrorDiv: 2 });
    expect(itemEarned(wrongZero, 'setup')).toBe(1);

    const neither = gradePotAttempt({
      ...base,
      circuitVerified: false,
      enteredZeroErrorDiv: null,
    });
    expect(itemEarned(neither, 'setup')).toBe(0);
  });

  it('scores a row logged with key K open 0 with note shunt_key_open', () => {
    const base = perfectPotInput();
    const result = gradePotAttempt({
      ...base,
      truths: base.truths.map((truth, index) =>
        index === 0 ? { ...truth, shuntClosed: false } : truth,
      ),
    });
    expect(result.rowResults[0].shuntClosedOk).toBe(false);
    expect(result.rowResults[0].ok).toBe(false);
    expect(result.notes).toContain('shunt_key_open');
    expect(itemEarned(result, 'performance')).toBe(5);
    expect(result.breakdown.earnedTotal).toBe(17);
  });

  it('drops the row when l, l0, R are off by more than one LC or the r cell is inconsistent', () => {
    const base = perfectPotInput();

    const badL = gradePotAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 1 ? { ...row, lRaw: '40.2 cm' } : row)),
    });
    expect(badL.rowResults[1].lOk).toBe(false);
    expect(badL.rowResults[1].ok).toBe(false);
    expect(itemEarned(badL, 'performance')).toBe(5);

    const badL0 = gradePotAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 2 ? { ...row, l0Raw: '60.2 cm' } : row)),
    });
    expect(badL0.rowResults[2].l0Ok).toBe(false);
    expect(itemEarned(badL0, 'performance')).toBe(5);

    const badR = gradePotAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 3 ? { ...row, resistanceRaw: '22 Ω' } : row)),
    });
    expect(badR.rowResults[3].resistanceOk).toBe(false);
    expect(itemEarned(badR, 'performance')).toBe(5);

    const badInternal = gradePotAttempt({
      ...base,
      rows: base.rows.map((row, index) => (index === 4 ? { ...row, internalRaw: '6.00 Ω' } : row)),
    });
    expect(badInternal.rowResults[4].internalOk).toBe(false);
    expect(itemEarned(badInternal, 'performance')).toBe(5);
  });

  it('flags trial_slot_reused for a repeated chip and scores that row zero', () => {
    const base = perfectPotInput();
    const result = gradePotAttempt({
      ...base,
      rows: [
        ...base.rows,
        {
          trialSlot: 2,
          resistanceRaw: '10 Ω',
          l0Raw: '60.0 cm',
          lRaw: '40.0 cm',
          internalRaw: '5.00 Ω',
        },
      ],
      truths: [
        ...base.truths,
        { rBoxOhms: 10, l0Cm: 60, lCm: 40, shuntClosed: true },
      ],
    });
    expect(result.notes).toContain('trial_slot_reused');
    expect(result.rowResults[6].reused).toBe(true);
    expect(result.rowResults[6].ok).toBe(false);
    expect(itemEarned(result, 'performance')).toBe(6);
  });

  it('grades the results block: mean r unit, k ±5% fixed V/cm, ε ±5% unit V, unit mark', () => {
    const base = perfectPotInput();

    const alias = gradePotAttempt({ ...base, meanR: '5 ohm' });
    expect(itemEarned(alias, 'calculation')).toBe(4);
    expect(alias.notes).not.toContain('missing_or_wrong_unit');

    const noUnit = gradePotAttempt({ ...base, meanR: '5' });
    expect(noUnit.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(noUnit, 'calculation')).toBeLessThanOrEqual(3);

    const badMean = gradePotAttempt({ ...base, meanR: '6.5 Ω' });
    expect(itemEarned(badMean, 'calculation')).toBeLessThanOrEqual(3);

    const kWithLabel = gradePotAttempt({ ...base, gradient: '0.02 V/cm' });
    expect(itemEarned(kWithLabel, 'calculation')).toBe(4);

    const badK = gradePotAttempt({ ...base, gradient: '0.03' });
    expect(itemEarned(badK, 'calculation')).toBeLessThanOrEqual(3);

    const bareEmf = gradePotAttempt({ ...base, cellEmf: '1.2' });
    expect(bareEmf.notes).toContain('missing_or_wrong_unit');
    expect(itemEarned(bareEmf, 'calculation')).toBeLessThanOrEqual(3);

    const badEmf = gradePotAttempt({ ...base, cellEmf: '1.5 V' });
    expect(itemEarned(badEmf, 'calculation')).toBeLessThanOrEqual(3);

    const badCircuit = gradePotAttempt({ ...base, circuitVerified: false });
    expect(itemEarned(badCircuit, 'setup')).toBe(1);

    const wrongFlags: PotFormulaChecks = {
      emfBalance: true,
      terminalV: true,
      internalR: false,
      gradient: true,
      noCurrentPrinciple: false,
    };
    const partialFormulas = gradePotAttempt({ ...base, formulaFlags: wrongFlags });
    expect(itemEarned(partialFormulas, 'formula')).toBe(3);
  });

  it('scores an empty attempt 0/18 with verdict empty and zero NaNs', () => {
    const result = gradePotAttempt({
      spec: LEARN_POT,
      trueZeroErrorDiv: 0,
      formulaFlags: {
        emfBalance: false,
        terminalV: false,
        internalR: false,
        gradient: false,
        noCurrentPrinciple: false,
      },
      circuitVerified: false,
      enteredZeroErrorDiv: null,
      rows: [],
      truths: [],
      meanR: '',
      gradient: '',
      cellEmf: '',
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

  it('keeps every breakdown and row number finite over 60 seeded exam attempts', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const spec = generatePotSpec(seed, 'exam');
      const base = perfectPotInput(spec);
      const result = gradePotAttempt({
        ...base,
        trueZeroErrorDiv: computeZeroErrorDiv(seed, true),
        enteredZeroErrorDiv: seed % 4 === 0 ? 0 : 1,
        circuitVerified: seed % 2 === 0,
        formulaFlags: {
          emfBalance: true,
          terminalV: seed % 2 === 0,
          internalR: true,
          gradient: seed % 3 !== 0,
          noCurrentPrinciple: true,
        },
        rows:
          seed % 5 === 0
            ? base.rows.slice(0, 4)
            : base.rows.map((row, index) => (index === 0 ? { ...row, lRaw: '' } : row)),
        truths:
          seed % 7 === 0
            ? base.truths.map((truth, index) =>
                index === 1 ? { ...truth, shuntClosed: false } : truth,
              )
            : base.truths,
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
      expect(Number.isFinite(result.trueValues.internalOhms)).toBe(true);
      expect(Number.isFinite(result.trueValues.gradientVPerCm)).toBe(true);
      expect(Number.isFinite(result.trueValues.cellEmfV)).toBe(true);
      expect(Number.isFinite(result.trueValues.openNullCm)).toBe(true);
    }
  });
});

/* ================================ 8 ===================================== */

describe('8. Viva pools and seeded shuffles', () => {
  it('has 4 unique prompts per lab with valid correctIndex values', () => {
    for (const pool of [BRIDGE_VIVA_POOL, POT_VIVA_POOL]) {
      expect(pool).toHaveLength(4);
      expect(new Set(pool.map((prompt) => prompt.id)).size).toBe(4);
      expect(new Set(pool.map((prompt) => prompt.question)).size).toBe(4);
      for (const prompt of pool) {
        expect(prompt.options.length).toBeGreaterThanOrEqual(4);
        expect(new Set(prompt.options).size).toBe(prompt.options.length);
        expect(prompt.correctIndex).toBeGreaterThanOrEqual(0);
        expect(prompt.correctIndex).toBeLessThan(prompt.options.length);
        expect(prompt.explanation.length).toBeGreaterThan(0);
      }
    }
    expect(BRIDGE_VIVA_POOL.map((p) => p.id)).toEqual(['mb-v1', 'mb-v2', 'mb-v3', 'mb-v4']);
    expect(POT_VIVA_POOL.map((p) => p.id)).toEqual(['pot-v1', 'pot-v2', 'pot-v3', 'pot-v4']);
    // Option sets differ across the two labs.
    const bridgeOptions = JSON.stringify(BRIDGE_VIVA_POOL.map((p) => p.options).sort());
    const potOptions = JSON.stringify(POT_VIVA_POOL.map((p) => p.options).sort());
    expect(bridgeOptions).not.toBe(potOptions);
  });

  it('picks deterministically and shuffles options so the correct answer is never positionally fixed', () => {
    for (const [picker, pool] of [
      [pickBridgeViva, BRIDGE_VIVA_POOL],
      [pickPotViva, POT_VIVA_POOL],
    ] as const) {
      for (const seed of [1, 42, 999, 77777]) {
        const a = picker(seed);
        const b = picker(seed);
        expect(a).toEqual(b);
        expect(a.correctIndex).toBeGreaterThanOrEqual(0);
        expect(a.correctIndex).toBeLessThan(a.options.length);
        expect(pool.map((prompt) => prompt.id)).toContain(a.id);
      }
      const picks = new Set<string>();
      const positions = new Set<number>();
      for (let seed = 1; seed <= 40; seed += 1) {
        const picked = picker(seed);
        picks.add(picked.id);
        positions.add(picked.correctIndex);
        const base = pool.find((prompt) => prompt.id === picked.id);
        expect(base).toBeDefined();
        if (!base) continue;
        expect(picked.options[picked.correctIndex]).toBe(base.options[base.correctIndex]);
        expect([...picked.options].sort()).toEqual([...base.options].sort());
      }
      expect(picks.size).toBeGreaterThan(1);
      expect(positions.size).toBeGreaterThan(1);
    }
  });

  it('shuffles the 3 circuit-verify options deterministically per lab', () => {
    for (const [orderFn, ids] of [
      [bridgeOptionOrder, BRIDGE_OPTION_IDS],
      [potOptionOrder, POT_OPTION_IDS],
    ] as const) {
      for (const seed of [1, 42, 999]) {
        const order = orderFn(seed);
        expect(order).toHaveLength(3);
        expect([...order].sort()).toEqual([...ids].sort());
        expect(orderFn(seed)).toEqual(order);
      }
      const orders = new Set<string>();
      for (let seed = 1; seed <= 40; seed += 1) orders.add(orderFn(seed).join(','));
      expect(orders.size).toBeGreaterThan(1);
    }
    expect(BRIDGE_OPTION_IDS[0]).toBe('bridge-correct');
    expect(POT_OPTION_IDS[0]).toBe('pot-correct');
    expect(BRIDGE_OPTION_IDS).not.toEqual(POT_OPTION_IDS);
  });
});

/* ================================ 9 ===================================== */

describe('9. Presets, coach steps and demo frames', () => {
  it('resolves both lab ids and falls back to the bridge preset for unknown ids', () => {
    expect(getMetreBridgePreset('phy-b-02-metre-bridge')).toBe(BRIDGE_PRESET);
    expect(getMetreBridgePreset('phy-b-03-potentiometer')).toBe(POT_PRESET);
    expect(Object.keys(METRE_BRIDGE_PRESETS)).toHaveLength(2);
    expect(BRIDGE_PRESET.benchVariant).toBe('bridge');
    expect(POT_PRESET.benchVariant).toBe('potentiometer');
    expect(BRIDGE_PRESET.vivaPoolId).toBe('bridge');
    expect(POT_PRESET.vivaPoolId).toBe('potentiometer');
    expect(getMetreBridgePreset('does-not-exist')).toBe(BRIDGE_PRESET);
    expect(getMetreBridgePreset('')).toBe(BRIDGE_PRESET);
    expect(getMetreBridgePreset('che-01-kmno4-oxalic-titration')).toBe(BRIDGE_PRESET);
  });

  it('locks the centre-zero galvanometer meter spec and both eye-level controls', () => {
    expect(GALVANOMETER_METER_SPEC).toEqual({
      id: 'mb-galvanometer',
      min: -30,
      max: 30,
      majorStep: 10,
      minorStep: 1,
      unit: 'div',
      label: 'Galvanometer',
      subLabel: 'Galvanometer · −30 to +30 div',
    });
    expect(BRIDGE_PRESET.meters).toEqual([GALVANOMETER_METER_SPEC]);
    expect(POT_PRESET.meters).toEqual([GALVANOMETER_METER_SPEC]);
    expect(BRIDGE_PRESET.eyeLevelControl).toBe(true);
    expect(POT_PRESET.eyeLevelControl).toBe(true);
    expect(BRIDGE_PRESET.supplyBadge).toBe('E = 2.0 V');
    expect(POT_PRESET.supplyBadge).toBe('Driver 2.0 V');
    expect(BRIDGE_PRESET.coachSteps).toBe(BRIDGE_COACH_STEPS);
    expect(BRIDGE_PRESET.demoFrames).toBe(BRIDGE_DEMO_FRAMES);
    expect(POT_PRESET.coachSteps).toBe(POT_COACH_STEPS);
    expect(POT_PRESET.demoFrames).toBe(POT_DEMO_FRAMES);
  });

  it('keeps observationKeys and log labels verbatim with catalog.json', () => {
    expect(BRIDGE_PRESET.observationKeys).toEqual(['resistance', 'length', 'unknown']);
    expect(POT_PRESET.observationKeys).toEqual(['resistance', 'l0', 'l', 'internal']);
    for (const preset of [BRIDGE_PRESET, POT_PRESET]) {
      const lab = physicsCatalog.labs.find((entry) => entry.id === preset.labId);
      expect(lab).toBeDefined();
      if (!lab) continue;
      expect(lab.observationSchema.map((col) => col.key)).toEqual([...preset.observationKeys]);
      expect(preset.logFields.map((field) => field.key)).toEqual([...preset.observationKeys]);
      expect(preset.logFields.map((field) => field.label)).toEqual(
        lab.observationSchema.map((col) => col.label),
      );
      expect(preset.logFields.map((field) => field.unit)).toEqual(
        lab.observationSchema.map((col) => col.unit),
      );
    }
  });

  it('keeps 5-mark formula checklists with catalog-verbatim labels', () => {
    const bridgeLab = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-02-metre-bridge');
    const potLab = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-03-potentiometer');
    expect(bridgeLab).toBeDefined();
    expect(potLab).toBeDefined();
    if (!bridgeLab || !potLab) return;

    expect(BRIDGE_PRESET.formulaOptions.map((f) => f.marks)).toEqual(['1m', '1m', '2m', '1m']);
    expect(POT_PRESET.formulaOptions.map((f) => f.marks)).toEqual([
      '1m',
      '1m',
      '1m',
      '1m',
      '1m',
    ]);
    const bridgeFormulas = bridgeLab.principleAndFormula.formulas;
    expect(BRIDGE_PRESET.formulaOptions[0].label).toBe(bridgeFormulas[0]);
    expect(BRIDGE_PRESET.formulaOptions[1].label).toBe(bridgeFormulas[1]);
    expect(BRIDGE_PRESET.formulaOptions[2].label).toContain(bridgeFormulas[2]);
    expect(BRIDGE_PRESET.formulaOptions[3].label).toBe(
      'Interchanging R and S moves the balance to 100 − l — end-contact check',
    );

    const potFormulas = potLab.principleAndFormula.formulas;
    expect(POT_PRESET.formulaOptions.slice(0, 4).map((f) => f.label)).toEqual(potFormulas);
    expect(POT_PRESET.formulaOptions[4].label).toBe(
      'At balance the potentiometer draws no current from the cell — it reads the full EMF, unlike a voltmeter',
    );
  });

  it('ships 7 plain-string Chayakada coach steps per lab with unique ids and valid triggers', () => {
    const bridgeIds = [
      'mb-zero-check',
      'mb-verify-circuit',
      'mb-end-taps',
      'mb-find-null',
      'mb-all-normal',
      'mb-interchange',
      'mb-calc-submit',
    ];
    const bridgeTargets = [
      'mb-bench-meters',
      'mb-bench-svg',
      'mb-jockey-slider',
      'mb-jockey-slider',
      'mb-log-btn',
      'mb-gap-switch',
      'mb-results',
    ];
    const potIds = [
      'pot-zero-check',
      'pot-verify-circuit',
      'pot-find-l0',
      'pot-close-shunt',
      'pot-find-l',
      'pot-all-trials',
      'pot-calc-submit',
    ];
    const potTargets = [
      'mb-bench-meters',
      'mb-bench-svg',
      'mb-jockey-slider',
      'pot-shunt-key',
      'mb-jockey-slider',
      'mb-log-btn',
      'mb-results',
    ];

    for (const [steps, ids, targets] of [
      [BRIDGE_COACH_STEPS, bridgeIds, bridgeTargets],
      [POT_COACH_STEPS, potIds, potTargets],
    ] as const) {
      expect(steps).toHaveLength(7);
      expect(steps.map((step) => step.id)).toEqual([...ids]);
      expect(new Set(steps.map((step) => step.id)).size).toBe(7);
      expect(steps.map((step) => step.targetId)).toEqual([...targets]);
      for (const step of steps) {
        // Single permanent voice: plain-string copy (no tier objects authored).
        expect(typeof step.text).toBe('string');
        expect((step.text as string).length).toBeGreaterThan(0);
        if (step.clue !== undefined) expect(typeof step.clue).toBe('string');
        for (const message of Object.values(step.mistakes ?? {})) {
          expect(typeof message).toBe('string');
          expect((message as string).length).toBeGreaterThan(0);
        }
        const completion = step.completion ?? { type: 'manual' };
        if (completion.type === 'action') {
          expect(ALLOWED_ACTION_EVENTS).toContain(completion.event);
        } else if (completion.type === 'readings') {
          expect(completion.count).toBeGreaterThan(0);
        } else {
          expect(completion.type).toBe('manual');
        }
      }
      expect(JSON.stringify(steps)).not.toMatch(MALAYALAM_RE);
    }

    expect(BRIDGE_COACH_STEPS[1].completion).toEqual({
      type: 'action',
      event: 'setup_complete',
    });
    expect(BRIDGE_COACH_STEPS[3].completion).toEqual({ type: 'readings', count: 1 });
    expect(BRIDGE_COACH_STEPS[4].completion).toEqual({ type: 'readings', count: 3 });
    expect(BRIDGE_COACH_STEPS[5].completion).toEqual({ type: 'readings', count: 6 });
    expect(BRIDGE_COACH_STEPS[1].mistakes?.wrong_circuit).toBeTruthy();
    expect(BRIDGE_COACH_STEPS[3].mistakes?.wrong_reading).toBeTruthy();
    expect(POT_COACH_STEPS[1].completion).toEqual({
      type: 'action',
      event: 'setup_complete',
    });
    expect(POT_COACH_STEPS[4].completion).toEqual({ type: 'readings', count: 1 });
    expect(POT_COACH_STEPS[5].completion).toEqual({ type: 'readings', count: 6 });
    expect(POT_COACH_STEPS[1].mistakes?.wrong_circuit).toBeTruthy();
    expect(POT_COACH_STEPS[4].mistakes?.wrong_reading).toBeTruthy();
  });

  it('ships 6 demo frames per lab without Step prefixes and the documented bench states', () => {
    expect(BRIDGE_DEMO_FRAMES).toHaveLength(6);
    expect(BRIDGE_DEMO_FRAMES.map((frame) => frame.keyClosed)).toEqual([
      false,
      false,
      true,
      true,
      true,
      true,
    ]);
    expect(BRIDGE_DEMO_FRAMES.map((frame) => frame.gapOrder)).toEqual([
      'normal',
      'normal',
      'normal',
      'normal',
      'interchanged',
      'interchanged',
    ]);
    expect(BRIDGE_DEMO_FRAMES.map((frame) => frame.rBoxOhms)).toEqual([10, 10, 10, 10, 25, 10]);
    expect(BRIDGE_DEMO_FRAMES.map((frame) => frame.jockeyCm)).toEqual([0, 0, 15, 40, 37.5, 60]);
    for (const frame of BRIDGE_DEMO_FRAMES) {
      expect(frame.caption.length).toBeGreaterThan(0);
      expect(frame.caption).not.toContain('Step ');
      expect(frame.caption.startsWith('Step')).toBe(false);
    }
    // Frames 4-6 park the jockey exactly on the balance point.
    expect(bridgeNullCm(BRIDGE_DEMO_FRAMES[3].rBoxOhms, 15, BRIDGE_DEMO_FRAMES[3].gapOrder)).toBe(
      BRIDGE_DEMO_FRAMES[3].jockeyCm,
    );
    expect(bridgeNullCm(BRIDGE_DEMO_FRAMES[4].rBoxOhms, 15, BRIDGE_DEMO_FRAMES[4].gapOrder)).toBe(
      BRIDGE_DEMO_FRAMES[4].jockeyCm,
    );
    expect(bridgeNullCm(BRIDGE_DEMO_FRAMES[5].rBoxOhms, 15, BRIDGE_DEMO_FRAMES[5].gapOrder)).toBe(
      BRIDGE_DEMO_FRAMES[5].jockeyCm,
    );

    expect(POT_DEMO_FRAMES).toHaveLength(6);
    expect(POT_DEMO_FRAMES.map((frame) => frame.keyClosed)).toEqual([
      false,
      false,
      true,
      true,
      true,
      true,
    ]);
    expect(POT_DEMO_FRAMES.map((frame) => frame.shuntClosed)).toEqual([
      false,
      false,
      false,
      true,
      true,
      true,
    ]);
    expect(POT_DEMO_FRAMES.map((frame) => frame.rBoxOhms)).toEqual([5, 5, 5, 5, 20, 35]);
    expect(POT_DEMO_FRAMES.map((frame) => frame.jockeyCm)).toEqual([0, 0, 60, 30, 48, 52.5]);
    for (const frame of POT_DEMO_FRAMES) {
      expect(frame.caption.length).toBeGreaterThan(0);
      expect(frame.caption).not.toContain('Step ');
      expect(frame.caption.startsWith('Step')).toBe(false);
    }
    // Frames 3-6 park the jockey exactly on the live balance point.
    for (const index of [2, 3, 4, 5]) {
      const frame = POT_DEMO_FRAMES[index];
      const v = potSecondaryV(1.2, 5, frame.rBoxOhms, frame.shuntClosed);
      expect(potNullCm(v, 0.02)).toBeCloseTo(frame.jockeyCm, 9);
    }
  });
});

/* ================================ 10 ==================================== */

describe('10. Catalog and index parity', () => {
  const bridgeLab = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-02-metre-bridge');
  const potLab = physicsCatalog.labs.find((entry) => entry.id === 'phy-b-03-potentiometer');

  it('flips both labs live with 18 marks on app-metre-bridge and 26 catalog labs', () => {
    expect(physicsCatalog.labs).toHaveLength(19);
    expect(physicsCatalog.version).toBe('1.0.0');
    expect(physicsCatalog.sectionOrder).toEqual(['A', 'B']);
    for (const lab of [bridgeLab, potLab]) {
      expect(lab).toBeDefined();
      if (!lab) continue;
      expect(lab.subject).toBe('physics');
      expect(lab.section).toBe('B');
      expect(lab.marks).toBe(18);
      expect(lab.status).toBe('live');
      expect(lab.apparatusId).toBe('app-metre-bridge');
      expect(hasApparatus(lab.apparatusId)).toBe(true);
      expect(lab.imperfectionsSupported).toEqual(['zeroError', 'parallaxOffset']);
      expect(lab.graphSchema).toBeNull();
      expect(lab.videoSlot).toBeNull();
      expect(JSON.stringify(lab)).not.toMatch(MALAYALAM_RE);
    }
  });

  it('pins the observationSchema keys, labels and units verbatim', () => {
    expect(bridgeLab?.observationSchema.map((col) => col.key)).toEqual([
      'resistance',
      'length',
      'unknown',
    ]);
    expect(bridgeLab?.observationSchema.map((col) => col.unit)).toEqual(['Ω', 'cm', 'Ω']);
    expect(bridgeLab?.observationSchema.map((col) => col.label)).toEqual([
      'Known resistance R',
      'Balancing length l',
      'Unknown resistance S',
    ]);
    expect(potLab?.observationSchema.map((col) => col.key)).toEqual([
      'resistance',
      'l0',
      'l',
      'internal',
    ]);
    expect(potLab?.observationSchema.map((col) => col.unit)).toEqual(['Ω', 'cm', 'cm', 'Ω']);
    expect(potLab?.observationSchema.map((col) => col.label)).toEqual([
      'Resistance R',
      'Balancing length (open circuit) l₀',
      'Balancing length (closed circuit) l',
      'Internal resistance r',
    ]);
  });

  it('pins the corrected bridge summary wording and recordBlueprint completions verbatim', () => {
    const correctedSummary =
      'A metre bridge works on the principle of the Wheatstone bridge. When the bridge is balanced (zero galvanometer deflection), the resistance of the unknown wire is obtained from the known resistance in the resistance box and the balancing length l measured from the zero (left) end.';
    expect(bridgeLab?.principleAndFormula.summary).toBe(correctedSummary);
    expect(bridgeLab?.principleAndFormula.summary).not.toContain('end of the unknown wire');

    expect(bridgeLab?.aim).toBe(
      'To find the resistance of a given wire using a metre bridge and hence determine the resistivity of its material.',
    );
    expect(bridgeLab?.recordBlueprint.aim).toBe(bridgeLab?.aim);
    expect(bridgeLab?.recordBlueprint.principle).toBe(bridgeLab?.principleAndFormula.summary);
    expect(bridgeLab?.recordBlueprint.formulas).toEqual(
      bridgeLab?.principleAndFormula.formulas,
    );
    expect(bridgeLab?.recordBlueprint.formulas).toEqual([
      'R / S = l / (100 − l)',
      'S = R (100 − l) / l',
      'ρ = S π d² / (4 L)',
    ]);
    // Pre-task arrays stay byte-identical.
    expect(bridgeLab?.recordBlueprint.apparatus).toEqual([
      'Metre bridge with resistance wire',
      'Resistance box and given wire',
      'Galvanometer, jockey, cell and key',
      'Screw gauge and metre scale',
    ]);
    expect(bridgeLab?.recordBlueprint.procedure).toEqual([
      'Connect the given wire in the right gap and a suitable resistance R from the resistance box in the left gap; check the circuit.',
      'Press the jockey at the left end and then the right end to confirm that the galvanometer deflects in opposite directions.',
      'Find the balancing point where the galvanometer shows zero deflection, record l, then interchange R and S and repeat for the other balancing length.',
      'Measure the length and diameter of the wire and compute the resistivity using the mean resistance.',
    ]);
    expect(bridgeLab?.recordBlueprint.diagramNote).toBe(
      'Draw the metre bridge with the battery, plug key and the uniform wire AC of length 100 cm; place the resistance box R in the left gap and the given wire S in the right gap, connect the galvanometer between the jockey and the middle copper strip, and mark the balance point with l measured from the zero (left) end.',
    );
    expect(bridgeLab?.recordBlueprint.tabularNote).toBe(
      'Tabulate the gap order, the resistance box R (Ω), the balancing length l (cm) and the calculated S = R(100 − l)/l (or S = R·l/(100 − l) after the interchange) for each trial; report the mean resistance.',
    );
    expect(bridgeLab?.recordBlueprint.calculation).toBe(
      'For each normal-order trial compute S = R(100 − l)/l and for each interchanged trial S = R·l/(100 − l); take the mean S. Measure the length L and diameter d of the given wire, compute A = πd²/4 and substitute in ρ = Sπd²/(4L).',
    );
    expect(bridgeLab?.recordBlueprint.result).toBe(
      'Resistance of the given wire S = ______ Ω (mean of the normal and interchanged trials); resistivity of the material ρ = ______ Ω·m (from A = πd²/4 with d = ______ mm and L = ______ m).',
    );

    expect(potLab?.aim).toBe(
      'To determine the internal resistance of a given primary cell using a potentiometer.',
    );
    expect(potLab?.recordBlueprint.aim).toBe(potLab?.aim);
    expect(potLab?.recordBlueprint.principle).toBe(potLab?.principleAndFormula.summary);
    expect(potLab?.recordBlueprint.formulas).toEqual(potLab?.principleAndFormula.formulas);
    expect(potLab?.recordBlueprint.formulas).toEqual([
      'ε = k l₀',
      'V = k l',
      'r = R (l₀ − l) / l',
      'k = ε / l₀ (potential gradient)',
    ]);
    expect(potLab?.recordBlueprint.apparatus).toEqual([
      'Potentiometer with metre wire',
      'Driver cell, given cell, galvanometer, jockey',
      'Resistance box, rheostat and key',
    ]);
    expect(potLab?.recordBlueprint.procedure).toEqual([
      'Check the primary circuit and connect the given cell in the secondary circuit with the key open.',
      'Find the balancing point for the open circuit and record l₀.',
      'Close the key across a known resistance R and find the new balancing length l.',
      'Repeat for different values of R and compute the internal resistance using r = R (l₀ − l) / l.',
    ]);
    expect(potLab?.recordBlueprint.diagramNote).toBe(
      'Draw the primary circuit with the driver cell, rheostat and key connected across the potentiometer wire; draw the secondary circuit with the given cell, galvanometer and jockey, and the resistance box R with key K connected across the cell.',
    );
    expect(potLab?.recordBlueprint.tabularNote).toBe(
      'Tabulate the shunt resistance R (Ω), the open-circuit balance l₀ (cm), the closed-circuit balance l (cm) and the calculated r = R(l₀ − l)/l (Ω) for each trial; report the mean internal resistance.',
    );
    expect(potLab?.recordBlueprint.calculation).toBe(
      'For each trial compute r = R(l₀ − l)/l and take the mean. From the driver data find the potential gradient k in volts per cm and verify the cell EMF from ε = k l₀.',
    );
    expect(potLab?.recordBlueprint.result).toBe(
      'Internal resistance of the given cell r = ______ Ω (mean over the shunted trials); potential gradient k = ______ V/cm; EMF of the cell ε = ______ V.',
    );
  });

  it('adds 4 vivaBank + 3 faultDebugger items per lab with the documented ids', () => {
    for (const [lab, prefix] of [
      [bridgeLab, 'phy-b-02'],
      [potLab, 'phy-b-03'],
    ] as const) {
      expect(lab).toBeDefined();
      if (!lab) continue;
      expect(lab.vivaBank).toHaveLength(4);
      expect(new Set(lab.vivaBank.map((item) => item.id)).size).toBe(4);
      expect(lab.vivaBank.map((item) => item.id)).toEqual([
        prefix + '-v1',
        prefix + '-v2',
        prefix + '-v3',
        prefix + '-v4',
      ]);
      expect(lab.vivaBank.map((item) => item.difficulty)).toEqual([
        'easy',
        'easy',
        'medium',
        'medium',
      ]);
      for (const item of lab.vivaBank) {
        expect(item.question.length).toBeGreaterThan(0);
        expect(item.answer.length).toBeGreaterThan(0);
      }
      expect(lab.faultDebugger).toHaveLength(3);
      expect(new Set(lab.faultDebugger.map((item) => item.id)).size).toBe(3);
      expect(lab.faultDebugger.map((item) => item.id)).toEqual([
        prefix + '-f1',
        prefix + '-f2',
        prefix + '-f3',
      ]);
      for (const item of lab.faultDebugger) {
        expect(item.symptom.length).toBeGreaterThan(0);
        expect(item.cause.length).toBeGreaterThan(0);
        expect(item.fix.length).toBeGreaterThan(0);
      }
    }
  });

  it('leaves the rubric block, other live rows and the index untouched apart from the two flips', () => {
    expect(physicsCatalog.rubric.totalMarks).toBe(40);
    expect(physicsCatalog.rubric.recordMarks).toBe(4);
    expect(physicsCatalog.rubric.vivaMarks).toBeNull();
    const byId = new Map(physicsCatalog.rubric.criteria.map((c) => [c.id, c]));
    expect(byId.get('formula-principle')?.marks).toBe(5);
    expect(byId.get('apparatus-setup')?.marks).toBe(2);
    expect(byId.get('performance-observations')?.marks).toBe(6);
    expect(byId.get('calculation-result')?.marks).toBe(4);
    expect(byId.get('viva')?.marks).toBe(1);
    expect(byId.get('record-book')?.marks).toBe(4);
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

    for (const id of ['phy-b-02-metre-bridge', 'phy-b-03-potentiometer']) {
      const row = syllabusIndex.labs.find((entry) => entry.id === id);
      expect(row?.status).toBe('live');
      expect(row?.marks).toBe(18);
      expect(row?.section).toBe('B');
      expect(row?.apparatusId).toBe('app-metre-bridge');
    }
    for (const id of ['phy-b-01-ohms-law', 'phy-b-04-galvanometer', 'phy-b-11-diode-zener']) {
      const lab = physicsCatalog.labs.find((entry) => entry.id === id);
      expect(lab?.status).toBe('live');
      expect(lab?.apparatusId).toBe('app-circuit-bench');
      const row = syllabusIndex.labs.find((entry) => entry.id === id);
      expect(row?.status).toBe('live');
    }
    const physicsRows = syllabusIndex.labs.filter((entry) => entry.subject === 'physics');
    expect(physicsRows).toHaveLength(19);
    const physicsSubject = syllabusIndex.subjects.find((entry) => entry.subject === 'physics');
    expect(physicsSubject?.labCount).toBe(19);
    expect(physicsSubject?.labCount).toBe(physicsRows.length);
    const flagship = syllabusIndex.labs.find((entry) => entry.id === 'phy-a-01-vernier-callipers');
    expect(flagship?.status).toBe('live');
  });
});

/* ================================ 11 ==================================== */

describe('11. Zero-blue and raw-source audit', () => {
  it('uses only non-blue six-digit hex literals in every palette', () => {
    const engineHexes = listMetreBridgeHexes();
    expect(engineHexes.length).toBeGreaterThan(10);
    for (const hex of engineHexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    expect(engineHexes).toContain('#1A1412');
    expect(engineHexes).toContain('#F3722C');

    const presetHexes = listPresetHexes();
    expect(presetHexes.length).toBeGreaterThanOrEqual(engineHexes.length);
    for (const hex of presetHexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    for (const hex of MB_PALETTE_HEXES) {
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
      const privateGovernanceRe = new RegExp(
        '\\b(?:' +
          'DEC' +
          '-\\d+|' +
          'TASK' +
          '-\\d+|' +
          'com' +
          'ms' +
          '\\/)',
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

  it('keeps SI unit casing in MeterDials sub-labels via a normal-case range tail', () => {
    const dialsSource = RAW_SOURCE['../MeterDials.tsx'] ?? '';
    expect(dialsSource).toContain("indexOf(' · ')");
    expect(dialsSource).toContain(
      '<span className="normal-case">{text.slice(splitAt + 3)}</span>',
    );
    expect(dialsSource).toContain('<SubLabel text={meter.subLabel} />');
    const bridgeSource = RAW_SOURCE['../MetreBridge.tsx'] ?? '';
    expect(bridgeSource).toContain('className="micro-label normal-case shrink-0"');
  });

  it('keeps the rig modules deterministic (no Math.random) and single-voice', () => {
    for (const [path, content] of Object.entries(RAW_SOURCE)) {
      expect(content.includes('Math.' + 'random'), path).toBe(false);
      expect(content.includes('roastTier'), path).toBe(false);
    }
  });
});
