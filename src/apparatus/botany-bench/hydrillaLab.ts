/**
 * bot-08 Hydrilla Photosynthesis — pure engine (MIT License).
 *
 * Oxygen evolution from Hydrilla twigs in ~1% NaHCO3 solution:
 * Light intensity I = 1 / d^2 (scaled by 1000 for readable relative units).
 * Rate follows a Michaelis–Menten saturation curve: V = Vmax * I / (K + I).
 * Without NaHCO3, dissolved CO2 limits the rate to a tiny baseline (honest consequence).
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { ExamMode } from '@/types';
import { mulberry32, randomInt } from '@/utils/seededRandom';
import {
  BOT_08_ID,
  buildBotanyGrade,
  createBotanyCoachStep,
  pickGuardedBotanyViva,
  roundTo,
  withinTolerance,
  type BotanyGradeResult,
  type BotanyReadinessCheck,
  type BotanyVivaPrompt,
} from './shared';

export const HYDRILLA_DISTANCES_CM = [10, 15, 20, 30, 40, 50] as const;

export interface HydrillaSpec {
  /** Max saturated O2 bubble rate (bubbles / min). */
  vmax: number;
  /** Half-saturation light intensity in relative units (1000 / d^2). */
  halfSatI: number;
}

export function lightIntensityForDistance(distanceCm: number): number {
  const safe = Math.max(5, Number.isFinite(distanceCm) ? distanceCm : 30);
  return roundTo(1000 / (safe * safe), 2);
}

export function generateHydrillaSpec(seed: number, mode: ExamMode): HydrillaSpec {
  if (mode !== 'exam') return { vmax: 44, halfSatI: 2.2 };
  const rng = mulberry32((seed ^ 0x48796472) >>> 0);
  return {
    vmax: randomInt(rng, 34, 56),
    halfSatI: roundTo(1.5 + randomInt(rng, 0, 18) * 0.1, 1),
  };
}

/** Deterministic O2 bubbles per minute at a given lamp distance (honest CO2 limitation if no NaHCO3). */
export function bubblesPerMinuteAt(
  spec: HydrillaSpec,
  distanceCm: number,
  options: { hasBicarbonate: boolean; hasFunnelSetup: boolean },
): number {
  if (!options.hasFunnelSetup) return 0;
  if (!options.hasBicarbonate) return Math.max(1, Math.round(spec.vmax * 0.04));
  const intensity = lightIntensityForDistance(distanceCm);
  const rate = (spec.vmax * intensity) / (spec.halfSatI + intensity);
  return Math.max(1, Math.round(rate));
}

/* ------------------------------- Viva pool -------------------------------- */

export const HYDRILLA_VIVA_POOL: readonly BotanyVivaPrompt[] = [
  {
    id: 'hyd-v1',
    question: 'Why is a pinch of sodium bicarbonate (NaHCO₃) added to the water around Hydrilla?',
    options: [
      'It supplies dissolved CO₂ needed for photosynthesis',
      'It absorbs oxygen so bubbles disappear',
      'It bleaches chlorophyll so leaves look bright',
      'It raises water temperature to boiling point',
    ],
    correctIndex: 0,
    explanation: 'NaHCO₃ dissociates in water to supply dissolved CO₂, preventing CO₂ starvation from masking the effect of light intensity.',
  },
  {
    id: 'hyd-v2',
    question: 'Which gas collects in the inverted test tube, and how do you confirm it?',
    options: [
      'Oxygen — it rekindles a glowing wooden splinter',
      'Carbon dioxide — it turns lime water milky',
      'Hydrogen — it burns with a loud pop',
      'Nitrogen — it extinguishes every flame instantly',
    ],
    correctIndex: 0,
    explanation: 'Photolysis of water in photosystem II releases O₂, which supports combustion and rekindles a glowing splinter.',
  },
  {
    id: 'hyd-v3',
    question: 'Why does the bubble rate plateau when the lamp is moved very close to the beaker?',
    options: [
      'Another factor such as CO₂ concentration or temperature becomes limiting',
      'Light stops entering glass at short distances',
      'Hydrilla destroys its own chloroplasts in bright light',
      'Oxygen converts back into starch instantly',
    ],
    correctIndex: 0,
    explanation: 'By Blackman’s law of limiting factors, once light is abundant, CO₂ availability or enzyme rate caps photosynthesis.',
    workedConclusionTags: ['plateau-limit'],
  },
  {
    id: 'hyd-v4',
    question: 'How does light intensity relate to the lamp distance d from the beaker?',
    options: ['Directly proportional to 1 / d²', 'Directly proportional to d', 'Directly proportional to d²', 'Independent of d'],
    correctIndex: 0,
    explanation: 'Light from a point source obeys the inverse-square law: intensity I ∝ 1 / d².',
  },
] as const;

export function pickHydrillaViva(seed: number, mode: ExamMode): BotanyVivaPrompt {
  return pickGuardedBotanyViva(
    HYDRILLA_VIVA_POOL,
    seed,
    mode,
    mode === 'exam' ? ['plateau-limit'] : [],
    'hyd-v1',
  );
}

/* ----------------------------- Grading & meta ----------------------------- */

export interface HydrillaTrialEntry {
  distanceCm: number;
  bubblesPerMin: number;
}

export interface HydrillaGradeInput {
  spec: HydrillaSpec;
  hasBicarbonate: boolean;
  hasFunnelSetup: boolean;
  splinterPassed: boolean;
  trials: readonly HydrillaTrialEntry[];
  vivaSelectedIndex: number | null;
  vivaPrompt: BotanyVivaPrompt;
}

export function gradeHydrillaAttempt(input: HydrillaGradeInput): BotanyGradeResult {
  const uniqueDistances = new Set(input.trials.map((t) => t.distanceCm));
  const accurateTrials = input.trials.filter((t) => {
    const truth = bubblesPerMinuteAt(input.spec, t.distanceCm, {
      hasBicarbonate: true,
      hasFunnelSetup: true,
    });
    return withinTolerance(t.bubblesPerMin, truth, 3);
  }).length;

  const vivaCorrect =
    input.vivaSelectedIndex !== null && input.vivaSelectedIndex === input.vivaPrompt.correctIndex;

  const checks: readonly BotanyReadinessCheck[] = [
    {
      id: 'setup',
      label: 'NaHCO₃ added & Hydrilla funnel fitted',
      passed: input.hasBicarbonate && input.hasFunnelSetup,
      detail:
        input.hasBicarbonate && input.hasFunnelSetup
          ? 'CO₂ source and inverted funnel are both ready.'
          : 'Add NaHCO₃ and arrange the Hydrilla twigs under the inverted funnel.',
    },
    {
      id: 'trials',
      label: '3+ accurate bubble-rate trials logged',
      passed: uniqueDistances.size >= 3 && accurateTrials >= 3,
      detail: `${uniqueDistances.size} distance(s) logged · ${accurateTrials} matched within ±3 bubbles/min.`,
    },
    {
      id: 'splinter',
      label: 'Glowing splinter oxygen test performed',
      passed: input.splinterPassed,
      detail: input.splinterPassed
        ? 'Collected gas rekindled the glowing splinter (O₂ confirmed).'
        : 'Collect gas from a trial and run the glowing splinter test.',
    },
    {
      id: 'viva',
      label: 'Quick Viva answered',
      passed: vivaCorrect,
      detail: vivaCorrect ? 'Correct viva answer.' : 'Review the viva explanation below.',
    },
  ];

  return buildBotanyGrade(BOT_08_ID, checks, {
    vmax: input.spec.vmax,
    halfSatI: input.spec.halfSatI,
    loggedDistances: [...uniqueDistances].sort((a, b) => a - b).join(','),
  });
}

/* ----------------------------- Coach & Watch How -------------------------- */

export const HYDRILLA_COACH_STEPS: readonly CoachStep[] = [
  createBotanyCoachStep(
    'hyd-setup',
    'hyd-controls',
    'Add a pinch of *NaHCO₃* and place fresh *Hydrilla* under the inverted funnel & water-filled tube.',
    'Without NaHCO₃, dissolved CO₂ runs low and bubbling almost stops!',
  ),
  createBotanyCoachStep(
    'hyd-distance',
    'hyd-lamp-slider',
    'Slide the lamp along the scale (try *40 cm*, *30 cm*, *20 cm*, *10 cm*) and click *Count 1 min*.',
  ),
  createBotanyCoachStep(
    'hyd-log',
    'hyd-log-btn',
    'Save each trial row to plot *O₂ bubbles/min vs light intensity (1/d²)* on the live graph.',
  ),
  createBotanyCoachStep(
    'hyd-splinter',
    'hyd-splinter-btn',
    'Once gas collects at the tube top, press *Test with glowing splinter* to confirm oxygen.',
  ),
  createBotanyCoachStep(
    'hyd-submit',
    'hyd-submit-btn',
    'Answer the Quick Viva and press *Submit Attempt* to check your Botany readiness.',
  ),
];

export interface HydrillaDemoFrame {
  hasBicarbonate: boolean;
  hasFunnelSetup: boolean;
  distanceCm: number;
  gasCollected: number;
  splinterLit: boolean;
  loggedDistances: readonly number[];
  caption: string;
}

export const HYDRILLA_DEMO_FRAMES: readonly HydrillaDemoFrame[] = [
  {
    hasBicarbonate: false,
    hasFunnelSetup: true,
    distanceCm: 30,
    gasCollected: 10,
    splinterLit: false,
    loggedDistances: [],
    caption: 'Start with Hydrilla under the inverted funnel — notice barely any bubbles without NaHCO₃.',
  },
  {
    hasBicarbonate: true,
    hasFunnelSetup: true,
    distanceCm: 40,
    gasCollected: 25,
    splinterLit: false,
    loggedDistances: [40],
    caption: 'Add NaHCO₃ (CO₂ source). At 40 cm lamp distance, bubbles evolve slowly.',
  },
  {
    hasBicarbonate: true,
    hasFunnelSetup: true,
    distanceCm: 20,
    gasCollected: 55,
    splinterLit: false,
    loggedDistances: [40, 20],
    caption: 'Move lamp to 20 cm (4× higher light intensity): bubble rate climbs sharply.',
  },
  {
    hasBicarbonate: true,
    hasFunnelSetup: true,
    distanceCm: 10,
    gasCollected: 85,
    splinterLit: false,
    loggedDistances: [40, 20, 10],
    caption: 'At 10 cm the curve begins to plateau as CO₂ or temperature becomes limiting.',
  },
  {
    hasBicarbonate: true,
    hasFunnelSetup: true,
    distanceCm: 10,
    gasCollected: 90,
    splinterLit: true,
    loggedDistances: [40, 20, 10],
    caption: 'Hold a glowing splinter to the collected gas — it rekindles brightly, confirming O₂!',
  },
];
