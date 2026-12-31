/**
 * Typed zero-new-rig circuit-bench presets (MIT License).
 *
 * One shared Circuit Bench serves three DHSE Physics practicals:
 *   - phy-b-01 Ohm's law      : 2 V accumulator + rheostat + resistance wire, V-I graph, resistivity.
 *   - phy-b-04 Galvanometer   : half-deflection method (E = 2.0 V, R box, shunt box + K2) + ammeter conversion.
 *   - phy-b-11 Diode & Zener  : 0-12 V PSU + 1 kΩ series + forward/reverse I-V characteristics.
 *
 * Every copy string is 100% English + Latin-script Manglish (zero Malayalam Unicode) and
 * every hex colour is warm (zero blue dominance; audited by listPresetHexes()).
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import {
  CIRCUIT_COACH_STEPS,
  CIRCUIT_DEMO_FRAMES,
  DIODE_COACH_STEPS,
  DIODE_DEMO_FRAMES,
  GALVANOMETER_COACH_STEPS,
  GALVANOMETER_DEMO_FRAMES,
  type CircuitDemoFrame,
  type DiodeDemoFrame,
  type GalvanometerDemoFrame,
} from './circuitCoachSteps';
import {
  CIRCUIT_OPTION_IDS,
  DIODE_OPTION_IDS,
  GALVANOMETER_OPTION_IDS,
  listCircuitBenchHexes,
} from './engine';

export type CircuitLabId =
  | 'phy-b-01-ohms-law'
  | 'phy-b-04-galvanometer'
  | 'phy-b-11-diode-zener';

export type CircuitBenchVariant = 'ohms-law' | 'galvanometer' | 'diode';

export interface CircuitMeterSpec {
  /** DOM wrapper id: circuit-ammeter / circuit-voltmeter / circuit-galvanometer / circuit-microammeter / circuit-reverse-voltmeter. */
  id: string;
  min: number;
  max: number;
  majorStep: number;
  minorStep: number;
  /** 'mA' | 'V' | 'div' | 'µA' */
  unit: string;
  /** AnalogMeter accessible label. */
  label: string;
  /** Micro-label under the dial. */
  subLabel: string;
}

export interface CircuitZeroInputSpec {
  label: string;
  unit: 'mA' | 'div' | 'µA';
  ariaLabel: string;
  placeholder: string;
  examPlaceholder: string;
}

export interface CircuitLogFieldSpec {
  /** Exact catalog observationSchema key. */
  key: string;
  label: string;
  unit: string;
  ariaLabel: string;
  placeholder: string;
  examPlaceholder: string;
  inputMode: 'decimal' | 'numeric' | 'text';
}

export interface CircuitResultFieldSpec {
  key: string;
  label: string;
  unit: string;
  /** Fixed unit label beside the input (like mm² on the ohm's-law area row). */
  fixedLabel?: boolean;
  placeholder: string;
  examPlaceholder: string;
  ariaLabel: string;
}

export interface CircuitPreset {
  labId: CircuitLabId;
  benchVariant: CircuitBenchVariant;
  /** Examiner badge text visible in ALL modes ('E = 2.0 V' | 'PSU 0–12 V' style). */
  supplyBadge: string;
  /** AnalogMeter configs rendered by MeterDials (ohms-law pair first, byte-identical). */
  meters: readonly CircuitMeterSpec[];
  /** Only the ohms-law preset renders the eye-level parallax control (its catalog alone lists parallaxOffset). */
  eyeLevelControl: boolean;
  zeroInput: CircuitZeroInputSpec;
  /** 5 x 1m per lab (ohm's-law carries the original 4-row/5-mark block). */
  formulaOptions: readonly { key: string; label: string; marks: string }[];
  circuitOptions: { ids: readonly string[]; correctId: string; captions: readonly string[] };
  /** Exact catalog observationSchema key order (parity-tested against catalog.json). */
  observationKeys: readonly string[];
  /** Per-trial log inputs, labelled from the catalog observationSchema. */
  logFields: readonly CircuitLogFieldSpec[];
  resultsConfig: readonly CircuitResultFieldSpec[];
  /** Plain-string Chayakada copy (single permanent voice) — see circuitCoachSteps.ts. */
  coachSteps: readonly CoachStep[];
  demoFrames:
    | readonly CircuitDemoFrame[]
    | readonly GalvanometerDemoFrame[]
    | readonly DiodeDemoFrame[];
  vivaPoolId: 'ohms-law' | 'galvanometer' | 'diode';
}

/* --------------------------- Shared meter specs --------------------------- */

/** 0-100 mA series milliammeter, LC 2 mA — reused byte-identically by ohm's-law and diode forward. */
const FORWARD_AMMETER_SPEC: CircuitMeterSpec = {
  id: 'circuit-ammeter',
  min: 0,
  max: 100,
  majorStep: 20,
  minorStep: 2,
  unit: 'mA',
  label: 'Ammeter (series)',
  subLabel: 'Ammeter (series) · 0–100 mA',
};

/** 0-3 V parallel voltmeter, LC 0.05 V — reused byte-identically by ohm's-law and diode forward. */
const FORWARD_VOLTMETER_SPEC: CircuitMeterSpec = {
  id: 'circuit-voltmeter',
  min: 0,
  max: 3,
  majorStep: 1,
  minorStep: 0.05,
  unit: 'V',
  label: 'Voltmeter (parallel)',
  subLabel: 'Voltmeter (parallel) · 0–3 V',
};

const OPTION_CAPTIONS = ['Circuit A', 'Circuit B', 'Circuit C'] as const;

/* ============================ OHM'S LAW ================================== */

export const OHMS_LAW_PRESET: CircuitPreset = {
  labId: 'phy-b-01-ohms-law',
  benchVariant: 'ohms-law',
  supplyBadge: 'E = 2.0 V',
  meters: [FORWARD_AMMETER_SPEC, FORWARD_VOLTMETER_SPEC],
  eyeLevelControl: true,
  zeroInput: {
    label: 'Signed ammeter zero error (mA)',
    unit: 'mA',
    ariaLabel: 'Signed ammeter zero error in milliamperes',
    placeholder: 'e.g. +3 mA or -2 mA…',
    examPlaceholder: 'with sign, in mA',
  },
  formulaOptions: [
    { key: 'ohmsLaw', label: 'V = I R', marks: '1m' },
    { key: 'slopeRule', label: 'R = V / I = slope of the V–I graph', marks: '1m' },
    { key: 'resistivityFormulas', label: 'R = ρL/A and ρ = RA/L = Rπd²/(4L)', marks: '2m' },
    { key: 'meanRule', label: 'Mean R from the per-trial R = V/I column (zero-corrected)', marks: '1m' },
  ],
  circuitOptions: {
    ids: CIRCUIT_OPTION_IDS,
    correctId: 'series-parallel',
    captions: OPTION_CAPTIONS,
  },
  observationKeys: ['current', 'voltage', 'resistance'],
  logFields: [
    {
      key: 'current',
      label: 'Current I',
      unit: 'A',
      ariaLabel: 'Current I in amperes',
      placeholder: 'e.g. 0.04 A or 40 mA…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'voltage',
      label: 'Potential difference V',
      unit: 'V',
      ariaLabel: 'Potential difference V in volts',
      placeholder: 'e.g. 0.40 V…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'resistance',
      label: 'Resistance R = V / I',
      unit: 'Ω',
      ariaLabel: 'Resistance R = V / I in ohms',
      placeholder: 'e.g. 10 Ω…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
  ],
  resultsConfig: [
    {
      key: 'meanResistance',
      label: 'Mean resistance R (Ω)',
      unit: 'Ω',
      placeholder: 'e.g. 10 Ω…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Mean resistance R in ohms',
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
      label: 'Resistivity ρ = RA/L',
      unit: 'Ω·m',
      placeholder: 'e.g. 1.13e-6…',
      examPlaceholder: 'value',
      ariaLabel: 'Resistivity in ohm metre or ohm centimetre',
    },
  ],
  coachSteps: CIRCUIT_COACH_STEPS,
  demoFrames: CIRCUIT_DEMO_FRAMES,
  vivaPoolId: 'ohms-law',
};

/* ============================ GALVANOMETER =============================== */

/** 0-30 div galvanometer, LC 1 div (30 div <-> 3 mA full scale). */
export const GALVANOMETER_METER_SPEC: CircuitMeterSpec = {
  id: 'circuit-galvanometer',
  min: 0,
  max: 30,
  majorStep: 5,
  minorStep: 1,
  unit: 'div',
  label: 'Galvanometer',
  subLabel: 'Galvanometer · 0–30 div',
};

export const GALVANOMETER_PRESET: CircuitPreset = {
  labId: 'phy-b-04-galvanometer',
  benchVariant: 'galvanometer',
  supplyBadge: 'E = 2.0 V',
  meters: [GALVANOMETER_METER_SPEC],
  eyeLevelControl: false,
  zeroInput: {
    label: 'Resting zero of the galvanometer (div)',
    unit: 'div',
    ariaLabel: 'Resting zero of the galvanometer in divisions',
    placeholder: 'e.g. 0 div or +1 div…',
    examPlaceholder: 'value in div',
  },
  formulaOptions: [
    { key: 'seriesCurrent', label: 'I_g = E / (R + G)', marks: '1m' },
    { key: 'halfRelation', label: 'G = R S / (R − S)', marks: '1m' },
    {
      key: 'halfCondition',
      label: 'At half deflection the shunt current equals the galvanometer current',
      marks: '1m',
    },
    { key: 'figureOfMerit', label: 'I_g = k θ', marks: '1m' },
    { key: 'ammeterShunt', label: 'S = I_g G / (I − I_g)', marks: '1m' },
  ],
  circuitOptions: {
    ids: GALVANOMETER_OPTION_IDS,
    correctId: 'galv-half-deflection',
    captions: OPTION_CAPTIONS,
  },
  observationKeys: ['resistance', 'shunt', 'deflection', 'resistance_g'],
  logFields: [
    {
      key: 'resistance',
      label: 'Series resistance R',
      unit: 'Ω',
      ariaLabel: 'Series resistance R in ohms',
      placeholder: 'e.g. 900 Ω…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'shunt',
      label: 'Shunt resistance S',
      unit: 'Ω',
      ariaLabel: 'Shunt resistance S in ohms',
      placeholder: 'e.g. 90.0 Ω…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'deflection',
      label: 'Half deflection θ',
      unit: 'div',
      ariaLabel: 'Half deflection theta in divisions',
      placeholder: 'e.g. 10 div…',
      examPlaceholder: 'value in div',
      inputMode: 'decimal',
    },
    {
      key: 'resistance_g',
      label: 'Galvanometer resistance G',
      unit: 'Ω',
      ariaLabel: 'Galvanometer resistance G in ohms',
      placeholder: 'e.g. 100 Ω…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
  ],
  resultsConfig: [
    {
      key: 'meanG',
      label: 'Mean galvanometer resistance G (Ω)',
      unit: 'Ω',
      placeholder: 'e.g. 100 Ω…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Mean galvanometer resistance G in ohms',
    },
    {
      key: 'figureOfMerit',
      label: 'Figure of merit k',
      unit: 'mA/div',
      fixedLabel: true,
      placeholder: 'e.g. 0.1…',
      examPlaceholder: 'value',
      ariaLabel: 'Figure of merit k in milliamperes per division',
    },
    {
      key: 'ammeterShunt',
      label: 'Ammeter shunt for the given range I (Ω)',
      unit: 'Ω',
      placeholder: 'e.g. 0.10 Ω…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Ammeter shunt resistance in ohms',
    },
  ],
  coachSteps: GALVANOMETER_COACH_STEPS,
  demoFrames: GALVANOMETER_DEMO_FRAMES,
  vivaPoolId: 'galvanometer',
};

/* ============================ DIODE & ZENER ============================== */

export const REVERSE_VOLTMETER_SPEC: CircuitMeterSpec = {
  id: 'circuit-reverse-voltmeter',
  min: 0,
  max: 15,
  majorStep: 5,
  minorStep: 0.5,
  unit: 'V',
  label: 'Reverse voltmeter (parallel)',
  subLabel: 'Reverse voltmeter (parallel) · 0–15 V',
};

export const MICROAMMETER_SPEC: CircuitMeterSpec = {
  id: 'circuit-microammeter',
  min: 0,
  max: 50,
  majorStep: 10,
  minorStep: 2,
  unit: 'µA',
  label: 'Microammeter (series)',
  subLabel: 'Microammeter (series) · 0–50 µA',
};

export const DIODE_PRESET: CircuitPreset = {
  labId: 'phy-b-11-diode-zener',
  benchVariant: 'diode',
  supplyBadge: 'PSU 0–12 V',
  meters: [
    FORWARD_AMMETER_SPEC,
    FORWARD_VOLTMETER_SPEC,
    REVERSE_VOLTMETER_SPEC,
    MICROAMMETER_SPEC,
  ],
  eyeLevelControl: false,
  zeroInput: {
    label: 'Microammeter zero error (µA)',
    unit: 'µA',
    ariaLabel: 'Microammeter zero error in microamperes',
    placeholder: 'e.g. 0 µA or +1 µA…',
    examPlaceholder: 'value in µA',
  },
  formulaOptions: [
    { key: 'forwardEq', label: 'Forward: I = I₀ (e^(eV/kT) − 1)', marks: '1m' },
    {
      key: 'kneeDefinition',
      label: 'Knee (cut-in): forward voltage where current reaches 1 mA — Si 0.5–0.7 V',
      marks: '1m',
    },
    {
      key: 'reverseSaturation',
      label: 'Reverse saturation current is µA-scale and nearly bias-independent',
      marks: '1m',
    },
    { key: 'zenerRegulation', label: 'Zener regulation: V_out ≈ V_Z', marks: '1m' },
    { key: 'seriesResistance', label: 'Series resistance R_s = (V_in − V_Z) / I_Z', marks: '1m' },
  ],
  circuitOptions: {
    ids: DIODE_OPTION_IDS,
    correctId: 'dio-forward-correct',
    captions: OPTION_CAPTIONS,
  },
  observationKeys: ['vf', 'if_ma', 'vr', 'ir'],
  logFields: [
    {
      key: 'vf',
      label: 'Forward voltage V_f',
      unit: 'V',
      ariaLabel: 'Forward voltage V_f in volts',
      placeholder: 'e.g. 0.60 V…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'if_ma',
      label: 'Forward current I_f',
      unit: 'mA',
      ariaLabel: 'Forward current I_f in milliamperes',
      placeholder: 'e.g. 1.00 mA…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'vr',
      label: 'Reverse voltage V_r',
      unit: 'V',
      ariaLabel: 'Reverse voltage V_r in volts',
      placeholder: 'e.g. 10.0 V…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'ir',
      label: 'Reverse current I_r',
      unit: 'µA',
      ariaLabel: 'Reverse current I_r in microamperes',
      placeholder: 'e.g. 6.0 µA…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
  ],
  resultsConfig: [
    {
      key: 'kneeV',
      label: 'Knee (cut-in) voltage',
      unit: 'V',
      fixedLabel: true,
      placeholder: 'e.g. 0.60…',
      examPlaceholder: 'value',
      ariaLabel: 'Knee voltage in volts',
    },
    {
      key: 'satUa',
      label: 'Reverse saturation current (µA)',
      unit: 'µA',
      placeholder: 'e.g. 6 µA…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Reverse saturation current in microamperes',
    },
    {
      key: 'vzV',
      label: 'Zener breakdown voltage V_Z',
      unit: 'V',
      fixedLabel: true,
      placeholder: 'e.g. 5.1…',
      examPlaceholder: 'value',
      ariaLabel: 'Zener breakdown voltage in volts',
    },
  ],
  coachSteps: DIODE_COACH_STEPS,
  demoFrames: DIODE_DEMO_FRAMES,
  vivaPoolId: 'diode',
};

/* --------------------------- Registry & helpers -------------------------- */

export const CIRCUIT_PRESETS: Readonly<Record<CircuitLabId, CircuitPreset>> = {
  'phy-b-01-ohms-law': OHMS_LAW_PRESET,
  'phy-b-04-galvanometer': GALVANOMETER_PRESET,
  'phy-b-11-diode-zener': DIODE_PRESET,
};

/** Unknown lab ids fall back to the ohm's-law preset (never throws). */
export function getCircuitPreset(labId: string): CircuitPreset {
  return (CIRCUIT_PRESETS as Record<string, CircuitPreset | undefined>)[labId] ?? OHMS_LAW_PRESET;
}

/**
 * Warm palette literals used by the galvanometer and diode bench branches
 * (ink, cream faces, champagne metal, brass, tangerine needle, mango badge, coral deep).
 */
export const PRESET_PALETTE_HEXES: readonly string[] = [
  '#1A1412',
  '#FFF8F0',
  '#FFFFFF',
  '#F7EBD5',
  '#EFDCC0',
  '#E2C9A4',
  '#C9A97C',
  '#9C7B52',
  '#E09F1F',
  '#C27F0A',
  '#F3722C',
  '#FFA559',
  '#FFD83B',
  '#D9582A',
  '#FF884D',
];

/** Every hex literal owned by the circuit bench module and all three presets (zero-blue audit). */
export function listPresetHexes(): string[] {
  const hexes = new Set<string>([...listCircuitBenchHexes(), ...PRESET_PALETTE_HEXES]);
  return [...hexes];
}
