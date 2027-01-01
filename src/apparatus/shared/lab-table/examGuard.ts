/**
 * Lab-Table exam-guard seams (MIT License).
 *
 * The DOM contract for free-form bench space: every conditional render in the scene and
 * the record surface asks one of these pure seams, so the Exam Test guard is a single
 * source of truth instead of scattered `mode === 'exam'` checks.
 */
import type { ExamMode } from '@/types';
import type { LabObjectKind } from './objectModel';

/** Outcomes render ONLY after the student's own action in Exam Test; always in Guided/Watch. */
export function outcomeVisible(mode: ExamMode, actionTaken: boolean): boolean {
  if (mode !== 'exam') return true;
  return actionTaken;
}

/** Verb hints, callout tags and loupe captions: Guided Practice / Watch How only. */
export function hintSurfaceVisible(mode: ExamMode): boolean {
  return mode !== 'exam';
}

/** The reveal card is post-submit in every mode. */
export function revealVisible(submitted: boolean): boolean {
  return submitted;
}

/**
 * Graduated-instrument kinds whose magnifier stays usable in Exam Test: the optical scale is
 * the instrument's own face (tick numerals only, never an auto-computed readout).
 */
export const OPTICAL_LOUPE_KINDS: readonly LabObjectKind[] = ['burette'];

export function opticalLoupeKind(kind: LabObjectKind): boolean {
  return OPTICAL_LOUPE_KINDS.includes(kind);
}

/** Attributes that must never be emitted anywhere in the kernel or its rigs. */
export const LAB_TABLE_FORBIDDEN_ATTRS: readonly string[] = [
  'data-lt-true',
  'data-correct',
  'data-answer',
] as const;

/**
 * The DOM contract's stable hooks, exported for tests and browser QA so both sides sweep
 * the exact same list.
 */
export function listLabTableGuardSweep(): readonly string[] {
  return [
    '#lt-scene',
    '#lt-tray',
    '#lt-tray-label',
    '#lt-tray-putback',
    '#lt-tray-hint',
    '#lt-idle-prompt',
    '#lt-outcome-caption',
    '#lt-quip',
    '#lt-loupe',
    '#lt-stage-rail',
    '#lt-shelf-legend',
    '#lt-verb-toolbar',
    '#lt-log-panel',
    '#lt-log-btn',
    '#lt-readiness',
    '#lt-reveal-card',
    '#lt-submit-btn',
    '[data-lt-option-set]',
    '[data-lt-scene]',
    ...LAB_TABLE_FORBIDDEN_ATTRS,
  ];
}
