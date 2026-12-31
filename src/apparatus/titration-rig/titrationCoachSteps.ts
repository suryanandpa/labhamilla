/**
 * Titration Rig baby-steps coaching script (3-tier Roast Dial copy)
 * and 7-frame Watch How Auto-Demo choreography.
 * English + Latin-script Manglish only: zero Malayalam Unicode.
 *
 * Preset-driven: the che-01 permanganometry script stays the default export,
 * while che-02 acidimetry and che-03 alkalimetry supply their own 7 steps / 7 frames via
 * coachStepsFor(preset) / demoFramesFor(preset).
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { FlaskState } from './engine';
import { CHE_01_PRESET, type TitrationPreset } from './titrationPresets';

export interface TitrationDemoFrame {
  /** Stable frame id for keys and tests. */
  id: string;
  /** Caption shown in AutoDemoBar / coach bar (no "Step N:" prefix). */
  caption: string;
  buretteFilled: boolean;
  bubbleRemoved: boolean;
  oxalicAdded: boolean;
  acidAdded: boolean;
  temperatureC: number;
  deliveredHundredths: number;
  swirled: boolean;
  /** Number of logged concordant trials shown in the Watch How observation strip. */
  loggedTrials: number;
  /** True on the final calculation reveal frame. */
  showResult: boolean;
  /** Optional explicit flask state; otherwise derived from the engine state machine. */
  flaskStateOverride?: FlaskState;
}

/** che-01 default 7-step coach script (unchanged). */
export const TITRATION_COACH_STEPS: readonly CoachStep[] = CHE_01_PRESET.coachSteps;

/** che-01 default 7-frame Watch How choreography (unchanged). */
export const TITRATION_DEMO_FRAMES: readonly TitrationDemoFrame[] = CHE_01_PRESET.demoFrames;

/** Preset-aware 7-step coach script (same step ids, targets, triggers and mistake keys). */
export function coachStepsFor(preset: TitrationPreset): readonly CoachStep[] {
  return preset.coachSteps;
}

/** Preset-aware 7-frame Watch How choreography (same frame ids and completion semantics). */
export function demoFramesFor(preset: TitrationPreset): readonly TitrationDemoFrame[] {
  return preset.demoFrames;
}
