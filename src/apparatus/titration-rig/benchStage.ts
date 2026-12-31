/**
 * Pure bench-stage derivation for the 4-stage titration flow:
 *   Gate -> Setup -> Titrate -> Calculate
 *
 * Derived from existing apparatus state only (no React, no engine imports, no new state).
 * The stage always moves forward only as fast as the real practical allows, and regresses
 * honestly when the flask is reset (e.g. Discard & Next Trial returns to Setup).
 */

export type BenchStage = 'gate' | 'setup' | 'titrate' | 'calculate';

export interface BenchStageInput {
  /** True once the Principle & Procedure gate has been cleared. */
  preGateComplete: boolean;
  /** True once the burette is rinsed, filled and zeroed. */
  buretteFilled: boolean;
  /** True once the air bubble in the tip has been removed. */
  bubbleRemoved: boolean;
  /** True once the titrand (pipetted flask solution) is in the flask. */
  titrandAdded: boolean;
  /** True once the acid medium / indicator is in the flask. */
  mediumAdded: boolean;
  /** Temperature is inside 60-70 C when the preset requires warmth, else always true. */
  warmOk: boolean;
  /** Number of concordant logged trials (cluster within the 0.10 mL window). */
  concordantCount: number;
}

export type SetupActionKey = 'fill' | 'pipette' | 'medium' | 'warm';

export interface SetupActionInput {
  buretteFilled: boolean;
  bubbleRemoved: boolean;
  titrandAdded: boolean;
  mediumAdded: boolean;
  warmOk: boolean;
  /** che-01 needs a 60-70 C warm bath; che-02 / che-03 run at room temperature. */
  requiresWarmth: boolean;
}

/** First uncompleted setup action in bench order: fill -> pipette -> medium -> warm. */
export function nextSetupAction(input: SetupActionInput): SetupActionKey | null {
  if (!input.buretteFilled || !input.bubbleRemoved) return 'fill';
  if (!input.titrandAdded) return 'pipette';
  if (!input.mediumAdded) return 'medium';
  if (input.requiresWarmth && !input.warmOk) return 'warm';
  return null;
}

/** True when every required setup step is complete for the preset. */
export function isSetupComplete(input: SetupActionInput): boolean {
  return nextSetupAction(input) === null;
}

/**
 * Priority: gate -> setup -> (calculate when at least 2 concordant trials, else titrate).
 * Exam Test uses the same derivation; the mode only changes copy/emphasis, never the stage.
 */
export function deriveBenchStage(input: BenchStageInput): BenchStage {
  if (!input.preGateComplete) return 'gate';
  const setupDone =
    input.buretteFilled &&
    input.bubbleRemoved &&
    input.titrandAdded &&
    input.mediumAdded &&
    input.warmOk;
  if (!setupDone) return 'setup';
  if (input.concordantCount >= 2) return 'calculate';
  return 'titrate';
}
