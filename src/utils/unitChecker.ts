/**
 * SI & lab unit checker (shared plumbing).
 * Pure, deterministic helpers used by every apparatus and the Observations panel:
 *   - parses "2.45 cm", "24.5mm", "1.2e-3 m³", "0.05 N", "10 g/L", "350 mA"
 *   - converts within compatible dimensions (length, volume, force, concentration,
 *     potential, current, resistance)
 *   - checks a typed answer against an expected value + tolerance + significant figures
 *   - counts significant figures using the standard leading/trailing-zero rules
 * English-only hints, zero dependencies, zero randomness.
 */

export type UnitDimension =
  | 'length'
  | 'volume'
  | 'force'
  | 'concentration'
  | 'potential'
  | 'current'
  | 'resistance';

export type UnitId = 'mm' | 'cm' | 'm' | 'cm³' | 'm³' | 'mL' | 'L' | 'N' | 'g/L' | 'V' | 'A' | 'mA' | 'µA' | 'Ω';

interface UnitDefinition {
  id: UnitId;
  dimension: UnitDimension;
  /** Multiplier into the dimension's base unit (length: m, volume: L, force: N, concentration: g/L, potential: V, current: A, resistance: Ω). */
  toBase: number;
}

export const UNIT_CATALOG: Readonly<Record<UnitId, UnitDefinition>> = {
  mm: { id: 'mm', dimension: 'length', toBase: 0.001 },
  cm: { id: 'cm', dimension: 'length', toBase: 0.01 },
  m: { id: 'm', dimension: 'length', toBase: 1 },
  'cm³': { id: 'cm³', dimension: 'volume', toBase: 0.001 },
  'm³': { id: 'm³', dimension: 'volume', toBase: 1000 },
  mL: { id: 'mL', dimension: 'volume', toBase: 0.001 },
  L: { id: 'L', dimension: 'volume', toBase: 1 },
  N: { id: 'N', dimension: 'force', toBase: 1 },
  'g/L': { id: 'g/L', dimension: 'concentration', toBase: 1 },
  V: { id: 'V', dimension: 'potential', toBase: 1 },
  A: { id: 'A', dimension: 'current', toBase: 1 },
  mA: { id: 'mA', dimension: 'current', toBase: 0.001 },
  'µA': { id: 'µA', dimension: 'current', toBase: 1e-6 },
  'Ω': { id: 'Ω', dimension: 'resistance', toBase: 1 },
};

export const UNIT_IDS: readonly UnitId[] = [
  'mm',
  'cm',
  'm',
  'cm³',
  'm³',
  'mL',
  'L',
  'N',
  'g/L',
  'V',
  'A',
  'mA',
  'Ω',
  'µA',
];

/** Loose spellings/ASCII forms accepted by the parser, mapped to canonical unit ids. */
const UNIT_ALIASES: Readonly<Record<string, UnitId>> = {
  mm: 'mm',
  cm: 'cm',
  m: 'm',
  'cm³': 'cm³',
  cm3: 'cm³',
  'cm^3': 'cm³',
  cc: 'cm³',
  'm³': 'm³',
  m3: 'm³',
  'm^3': 'm³',
  ml: 'mL',
  l: 'L',
  litre: 'L',
  liter: 'L',
  n: 'N',
  newton: 'N',
  newtons: 'N',
  'g/l': 'g/L',
  'gm/l': 'g/L',
  'g/litre': 'g/L',
  'g/liter': 'g/L',
  v: 'V',
  volt: 'V',
  volts: 'V',
  a: 'A',
  amp: 'A',
  ampere: 'A',
  amperes: 'A',
  ma: 'mA',
  milliamp: 'mA',
  milliamps: 'mA',
  milliampere: 'mA',
  milliamperes: 'mA',
  'µa': 'µA',
  ua: 'µA',
  microamp: 'µA',
  microamps: 'µA',
  microampere: 'µA',
  microamperes: 'µA',
  ω: 'Ω',
  ohm: 'Ω',
  ohms: 'Ω',
};

const DIMENSION_LABELS: Readonly<Record<UnitDimension, string>> = {
  length: 'length',
  volume: 'volume',
  force: 'force',
  concentration: 'concentration',
  potential: 'potential difference',
  current: 'electric current',
  resistance: 'resistance',
};

const NUMBER_PATTERN = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/;

/** Trims float noise (e.g. 2.5400000000000005 -> 2.54) without losing tiny values. */
function tidy(value: number): number {
  if (!Number.isFinite(value)) return value;
  if (value === 0) return 0;
  return Number(value.toPrecision(12));
}

/** Maps typed unit text (any case/alias) to a canonical unit id, or null when unknown. */
export function normalizeUnit(raw: string): UnitId | null {
  const key = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (!key) return null;
  if (key in UNIT_CATALOG) return key as UnitId;
  return UNIT_ALIASES[key] ?? null;
}

/** All units belonging to one dimension, in ascending size order. */
export function unitsForDimension(dimension: UnitDimension): UnitId[] {
  return UNIT_IDS.filter((id) => UNIT_CATALOG[id].dimension === dimension);
}

export interface ParsedMeasurement {
  /** Numeric value exactly as typed. */
  value: number;
  /** Canonical unit id, or null when no unit was typed or the unit is unknown. */
  unit: UnitId | null;
  /** Raw unit text exactly as typed (trimmed); '' when no unit was given. */
  unitRaw: string;
  /** True when unitRaw is non-empty but not a supported unit. */
  unknownUnit: boolean;
  /** The numeric token alone (used for significant-figure counting). */
  numericText: string;
}

/**
 * Parses "2.45 cm", "24.5mm", "1.2e-3 m³", ".5 L", "10 g/L".
 * Returns null when the text does not start with a finite number.
 */
export function parseMeasurement(input: string): ParsedMeasurement | null {
  const text = input.trim().replace(/\u2212/g, '-'); // unicode minus
  if (!text) return null;
  const match = NUMBER_PATTERN.exec(text);
  if (!match) return null;
  const numericText = match[1] ?? '';
  const value = Number(numericText);
  if (!Number.isFinite(value)) return null;
  const unitRaw = (match[2] ?? '').trim();
  // Reject malformed numeric tails like "1.2.3", "1e", or "1.5e+" instead of treating them as units.
  if (unitRaw && (/^[.0-9]/.test(unitRaw) || /^[eE][+-]?(?:\d|$)/.test(unitRaw))) {
    return null;
  }
  const unit = unitRaw ? normalizeUnit(unitRaw) : null;
  return {
    value,
    unit,
    unitRaw,
    unknownUnit: unitRaw.length > 0 && unit === null,
    numericText,
  };
}

/**
 * Converts a value between two units of the same dimension.
 * Returns null for incompatible dimensions (e.g. cm -> N) or non-finite input.
 * 1 cm³ === 1 mL and 1 m³ === 1000 L because both are volume units.
 */
export function convertUnit(value: number, from: UnitId, to: UnitId): number | null {
  if (!Number.isFinite(value)) return null;
  const source = UNIT_CATALOG[from];
  const target = UNIT_CATALOG[to];
  if (source.dimension !== target.dimension) return null;
  return tidy((value * source.toBase) / target.toBase);
}

/** Formats a value with its unit for hints and readouts (e.g. "2.45 cm"). */
export function formatWithUnit(value: number, unit: UnitId): string {
  const rounded = tidy(value);
  return String(rounded) + ' ' + unit;
}

/**
 * Counts significant figures in a number or numeric string.
 * Rules: leading zeros do not count; trailing zeros count only when a decimal point is present;
 * scientific-notation exponents never count. Zero itself counts as 1 ("0.00" -> 2, "0" -> 1).
 */
export function countSignificantFigures(input: string | number): number {
  const raw = typeof input === 'number' ? String(input) : input.trim();
  if (!raw) return 0;
  const parsed = parseMeasurement(raw);
  const numericText = parsed ? parsed.numericText : raw;
  const mantissa = numericText.replace(/^[+-]/, '').split(/[eE]/)[0] ?? '';
  if (!/\d/.test(mantissa)) return 0;

  const hasDecimalPoint = mantissa.includes('.');
  const digits = mantissa.replace('.', '').replace(/^0+/, '');

  if (digits.length === 0) {
    // All zeros: precision is given by decimal places when written with a point, else 1.
    if (!hasDecimalPoint) return 1;
    const fraction = mantissa.split('.')[1] ?? '';
    return Math.max(1, fraction.length);
  }

  if (hasDecimalPoint) return digits.length;

  // No decimal point: trailing zeros in an integer are placeholders, not significant.
  return digits.replace(/0+$/, '').length;
}

export type MeasurementStatus =
  | 'ok'
  | 'close'
  | 'wrong'
  | 'invalid'
  | 'missing-unit'
  | 'unsupported-unit'
  | 'unit-mismatch';

export interface CheckExpectation {
  /** Expected value expressed in `unit`. */
  value: number;
  /** Canonical unit the expected value is written in. */
  unit: UnitId;
  /** Allowed absolute deviation in `unit`. Defaults to 0 (exact to the last digit). */
  tolerance?: number;
  /** Allowed relative deviation as a fraction (e.g. 0.02 for ±2% of |expected|). */
  relativeTolerance?: number;
  /** When set, the student's typed answer must carry exactly this many significant figures. */
  sigFigs?: number;
}

export interface MeasurementCheck {
  status: MeasurementStatus;
  /** True only for status === 'ok'. */
  ok: boolean;
  /** Student value converted into the expected unit, or null when unparseable / incompatible. */
  valueInExpectedUnit: number | null;
  /** True when a compatible unit different from the expected unit was entered (e.g. mm vs cm). */
  unitConverted: boolean;
  /** Absolute difference from the expected value in the expected unit, or null. */
  difference: number | null;
  /** Significant figures counted from the typed answer, or null when unparseable. */
  sigFigs: number | null;
  /** True when no sig-fig rule was set or the count matches. */
  sigFigsOk: boolean;
  /** Plain-English, actionable hint shown beside the input. */
  hint: string;
}

/**
 * Validates one student reading against an expected value, unit, tolerance and (optionally)
 * significant-figure count. Never throws and never returns NaN.
 */
export function checkMeasurement(input: string, expectation: CheckExpectation): MeasurementCheck {
  const sigFigTarget = expectation.sigFigs;
  const parsed = parseMeasurement(input);
  const base = {
    valueInExpectedUnit: null as number | null,
    unitConverted: false,
    difference: null as number | null,
    sigFigs: null as number | null,
    sigFigsOk: true,
  };

  if (!parsed) {
    return {
      ...base,
      status: 'invalid',
      ok: false,
      hint: 'Type a number with its unit, like 2.45 cm.',
    };
  }

  const sigFigs = countSignificantFigures(parsed.numericText);
  const sigFigsOk = sigFigTarget === undefined || sigFigs === sigFigTarget;

  if (parsed.unknownUnit) {
    return {
      ...base,
      sigFigs,
      sigFigsOk,
      status: 'unsupported-unit',
      ok: false,
      hint:
        '"' +
        parsed.unitRaw +
        '" is not a unit used here. This column expects ' +
        expectation.unit +
        '; supported units are ' +
        UNIT_IDS.join(', ') +
        '.',
    };
  }

  if (parsed.unit === null) {
    const valueInExpectedUnit = tidy(parsed.value);
    const difference = tidy(Math.abs(valueInExpectedUnit - expectation.value));
    return {
      valueInExpectedUnit,
      unitConverted: false,
      difference,
      sigFigs,
      sigFigsOk,
      status: 'missing-unit',
      ok: false,
      hint:
        'Add the unit: write it like ' +
        formatWithUnit(parsed.value, expectation.unit) +
        ' (this column uses ' +
        expectation.unit +
        ').',
    };
  }

  const expectedDef = UNIT_CATALOG[expectation.unit];
  const actualDef = UNIT_CATALOG[parsed.unit];
  if (expectedDef.dimension !== actualDef.dimension) {
    return {
      ...base,
      sigFigs,
      sigFigsOk,
      status: 'unit-mismatch',
      ok: false,
      hint:
        parsed.unit +
        ' measures ' +
        DIMENSION_LABELS[actualDef.dimension] +
        ', but this column needs ' +
        expectation.unit +
        ' (a ' +
        DIMENSION_LABELS[expectedDef.dimension] +
        ' unit).',
    };
  }

  const converted = convertUnit(parsed.value, parsed.unit, expectation.unit);
  if (converted === null) {
    return {
      ...base,
      sigFigs,
      sigFigsOk,
      status: 'unit-mismatch',
      ok: false,
      hint: 'That unit cannot be converted to ' + expectation.unit + '.',
    };
  }

  const absTolerance = Math.max(0, Number.isFinite(expectation.tolerance) ? (expectation.tolerance ?? 0) : 0);
  const relFraction = Math.max(
    0,
    Number.isFinite(expectation.relativeTolerance) ? (expectation.relativeTolerance ?? 0) : 0,
  );
  const tolerance = Math.max(absTolerance, relFraction * Math.abs(expectation.value));
  const epsilon = 1e-9 * Math.max(1, Math.abs(expectation.value), tolerance);
  const difference = tidy(Math.abs(converted - expectation.value));
  const withinTolerance = difference <= tolerance + epsilon;
  const unitConverted = parsed.unit !== expectation.unit;
  const valueText = formatWithUnit(converted, expectation.unit);
  const expectedText = formatWithUnit(expectation.value, expectation.unit);

  if (withinTolerance && sigFigsOk) {
    const toleranceText =
      tolerance > 0 ? ' (within ±' + formatWithUnit(tolerance, expectation.unit) + ')' : '';
    const convertedNote = unitConverted ? ' Converted from ' + parsed.unit + '.' : '';
    return {
      status: 'ok',
      ok: true,
      valueInExpectedUnit: converted,
      unitConverted,
      difference,
      sigFigs,
      sigFigsOk,
      hint: 'Spot on! ' + valueText + ' matches ' + expectedText + toleranceText + '.' + convertedNote,
    };
  }

  if (withinTolerance && !sigFigsOk) {
    return {
      status: 'close',
      ok: false,
      valueInExpectedUnit: converted,
      unitConverted,
      difference,
      sigFigs,
      sigFigsOk,
      hint:
        'Value is right, but this column expects ' +
        sigFigTarget +
        ' significant figure' +
        (sigFigTarget === 1 ? '' : 's') +
        ' and you wrote ' +
        sigFigs +
        '.',
    };
  }

  const offBy = 'Off by ' + formatWithUnit(difference, expectation.unit) + '.';
  const fix = 'Expected ' + expectedText + '; you entered ' + valueText + '.';
  const sigNote = sigFigsOk
    ? ''
    : ' Also use ' + sigFigTarget + ' significant figure' + (sigFigTarget === 1 ? '' : 's') + ' (you wrote ' + sigFigs + ').';

  return {
    status: 'wrong',
    ok: false,
    valueInExpectedUnit: converted,
    unitConverted,
    difference,
    sigFigs,
    sigFigsOk,
    hint: offBy + ' ' + fix + sigNote,
  };
}
