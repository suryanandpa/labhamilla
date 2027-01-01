/**
 * Typed balance-bench presets (MIT License).
 *
 * The registered Balance & Scale Bench serves three DHSE Physics practicals:
 *   - phy-a-02-common-balance      : mass of a given solid by the oscillation / rest-position method.
 *   - phy-a-03-parallelogram-law   : parallelogram law of forces on a vertical force board.
 *   - phy-a-04-moment-bar          : principle of moments on a metre scale balanced on a knife-edge.
 *
 * Every copy string is 100% English + Latin-script Manglish (zero Malayalam Unicode) and
 * every hex colour is warm (zero blue dominance; audited via listBalanceScaleHexes() /
 * listBalanceScalePresetHexes()).
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import {
  BALANCE_COACH_STEPS,
  BALANCE_DEMO_FRAMES,
  type BalanceDemoFrame,
} from './balanceScaleCoachSteps';
import {
  BS_ARRANGEMENT_IDS,
  BS_WEIGHT_BOX,
  listBalanceScaleHexes,
  type BalanceWeightChip,
} from './engine';
import { PARALLELOGRAM_PRESET, type ParallelogramPreset } from './parallelogramLawLab';
import { MOMENT_BAR_PRESET, type MomentBarPreset } from './momentBarLab';

export type BalanceScaleLabId =
  | 'phy-a-02-common-balance'
  | 'phy-a-03-parallelogram-law'
  | 'phy-a-04-moment-bar';

export interface BalanceScaleScaleSpec {
  /** DOM wrapper id: bs-scale. */
  id: string;
  min: number;
  max: number;
  majorStep: number;
  minorStep: number;
  unit: string;
  label: string;
  subLabel: string;
}

export interface BalanceScaleZeroInputSpec {
  label: string;
  unit: 'div';
  ariaLabel: string;
  placeholder: string;
  examPlaceholder: string;
}

export interface BalanceScaleLogFieldSpec {
  /** Exact catalogue observationSchema key. */
  key: string;
  label: string;
  unit: string;
  ariaLabel: string;
  placeholder: string;
  examPlaceholder: string;
  inputMode: 'decimal' | 'numeric';
  /** The trial column is filled from the active trial chip. */
  engineFilled?: boolean;
}

export interface BalanceScaleResultFieldSpec {
  key: string;
  label: string;
  unit: string;
  /** Fixed unit label beside the input. */
  fixedLabel?: boolean;
  placeholder: string;
  examPlaceholder: string;
  ariaLabel: string;
}

export interface BalanceScalePreset {
  labId: 'phy-a-02-common-balance';
  /** The default bench discriminant (common balance). */
  benchVariant?: 'common-balance';
  /** Instrument-facts badge, visible in ALL modes. */
  supplyBadge: string;
  scaleSpec: BalanceScaleScaleSpec;
  /** The 16-chip standard weight box (every 0.01 g value up to 111.10 g composes). */
  weightBox: readonly BalanceWeightChip[];
  zeroInput: BalanceScaleZeroInputSpec;
  /** 5 marks per lab (2m + 1m + 1m + 1m). */
  formulaOptions: readonly { key: string; label: string; marks: string }[];
  arrangementOptions: { ids: readonly string[]; correctId: string; captions: readonly string[] };
  /** Exact catalogue observationSchema key order (parity-tested against catalog.json). */
  observationKeys: readonly string[];
  logFields: readonly BalanceScaleLogFieldSpec[];
  resultsConfig: readonly BalanceScaleResultFieldSpec[];
  /** Optional guided-only results helper line (the interpolation helper is the default). */
  resultsHint?: string;
  /** Plain-string Chayakada copy (single permanent voice). */
  coachSteps: readonly CoachStep[];
  demoFrames: readonly BalanceDemoFrame[];
  vivaPoolId: 'balance';
}

/** Any of the three labs served by the Balance & Scale Bench. */
export type BalanceScaleAnyPreset = BalanceScalePreset | ParallelogramPreset | MomentBarPreset;

/** Pointer scale: -10 .. +10 div, zero centred, integer ticks, 0.5-div minors. */
export const BALANCE_POINTER_SCALE_SPEC: BalanceScaleScaleSpec = {
  id: 'bs-scale',
  min: -10,
  max: 10,
  majorStep: 1,
  minorStep: 0.5,
  unit: 'div',
  label: 'Pointer scale',
  subLabel: 'Pointer scale · −10 to +10 div',
};

const ARRANGEMENT_CAPTIONS = ['Arrangement A', 'Arrangement B', 'Arrangement C'] as const;

export const BALANCE_PRESET: BalanceScalePreset = {
  labId: 'phy-a-02-common-balance',
  supplyBadge: 'Sensitive common balance · pointer scale −10 to +10 div',
  scaleSpec: BALANCE_POINTER_SCALE_SPEC,
  weightBox: BS_WEIGHT_BOX,
  zeroInput: {
    label: 'Resting position of the unloaded beam (div)',
    unit: 'div',
    ariaLabel: 'Resting position of the unloaded beam in divisions',
    placeholder: 'e.g. 0 div…',
    examPlaceholder: 'value in div',
  },
  formulaOptions: [
    { key: 'massAtBalance', label: 'Mass of body = total mass in the pan at balance', marks: '2m' },
    {
      key: 'restPositionMean',
      label: 'Rest position = (left extreme + right extreme) / 2',
      marks: '1m',
    },
    {
      key: 'zeroRestPrinciple',
      label: 'The beam is balanced when it comes to rest at the zero mark',
      marks: '1m',
    },
    {
      key: 'comparatorPrinciple',
      label: 'The rest position shows on which side the excess mass lies',
      marks: '1m',
    },
  ],
  arrangementOptions: {
    ids: BS_ARRANGEMENT_IDS,
    correctId: 'bs-arr-correct',
    captions: ARRANGEMENT_CAPTIONS,
  },
  observationKeys: ['trial', 'pan_mass', 'rest_left', 'rest_right'],
  logFields: [
    {
      key: 'trial',
      label: 'Trial',
      unit: '',
      ariaLabel: 'Trial number (filled from the active trial chip)',
      placeholder: 'auto',
      examPlaceholder: 'auto',
      inputMode: 'numeric',
      engineFilled: true,
    },
    {
      key: 'pan_mass',
      label: 'Mass in pan',
      unit: 'g',
      ariaLabel: 'Mass in the pan for the smaller weighing, in grams',
      placeholder: 'e.g. 25.34 g…',
      examPlaceholder: 'value in grams',
      inputMode: 'decimal',
    },
    {
      key: 'rest_left',
      label: 'Rest position (smaller mass)',
      unit: 'div',
      ariaLabel: 'Rest position with the smaller mass, in divisions',
      placeholder: 'e.g. +0.5 div…',
      examPlaceholder: 'value in div',
      inputMode: 'decimal',
    },
    {
      key: 'rest_right',
      label: 'Rest position (larger mass)',
      unit: 'div',
      ariaLabel: 'Rest position with the larger mass, in divisions',
      placeholder: 'e.g. −4.5 div…',
      examPlaceholder: 'value in div',
      inputMode: 'decimal',
    },
  ],
  resultsConfig: [
    {
      key: 'mass',
      label: 'Mass of the given solid (from the interpolation)',
      unit: 'g',
      fixedLabel: true,
      placeholder: 'e.g. 25.345 g…',
      examPlaceholder: 'value in grams',
      ariaLabel: 'Mass of the given solid in grams',
    },
  ],
  coachSteps: BALANCE_COACH_STEPS,
  demoFrames: BALANCE_DEMO_FRAMES,
  vivaPoolId: 'balance',
};

/* --------------------------- Registry & helpers -------------------------- */

export const BALANCE_SCALE_PRESETS: Readonly<Record<BalanceScaleLabId, BalanceScaleAnyPreset>> = {
  'phy-a-02-common-balance': BALANCE_PRESET,
  'phy-a-03-parallelogram-law': PARALLELOGRAM_PRESET,
  'phy-a-04-moment-bar': MOMENT_BAR_PRESET,
};

/** Unknown lab ids fall back to the common-balance preset (never throws). */
export function getBalanceScalePreset(labId: 'phy-a-02-common-balance'): BalanceScalePreset;
export function getBalanceScalePreset(labId: 'phy-a-03-parallelogram-law'): ParallelogramPreset;
export function getBalanceScalePreset(labId: 'phy-a-04-moment-bar'): MomentBarPreset;
export function getBalanceScalePreset(labId: string): BalanceScaleAnyPreset;
export function getBalanceScalePreset(labId: string): BalanceScaleAnyPreset {
  return (
    (BALANCE_SCALE_PRESETS as Record<string, BalanceScaleAnyPreset | undefined>)[labId] ??
    BALANCE_PRESET
  );
}

/** Warm palette literals used by the balance bench (ink, cream faces, wood, brass, amber). */
export const BS_PALETTE_HEXES: readonly string[] = [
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

/** Every hex literal owned by the balance engine and the preset (zero-blue audit). */
export function listBalanceScalePresetHexes(): string[] {
  const hexes = new Set<string>([...listBalanceScaleHexes(), ...BS_PALETTE_HEXES]);
  return [...hexes];
}
