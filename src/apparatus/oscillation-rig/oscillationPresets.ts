/**
 * Typed oscillation-bench presets (MIT License).
 *
 * One shared Oscillation Rig serves two DHSE Physics practicals:
 *   - phy-a-05-helical-spring : load–extension and oscillation methods for the spring constant k.
 *   - phy-a-06-simple-pendulum: the L–T² graph for the acceleration due to gravity g.
 *
 * Every copy string is 100% English + Latin-script Manglish (zero Malayalam Unicode) and
 * every hex colour is warm (zero blue dominance; audited via listOscillationHexes() /
 * listOscillationPresetHexes()).
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import {
  PENDULUM_COACH_STEPS,
  PENDULUM_DEMO_FRAMES,
  SPRING_COACH_STEPS,
  SPRING_DEMO_FRAMES,
  type PendulumDemoFrame,
  type SpringDemoFrame,
} from './oscillationCoachSteps';
import {
  PD_ARRANGEMENT_IDS,
  SPR_ARRANGEMENT_IDS,
  listOscillationHexes,
} from './engine';

export type OscillationLabId = 'phy-a-05-helical-spring' | 'phy-a-06-simple-pendulum';
export type OscillationVariant = 'spring' | 'pendulum';

export interface OscillationLogFieldSpec {
  /** Exact catalog observationSchema key. */
  key: string;
  /** Catalog-verbatim column label. */
  label: string;
  /** 'g' | 'cm' | 's' | 's²' — fixed-label box text. */
  unit: string;
  ariaLabel: string;
  placeholder: string;
  examPlaceholder: string;
  inputMode: 'decimal' | 'numeric';
  fixedLabel: true;
}

export interface OscillationResultFieldSpec {
  /** kLoad | kOsc | slope | gFromSlope. */
  key: string;
  label: string;
  /** 'N/m' | 's²/m' | 'm/s²' — fixed-label. */
  unit: string;
  fixedLabel: true;
  placeholder: string;
  examPlaceholder: string;
  ariaLabel: string;
}

export interface OscillationPreset {
  labId: OscillationLabId;
  benchVariant: OscillationVariant;
  /** Examiner badge visible in ALL modes (spring: 'g = 9.8 m/s²'; pendulum: none). */
  supplyBadge: string | null;
  /** Both rows list parallaxOffset — both presets render the eye-level control. */
  eyeLevelControl: true;
  zeroInput: {
    label: string;
    unit: 'cm' | 's';
    ariaLabel: string;
    placeholder: string;
    examPlaceholder: string;
  };
  /** 5 marks per lab (1m each, catalog-verbatim labels). */
  formulaOptions: readonly { key: string; label: string; marks: '1m' }[];
  arrangementOptions: { ids: readonly string[]; correctId: string; captions: readonly string[] };
  /** Exact catalog observationSchema key order (parity-tested against catalog.json). */
  observationKeys: readonly string[];
  logFields: readonly OscillationLogFieldSpec[];
  resultsConfig: readonly OscillationResultFieldSpec[];
  graph: { xKey: string; yKey: string; title: string; xLabel: string; yLabel: string };
  /** Plain-string Chayakada copy (single permanent voice) — see oscillationCoachSteps.ts. */
  coachSteps: readonly CoachStep[];
  demoFrames: readonly SpringDemoFrame[] | readonly PendulumDemoFrame[];
  vivaPoolId: 'spring' | 'pendulum';
}

const OPTION_CAPTIONS = ['Arrangement A', 'Arrangement B', 'Arrangement C'] as const;

/* ================================ SPRING ================================= */

export const SPRING_PRESET: OscillationPreset = {
  labId: 'phy-a-05-helical-spring',
  benchVariant: 'spring',
  supplyBadge: 'g = 9.8 m/s²',
  eyeLevelControl: true,
  zeroInput: {
    label: 'Pointer reading with the hanger alone (cm)',
    unit: 'cm',
    ariaLabel: 'Pointer reading with the hanger alone in centimetres',
    placeholder: 'e.g. 20.00 cm…',
    examPlaceholder: 'value in cm',
  },
  formulaOptions: [
    { key: 'hookesFx', label: 'F = k x', marks: '1m' },
    { key: 'kFromLoad', label: 'k = m g / x', marks: '1m' },
    { key: 'periodMk', label: 'T = 2π √(m / k)', marks: '1m' },
    { key: 'kOscFormula', label: 'k = 4π² m / T²', marks: '1m' },
    {
      key: 'hookePrinciple',
      label:
        "Within the elastic limit, the extension of a spring is directly proportional to the load applied (Hooke's law). For small vertical oscillations the time period depends only on the oscillating mass and the spring constant, independent of amplitude.",
      marks: '1m',
    },
  ],
  arrangementOptions: {
    ids: SPR_ARRANGEMENT_IDS,
    correctId: 'sp-correct',
    captions: OPTION_CAPTIONS,
  },
  observationKeys: ['load', 'extension', 'time10', 'period'],
  logFields: [
    {
      key: 'load',
      label: 'Load m',
      unit: 'g',
      ariaLabel: 'Load m in grams',
      placeholder: 'e.g. 50 g…',
      examPlaceholder: 'value in grams',
      inputMode: 'numeric',
      fixedLabel: true,
    },
    {
      key: 'extension',
      label: 'Extension x',
      unit: 'cm',
      ariaLabel: 'Extension x in centimetres',
      placeholder: 'e.g. 1.00 cm…',
      examPlaceholder: 'value in centimetres',
      inputMode: 'decimal',
      fixedLabel: true,
    },
    {
      key: 'time10',
      label: 'Time for 10 oscillations',
      unit: 's',
      ariaLabel: 'Time for 10 oscillations in seconds',
      placeholder: 'e.g. 2.01 s…',
      examPlaceholder: 'value in seconds',
      inputMode: 'decimal',
      fixedLabel: true,
    },
    {
      key: 'period',
      label: 'Period T',
      unit: 's',
      ariaLabel: 'Period T in seconds',
      placeholder: 'e.g. 0.201 s…',
      examPlaceholder: 'value in seconds',
      inputMode: 'decimal',
      fixedLabel: true,
    },
  ],
  resultsConfig: [
    {
      key: 'kLoad',
      label: 'Spring constant from the load–extension graph k (N/m)',
      unit: 'N/m',
      fixedLabel: true,
      placeholder: 'e.g. 49.0…',
      examPlaceholder: 'value in N/m',
      ariaLabel: 'Spring constant from the load–extension graph in newtons per metre',
    },
    {
      key: 'kOsc',
      label: 'Spring constant from the oscillation method k = 4π²m/T² (N/m)',
      unit: 'N/m',
      fixedLabel: true,
      placeholder: 'e.g. 48.95…',
      examPlaceholder: 'value in N/m',
      ariaLabel: 'Spring constant from the oscillation method in newtons per metre',
    },
  ],
  graph: {
    xKey: 'extension',
    yKey: 'load',
    title: 'Load against extension',
    xLabel: 'Extension x (cm)',
    yLabel: 'Load F (g wt)',
  },
  coachSteps: SPRING_COACH_STEPS,
  demoFrames: SPRING_DEMO_FRAMES,
  vivaPoolId: 'spring',
};

/* =============================== PENDULUM ================================ */

export const PENDULUM_PRESET: OscillationPreset = {
  labId: 'phy-a-06-simple-pendulum',
  benchVariant: 'pendulum',
  supplyBadge: null,
  eyeLevelControl: true,
  zeroInput: {
    label: 'Stopwatch zero check (s)',
    unit: 's',
    ariaLabel: 'Stopwatch zero check in seconds',
    placeholder: 'e.g. 0.00 s…',
    examPlaceholder: 'value in seconds',
  },
  formulaOptions: [
    { key: 'periodFormula', label: 'T = 2π √(L / g)', marks: '1m' },
    { key: 't2Line', label: 'T² = (4π² / g) L', marks: '1m' },
    { key: 'gSlope', label: 'g = 4π² / slope', marks: '1m' },
    {
      key: 'smallAngle',
      label:
        'Displace the bob slightly (less than 10°) — the small-angle condition for simple harmonic motion',
      marks: '1m',
    },
    {
      key: 'effectiveLength',
      label: 'Effective length L = distance from the point of suspension to the centre of the bob',
      marks: '1m',
    },
  ],
  arrangementOptions: {
    ids: PD_ARRANGEMENT_IDS,
    correctId: 'pd-correct',
    captions: OPTION_CAPTIONS,
  },
  observationKeys: ['length', 'time10', 'period', 't_squared'],
  logFields: [
    {
      key: 'length',
      label: 'Effective length L',
      unit: 'cm',
      ariaLabel: 'Effective length L in centimetres',
      placeholder: 'e.g. 70.0 cm…',
      examPlaceholder: 'value in centimetres',
      inputMode: 'decimal',
      fixedLabel: true,
    },
    {
      key: 'time10',
      label: 'Time for 10 oscillations',
      unit: 's',
      ariaLabel: 'Time for 10 oscillations in seconds',
      placeholder: 'e.g. 16.79 s…',
      examPlaceholder: 'value in seconds',
      inputMode: 'decimal',
      fixedLabel: true,
    },
    {
      key: 'period',
      label: 'Period T',
      unit: 's',
      ariaLabel: 'Period T in seconds',
      placeholder: 'e.g. 1.679 s…',
      examPlaceholder: 'value in seconds',
      inputMode: 'decimal',
      fixedLabel: true,
    },
    {
      key: 't_squared',
      label: 'T²',
      unit: 's²',
      ariaLabel: 'Square of the period T squared in seconds squared',
      placeholder: 'e.g. 2.819 s²…',
      examPlaceholder: 'value in s²',
      inputMode: 'decimal',
      fixedLabel: true,
    },
  ],
  resultsConfig: [
    {
      key: 'slope',
      label: 'Slope of the L–T² line, L in metre (s²/m)',
      unit: 's²/m',
      fixedLabel: true,
      placeholder: 'e.g. 4.03…',
      examPlaceholder: 'value in s²/m',
      ariaLabel: 'Slope of the L–T² line in seconds squared per metre',
    },
    {
      key: 'gFromSlope',
      label: 'Acceleration due to gravity g = 4π² / slope (m/s²)',
      unit: 'm/s²',
      fixedLabel: true,
      placeholder: 'e.g. 9.80…',
      examPlaceholder: 'value in m/s²',
      ariaLabel: 'Acceleration due to gravity in metres per second squared',
    },
  ],
  graph: {
    xKey: 'length',
    yKey: 't_squared',
    title: 'L against T²',
    xLabel: 'Length L (cm)',
    yLabel: 'T² (s²)',
  },
  coachSteps: PENDULUM_COACH_STEPS,
  demoFrames: PENDULUM_DEMO_FRAMES,
  vivaPoolId: 'pendulum',
};

/* --------------------------- Registry & helpers -------------------------- */

export const OSCILLATION_PRESETS: Readonly<Record<OscillationLabId, OscillationPreset>> = {
  'phy-a-05-helical-spring': SPRING_PRESET,
  'phy-a-06-simple-pendulum': PENDULUM_PRESET,
};

/** Unknown lab ids fall back to the spring preset (never throws). */
export function getOscillationPreset(labId: string): OscillationPreset {
  return (
    (OSCILLATION_PRESETS as Record<string, OscillationPreset | undefined>)[labId] ?? SPRING_PRESET
  );
}

/**
 * Warm palette literals used by the spring and pendulum bench branches
 * (ink, cream faces, steel-grey warp, warm-brass bob, amber coil, tangerine accent).
 */
export const OSC_PALETTE_HEXES: readonly string[] = [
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
  '#1DB954',
];

/** Every hex literal owned by the oscillation rig engine and both presets (zero-blue audit). */
export function listOscillationPresetHexes(): string[] {
  const hexes = new Set<string>([...listOscillationHexes(), ...OSC_PALETTE_HEXES]);
  return [...hexes];
}
