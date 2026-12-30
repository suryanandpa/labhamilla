/**
 * One line of a DHSE marking scheme.
 * verified is false whenever the value is awaiting official circular confirmation:
 * unverified sub-marks are never presented as final exam law.
 */
export interface RubricCriterion {
  id: string;
  label: string;
  marks: number | null;
  /** Multiplier for schemes such as Physics "18 marks x 2 experiments". */
  count?: number;
  verified: boolean;
  note?: string;
}

/** Whether the internal sub-mark split has been confirmed against an official circular. */
export type InternalSplitStatus = 'pending_official_circular_verification' | 'verified';

/** Marks breakdown shown on each subject hub and in the printable Record Sheet. */
export interface RubricTemplate {
  totalMarks: number;
  recordMarks: number | null;
  vivaMarks: number | null;
  /** Chemistry 5-minute Principle & Procedure gate. */
  preGateMarks: number | null;
  internalSplitStatus?: InternalSplitStatus;
  criteria: RubricCriterion[];
  /** Short exam-hall rules shown under the marking scheme on the subject hub. */
  rules: string[];
}

/* ------------------------------ Grading types ----------------------------- */

/** One markable line of an experiment attempt. */
export interface RubricItemSpec {
  id: string;
  label: string;
  /** Maximum marks this line can earn. */
  maxMarks: number;
  /** Short helper shown under the label on the summary card. */
  hint?: string;
}

/** What a student earned on one rubric line (untrusted numbers are sanitised by the grader). */
export interface RubricItemScoreInput {
  id: string;
  /** Marks earned; clamped into [0, maxMarks]. NaN / Infinity / negatives become 0. */
  earned: number;
  /** Short specific feedback shown beside the bar, e.g. "SI unit missing". */
  feedback?: string;
}

export interface RubricGradeInput {
  /** The rubric to grade against (e.g. `PHYSICS_EXPERIMENT_RUBRIC`). */
  rubric: readonly RubricItemSpec[];
  /** Earned marks keyed by rubric item id. Missing ids score 0. */
  earned: Readonly<Record<string, number>>;
  /** Optional feedback keyed by rubric item id. */
  feedback?: Readonly<Record<string, string>>;
}

/** One graded line, ready for score bars. Every field is deterministic and NaN-free. */
export interface RubricCriterionScore {
  id: string;
  label: string;
  hint?: string;
  earned: number;
  maxMarks: number;
  /** earned / maxMarks rounded to two decimals (0 when maxMarks is 0). */
  ratio: number;
  /** True when the student earned the full line. */
  full: boolean;
  /** True when the student earned zero. */
  zero: boolean;
  feedback: string;
}

export type RubricVerdict = 'distinction' | 'pass' | 'needs-practice' | 'empty';

/** Complete, itemised result of one graded attempt. */
export interface RubricBreakdown {
  items: RubricCriterionScore[];
  earnedTotal: number;
  maxTotal: number;
  /** Floored whole-number percentage in [0, 100]. */
  percentage: number;
  /** Pass mark reached (>= 50% of maxTotal). */
  passed: boolean;
  verdict: RubricVerdict;
  /** Summary sentence for the result card. */
  summary: string;
}
