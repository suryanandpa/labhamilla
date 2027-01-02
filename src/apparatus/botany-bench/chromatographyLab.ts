/**
 * bot-07 Paper Chromatography of Plant Pigments — pure engine (MIT License).
 *
 * Ascending paper chromatography of green leaf extract:
 * Carotene (orange-yellow) > Xanthophyll (yellow) > Chlorophyll a (emerald/blue-green) > Chlorophyll b (yellow-green).
 * Zero blue hex literals; deterministic mulberry32 runs; wash-out consequence if solvent touches spot.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { ExamMode } from '@/types';
import { mulberry32, randomInt } from '@/utils/seededRandom';
import {
  BOTANY_PALETTE,
  BOT_07_ID,
  buildBotanyGrade,
  createBotanyCoachStep,
  pickGuardedBotanyViva,
  roundTo,
  withinTolerance,
  type BotanyGradeResult,
  type BotanyReadinessCheck,
  type BotanyVivaPrompt,
} from './shared';

export type PigmentId = 'carotene' | 'xanthophyll' | 'chlorophyll-a' | 'chlorophyll-b';

export interface PigmentBand {
  id: PigmentId;
  /** Neutral order slot shown in Exam Test (1 = highest, 4 = lowest). */
  slotLabel: string;
  name: string;
  colourLabel: string;
  fillHex: string;
  rf: number;
  /** Distance from baseline (cm) at full solvent development. */
  distanceCm: number;
}

export interface ChromatographyRunSpec {
  solventFrontCm: number;
  /** Fixed baseline height from strip bottom (cm). */
  baselineCm: number;
  bands: readonly PigmentBand[];
}

/** Deterministic leaf pigment run (strictly Carotene > Xanthophyll > Chl a > Chl b). */
export function generateChromatographyRun(seed: number, mode: ExamMode): ChromatographyRunSpec {
  const baselineCm = 2.0;
  if (mode !== 'exam') {
    const solventFrontCm = 9.0;
    const specs: Array<[PigmentId, string, string, string, string, number]> = [
      ['carotene', 'Band 1 (top)', 'Carotene', 'Orange-yellow', BOTANY_PALETTE.carotene, 0.92],
      ['xanthophyll', 'Band 2', 'Xanthophyll', 'Yellow', BOTANY_PALETTE.xanthophyll, 0.68],
      ['chlorophyll-a', 'Band 3', 'Chlorophyll a', 'Deep emerald-green', BOTANY_PALETTE.chlorophyllA, 0.45],
      ['chlorophyll-b', 'Band 4 (lowest)', 'Chlorophyll b', 'Yellow-green', BOTANY_PALETTE.chlorophyllB, 0.30],
    ];
    return {
      solventFrontCm,
      baselineCm,
      bands: specs.map(([id, slotLabel, name, colourLabel, fillHex, rf]) => ({
        id,
        slotLabel,
        name,
        colourLabel,
        fillHex,
        rf,
        distanceCm: roundTo(rf * solventFrontCm, 1),
      })),
    };
  }

  const rng = mulberry32((seed ^ 0xc4a07a6f) >>> 0);
  const solventFrontCm = roundTo(8.0 + randomInt(rng, 0, 25) * 0.1, 1);
  const rfCarotene = roundTo(0.89 + randomInt(rng, 0, 7) * 0.01, 2);
  const rfXantho = roundTo(0.62 + randomInt(rng, 0, 12) * 0.01, 2);
  const rfChlA = roundTo(0.40 + randomInt(rng, 0, 10) * 0.01, 2);
  const rfChlB = roundTo(0.24 + randomInt(rng, 0, 10) * 0.01, 2);

  const specs: Array<[PigmentId, string, string, string, string, number]> = [
    ['carotene', 'Band 1 (top)', 'Carotene', 'Orange-yellow', BOTANY_PALETTE.carotene, rfCarotene],
    ['xanthophyll', 'Band 2', 'Xanthophyll', 'Yellow', BOTANY_PALETTE.xanthophyll, rfXantho],
    ['chlorophyll-a', 'Band 3', 'Chlorophyll a', 'Deep emerald-green', BOTANY_PALETTE.chlorophyllA, rfChlA],
    ['chlorophyll-b', 'Band 4 (lowest)', 'Chlorophyll b', 'Yellow-green', BOTANY_PALETTE.chlorophyllB, rfChlB],
  ];
  return {
    solventFrontCm,
    baselineCm,
    bands: specs.map(([id, slotLabel, name, colourLabel, fillHex, rf]) => ({
      id,
      slotLabel,
      name,
      colourLabel,
      fillHex,
      rf,
      distanceCm: roundTo(rf * solventFrontCm, 1),
    })),
  };
}

/** Honest consequence check: if solvent depth meets or exceeds baseline, the spot washes into the jar. */
export function doesSpotWashOut(solventDepthCm: number, baselineCm = 2.0): boolean {
  return Number.isFinite(solventDepthCm) && solventDepthCm >= baselineCm;
}

/** Current displayed position (cm from baseline) of each band at run progress in [0, 100]. */
export function bandPositionsAtProgress(
  run: ChromatographyRunSpec,
  progressPct: number,
): { solventMovedCm: number; positions: Record<PigmentId, number> } {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(progressPct) ? progressPct : 0));
  const f = clamped / 100;
  const solventMovedCm = roundTo(run.solventFrontCm * f, 2);
  return {
    solventMovedCm,
    positions: {
      carotene: roundTo(run.bands[0].distanceCm * f, 2),
      xanthophyll: roundTo(run.bands[1].distanceCm * f, 2),
      'chlorophyll-a': roundTo(run.bands[2].distanceCm * f, 2),
      'chlorophyll-b': roundTo(run.bands[3].distanceCm * f, 2),
    },
  };
}

export function computeRf(pigmentCm: number, solventCm: number): number | null {
  if (!Number.isFinite(pigmentCm) || !Number.isFinite(solventCm) || solventCm <= 0) return null;
  if (pigmentCm < 0 || pigmentCm > solventCm + 0.05) return null;
  return roundTo(pigmentCm / solventCm, 2);
}

/* ------------------------------- Viva pool -------------------------------- */

export const CHROMATOGRAPHY_VIVA_POOL: readonly BotanyVivaPrompt[] = [
  {
    id: 'chr-v1',
    question: 'Why must the sample baseline on the filter paper be drawn with a pencil, not ink?',
    options: [
      'Graphite is insoluble in the organic solvent, whereas ink dissolves and runs',
      'Pencil lines repel water faster than ink',
      'Ink evaporates before the strip is hung',
      'Pencil stops chlorophyll from absorbing light',
    ],
    correctIndex: 0,
    explanation: 'Ink pigments dissolve in petroleum ether–acetone and smear across the strip; graphite stays put.',
  },
  {
    id: 'chr-v2',
    question: 'Why must the solvent level in the jar stay BELOW the sample spot?',
    options: [
      'So the pigment spot dissolves straight into the bulk solvent instead of separating upward',
      'To keep the cork dry',
      'Because carotenoids sink in acetone',
      'To prevent evaporation of chlorophyll b',
    ],
    correctIndex: 0,
    explanation: 'If the baseline dips below the solvent surface, the leaf spot simply washes out into the pool and no bands climb.',
  },
  {
    id: 'chr-v3',
    question: 'Which pigment travels farthest up the strip in ascending leaf chromatography?',
    options: ['Carotene (orange-yellow)', 'Xanthophyll (yellow)', 'Chlorophyll a', 'Chlorophyll b'],
    correctIndex: 0,
    explanation: 'Carotene is the most soluble in the non-polar mobile phase and least adsorbed by cellulose, so it leads just behind the solvent front.',
    workedConclusionTags: ['rf-band-order'],
  },
  {
    id: 'chr-v4',
    question: 'What is the maximum possible theoretical Rf value for any pigment?',
    options: ['1.00', '0.50', '2.00', '10.0'],
    correctIndex: 0,
    explanation: 'Because Rf = d_pigment / d_solvent and a solute cannot overtake the solvent front, Rf always lies between 0 and 1.',
  },
  {
    id: 'chr-v5',
    question: 'Why should the solvent front be marked immediately after removing the strip?',
    options: [
      'Because the volatile solvent evaporates quickly and the line disappears',
      'Because oxygen bleaches the pencil line',
      'To stop carotene from reversing down the strip',
      'To keep the paper flat',
    ],
    correctIndex: 0,
    explanation: 'Petroleum ether–acetone evaporates within seconds in air; marking the front immediately preserves the true denominator for Rf.',
  },
] as const;

export function pickChromatographyViva(seed: number, mode: ExamMode): BotanyVivaPrompt {
  return pickGuardedBotanyViva(
    CHROMATOGRAPHY_VIVA_POOL,
    seed,
    mode,
    mode === 'exam' ? ['rf-band-order'] : [],
    'chr-v1',
  );
}

/* ----------------------------- Grading & meta ----------------------------- */

export interface PigmentEntryInput {
  pigmentId: PigmentId;
  pigmentCm: number | null;
  solventCm: number | null;
  rf: number | null;
}

export interface ChromatographyGradeInput {
  run: ChromatographyRunSpec;
  baselineDrawn: boolean;
  spotTaps: number;
  solventDepthCm: number;
  washedOutEver: boolean;
  progressPct: number;
  frontMarked: boolean;
  entries: readonly PigmentEntryInput[];
  vivaSelectedIndex: number | null;
  vivaPrompt: BotanyVivaPrompt;
}

export function gradeChromatographyAttempt(input: ChromatographyGradeInput): BotanyGradeResult {
  const cleanSetup =
    input.baselineDrawn &&
    input.spotTaps >= 2 &&
    input.solventDepthCm >= 0.5 &&
    input.solventDepthCm < input.run.baselineCm;

  const developed = input.progressPct >= 95 && input.frontMarked;

  let accurateBands = 0;
  for (const band of input.run.bands) {
    const entry = input.entries.find((item) => item.pigmentId === band.id);
    if (!entry || entry.pigmentCm === null || entry.solventCm === null || entry.rf === null) {
      continue;
    }
    const solOk = withinTolerance(entry.solventCm, input.run.solventFrontCm, 0.3);
    const pigOk = withinTolerance(entry.pigmentCm, band.distanceCm, 0.3);
    const rfOk = withinTolerance(entry.rf, band.rf, 0.05);
    if (solOk && pigOk && rfOk) accurateBands += 1;
  }

  const vivaCorrect =
    input.vivaSelectedIndex !== null && input.vivaSelectedIndex === input.vivaPrompt.correctIndex;

  const checks: readonly BotanyReadinessCheck[] = [
    {
      id: 'setup',
      label: 'Baseline, concentrated spot & safe solvent depth',
      passed: cleanSetup,
      detail: cleanSetup
        ? `Baseline 2.0 cm, ${input.spotTaps} capillary taps, solvent ${input.solventDepthCm.toFixed(1)} cm below baseline.`
        : 'Draw the pencil baseline, apply at least 2 spot taps, and keep solvent depth between 0.5 and 1.9 cm.',
    },
    {
      id: 'run',
      label: 'Chromatogram developed & solvent front marked',
      passed: developed,
      detail: developed
        ? 'Strip reached top mark and solvent front is pencilled in.'
        : 'Develop the strip to ≥95% and click Mark solvent front.',
    },
    {
      id: 'rf',
      label: 'Pigment distances & Rf values accurate',
      passed: accurateBands >= 3,
      detail: `${accurateBands}/4 pigment bands matched (±0.3 cm distance, ±0.05 Rf).`,
    },
    {
      id: 'viva',
      label: 'Quick Viva answered',
      passed: vivaCorrect,
      detail: vivaCorrect ? 'Correct viva answer.' : 'Review the viva explanation below.',
    },
  ];

  return buildBotanyGrade(BOT_07_ID, checks, {
    solventFrontCm: input.run.solventFrontCm,
    caroteneRf: input.run.bands[0].rf,
    xanthophyllRf: input.run.bands[1].rf,
    chlorophyllARf: input.run.bands[2].rf,
    chlorophyllBRf: input.run.bands[3].rf,
    washedOutAttempt: input.washedOutEver ? 'yes' : 'no',
  });
}

/* ----------------------------- Coach & Watch How -------------------------- */

export const CHROMATOGRAPHY_COACH_STEPS: readonly CoachStep[] = [
  createBotanyCoachStep(
    'chr-baseline',
    'chr-controls',
    'Draw the *pencil baseline* at 2.0 cm from the lower end of the Whatman No. 1 strip.',
    'Graphite stays insoluble in the solvent; ink would smear!',
  ),
  createBotanyCoachStep(
    'chr-spot',
    'chr-controls',
    'Tap *Apply leaf spot* 3 times to build a dark, concentrated extract dot on the baseline.',
  ),
  createBotanyCoachStep(
    'chr-solvent',
    'chr-solvent-slider',
    'Keep the solvent depth at *1.0 cm* (strictly below the 2.0 cm baseline) so the spot does not wash out.',
  ),
  createBotanyCoachStep(
    'chr-run',
    'chr-run-slider',
    'Hang the strip, cork the jar, and drag *Run progress* to *100%*. Watch the 4 pigments climb!',
  ),
  createBotanyCoachStep(
    'chr-mark',
    'chr-mark-btn',
    'Press *Mark solvent front*, slide the *Ruler* alongside each band, and log your Rf rows.',
    'Rf = distance travelled by pigment ÷ distance travelled by solvent front.',
  ),
  createBotanyCoachStep(
    'chr-submit',
    'chr-submit-btn',
    'Answer the Quick Viva and press *Submit Attempt* to check your Botany readiness.',
  ),
];

export interface ChromatographyDemoFrame {
  baselineDrawn: boolean;
  spotTaps: number;
  solventDepthCm: number;
  hung: boolean;
  progressPct: number;
  frontMarked: boolean;
  caption: string;
}

export const CHROMATOGRAPHY_DEMO_FRAMES: readonly ChromatographyDemoFrame[] = [
  {
    baselineDrawn: true,
    spotTaps: 0,
    solventDepthCm: 0,
    hung: false,
    progressPct: 0,
    frontMarked: false,
    caption: 'Draw a faint pencil baseline 2.0 cm above the lower cut end.',
  },
  {
    baselineDrawn: true,
    spotTaps: 3,
    solventDepthCm: 0,
    hung: false,
    progressPct: 0,
    frontMarked: false,
    caption: 'Apply 3 small concentrated spots of green leaf extract on the baseline.',
  },
  {
    baselineDrawn: true,
    spotTaps: 3,
    solventDepthCm: 1.0,
    hung: false,
    progressPct: 0,
    frontMarked: false,
    caption: 'Pour petroleum ether : acetone (9:1) to 1.0 cm — safely below the 2.0 cm baseline.',
  },
  {
    baselineDrawn: true,
    spotTaps: 3,
    solventDepthCm: 1.0,
    hung: true,
    progressPct: 45,
    frontMarked: false,
    caption: 'Hang the strip and cork the jar — the mobile phase climbs and starts splitting pigments.',
  },
  {
    baselineDrawn: true,
    spotTaps: 3,
    solventDepthCm: 1.0,
    hung: true,
    progressPct: 100,
    frontMarked: true,
    caption: 'At 100%, mark the solvent front immediately. Order: Carotene > Xanthophyll > Chl a > Chl b.',
  },
];
