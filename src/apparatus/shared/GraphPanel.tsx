import { APPARATUS_TOKENS as T } from './tokens';
import { buildGraphModel, type GraphPoint } from './graphMath';

export interface GraphPanelProps {
  /** Data points; for the Ohm's-law lab x = current (A) and y = voltage (V). */
  points: readonly GraphPoint[];
  /** Horizontal axis title, e.g. "Current I (A)". */
  xLabel: string;
  /** Vertical axis title, e.g. "Potential difference V (V)". */
  yLabel: string;
  /** Optional chart title shown above the plot. */
  title?: string;
  /** Default true. When false no best-fit line and no fit/slope readout exist in the DOM. */
  showBestFit?: boolean;
  /** Default true. Toggles readable "(x, y)" value pairs beside every point. */
  showPointLabels?: boolean;
  /** Readout pill under the plot, e.g. "Best fit: V = 9.98 I + 0.01". Hidden when showBestFit is false. */
  fitLabel?: string;
  /** Readout pill under the plot, e.g. "Slope R ≈ 9.98 Ω". Hidden when showBestFit is false. */
  slopeLabel?: string;
  /** Accessible name for the whole chart. */
  ariaLabel: string;
  className?: string;
}

const VIEW_W = 520;
/** Height of the plot-layout box passed to graphMath (plot face ends at y = 290). */
const BOX_H = 336;
const VIEW_H = 376;
const PAD = 46;
const PILL_CENTER_Y = 355;
const PILL_HEIGHT = 24;

interface ReadoutPill {
  text: string;
  width: number;
}

function pillWidthFor(text: string): number {
  return Math.max(72, Math.round(text.length * 6.4 + 24));
}

function minorPx(ticks: ReadonlyArray<{ px: number }>): number[] {
  const result: number[] = [];
  for (let i = 0; i < ticks.length - 1; i += 1) {
    result.push((ticks[i].px + ticks[i + 1].px) / 2);
  }
  return result;
}

function minorPy(ticks: ReadonlyArray<{ py: number }>): number[] {
  const result: number[] = [];
  for (let i = 0; i < ticks.length - 1; i += 1) {
    result.push((ticks[i].py + ticks[i + 1].py) / 2);
  }
  return result;
}

/**
 * Shared pure-SVG graph primitive (zero deps, deterministic, zero-blue).
 * Thick ink frame + hard comic shadow, cream plot face legible in both themes,
 * 1-2-5 tick ladders, seeded-style deterministic point layout and an optional best-fit line.
 */
export function GraphPanel({
  points,
  xLabel,
  yLabel,
  title,
  showBestFit = true,
  showPointLabels = true,
  fitLabel,
  slopeLabel,
  ariaLabel,
  className,
}: GraphPanelProps) {
  const model = buildGraphModel(
    points,
    { width: VIEW_W, height: BOX_H, pad: PAD },
    { showBestFit, showPointLabels },
  );
  const { plot, xTicks, yTicks, pointPx, fit } = model;
  const plotBottom = plot.y + plot.height;
  const plotRight = plot.x + plot.width;
  const empty = pointPx.length === 0;

  const xMinor = minorPx(xTicks);
  const yMinor = minorPy(yTicks);

  const pills: ReadoutPill[] = [];
  if (showBestFit && fit) {
    if (typeof fitLabel === 'string' && fitLabel.trim() !== '') {
      pills.push({ text: fitLabel.trim(), width: pillWidthFor(fitLabel.trim()) });
    }
    if (typeof slopeLabel === 'string' && slopeLabel.trim() !== '') {
      pills.push({ text: slopeLabel.trim(), width: pillWidthFor(slopeLabel.trim()) });
    }
  }

  let pillCursor = plot.x;
  const pillLayout = pills.map((pill) => {
    let x = pillCursor;
    if (x + pill.width > VIEW_W - 8) x = Math.max(plot.x, VIEW_W - 8 - pill.width);
    pillCursor = x + pill.width + 10;
    return { ...pill, x };
  });

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={ariaLabel}
      data-graph-panel="true"
      className={className}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {title ? (
        <text
          x={plot.x}
          y={24}
          fill="var(--text-primary)"
          fontSize="14"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          {title}
        </text>
      ) : null}

      {/* Hard comic offset shadow under the plot card */}
      <rect
        x={plot.x + T.shadowOffset}
        y={plot.y + T.shadowOffset}
        width={plot.width}
        height={plot.height}
        rx={12}
        fill={T.ink}
      />

      {/* Always-cream plot face with a thick ink frame */}
      <rect
        x={plot.x}
        y={plot.y}
        width={plot.width}
        height={plot.height}
        rx={12}
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />

      {/* Minor ticks (unlabeled) along the bottom and left axes */}
      {xMinor.map((px, index) => (
        <line
          key={'x-minor-' + index}
          x1={px}
          y1={plotBottom}
          x2={px}
          y2={plotBottom - 4}
          stroke={T.ink}
          strokeWidth={1.4}
          strokeLinecap="round"
        />
      ))}
      {yMinor.map((py, index) => (
        <line
          key={'y-minor-' + index}
          x1={plot.x}
          y1={py}
          x2={plot.x + 4}
          y2={py}
          stroke={T.ink}
          strokeWidth={1.4}
          strokeLinecap="round"
        />
      ))}

      {/* Major ticks (labeled) */}
      {xTicks.map((tick) => (
        <g key={'x-tick-' + tick.value}>
          <line
            x1={tick.px}
            y1={plotBottom}
            x2={tick.px}
            y2={plotBottom - 8}
            stroke={T.ink}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          <text
            x={tick.px}
            y={plotBottom + 15}
            textAnchor="middle"
            fill="var(--text-primary)"
            fontSize="10"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            {tick.label}
          </text>
        </g>
      ))}
      {yTicks.map((tick) => (
        <g key={'y-tick-' + tick.value}>
          <line
            x1={plot.x}
            y1={tick.py}
            x2={plot.x + 8}
            y2={tick.py}
            stroke={T.ink}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          <text
            x={plot.x - 8}
            y={tick.py}
            textAnchor="end"
            dominantBaseline="central"
            fill="var(--text-primary)"
            fontSize="10"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            {tick.label}
          </text>
        </g>
      ))}

      {/* Axes: left Y + bottom X, chunky round caps */}
      <line
        x1={plot.x}
        y1={plot.y}
        x2={plot.x}
        y2={plotBottom}
        stroke={T.ink}
        strokeWidth={T.innerStroke + 0.5}
        strokeLinecap="round"
      />
      <line
        x1={plot.x}
        y1={plotBottom}
        x2={plotRight}
        y2={plotBottom}
        stroke={T.ink}
        strokeWidth={T.innerStroke + 0.5}
        strokeLinecap="round"
      />

      {/* Axis titles (outside the cream face → theme-aware text colour) */}
      <text
        x={plot.x + plot.width / 2}
        y={plotBottom + 36}
        textAnchor="middle"
        fill="var(--text-primary)"
        fontSize="13"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        {xLabel}
      </text>
      <text
        x={16}
        y={plot.y + plot.height / 2}
        textAnchor="middle"
        transform={'rotate(-90 16 ' + (plot.y + plot.height / 2) + ')'}
        fill="var(--text-primary)"
        fontSize="13"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        {yLabel}
      </text>

      {/* Empty state: axes + ticks only, no fabricated data */}
      {empty ? (
        <text
          x={plot.x + plot.width / 2}
          y={plot.y + plot.height / 2}
          textAnchor="middle"
          dominantBaseline="central"
          fill={T.ink}
          fontSize="13"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          Record trials to plot your graph.
        </text>
      ) : null}

      {/* Best-fit line: only when the model carries one */}
      {showBestFit && fit ? (
        <line
          x1={fit.from.x}
          y1={fit.from.y}
          x2={fit.to.x}
          y2={fit.to.y}
          stroke={T.accentDeep}
          strokeWidth={3}
          strokeDasharray="8 6"
          strokeLinecap="round"
        />
      ) : null}

      {/* Data points: mango dots with ink rings */}
      {pointPx.map((point, index) => (
        <circle
          key={'point-' + index}
          cx={point.x}
          cy={point.y}
          r={5}
          fill={T.mango}
          stroke={T.ink}
          strokeWidth={2}
        />
      ))}

      {/* Per-point value labels (ink on the cream face) */}
      {pointPx.map((point, index) =>
        point.label ? (
          <text
            key={'point-label-' + index}
            x={point.x + point.offsetX}
            y={point.y + point.offsetY}
            textAnchor={point.offsetX >= 0 ? 'start' : 'end'}
            fill={T.ink}
            fontSize="10"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            {point.label}
          </text>
        ) : null,
      )}

      {/* Fit / slope readout pills under the plot (ink on mango) */}
      {pillLayout.map((pill, index) => (
        <g key={'graph-pill-' + index}>
          <rect
            x={pill.x + 2}
            y={PILL_CENTER_Y - PILL_HEIGHT / 2 + 2}
            width={pill.width}
            height={PILL_HEIGHT}
            rx={12}
            fill={T.ink}
          />
          <rect
            x={pill.x}
            y={PILL_CENTER_Y - PILL_HEIGHT / 2}
            width={pill.width}
            height={PILL_HEIGHT}
            rx={12}
            fill={T.mango}
            stroke={T.ink}
            strokeWidth={2}
          />
          <text
            x={pill.x + pill.width / 2}
            y={PILL_CENTER_Y + 0.5}
            textAnchor="middle"
            dominantBaseline="central"
            fill={T.ink}
            fontSize="11"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            {pill.text}
          </text>
        </g>
      ))}
    </svg>
  );
}
