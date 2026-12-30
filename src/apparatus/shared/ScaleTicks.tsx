import { APPARATUS_TOKENS as T } from './tokens';
import { buildScaleTicks } from './scaleMath';

export interface ScaleTicksProps {
  /** Value at the start of the scale (left / top). */
  min: number;
  /** Value at the end of the scale (right / bottom). */
  max: number;
  /** Distance between labelled major ticks. */
  majorStep: number;
  /** Distance between the smallest ticks. */
  minorStep: number;
  orientation?: 'horizontal' | 'vertical';
  /** Pixel length the scale spans (default 360). */
  length?: number;
  /** Origin of the scale start point inside the parent <svg>. */
  x?: number;
  y?: number;
  /**
   * Direction the tick marks extend from the scale line.
   * Horizontal scales use 'down' (default) or 'up'; vertical scales use 'right' (default) or 'left'.
   */
  side?: 'down' | 'up' | 'right' | 'left';
  majorTickLength?: number;
  minorTickLength?: number;
  /** Stroke colour for ticks and labels (default #1A1412 ink). */
  color?: string;
  minorStrokeWidth?: number;
  majorStrokeWidth?: number;
  /** Draw the chunky base rule the ticks hang from (default true). */
  showBaseLine?: boolean;
  showLabels?: boolean;
  /** Label font size in user units (JetBrains Mono tabular-nums). */
  labelSize?: number;
  labelGap?: number;
  className?: string;
}

/**
 * Procedural horizontal / vertical tick generator (pure SVG group).
 * Built on integer-scaled buildScaleTicks so tick positions and labels never drift.
 * Place inside a parent <svg>; ticks use the parent's coordinate system.
 */
export function ScaleTicks({
  min,
  max,
  majorStep,
  minorStep,
  orientation = 'horizontal',
  length = 360,
  x = 0,
  y = 0,
  side,
  majorTickLength = 16,
  minorTickLength = 8,
  color = T.ink,
  minorStrokeWidth = 1.5,
  majorStrokeWidth = 2.5,
  showBaseLine = true,
  showLabels = true,
  labelSize = 11,
  labelGap = 4,
  className,
}: ScaleTicksProps) {
  const ticks = buildScaleTicks({ min, max, majorStep, minorStep, length });
  const horizontal = orientation === 'horizontal';
  const direction =
    horizontal
      ? side === 'up'
        ? -1
        : 1
      : side === 'left'
        ? -1
        : 1;

  const labelOffset = majorTickLength + labelGap + labelSize * 0.15;

  return (
    <g className={className} data-scale-orientation={orientation} aria-hidden="true">
      {showBaseLine ? (
        <line
          x1={x}
          y1={y}
          x2={horizontal ? x + length : x}
          y2={horizontal ? y : y + length}
          stroke={color}
          strokeWidth={majorStrokeWidth}
          strokeLinecap="round"
        />
      ) : null}

      {ticks.map((tick, index) => {
        const tickLength = tick.major ? majorTickLength : minorTickLength;
        if (horizontal) {
          const lineX = x + tick.position;
          return (
            <g key={'tick-' + index}>
              <line
                x1={lineX}
                y1={y}
                x2={lineX}
                y2={y + direction * tickLength}
                stroke={color}
                strokeWidth={tick.major ? majorStrokeWidth : minorStrokeWidth}
                strokeLinecap="round"
              />
              {tick.major && showLabels ? (
                <text
                  x={lineX}
                  y={y + direction * labelOffset}
                  textAnchor="middle"
                  dominantBaseline={direction === 1 ? 'hanging' : 'auto'}
                  fill={color}
                  fontSize={labelSize}
                  fontWeight={700}
                  className="mono-num"
                  style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
                >
                  {tick.label}
                </text>
              ) : null}
            </g>
          );
        }
        const lineY = y + tick.position;
        return (
          <g key={'tick-' + index}>
            <line
              x1={x}
              y1={lineY}
              x2={x + direction * tickLength}
              y2={lineY}
              stroke={color}
              strokeWidth={tick.major ? majorStrokeWidth : minorStrokeWidth}
              strokeLinecap="round"
            />
            {tick.major && showLabels ? (
              <text
                x={x + direction * labelOffset}
                y={lineY}
                textAnchor={direction === 1 ? 'start' : 'end'}
                dominantBaseline="central"
                fill={color}
                fontSize={labelSize}
                fontWeight={700}
                className="mono-num"
                style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
              >
                {tick.label}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}
