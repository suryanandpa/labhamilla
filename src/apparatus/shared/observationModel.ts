/**
 * Typed live observation record-sheet state model (TASK-002A shared plumbing).
 * Pure, deterministic helpers that let any apparatus push live readings into structured rows,
 * flag out-of-range values, compute derived columns, calculate per-column numeric stats, and reset.
 */
import type { ObservationRecord, ReadingValue } from '@/types/apparatus';
import { parseMeasurement } from '@/utils/unitChecker';

export type RangeStatus = 'ok' | 'low' | 'high' | 'invalid';

export interface ColumnRangeRule {
  min?: number;
  max?: number;
}

export interface DerivedColumnSpec {
  key: string;
  compute: (values: Readonly<Record<string, ReadingValue>>) => ReadingValue | null;
}

export interface ColumnNumericStats {
  count: number;
  mean: number | null;
  min: number | null;
  max: number | null;
}

export interface ObservationTableState {
  rows: readonly ObservationRecord[];
  nextSerial: number;
}

export type ObservationTableAction =
  | { type: 'add'; record: ObservationRecord }
  | { type: 'update'; id: string; key: string; value: ReadingValue }
  | { type: 'delete'; id: string }
  | { type: 'clear' }
  | { type: 'reset' };

function tidyStat(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value === 0) return 0;
  return Number(value.toPrecision(10));
}

export function createObservationTableState(
  initialRows: readonly ObservationRecord[] = [],
): ObservationTableState {
  return {
    rows: [...initialRows],
    nextSerial: initialRows.length + 1,
  };
}

export function reduceObservationTable(
  state: ObservationTableState,
  action: ObservationTableAction,
): ObservationTableState {
  switch (action.type) {
    case 'add': {
      // Prevent duplicate row IDs by updating in place if the same ID is pushed again.
      const existingIndex = state.rows.findIndex((row) => row.id === action.record.id);
      if (existingIndex >= 0) {
        const nextRows = [...state.rows];
        nextRows[existingIndex] = action.record;
        return { ...state, rows: nextRows };
      }
      return {
        rows: [...state.rows, action.record],
        nextSerial: state.nextSerial + 1,
      };
    }
    case 'update': {
      let changed = false;
      const nextRows = state.rows.map((row) => {
        if (row.id !== action.id) return row;
        changed = true;
        return {
          ...row,
          values: { ...row.values, [action.key]: action.value },
        };
      });
      return changed ? { ...state, rows: nextRows } : state;
    }
    case 'delete': {
      const nextRows = state.rows.filter((row) => row.id !== action.id);
      if (nextRows.length === state.rows.length) return state;
      return { ...state, rows: nextRows };
    }
    case 'clear':
    case 'reset':
      return { rows: [], nextSerial: 1 };
  }
}

/** Extracts a finite numeric reading from raw string/number cell values (handles "2.45 cm"). */
export function extractNumericValue(value: ReadingValue | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const parsed = parseMeasurement(value);
  return parsed ? parsed.value : null;
}

/** Flags a single cell value against optional inclusive [min, max] bounds. */
export function evaluateRange(
  value: ReadingValue | undefined,
  rule: ColumnRangeRule | undefined,
): RangeStatus {
  if (!rule) return 'ok';
  const num = extractNumericValue(value);
  if (num === null) return 'invalid';
  if (typeof rule.min === 'number' && Number.isFinite(rule.min) && num < rule.min) return 'low';
  if (typeof rule.max === 'number' && Number.isFinite(rule.max) && num > rule.max) return 'high';
  return 'ok';
}

/** Computes derived columns and range flags for every row without mutating stored records. */
export function decorateObservationRow(
  row: ObservationRecord,
  options: {
    ranges?: Readonly<Record<string, ColumnRangeRule>>;
    derived?: readonly DerivedColumnSpec[];
  } = {},
): {
  record: ObservationRecord;
  rangeFlags: Record<string, RangeStatus>;
  outOfRange: boolean;
} {
  const mergedValues: Record<string, ReadingValue> = { ...row.values };
  if (options.derived) {
    for (const spec of options.derived) {
      const computed = spec.compute(mergedValues);
      if (computed !== null && computed !== undefined) {
        mergedValues[spec.key] = computed;
      }
    }
  }

  const rangeFlags: Record<string, RangeStatus> = {};
  let outOfRange = false;
  if (options.ranges) {
    for (const [key, rule] of Object.entries(options.ranges)) {
      const status = evaluateRange(mergedValues[key], rule);
      rangeFlags[key] = status;
      if (status !== 'ok') outOfRange = true;
    }
  }

  return {
    record: { ...row, values: mergedValues },
    rangeFlags,
    outOfRange,
  };
}

/** Per-column numeric summary (count, mean, min, max). Never produces NaN. */
export function computeColumnStats(
  rows: readonly ObservationRecord[],
  columnKey: string,
): ColumnNumericStats {
  let count = 0;
  let sum = 0;
  let min: number | null = null;
  let max: number | null = null;

  for (const row of rows) {
    const num = extractNumericValue(row.values[columnKey]);
    if (num === null) continue;
    count += 1;
    sum += num;
    min = min === null ? num : Math.min(min, num);
    max = max === null ? num : Math.max(max, num);
  }

  if (count === 0) {
    return { count: 0, mean: null, min: null, max: null };
  }

  return {
    count,
    mean: tidyStat(sum / count),
    min: min === null ? null : tidyStat(min),
    max: max === null ? null : tidyStat(max),
  };
}

/** Deterministic helper that creates a unique-enough observation row id without Math.random(). */
export function createObservationId(labId: string, serial: number, timestamp: number): string {
  return labId + '-r' + serial + '-' + timestamp;
}
