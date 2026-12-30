import { describe, expect, it } from 'vitest';
import {
  LC_CM,
  MAX_OPEN_CM,
  MSD_CM,
  VSD_COUNT,
  applyZeroCorrection,
  blockVolumeCm3,
  clampJawGap,
  clampParallaxDeg,
  cm3ToM3,
  combineReading,
  computeParallaxShiftCm,
  computeScaleReading,
  computeZeroErrorCm,
  cylinderVolumeCm3,
  decomposeReading,
  formatCm,
  formatSignedCm,
  generateSpecimen,
  gradeVernierAttempt,
  pickVivaPrompt,
  sphereVolumeCm3,
  zeroErrorFromCoincidence,
} from '../engine';

describe('Vernier Callipers constants & integer decomposition', () => {
  it('defines exact Kerala SCERT least count (1 MSD = 0.1 cm, 10 VSD = 9 MSD, LC = 0.01 cm)', () => {
    expect(MSD_CM).toBe(0.1);
    expect(VSD_COUNT).toBe(10);
    expect(LC_CM).toBe(0.01);
  });

  it('decomposes tricky hundredths cleanly with zero float drift', () => {
    expect(decomposeReading(0.0)).toEqual({ totalCm: 0, hundredths: 0, msrCm: 0, vc: 0 });
    expect(decomposeReading(0.07)).toEqual({ totalCm: 0.07, hundredths: 7, msrCm: 0, vc: 7 });
    expect(decomposeReading(0.29)).toEqual({ totalCm: 0.29, hundredths: 29, msrCm: 0.2, vc: 9 });
    expect(decomposeReading(1.14)).toEqual({ totalCm: 1.14, hundredths: 114, msrCm: 1.1, vc: 4 });
    expect(decomposeReading(2.3)).toEqual({ totalCm: 2.3, hundredths: 230, msrCm: 2.3, vc: 0 });
    expect(decomposeReading(4.99)).toEqual({ totalCm: 4.99, hundredths: 499, msrCm: 4.9, vc: 9 });
    expect(formatCm(2.3)).toBe('2.30');
    expect(formatCm(-0)).toBe('0.00');
  });

  it('decomposes negative closed-jaw readings physically (MSR = -0.1, VC = 10 - |ze|)', () => {
    expect(decomposeReading(-0.03)).toEqual({ totalCm: -0.03, hundredths: -3, msrCm: -0.1, vc: 7 });
    expect(combineReading(-0.1, 7)).toBe(-0.03);
    expect(zeroErrorFromCoincidence('negative', 7)).toBe(-0.03);
    expect(zeroErrorFromCoincidence('positive', 3)).toBe(0.03);
    expect(zeroErrorFromCoincidence('none', 5)).toBe(0);
    expect(formatSignedCm(0.03)).toBe('+0.03');
    expect(formatSignedCm(-0.03)).toBe('-0.03');
    expect(formatSignedCm(0)).toBe('0.00');
  });
});

describe('zero error, parallax, clamping & deterministic specimens', () => {
  it('applies SCERT signed zero-correction convention (corrected = observed - zeroError)', () => {
    // Positive zero error +0.03 cm on a 2.14 cm object
    const posObs = computeScaleReading(2.14, 0.03, 0);
    expect(posObs.totalCm).toBe(2.17);
    expect(applyZeroCorrection(posObs.totalCm, 0.03)).toBe(2.14);

    // Negative zero error -0.03 cm on a 2.14 cm object
    const negObs = computeScaleReading(2.14, -0.03, 0);
    expect(negObs.totalCm).toBe(2.11);
    expect(applyZeroCorrection(negObs.totalCm, -0.03)).toBe(2.14);

    // Closed jaws with negative zero error -> corrected = 0.00 cm
    const closedNeg = computeScaleReading(0, -0.04, 0);
    expect(closedNeg).toEqual({ totalCm: -0.04, hundredths: -4, msrCm: -0.1, vc: 6 });
    expect(applyZeroCorrection(closedNeg.totalCm, -0.04)).toBe(0);
  });

  it('produces deterministic exam specimens within school-lab bounds', () => {
    const a = generateSpecimen(123456, 'exam');
    const b = generateSpecimen(123456, 'exam');
    const c = generateSpecimen(654321, 'exam');
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);

    for (const seed of [1, 42, 999, 77777]) {
      const d = generateSpecimen(seed, 'exam').dimensionsCm;
      expect(d['sphere-d']).toBeGreaterThanOrEqual(1.8);
      expect(d['sphere-d']).toBeLessThanOrEqual(2.8);
      expect(d['cylinder-d']).toBeGreaterThanOrEqual(1.5);
      expect(d['cylinder-d']).toBeLessThanOrEqual(2.4);
      expect(d['cylinder-h']).toBeGreaterThanOrEqual(3.0);
      expect(d['cylinder-h']).toBeLessThanOrEqual(4.8);
      expect(d['block-l']).toBeGreaterThanOrEqual(3.8);
      expect(d['block-l']).toBeLessThanOrEqual(5.8);
      expect(d['block-b']).toBeGreaterThanOrEqual(2.2);
      expect(d['block-b']).toBeLessThanOrEqual(3.5);
      expect(d['block-t']).toBeGreaterThanOrEqual(0.9);
      expect(d['block-t']).toBeLessThanOrEqual(1.8);

      const ze = computeZeroErrorCm(seed, true);
      expect(ze).not.toBe(0);
      expect(Math.abs(ze)).toBeGreaterThanOrEqual(0.01);
      expect(Math.abs(ze)).toBeLessThanOrEqual(0.05);
      expect(computeZeroErrorCm(seed, false)).toBe(0);
    }
  });

  it('enforces hard jaw stop and parallax clamping', () => {
    expect(clampJawGap(1.2, 2.14)).toBe(2.14);
    expect(clampJawGap(-1, 0)).toBe(0);
    expect(clampJawGap(99, 2.14)).toBe(MAX_OPEN_CM);

    expect(clampParallaxDeg(45)).toBe(20);
    expect(clampParallaxDeg(-50)).toBe(-20);
    expect(computeParallaxShiftCm(0, true)).toBe(0);
    expect(computeParallaxShiftCm(20, true)).toBe(0.02);
    expect(computeParallaxShiftCm(-20, true)).toBe(-0.02);
    expect(computeParallaxShiftCm(20, false)).toBe(0);
  });
});

describe('volume helpers', () => {
  it('computes sphere, cylinder, block volumes and m³ conversion accurately to 1e-6', () => {
    expect(sphereVolumeCm3(2)).toBeCloseTo((4 / 3) * Math.PI, 6);
    expect(cylinderVolumeCm3(2, 5)).toBeCloseTo(5 * Math.PI, 6);
    expect(blockVolumeCm3(4.28, 2.63, 1.25)).toBeCloseTo(14.0705, 6);
    expect(cm3ToM3(14.0705)).toBeCloseTo(1.40705e-5, 10);
    expect(sphereVolumeCm3(0)).toBe(0);
    expect(cylinderVolumeCm3(-1, 5)).toBe(0);
    expect(blockVolumeCm3(2, 3, -4)).toBe(0);
  });
});

describe('gradeVernierAttempt (18-mark DHSE rubric wiring)', () => {
  const specimen = generateSpecimen(42, 'learn');
  const dims = specimen.dimensionsCm;
  const viva = pickVivaPrompt(42);
  const perfectLogged = (Object.keys(dims) as Array<keyof typeof dims>).map((slotId) => ({
    slotId,
    correctedCm: dims[slotId],
  }));

  it('awards perfect 18/18 for accurate measurements, zero error, formulas, volumes and viva', () => {
    const result = gradeVernierAttempt({
      specimen,
      trueZeroErrorCm: 0.03,
      formulaChecks: { lcFormula: true, readingFormula: true, zeroRule: true, volumeFormulas: true },
      enteredLcCm: '0.01',
      enteredZeroErrorCm: '+0.03',
      loggedReadings: perfectLogged,
      volumes: {
        sphere: { rawValue: sphereVolumeCm3(dims['sphere-d']).toFixed(2), unit: 'cm³' },
        cylinder: { rawValue: cylinderVolumeCm3(dims['cylinder-d'], dims['cylinder-h']).toFixed(2), unit: 'cm³' },
        block: { rawValue: blockVolumeCm3(dims['block-l'], dims['block-b'], dims['block-t']).toFixed(2), unit: 'cm³' },
      },
      vivaSelectedIndex: viva.correctIndex,
      vivaCorrectIndex: viva.correctIndex,
    });
    expect(result.breakdown.earnedTotal).toBe(18);
    expect(result.breakdown.maxTotal).toBe(18);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(result.zeroErrorSignFlipped).toBe(false);
  });

  it('catches flipped zero-error sign and drops the Apparatus Setup zero-error mark', () => {
    const result = gradeVernierAttempt({
      specimen,
      trueZeroErrorCm: 0.03,
      formulaChecks: { lcFormula: true, readingFormula: true, zeroRule: true, volumeFormulas: true },
      enteredLcCm: '0.01',
      enteredZeroErrorCm: '-0.03',
      loggedReadings: perfectLogged,
      volumes: {
        sphere: { rawValue: sphereVolumeCm3(dims['sphere-d']).toFixed(2), unit: 'cm³' },
        cylinder: { rawValue: cylinderVolumeCm3(dims['cylinder-d'], dims['cylinder-h']).toFixed(2), unit: 'cm³' },
        block: { rawValue: blockVolumeCm3(dims['block-l'], dims['block-b'], dims['block-t']).toFixed(2), unit: 'cm³' },
      },
      vivaSelectedIndex: viva.correctIndex,
      vivaCorrectIndex: viva.correctIndex,
    });
    expect(result.zeroErrorSignFlipped).toBe(true);
    expect(result.notes).toContain('zero_error_sign_flipped');
    expect(result.breakdown.items.find((item) => item.id === 'setup')?.earned).toBe(1);
    expect(result.breakdown.earnedTotal).toBe(17);
  });

  it('penalizes missing/wrong unit and handles empty 0/18 with zero NaNs', () => {
    const wrongUnit = gradeVernierAttempt({
      specimen,
      trueZeroErrorCm: 0,
      formulaChecks: { lcFormula: true, readingFormula: true, zeroRule: true, volumeFormulas: true },
      enteredLcCm: '0.01',
      enteredZeroErrorCm: '0',
      loggedReadings: perfectLogged,
      volumes: {
        sphere: { rawValue: '5.13 cm', unit: 'cm³' }, // wrong unit (cm vs cm³)
        cylinder: { rawValue: cylinderVolumeCm3(dims['cylinder-d'], dims['cylinder-h']).toFixed(2), unit: 'cm³' },
        block: { rawValue: blockVolumeCm3(dims['block-l'], dims['block-b'], dims['block-t']).toFixed(2), unit: 'cm³' },
      },
      vivaSelectedIndex: viva.correctIndex,
      vivaCorrectIndex: viva.correctIndex,
    });
    expect(wrongUnit.notes).toContain('missing_or_wrong_unit');
    expect(wrongUnit.breakdown.items.find((item) => item.id === 'calculation')?.earned).toBe(2);

    const empty = gradeVernierAttempt({
      specimen,
      trueZeroErrorCm: 0,
      formulaChecks: { lcFormula: false, readingFormula: false, zeroRule: false, volumeFormulas: false },
      enteredLcCm: '',
      enteredZeroErrorCm: '',
      loggedReadings: [],
      volumes: {
        sphere: { rawValue: '', unit: 'cm³' },
        cylinder: { rawValue: '', unit: 'cm³' },
        block: { rawValue: '', unit: 'cm³' },
      },
      vivaSelectedIndex: null,
      vivaCorrectIndex: viva.correctIndex,
    });
    expect(empty.breakdown.earnedTotal).toBe(0);
    expect(empty.breakdown.verdict).toBe('empty');
    expect(Number.isNaN(empty.breakdown.percentage)).toBe(false);
  });
});
