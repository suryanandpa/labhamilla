/**
 * Typed wire-and-jockey bench presets (MIT License).
 *
 * One shared Metre Bridge bench serves two DHSE Physics practicals:
 *   - phy-b-02-metre-bridge : Wheatstone balance, interchange check and resistivity.
 *   - phy-b-03-potentiometer: internal resistance of a cell (open l0 + shunted l).
 *
 * Every copy string is 100% English + Latin-script Manglish (zero Malayalam Unicode) and
 * every hex colour is warm (zero blue dominance; audited via listMetreBridgeHexes()/listPresetHexes()).
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import {
  BRIDGE_COACH_STEPS,
  BRIDGE_DEMO_FRAMES,
  POT_COACH_STEPS,
  POT_DEMO_FRAMES,
  type BridgeDemoFrame,
  type PotDemoFrame,
} from './metreBridgeCoachSteps';
import {
  BRIDGE_OPTION_IDS,
  POT_OPTION_IDS,
  listMetreBridgeHexes,
} from './engine';

export type MetreBridgeLabId = 'phy-b-02-metre-bridge' | 'phy-b-03-potentiometer';
export type MetreBridgeVariant = 'bridge' | 'potentiometer';

export interface MetreBridgeMeterSpec {
  /** DOM wrapper id: mb-galvanometer. */
  id: string;
  /** -30 .. +30 centre-zero galvanometer. */
  min: number;
  max: number;
  majorStep: number;
  minorStep: number;
  /** 'div' */
  unit: string;
  label: string;
  subLabel: string;
}

export interface MetreBridgeZeroInputSpec {
  label: string;
  unit: 'div';
  ariaLabel: string;
  placeholder: string;
  examPlaceholder: string;
}

export interface MetreBridgeLogFieldSpec {
  /** Exact catalog observationSchema key. */
  key: string;
  label: string;
  unit: string;
  ariaLabel: string;
  placeholder: string;
  examPlaceholder: string;
  inputMode: 'decimal' | 'numeric';
}

export interface MetreBridgeResultFieldSpec {
  key: string;
  label: string;
  unit: string;
  /** Fixed unit label beside the input (like mm² on the bridge area row / V/cm on the gradient row). */
  fixedLabel?: boolean;
  placeholder: string;
  examPlaceholder: string;
  ariaLabel: string;
}

export interface MetreBridgePreset {
  labId: MetreBridgeLabId;
  benchVariant: MetreBridgeVariant;
  /** Examiner badge visible in ALL modes ('E = 2.0 V' | 'Driver 2.0 V'). */
  supplyBadge: string;
  meters: readonly MetreBridgeMeterSpec[];
  /** Both catalogs list parallaxOffset — so both presets render the eye-level control. */
  eyeLevelControl: boolean;
  zeroInput: MetreBridgeZeroInputSpec;
  /** 5 marks per lab. */
  formulaOptions: readonly { key: string; label: string; marks: string }[];
  circuitOptions: { ids: readonly string[]; correctId: string; captions: readonly string[] };
  /** Exact catalog observationSchema key order (parity-tested against catalog.json). */
  observationKeys: readonly string[];
  logFields: readonly MetreBridgeLogFieldSpec[];
  resultsConfig: readonly MetreBridgeResultFieldSpec[];
  /** Plain-string Chayakada copy (single permanent voice) — see metreBridgeCoachSteps.ts. */
  coachSteps: readonly CoachStep[];
  demoFrames: readonly BridgeDemoFrame[] | readonly PotDemoFrame[];
  vivaPoolId: 'bridge' | 'potentiometer';
}

/** Centre-zero galvanometer: -30..+30 div, LC 1 div. */
export const GALVANOMETER_METER_SPEC: MetreBridgeMeterSpec = {
  id: 'mb-galvanometer',
  min: -30,
  max: 30,
  majorStep: 10,
  minorStep: 1,
  unit: 'div',
  label: 'Galvanometer',
  subLabel: 'Galvanometer · −30 to +30 div',
};

const OPTION_CAPTIONS = ['Circuit A', 'Circuit B', 'Circuit C'] as const;

/* ============================== BRIDGE =================================== */

export const BRIDGE_PRESET: MetreBridgePreset = {
  labId: 'phy-b-02-metre-bridge',
  benchVariant: 'bridge',
  supplyBadge: 'E = 2.0 V',
  meters: [GALVANOMETER_METER_SPEC],
  eyeLevelControl: true,
  zeroInput: {
    label: 'Resting zero of the galvanometer (div)',
    unit: 'div',
    ariaLabel: 'Resting zero of the galvanometer in divisions',
    placeholder: 'e.g. 0 div or +1 div…',
    examPlaceholder: 'value in div',
  },
  formulaOptions: [
    { key: 'wheatstoneBalance', label: 'R / S = l / (100 − l)', marks: '1m' },
    { key: 'sFormula', label: 'S = R (100 − l) / l', marks: '1m' },
    { key: 'resistivityFormulas', label: 'A = πd²/4 and ρ = S π d² / (4 L)', marks: '2m' },
    {
      key: 'interchangeRule',
      label: 'Interchanging R and S moves the balance to 100 − l — end-contact check',
      marks: '1m',
    },
  ],
  circuitOptions: {
    ids: BRIDGE_OPTION_IDS,
    correctId: 'bridge-correct',
    captions: OPTION_CAPTIONS,
  },
  observationKeys: ['resistance', 'length', 'unknown'],
  logFields: [
    {
      key: 'resistance',
      label: 'Known resistance R',
      unit: 'Ω',
      ariaLabel: 'Known resistance R in ohms',
      placeholder: 'e.g. 10.0 Ω…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'length',
      label: 'Balancing length l',
      unit: 'cm',
      ariaLabel: 'Balancing length l in centimetres',
      placeholder: 'e.g. 40.0 cm…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'unknown',
      label: 'Unknown resistance S',
      unit: 'Ω',
      ariaLabel: 'Unknown resistance S in ohms',
      placeholder: 'e.g. 15.00 Ω…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
  ],
  resultsConfig: [
    {
      key: 'meanS',
      label: 'Mean resistance S (Ω)',
      unit: 'Ω',
      placeholder: 'e.g. 15.00 Ω…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Mean resistance S in ohms',
    },
    {
      key: 'areaMm2',
      label: 'Area of cross-section A = πd²/4',
      unit: 'mm²',
      fixedLabel: true,
      placeholder: 'e.g. 0.0908…',
      examPlaceholder: 'value in mm²',
      ariaLabel: 'Area of cross-section in square millimetres',
    },
    {
      key: 'resistivity',
      label: 'Resistivity ρ = Sπd²/(4L)',
      unit: 'Ω·m',
      placeholder: 'e.g. 1.70e-6…',
      examPlaceholder: 'value',
      ariaLabel: 'Resistivity in ohm metre or ohm centimetre',
    },
  ],
  coachSteps: BRIDGE_COACH_STEPS,
  demoFrames: BRIDGE_DEMO_FRAMES,
  vivaPoolId: 'bridge',
};

/* =========================== POTENTIOMETER =============================== */

export const POT_PRESET: MetreBridgePreset = {
  labId: 'phy-b-03-potentiometer',
  benchVariant: 'potentiometer',
  supplyBadge: 'Driver 2.0 V',
  meters: [GALVANOMETER_METER_SPEC],
  eyeLevelControl: true,
  zeroInput: {
    label: 'Resting zero of the galvanometer (div)',
    unit: 'div',
    ariaLabel: 'Resting zero of the galvanometer in divisions',
    placeholder: 'e.g. 0 div or +1 div…',
    examPlaceholder: 'value in div',
  },
  formulaOptions: [
    { key: 'emfBalance', label: 'ε = k l₀', marks: '1m' },
    { key: 'terminalV', label: 'V = k l', marks: '1m' },
    { key: 'internalR', label: 'r = R (l₀ − l) / l', marks: '1m' },
    { key: 'gradient', label: 'k = ε / l₀ (potential gradient)', marks: '1m' },
    {
      key: 'noCurrentPrinciple',
      label:
        'At balance the potentiometer draws no current from the cell — it reads the full EMF, unlike a voltmeter',
      marks: '1m',
    },
  ],
  circuitOptions: {
    ids: POT_OPTION_IDS,
    correctId: 'pot-correct',
    captions: OPTION_CAPTIONS,
  },
  observationKeys: ['resistance', 'l0', 'l', 'internal'],
  logFields: [
    {
      key: 'resistance',
      label: 'Resistance R',
      unit: 'Ω',
      ariaLabel: 'Shunt resistance R in ohms',
      placeholder: 'e.g. 5 Ω…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'l0',
      label: 'Balancing length (open circuit) l₀',
      unit: 'cm',
      ariaLabel: 'Balancing length open circuit l0 in centimetres',
      placeholder: 'e.g. 60.0 cm…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'l',
      label: 'Balancing length (closed circuit) l',
      unit: 'cm',
      ariaLabel: 'Balancing length closed circuit l in centimetres',
      placeholder: 'e.g. 30.0 cm…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'internal',
      label: 'Internal resistance r',
      unit: 'Ω',
      ariaLabel: 'Internal resistance r in ohms',
      placeholder: 'e.g. 5.00 Ω…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
  ],
  resultsConfig: [
    {
      key: 'meanR',
      label: 'Mean internal resistance r (Ω)',
      unit: 'Ω',
      placeholder: 'e.g. 5.00 Ω…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Mean internal resistance r in ohms',
    },
    {
      key: 'gradient',
      label: 'Potential gradient k = ε/l₀',
      unit: 'V/cm',
      fixedLabel: true,
      placeholder: 'e.g. 0.0200…',
      examPlaceholder: 'value',
      ariaLabel: 'Potential gradient k in volts per centimetre',
    },
    {
      key: 'cellEmf',
      label: 'Cell EMF ε = k l₀',
      unit: 'V',
      placeholder: 'e.g. 1.20 V…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Cell EMF in volts',
    },
  ],
  coachSteps: POT_COACH_STEPS,
  demoFrames: POT_DEMO_FRAMES,
  vivaPoolId: 'potentiometer',
};

/* --------------------------- Registry & helpers -------------------------- */

export const METRE_BRIDGE_PRESETS: Readonly<Record<MetreBridgeLabId, MetreBridgePreset>> = {
  'phy-b-02-metre-bridge': BRIDGE_PRESET,
  'phy-b-03-potentiometer': POT_PRESET,
};

/** Unknown lab ids fall back to the bridge preset (never throws). */
export function getMetreBridgePreset(labId: string): MetreBridgePreset {
  return (
    (METRE_BRIDGE_PRESETS as Record<string, MetreBridgePreset | undefined>)[labId] ??
    BRIDGE_PRESET
  );
}

/**
 * Warm palette literals used by the bridge and potentiometer bench branches
 * (ink, cream faces, champagne metal, brass, copper, tangerine needle, mango badge).
 */
export const MB_PALETTE_HEXES: readonly string[] = [
  '#1A1412',
  '#FFF8F0',
  '#FFFFFF',
  '#F7EBD5',
  '#EFDCC0',
  '#E2C9A4',
  '#C9A97C',
  '#9C7B52',
  '#B97A45',
  '#C47A3D',
  '#8C5A2B',
  '#E09F1F',
  '#C27F0A',
  '#F3722C',
  '#FFA559',
  '#FFD83B',
  '#D9582A',
  '#FF884D',
];

/** Every hex literal owned by the metre-bridge module and both presets (zero-blue audit). */
export function listPresetHexes(): string[] {
  const hexes = new Set<string>([...listMetreBridgeHexes(), ...MB_PALETTE_HEXES]);
  return [...hexes];
}
