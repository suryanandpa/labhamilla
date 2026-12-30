/**
 * Pure baby-steps coach engine (TASK-002A shared plumbing).
 *
 * Any apparatus declares a linear list of micro-steps (English + Latin-script Manglish,
 * 3-tier Roast Dial copy), an optional targetId to highlight, clue escalation, common-mistake
 * feedback hooks, and a completion trigger.
 * The reducer and view helpers are pure so they are unit-tested without React.
 * Exam Test is a strict silent guard: no clues, no target highlights, deadpan LabBuddy only.
 */
import type { BuddyFx, BuddyMood } from '@/components/mascot/LabBuddy';
import type { RoastTier } from '@/data/roastCopy';
import type { ApparatusActionEvent, ExamMode } from '@/types';
import type { SfxName } from '@/utils/sfx';

/** Copy that adapts to the 3-tier Roast Dial, or one fixed plain-English line. */
export type CoachCopy = string | Readonly<Record<RoastTier, string>>;

/** What marks one micro-step complete. */
export type CoachCompletion =
  | { type: 'action'; event: ApparatusActionEvent }
  | { type: 'readings'; count: number }
  | { type: 'manual' };

export interface CoachStep {
  id: string;
  /** Micro-step bubble text. *words* become Mango Gold punch highlights in CoachBar. */
  text: CoachCopy;
  /** Single clue revealed only in Guided Practice. */
  clue?: CoachCopy;
  /** Optional progressive hint ladder (escalates 1 -> clues.length on repeated taps). */
  clues?: readonly CoachCopy[];
  /** Optional roast/feedback lines keyed by common mistake id (never blocks interaction). */
  mistakes?: Readonly<Record<string, CoachCopy>>;
  /** DOM id of the instrument control the apparatus should highlight while this step is active. */
  targetId?: string;
  /** Completion trigger; defaults to manual (Next simply advances). */
  completion?: CoachCompletion;
  /** LabBuddy mood while this step is active (defaults to 'coaching'). */
  mood?: BuddyMood;
  /** Comic FX overlay while this step is active. */
  fx?: BuddyFx;
  /** SFX played when this step completes (defaults to 'ding-sparkle'). */
  sfx?: SfxName;
}

/** Runtime signal that can complete a micro-step. */
export type CoachSignal =
  | { type: 'action'; event: ApparatusActionEvent }
  | { type: 'readings'; count: number }
  | { type: 'manual' };

export type CoachFeedbackTone = 'correct' | 'wrong';

export interface CoachFeedback {
  tone: CoachFeedbackTone;
  /** Optional custom roast/feedback message (e.g. from a common mistake hook). */
  message?: string;
  /** Monotonic number so repeated feedback re-triggers LabBuddy swaps and SFX. */
  nonce: number;
}

export interface CoachState {
  stepIndex: number;
  /** Completion trigger for the current step has fired. */
  stepCompleted: boolean;
  /** Indices of steps whose completion trigger has been satisfied. */
  completedStepIndices: readonly number[];
  clueOpen: boolean;
  /** Escalation depth (0 = closed, 1 = first clue, 2..n = stronger clues). */
  clueLevel: number;
  /** Last triggered mistake id, useful for analytics or tests. */
  lastMistakeId: string | null;
  /** The final step is completed: the walkthrough is finished. */
  done: boolean;
  feedback: CoachFeedback | null;
  /** Increments each time a completion, clue escalation or feedback fires. */
  reactionNonce: number;
}

export type CoachAction =
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'go-to'; index: number; allowSkip?: boolean }
  | { type: 'toggle-clue'; open?: boolean }
  | { type: 'escalate-clue'; maxClues?: number }
  | { type: 'signal'; signal: CoachSignal }
  | { type: 'feedback'; tone: CoachFeedbackTone; message?: string; mistakeId?: string }
  | { type: 'clear-feedback' }
  | { type: 'reset' };

export const DEFAULT_COACH_SFX: SfxName = 'ding-sparkle';
export const DEFAULT_EXAM_COACH_TEXT =
  'Exam Test is running. Lab Buddy stays quiet — no clues, no hints, just your bench.';
export const DEFAULT_DONE_COACH_TEXT = 'All steps done! Submit your attempt when you are ready.';
export const DEFAULT_EMPTY_COACH_TEXT = 'No coaching steps for this bench yet. Explore freely!';

/** Exam Test guard: the coach never offers clues, highlights or reactions during the test. */
export function isCoachSilent(mode: ExamMode): boolean {
  return mode === 'exam';
}

/** Resolves tier-aware copy for the active Roast Dial, falling back to Chayakada then ''. */
export function resolveCoachCopy(copy: CoachCopy | undefined, tier: RoastTier): string {
  if (copy === undefined) return '';
  if (typeof copy === 'string') return copy;
  return copy[tier] ?? copy.chayakada ?? '';
}

/** Full ordered hint ladder for a step (`clues` takes precedence over single `clue`). */
export function getStepClues(step: CoachStep | undefined): readonly CoachCopy[] {
  if (!step) return [];
  if (step.clues && step.clues.length > 0) return step.clues;
  return step.clue ? [step.clue] : [];
}

function clampIndex(index: number, totalSteps: number): number {
  if (totalSteps <= 0) return 0;
  return Math.min(totalSteps - 1, Math.max(0, Math.trunc(index)));
}

export function createCoachState(totalSteps: number): CoachState {
  return {
    stepIndex: 0,
    stepCompleted: false,
    completedStepIndices: [],
    clueOpen: false,
    clueLevel: 0,
    lastMistakeId: null,
    done: totalSteps <= 0,
    feedback: null,
    reactionNonce: 0,
  };
}

/** Looks up the active micro-step for a state; undefined when the list is empty. */
export function getCoachStep(steps: readonly CoachStep[], state: Pick<CoachState, 'stepIndex'>): CoachStep | undefined {
  if (steps.length === 0) return undefined;
  return steps[clampIndex(state.stepIndex, steps.length)];
}

/** Effective completion rule for a step (manual when unspecified). */
export function completionOf(step: CoachStep | undefined): CoachCompletion {
  return step?.completion ?? { type: 'manual' };
}

/**
 * True when a signal satisfies the step's completion trigger.
 * 'readings' completes when the recorded count reaches or passes the threshold.
 */
export function matchesCompletion(step: CoachStep | undefined, signal: CoachSignal): boolean {
  if (!step) return false;
  const rule = completionOf(step);
  if (rule.type !== signal.type) return false;
  if (rule.type === 'action' && signal.type === 'action') return rule.event === signal.event;
  if (rule.type === 'readings' && signal.type === 'readings') return signal.count >= rule.count;
  return rule.type === 'manual';
}

/** Manual steps never block Next; triggered steps unlock Next once complete. */
export function canAdvanceStep(step: CoachStep | undefined, state: Pick<CoachState, 'stepCompleted'>): boolean {
  if (!step) return false;
  return state.stepCompleted || completionOf(step).type === 'manual';
}

function isStepSatisfied(step: CoachStep | undefined, index: number, state: CoachState): boolean {
  if (!step) return false;
  if (completionOf(step).type === 'manual') return true;
  if (index === state.stepIndex && state.stepCompleted) return true;
  return state.completedStepIndices.includes(index);
}

function enterStep(state: CoachState, nextIndex: number, steps?: readonly CoachStep[]): CoachState {
  const alreadyCompleted = state.completedStepIndices.includes(nextIndex);
  const totalSteps = steps?.length ?? 0;
  return {
    stepIndex: nextIndex,
    stepCompleted: alreadyCompleted,
    completedStepIndices: state.completedStepIndices,
    clueOpen: false,
    clueLevel: 0,
    lastMistakeId: null,
    done: totalSteps > 0 && nextIndex >= totalSteps - 1 && alreadyCompleted,
    feedback: null,
    reactionNonce: state.reactionNonce,
  };
}

/**
 * Pure reducer. Pass `steps` (preferred) so triggered steps block premature forward skips,
 * or pass `totalSteps` when only manual progression is needed.
 * In Exam Test every action except 'reset' is ignored (silent guard).
 */
export function reduceCoach(
  state: CoachState,
  action: CoachAction,
  totalOrSteps: number | readonly CoachStep[],
  mode: ExamMode = 'learn',
): CoachState {
  const steps = typeof totalOrSteps === 'number' ? undefined : totalOrSteps;
  const totalSteps = typeof totalOrSteps === 'number' ? totalOrSteps : totalOrSteps.length;

  if (action.type === 'reset') return createCoachState(totalSteps);
  if (isCoachSilent(mode)) return state;

  switch (action.type) {
    case 'next': {
      if (totalSteps <= 0 || state.stepIndex >= totalSteps - 1) return state;
      if (steps) {
        const currentStep = getCoachStep(steps, state);
        if (!isStepSatisfied(currentStep, state.stepIndex, state)) {
          return state;
        }
      }
      return enterStep(state, clampIndex(state.stepIndex + 1, totalSteps), steps);
    }
    case 'back': {
      if (totalSteps <= 0 || state.stepIndex <= 0) return state;
      return enterStep(state, state.stepIndex - 1, steps);
    }
    case 'go-to': {
      if (totalSteps <= 0) return state;
      const nextIndex = clampIndex(action.index, totalSteps);
      // Block forward skips past any incomplete triggered step unless explicitly allowed.
      if (steps && !action.allowSkip && nextIndex > state.stepIndex) {
        for (let i = state.stepIndex; i < nextIndex; i += 1) {
          if (!isStepSatisfied(steps[i], i, state)) return state;
        }
      }
      if (nextIndex === state.stepIndex && !state.feedback && !state.clueOpen) {
        return state;
      }
      return enterStep(state, nextIndex, steps);
    }
    case 'toggle-clue': {
      const currentStep = steps ? getCoachStep(steps, state) : undefined;
      const available = currentStep ? getStepClues(currentStep).length : Infinity;
      const open = action.open ?? !state.clueOpen;
      if (!open) {
        if (!state.clueOpen && state.clueLevel === 0) return state;
        return { ...state, clueOpen: false, clueLevel: 0 };
      }
      if (available <= 0) return state;
      const nextLevel = state.clueOpen ? state.clueLevel : 1;
      if (state.clueOpen && state.clueLevel === nextLevel && !state.feedback) return state;
      return {
        ...state,
        clueOpen: true,
        clueLevel: Math.min(nextLevel, available),
        feedback: null,
        reactionNonce: state.reactionNonce + 1,
      };
    }
    case 'escalate-clue': {
      const currentStep = steps ? getCoachStep(steps, state) : undefined;
      const maxClues = action.maxClues ?? (currentStep ? getStepClues(currentStep).length : 1);
      if (maxClues <= 0) return state;
      const nextLevel = Math.min(maxClues, state.clueLevel + 1);
      if (state.clueOpen && nextLevel === state.clueLevel) return state;
      return {
        ...state,
        clueOpen: true,
        clueLevel: Math.max(1, nextLevel),
        feedback: null,
        reactionNonce: state.reactionNonce + 1,
      };
    }
    case 'signal': {
      if (!steps) return state;
      return applyCoachSignal(state, getCoachStep(steps, state), action.signal, totalSteps, mode);
    }
    case 'feedback': {
      const nextNonce = state.reactionNonce + 1;
      return {
        ...state,
        clueOpen: false,
        clueLevel: 0,
        lastMistakeId: action.tone === 'wrong' ? (action.mistakeId ?? null) : null,
        feedback: {
          tone: action.tone,
          message: action.message,
          nonce: nextNonce,
        },
        reactionNonce: nextNonce,
      };
    }
    case 'clear-feedback': {
      if (!state.feedback) return state;
      return { ...state, feedback: null };
    }
  }
}

/** State transition for a step signal that needs the step definition to match completions. */
export function applyCoachSignal(
  state: CoachState,
  step: CoachStep | undefined,
  signal: CoachSignal,
  totalSteps: number,
  mode: ExamMode = 'learn',
): CoachState {
  if (isCoachSilent(mode) || state.stepCompleted || !step) return state;
  if (!matchesCompletion(step, signal)) return state;
  const isLast = state.stepIndex >= totalSteps - 1;
  const nonce = state.reactionNonce + 1;
  const completedStepIndices = state.completedStepIndices.includes(state.stepIndex)
    ? state.completedStepIndices
    : [...state.completedStepIndices, state.stepIndex];
  return {
    ...state,
    stepCompleted: true,
    completedStepIndices,
    clueOpen: false,
    clueLevel: 0,
    lastMistakeId: null,
    done: isLast,
    feedback: { tone: 'correct', nonce },
    reactionNonce: nonce,
  };
}

/** Looks up the tier-resolved roast line for a common mistake on the active step. */
export function resolveMistakeMessage(
  step: CoachStep | undefined,
  mistakeId: string,
  tier: RoastTier,
): string | undefined {
  const entry = step?.mistakes?.[mistakeId];
  return entry ? resolveCoachCopy(entry, tier) : undefined;
}

export interface CoachViewInput {
  mode: ExamMode;
  tier: RoastTier;
  steps: readonly CoachStep[];
  state: CoachState;
  examText?: string;
  doneText?: string;
  emptyText?: string;
}

export interface CoachStepView {
  step: CoachStep | undefined;
  /** 1-based step number, 0 when there are no steps or the coach is silent. */
  stepNumber: number;
  total: number;
  /** Micro-step text resolved for the active Roast Dial. */
  text: string;
  clueText: string | null;
  clueLevel: number;
  clueCount: number;
  showClue: boolean;
  /** Target DOM id the apparatus should highlight; always null in Exam Test. */
  targetId: string | null;
  mood: BuddyMood;
  fx: BuddyFx | undefined;
  /** Reaction SFX the host should play for the current state (null = nothing new to play). */
  sfx: SfxName | null;
  badge: string;
  /** True in Exam Test: deadpan, silent, no clue/hint markup. */
  silent: boolean;
  canAdvance: boolean;
  canGoBack: boolean;
  done: boolean;
  /** Ready-made reaction for <CoachBar reaction={...}> on clue / completion / feedback. */
  reaction: { mood: BuddyMood; fx?: BuddyFx; text: string } | null;
}

/** Derives everything LabBuddy + CoachBar need for the current mode, tier and state. */
export function resolveCoachView(input: CoachViewInput): CoachStepView {
  const { mode, tier, steps, state } = input;
  const total = steps.length;

  if (isCoachSilent(mode)) {
    return {
      step: undefined,
      stepNumber: 0,
      total: 0,
      text: input.examText ?? DEFAULT_EXAM_COACH_TEXT,
      clueText: null,
      clueLevel: 0,
      clueCount: 0,
      showClue: false,
      targetId: null,
      mood: 'deadpan',
      fx: undefined,
      sfx: null,
      badge: 'Exam Test',
      silent: true,
      canAdvance: false,
      canGoBack: false,
      done: false,
      reaction: null,
    };
  }

  const step = getCoachStep(steps, state);
  if (!step) {
    return {
      step: undefined,
      stepNumber: 0,
      total: 0,
      text: input.emptyText ?? DEFAULT_EMPTY_COACH_TEXT,
      clueText: null,
      clueLevel: 0,
      clueCount: 0,
      showClue: false,
      targetId: null,
      mood: 'coaching',
      fx: undefined,
      sfx: null,
      badge: 'Guided Practice',
      silent: false,
      canAdvance: false,
      canGoBack: false,
      done: state.done,
      reaction: null,
    };
  }

  const stepNumber = clampIndex(state.stepIndex, total) + 1;
  const stepText = resolveCoachCopy(step.text, tier);
  const clues = getStepClues(step);
  const clueCount = clues.length;
  const clueIndex = Math.max(0, Math.min(clueCount - 1, Math.max(1, state.clueLevel) - 1));
  const clueText = clueCount > 0 ? resolveCoachCopy(clues[clueIndex], tier) : null;
  const base = {
    step,
    stepNumber,
    total,
    clueText,
    clueLevel: state.clueLevel,
    clueCount,
    targetId: step.targetId ?? null,
    canGoBack: state.stepIndex > 0,
    badge: 'Guided Practice',
  };

  if (state.feedback) {
    const right = state.feedback.tone === 'correct';
    const mood: BuddyMood = right ? 'celebrate' : 'wrong';
    const fx: BuddyFx = right ? { check: true } : { sweat: true };
    const sfx: SfxName = right ? (step.sfx ?? DEFAULT_COACH_SFX) : 'alla-thud';
    const text =
      state.feedback.message ??
      (right && state.done ? (input.doneText ?? DEFAULT_DONE_COACH_TEXT) : stepText);
    return {
      ...base,
      text,
      showClue: false,
      mood,
      fx,
      sfx,
      badge: state.done ? 'All done!' : right ? 'Step cleared' : 'Lab Buddy',
      silent: false,
      canAdvance: canAdvanceStep(step, state),
      done: state.done,
      reaction: { mood, fx, text },
    };
  }

  if (state.clueOpen && clueText) {
    return {
      ...base,
      text: 'Clue: ' + clueText,
      showClue: true,
      mood: 'happy',
      fx: { question: true },
      sfx: 'pop-bubble',
      badge: clueCount > 1 ? 'Clue ' + Math.max(1, state.clueLevel) + '/' + clueCount : 'Clue',
      silent: false,
      canAdvance: canAdvanceStep(step, state),
      done: state.done,
      reaction: { mood: 'happy', fx: { question: true }, text: 'Clue: ' + clueText },
    };
  }

  return {
    ...base,
    text: stepText,
    showClue: false,
    mood: step.mood ?? 'coaching',
    fx: step.fx,
    sfx: null,
    silent: false,
    canAdvance: canAdvanceStep(step, state),
    done: state.done,
    reaction: null,
  };
}
