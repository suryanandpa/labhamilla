/**
 * Pure, integer-scaled scale math shared by every graduated instrument
 * (Vernier Callipers, Screw Gauge, Burette, Metre Bridge, Thermometer, Microscope stage...).
 *
 * All tick generation runs on integers scaled by 10^precision so values like 0.1 + 0.2
 * never drift into 0.30000000000000004 and labels never show float noise.
 */

export type ScaleOrientation = 'horizontal' | 'vertical';

/** Hard cap so a mistyped tiny step can never freeze the UI. */
export const MAX_SCALE_TICKS = 2000;

export interface ScaleTickSpec {
  /** Value at the start of the scale (left / top). */
  min: number;
  /** Value at the end of the scale (right / bottom). */
  max: number;
  /** Distance between labelled major ticks (e.g. 1 for cm, 0.5 for a burette). */
  majorStep: number;
  /** Distance between the smallest ticks (e.g. 0.1 cm main scale or 0.05 mL). */
  minorStep: number;
  /** Pixel length the scale spans. */
  length: number;
}

export interface ScaleTick {
  /** Tick value in real units (clean, float-noise free). */
  value: number;
  /** Fraction along the scale in [0, 1]. */
  ratio: number;
  /** Pixel offset along the scale (ratio * length). */
  position: number;
  /** True when the tick is a labelled major tick. */
  major: boolean;
  /** Label for major ticks; empty string for minor ticks. */
  label: string;
}

/** Number of decimal places needed to write `step` exactly (handles 0.01, 1e-3, 0.25...). */
export function decimalsOf(step: number): number {
  if (!Number.isFinite(step) || step === 0) return 0;
  const text = Math.abs(step).toString().toLowerCase();
  if (text.includes('e-')) {
    const parts = text.split('e-');
    const mantissa = parts[0] ?? '';
    const exponent = Number(parts[1] ?? '0');
    const dot = mantissa.indexOf('.');
    const mantissaDecimals = dot === -1 ? 0 : mantissa.length - dot - 1;
    return mantissaDecimals + (Number.isFinite(exponent) ? exponent : 0);
  }
  const dot = text.indexOf('.');
  return dot === -1 ? 0 : text.length - dot - 1;
}

/** Removes floating-point noise without truncating real digits. */
export function tidyFloat(value: number): number {
  if (!Number.isFinite(value)) return value;
  if (value === 0) return 0;
  return Number(value.toPrecision(12));
}

/**
 * Formats an integer-scaled value (scaledValue / scale) without float drift:
 * formatTickLabel(30, 10) -> "3", formatTickLabel(205, 100) -> "2.05".
 */
export function formatScaledLabel(scaledValue: number, scale: number): string {
  const safeScale = Math.max(1, Math.round(scale));
  const rounded = Math.round(scaledValue);
  const negative = rounded < 0;
  const abs = Math.abs(rounded);
  const whole = Math.floor(abs / safeScale);
  const fraction = abs - whole * safeScale;
  const sign = negative ? '-' : '';
  if (fraction === 0) return sign + String(whole);
  const width = String(safeScale).length - 1;
  const fractionText = String(fraction).padStart(width, '0').replace(/0+$/, '');
  return sign + String(whole) + '.' + fractionText;
}

/**
 * Builds every tick between min and max (inclusive of aligned ticks) using integer math.
 * Returns an empty array for invalid specs or when the tick count would exceed MAX_SCALE_TICKS.
 * Major ticks are the values where (value - min) is a whole multiple of majorStep, so the
 * first tick is always labelled and then every majorStep along the scale.
 */
export function buildScaleTicks(spec: ScaleTickSpec): ScaleTick[] {
  const { min, max, majorStep, minorStep, length } = spec;
  if (![min, max, majorStep, minorStep, length].every(Number.isFinite)) return [];
  if (max <= min || minorStep <= 0 || majorStep <= 0 || length <= 0) return [];

  const precision = Math.max(decimalsOf(minorStep), decimalsOf(majorStep), decimalsOf(min), decimalsOf(max));
  const scale = 10 ** Math.min(precision, 9);
  const minInt = Math.round(min * scale);
  const maxInt = Math.round(max * scale);
  const minorInt = Math.round(minorStep * scale);
  const majorInt = Math.round(majorStep * scale);
  if (minorInt <= 0 || majorInt <= 0 || maxInt <= minInt) return [];

  const steps = Math.floor((maxInt - minInt) / minorInt);
  const count = steps + 1;
  if (count > MAX_SCALE_TICKS) return [];

  const span = maxInt - minInt;
  const ticks: ScaleTick[] = [];
  for (let index = 0; index < count; index += 1) {
    const scaled = minInt + index * minorInt;
    const ratio = (scaled - minInt) / span;
    const major = (index * minorInt) % majorInt === 0;
    ticks.push({
      value: scaled / scale,
      ratio,
      position: ratio * length,
      major,
      label: major ? formatScaledLabel(scaled, scale) : '',
    });
  }
  return ticks;
}

/** Maps a real value onto [0, 1] across [min, max] (unclamped; callers may clamp for drag bounds). */
export function valueToRatio(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(min) || !Number.isFinite(max) || max === min) return 0;
  return (value - min) / (max - min);
}

/** Clamped pixel position for a value along a scale of `length` pixels. */
export function valueToPosition(value: number, min: number, max: number, length: number): number {
  const ratio = Math.min(1, Math.max(0, valueToRatio(value, min, max)));
  return ratio * length;
}

/** Snaps a raw value to the nearest multiple of `step` (e.g. pointer drag -> vernier jaw position). */
export function snapToStep(value: number, step: number, min = -Infinity, max = Infinity): number {
  if (!Number.isFinite(value) || !Number.isFinite(step) || step <= 0) return Number.isFinite(value) ? value : 0;
  const precision = decimalsOf(step);
  const scale = 10 ** Math.min(precision, 9);
  const stepInt = Math.round(step * scale);
  const snappedInt = Math.round((value * scale) / stepInt) * stepInt;
  const snapped = snappedInt / scale;
  const clamped = Math.min(max, Math.max(min, snapped));
  return clamped === 0 ? 0 : clamped;
}

/** Snaps a pointer pixel offset on a scale into a clean reading value. */
export function positionToValue(
  position: number,
  length: number,
  min: number,
  max: number,
  step = 0,
): number {
  if (!Number.isFinite(position) || length <= 0 || max <= min) return min;
  const clamped = Math.min(length, Math.max(0, position));
  const raw = min + (clamped / length) * (max - min);
  const base = step > 0 ? snapToStep(raw, step, min, max) : raw;
  const clean = tidyFloat(base);
  return Math.min(max, Math.max(min, clean));
}

/**
 * Vernier least count in the same unit as `mainScaleDivision`:
 * leastCount(0.1, 10) -> 0.01 (classic 0.1 cm main scale, 10 vernier divisions).
 */
export function leastCount(mainScaleDivision: number, vernierDivisions: number): number {
  if (!Number.isFinite(mainScaleDivision) || !Number.isFinite(vernierDivisions) || vernierDivisions <= 0) {
    return 0;
  }
  return tidyFloat(mainScaleDivision / vernierDivisions);
}

/** Vernier reading = main scale reading + (coinciding division x least count), rounded to `decimals`. */
export function vernierReading(
  mainScaleReading: number,
  coincidingDivision: number,
  mainScaleDivision: number,
  vernierDivisions: number,
  decimals = 2,
): number {
  const lc = leastCount(mainScaleDivision, vernierDivisions);
  const raw = mainScaleReading + coincidingDivision * lc;
  if (!Number.isFinite(raw)) return 0;
  const factor = 10 ** Math.max(0, Math.min(9, Math.trunc(decimals)));
  return Math.round(raw * factor) / factor;
}
