import { APPARATUS_TOKENS as T } from './tokens';
import { buildScaleTicks, tidyFloat, valueToRatio } from './scaleMath';

export interface AnalogMeterProps {
  /** Minimum dial reading. */
  min: number;
  /** Maximum dial reading. */
  max: number;
  /** Current needle reading. */
  value: number;
  /** Major tick interval (e.g. 10 on a 0–50 dial). */
  majorStep: number;
  /** Minor tick interval (e.g. 2 on a 0–50 dial). */
  minorStep: number;
  /** Unit printed beneath the pivot (e.g. "mA", "V", "N"). */
  unit?: string;
  /** Accessible label describing the meter. */
  label: string;
  /** Rendered width in pixels (default 220; height follows 220:140 viewBox). */
  size?: number;
  /** Sweep accent colour (defaults to Tangerine #F3722C). */
  needleColor?: string;
  className?: string;
}

const CX = 110;
const CY = 116;
const DIAL_R = 88;
const START_DEG = 195; // slightly below left horizontal
const END_DEG = 345; // slightly below right horizontal

function polarPoint(radius: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return {
    x: tidyFloat(CX + radius * Math.cos(rad)),
    y: tidyFloat(CY + radius * Math.sin(rad)),
  };
}

/**
 * Chunky cartoon-roast analog needle/dial meter (pure 2D SVG).
 * Thick #1A1412 rim, hard offset shadow, warm cream face, tabular JetBrains Mono numerals.
 */
export function AnalogMeter({
  min,
  max,
  value,
  majorStep,
  minorStep,
  unit,
  label,
  size = 220,
  needleColor = T.accentDeep,
  className,
}: AnalogMeterProps) {
  const ticks = buildScaleTicks({ min, max, majorStep, minorStep, length: 1 });
  const ratio = Math.min(1, Math.max(0, valueToRatio(value, min, max)));
  const needleAngle = START_DEG + ratio * (END_DEG - START_DEG);
  const needleTip = polarPoint(DIAL_R - 14, needleAngle);
  const needleTail = polarPoint(14, needleAngle + 180);
  const height = Math.round((size * 140) / 220);

  return (
    <svg
      viewBox="0 0 220 140"
      width={size}
      height={height}
      role="img"
      aria-label={label + ': ' + tidyFloat(value) + (unit ? ' ' + unit : '')}
      className={className}
      data-analog-meter="true"
    >
      {/* Hard comic offset shadow */}
      <rect x="14" y="16" width="198" height="120" rx="16" fill={T.ink} />

      {/* Meter casing */}
      <rect
        x="10"
        y="10"
        width="198"
        height="120"
        rx="16"
        fill={T.metalChampagne}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />

      {/* Warm cream dial window */}
      <rect
        x="22"
        y="22"
        width="174"
        height="96"
        rx="11"
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={T.innerStroke + 0.5}
      />

      {/* Tick arc */}
      {ticks.map((tick, index) => {
        const angle = START_DEG + tick.ratio * (END_DEG - START_DEG);
        const outer = polarPoint(DIAL_R - 4, angle);
        const inner = polarPoint(tick.major ? DIAL_R - 16 : DIAL_R - 10, angle);
        const labelPos = polarPoint(DIAL_R - 27, angle);
        return (
          <g key={'dial-tick-' + index}>
            <line
              x1={outer.x}
              y1={outer.y}
              x2={inner.x}
              y2={inner.y}
              stroke={T.ink}
              strokeWidth={tick.major ? 2.5 : 1.5}
              strokeLinecap="round"
            />
            {tick.major ? (
              <text
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill={T.ink}
                fontSize="10"
                fontWeight="700"
                style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
              >
                {tick.label}
              </text>
            ) : null}
          </g>
        );
      })}

      {/* Unit badge */}
      {unit ? (
        <text
          x={CX}
          y={94}
          textAnchor="middle"
          fill={T.ink}
          fontSize="12"
          fontWeight="700"
          style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
        >
          {unit}
        </text>
      ) : null}

      {/* Needle */}
      <line
        x1={needleTail.x}
        y1={needleTail.y}
        x2={needleTip.x}
        y2={needleTip.y}
        stroke={needleColor}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <line
        x1={needleTail.x}
        y1={needleTail.y}
        x2={needleTip.x}
        y2={needleTip.y}
        stroke={T.ink}
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Pivot screw */}
      <circle cx={CX} cy={CY} r="9" fill={T.accent} stroke={T.ink} strokeWidth={T.innerStroke + 0.5} />
      <circle cx={CX} cy={CY} r="3" fill={T.ink} />
    </svg>
  );
}
