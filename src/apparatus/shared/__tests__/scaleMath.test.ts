import { describe, expect, it } from 'vitest';
import {
  MAX_SCALE_TICKS,
  buildScaleTicks,
  decimalsOf,
  formatScaledLabel,
  leastCount,
  positionToValue,
  snapToStep,
  tidyFloat,
  valueToPosition,
  valueToRatio,
  vernierReading,
} from '../scaleMath';
import { isBlueDominantHex, listApparatusTokenHexes } from '../tokens';

describe('scaleMath helpers', () => {
  it('computes decimal precision cleanly including scientific notation', () => {
    expect(decimalsOf(1)).toBe(0);
    expect(decimalsOf(0.1)).toBe(1);
    expect(decimalsOf(0.01)).toBe(2);
    expect(decimalsOf(0.25)).toBe(2);
    expect(decimalsOf(1e-3)).toBe(3);
    expect(decimalsOf(0)).toBe(0);
  });

  it('removes float drift and formats integer-scaled labels', () => {
    expect(tidyFloat(0.1 + 0.2)).toBe(0.3);
    expect(formatScaledLabel(30, 10)).toBe('3');
    expect(formatScaledLabel(205, 100)).toBe('2.05');
    expect(formatScaledLabel(-5, 10)).toBe('-0.5');
  });

  it('builds drift-free ticks across positive and negative ranges', () => {
    const ticks = buildScaleTicks({ min: 0, max: 1, majorStep: 0.5, minorStep: 0.1, length: 100 });
    expect(ticks).toHaveLength(11);
    expect(ticks[3]?.value).toBe(0.3);
    expect(ticks[0]).toMatchObject({ value: 0, ratio: 0, position: 0, major: true, label: '0' });
    expect(ticks[5]).toMatchObject({ value: 0.5, ratio: 0.5, position: 50, major: true, label: '0.5' });
    expect(ticks[10]).toMatchObject({ value: 1, ratio: 1, position: 100, major: true, label: '1' });

    const neg = buildScaleTicks({ min: -1, max: 1, majorStep: 1, minorStep: 0.5, length: 200 });
    expect(neg.map((t) => t.label)).toEqual(['-1', '', '0', '', '1']);
  });

  it('returns empty array for invalid specs or specs exceeding MAX_SCALE_TICKS', () => {
    expect(buildScaleTicks({ min: 5, max: 2, majorStep: 1, minorStep: 0.1, length: 100 })).toEqual([]);
    expect(buildScaleTicks({ min: 0, max: 10, majorStep: 1, minorStep: 0, length: 100 })).toEqual([]);
    expect(buildScaleTicks({ min: 0, max: 10, majorStep: 1, minorStep: 0.1, length: 0 })).toEqual([]);
    expect(
      buildScaleTicks({
        min: 0,
        max: MAX_SCALE_TICKS + 10,
        majorStep: 100,
        minorStep: 1,
        length: 1000,
      }),
    ).toEqual([]);
  });

  it('maps between values and pixel positions and snaps cleanly without -0', () => {
    expect(valueToRatio(2.5, 0, 10)).toBe(0.25);
    expect(valueToPosition(15, 0, 10, 200)).toBe(200);
    expect(valueToPosition(-3, 0, 10, 200)).toBe(0);
    expect(snapToStep(2.347, 0.01, 0, 15)).toBe(2.35);
    expect(Object.is(snapToStep(-0.01, 0.1), 0)).toBe(true);
    expect(positionToValue(50, 100, 0, 10, 0.5)).toBe(5);
  });

  it('computes Vernier least count and readings accurately', () => {
    expect(leastCount(0.1, 10)).toBe(0.01);
    expect(vernierReading(2.4, 5, 0.1, 10, 2)).toBe(2.45);
    expect(leastCount(0.1, 0)).toBe(0);
  });
});

describe('APPARATUS_TOKENS zero-blue check', () => {
  it('contains zero blue-dominant hex literals', () => {
    const hexes = listApparatusTokenHexes();
    expect(hexes.length).toBeGreaterThan(10);
    const blueHits = hexes.filter((hex) => isBlueDominantHex(hex));
    expect(blueHits).toEqual([]);
  });

  it('detects blue-dominant hexes accurately while allowing greyscale', () => {
    expect(isBlueDominantHex('#0000FF')).toBe(true);
    expect(isBlueDominantHex('#3B82F6')).toBe(true);
    expect(isBlueDominantHex('#808080')).toBe(false);
    expect(isBlueDominantHex('#FFA559')).toBe(false);
  });
});
