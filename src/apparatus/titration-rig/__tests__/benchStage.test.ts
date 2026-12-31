import { describe, expect, it } from 'vitest';
import {
  deriveBenchStage,
  isSetupComplete,
  nextSetupAction,
  type BenchStageInput,
  type SetupActionInput,
} from '../benchStage';
import { analyseConcordance } from '../engine';
import { CHE_01_PRESET, CHE_02_PRESET, CHE_03_PRESET } from '../titrationPresets';

const readySetup: BenchStageInput = {
  preGateComplete: true,
  buretteFilled: true,
  bubbleRemoved: true,
  titrandAdded: true,
  mediumAdded: true,
  warmOk: true,
  concordantCount: 0,
};

const readyActions: SetupActionInput = {
  buretteFilled: true,
  bubbleRemoved: true,
  titrandAdded: true,
  mediumAdded: true,
  warmOk: true,
  requiresWarmth: true,
};

describe('deriveBenchStage — gate priority', () => {
  it('returns gate whenever the pre-gate is not complete, even if everything else is done', () => {
    expect(deriveBenchStage({ ...readySetup, preGateComplete: false, concordantCount: 2 })).toBe(
      'gate',
    );
    expect(deriveBenchStage({ ...readySetup, preGateComplete: false, warmOk: false })).toBe('gate');
  });

  it('leaves the gate stage as soon as the pre-gate completes', () => {
    expect(deriveBenchStage({ ...readySetup, buretteFilled: false })).toBe('setup');
  });
});

describe('deriveBenchStage — setup stage', () => {
  it('requires every setup flag (burette, bubble, titrand, medium, warmth)', () => {
    const incompleteCases: Array<Partial<BenchStageInput>> = [
      { buretteFilled: false },
      { bubbleRemoved: false },
      { titrandAdded: false },
      { mediumAdded: false },
      { warmOk: false },
    ];
    for (const override of incompleteCases) {
      expect(deriveBenchStage({ ...readySetup, ...override }), JSON.stringify(override)).toBe(
        'setup',
      );
    }
  });

  it('reaches titrate only when all setup flags are true', () => {
    expect(deriveBenchStage(readySetup)).toBe('titrate');
  });
});

describe('deriveBenchStage — titrate vs calculate', () => {
  it('stays on titrate with 0 or 1 concordant trials and moves to calculate at 2+', () => {
    expect(deriveBenchStage({ ...readySetup, concordantCount: 0 })).toBe('titrate');
    expect(deriveBenchStage({ ...readySetup, concordantCount: 1 })).toBe('titrate');
    expect(deriveBenchStage({ ...readySetup, concordantCount: 2 })).toBe('calculate');
    expect(deriveBenchStage({ ...readySetup, concordantCount: 3 })).toBe('calculate');
  });

  it('keeps the titrate stage when logged trials are not concordant (overshoot / scattered titres)', () => {
    const overshootOnly = analyseConcordance([]);
    expect(overshootOnly.concordantHundredths).toHaveLength(0);
    expect(deriveBenchStage({ ...readySetup, concordantCount: overshootOnly.concordantHundredths.length })).toBe(
      'titrate',
    );

    const scattered = analyseConcordance([1600, 1650]);
    expect(scattered.hasTwoConcordant).toBe(false);
    expect(
      deriveBenchStage({ ...readySetup, concordantCount: scattered.concordantHundredths.length }),
    ).toBe('titrate');

    const concordant = analyseConcordance([1600, 1602]);
    expect(concordant.hasTwoConcordant).toBe(true);
    expect(
      deriveBenchStage({ ...readySetup, concordantCount: concordant.concordantHundredths.length }),
    ).toBe('calculate');
  });

  it('still requires complete setup before calculate, even with 2 concordant trials logged', () => {
    expect(
      deriveBenchStage({ ...readySetup, titrandAdded: false, concordantCount: 2 }),
    ).toBe('setup');
  });
});

describe('deriveBenchStage — requiresWarmth variants', () => {
  it('che-01 needs warmth: titrate is unreachable while warmOk is false', () => {
    expect(CHE_01_PRESET.requiresWarmth).toBe(true);
    expect(deriveBenchStage({ ...readySetup, warmOk: false })).toBe('setup');
    expect(deriveBenchStage({ ...readySetup, warmOk: true })).toBe('titrate');
  });

  it('che-02 and che-03 are room-temperature: warmOk is always true so setup completes without warming', () => {
    for (const preset of [CHE_02_PRESET, CHE_03_PRESET]) {
      expect(preset.requiresWarmth).toBe(false);
      // warmOk is computed as (!requiresWarmth || temp in 60-70 C) => true for these presets.
      const input: BenchStageInput = {
        ...readySetup,
        warmOk: !preset.requiresWarmth,
        concordantCount: 0,
      };
      expect(deriveBenchStage(input)).toBe('titrate');
    }
  });
});

describe('deriveBenchStage — per-trial regression and exam path', () => {
  it('regresses to setup after Discard & Next Trial (flask reset) and returns to calculate once set up again', () => {
    const afterTwoConcordant = deriveBenchStage({ ...readySetup, concordantCount: 2 });
    expect(afterTwoConcordant).toBe('calculate');

    // Discard & Next Trial resets titrand, medium and temperature.
    const afterDiscard = deriveBenchStage({
      ...readySetup,
      titrandAdded: false,
      mediumAdded: false,
      warmOk: false,
      concordantCount: 2,
    });
    expect(afterDiscard).toBe('setup');

    const reSetup = deriveBenchStage({ ...readySetup, concordantCount: 2 });
    expect(reSetup).toBe('calculate');
  });

  it('walks gate -> setup -> titrate -> calculate for an exam-style run (mode-independent)', () => {
    const steps: BenchStageInput[] = [
      { ...readySetup, preGateComplete: false, buretteFilled: false, bubbleRemoved: false, titrandAdded: false, mediumAdded: false, warmOk: false },
      { ...readySetup, preGateComplete: true, buretteFilled: false, bubbleRemoved: false, titrandAdded: false, mediumAdded: false, warmOk: false },
      { ...readySetup, preGateComplete: true, buretteFilled: true, bubbleRemoved: true, titrandAdded: false, mediumAdded: false, warmOk: false },
      { ...readySetup, preGateComplete: true, buretteFilled: true, bubbleRemoved: true, titrandAdded: true, mediumAdded: true, warmOk: false },
      { ...readySetup, preGateComplete: true, buretteFilled: true, bubbleRemoved: true, titrandAdded: true, mediumAdded: true, warmOk: true },
      { ...readySetup, warmOk: true, concordantCount: 2 },
    ];
    expect(steps.map(deriveBenchStage)).toEqual([
      'gate',
      'setup',
      'setup',
      'setup',
      'titrate',
      'calculate',
    ]);
  });
});

describe('nextSetupAction and isSetupComplete', () => {
  it('walks fill -> pipette -> medium -> warm -> null in bench order', () => {
    expect(
      nextSetupAction({ ...readyActions, buretteFilled: false, bubbleRemoved: false, titrandAdded: false, mediumAdded: false, warmOk: false }),
    ).toBe('fill');
    expect(nextSetupAction({ ...readyActions, bubbleRemoved: false, titrandAdded: false, mediumAdded: false, warmOk: false })).toBe('fill');
    expect(nextSetupAction({ ...readyActions, titrandAdded: false, mediumAdded: false, warmOk: false })).toBe('pipette');
    expect(nextSetupAction({ ...readyActions, mediumAdded: false, warmOk: false })).toBe('medium');
    expect(nextSetupAction({ ...readyActions, warmOk: false })).toBe('warm');
    expect(nextSetupAction(readyActions)).toBeNull();
  });

  it('skips warm for room-temperature presets', () => {
    expect(nextSetupAction({ ...readyActions, requiresWarmth: false, warmOk: false })).toBeNull();
    expect(isSetupComplete({ ...readyActions, requiresWarmth: false, warmOk: false })).toBe(true);
    expect(isSetupComplete({ ...readyActions, requiresWarmth: true, warmOk: false })).toBe(false);
  });
});
