export type ObservationInputType = 'number' | 'decimal' | 'integer' | 'text';

/** One SCERT-style observation table column. */
export interface ObservationColumnSchema {
  key: string;
  label: string;
  /** SI unit rendered in monospace beside the label; empty for unitless / serial columns. */
  unit?: string;
  inputType: ObservationInputType;
  /** Significant figures expected in the recorded reading (checked by `src/utils/unitChecker.ts`). */
  sigFigs?: number;
  /** Display precision hint for tabular formatting. */
  decimals?: number;
  /** Keyboard/stepper hint, e.g. 0.01 for a vernier reading. */
  step?: number;
}

export type GraphCurveType = 'linear' | 'smooth' | 'scatter' | 'inverse' | 'exponential';

/** Planned auto-graph metadata. Plotly.js is lazy-loaded only when the live lab ships. */
export interface GraphSchema {
  xKey: string;
  yKey: string;
  title: string;
  xLabel: string;
  yLabel: string;
  curveType: GraphCurveType;
  /** Optional note about the slope/intercept the student is expected to compute. */
  analysisHint?: string;
}
