/**
 * Reusable DHSE rubric score engine (shared plumbing).
 * Turns raw per-criterion marks into a deterministic, itemised and NaN-free RubricBreakdown
 * that ExamSummaryCard can render directly as chunky score bars.
 */
import type {
  RubricBreakdown,
  RubricCriterionScore,
  RubricGradeInput,
  RubricItemSpec,
  RubricVerdict,
} from '@/types';
import type { MeasurementCheck } from './unitChecker';

/** Whole-number percentage needed to pass an experiment attempt. */
export const PASS_PERCENTAGE = 50;
/** Whole-number percentage for a distinction verdict. */
export const DISTINCTION_PERCENTAGE = 85;

/**
 * Physics DHSE 18-mark experiment scheme: Formula & Principle 5, Apparatus Setup 2,
 * Performance & Observations 6, Calculation & Result with SI Unit 4, Viva 1.
 * Two experiments (36) + Record Book (4) = 40 marks per question paper.
 */
export const PHYSICS_EXPERIMENT_RUBRIC: readonly RubricItemSpec[] = [
  {
    id: 'formula',
    label: 'Formula & Principle',
    maxMarks: 5,
    hint: 'Correct formula, symbols and principle statement.',
  },
  {
    id: 'setup',
    label: 'Apparatus Setup',
    maxMarks: 2,
    hint: 'Level, clean and correctly aligned instruments.',
  },
  {
    id: 'performance',
    label: 'Performance & Observations',
    maxMarks: 6,
    hint: 'Correct method, enough trials, valid readings.',
  },
  {
    id: 'calculation',
    label: 'Calculation & Result with SI Unit',
    maxMarks: 4,
    hint: 'Substitution, arithmetic, mean and final answer with SI unit.',
  },
  {
    id: 'viva',
    label: 'Viva',
    maxMarks: 1,
    hint: 'Clear answer to the examiner\'s question.',
  },
];

/** Physics paper total: 18 x 2 experiments + 4 record book marks. */
export const PHYSICS_PAPER_MARKS = 40;
export const PHYSICS_RECORD_MARKS = 4;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Keeps any untrusted mark value finite and non-negative. */
export function sanitizeMax(maxMarks: number): number {
  if (!Number.isFinite(maxMarks) || maxMarks <= 0) return 0;
  return round2(maxMarks);
}

/** Clamps an earned mark into [0, maxMarks]; NaN, Infinity and negatives become 0. */
export function clampEarned(earned: unknown, maxMarks: number): number {
  const max = sanitizeMax(maxMarks);
  if (max === 0) return 0;
  const value = typeof earned === 'number' && Number.isFinite(earned) ? earned : 0;
  return round2(Math.min(max, Math.max(0, value)));
}

function verdictFor(earnedTotal: number, maxTotal: number, percentage: number): RubricVerdict {
  if (maxTotal === 0 || earnedTotal <= 0) return 'empty';
  if (percentage >= DISTINCTION_PERCENTAGE) return 'distinction';
  if (percentage >= PASS_PERCENTAGE) return 'pass';
  return 'needs-practice';
}

function summaryFor(verdict: RubricVerdict, earnedTotal: number, maxTotal: number): string {
  const score = earnedTotal + ' of ' + maxTotal + ' marks';
  switch (verdict) {
    case 'empty':
      return 'No marks earned on this attempt. Review the feedback below, then try a New Attempt.';
    case 'distinction':
      return 'Excellent! ' + score + '. That is exam-hall quality.';
    case 'pass':
      return 'Well done: ' + score + '. Tidy the tips below to push higher.';
    case 'needs-practice':
      return 'Keep going: ' + score + '. Fix the lines marked below and try again.';
  }
}

function defaultFeedback(earned: number, max: number): string {
  if (max === 0) return 'Not graded';
  if (earned >= max) return 'Full marks';
  if (earned <= 0) return 'Not earned yet';
  return earned + ' of ' + max + ' marks';
}

/**
 * Grades one attempt against a rubric. Deterministic and total: every returned number is
 * finite, earned marks always sit inside [0, maxMarks], and missing criteria score zero.
 */
export function gradeAttempt(input: RubricGradeInput): RubricBreakdown {
  const items: RubricCriterionScore[] = input.rubric.map((spec) => {
    const maxMarks = sanitizeMax(spec.maxMarks);
    const earned = clampEarned(input.earned[spec.id], maxMarks);
    const ratio = maxMarks > 0 ? round2(earned / maxMarks) : 0;
    const full = maxMarks > 0 && earned >= maxMarks;
    const zero = earned <= 0;
    const custom = input.feedback?.[spec.id]?.trim();
    return {
      id: spec.id,
      label: spec.label,
      hint: spec.hint,
      earned,
      maxMarks,
      ratio,
      full,
      zero,
      feedback: custom ? custom : defaultFeedback(earned, maxMarks),
    };
  });

  const earnedTotal = round2(items.reduce((sum, item) => sum + item.earned, 0));
  const maxTotal = round2(items.reduce((sum, item) => sum + item.maxMarks, 0));
  const rawPercentage = maxTotal > 0 ? (earnedTotal / maxTotal) * 100 : 0;
  const percentage = Math.min(100, Math.max(0, Math.floor(rawPercentage + 1e-9)));
  const passed = maxTotal > 0 && percentage >= PASS_PERCENTAGE;
  const verdict = verdictFor(earnedTotal, maxTotal, percentage);

  return {
    items,
    earnedTotal,
    maxTotal,
    percentage,
    passed,
    verdict,
    summary: summaryFor(verdict, earnedTotal, maxTotal),
  };
}

/** Convenience helper for a boolean checklist: each passed check earns its full marks. */
export function gradeChecklist(
  rubric: readonly RubricItemSpec[],
  passedChecks: Readonly<Record<string, boolean>>,
): RubricBreakdown {
  const earned: Record<string, number> = {};
  for (const spec of rubric) {
    earned[spec.id] = passedChecks[spec.id] === true ? spec.maxMarks : 0;
  }
  return gradeAttempt({ rubric, earned });
}

/** Ready helper for Kerala DHSE Physics 18-mark experiments (5 + 2 + 6 + 4 + 1). */
export function gradePhysicsAttempt(
  earned: Readonly<Record<string, number>>,
  feedback?: Readonly<Record<string, string>>,
): RubricBreakdown {
  return gradeAttempt({
    rubric: PHYSICS_EXPERIMENT_RUBRIC,
    earned,
    feedback,
  });
}

export interface PhysicsSubmissionInput {
  formulaConfirmed: boolean;
  setupComplete: boolean;
  /** Number of recorded observation rows. */
  readingCount: number;
  /** Required rows for full performance credit (default 3). */
  requiredReadings?: number;
  /** Fraction [0, 1] of recorded observations within tolerance. */
  observationAccuracy: number;
  /** Validation result from `checkMeasurement` for the student's final answer. */
  finalResult: MeasurementCheck | null;
  vivaCorrect: boolean;
}

/**
 * Deterministic DHSE Physics 18-mark scorer combining procedure, observations,
 * sig-fig/unit checks, final result tolerance and viva into actionable feedback.
 */
export function scorePhysicsSubmission(input: PhysicsSubmissionInput): RubricBreakdown {
  const required = Math.max(1, Math.trunc(input.requiredReadings ?? 3));
  const safeCount = Math.max(0, Number.isFinite(input.readingCount) ? Math.trunc(input.readingCount) : 0);
  const safeAccuracy = Number.isFinite(input.observationAccuracy)
    ? Math.min(1, Math.max(0, input.observationAccuracy))
    : 0;

  const earned: Record<string, number> = {};
  const feedback: Record<string, string> = {};

  earned.formula = input.formulaConfirmed ? 5 : 0;
  feedback.formula = input.formulaConfirmed
    ? 'Formula and principle confirmed.'
    : 'Confirm the governing formula and principle before starting.';

  earned.setup = input.setupComplete ? 2 : 0;
  feedback.setup = input.setupComplete
    ? 'Apparatus aligned and ready.'
    : 'Complete the apparatus setup and zeroing check.';

  const trialRatio = Math.min(1, safeCount / required);
  earned.performance = round2(trialRatio * (2 + 4 * safeAccuracy));
  if (safeCount === 0) {
    feedback.performance = 'No observations recorded yet. Record at least ' + required + ' trials.';
  } else if (safeCount < required) {
    feedback.performance =
      'Recorded ' + safeCount + ' of ' + required + ' required trials. Add the remaining readings.';
  } else if (safeAccuracy < 1) {
    feedback.performance = 'All trials recorded, but some readings fall outside the allowed tolerance.';
  } else {
    feedback.performance = 'All ' + required + ' trials recorded accurately.';
  }

  const res = input.finalResult;
  if (!res || res.status === 'invalid') {
    earned.calculation = 0;
    feedback.calculation = 'Submit a valid numeric final result with its SI unit.';
  } else if (res.status === 'ok') {
    earned.calculation = 4;
    feedback.calculation = 'Calculation, significant figures and SI unit are spot on.';
  } else if (res.status === 'close') {
    earned.calculation = 3;
    feedback.calculation = 'Value matches, but adjust significant figures. ' + res.hint;
  } else if (res.status === 'missing-unit') {
    const closeEnough = res.difference === 0;
    earned.calculation = closeEnough ? 2.5 : 1;
    feedback.calculation = 'Missing SI unit. ' + res.hint;
  } else if (res.status === 'unit-mismatch' || res.status === 'unsupported-unit') {
    earned.calculation = 1;
    feedback.calculation = 'Wrong or unsupported unit. ' + res.hint;
  } else {
    earned.calculation = res.sigFigsOk ? 1 : 0.5;
    feedback.calculation = 'Final value is outside tolerance. ' + res.hint;
  }

  earned.viva = input.vivaCorrect ? 1 : 0;
  feedback.viva = input.vivaCorrect ? 'Viva question answered correctly.' : 'Review the viva question for this experiment.';

  return gradePhysicsAttempt(earned, feedback);
}
