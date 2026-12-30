import { APPARATUS_TOKENS as T } from './tokens';

export interface CalloutTagProps {
  /** Tag badge center X in parent <svg> coordinates. */
  x: number;
  /** Tag badge center Y in parent <svg> coordinates. */
  y: number;
  /** Short callout label (1–3 words works best). */
  label: string;
  /** Optional anchor point X that the leader line points to. */
  targetX?: number;
  /** Optional anchor point Y that the leader line points to. */
  targetY?: number;
  /** Fill tone (defaults to Mango Gold #FFD83B). */
  tone?: 'mango' | 'accent' | 'cream' | 'palm';
  /** Exam Test guard: callouts auto-hide during Exam Test so no hints leak. */
  examMode?: boolean;
  className?: string;
}

const TAG_FILLS = {
  mango: T.mango,
  accent: T.accent,
  cream: T.cream,
  palm: T.palm,
} as const;

/**
 * Chunky comic SVG callout tag with optional leader line and target dot.
 * Hidden automatically in Exam Test mode to protect exam integrity.
 */
export function CalloutTag({
  x,
  y,
  label,
  targetX,
  targetY,
  tone = 'mango',
  examMode = false,
  className,
}: CalloutTagProps) {
  if (examMode || !label.trim()) return null;

  const pillWidth = Math.max(54, Math.round(label.length * 7.2 + 20));
  const pillHeight = 26;
  const rx = x - pillWidth / 2;
  const ry = y - pillHeight / 2;
  const hasLeader = typeof targetX === 'number' && typeof targetY === 'number';

  return (
    <g className={className} data-callout-tag="true" aria-hidden="true">
      {hasLeader ? (
        <g>
          {/* Warm cream halo under the ink leader line + target dot so callouts stay legible on
              espresso cards in Dark Mode and on warm cream cards in Light Mode. */}
          <line
            x1={x}
            y1={y}
            x2={targetX}
            y2={targetY}
            stroke={T.cream}
            strokeWidth={T.innerStroke + 4}
            strokeLinecap="round"
          />
          <circle cx={targetX} cy={targetY} r="7.5" fill={T.cream} />
          <line
            x1={x}
            y1={y}
            x2={targetX}
            y2={targetY}
            stroke={T.ink}
            strokeWidth={T.innerStroke + 0.5}
            strokeLinecap="round"
          />
          <circle
            cx={targetX}
            cy={targetY}
            r="4.5"
            fill={TAG_FILLS[tone]}
            stroke={T.ink}
            strokeWidth={T.innerStroke}
          />
        </g>
      ) : null}

      {/* Hard comic offset shadow */}
      <rect x={rx + 2} y={ry + 3} width={pillWidth} height={pillHeight} rx="13" fill={T.ink} />

      <rect
        x={rx}
        y={ry}
        width={pillWidth}
        height={pillHeight}
        rx="13"
        fill={TAG_FILLS[tone]}
        stroke={T.ink}
        strokeWidth={T.innerStroke + 0.5}
      />

      <text
        x={x}
        y={y + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={T.ink}
        fontSize="11.5"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        {label}
      </text>
    </g>
  );
}
