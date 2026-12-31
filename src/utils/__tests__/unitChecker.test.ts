import { describe, expect, it } from 'vitest';
import {
  checkMeasurement,
  convertUnit,
  countSignificantFigures,
  formatWithUnit,
  normalizeUnit,
  parseMeasurement,
  unitsForDimension,
} from '../unitChecker';

describe('normalizeUnit', () => {
  it('normalizes canonical units and common aliases case-insensitively', () => {
    expect(normalizeUnit('cm')).toBe('cm');
    expect(normalizeUnit('  MM  ')).toBe('mm');
    expect(normalizeUnit('m')).toBe('m');
    expect(normalizeUnit('cm3')).toBe('cm³');
    expect(normalizeUnit('cm^3')).toBe('cm³');
    expect(normalizeUnit('cc')).toBe('cm³');
    expect(normalizeUnit('m3')).toBe('m³');
    expect(normalizeUnit('m^3')).toBe('m³');
    expect(normalizeUnit('ml')).toBe('mL');
    expect(normalizeUnit('L')).toBe('L');
    expect(normalizeUnit('litre')).toBe('L');
    expect(normalizeUnit('newton')).toBe('N');
    expect(normalizeUnit('g / l')).toBe('g/L');
    expect(normalizeUnit('g/litre')).toBe('g/L');
  });

  it('returns null for empty or unknown units', () => {
    expect(normalizeUnit('')).toBeNull();
    expect(normalizeUnit('   ')).toBeNull();
    expect(normalizeUnit('kg')).toBeNull();
    expect(normalizeUnit('potato')).toBeNull();
  });

  it('lists units grouped by dimension', () => {
    expect(unitsForDimension('length')).toEqual(['mm', 'cm', 'm']);
    expect(unitsForDimension('volume')).toEqual(['cm³', 'm³', 'mL', 'L']);
    expect(unitsForDimension('force')).toEqual(['N']);
    expect(unitsForDimension('concentration')).toEqual(['g/L']);
  });
});

describe('parseMeasurement', () => {
  it('parses decimals, leading/trailing zeros, scientific notation, and unicode minus', () => {
    expect(parseMeasurement('2.45 cm')).toEqual({
      value: 2.45,
      unit: 'cm',
      unitRaw: 'cm',
      unknownUnit: false,
      numericText: '2.45',
    });
    expect(parseMeasurement('0.0200 mm')).toEqual({
      value: 0.02,
      unit: 'mm',
      unitRaw: 'mm',
      unknownUnit: false,
      numericText: '0.0200',
    });
    expect(parseMeasurement('1.5e-3 m³')).toEqual({
      value: 0.0015,
      unit: 'm³',
      unitRaw: 'm³',
      unknownUnit: false,
      numericText: '1.5e-3',
    });
    expect(parseMeasurement('2.5E+2 mL')?.value).toBe(250);
    expect(parseMeasurement('.5 L')?.value).toBe(0.5);
    expect(parseMeasurement('\u22122.4 cm')?.value).toBe(-2.4);
    expect(parseMeasurement('24.5mm')?.unit).toBe('mm');
    expect(parseMeasurement('10 g/L')?.unit).toBe('g/L');
  });

  it('flags unknown units separately from unparseable numbers', () => {
    expect(parseMeasurement('4.2 ft')).toMatchObject({
      value: 4.2,
      unit: null,
      unitRaw: 'ft',
      unknownUnit: true,
    });
    expect(parseMeasurement('4.2')).toMatchObject({
      value: 4.2,
      unit: null,
      unitRaw: '',
      unknownUnit: false,
    });
  });

  it('rejects invalid strings and malformed numeric tails', () => {
    expect(parseMeasurement('')).toBeNull();
    expect(parseMeasurement('   ')).toBeNull();
    expect(parseMeasurement('abc')).toBeNull();
    expect(parseMeasurement('NaN cm')).toBeNull();
    expect(parseMeasurement('Infinity m')).toBeNull();
    expect(parseMeasurement('-')).toBeNull();
    expect(parseMeasurement('1.2.3 cm')).toBeNull();
    expect(parseMeasurement('1e')).toBeNull();
    expect(parseMeasurement('1.5e+')).toBeNull();
  });
});

describe('convertUnit', () => {
  it('converts across compatible SI and lab units cleanly', () => {
    expect(convertUnit(1, 'm', 'cm')).toBe(100);
    expect(convertUnit(1, 'm', 'mm')).toBe(1000);
    expect(convertUnit(24.5, 'mm', 'cm')).toBe(2.45);
    expect(convertUnit(100, 'cm³', 'mL')).toBe(100);
    expect(convertUnit(1, 'm³', 'L')).toBe(1000);
    expect(convertUnit(250, 'mL', 'L')).toBe(0.25);
    expect(convertUnit(5, 'N', 'N')).toBe(5);
    expect(convertUnit(12.6, 'g/L', 'g/L')).toBe(12.6);
  });

  it('returns null for incompatible dimensions or non-finite inputs', () => {
    expect(convertUnit(10, 'cm', 'N')).toBeNull();
    expect(convertUnit(10, 'mL', 'g/L')).toBeNull();
    expect(convertUnit(Number.NaN, 'cm', 'mm')).toBeNull();
    expect(convertUnit(Number.POSITIVE_INFINITY, 'm', 'cm')).toBeNull();
  });

  it('formats measurements cleanly', () => {
    expect(formatWithUnit(2.5400000000000005, 'cm')).toBe('2.54 cm');
  });
});

describe('countSignificantFigures', () => {
  it('applies standard leading zero, trailing zero, and scientific notation rules', () => {
    expect(countSignificantFigures('0.0200')).toBe(3);
    expect(countSignificantFigures('0.0200 cm')).toBe(3);
    expect(countSignificantFigures('1200')).toBe(2);
    expect(countSignificantFigures('1200.')).toBe(4);
    expect(countSignificantFigures('1.50e-3')).toBe(3);
    expect(countSignificantFigures('1.5e-3')).toBe(2);
    expect(countSignificantFigures('10.05')).toBe(4);
    expect(countSignificantFigures('0')).toBe(1);
    expect(countSignificantFigures('000')).toBe(1);
    expect(countSignificantFigures('0.00')).toBe(2);
    expect(countSignificantFigures(1e-4)).toBe(1);
    expect(countSignificantFigures(1e-7)).toBe(1);
    expect(countSignificantFigures('abc')).toBe(0);
    expect(countSignificantFigures('')).toBe(0);
  });
});

describe('checkMeasurement', () => {
  it('passes exact matches and compatible unit conversions', () => {
    const exact = checkMeasurement('2.45 cm', { value: 2.45, unit: 'cm', sigFigs: 3 });
    expect(exact).toMatchObject({
      status: 'ok',
      ok: true,
      unitConverted: false,
      valueInExpectedUnit: 2.45,
      difference: 0,
      sigFigs: 3,
      sigFigsOk: true,
    });

    const converted = checkMeasurement('24.5 mm', { value: 2.45, unit: 'cm', sigFigs: 3 });
    expect(converted).toMatchObject({
      status: 'ok',
      ok: true,
      unitConverted: true,
      valueInExpectedUnit: 2.45,
      difference: 0,
      sigFigs: 3,
      sigFigsOk: true,
    });
    expect(converted.hint).toContain('Converted from mm');
  });

  it('handles absolute and relative boundary tolerances', () => {
    const absEdge = checkMeasurement('2.47 cm', {
      value: 2.45,
      unit: 'cm',
      tolerance: 0.02,
    });
    expect(absEdge.status).toBe('ok');

    const absOut = checkMeasurement('2.48 cm', {
      value: 2.45,
      unit: 'cm',
      tolerance: 0.02,
    });
    expect(absOut.status).toBe('wrong');
    expect(absOut.difference).toBe(0.03);

    const relEdge = checkMeasurement('102 mL', {
      value: 100,
      unit: 'mL',
      relativeTolerance: 0.02,
    });
    expect(relEdge.status).toBe('ok');

    const relOut = checkMeasurement('103 mL', {
      value: 100,
      unit: 'mL',
      relativeTolerance: 0.02,
    });
    expect(relOut.status).toBe('wrong');
  });

  it('reports close, missing-unit, unit-mismatch, unsupported-unit, and invalid distinctly', () => {
    expect(checkMeasurement('2.450 cm', { value: 2.45, unit: 'cm', sigFigs: 3 })).toMatchObject({
      status: 'close',
      ok: false,
      sigFigs: 4,
      sigFigsOk: false,
    });

    expect(checkMeasurement('2.45', { value: 2.45, unit: 'cm' })).toMatchObject({
      status: 'missing-unit',
      ok: false,
      valueInExpectedUnit: 2.45,
      difference: 0,
    });

    expect(checkMeasurement('2.45 N', { value: 2.45, unit: 'cm' })).toMatchObject({
      status: 'unit-mismatch',
      ok: false,
      valueInExpectedUnit: null,
    });

    expect(checkMeasurement('2.45 yards', { value: 2.45, unit: 'cm' })).toMatchObject({
      status: 'unsupported-unit',
      ok: false,
    });

    expect(checkMeasurement('1.2.3 cm', { value: 1.2, unit: 'cm' })).toMatchObject({
      status: 'invalid',
      ok: false,
    });
  });

  it('includes sig-fig guidance even when numeric value is wrong', () => {
    const res = checkMeasurement('3 cm', { value: 2.45, unit: 'cm', tolerance: 0.02, sigFigs: 3 });
    expect(res.status).toBe('wrong');
    expect(res.sigFigsOk).toBe(false);
    expect(res.hint).toContain('3 significant figures');
  });
});

describe('electrical units (potential, current, resistance)', () => {
  it('normalises canonical electrical units and aliases case-insensitively', () => {
    expect(normalizeUnit('V')).toBe('V');
    expect(normalizeUnit('volt')).toBe('V');
    expect(normalizeUnit(' v ')).toBe('V');
    expect(normalizeUnit('A')).toBe('A');
    expect(normalizeUnit('ampere')).toBe('A');
    expect(normalizeUnit('mA')).toBe('mA');
    expect(normalizeUnit('ma')).toBe('mA');
    expect(normalizeUnit('milliamp')).toBe('mA');
    expect(normalizeUnit('Ω')).toBe('Ω');
    expect(normalizeUnit('ω')).toBe('Ω');
    expect(normalizeUnit('ohm')).toBe('Ω');
    expect(normalizeUnit('ohms')).toBe('Ω');
    expect(normalizeUnit('kV')).toBeNull();
    expect(normalizeUnit('kA')).toBeNull();
  });

  it('converts A <-> mA natively and returns null across dimensions', () => {
    expect(convertUnit(350, 'mA', 'A')).toBe(0.35);
    expect(convertUnit(0.035, 'A', 'mA')).toBe(35);
    expect(convertUnit(10, 'Ω', 'Ω')).toBe(10);
    expect(convertUnit(1, 'V', 'A')).toBeNull();
    expect(convertUnit(Number.NaN, 'mA', 'A')).toBeNull();
  });

  it('normalises microamp aliases and converts uA <-> mA <-> A natively', () => {
    expect(normalizeUnit('µA')).toBe('µA');
    expect(normalizeUnit('µa')).toBe('µA');
    expect(normalizeUnit('uA')).toBe('µA');
    expect(normalizeUnit('microamp')).toBe('µA');
    expect(normalizeUnit('microamperes')).toBe('µA');
    expect(convertUnit(1500, 'µA', 'mA')).toBe(1.5);
    expect(convertUnit(1.5, 'mA', 'µA')).toBe(1500);
    expect(convertUnit(2, 'µA', 'A')).toBeCloseTo(2e-6, 12);
    expect(convertUnit(3, 'A', 'µA')).toBeCloseTo(3e6, 6);

    expect(checkMeasurement('6 µA', { value: 6, unit: 'µA' }).status).toBe('ok');
    const converted = checkMeasurement('1500 µA', { value: 1.5, unit: 'mA' });
    expect(converted.status).toBe('ok');
    expect(converted.ok).toBe(true);
    expect(converted.unitConverted).toBe(true);
    expect(checkMeasurement('6 µA', { value: 6, unit: 'V' }).status).toBe('unit-mismatch');
  });

  it('lists the electrical dimensions while the original four stay unchanged', () => {
    expect(unitsForDimension('potential')).toEqual(['V']);
    expect(unitsForDimension('current')).toEqual(['A', 'mA', 'µA']);
    expect(unitsForDimension('resistance')).toEqual(['Ω']);
    expect(unitsForDimension('length')).toEqual(['mm', 'cm', 'm']);
    expect(unitsForDimension('volume')).toEqual(['cm³', 'm³', 'mL', 'L']);
    expect(unitsForDimension('force')).toEqual(['N']);
    expect(unitsForDimension('concentration')).toEqual(['g/L']);
  });

  it('checks electrical readings, converts mA to A, and reports dimension mismatches', () => {
    const converted = checkMeasurement('350 mA', { value: 0.35, unit: 'A' });
    expect(converted.status).toBe('ok');
    expect(converted.ok).toBe(true);
    expect(converted.unitConverted).toBe(true);

    expect(checkMeasurement('10 ohm', { value: 10, unit: 'Ω' }).ok).toBe(true);

    const mismatch = checkMeasurement('10 A', { value: 10, unit: 'Ω' });
    expect(mismatch.status).toBe('unit-mismatch');
    expect(mismatch.hint).toContain('electric current');
    expect(mismatch.hint).toContain('resistance');

    const parsedCurrent = parseMeasurement('0.04 A');
    expect(parsedCurrent?.value).toBe(0.04);
    expect(parsedCurrent?.unit).toBe('A');
    expect(parsedCurrent?.unknownUnit).toBe(false);

    const parsedRho = parseMeasurement('1.13e-6 Ω·m');
    expect(parsedRho?.value).toBeCloseTo(1.13e-6, 12);
    expect(parsedRho?.unit).toBeNull();
    expect(parsedRho?.unknownUnit).toBe(true);
  });
});
