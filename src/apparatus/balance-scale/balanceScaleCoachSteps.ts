/**
 * Common Balance coaching script (plain-string Chayakada voice — the single permanent
 * voice) and 6-frame Watch How choreography.
 * English + Latin-script Manglish only — zero Malayalam Unicode.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';

export const BALANCE_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'bs-zero-check',
    targetId: 'bs-zero-input',
    text: 'Balance *level* cheythu *unloaded release* adi — pointer swing cheyyum. *First left extreme* + *first right extreme* vayikku, *rest position* compute cheyyu: (left + right) / 2.',
    clue: 'Extremes −2.0 and +2.0 aanel rest = 0.0 div — aa resting zero ezhuthu, table-ude mukalil.',
    completion: { type: 'manual' },
  },
  {
    id: 'bs-verify-arrangement',
    targetId: 'bs-verify-options',
    text: 'Correct arrangement tap cheyyu — *given solid LEFT pan*-il, *standard weights RIGHT pan*-il, beam-nu pointer nokunnathu!',
    mistakes: {
      wrong_arrangement:
        'Solid LEFT-il, weights RIGHT-il — aa convention thanne "mass in pan" column-ude meaning.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'bs-compose-release',
    targetId: 'bs-release-btn',
    text: 'Trial chip tap cheyyu — base mass *weight chips*-il auto-compose aakum; pinne *Release* adi. Rest *right-of-zero* aanel body heavier — athu kandu pidikku!',
    clue: 'Practice T1: base 25.34 g — pan total 25.34 aanel rest +0.5 div.',
    completion: { type: 'manual' },
  },
  {
    id: 'bs-step-flip',
    targetId: 'bs-weight-chips',
    text: '*+50 mg chip* thalli, pinne *Release* adi — rest *sign flip* aavanam! +0.5 → −4.5: aa pair thanne bracket.',
    clue: 'Flip varunnilla engil step *100 mg*-ilekku; randu rest-um same side aanel row log cheyyaruthu.',
    mistakes: {
      wrong_reading:
        'Rest sign flip aayittu bracket complete aakunnathu vare wait cheyyu — same-sign pair row-il pookilla.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'bs-log-trial',
    targetId: 'bs-log-btn',
    text: 'Typed cells: *pan mass* (base), *rest position (smaller mass)*, *rest position (larger mass)* — pinne Log adi!',
    clue: 'Smaller-mass release = positive side, larger-mass release = negative side — labels aduthu vaayikku.',
    completion: { type: 'readings', count: 2 },
  },
  {
    id: 'bs-all-trials',
    targetId: 'bs-trial-chips',
    text: 'Aaru trial-um log cheyyu — base 10 mg-step-il irangunnu; ella bracket-um rest pair-um table-il.',
    clue: 'Practice: T3 symmetric pair +2.5 / −2.5 — mass exactly midway.',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'bs-interp-submit',
    targetId: 'bs-results',
    text: 'Ippo *interpolation*: M = W₁ + (W₂ − W₁)·R₁ / (R₁ − R₂) — mean eduthu *mass* type cheyyu, viva answer cheyyu, *Submit* adi!',
    clue: 'Practice T3: 25.32 + 0.05 × (2.5 / 5.0) = 25.345 g — ella trial-um same answer.',
    completion: { type: 'manual' },
  },
];

export interface BalanceDemoFrame {
  frameKind: 'zero' | 'arrangement' | 'weighing';
  /** Active trial chip while the frame plays (0 on the zero / arrangement frames). */
  trialChip: number;
  /** Composed mass in the right pan (g); 0 when the pan is empty. */
  panMassG: number;
  caption: string;
}

export const BALANCE_DEMO_FRAMES: readonly BalanceDemoFrame[] = [
  {
    frameKind: 'zero',
    trialChip: 0,
    panMassG: 0,
    caption:
      'Release the unloaded beam: the swing is symmetric about the zero mark, so the rest position is 0.0 div — the balance is level and ready.',
  },
  {
    frameKind: 'arrangement',
    trialChip: 0,
    panMassG: 0,
    caption:
      'The given solid sits in the left pan and the standard weights go into the right pan — the classic weighing convention.',
  },
  {
    frameKind: 'weighing',
    trialChip: 1,
    panMassG: 25.34,
    caption:
      'Compose the Trial 1 base 25.34 g and release: the pointer turns at −1.5 and +2.5, so the rest position is +0.5 div — the body is a touch heavier.',
  },
  {
    frameKind: 'weighing',
    trialChip: 1,
    panMassG: 25.39,
    caption:
      'Add the 50 mg chip to reach 25.39 g: the rest flips to −4.5 div — the pair brackets the true mass.',
  },
  {
    frameKind: 'weighing',
    trialChip: 3,
    panMassG: 25.32,
    caption:
      'Trial 3 shows the symmetric case: +2.5 div at 25.32 g and −2.5 div at 25.37 g — the mass sits exactly midway.',
  },
  {
    frameKind: 'weighing',
    trialChip: 3,
    panMassG: 25.37,
    caption:
      'Every trial interpolates to the same value: M = 25.32 + 0.05 × (2.5 − 0)/(2.5 − (−2.5)) = 25.345 g — type the mean and submit.',
  },
];
