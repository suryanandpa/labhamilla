import { describe, expect, it } from 'vitest';
import { fitRackLabel } from '../TestTubeRackSvg';

const MAX_W = 52;
const MAX_FONT = 10.5;
const MIN_FONT = 7.6;
const CHAR_RATIO = 0.6;

describe('test-tube-rack reagent plate label fitting', () => {
  it('keeps short reagent labels whole and readable', () => {
    const fitted = fitRackLabel('NaOH', MAX_W, MAX_FONT, MIN_FONT);
    expect(fitted.text).toBe('NaOH');
    expect(fitted.fontSize).toBeGreaterThanOrEqual(MIN_FONT);
    expect(fitted.fontSize).toBeLessThanOrEqual(MAX_FONT);
  });

  it('shrinks and then word-truncates long labels so they stay inside the plate', () => {
    for (const label of ['Conc. H₂SO₄', '(NH₄)₂HPO₄', 'Ammonium molybdate reagent', 'Dilute hydrochloric acid']) {
      const fitted = fitRackLabel(label, MAX_W, MAX_FONT, MIN_FONT);
      expect(fitted.fontSize).toBeGreaterThanOrEqual(MIN_FONT);
      expect(fitted.fontSize).toBeLessThanOrEqual(MAX_FONT);
      expect(fitted.text.length * fitted.fontSize * CHAR_RATIO).toBeLessThanOrEqual(MAX_W + 1e-6);
      expect(fitted.text.length).toBeGreaterThan(0);
      if (fitted.text.length < label.length) {
        expect(fitted.text.endsWith('…')).toBe(true);
        expect(fitted.text.length).toBeGreaterThan(1);
      }
    }
  });

  it('uses a wider font allowance for the given-salt bottle plate', () => {
    const fitted = fitRackLabel('Given salt', 74, 11, 8);
    expect(fitted.text).toBe('Given salt');
    expect(fitted.fontSize).toBeGreaterThanOrEqual(8);
    expect(fitted.fontSize).toBeLessThanOrEqual(11);
  });
});
