/**
 * bot-10 Stomata Distribution — pure engine (MIT License).
 *
 * Dicot (Hibiscus, hypostomatic: wavy epidermal cells + bean-shaped guard cells)
 * vs Monocot (Grass, amphistomatic: rectangular parallel cells + dumbbell-shaped guard cells).
 * Area = pi * r^2 (mm^2); Stomatal frequency = S / area; Stomatal index SI = [S / (S + E)] * 100.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { ExamMode } from '@/types';
import { mulberry32, pickOne, randomInt } from '@/utils/seededRandom';
import {
  BOT_10_ID,
  buildBotanyGrade,
  createBotanyCoachStep,
  pickGuardedBotanyViva,
  roundTo,
  withinTolerance,
  type BotanyGradeResult,
  type BotanyReadinessCheck,
  type BotanyVivaPrompt,
} from './shared';

export type PeelId = 'dicot-lower' | 'dicot-upper' | 'monocot-lower' | 'monocot-upper';

export const PEEL_ORDER: readonly PeelId[] = [
  'dicot-lower',
  'dicot-upper',
  'monocot-lower',
  'monocot-upper',
] as const;

export interface PeelData {
  id: PeelId;
  label: string;
  leafType: 'dicot' | 'monocot';
  surface: 'lower' | 'upper';
  stomata: number;
  epidermalCells: number;
  /** True positions inside the circular field (svg coords 0..320, centred at 160,160, r<=125). */
  stomataCoords: readonly { x: number; y: number }[];
  cellCoords: readonly { x: number; y: number }[];
}

export interface StomataDataset {
  fieldRadiusMm: number;
  fieldAreaMm2: number;
  peels: Readonly<Record<PeelId, PeelData>>;
}

export function fieldAreaFromRadius(radiusMm: number): number {
  return roundTo(Math.PI * radiusMm * radiusMm, 3);
}

export function stomatalIndexFor(stomata: number, epidermalCells: number): number {
  const total = stomata + epidermalCells;
  if (!Number.isFinite(total) || total <= 0) return 0;
  return roundTo((stomata / total) * 100, 1);
}

export function stomatalFrequencyFor(stomata: number, areaMm2: number): number {
  if (!Number.isFinite(areaMm2) || areaMm2 <= 0) return 0;
  return roundTo(stomata / areaMm2, 1);
}

function generateFieldPoints(
  rng: () => number,
  count: number,
  layout: 'grid' | 'scatter',
  radiusLimit = 112,
): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  if (layout === 'grid') {
    const cols = 6;
    const rows = 5;
    const candidates: { x: number; y: number }[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const x = 68 + c * 36 + (rng() * 8 - 4);
        const y = 76 + r * 42 + (rng() * 8 - 4);
        if (Math.hypot(x - 160, y - 160) <= radiusLimit) candidates.push({ x: roundTo(x, 1), y: roundTo(y, 1) });
      }
    }
    for (let i = candidates.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    return candidates.slice(0, count);
  }

  let attempts = 0;
  while (pts.length < count && attempts < 500) {
    attempts += 1;
    const angle = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * radiusLimit;
    const x = roundTo(160 + Math.cos(angle) * dist, 1);
    const y = roundTo(160 + Math.sin(angle) * dist, 1);
    if (pts.every((p) => Math.hypot(p.x - x, p.y - y) >= 34)) {
      pts.push({ x, y });
    }
  }
  while (pts.length < count) {
    const idx = pts.length;
    const angle = (idx * 2.39996) % (Math.PI * 2);
    const dist = 28 + (idx % 4) * 20;
    pts.push({ x: roundTo(160 + Math.cos(angle) * dist, 1), y: roundTo(160 + Math.sin(angle) * dist, 1) });
  }
  return pts;
}

export function generateStomataDataset(seed: number, mode: ExamMode): StomataDataset {
  const rng = mulberry32(mode === 'exam' ? ((seed ^ 0x5703a7a1) >>> 0) : 20270102);
  const fieldRadiusMm = mode === 'exam' ? pickOne(rng, [0.2, 0.22, 0.25, 0.28]) : 0.25;
  const fieldAreaMm2 = fieldAreaFromRadius(fieldRadiusMm);

  const counts: Record<PeelId, [number, number]> =
    mode === 'exam'
      ? {
          'dicot-lower': [randomInt(rng, 8, 12), randomInt(rng, 22, 28)],
          'dicot-upper': [randomInt(rng, 1, 3), randomInt(rng, 24, 30)],
          'monocot-lower': [randomInt(rng, 6, 9), randomInt(rng, 22, 28)],
          'monocot-upper': [randomInt(rng, 5, 8), randomInt(rng, 22, 28)],
        }
      : {
          'dicot-lower': [10, 24],
          'dicot-upper': [2, 26],
          'monocot-lower': [7, 24],
          'monocot-upper': [6, 25],
        };

  const makePeel = (
    id: PeelId,
    label: string,
    leafType: 'dicot' | 'monocot',
    surface: 'lower' | 'upper',
  ): PeelData => {
    const [stomata, epidermalCells] = counts[id];
    const layout = leafType === 'monocot' ? 'grid' : 'scatter';
    const stomataCoords = generateFieldPoints(rng, stomata, layout, 108);
    const cellCoords = generateFieldPoints(rng, Math.min(18, epidermalCells), layout, 118);
    return {
      id,
      label,
      leafType,
      surface,
      stomata,
      epidermalCells,
      stomataCoords,
      cellCoords,
    };
  };

  return {
    fieldRadiusMm,
    fieldAreaMm2,
    peels: {
      'dicot-lower': makePeel('dicot-lower', 'Dicot — Lower (Hibiscus)', 'dicot', 'lower'),
      'dicot-upper': makePeel('dicot-upper', 'Dicot — Upper (Hibiscus)', 'dicot', 'upper'),
      'monocot-lower': makePeel('monocot-lower', 'Monocot — Lower (Grass)', 'monocot', 'lower'),
      'monocot-upper': makePeel('monocot-upper', 'Monocot — Upper (Grass)', 'monocot', 'upper'),
    },
  };
}

/* ------------------------------- Viva pool -------------------------------- */

export const STOMATA_VIVA_POOL: readonly BotanyVivaPrompt[] = [
  {
    id: 'sto-v1',
    question: 'How do the guard cells of a dicot leaf differ in shape from those of a monocot (grass) leaf?',
    options: [
      'Dicot: bean/kidney-shaped; Monocot: dumbbell-shaped',
      'Dicot: square; Monocot: triangular',
      'Both always have star-shaped guard cells',
      'Monocot leaves have no guard cells at all',
    ],
    correctIndex: 0,
    explanation: 'Dicot guard cells are bean/kidney-shaped with thick inner walls, whereas monocot grasses have dumbbell-shaped guard cells flanked by subsidiary cells.',
  },
  {
    id: 'sto-v2',
    question: 'Why are stomata usually far more numerous on the lower surface of a dorsiventral dicot leaf?',
    options: [
      'To reduce excessive water loss by direct sunlight and wind (transpiration)',
      'Because oxygen cannot diffuse from the upper surface',
      'To hide chloroplasts from insects',
      'Because the upper epidermis has no cells',
    ],
    correctIndex: 0,
    explanation: 'A hypostomatic lower surface stays cooler and shaded, lowering water loss while permitting CO₂ uptake.',
    workedConclusionTags: ['hypostomatic'],
  },
  {
    id: 'sto-v3',
    question: 'Which formula gives the Stomatal Index (SI) in percentage?',
    options: [
      '[S / (S + E)] × 100',
      '[E / (S + E)] × 100',
      '(S × E) / 100',
      '(S / πr²) × 100',
    ],
    correctIndex: 0,
    explanation: 'SI = [S / (S + E)] × 100 normalises stomatal count against epidermal cell density, making it independent of leaf expansion.',
  },
  {
    id: 'sto-v4',
    question: 'What term describes a monocot leaf with stomata roughly equal on both upper and lower surfaces?',
    options: ['Amphistomatic', 'Hypostomatic', 'Astomatic', 'Epistomatic'],
    correctIndex: 0,
    explanation: 'Isobilateral monocot leaves receive similar light on both surfaces and are typically amphistomatic.',
  },
] as const;

export function pickStomataViva(seed: number, mode: ExamMode): BotanyVivaPrompt {
  return pickGuardedBotanyViva(
    STOMATA_VIVA_POOL,
    seed,
    mode,
    mode === 'exam' ? ['hypostomatic'] : [],
    'sto-v1',
  );
}

/* ----------------------------- Grading & meta ----------------------------- */

export interface PeelEntryInput {
  peelId: PeelId;
  areaMm2: number | null;
  siPct: number | null;
}

export interface StomataGradeInput {
  dataset: StomataDataset;
  inspectedPeels: readonly PeelId[];
  entries: readonly PeelEntryInput[];
  vivaSelectedIndex: number | null;
  vivaPrompt: BotanyVivaPrompt;
}

export function gradeStomataAttempt(input: StomataGradeInput): BotanyGradeResult {
  const uniquePeels = new Set(input.inspectedPeels);
  const areaAccurate = input.entries.filter(
    (entry) => entry.areaMm2 !== null && withinTolerance(entry.areaMm2, input.dataset.fieldAreaMm2, 0.015),
  ).length;
  const siAccurate = input.entries.filter((entry) => {
    const peel = input.dataset.peels[entry.peelId];
    const target = stomatalIndexFor(peel.stomata, peel.epidermalCells);
    return entry.siPct !== null && withinTolerance(entry.siPct, target, 2.5);
  }).length;

  const vivaCorrect =
    input.vivaSelectedIndex !== null && input.vivaSelectedIndex === input.vivaPrompt.correctIndex;

  const checks: readonly BotanyReadinessCheck[] = [
    {
      id: 'peels',
      label: 'All 4 epidermal peels inspected',
      passed: uniquePeels.size === 4,
      detail: `${uniquePeels.size}/4 peels mounted & viewed.`,
    },
    {
      id: 'area',
      label: 'Microscope field area (πr²) accurate',
      passed: areaAccurate >= 1,
      detail: `${areaAccurate} row(s) matched πr² = ${input.dataset.fieldAreaMm2.toFixed(3)} mm² (±0.015).`,
    },
    {
      id: 'index',
      label: 'Stomatal index accurate for lower & upper surfaces',
      passed: siAccurate >= 2,
      detail: `${siAccurate}/4 peels matched SI = [S/(S+E)] × 100 (±2.5%).`,
    },
    {
      id: 'viva',
      label: 'Quick Viva answered',
      passed: vivaCorrect,
      detail: vivaCorrect ? 'Correct viva answer.' : 'Review the viva explanation below.',
    },
  ];

  return buildBotanyGrade(BOT_10_ID, checks, {
    fieldRadiusMm: input.dataset.fieldRadiusMm,
    fieldAreaMm2: input.dataset.fieldAreaMm2,
    dicotLowerSI: stomatalIndexFor(
      input.dataset.peels['dicot-lower'].stomata,
      input.dataset.peels['dicot-lower'].epidermalCells,
    ),
    dicotUpperSI: stomatalIndexFor(
      input.dataset.peels['dicot-upper'].stomata,
      input.dataset.peels['dicot-upper'].epidermalCells,
    ),
  });
}

/* ----------------------------- Coach & Watch How -------------------------- */

export const STOMATA_COACH_STEPS: readonly CoachStep[] = [
  createBotanyCoachStep(
    'sto-peel',
    'sto-peel-tabs',
    'Switch through all 4 peels (*Dicot Lower/Upper* & *Monocot Lower/Upper*) and compare guard cells!',
    'Dicot = bean-shaped guard cells; Monocot = dumbbell-shaped guard cells.',
  ),
  createBotanyCoachStep(
    'sto-count',
    'sto-eyepiece',
    'Tap stomata directly inside the field to mark them, then note the *S* and *E* cell counts.',
  ),
  createBotanyCoachStep(
    'sto-calc',
    'sto-form',
    'Compute *Field area = πr²* and *Stomatal index = [S / (S + E)] × 100*, then save each peel row.',
  ),
  createBotanyCoachStep(
    'sto-submit',
    'sto-submit-btn',
    'Answer the Quick Viva and press *Submit Attempt* to check your Botany readiness.',
  ),
];

export interface StomataDemoFrame {
  activePeel: PeelId;
  caption: string;
}

export const STOMATA_DEMO_FRAMES: readonly StomataDemoFrame[] = [
  {
    activePeel: 'dicot-lower',
    caption: 'Dicot lower peel (Hibiscus): many bean-shaped stomata amid wavy epidermal cells.',
  },
  {
    activePeel: 'dicot-upper',
    caption: 'Dicot upper peel: very few stomata — hypostomatic adaptation reduces water loss.',
  },
  {
    activePeel: 'monocot-lower',
    caption: 'Monocot lower peel (grass): neat parallel cells with dumbbell-shaped guard cells.',
  },
  {
    activePeel: 'monocot-upper',
    caption: 'Monocot upper peel: similar stomatal density — typical amphistomatic grass leaf.',
  },
];
