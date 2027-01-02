/**
 * bot-06 Family Solanaceae — pure engine (MIT License).
 *
 * Deterministic dissection, whorl-diagram state, character checks, floral formula builder,
 * day-one guarded viva pool and 4-checkpoint Botany practice readiness grading.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { ExamMode } from '@/types';
import { mulberry32, pickOne } from '@/utils/seededRandom';
import {
  BOTANY_PALETTE,
  BOT_06_ID,
  buildBotanyGrade,
  createBotanyCoachStep,
  pickGuardedBotanyViva,
  type BotanyGradeResult,
  type BotanyReadinessCheck,
  type BotanyVivaPrompt,
} from './shared';

export type WhorlId = 'axis' | 'calyx' | 'corolla' | 'androecium' | 'gynoecium';

export const WHORL_ORDER: readonly WhorlId[] = [
  'axis',
  'calyx',
  'corolla',
  'androecium',
  'gynoecium',
] as const;

export const WHORL_LABELS: Readonly<Record<WhorlId, string>> = {
  axis: 'Mother axis',
  calyx: 'Calyx (K)',
  corolla: 'Corolla (C)',
  androecium: 'Androecium (A)',
  gynoecium: 'Gynoecium (G)',
};

export interface SolanaceaeSpecimen {
  id: string;
  name: string;
  commonName: string;
  corollaShape: 'rotate' | 'funnel' | 'tubular-funnel';
  aestivation: 'valvate' | 'twisted';
  fruit: 'berry' | 'capsule';
  petalHex: string;
  petalLabel: string;
  symmetry: 'actinomorphic' | 'slightly zygomorphic';
  economicNote: string;
}

export const SOLANACEAE_SPECIMENS: readonly SolanaceaeSpecimen[] = [
  {
    id: 'solanum-nigrum',
    name: 'Solanum nigrum',
    commonName: 'Black nightshade (Manathakkali)',
    corollaShape: 'rotate',
    aestivation: 'valvate',
    fruit: 'berry',
    petalHex: BOTANY_PALETTE.petalCream,
    petalLabel: 'Cream-white rotate petals',
    symmetry: 'actinomorphic',
    economicNote: 'Leaves and berries used traditionally; typical Solanaceae berry fruit.',
  },
  {
    id: 'datura-metel',
    name: 'Datura metel',
    commonName: 'Thorn apple (Ummam)',
    corollaShape: 'funnel',
    aestivation: 'twisted',
    fruit: 'capsule',
    petalHex: BOTANY_PALETTE.petalGold,
    petalLabel: 'Golden-cream funnel petals',
    symmetry: 'actinomorphic',
    economicNote: 'Source of tropane alkaloids (atropine/hyoscine); spiny capsule fruit.',
  },
  {
    id: 'petunia',
    name: 'Petunia hybrida',
    commonName: 'Garden petunia',
    corollaShape: 'funnel',
    aestivation: 'twisted',
    fruit: 'capsule',
    petalHex: BOTANY_PALETTE.petalRose,
    petalLabel: 'Warm rose-coral funnel petals',
    symmetry: 'slightly zygomorphic',
    economicNote: 'Ornamental herb showing solitary axillary flowers and capsule fruit.',
  },
  {
    id: 'nicotiana-tabacum',
    name: 'Nicotiana tabacum',
    commonName: 'Tobacco plant',
    corollaShape: 'tubular-funnel',
    aestivation: 'valvate',
    fruit: 'capsule',
    petalHex: BOTANY_PALETTE.petalPeach,
    petalLabel: 'Soft peach tubular-funnel petals',
    symmetry: 'actinomorphic',
    economicNote: 'Contains alkaloid nicotine; bilocular capsule with many tiny seeds.',
  },
] as const;

export function generateSolanaceaeSpecimen(seed: number, mode: ExamMode): SolanaceaeSpecimen {
  if (mode !== 'exam') return SOLANACEAE_SPECIMENS[0] as SolanaceaeSpecimen;
  const rng = mulberry32((seed ^ 0x501a4ac3) >>> 0);
  return pickOne(rng, SOLANACEAE_SPECIMENS);
}

/* ------------------------- Character configuration ------------------------ */

export interface CharacterChoiceSpec {
  id: string;
  label: string;
  options: readonly { value: string; label: string }[];
  correctValue: string;
}

export const SOLANACEAE_CHARACTER_SPECS: readonly CharacterChoiceSpec[] = [
  {
    id: 'calyxFusion',
    label: 'Calyx (sepals)',
    options: [
      { value: 'polysepalous', label: '5 free (polysepalous)' },
      { value: 'gamosepalous', label: '5 united, valvate (gamosepalous)' },
      { value: 'four-free', label: '4 free in two pairs' },
    ],
    correctValue: 'gamosepalous',
  },
  {
    id: 'corollaFusion',
    label: 'Corolla (petals)',
    options: [
      { value: 'polypetalous', label: '5 free (polypetalous)' },
      { value: 'gamopetalous', label: '5 united (gamopetalous)' },
      { value: 'three-united', label: '3 united, labiate' },
    ],
    correctValue: 'gamopetalous',
  },
  {
    id: 'stamenAttachment',
    label: 'Androecium (stamens)',
    options: [
      { value: 'free-opposite', label: '5 free, opposite petals' },
      { value: 'epipetalous', label: '5 epipetalous, alternating with petals' },
      { value: 'didynamous', label: '4 didynamous (2 long + 2 short)' },
    ],
    correctValue: 'epipetalous',
  },
  {
    id: 'ovarySeptum',
    label: 'Gynoecium (ovary & septum)',
    options: [
      { value: 'inferior-straight', label: 'Inferior, straight septum' },
      { value: 'superior-oblique', label: 'Superior, bicarpellary, oblique septum' },
      { value: 'monocarpellary', label: 'Monocarpellary, marginal placentation' },
    ],
    correctValue: 'superior-oblique',
  },
] as const;

export type CharacterAnswers = Partial<Record<string, string>>;

export function countCorrectCharacters(answers: CharacterAnswers): number {
  let ok = 0;
  for (const spec of SOLANACEAE_CHARACTER_SPECS) {
    if (answers[spec.id] === spec.correctValue) ok += 1;
  }
  return ok;
}

/* ------------------------- Floral formula builder ------------------------- */

export interface FormulaToken {
  id: string;
  label: string;
  ariaLabel: string;
}

export const FORMULA_TOKEN_PALETTE: readonly FormulaToken[] = [
  { id: 'actino', label: '⊕', ariaLabel: 'Actinomorphic' },
  { id: 'zygo', label: '%', ariaLabel: 'Zygomorphic' },
  { id: 'bisex', label: '⚥', ariaLabel: 'Bisexual' },
  { id: 'k5', label: 'K5', ariaLabel: 'Five free sepals' },
  { id: 'k5u', label: 'K(5)', ariaLabel: 'Five united sepals' },
  { id: 'c5', label: 'C5', ariaLabel: 'Five free petals' },
  { id: 'c5u', label: 'C(5)', ariaLabel: 'Five united petals' },
  { id: 'a5', label: 'A5', ariaLabel: 'Five stamens' },
  { id: 'epipetalous', label: 'C⌒A', ariaLabel: 'Epipetalous arc between corolla and androecium' },
  { id: 'g2sup', label: 'G̲(2)', ariaLabel: 'Bicarpellary syncarpous superior ovary' },
  { id: 'g2inf', label: 'G̅(2)', ariaLabel: 'Bicarpellary syncarpous inferior ovary' },
] as const;

/** Canonical formula tokens (order-checked for core sequence; C⌒A accepted after C(5) or A5). */
export const CANONICAL_FORMULA_CORE: readonly string[] = [
  'actino',
  'bisex',
  'k5u',
  'c5u',
  'a5',
  'g2sup',
];

export function formatFormulaFromTokens(tokenIds: readonly string[]): string {
  const byId = new Map(FORMULA_TOKEN_PALETTE.map((token) => [token.id, token.label]));
  return tokenIds.map((id) => byId.get(id) ?? id).join(' ');
}

export function isSolanaceaeFormulaCorrect(tokenIds: readonly string[]): {
  ok: boolean;
  reason: string;
} {
  if (tokenIds.length === 0) {
    return { ok: false, reason: 'Pick the floral-formula chips to build the formula.' };
  }
  const hasArc = tokenIds.includes('epipetalous');
  const core = tokenIds.filter((id) => id !== 'epipetalous');
  if (core.length !== CANONICAL_FORMULA_CORE.length) {
    return {
      ok: false,
      reason: 'Check that all six floral terms are included once (symmetry, sex, K, C, A, G).',
    };
  }
  for (let i = 0; i < CANONICAL_FORMULA_CORE.length; i += 1) {
    if (core[i] !== CANONICAL_FORMULA_CORE[i]) {
      return {
        ok: false,
        reason: 'Re-check the fusion brackets, symmetry symbol, or superior/inferior ovary mark.',
      };
    }
  }
  if (!hasArc) {
    return {
      ok: false,
      reason: 'Include the C⌒A arc to show that the five stamens are epipetalous.',
    };
  }
  return {
    ok: true,
    reason: 'Formula matches ⊕ ⚥ K(5) C(5) A5 G̲(2) with epipetalous stamens (C⌒A).',
  };
}

/* ------------------------------- Viva pool -------------------------------- */

export const SOLANACEAE_VIVA_POOL: readonly BotanyVivaPrompt[] = [
  {
    id: 'sol-v1',
    question: 'What is the diagnostic ovary orientation seen in the floral diagram of Solanaceae?',
    options: [
      'Bicarpellary syncarpous ovary with an obliquely placed septum',
      'Monocarpellary ovary with marginal placentation',
      'Pentacarpellary apocarpous ovary with basal placentation',
      'Inferior unilocular ovary with free-central placentation',
    ],
    correctIndex: 0,
    explanation: 'The septum in Solanaceae is tilted obliquely to the mother axis, with a swollen axile placenta bearing many ovules.',
  },
  {
    id: 'sol-v2',
    question: 'Why is an arc drawn linking C and A in the floral formula of Solanaceae?',
    options: [
      'To show stamens are fused to each other into a tube',
      'To show stamens are epipetalous (attached to the corolla petals)',
      'To show sepals and petals form a perianth',
      'To show the ovary is inferior',
    ],
    correctIndex: 1,
    explanation: 'An arc connecting C(5) and A5 indicates epipetalous stamens — filaments adnate to the corolla tube.',
  },
  {
    id: 'sol-v3',
    question: 'Which feature makes the gynoecium of Solanaceae appear tetralocular in some members?',
    options: [
      'A false septum (replum-like partition) dividing each locule',
      'Presence of four free carpels',
      'Absence of placenta',
      'Double calyx tube',
    ],
    correctIndex: 0,
    explanation: 'Although bicarpellary and bilocular, a false septum makes the ovary appear four-chambered in members such as Datura.',
    workedConclusionTags: ['datura-metel'],
  },
  {
    id: 'sol-v4',
    question: 'Which fruit type is produced by Solanum nigrum and Lycopersicon (tomato)?',
    options: ['Berry', 'Capsule', 'Legume', 'Caryopsis'],
    correctIndex: 0,
    explanation: 'Solanum and Lycopersicon form fleshy berries, whereas Datura and Nicotiana produce dry capsules.',
    workedConclusionTags: ['solanum-nigrum'],
  },
  {
    id: 'sol-v5',
    question: 'Where is the mother axis symbol placed when drawing a standard floral diagram?',
    options: [
      'At the bottom (anterior side)',
      'At the top (posterior side)',
      'Inside the ovary locule',
      'To the right side of the calyx',
    ],
    correctIndex: 1,
    explanation: 'By convention the mother axis dot sits at the top (posterior), and the odd sepal faces it.',
  },
] as const;

export function pickSolanaceaeViva(
  seed: number,
  mode: ExamMode,
  specimen: SolanaceaeSpecimen,
): BotanyVivaPrompt {
  return pickGuardedBotanyViva(
    SOLANACEAE_VIVA_POOL,
    seed,
    mode,
    [specimen.id],
    'sol-v1',
  );
}

/* ----------------------------- Grading & meta ----------------------------- */

export interface SolanaceaeGradeInput {
  specimen: SolanaceaeSpecimen;
  placedWhorls: readonly WhorlId[];
  characters: CharacterAnswers;
  savedRowsCount: number;
  formulaTokens: readonly string[];
  vivaSelectedIndex: number | null;
  vivaPrompt: BotanyVivaPrompt;
}

export function gradeSolanaceaeAttempt(input: SolanaceaeGradeInput): BotanyGradeResult {
  const allWhorlsPlaced = WHORL_ORDER.every((id) => input.placedWhorls.includes(id));
  const correctChars = countCorrectCharacters(input.characters);
  const formulaCheck = isSolanaceaeFormulaCorrect(input.formulaTokens);
  const vivaCorrect =
    input.vivaSelectedIndex !== null && input.vivaSelectedIndex === input.vivaPrompt.correctIndex;

  const checks: readonly BotanyReadinessCheck[] = [
    {
      id: 'whorls',
      label: 'Floral whorls dissected & diagram built',
      passed: allWhorlsPlaced && correctChars === SOLANACEAE_CHARACTER_SPECS.length,
      detail: `${input.placedWhorls.length}/${WHORL_ORDER.length} whorls placed · ${correctChars}/${SOLANACEAE_CHARACTER_SPECS.length} characters accurate`,
    },
    {
      id: 'observations',
      label: 'Character observations logged',
      passed: input.savedRowsCount >= 1,
      detail: input.savedRowsCount >= 1 ? `${input.savedRowsCount} observation row(s) saved` : 'Save at least one row to the Observations table.',
    },
    {
      id: 'formula',
      label: 'Floral formula assembled',
      passed: formulaCheck.ok,
      detail: formulaCheck.reason,
    },
    {
      id: 'viva',
      label: 'Quick Viva answered',
      passed: vivaCorrect,
      detail: vivaCorrect ? 'Correct viva answer.' : 'Review the viva explanation below.',
    },
  ];

  return buildBotanyGrade(BOT_06_ID, checks, {
    specimenName: input.specimen.name,
    canonicalFormula: '⊕ ⚥ K(5) C(5) A5 G̲(2) (C⌒A epipetalous)',
    fruitType: input.specimen.fruit,
    submittedFormula: formatFormulaFromTokens(input.formulaTokens) || '—',
  });
}

/* ----------------------------- Coach & Watch How -------------------------- */

export const SOLANACEAE_COACH_STEPS: readonly CoachStep[] = [
  createBotanyCoachStep(
    'sol-axis',
    'sol-diagram-svg',
    'Tap *Mother axis* first to mark the posterior top dot of the floral diagram.',
    'Every floral diagram anchors the odd sepal against the mother axis at the top.',
  ),
  createBotanyCoachStep(
    'sol-whorls',
    'sol-whorl-tray',
    'Add the remaining four whorls outside-in: *Calyx → Corolla → Androecium → Gynoecium*.',
    'Check how the stamens sit between petals and the ovary septum leans obliquely.',
  ),
  createBotanyCoachStep(
    'sol-chars',
    'sol-char-panel',
    'Pick the matching floral characters for *K, C, A and G* — watch the diagram update live!',
    'Gamosepalous = fused arcs on calyx; epipetalous = filaments tied to petals; oblique septum = tilted ovary line.',
  ),
  createBotanyCoachStep(
    'sol-save',
    'sol-log-btn',
    'Click *Save observations* so your whorl table lands in the Observations sheet.',
  ),
  createBotanyCoachStep(
    'sol-formula',
    'sol-formula-panel',
    'Build the floral formula using the chips: *⊕ ⚥ K(5) C(5) A5 G̲(2)* plus the *C⌒A* arc.',
  ),
  createBotanyCoachStep(
    'sol-submit',
    'sol-submit-btn',
    'Answer the Quick Viva and hit *Submit Attempt* to check your Botany readiness.',
  ),
];

export interface SolanaceaeDemoFrame {
  placedWhorls: readonly WhorlId[];
  characters: CharacterAnswers;
  formulaTokens: readonly string[];
  caption: string;
}

export const SOLANACEAE_DEMO_FRAMES: readonly SolanaceaeDemoFrame[] = [
  {
    placedWhorls: ['axis'],
    characters: {},
    formulaTokens: [],
    caption: 'Start by placing the mother axis dot at the posterior top edge.',
  },
  {
    placedWhorls: ['axis', 'calyx'],
    characters: { calyxFusion: 'gamosepalous' },
    formulaTokens: ['actino', 'bisex', 'k5u'],
    caption: 'Add the calyx whorl: 5 united valvate sepals K(5), odd sepal posterior.',
  },
  {
    placedWhorls: ['axis', 'calyx', 'corolla'],
    characters: { calyxFusion: 'gamosepalous', corollaFusion: 'gamopetalous' },
    formulaTokens: ['actino', 'bisex', 'k5u', 'c5u'],
    caption: 'Add the corolla whorl: 5 united petals C(5) alternating with the sepals.',
  },
  {
    placedWhorls: ['axis', 'calyx', 'corolla', 'androecium'],
    characters: {
      calyxFusion: 'gamosepalous',
      corollaFusion: 'gamopetalous',
      stamenAttachment: 'epipetalous',
    },
    formulaTokens: ['actino', 'bisex', 'k5u', 'c5u', 'a5', 'epipetalous'],
    caption: 'Place 5 epipetalous stamens A5 alternating with petals, linked by the C⌒A arc.',
  },
  {
    placedWhorls: WHORL_ORDER,
    characters: {
      calyxFusion: 'gamosepalous',
      corollaFusion: 'gamopetalous',
      stamenAttachment: 'epipetalous',
      ovarySeptum: 'superior-oblique',
    },
    formulaTokens: [...CANONICAL_FORMULA_CORE, 'epipetalous'],
    caption: 'Finish with the bicarpellary syncarpous superior ovary G̲(2), oblique septum and swollen axile placenta.',
  },
];
