import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { useRoast } from '@/app/AppProviders';
import type { ApparatusActionEvent, ExamMode } from '@/types';
import { playSfx } from '@/utils/sfx';
import {
  createCoachState,
  getCoachStep,
  isCoachSilent,
  reduceCoach,
  resolveCoachView,
  resolveMistakeMessage,
  type CoachAction,
  type CoachState,
  type CoachStep,
  type CoachStepView,
} from './coachEngine';

export interface UseCoachEngineOptions {
  steps: readonly CoachStep[];
  mode: ExamMode;
  examText?: string;
  doneText?: string;
  emptyText?: string;
  /** Play synthesized SFX on step completion / clue / wrong feedback (default true). */
  playSound?: boolean;
}

export interface CoachEngineController {
  state: CoachState;
  view: CoachStepView;
  next: () => void;
  back: () => void;
  goTo: (index: number, allowSkip?: boolean) => void;
  toggleClue: (open?: boolean) => void;
  escalateClue: () => void;
  reportAction: (event: ApparatusActionEvent) => void;
  reportReadings: (count: number) => void;
  reportCorrect: (message?: string) => void;
  reportMistake: (mistakeId?: string, fallbackMessage?: string) => void;
  clearFeedback: () => void;
  reset: () => void;
}

interface BoundCoachAction {
  action: CoachAction;
  steps: readonly CoachStep[];
  mode: ExamMode;
}

function boundCoachReducer(state: CoachState, envelope: BoundCoachAction): CoachState {
  return reduceCoach(state, envelope.action, envelope.steps, envelope.mode);
}

/**
 * Shared React hook wrapping the pure baby-steps coach reducer.
 * Connects active Roast Dial copy, fires synthesized SFX strictly once per reaction nonce,
 * and enforces the silent Exam Test guard automatically.
 */
export function useCoachEngine({
  steps,
  mode,
  examText,
  doneText,
  emptyText,
  playSound = true,
}: UseCoachEngineOptions): CoachEngineController {
  const { tier, roast } = useRoast();
  const [state, rawDispatch] = useReducer(boundCoachReducer, steps.length, createCoachState);

  const dispatch = useCallback(
    (action: CoachAction) => {
      rawDispatch({ action, steps, mode });
    },
    [steps, mode],
  );

  const view = useMemo(
    () =>
      resolveCoachView({
        mode,
        tier,
        steps,
        state,
        examText: examText ?? roast.examWelcome,
        doneText,
        emptyText,
      }),
    [mode, tier, steps, state, examText, roast.examWelcome, doneText, emptyText],
  );

  // Fire SFX once per reactionNonce so re-renders never double-play; completely silent in Exam Test.
  const lastPlayedNonce = useRef(state.reactionNonce);
  useEffect(() => {
    if (!playSound || isCoachSilent(mode)) {
      lastPlayedNonce.current = state.reactionNonce;
      return;
    }
    if (state.reactionNonce !== lastPlayedNonce.current && view.sfx) {
      lastPlayedNonce.current = state.reactionNonce;
      playSfx(view.sfx);
    }
  }, [playSound, mode, state.reactionNonce, view.sfx]);

  const next = useCallback(() => dispatch({ type: 'next' }), [dispatch]);
  const back = useCallback(() => dispatch({ type: 'back' }), [dispatch]);
  const goTo = useCallback(
    (index: number, allowSkip?: boolean) => dispatch({ type: 'go-to', index, allowSkip }),
    [dispatch],
  );
  const toggleClue = useCallback(
    (open?: boolean) => dispatch({ type: 'toggle-clue', open }),
    [dispatch],
  );
  const escalateClue = useCallback(() => dispatch({ type: 'escalate-clue' }), [dispatch]);
  const reportAction = useCallback(
    (event: ApparatusActionEvent) => dispatch({ type: 'signal', signal: { type: 'action', event } }),
    [dispatch],
  );
  const reportReadings = useCallback(
    (count: number) => dispatch({ type: 'signal', signal: { type: 'readings', count } }),
    [dispatch],
  );
  const reportCorrect = useCallback(
    (message?: string) => dispatch({ type: 'feedback', tone: 'correct', message }),
    [dispatch],
  );
  const reportMistake = useCallback(
    (mistakeId?: string, fallbackMessage?: string) => {
      const current = getCoachStep(steps, state);
      const message =
        (mistakeId ? resolveMistakeMessage(current, mistakeId, tier) : undefined) ??
        fallbackMessage ??
        roast.mildWrong;
      dispatch({ type: 'feedback', tone: 'wrong', message, mistakeId });
    },
    [steps, state, tier, roast.mildWrong, dispatch],
  );
  const clearFeedback = useCallback(() => dispatch({ type: 'clear-feedback' }), [dispatch]);
  const reset = useCallback(() => dispatch({ type: 'reset' }), [dispatch]);

  return {
    state,
    view,
    next,
    back,
    goTo,
    toggleClue,
    escalateClue,
    reportAction,
    reportReadings,
    reportCorrect,
    reportMistake,
    clearFeedback,
    reset,
  };
}
