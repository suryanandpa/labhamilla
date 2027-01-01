/**
 * phy-a-03 Parallelogram Law of Forces preset for the Balance & Scale Bench (MIT License).
 *
 * The vertical force board: two smooth pulleys hold forces P and Q over a central ring
 * while the unknown weight W hangs from it. Every copy string is plain-string English +
 * Latin-script Manglish (zero Malayalam Unicode); every colour comes from the engine's
 * audited warm palette.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { BalanceScaleLogFieldSpec, BalanceScaleResultFieldSpec } from './balanceScalePresets';
import { PLG_ARRANGEMENT_IDS } from './engine';

export interface PlgDemoFrame {
  frameKind: 'arrangement' | 'steady' | 'mark' | 'calculate' | 'results';
  /** Active trial chip while the frame plays (0 on the arrangement / results frames). */
  trialChip: number;
  caption: string;
}

export interface ParallelogramPreset {
  labId: 'phy-a-03-parallelogram-law';
  /** The bench discriminant: the force-board scene on the shared balance-scale rig. */
  benchVariant: 'force-board';
  supplyBadge: string;
  formulaOptions: readonly { key: string; label: string; marks: string }[];
  arrangementOptions: { ids: readonly string[]; correctId: string; captions: readonly string[] };
  /** Exact catalogue observationSchema key order (parity-tested against catalog.json). */
  observationKeys: readonly string[];
  logFields: readonly BalanceScaleLogFieldSpec[];
  resultsConfig: readonly BalanceScaleResultFieldSpec[];
  resultsHint?: string;
  coachSteps: readonly CoachStep[];
  demoFrames: readonly PlgDemoFrame[];
  vivaPoolId: 'parallelogram';
}

/** 7 plain-string Chayakada coach steps (closed event vocabulary only). */
export const PARALLELOGRAM_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'bs-pl-verify-arrangement',
    targetId: 'bs-verify-options',
    text: 'Correct arrangement tap cheyyu — *two pulleys top-il*, P left thread-il, Q right thread-il, unknown W *central ring*-il ninnu vertical aayi!',
    clue: 'Unknown W thanne central vertical thread-il — athaanu equilibrium-ude anchor.',
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'bs-pl-compose-steady',
    targetId: 'bs-pl-steady-btn',
    text: 'Trial chip tap cheyyu — P and Q hangers-il auto-compose aakum. Pinne *Steady the ring* adi; ring settle aayi, three threads clear aakum.',
    clue: 'Ring steady aayillengil P, Q maatti nokku — three forces oru triangle close cheyyanam.',
    completion: { type: 'manual' },
  },
  {
    id: 'bs-pl-mark-directions',
    targetId: 'bs-pl-mark-btn',
    text: '*Mark the directions* adi — three thread-ude direction paper-il dot. Mark cheyyathe irangaruthu!',
    clue: 'Direction mark cheyyumbol ring steady aayirukkanam — allenkil angle reading pottum.',
    completion: { type: 'manual' },
  },
  {
    id: 'bs-pl-read-theta',
    targetId: 'bs-pl-angle-readout',
    text: 'Protractor arc vaayikku — *angle between P and Q* 0.1° precision-il. Table-il theta ezhuthu.',
    clue: 'θ thanne P thread-um Q thread-um intermediate angle — vertical allaa!',
    completion: { type: 'manual' },
  },
  {
    id: 'bs-pl-log-row',
    targetId: 'bs-log-btn',
    text: 'Cells: *P, Q, theta* + *R calculated* + *W observed* — R² = P² + Q² + 2PQ cos θ. Compute cheythu Log adi!',
    mistakes: {
      wrong_reading:
        'R app compute cheyyilla — formula ninakku apply cheyyanam; W = R ennu kandu pidikku.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'bs-pl-all-trials',
    targetId: 'bs-pl-trial-chips',
    text: 'Aaru trial-um log cheyyu — 60°, 90°, 120° angle class-ukal; ella row-um same W kaananam.',
    clue: 'Practice: T5 equilateral case — P = Q = W = 70, θ = 120°.',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'bs-pl-submit',
    targetId: 'bs-results',
    text: '*W observed* ella row-um same value — mean eduthu result-il type cheyyu, viva answer cheythu *Submit* adi!',
    clue: 'Practice: R = √4900 = 70.00 g wt — ella trial-um 70.0 confirm.',
    completion: { type: 'manual' },
  },
];

/** 6-frame Watch How choreography over the guided F70 benchmark (W = 70.0 g wt). */
export const PLG_DEMO_FRAMES: readonly PlgDemoFrame[] = [
  {
    frameKind: 'arrangement',
    trialChip: 0,
    caption:
      'The board carries two smooth pulleys at the top: the left thread holds the force P, the right thread the force Q, and the unknown body W hangs straight down from the central ring.',
  },
  {
    frameKind: 'steady',
    trialChip: 1,
    caption:
      'Tap Trial 1 — P 30.0 g wt and Q 50.0 g wt compose on the hangers — then steady the ring: the three threads settle into equilibrium.',
  },
  {
    frameKind: 'mark',
    trialChip: 1,
    caption:
      'Mark the three thread directions on the paper and read the protractor: the angle between P and Q is θ = 60.0°.',
  },
  {
    frameKind: 'calculate',
    trialChip: 1,
    caption:
      'Compute the resultant: R = √(30² + 50² + 2 × 30 × 50 × cos 60°) = √4900 = 70.00 g wt — the ring is in equilibrium, so W = R.',
  },
  {
    frameKind: 'steady',
    trialChip: 5,
    caption:
      'Trial 5 shows the symmetric wide case: P = Q = 70.0 g wt at θ = 120.0° — the force triangle is equilateral and R is 70.00 g wt again.',
  },
  {
    frameKind: 'results',
    trialChip: 0,
    caption:
      'Every trial gives the same weight: type 70.0 g wt in the observed column, take the mean and submit.',
  },
];

export const PARALLELOGRAM_PRESET: ParallelogramPreset = {
  labId: 'phy-a-03-parallelogram-law',
  benchVariant: 'force-board',
  supplyBadge: 'Vertical force board · two smooth pulleys · protractor LC 0.1°',
  formulaOptions: [
    { key: 'resultantFormula', label: 'R² = P² + Q² + 2PQ cos θ', marks: '2m' },
    {
      key: 'equilibriumIdentity',
      label: 'W = R (for equilibrium of the central ring)',
      marks: '1m',
    },
    {
      key: 'parallelogramDiagonal',
      label: 'their resultant is represented by the diagonal through that point',
      marks: '1m',
    },
    {
      key: 'ringEquilibrium',
      label: 'a central ring is held in equilibrium by weights P, Q and the unknown weight W',
      marks: '1m',
    },
  ],
  arrangementOptions: {
    ids: PLG_ARRANGEMENT_IDS,
    correctId: 'bs-pl-arr-correct',
    captions: ['Arrangement A', 'Arrangement B', 'Arrangement C'],
  },
  observationKeys: ['p', 'q', 'theta', 'r_calc', 'w_obs'],
  logFields: [
    {
      key: 'p',
      label: 'Force P',
      unit: 'g wt',
      ariaLabel: 'Force P on the left hanger, in gram-weight',
      placeholder: 'e.g. 30.0 g wt…',
      examPlaceholder: 'value in g wt',
      inputMode: 'decimal',
    },
    {
      key: 'q',
      label: 'Force Q',
      unit: 'g wt',
      ariaLabel: 'Force Q on the right hanger, in gram-weight',
      placeholder: 'e.g. 50.0 g wt…',
      examPlaceholder: 'value in g wt',
      inputMode: 'decimal',
    },
    {
      key: 'theta',
      label: 'Angle between P and Q (θ)',
      unit: 'degree',
      ariaLabel: 'Angle between the P and Q threads, in degrees',
      placeholder: 'e.g. 60.0°…',
      examPlaceholder: 'value in degree',
      inputMode: 'decimal',
    },
    {
      key: 'r_calc',
      label: 'Resultant R (calculated)',
      unit: 'g wt',
      ariaLabel: 'Calculated resultant R of P and Q, in gram-weight',
      placeholder: 'e.g. 70.00 g wt…',
      examPlaceholder: 'value in g wt',
      inputMode: 'decimal',
    },
    {
      key: 'w_obs',
      label: 'Unknown weight W (observed)',
      unit: 'g wt',
      ariaLabel: 'Observed unknown weight W of the given body, in gram-weight',
      placeholder: 'e.g. 70.0 g wt…',
      examPlaceholder: 'value in g wt',
      inputMode: 'decimal',
    },
  ],
  resultsConfig: [
    {
      key: 'w_mean',
      label: 'Mean observed weight W',
      unit: 'g wt',
      fixedLabel: true,
      placeholder: 'e.g. 70.0 g wt…',
      examPlaceholder: 'value in g wt',
      ariaLabel: 'Mean observed weight of the given body in gram-weight',
    },
  ],
  resultsHint:
    'Compute each trial: R = √(P² + Q² + 2PQ cos θ), take W = R and enter the mean of the trial values.',
  coachSteps: PARALLELOGRAM_COACH_STEPS,
  demoFrames: PLG_DEMO_FRAMES,
  vivaPoolId: 'parallelogram',
};
