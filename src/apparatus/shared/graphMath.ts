/**
 * Pure graph-layout math for the shared GraphPanel SVG primitive (zero React, zero deps).
 *
 * Deterministic and NaN-safe:
 *   - least-squares fit over >= 2 distinct-x points
 *   - 1-2-5 "nice" tick ladders for arbitrary data domains
 *   - buildGraphModel returns the complete pixel layout consumed by GraphPanel
 *     so every geometry choice is testable without a DOM.
 */

export interface GraphPoint {
  x: number;
  y: number;
  label?: string;
}

export interface GraphBox {
  width: number;
  height: number;
  pad: number;
}

export interface GraphFit {
  slope: number;
  intercept: number;
  count: number;
}

export interface NiceTicks {
  ticks: number[];
  step: number;
  lo: number;
  hi: number;
}

export interface GraphModelTick {
  value: number;
  px: number;
  label: string;
}

export interface GraphModelYTick {
  value: number;
  py: number;
  label: string;
}

export interface GraphModelPoint {
  x: number;
  y: number;
  label: string;
  offsetX: number;
  offsetY: number;
}

export interface GraphModel {
  plot: { x: number; y: number; width: number; height: number };
  xTicks: GraphModelTick[];
  yTicks: GraphModelYTick[];
  pointPx: GraphModelPoint[];
  fit: { from: { x: number; y: number }; to: { x: number; y: number } } | null;
}

export interface GraphModelOptions {
  /** Default true. When false the model carries no fit segment at all. */
  showBestFit?: boolean;
  /** Default true. When false every point label is blank. */
  showPointLabels?: boolean;
  /** Target number of major ticks per axis (default 5). */
  targetTicks?: number;
}

/** Every literal colour the GraphPanel primitive draws with (audited for zero blue). */
export const GRAPH_PANEL_HEXES: readonly string[] = [
  '#1A1412',
  '#FFF8F0',
  '#FFD83B',
  '#F3722C',
];

function tidyFloat(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value === 0) return 0;
  return Number(value.toPrecision(12));
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

/** Ordinary least squares over >= 2 distinct-x points; null otherwise. NaN-safe. */
export function leastSquaresFit(points: readonly GraphPoint[]): GraphFit | null {
  if (!Array.isArray(points) || points.length < 2) return null;
  const xs: number[] = [];
  const ys: number[] = [];
  for (const point of points) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    xs.push(point.x);
    ys.push(point.y);
  }
  const n = xs.length;
  if (n < 2) return null;

  let meanX = 0;
  let meanY = 0;
  for (let i = 0; i < n; i += 1) {
    meanX += xs[i];
    meanY += ys[i];
  }
  meanX /= n;
  meanY /= n;

  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - meanX;
    sxx += dx * dx;
    sxy += dx * (ys[i] - meanY);
  }
  if (!(sxx > 0) || !Number.isFinite(sxx)) return null;

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  if (!Number.isFinite(slope) || !Number.isFinite(intercept)) return null;
  return { slope, intercept, count: n };
}

/** Rounds a positive raw step up to the nearest 1-2-5 ladder value. */
function niceStep(rawStep: number): number {
  if (!Number.isFinite(rawStep) || rawStep <= 0) return 1;
  const exponent = Math.floor(Math.log10(rawStep));
  const fraction = rawStep / Math.pow(10, exponent);
  let niceFraction: number;
  if (fraction <= 1) niceFraction = 1;
  else if (fraction <= 2) niceFraction = 2;
  else if (fraction <= 5) niceFraction = 5;
  else niceFraction = 10;
  return tidyFloat(niceFraction * Math.pow(10, exponent));
}

/** 1-2-5 "nice" tick ladder covering [min, max] (padded to include 0 when min >= 0). Deterministic. */
export function niceTicks(min: number, max: number, targetCount = 5): NiceTicks {
  const target =
    Number.isFinite(targetCount) && targetCount >= 2 ? Math.floor(targetCount) : 5;
  let a = Number.isFinite(min) ? min : 0;
  let b = Number.isFinite(max) ? max : 0;
  if (a > b) {
    const swap = a;
    a = b;
    b = swap;
  }

  if (a === b) {
    // Constant domain: a single degenerate-but-finite ladder.
    const step = niceStep(Math.abs(a) > 0 ? Math.abs(a) / target : 1);
    const value = tidyFloat(a);
    return { ticks: [value], step, lo: value, hi: value };
  }

  // Pad to include the origin whenever the data starts at or above zero.
  if (a > 0) a = 0;

  const span = b - a;
  const step = niceStep(span / target);
  let lo = tidyFloat(Math.floor(a / step + 1e-9) * step);
  let hi = tidyFloat(Math.ceil(b / step - 1e-9) * step);
  if (!(hi > lo)) {
    lo = tidyFloat(a);
    hi = tidyFloat(b);
  }
  const usedStep = hi > lo && step > 0 ? step : niceStep(hi - lo || 1);
  const count = Math.max(1, Math.min(200, Math.round((hi - lo) / usedStep)));
  const ticks: number[] = [];
  for (let i = 0; i <= count; i += 1) {
    ticks.push(tidyFloat(lo + i * usedStep));
  }
  return { ticks, step: usedStep, lo, hi };
}

function formatTick(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 100000 || abs < 0.001) {
    return value.toExponential(1).replace('e+', 'e');
  }
  return String(Number(value.toPrecision(6)));
}

function formatPointValue(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 100000 || abs < 0.001) {
    return value.toExponential(2).replace('e+', 'e');
  }
  return String(Number(value.toPrecision(3)));
}

function defaultPointLabel(point: GraphPoint): string {
  if (typeof point.label === 'string' && point.label.length > 0) return point.label;
  return '(' + formatPointValue(point.x) + ', ' + formatPointValue(point.y) + ')';
}

function domainForAxis(min: number, max: number, target: number): NiceTicks {
  if (min === max) {
    if (min === 0) return niceTicks(0, 1, target);
    return niceTicks(Math.min(0, min), Math.max(0, max), target);
  }
  return niceTicks(min, max, target);
}

interface PlotBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Clips the best-fit line y = slope * x + intercept to the plot rectangle (data-space clip, px output). */
function clipFitToBox(
  slope: number,
  intercept: number,
  plot: PlotBox,
  xLo: number,
  xHi: number,
  yLo: number,
  yHi: number,
): { from: { x: number; y: number }; to: { x: number; y: number } } | null {
  if (!Number.isFinite(slope) || !Number.isFinite(intercept)) return null;
  const xSpan = xHi - xLo;
  const ySpan = yHi - yLo;
  if (!(xSpan > 0) || !(ySpan > 0)) return null;

  let a = xLo;
  let b = xHi;
  if (Math.abs(slope) > 1e-12) {
    const xAtYLo = (yLo - intercept) / slope;
    const xAtYHi = (yHi - intercept) / slope;
    a = Math.max(a, Math.min(xAtYLo, xAtYHi));
    b = Math.min(b, Math.max(xAtYLo, xAtYHi));
  } else if (intercept < yLo - 1e-9 || intercept > yHi + 1e-9) {
    return null;
  }
  if (!(b >= a)) return null;

  const toPx = (x: number): { x: number; y: number } => {
    const y = slope * x + intercept;
    return {
      x: tidyFloat(plot.x + clamp01((x - xLo) / xSpan) * plot.width),
      y: tidyFloat(plot.y + (1 - clamp01((y - yLo) / ySpan)) * plot.height),
    };
  };
  return { from: toPx(a), to: toPx(b) };
}

/** Pure layout model consumed by GraphPanel — testable without a DOM. */
export function buildGraphModel(
  points: readonly GraphPoint[],
  box: GraphBox,
  options: GraphModelOptions = {},
): GraphModel {
  const showBestFit = options.showBestFit !== false;
  const showPointLabels = options.showPointLabels !== false;
  const targetTicks =
    Number.isFinite(options.targetTicks) && (options.targetTicks as number) >= 2
      ? Math.floor(options.targetTicks as number)
      : 5;

  const safeWidth = Number.isFinite(box?.width) && box.width > 0 ? box.width : 1;
  const safeHeight = Number.isFinite(box?.height) && box.height > 0 ? box.height : 1;
  const rawPad = Number.isFinite(box?.pad) && box.pad > 0 ? box.pad : 0;
  const pad = Math.min(rawPad, Math.min(safeWidth, safeHeight) / 2);
  const plot: PlotBox = {
    x: pad,
    y: pad,
    width: Math.max(0, safeWidth - pad * 2),
    height: Math.max(0, safeHeight - pad * 2),
  };

  const finite: GraphPoint[] = [];
  if (Array.isArray(points)) {
    for (const point of points) {
      if (point && Number.isFinite(point.x) && Number.isFinite(point.y)) finite.push(point);
    }
  }

  let xNice: NiceTicks;
  let yNice: NiceTicks;
  if (finite.length === 0) {
    xNice = niceTicks(0, 1, targetTicks);
    yNice = niceTicks(0, 1, targetTicks);
  } else {
    let minX = finite[0].x;
    let maxX = finite[0].x;
    let minY = finite[0].y;
    let maxY = finite[0].y;
    for (const point of finite) {
      if (point.x < minX) minX = point.x;
      if (point.x > maxX) maxX = point.x;
      if (point.y < minY) minY = point.y;
      if (point.y > maxY) maxY = point.y;
    }
    xNice = domainForAxis(minX, maxX, targetTicks);
    yNice = domainForAxis(minY, maxY, targetTicks);
  }

  const xLo = xNice.lo;
  const xHi = xNice.hi;
  const yLo = yNice.lo;
  const yHi = yNice.hi;
  const xSpan = xHi - xLo;
  const ySpan = yHi - yLo;
  const xRatio = (value: number): number => (xSpan > 0 ? clamp01((value - xLo) / xSpan) : 0.5);
  const yRatio = (value: number): number => (ySpan > 0 ? clamp01((value - yLo) / ySpan) : 0.5);

  const xTicks: GraphModelTick[] = xNice.ticks.map((value) => ({
    value,
    px: tidyFloat(plot.x + xRatio(value) * plot.width),
    label: formatTick(value),
  }));

  const yTicks: GraphModelYTick[] = yNice.ticks.map((value) => ({
    value,
    py: tidyFloat(plot.y + (1 - yRatio(value)) * plot.height),
    label: formatTick(value),
  }));

  const pointPx: GraphModelPoint[] = finite.map((point, index) => {
    const px = tidyFloat(plot.x + xRatio(point.x) * plot.width);
    const py = tidyFloat(plot.y + (1 - yRatio(point.y)) * plot.height);
    const even = index % 2 === 0;
    let offsetX = even ? 8 : -8;
    let offsetY = even ? -10 : 14;
    // Keep per-point labels inside the cream plot face near the edges.
    if (offsetX > 0 && px + 64 > plot.x + plot.width) offsetX = -offsetX;
    if (offsetX < 0 && px - 64 < plot.x) offsetX = -offsetX;
    if (offsetY < 0 && py - 14 < plot.y) offsetY = -offsetY;
    if (offsetY > 0 && py + 16 > plot.y + plot.height) offsetY = -offsetY;
    return {
      x: px,
      y: py,
      label: showPointLabels ? defaultPointLabel(point) : '',
      offsetX,
      offsetY,
    };
  });

  let fit: GraphModel['fit'] = null;
  if (showBestFit) {
    const lsq = leastSquaresFit(finite);
    if (lsq) {
      fit = clipFitToBox(lsq.slope, lsq.intercept, plot, xLo, xHi, yLo, yHi);
    }
  }

  return { plot, xTicks, yTicks, pointPx, fit };
}
