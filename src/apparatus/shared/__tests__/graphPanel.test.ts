import { describe, expect, it } from 'vitest';
import {
  GRAPH_PANEL_HEXES,
  buildGraphModel,
  leastSquaresFit,
  niceTicks,
  type GraphPoint,
} from '@/apparatus/shared/graphMath';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import { mulberry32 } from '@/utils/seededRandom';

const MALAYALAM_RE = /[\u0D00-\u0D7F]/;
const BLUE_CLASS_RE =
  /\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|accent|decoration)-(?:blue|sky|cyan|indigo|teal|slate|navy|violet|purple)(?:-\d+)?\b/;
const UNSEEDED_RANDOM = 'Math.' + 'random(';

const RAW_SOURCE = import.meta.glob(['../GraphPanel.tsx', '../graphMath.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

const BOX = { width: 520, height: 336, pad: 46 };

const LEARN_POINTS: GraphPoint[] = [
  { x: 0.02, y: 0.2 },
  { x: 0.03, y: 0.3 },
  { x: 0.04, y: 0.4 },
  { x: 0.06, y: 0.6 },
  { x: 0.08, y: 0.8 },
  { x: 0.1, y: 1.0 },
];

function mantissaOf(step: number): number {
  return step / Math.pow(10, Math.floor(Math.log10(step)));
}

describe('leastSquaresFit', () => {
  it('recovers slope 10 and intercept 0 for the six LEARN points', () => {
    const fit = leastSquaresFit(LEARN_POINTS);
    expect(fit).not.toBeNull();
    if (!fit) return;
    expect(fit.slope).toBeCloseTo(10, 9);
    expect(fit.intercept).toBeCloseTo(0, 9);
    expect(fit.count).toBe(6);
  });

  it('fits a clean y = 2x line and tolerates collinear noise', () => {
    const clean = leastSquaresFit([
      { x: 0, y: 0 },
      { x: 1, y: 2 },
      { x: 2, y: 4 },
      { x: 3, y: 6 },
    ]);
    expect(clean).not.toBeNull();
    expect(clean?.slope).toBeCloseTo(2, 9);
    expect(clean?.intercept).toBeCloseTo(0, 9);

    const noisy = leastSquaresFit([
      { x: 0, y: 0.02 },
      { x: 1, y: 1.98 },
      { x: 2, y: 4.03 },
      { x: 3, y: 5.99 },
    ]);
    expect(noisy).not.toBeNull();
    expect(noisy!.slope).toBeGreaterThan(1.9);
    expect(noisy!.slope).toBeLessThan(2.1);
  });

  it('returns null for fewer than two points or all-same-x inputs', () => {
    expect(leastSquaresFit([])).toBeNull();
    expect(leastSquaresFit([{ x: 1, y: 2 }])).toBeNull();
    expect(
      leastSquaresFit([
        { x: 1, y: 2 },
        { x: 1, y: 3 },
        { x: 1, y: 4 },
      ]),
    ).toBeNull();
  });

  it('never throws and never returns NaN for garbage inputs', () => {
    expect(
      leastSquaresFit([
        { x: Number.NaN, y: 1 },
        { x: 1, y: Number.NaN },
      ]),
    ).toBeNull();

    const mixed = leastSquaresFit([
      { x: 0, y: 0 },
      { x: Number.NaN, y: 5 },
      { x: 2, y: 4 },
      { x: Number.POSITIVE_INFINITY, y: 1 },
    ]);
    expect(mixed).not.toBeNull();
    expect(Number.isFinite(mixed!.slope)).toBe(true);
    expect(Number.isFinite(mixed!.intercept)).toBe(true);
    expect(mixed!.slope).toBeCloseTo(2, 9);

    expect(leastSquaresFit(null as unknown as GraphPoint[])).toBeNull();
  });
});

describe('niceTicks', () => {
  it('pads a positive domain to include the origin and keeps a 1-2-5 step', () => {
    const ticks = niceTicks(0.02, 1.0);
    expect(ticks.lo).toBeLessThanOrEqual(0);
    expect(ticks.hi).toBeGreaterThanOrEqual(1.0);
    expect(ticks.ticks).toContain(0);
    expect(ticks.ticks.length).toBeGreaterThanOrEqual(3);
    for (const value of ticks.ticks) expect(Number.isFinite(value)).toBe(true);
    const mantissa = mantissaOf(ticks.step);
    expect([1, 2, 5].some((nice) => Math.abs(mantissa - nice) < 1e-9)).toBe(true);

    // Ascending by exactly one step, starting at lo and ending at hi.
    for (let i = 1; i < ticks.ticks.length; i += 1) {
      expect(ticks.ticks[i] - ticks.ticks[i - 1]).toBeCloseTo(ticks.step, 9);
    }
    expect(ticks.ticks[0]).toBeCloseTo(ticks.lo, 9);
    expect(ticks.ticks[ticks.ticks.length - 1]).toBeCloseTo(ticks.hi, 9);
  });

  it('uses 1-2-5 steps for several domains and is deterministic', () => {
    for (const [min, max] of [
      [0, 0.09],
      [0, 3],
      [0.01, 0.1],
      [0, 100],
      [0.02, 1.0],
    ] as const) {
      const first = niceTicks(min, max);
      const second = niceTicks(min, max);
      expect(first).toEqual(second);
      const mantissa = mantissaOf(first.step);
      expect([1, 2, 5].some((nice) => Math.abs(mantissa - nice) < 1e-9)).toBe(true);
      expect(first.lo).toBeLessThanOrEqual(min);
      expect(first.hi).toBeGreaterThanOrEqual(max);
    }
  });

  it('degrades constant inputs to a single finite ladder', () => {
    for (const value of [0, 4, -2.5]) {
      const res = niceTicks(value, value);
      expect(res.ticks).toHaveLength(1);
      expect(res.ticks[0]).toBeCloseTo(value, 9);
      expect(Number.isFinite(res.lo)).toBe(true);
      expect(Number.isFinite(res.hi)).toBe(true);
      expect(Number.isFinite(res.step)).toBe(true);
      expect(res.step).toBeGreaterThan(0);
    }
  });
});

describe('buildGraphModel', () => {
  it('places every point inside the plot box for 60 seeded random point sets', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const rng = mulberry32(seed * 7919);
      const count = 2 + Math.floor(rng() * 8);
      const points: GraphPoint[] = [];
      for (let i = 0; i < count; i += 1) {
        points.push({ x: 0.001 + rng() * 0.2, y: 0.01 + rng() * 2 });
      }
      // Guarantee a second distinct x value.
      points.push({ x: 0.001 + rng() * 0.05, y: 0.05 + rng() });

      const model = buildGraphModel(points, BOX, { showBestFit: true });
      const right = model.plot.x + model.plot.width;
      const bottom = model.plot.y + model.plot.height;
      expect(model.pointPx).toHaveLength(points.length);
      for (const point of model.pointPx) {
        expect(Number.isFinite(point.x)).toBe(true);
        expect(Number.isFinite(point.y)).toBe(true);
        expect(point.x).toBeGreaterThanOrEqual(model.plot.x - 1e-9);
        expect(point.x).toBeLessThanOrEqual(right + 1e-9);
        expect(point.y).toBeGreaterThanOrEqual(model.plot.y - 1e-9);
        expect(point.y).toBeLessThanOrEqual(bottom + 1e-9);
        expect(point.label.length).toBeGreaterThan(0);
      }
      for (const tick of model.xTicks) {
        expect(Number.isFinite(tick.value)).toBe(true);
        expect(Number.isFinite(tick.px)).toBe(true);
        expect(tick.label.length).toBeGreaterThan(0);
      }
      for (const tick of model.yTicks) {
        expect(Number.isFinite(tick.value)).toBe(true);
        expect(Number.isFinite(tick.py)).toBe(true);
        expect(tick.label.length).toBeGreaterThan(0);
      }
      if (model.fit) {
        for (const end of [model.fit.from, model.fit.to]) {
          expect(end.x).toBeGreaterThanOrEqual(model.plot.x - 1e-9);
          expect(end.x).toBeLessThanOrEqual(right + 1e-9);
          expect(end.y).toBeGreaterThanOrEqual(model.plot.y - 1e-9);
          expect(end.y).toBeLessThanOrEqual(bottom + 1e-9);
        }
      }
    }
  });

  it('omits the fit entirely when showBestFit is false (data-level exam guard)', () => {
    const model = buildGraphModel(LEARN_POINTS, BOX, { showBestFit: false });
    expect(model.fit).toBeNull();
    expect(model.pointPx).toHaveLength(6);

    const blankLabels = buildGraphModel(LEARN_POINTS, BOX, { showPointLabels: false });
    for (const point of blankLabels.pointPx) expect(point.label).toBe('');
  });

  it('clips a best-fit line to the plot box for the LEARN points', () => {
    const model = buildGraphModel(LEARN_POINTS, BOX, { showBestFit: true });
    expect(model.fit).not.toBeNull();
    if (!model.fit) return;
    const right = model.plot.x + model.plot.width;
    const bottom = model.plot.y + model.plot.height;
    for (const end of [model.fit.from, model.fit.to]) {
      expect(end.x).toBeGreaterThanOrEqual(model.plot.x - 1e-9);
      expect(end.x).toBeLessThanOrEqual(right + 1e-9);
      expect(end.y).toBeGreaterThanOrEqual(model.plot.y - 1e-9);
      expect(end.y).toBeLessThanOrEqual(bottom + 1e-9);
    }
    // Slope 10 through the origin runs from the bottom-left corner to the top-right corner.
    expect(model.fit.from.x).toBeLessThan(model.fit.to.x);
    expect(model.fit.from.y).toBeGreaterThan(model.fit.to.y);
  });

  it('handles the empty state and is deterministic for identical inputs', () => {
    const empty = buildGraphModel([], BOX);
    expect(empty.pointPx).toHaveLength(0);
    expect(empty.fit).toBeNull();
    expect(empty.xTicks.length).toBeGreaterThanOrEqual(2);
    expect(empty.yTicks.length).toBeGreaterThanOrEqual(2);

    expect(buildGraphModel(LEARN_POINTS, BOX, { showBestFit: true })).toEqual(
      buildGraphModel(LEARN_POINTS, BOX, { showBestFit: true }),
    );
  });

  it('formats readable (x, y) point labels', () => {
    const model = buildGraphModel([{ x: 0.04, y: 0.4 }], BOX);
    expect(model.pointPx[0]?.label).toBe('(0.04, 0.4)');
  });
});

describe('GraphPanel zero-blue and hygiene audits', () => {
  it('uses only non-blue six-digit hex literals', () => {
    expect(GRAPH_PANEL_HEXES.length).toBeGreaterThanOrEqual(3);
    for (const hex of GRAPH_PANEL_HEXES) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
    expect(GRAPH_PANEL_HEXES).toContain('#1A1412');
    expect(GRAPH_PANEL_HEXES).toContain('#FFD83B');
    expect(GRAPH_PANEL_HEXES).toContain('#F3722C');
  });

  it('keeps both source files free of blue utilities, external URLs, Malayalam and unseeded randomness', () => {
    const entries = Object.entries(RAW_SOURCE);
    expect(entries).toHaveLength(2);
    for (const [path, content] of entries) {
      expect(content.length, path).toBeGreaterThan(50);
      expect(BLUE_CLASS_RE.test(content), path).toBe(false);
      expect(/https?:\/\//i.test(content), path).toBe(false);
      expect(MALAYALAM_RE.test(content), path).toBe(false);
      expect(content.includes(UNSEEDED_RANDOM), path).toBe(false);
      const hexes = content.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of hexes) {
        expect(isBlueDominantHex(hex), path + ' -> ' + hex).toBe(false);
      }
    }
  });

  it('limits GraphPanel imports to ./tokens, ./graphMath (and optionally react)', () => {
    const panel = Object.entries(RAW_SOURCE).find(([path]) => path.endsWith('GraphPanel.tsx'))?.[1] ?? '';
    const math = Object.entries(RAW_SOURCE).find(([path]) => path.endsWith('graphMath.ts'))?.[1] ?? '';
    expect(panel).not.toBe('');
    expect(math).not.toBe('');

    const importSources = [...panel.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((match) => match[1]);
    expect(importSources.length).toBeGreaterThan(0);
    for (const source of importSources) {
      expect(['./tokens', './graphMath', 'react']).toContain(source);
    }
    expect(/^\s*import\s/m.test(math)).toBe(false);
    expect(panel).toContain('Record trials to plot your graph.');
    expect(panel).toContain('var(--text-primary)');
  });
});
