import { describe, expect, it } from 'vitest';
import {
  PHYSICS_EXPERIMENT_RUBRIC,
  clampEarned,
  gradeAttempt,
  gradeChecklist,
  gradePhysicsAttempt,
  scorePhysicsSubmission,
} from '../rubricGrader';
import { checkMeasurement } from '../unitChecker';

describe('PHYSICS_EXPERIMENT_RUBRIC', () => {
  it('matches the Kerala DHSE 18-mark split (5 + 2 + 6 + 4 + 1)', () => {
    expect(PHYSICS_EXPERIMENT_RUBRIC.map((item) => item.maxMarks)).toEqual([5, 2, 6, 4, 1]);
    const total = PHYSICS_EXPERIMENT_RUBRIC.reduce((sum, item) => sum + item.maxMarks, 0);
    expect(total).toBe(18);
  });
});

describe('clampEarned', () => {
  it('sanitizes NaN, Infinity, negatives, and over-max marks', () => {
    expect(clampEarned(Number.NaN, 5)).toBe(0);
    expect(clampEarned(Number.POSITIVE_INFINITY, 5)).toBe(0);
    expect(clampEarned(Number.NEGATIVE_INFINITY, 5)).toBe(0);
    expect(clampEarned(-3, 5)).toBe(0);
    expect(clampEarned(9, 5)).toBe(5);
    expect(clampEarned(3.456, 5)).toBe(3.46);
    expect(clampEarned(2, 0)).toBe(0);
  });
});

describe('gradeAttempt / gradePhysicsAttempt', () => {
  it('awards full 18/18 distinction cleanly', () => {
    const result = gradePhysicsAttempt({
      formula: 5,
      setup: 2,
      performance: 6,
      calculation: 4,
      viva: 1,
    });
    expect(result.earnedTotal).toBe(18);
    expect(result.maxTotal).toBe(18);
    expect(result.percentage).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.verdict).toBe('distinction');
    expect(result.items.every((item) => item.full && !item.zero)).toBe(true);
  });

  it('handles empty 0/18 attempts without NaN', () => {
    const result = gradePhysicsAttempt({});
    expect(result.earnedTotal).toBe(0);
    expect(result.maxTotal).toBe(18);
    expect(result.percentage).toBe(0);
    expect(result.passed).toBe(false);
    expect(result.verdict).toBe('empty');
    expect(result.items.every((item) => item.zero && Number.isFinite(item.ratio))).toBe(true);
  });

  it('handles pass boundary (50%) and needs-practice below 50%', () => {
    const passAtHalf = gradePhysicsAttempt({ formula: 5, setup: 2, performance: 2 });
    expect(passAtHalf.earnedTotal).toBe(9);
    expect(passAtHalf.percentage).toBe(50);
    expect(passAtHalf.passed).toBe(true);
    expect(passAtHalf.verdict).toBe('pass');

    const belowHalf = gradePhysicsAttempt({ formula: 5, setup: 2, performance: 1 });
    expect(belowHalf.earnedTotal).toBe(8);
    expect(belowHalf.percentage).toBe(44);
    expect(belowHalf.passed).toBe(false);
    expect(belowHalf.verdict).toBe('needs-practice');
  });

  it('guards against untrusted NaN/negative/over-max inputs and zero-max rubrics', () => {
    const messy = gradeAttempt({
      rubric: PHYSICS_EXPERIMENT_RUBRIC,
      earned: {
        formula: 99,
        setup: -5,
        performance: Number.NaN,
        calculation: Number.POSITIVE_INFINITY,
        viva: 1,
      },
      feedback: { setup: 'Missed zeroing check' },
    });
    expect(messy.earnedTotal).toBe(6);
    expect(messy.items[0]?.earned).toBe(5);
    expect(messy.items[1]?.earned).toBe(0);
    expect(messy.items[1]?.feedback).toBe('Missed zeroing check');
    expect(messy.items[2]?.earned).toBe(0);
    expect(messy.items[3]?.earned).toBe(0);
    expect(messy.items[4]?.earned).toBe(1);

    const emptyRubric = gradeAttempt({ rubric: [], earned: {} });
    expect(emptyRubric.percentage).toBe(0);
    expect(emptyRubric.verdict).toBe('empty');
  });

  it('scores boolean checklists cleanly', () => {
    const res = gradeChecklist(PHYSICS_EXPERIMENT_RUBRIC, {
      formula: true,
      setup: true,
      performance: false,
      calculation: false,
      viva: true,
    });
    expect(res.earnedTotal).toBe(8);
    expect(res.maxTotal).toBe(18);
  });
});

describe('scorePhysicsSubmission', () => {
  it('awards full 18/18 when procedure, trials, final result and viva are accurate', () => {
    const result = scorePhysicsSubmission({
      formulaConfirmed: true,
      setupComplete: true,
      readingCount: 3,
      observationAccuracy: 1,
      finalResult: checkMeasurement('2.45 cm', { value: 2.45, unit: 'cm', tolerance: 0.01, sigFigs: 3 }),
      vivaCorrect: true,
    });
    expect(result.earnedTotal).toBe(18);
    expect(result.verdict).toBe('distinction');
  });

  it('deducts partial marks for missing SI unit and explains why', () => {
    const result = scorePhysicsSubmission({
      formulaConfirmed: true,
      setupComplete: true,
      readingCount: 3,
      observationAccuracy: 1,
      finalResult: checkMeasurement('2.45', { value: 2.45, unit: 'cm', tolerance: 0.01 }),
      vivaCorrect: true,
    });
    const calc = result.items.find((item) => item.id === 'calculation');
    expect(calc?.earned).toBe(2.5);
    expect(calc?.feedback).toContain('Missing SI unit');
    expect(result.earnedTotal).toBe(16.5);
  });

  it('deducts partial marks for sig-fig mismatch and out-of-tolerance calculations', () => {
    const sigMismatch = scorePhysicsSubmission({
      formulaConfirmed: true,
      setupComplete: true,
      readingCount: 3,
      observationAccuracy: 1,
      finalResult: checkMeasurement('2.450 cm', { value: 2.45, unit: 'cm', sigFigs: 3 }),
      vivaCorrect: false,
    });
    expect(sigMismatch.items.find((item) => item.id === 'calculation')?.earned).toBe(3);

    const outOfTol = scorePhysicsSubmission({
      formulaConfirmed: true,
      setupComplete: true,
      readingCount: 2,
      requiredReadings: 3,
      observationAccuracy: 0.5,
      finalResult: checkMeasurement('3.90 cm', { value: 2.45, unit: 'cm', tolerance: 0.02, sigFigs: 3 }),
      vivaCorrect: false,
    });
    expect(outOfTol.items.find((item) => item.id === 'performance')?.earned).toBe(2.67);
    expect(outOfTol.items.find((item) => item.id === 'calculation')?.earned).toBe(1);
    expect(outOfTol.earnedTotal).toBe(10.67);
  });

  it('scores zero cleanly when submission is completely empty', () => {
    const empty = scorePhysicsSubmission({
      formulaConfirmed: false,
      setupComplete: false,
      readingCount: 0,
      observationAccuracy: 0,
      finalResult: null,
      vivaCorrect: false,
    });
    expect(empty.earnedTotal).toBe(0);
    expect(empty.verdict).toBe('empty');
  });
});
