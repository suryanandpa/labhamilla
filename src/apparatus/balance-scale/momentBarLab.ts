/**
 * phy-a-04 Moment Bar preset for the Balance & Scale Bench (MIT License).
 *
 * A uniform metre scale balanced on a knife-edge at its centre of gravity: the unknown
 * mass W hangs at distance d on the left and the known masses W1, W2 hang at l1, l2 on
 * the right. Every copy string is plain-string English + Latin-script Manglish (zero
 * Malayalam Unicode); every colour comes from the engine's audited warm palette.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { BalanceWeightChip } from './engine';
import type { BalanceScaleLogFieldSpec, BalanceScaleResultFieldSpec } from './balanceScalePresets';
import { MOM_ARRANGEMENT_IDS, BS_WEIGHT_BOX } from './engine';

export interface MbDemoFrame {
  frameKind: 'zero' | 'arrangement' | 'hang' | 'read' | 'calculate' | 'results';
  /** Active trial chip while the frame plays (0 on the zero / arrangement frames). */
  trialChip: number;
  caption: string;
}

export interface MomentZeroInputSpec {
  id: string;
  label: string;
  unit: 'cm';
  ariaLabel: string;
  placeholder: string;
  examPlaceholder: string;
}

export interface MomentBarPreset {
  labId: 'phy-a-04-moment-bar';
  /** The bench discriminant: the moment-bar scene on the shared balance-scale rig. */
  benchVariant: 'moment-bar';
  supplyBadge: string;
  /** The same 16-chip standard weight box serves the two known hangers. */
  weightBox: readonly BalanceWeightChip[];
  zeroInput: MomentZeroInputSpec;
  formulaOptions: readonly { key: string; label: string; marks: string }[];
  arrangementOptions: { ids: readonly string[]; correctId: string; captions: readonly string[] };
  /** Exact catalogue observationSchema key order (parity-tested against catalog.json). */
  observationKeys: readonly string[];
  logFields: readonly BalanceScaleLogFieldSpec[];
  resultsConfig: readonly BalanceScaleResultFieldSpec[];
  resultsHint?: string;
  coachSteps: readonly CoachStep[];
  demoFrames: readonly MbDemoFrame[];
  vivaPoolId: 'moment';
}

/** 7 plain-string Chayakada coach steps (closed event vocabulary only). */
export const MOMENT_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'bs-mb-find-cg',
    targetId: 'bs-mb-zero-input',
    text: 'Knife-edge slide cheyyu — unloaded scale *horizontal* aakumbol position vaayikku. Uniform metre scale-ude CG = 50.0 cm.',
    clue: 'CG thanne pivot — scale-ude swayam weight aa point-il act cheyyum, moment exact zero.',
    completion: { type: 'manual' },
  },
  {
    id: 'bs-mb-verify-arrangement',
    targetId: 'bs-verify-options',
    text: 'Correct arrangement tap cheyyu — *unknown body LEFT-il*, W₁ W₂ RIGHT-il, edge CG mukalil!',
    mistakes: {
      wrong_arrangement:
        'Ella load-um oru side-il aanel bar orikkalum level aakilla — unknown thanne opposite side.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'bs-mb-hang-steady',
    targetId: 'bs-mb-steady-btn',
    text: 'Trial chip tap cheyyu — W₁, W₂ hooks-il thookum. Pinne *Steady the bar* adi — horizontal aayanam!',
    clue: 'Bar tip aayanengil moments balance aayilla — row log cheyyaruthu.',
    completion: { type: 'manual' },
  },
  {
    id: 'bs-mb-read-distances',
    targetId: 'bs-mb-bench-svg',
    text: 'Hook positions metre scale-il ninnu vaayikku; pivot (50.0) il ninnu *distance* compute cheyyu — l₁, l₂, d.',
    clue: 'Right side: position − 50.0; left side: 50.0 − position.',
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'bs-mb-log-row',
    targetId: 'bs-log-btn',
    text: 'Cells: *W₁, l₁, W₂, l₂* + *W unknown* — W = (W₁ l₁ + W₂ l₂) / d. Log adi!',
    mistakes: {
      wrong_reading: 'Bar horizontal aayittu matram row log cheyyu — tipped bar-ude row zero aanu.',
    },
    completion: { type: 'readings', count: 2 },
  },
  {
    id: 'bs-mb-all-trials',
    targetId: 'bs-mb-trial-chips',
    text: 'Aaru trial-um different d positions-il — ella row-um same W confirm cheyyanam.',
    clue: 'Practice: T1 (40×30 + 20×45)/35 = 2100/35 = 60.0 g.',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'bs-mb-submit',
    targetId: 'bs-results',
    text: 'Mean eduthu *mass* type cheyyu — viva answer cheythu *Submit* adi!',
    completion: { type: 'manual' },
  },
];

/** 6-frame Watch How choreography over the guided benchmark (W = 60.0 g). */
export const MB_DEMO_FRAMES: readonly MbDemoFrame[] = [
  {
    frameKind: 'zero',
    trialChip: 0,
    caption:
      "Slide the knife-edge until the unloaded scale sits horizontal: the edge lands at the centre of gravity, the 50.0 cm mark — the scale's own weight now acts through the pivot.",
  },
  {
    frameKind: 'arrangement',
    trialChip: 0,
    caption:
      'The unknown body hangs on the left of the pivot; the known masses W₁ and W₂ hang on the right at their measured distances.',
  },
  {
    frameKind: 'hang',
    trialChip: 1,
    caption:
      'Trial 1 hangs W₁ 40.0 g at 30.0 cm and W₂ 20.0 g at 45.0 cm, with the unknown at 35.0 cm — steady the bar and it sits horizontal: the moments balance.',
  },
  {
    frameKind: 'read',
    trialChip: 1,
    caption:
      "Read each hook's position on the metre scale and take its distance from the 50.0 cm pivot: l₁ = 80.0 − 50.0 = 30.0 cm, l₂ = 95.0 − 50.0 = 45.0 cm, d = 50.0 − 15.0 = 35.0 cm.",
  },
  {
    frameKind: 'calculate',
    trialChip: 1,
    caption:
      'Apply the principle of moments: W = (W₁ l₁ + W₂ l₂) / d = (40 × 30 + 20 × 45) / 35 = 2100 / 35 = 60.0 g.',
  },
  {
    frameKind: 'results',
    trialChip: 6,
    caption:
      'Six different positions, one answer: every trial gives W = 60.0 g — type the mean and submit.',
  },
];

export const MOMENT_BAR_PRESET: MomentBarPreset = {
  labId: 'phy-a-04-moment-bar',
  benchVariant: 'moment-bar',
  supplyBadge: 'Metre-scale moment bar · knife-edge · LC 0.1 cm',
  weightBox: BS_WEIGHT_BOX,
  zeroInput: {
    id: 'bs-mb-zero-input',
    label: 'Balance point of the unloaded scale (cm)',
    unit: 'cm',
    ariaLabel: 'Balance point of the unloaded scale in centimetres',
    placeholder: 'e.g. 50.0 cm…',
    examPlaceholder: 'value in cm',
  },
  formulaOptions: [
    { key: 'momentsBalance', label: 'Σ clockwise moments = Σ anticlockwise moments', marks: '2m' },
    { key: 'unknownMoment', label: 'W d = W₁ l₁ + W₂ l₂ + …', marks: '1m' },
    {
      key: 'rotationalEquilibrium',
      label: 'the algebraic sum of the moments of all forces about any point is zero',
      marks: '1m',
    },
    {
      key: 'pivotMoments',
      label: 'the sum of the clockwise moments equals the sum of the anticlockwise moments about the pivot',
      marks: '1m',
    },
  ],
  arrangementOptions: {
    ids: MOM_ARRANGEMENT_IDS,
    correctId: 'bs-mb-arr-correct',
    captions: ['Arrangement A', 'Arrangement B', 'Arrangement C'],
  },
  observationKeys: ['w1', 'l1', 'w2', 'l2', 'w_unknown'],
  logFields: [
    {
      key: 'w1',
      label: 'Mass W₁',
      unit: 'g',
      ariaLabel: 'Known mass W₁ on the right hanger, in grams',
      placeholder: 'e.g. 40.0 g…',
      examPlaceholder: 'value in grams',
      inputMode: 'decimal',
    },
    {
      key: 'l1',
      label: 'Distance l₁ from pivot',
      unit: 'cm',
      ariaLabel: 'Distance l₁ of W₁ from the pivot, in centimetres',
      placeholder: 'e.g. 30.0 cm…',
      examPlaceholder: 'value in cm',
      inputMode: 'decimal',
    },
    {
      key: 'w2',
      label: 'Mass W₂',
      unit: 'g',
      ariaLabel: 'Known mass W₂ on the right hanger, in grams',
      placeholder: 'e.g. 20.0 g…',
      examPlaceholder: 'value in grams',
      inputMode: 'decimal',
    },
    {
      key: 'l2',
      label: 'Distance l₂ from pivot',
      unit: 'cm',
      ariaLabel: 'Distance l₂ of W₂ from the pivot, in centimetres',
      placeholder: 'e.g. 45.0 cm…',
      examPlaceholder: 'value in cm',
      inputMode: 'decimal',
    },
    {
      key: 'w_unknown',
      label: 'Unknown mass W',
      unit: 'g',
      ariaLabel: 'Unknown mass W of the given body, in grams',
      placeholder: 'e.g. 60.0 g…',
      examPlaceholder: 'value in grams',
      inputMode: 'decimal',
    },
  ],
  resultsConfig: [
    {
      key: 'mass',
      label: 'Mass of the given body (from the mean)',
      unit: 'g',
      fixedLabel: true,
      placeholder: 'e.g. 60.0 g…',
      examPlaceholder: 'value in grams',
      ariaLabel: 'Mass of the given body in grams',
    },
  ],
  resultsHint:
    'For each trial apply W = (W₁ l₁ + W₂ l₂) / d and enter the mean of the trial values.',
  coachSteps: MOMENT_COACH_STEPS,
  demoFrames: MB_DEMO_FRAMES,
  vivaPoolId: 'moment',
};
