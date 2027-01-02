/**
 * bot-09 Yeast Fermentation — pure engine (MIT License).
 *
 * Anaerobic respiration of glucose by yeast (zymase):
 * C6H12O6 -> 2 C2H5OH + 2 CO2.
 * Evolved CO2 turns lime water milky (CaCO3); excess CO2 clears it (Ca(HCO3)2).
 * Optimal around 30–35 °C; sluggish at 5 °C; denatured at 52 °C.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { ExamMode } from '@/types';
import { mulberry32, randomInt } from '@/utils/seededRandom';
import {
  BOT_09_ID,
  buildBotanyGrade,
  createBotanyCoachStep,
  pickGuardedBotanyViva,
  type BotanyGradeResult,
  type BotanyReadinessCheck,
  type BotanyVivaPrompt,
} from './shared';

export type BathTempKey = 'cold' | 'optimal' | 'hot';

export const BATH_TEMPS: Readonly<Record<BathTempKey, { label: string; tempC: number; short: string }>> = {
  cold: { label: 'Ice-cold bath (5 °C)', tempC: 5, short: '5 °C' },
  optimal: { label: 'Lukewarm bath (33 °C)', tempC: 33, short: '33 °C' },
  hot: { label: 'Hot bath (52 °C)', tempC: 52, short: '52 °C' },
};

export interface YeastSpec {
  /** Minutes until lime water turns clearly milky at optimal 33 °C. */
  milkyMinOptimal: number;
  /** Peak bubble rate (bubbles / min) at optimal 33 °C. */
  peakRateOptimal: number;
}

export function generateYeastSpec(seed: number, mode: ExamMode): YeastSpec {
  if (mode !== 'exam') return { milkyMinOptimal: 4, peakRateOptimal: 32 };
  const rng = mulberry32((seed ^ 0x59656173) >>> 0);
  return {
    milkyMinOptimal: randomInt(rng, 3, 6),
    peakRateOptimal: randomInt(rng, 24, 42),
  };
}

export type LimeWaterState = 'clear' | 'faint-milky' | 'milky' | 'cleared-excess';

export interface FermentationSnapshot {
  bubblesPerMin: number;
  limeWater: LimeWaterState;
  observation: string;
}

export function fermentationAt(
  spec: YeastSpec,
  bath: BathTempKey,
  elapsedMin: number,
  setup: { hasGlucose: boolean; hasYeast: boolean; hasTube: boolean },
): FermentationSnapshot {
  if (!setup.hasGlucose || !setup.hasYeast) {
    return {
      bubblesPerMin: 0,
      limeWater: 'clear',
      observation: !setup.hasGlucose
        ? 'No glucose substrate — yeast produces zero CO₂.'
        : 'No yeast added — glucose alone does not ferment.',
    };
  }
  if (!setup.hasTube) {
    return {
      bubblesPerMin: bath === 'optimal' ? spec.peakRateOptimal : bath === 'cold' ? 5 : 1,
      limeWater: 'clear',
      observation: 'Delivery tube not fitted — gas escapes to air; lime water stays clear.',
    };
  }

  const t = Math.max(0, Math.min(20, elapsedMin));
  if (bath === 'cold') {
    const rate = Math.max(3, Math.round(spec.peakRateOptimal * 0.16));
    const limeWater: LimeWaterState = t >= 10 ? 'faint-milky' : 'clear';
    return {
      bubblesPerMin: rate,
      limeWater,
      observation:
        limeWater === 'faint-milky'
          ? 'Slow bubbles at 5 °C; lime water turns only faintly milky after 10 min.'
          : 'Very slow bubbles at 5 °C; lime water is still clear.',
    };
  }
  if (bath === 'hot') {
    const rate = t <= 2 ? 2 : 0;
    return {
      bubblesPerMin: rate,
      limeWater: 'clear',
      observation: 'Above 50 °C zymase enzymes denature — bubbling stops and lime water stays clear.',
    };
  }

  // Optimal 33 °C
  const milkyAt = spec.milkyMinOptimal;
  const clearAt = milkyAt + 7;
  let limeWater: LimeWaterState = 'clear';
  let observation = 'Brisk CO₂ bubbles start rising through the delivery tube.';
  if (t >= clearAt) {
    limeWater = 'cleared-excess';
    observation = 'Excess CO₂ formed soluble Ca(HCO₃)₂ — the milky lime water turned clear again!';
  } else if (t >= milkyAt) {
    limeWater = 'milky';
    observation = 'Lime water turned distinctly milky due to insoluble CaCO₃ precipitate!';
  } else if (t >= Math.max(1, milkyAt - 2)) {
    limeWater = 'faint-milky';
    observation = 'Lime water is turning cloudy as CO₂ reacts with Ca(OH)₂.';
  }
  return {
    bubblesPerMin: spec.peakRateOptimal,
    limeWater,
    observation,
  };
}

/* ------------------------------- Viva pool -------------------------------- */

export const YEAST_VIVA_POOL: readonly BotanyVivaPrompt[] = [
  {
    id: 'yst-v1',
    question: 'Which enzyme complex inside yeast converts glucose into ethanol and CO₂?',
    options: ['Zymase', 'Amylase', 'Pepsin', 'Rubisco'],
    correctIndex: 0,
    explanation: 'Zymase catalyses anaerobic glycolysis and decarboxylation of glucose to ethanol and carbon dioxide.',
  },
  {
    id: 'yst-v2',
    question: 'What causes clear lime water to turn milky during yeast fermentation?',
    options: [
      'Formation of insoluble calcium carbonate (CaCO₃)',
      'Evaporation of ethanol into white foam',
      'Precipitation of glucose crystals',
      'Reaction of oxygen with nitrogen',
    ],
    correctIndex: 0,
    explanation: 'CO₂ + Ca(OH)₂ → CaCO₃↓ + H₂O forms a fine white suspension of calcium carbonate.',
  },
  {
    id: 'yst-v3',
    question: 'What happens when excess CO₂ continues to bubble through milky lime water?',
    options: [
      'Milkiness disappears because soluble calcium bicarbonate forms',
      'It turns bright red',
      'It freezes into solid chalk',
      'It turns jet black',
    ],
    correctIndex: 0,
    explanation: 'CaCO₃ + H₂O + CO₂ → Ca(HCO₃)₂ dissolves the precipitate, clearing the solution.',
    workedConclusionTags: ['excess-co2-clear'],
  },
  {
    id: 'yst-v4',
    question: 'Why does fermentation stop in the 52 °C hot water bath?',
    options: [
      'High heat denatures the yeast enzymes (zymase)',
      'Glucose evaporates at 52 °C',
      'CO₂ cannot exist above 40 °C',
      'Lime water dissolves glass',
    ],
    correctIndex: 0,
    explanation: 'Above ~50 °C, zymase proteins unfold and lose their active site shape irreversibly.',
  },
] as const;

export function pickYeastViva(seed: number, mode: ExamMode): BotanyVivaPrompt {
  return pickGuardedBotanyViva(
    YEAST_VIVA_POOL,
    seed,
    mode,
    mode === 'exam' ? ['excess-co2-clear'] : [],
    'yst-v1',
  );
}

/* ----------------------------- Grading & meta ----------------------------- */

export interface YeastGradeInput {
  spec: YeastSpec;
  hasGlucose: boolean;
  hasYeast: boolean;
  hasTube: boolean;
  testedBaths: readonly BathTempKey[];
  sawMilky: boolean;
  sawCleared: boolean;
  vivaSelectedIndex: number | null;
  vivaPrompt: BotanyVivaPrompt;
}

export function gradeYeastAttempt(input: YeastGradeInput): BotanyGradeResult {
  const uniqueBaths = new Set(input.testedBaths);
  const setupOk = input.hasGlucose && input.hasYeast && input.hasTube;
  const vivaCorrect =
    input.vivaSelectedIndex !== null && input.vivaSelectedIndex === input.vivaPrompt.correctIndex;

  const checks: readonly BotanyReadinessCheck[] = [
    {
      id: 'setup',
      label: 'Glucose, yeast & lime-water delivery tube fitted',
      passed: setupOk,
      detail: setupOk
        ? 'Anaerobic flask sealed and linked to clear lime water.'
        : 'Add glucose solution, yeast suspension and fit the delivery tube.',
    },
    {
      id: 'temps',
      label: 'All 3 water baths compared',
      passed: uniqueBaths.size === 3,
      detail: `${uniqueBaths.size}/3 water baths tested (5 °C, 33 °C, 52 °C).`,
    },
    {
      id: 'lime',
      label: 'Milky & excess-CO₂ cleared lime water observed',
      passed: input.sawMilky && input.sawCleared,
      detail:
        input.sawMilky && input.sawCleared
          ? 'Observed CaCO₃ milkiness and excess-CO₂ clearing.'
          : 'Run the 33 °C bath past the milky stage until excess CO₂ clears it.',
    },
    {
      id: 'viva',
      label: 'Quick Viva answered',
      passed: vivaCorrect,
      detail: vivaCorrect ? 'Correct viva answer.' : 'Review the viva explanation below.',
    },
  ];

  return buildBotanyGrade(BOT_09_ID, checks, {
    milkyMinOptimal: input.spec.milkyMinOptimal,
    peakRateOptimal: input.spec.peakRateOptimal,
    bathsTested: [...uniqueBaths].join(','),
  });
}

/* ----------------------------- Coach & Watch How -------------------------- */

export const YEAST_COACH_STEPS: readonly CoachStep[] = [
  createBotanyCoachStep(
    'yst-setup',
    'yst-controls',
    'Add *glucose solution*, *fresh yeast*, and fit the *delivery tube* into clear lime water.',
  ),
  createBotanyCoachStep(
    'yst-opt',
    'yst-bath-picker',
    'Select the *33 °C lukewarm bath* and slide *Time* forward until lime water turns milky, then clears!',
  ),
  createBotanyCoachStep(
    'yst-compare',
    'yst-bath-picker',
    'Switch to *5 °C ice-cold* and *52 °C hot bath* to compare bubbling rates and enzyme activity.',
  ),
  createBotanyCoachStep(
    'yst-log',
    'yst-log-btn',
    'Save each observation row to record temperature, time, bubbling and lime-water change.',
  ),
  createBotanyCoachStep(
    'yst-submit',
    'yst-submit-btn',
    'Answer the Quick Viva and hit *Submit Attempt* to check your Botany readiness.',
  ),
];

export interface YeastDemoFrame {
  hasGlucose: boolean;
  hasYeast: boolean;
  hasTube: boolean;
  bath: BathTempKey;
  elapsedMin: number;
  caption: string;
}

export const YEAST_DEMO_FRAMES: readonly YeastDemoFrame[] = [
  {
    hasGlucose: true,
    hasYeast: true,
    hasTube: true,
    bath: 'cold',
    elapsedMin: 5,
    caption: 'At 5 °C (ice-cold), zymase works very slowly — barely any bubbles, lime water stays clear.',
  },
  {
    hasGlucose: true,
    hasYeast: true,
    hasTube: true,
    bath: 'optimal',
    elapsedMin: 5,
    caption: 'At 33 °C (optimal), brisk CO₂ evolution turns lime water milky (CaCO₃↓).',
  },
  {
    hasGlucose: true,
    hasYeast: true,
    hasTube: true,
    bath: 'optimal',
    elapsedMin: 13,
    caption: 'Continuing at 33 °C passes excess CO₂, forming soluble Ca(HCO₃)₂ so milkiness clears!',
  },
  {
    hasGlucose: true,
    hasYeast: true,
    hasTube: true,
    bath: 'hot',
    elapsedMin: 5,
    caption: 'At 52 °C, heat denatures zymase — fermentation halts and lime water stays clear.',
  },
];
