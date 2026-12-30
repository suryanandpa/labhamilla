import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EXAM_COACH_TEXT,
  applyCoachSignal,
  createCoachState,
  reduceCoach,
  resolveCoachView,
  resolveMistakeMessage,
  type CoachStep,
} from '../coachEngine';

const STEPS: readonly CoachStep[] = [
  {
    id: 'step-zero',
    text: {
      classroom: 'Check the zero reading.',
      chayakada: 'Zero reading check cheyyu!',
      unfiltered: 'Zero nokku first, aashane.',
    },
    clues: [
      {
        classroom: 'Close the jaws gently.',
        chayakada: 'Jaws gentle-aayi close cheyyu.',
        unfiltered: 'Jaws adakku, break cheyyanda.',
      },
      'Check if the two zero marks line up.',
    ],
    mistakes: {
      gap_open: {
        classroom: 'Close the jaws completely before checking zero.',
        chayakada: 'Gap ittu zero nokkalle!',
        unfiltered: 'Gap-il koodi kaatu kerrum, close cheyyu.',
      },
    },
    targetId: 'jaw-handle',
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'step-read',
    text: 'Record two readings.',
    clue: 'Push the reading button after each trial.',
    completion: { type: 'readings', count: 2 },
  },
  {
    id: 'step-done',
    text: 'Review your table.',
    completion: { type: 'manual' },
  },
];

describe('coachEngine progression and blocked skips', () => {
  it('blocks forward next/go-to until a triggered step completes', () => {
    const start = createCoachState(STEPS.length);
    const blockedNext = reduceCoach(start, { type: 'next' }, STEPS, 'learn');
    expect(blockedNext.stepIndex).toBe(0);

    const blockedSkip = reduceCoach(start, { type: 'go-to', index: 2 }, STEPS, 'learn');
    expect(blockedSkip.stepIndex).toBe(0);

    // Explicit override allows manual jump if caller opts in.
    const forced = reduceCoach(start, { type: 'go-to', index: 2, allowSkip: true }, STEPS, 'learn');
    expect(forced.stepIndex).toBe(2);
  });

  it('advances after matching action/reading completion signals and supports back', () => {
    let state = createCoachState(STEPS.length);

    // Wrong event does not complete step 0.
    state = reduceCoach(state, { type: 'signal', signal: { type: 'action', event: 'reading_recorded' } }, STEPS, 'learn');
    expect(state.stepCompleted).toBe(false);

    // Matching event unlocks step 0.
    state = reduceCoach(state, { type: 'signal', signal: { type: 'action', event: 'setup_complete' } }, STEPS, 'learn');
    expect(state.stepCompleted).toBe(true);
    expect(state.feedback?.tone).toBe('correct');

    state = reduceCoach(state, { type: 'next' }, STEPS, 'learn');
    expect(state.stepIndex).toBe(1);
    expect(state.stepCompleted).toBe(false);

    // Reading threshold must be met (>= 2).
    state = applyCoachSignal(state, STEPS[1], { type: 'readings', count: 1 }, STEPS.length, 'learn');
    expect(state.stepCompleted).toBe(false);

    state = applyCoachSignal(state, STEPS[1], { type: 'readings', count: 2 }, STEPS.length, 'learn');
    expect(state.stepCompleted).toBe(true);

    state = reduceCoach(state, { type: 'next' }, STEPS, 'learn');
    expect(state.stepIndex).toBe(2);

    // Going back preserves completion on previously finished steps.
    const backState = reduceCoach(state, { type: 'back' }, STEPS, 'learn');
    expect(backState.stepIndex).toBe(1);
    expect(backState.stepCompleted).toBe(true);
  });

  it('completes final manual step cleanly via applyCoachSignal and resets cleanly', () => {
    let state = createCoachState(STEPS.length);
    state = reduceCoach(state, { type: 'go-to', index: 2, allowSkip: true }, STEPS, 'learn');
    state = applyCoachSignal(state, STEPS[2], { type: 'manual' }, STEPS.length, 'learn');
    expect(state.done).toBe(true);

    const view = resolveCoachView({ mode: 'learn', tier: 'chayakada', steps: STEPS, state });
    expect(view.badge).toBe('All done!');
    expect(view.sfx).toBe('ding-sparkle');
    expect(view.mood).toBe('celebrate');

    const resetState = reduceCoach(state, { type: 'reset' }, STEPS, 'learn');
    expect(resetState).toEqual(createCoachState(STEPS.length));
  });
});

describe('coachEngine clues, roast tiers, and mistake triggers', () => {
  it('escalates through the progressive clue ladder and resolves 3-tier copy', () => {
    let state = createCoachState(STEPS.length);
    expect(resolveCoachView({ mode: 'learn', tier: 'classroom', steps: STEPS, state }).text).toBe(
      'Check the zero reading.',
    );
    expect(resolveCoachView({ mode: 'learn', tier: 'chayakada', steps: STEPS, state }).text).toBe(
      'Zero reading check cheyyu!',
    );
    expect(resolveCoachView({ mode: 'learn', tier: 'unfiltered', steps: STEPS, state }).text).toBe(
      'Zero nokku first, aashane.',
    );

    state = reduceCoach(state, { type: 'escalate-clue' }, STEPS, 'learn');
    let view = resolveCoachView({ mode: 'learn', tier: 'chayakada', steps: STEPS, state });
    expect(view.showClue).toBe(true);
    expect(view.clueLevel).toBe(1);
    expect(view.clueCount).toBe(2);
    expect(view.badge).toBe('Clue 1/2');
    expect(view.text).toBe('Clue: Jaws gentle-aayi close cheyyu.');
    expect(view.sfx).toBe('pop-bubble');

    state = reduceCoach(state, { type: 'escalate-clue' }, STEPS, 'learn');
    view = resolveCoachView({ mode: 'learn', tier: 'chayakada', steps: STEPS, state });
    expect(view.clueLevel).toBe(2);
    expect(view.badge).toBe('Clue 2/2');
    expect(view.text).toBe('Clue: Check if the two zero marks line up.');

    // Closing resets clue level to 0.
    state = reduceCoach(state, { type: 'toggle-clue', open: false }, STEPS, 'learn');
    expect(state.clueOpen).toBe(false);
    expect(state.clueLevel).toBe(0);
  });

  it('triggers non-blocking roast feedback for common mistakes', () => {
    const start = createCoachState(STEPS.length);
    const msg = resolveMistakeMessage(STEPS[0], 'gap_open', 'chayakada');
    expect(msg).toBe('Gap ittu zero nokkalle!');

    const afterMistake = reduceCoach(
      start,
      { type: 'feedback', tone: 'wrong', mistakeId: 'gap_open', message: msg },
      STEPS,
      'learn',
    );
    expect(afterMistake.lastMistakeId).toBe('gap_open');

    const view = resolveCoachView({ mode: 'learn', tier: 'chayakada', steps: STEPS, state: afterMistake });
    expect(view.mood).toBe('wrong');
    expect(view.fx).toEqual({ sweat: true });
    expect(view.sfx).toBe('alla-thud');
    expect(view.text).toBe('Gap ittu zero nokkalle!');

    // Student can still complete the step right after the mistake without getting stuck.
    const recovered = reduceCoach(
      afterMistake,
      { type: 'signal', signal: { type: 'action', event: 'setup_complete' } },
      STEPS,
      'learn',
    );
    expect(recovered.stepCompleted).toBe(true);
    expect(recovered.lastMistakeId).toBeNull();
  });
});

describe('coachEngine Exam Test silent guard', () => {
  it('blocks every non-reset action and hides clues, highlights, and SFX during Exam Test', () => {
    const start = createCoachState(STEPS.length);
    expect(reduceCoach(start, { type: 'escalate-clue' }, STEPS, 'exam')).toBe(start);
    expect(reduceCoach(start, { type: 'feedback', tone: 'wrong', message: 'Oops' }, STEPS, 'exam')).toBe(start);
    expect(reduceCoach(start, { type: 'signal', signal: { type: 'action', event: 'setup_complete' } }, STEPS, 'exam')).toBe(start);

    const view = resolveCoachView({ mode: 'exam', tier: 'unfiltered', steps: STEPS, state: start });
    expect(view.silent).toBe(true);
    expect(view.mood).toBe('deadpan');
    expect(view.clueText).toBeNull();
    expect(view.targetId).toBeNull();
    expect(view.sfx).toBeNull();
    expect(view.text).toBe(DEFAULT_EXAM_COACH_TEXT);
    expect(view.canAdvance).toBe(false);
    expect(view.canGoBack).toBe(false);

    // Reset still works during Exam Test.
    const moved = { ...start, stepIndex: 2 };
    expect(reduceCoach(moved, { type: 'reset' }, STEPS, 'exam').stepIndex).toBe(0);
  });
});
