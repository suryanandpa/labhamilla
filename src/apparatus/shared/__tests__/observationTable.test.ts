import { describe, expect, it } from 'vitest';
import type { ObservationRecord } from '@/types/apparatus';
import {
  computeColumnStats,
  createObservationId,
  createObservationTableState,
  decorateObservationRow,
  evaluateRange,
  extractNumericValue,
  reduceObservationTable,
} from '../observationModel';

function sampleRow(id: string, reading: string | number, initial = 0, final = 0): ObservationRecord {
  return {
    id,
    labId: 'mock-lab',
    timestamp: 1000,
    values: { reading, initial, final },
  };
}

describe('observationModel', () => {
  it('adds, updates, deletes, clears, and resets rows cleanly', () => {
    let state = createObservationTableState();
    const row1 = sampleRow(createObservationId('mock-lab', 1, 100), '2.45 cm', 0, 10.2);
    const row2 = sampleRow(createObservationId('mock-lab', 2, 200), '2.47 cm', 10.2, 20.5);

    state = reduceObservationTable(state, { type: 'add', record: row1 });
    state = reduceObservationTable(state, { type: 'add', record: row2 });
    expect(state.rows).toHaveLength(2);
    expect(state.nextSerial).toBe(3);

    // Pushing same ID replaces in place instead of duplicating.
    state = reduceObservationTable(state, {
      type: 'add',
      record: { ...row1, values: { ...row1.values, reading: '2.46 cm' } },
    });
    expect(state.rows).toHaveLength(2);
    expect(state.rows[0]?.values.reading).toBe('2.46 cm');

    state = reduceObservationTable(state, { type: 'update', id: row2.id, key: 'reading', value: '2.48 cm' });
    expect(state.rows[1]?.values.reading).toBe('2.48 cm');

    state = reduceObservationTable(state, { type: 'delete', id: row1.id });
    expect(state.rows).toHaveLength(1);

    state = reduceObservationTable(state, { type: 'clear' });
    expect(state.rows).toHaveLength(0);
    expect(state.nextSerial).toBe(1);

    state = reduceObservationTable(state, { type: 'add', record: row1 });
    state = reduceObservationTable(state, { type: 'reset' });
    expect(state.rows).toHaveLength(0);
  });

  it('extracts numeric values, flags out-of-range values, and computes derived columns', () => {
    expect(extractNumericValue('2.45 cm')).toBe(2.45);
    expect(extractNumericValue(12.5)).toBe(12.5);
    expect(extractNumericValue('n/a')).toBeNull();

    expect(evaluateRange('2.45 cm', { min: 2, max: 3 })).toBe('ok');
    expect(evaluateRange('1.5 cm', { min: 2, max: 3 })).toBe('low');
    expect(evaluateRange('3.5 cm', { min: 2, max: 3 })).toBe('high');
    expect(evaluateRange('bad', { min: 2, max: 3 })).toBe('invalid');

    const base = sampleRow('r1', '1.80 cm', 10, 20.5);
    const decorated = decorateObservationRow(base, {
      ranges: { reading: { min: 2, max: 3 }, titre: { min: 0, max: 50 } },
      derived: [
        {
          key: 'titre',
          compute: (values) => {
            const a = extractNumericValue(values.initial);
            const b = extractNumericValue(values.final);
            return a !== null && b !== null ? Number((b - a).toFixed(2)) : null;
          },
        },
      ],
    });
    expect(decorated.record.values.titre).toBe(10.5);
    expect(decorated.rangeFlags).toEqual({ reading: 'low', titre: 'ok' });
    expect(decorated.outOfRange).toBe(true);
    // Original record stays unmutated.
    expect(base.values.titre).toBeUndefined();
  });

  it('computes per-column numeric count, mean, min, and max with zero NaNs', () => {
    expect(computeColumnStats([], 'reading')).toEqual({ count: 0, mean: null, min: null, max: null });

    const rows = [
      sampleRow('r1', '2.40 cm'),
      sampleRow('r2', '2.50 cm'),
      sampleRow('r3', 'invalid'),
      sampleRow('r4', 2.6),
    ];
    expect(computeColumnStats(rows, 'reading')).toEqual({
      count: 3,
      mean: 2.5,
      min: 2.4,
      max: 2.6,
    });
  });
});
