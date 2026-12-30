import { useCallback, useMemo, useReducer, useRef } from 'react';
import type { ObservationRecord, ReadingValue } from '@/types/apparatus';
import {
  computeColumnStats,
  createObservationId,
  createObservationTableState,
  decorateObservationRow,
  reduceObservationTable,
  type ColumnNumericStats,
  type ColumnRangeRule,
  type DerivedColumnSpec,
} from './observationModel';

export interface UseObservationTableOptions {
  labId: string;
  ranges?: Readonly<Record<string, ColumnRangeRule>>;
  derived?: readonly DerivedColumnSpec[];
}

export interface ObservationTableController {
  rows: readonly ObservationRecord[];
  decoratedRows: ReturnType<typeof decorateObservationRow>[];
  addReading: (record: ObservationRecord) => void;
  pushValues: (values: Record<string, ReadingValue>) => ObservationRecord;
  updateCell: (id: string, key: string, value: ReadingValue) => void;
  deleteReading: (id: string) => void;
  clearReadings: () => void;
  reset: () => void;
  statsFor: (columnKey: string) => ColumnNumericStats;
}

/**
 * React hook owning live observation rows for a single experiment session.
 * Derived columns and range flags are computed cleanly during render with zero effects.
 */
export function useObservationTable({
  labId,
  ranges,
  derived,
}: UseObservationTableOptions): ObservationTableController {
  const [state, dispatch] = useReducer(
    reduceObservationTable,
    undefined,
    () => createObservationTableState(),
  );
  const serialRef = useRef(1);

  const addReading = useCallback((record: ObservationRecord) => {
    dispatch({ type: 'add', record });
  }, []);

  const pushValues = useCallback(
    (values: Record<string, ReadingValue>): ObservationRecord => {
      const timestamp = Date.now();
      const serial = serialRef.current;
      serialRef.current += 1;
      const record: ObservationRecord = {
        id: createObservationId(labId, serial, timestamp),
        labId,
        timestamp,
        values,
      };
      dispatch({ type: 'add', record });
      return record;
    },
    [labId],
  );

  const updateCell = useCallback((id: string, key: string, value: ReadingValue) => {
    dispatch({ type: 'update', id, key, value });
  }, []);

  const deleteReading = useCallback((id: string) => {
    dispatch({ type: 'delete', id });
  }, []);

  const clearReadings = useCallback(() => {
    dispatch({ type: 'clear' });
  }, []);

  const reset = useCallback(() => {
    serialRef.current = 1;
    dispatch({ type: 'reset' });
  }, []);

  const decoratedRows = useMemo(
    () => state.rows.map((row) => decorateObservationRow(row, { ranges, derived })),
    [state.rows, ranges, derived],
  );

  const rows = useMemo(
    () => decoratedRows.map((entry) => entry.record),
    [decoratedRows],
  );

  const statsFor = useCallback(
    (columnKey: string) => computeColumnStats(rows, columnKey),
    [rows],
  );

  return {
    rows,
    decoratedRows,
    addReading,
    pushValues,
    updateCell,
    deleteReading,
    clearReadings,
    reset,
    statsFor,
  };
}
