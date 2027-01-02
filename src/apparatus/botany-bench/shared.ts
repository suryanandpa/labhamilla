/**
 * Shared Botany Bench helpers (MIT License).
 *
 * Pure, deterministic, DOM-free helpers reused across bot-06..bot-10:
 * - Honest 4-checkpoint Botany Practice Readiness rubric (marks: null in catalog — never invented DHSE sub-marks).
 * - Warm + botany SVG palette constants (strictly zero-blue).
 * - Day-one Exam Test viva worked-conclusion guard.
 */
import type { CoachCopy, CoachStep } from '@/components/mascot/coachEngine';
import type { ExamMode, ReadingValue } from '@/types';
import type { RubricBreakdown, RubricItemSpec } from '@/types/rubric';
import { gradeAttempt } from '@/utils/rubricGrader';
import { mulberry32, pickOne } from '@/utils/seededRandom';

export const BOT_06_ID = 'bot-06-solanaceae-taxonomy';
export const BOT_07_ID = 'bot-07-pigment-chromatography';
export const BOT_08_ID = 'bot-08-hydrilla-photosynthesis';
export const BOT_09_ID = 'bot-09-yeast-fermentation';
export const BOT_10_ID = 'bot-10-stomata-distribution';

/** Shared warm + botany palette — every hex satisfies !(b > r && b > g). */
export const BOTANY_PALETTE = {
  ink: '#1A1412',
  cream: '#FFF8F0',
  card: '#FFFFFF',
  sand: '#F3E8DC',
  elevated: '#FFF4E6',
  matSage: '#E9EFE6',
  leaf: '#42933A',
  leafLight: '#69B05F',
  leafDark: '#2E6F2B',
  leafSoft: '#E5F2E3',
  sepal: '#4E9A46',
  sepalDark: '#357431',
  petalCream: '#FFF5E8',
  petalGold: '#FFD86B',
  petalRose: '#E3735E',
  petalPeach: '#F7C6B2',
  anther: '#E09F1F',
  antherDeep: '#B87809',
  filament: '#C9A97C',
  ovary: '#73AC5E',
  ovarySoft: '#DCECD4',
  ovule: '#FFF6E5',
  carotene: '#E67E22',
  xanthophyll: '#E8C52E',
  chlorophyllA: '#2D7D53',
  chlorophyllB: '#7AB648',
  solvent: '#F4E9D4',
  solventLine: '#C9A97C',
  glassFill: '#FAF6EF',
  glassBorder: '#8B735A',
  cork: '#B8864B',
  corkDeep: '#8A5F31',
  ruler: '#EFDCC0',
  rulerEdge: '#9C7B52',
  water: '#E6EEE2',
  waterDeep: '#CDD9C8',
  flameOuter: '#F3722C',
  flameInner: '#FFD83B',
  wood: '#C8A377',
  woodDeep: '#946C42',
  alert: '#D6302C',
  alertSoft: '#FDE8E6',
  mango: '#FFD83B',
  accent: '#FFA559',
} as const;

export function listBotanyPaletteHexes(): string[] {
  return Object.values(BOTANY_PALETTE);
}

/** Honest Botany practice-readiness note (matches bot-01..05 wording). */
export const BOTANY_BENCH_RUBRIC_NOTE =
  'Not DHSE marks — internal Botany sub-marks are pending official circular verification. Scored as 4 practice readiness checkpoints (1 pt each).';

export const BOTANY_BENCH_RUBRIC_BY_LAB: Readonly<Record<string, readonly RubricItemSpec[]>> = {
  [BOT_06_ID]: [
    { id: 'whorls', label: 'Practice: Floral whorls dissected & diagram configured', maxMarks: 1 },
    { id: 'observations', label: 'Practice: Character observations saved to table', maxMarks: 1 },
    { id: 'formula', label: 'Practice: Floral formula assembled correctly', maxMarks: 1 },
    { id: 'viva', label: 'Practice: Quick Viva answered', maxMarks: 1 },
  ],
  [BOT_07_ID]: [
    { id: 'setup', label: 'Practice: Baseline, spotting & solvent level set cleanly', maxMarks: 1 },
    { id: 'run', label: 'Practice: Chromatogram developed & solvent front marked', maxMarks: 1 },
    { id: 'rf', label: 'Practice: Pigment rows & Rf values calculated accurately', maxMarks: 1 },
    { id: 'viva', label: 'Practice: Quick Viva answered', maxMarks: 1 },
  ],
  [BOT_08_ID]: [
    { id: 'setup', label: 'Practice: NaHCO₃, Hydrilla funnel & lamp aligned', maxMarks: 1 },
    { id: 'trials', label: 'Practice: Bubble counts recorded at 3+ lamp distances', maxMarks: 1 },
    { id: 'splinter', label: 'Practice: Glowing splinter oxygen test performed', maxMarks: 1 },
    { id: 'viva', label: 'Practice: Quick Viva answered', maxMarks: 1 },
  ],
  [BOT_09_ID]: [
    { id: 'setup', label: 'Practice: Glucose, yeast & lime-water delivery tube fitted', maxMarks: 1 },
    { id: 'temps', label: 'Practice: Fermentation compared at all 3 temperatures', maxMarks: 1 },
    { id: 'lime', label: 'Practice: Milky & excess-CO₂ lime-water changes observed', maxMarks: 1 },
    { id: 'viva', label: 'Practice: Quick Viva answered', maxMarks: 1 },
  ],
  [BOT_10_ID]: [
    { id: 'peels', label: 'Practice: All 4 epidermal peels inspected & counted', maxMarks: 1 },
    { id: 'area', label: 'Practice: Field area (πr²) computed accurately', maxMarks: 1 },
    { id: 'index', label: 'Practice: Stomatal index calculated for lower & upper surfaces', maxMarks: 1 },
    { id: 'viva', label: 'Practice: Quick Viva answered', maxMarks: 1 },
  ],
};

export interface BotanyReadinessCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface BotanyGradeResult {
  breakdown: RubricBreakdown;
  readiness: readonly BotanyReadinessCheck[];
  notes: string[];
  meta: Record<string, ReadingValue>;
}

/** Shared finite 4-checkpoint grader using the repo's rubricGrader (zero NaN%, zero 0/0). */
export function buildBotanyGrade(
  labId: string,
  checks: readonly BotanyReadinessCheck[],
  extraMeta: Record<string, ReadingValue> = {},
): BotanyGradeResult {
  const spec = BOTANY_BENCH_RUBRIC_BY_LAB[labId] ?? BOTANY_BENCH_RUBRIC_BY_LAB[BOT_06_ID];
  const earned: Record<string, number> = {};
  const feedback: Record<string, string> = {};
  for (const check of checks) {
    earned[check.id] = check.passed ? 1 : 0;
    feedback[check.id] = check.detail;
  }
  const baseBreakdown = gradeAttempt({ rubric: spec, earned, feedback });
  const breakdown: RubricBreakdown = {
    ...baseBreakdown,
    summary: `${baseBreakdown.summary} (${BOTANY_BENCH_RUBRIC_NOTE})`,
  };
  const passedCount = checks.filter((check) => check.passed).length;
  const notes = [`practice-readiness-items:${passedCount}/${checks.length}`];
  return {
    breakdown,
    readiness: checks,
    notes,
    meta: {
      practiceReadiness: `${passedCount}/${checks.length}`,
      ...extraMeta,
    },
  };
}

export interface BotanyVivaPrompt {
  id: string;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
  /** Optional collision tags — skipped in Exam Test when matching the seeded unknown. */
  workedConclusionTags?: readonly string[];
}

/**
 * Deterministic Exam-safe viva picker.
 * In Guided Practice / Watch How, picks the full pool deterministically (or guidedIndex).
 * In Exam Test, excludes any prompt whose workedConclusionTags collide with activeTags.
 */
export function pickGuardedBotanyViva(
  pool: readonly BotanyVivaPrompt[],
  seed: number,
  mode: ExamMode,
  activeTags: readonly string[],
  guidedId?: string,
): BotanyVivaPrompt {
  if (mode !== 'exam') {
    if (guidedId) {
      const found = pool.find((item) => item.id === guidedId);
      if (found) return found;
    }
    return pool[0] as BotanyVivaPrompt;
  }
  const blocked = new Set(activeTags.map((tag) => tag.toLowerCase()));
  const eligible = pool.filter((prompt) => {
    const tags = prompt.workedConclusionTags ?? [];
    return !tags.some((tag) => blocked.has(tag.toLowerCase()));
  });
  const safePool = eligible.length > 0 ? eligible : pool.filter((item) => !(item.workedConclusionTags?.length));
  const finalPool = safePool.length > 0 ? safePool : pool;
  const rng = mulberry32((seed ^ 0x51a7b07a) >>> 0);
  return pickOne(rng, finalPool);
}

/** Neutral English/Chayakada coach text helper for shared steps. */
export function createBotanyCoachStep(
  id: string,
  targetId: string,
  text: string,
  clue?: string,
  completion: CoachStep['completion'] = { type: 'manual' },
): CoachStep {
  return {
    id,
    targetId,
    text: {
      classroom: text,
      chayakada: text,
      unfiltered: text,
    },
    ...(clue
      ? {
          clue: {
            classroom: clue,
            chayakada: clue,
            unfiltered: clue,
          },
        }
      : {}),
    completion,
  };
}

export function coachText(copy: CoachCopy | undefined): string {
  if (!copy) return '';
  return typeof copy === 'string' ? copy : copy.chayakada;
}

export function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function withinTolerance(student: number, target: number, tolerance: number): boolean {
  if (!Number.isFinite(student) || !Number.isFinite(target) || !Number.isFinite(tolerance)) {
    return false;
  }
  return Math.abs(student - target) <= tolerance + 1e-9;
}

export function parseFiniteNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  const match = cleaned.match(/^[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/);
  if (!match) return null;
  const value = Number(match[0]);
  return Number.isFinite(value) ? value : null;
}
