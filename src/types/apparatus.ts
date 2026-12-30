import type { ComponentType } from 'react';
import type { RoastTier } from '@/data/roastCopy';
import type { ExamMode, ImperfectionFlags } from './syllabus';
import type { RubricBreakdown } from './rubric';

/** One recorded observation value. Plain strings/numbers so rows serialise cleanly. */
export type ReadingValue = string | number;

/** One recorded observation row shown in the live Observations table and printable Record Sheet. */
export interface ObservationRecord {
  /** Stable per-row id so the table and Record Sheet can key and delete rows safely. */
  id: string;
  labId: string;
  timestamp: number;
  /** Column key -> raw student reading (as typed, including any unit). */
  values: Record<string, ReadingValue>;
}

/** Procedural milestones an apparatus reports for the baby-steps coach, rubric grading and Watch How. */
export type ApparatusActionEvent =
  | 'principle_confirmed'
  | 'setup_complete'
  | 'reading_recorded'
  | 'endpoint_reached'
  | 'focus_locked'
  | 'auto_demo_step'
  | 'reset';

/** Signal forwarded to the shared coach engine (same vocabulary as apparatus action events). */
export type CoachEvent = ApparatusActionEvent;

/** State reported by an apparatus while its Watch How walkthrough is running. */
export interface AutoDemoState {
  stepIndex: number;
  totalSteps: number;
  caption: string;
  finished: boolean;
}

/** Payload sent once when a student submits an Exam Test or Guided Practice attempt. */
export interface AttemptSubmission {
  /** Itemised, NaN-free rubric breakdown from `gradeAttempt` (`src/utils/rubricGrader.ts`). */
  breakdown: RubricBreakdown;
  /** True when Real Lab Mess-Ups were switched on for this attempt (DEC-020). */
  imperfectionsOn: boolean;
  /** Optional short flags surfaced on the summary card, e.g. 'missing_unit'. */
  notes?: string[];
  /** Optional recorded unknowns / answers for review. */
  meta?: Record<string, ReadingValue>;
}

/**
 * Standardized inputs every reusable apparatus module receives.
 * Registered lazily through `src/apparatus/registry.ts`; English + RoastTier only (no i18n).
 */
export interface ApparatusContract {
  labId: string;
  mode: ExamMode;
  /** Deterministic seed: constant in Guided Practice / Watch How, freshly rolled per attempt in Exam Test. */
  seed: number;
  imperfections: ImperfectionFlags;
  /** Active Roast Dial tier so apparatus captions can match the student's chosen tone. */
  roastTier: RoastTier;

  /** Live observation rows recorded during this session (owned by the workspace). */
  sessionReadings: readonly ObservationRecord[];
  /** Push a new row into the live Observations table and printable Record Sheet. */
  onRecordReading: (reading: ObservationRecord) => void;
  /** Delete one live row by id. */
  onDeleteReading?: (readingId: string) => void;
  /** Clear every live row for a fresh attempt. */
  onClearReadings?: () => void;

  /** Submit the attempt for grading; the workspace renders the shared ExamSummaryCard. */
  onSubmitAttempt: (submission: AttemptSubmission) => void;
  /** Milestone signal consumed by the shared coach engine (silent during Exam Test). */
  onCoachEvent: (event: CoachEvent) => void;
  onActionEvent: (event: ApparatusActionEvent) => void;
  onAutoDemoStateChange?: (state: AutoDemoState) => void;
  /**
   * Controlled Watch How frame index supplied by the workspace (single source of truth).
   * When present during auto-demo, the apparatus derives its bench state from this index
   * instead of running its own timer, so Prev / Next controls move the jaws in both directions.
   */
  demoStepIndex?: number;
  /** Incrementing token that tells the apparatus to reset to a clean state. */
  resetSignal: number;
}

export type ApparatusComponent = ComponentType<ApparatusContract>;

/** Dynamic import loader so each live apparatus ships in its own lazy chunk. */
export type ApparatusLoader = () => Promise<{ default: ApparatusComponent }>;

/** Metadata + lazy loader for one registered apparatus. */
export interface ApparatusRegistration {
  id: string;
  name: string;
  description: string;
  loader: ApparatusLoader;
}
