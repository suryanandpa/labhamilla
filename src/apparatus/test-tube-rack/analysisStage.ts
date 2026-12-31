/**
 * Pure analysis-stage derivation for the 4-stage salt-analysis flow:
 *   preliminary -> anion -> cation -> conclude
 *
 * Derived from existing apparatus state only (no React, no engine imports, no new state).
 * Exam Test uses the same derivation; mode changes copy only, never the stage.
 */

export type AnalysisStage = 'preliminary' | 'anion' | 'cation' | 'conclude';

export interface AnalysisStageInput {
  /** True once a clear aqueous solution of the given salt is ready. */
  solutionPrepared: boolean;
  /** True once the anion confirmatory row is recorded. */
  anionConfirmRecorded: boolean;
  /** True once the cation confirmatory row is recorded. */
  cationConfirmRecorded: boolean;
}

/** Priority: preliminary -> anion -> cation -> conclude. */
export function deriveAnalysisStage(input: AnalysisStageInput): AnalysisStage {
  if (!input.solutionPrepared) return 'preliminary';
  if (!input.anionConfirmRecorded) return 'anion';
  if (!input.cationConfirmRecorded) return 'cation';
  return 'conclude';
}

/** Stage-rail labels (exam-safe by construction: zero species names). */
export const ANALYSIS_STAGE_LABELS: Readonly<Record<AnalysisStage, string>> = {
  preliminary: 'Salt',
  anion: 'Anion',
  cation: 'Cation',
  conclude: 'Report',
};

export const ANALYSIS_STAGE_ORDER: readonly AnalysisStage[] = [
  'preliminary',
  'anion',
  'cation',
  'conclude',
];
