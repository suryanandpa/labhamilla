import { useId } from 'react';
import { APPARATUS_TOKENS as T } from './tokens';

export type MeniscusType = 'lower' | 'upper';

export interface MeniscusFillProps {
  /** Left X edge of the glassware interior cavity. */
  x: number;
  /** Top Y edge of the glassware interior cavity. */
  y: number;
  /** Interior width of the glassware column. */
  width: number;
  /** Interior height of the glassware column. */
  height: number;
  /** Fill fraction in [0, 1] (0 = empty, 1 = full). */
  level: number;
  /** Meniscus curve direction: 'lower' (colourless solutions) or 'upper' (dark/KMnO4 solutions). */
  meniscus?: MeniscusType;
  /** Curved dip/arch height in SVG user units (default 7). */
  curveDepth?: number;
  /** Warm liquid fill colour (defaults to Mango Gold / Amber — never blue). */
  fillColor?: string;
  /** Subtle warm highlight band along the surface (defaults to pale gold). */
  surfaceColor?: string;
  /** Show the crisp #1A1412 reading line at the meniscus target. */
  showGuideLine?: boolean;
  /** Optional rounded bottom radius for test tubes or flasks. */
  bottomRadius?: number;
  className?: string;
}

/**
 * Reusable cartoon-roast SVG liquid level & meniscus primitive.
 * Renders cleanly inside any parent <svg> alongside harvested DBCLS glassware SVGs
 * or procedural burettes/measuring cylinders. Zero blue tones by default.
 */
export function MeniscusFill({
  x,
  y,
  width,
  height,
  level,
  meniscus = 'lower',
  curveDepth = 7,
  fillColor = T.liquidAmber,
  surfaceColor = T.liquidPale,
  showGuideLine = false,
  bottomRadius = 4,
  className,
}: MeniscusFillProps) {
  const clipId = useId().replace(/:/g, '');
  const clamped = Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0;
  const safeW = Math.max(0, width);
  const safeH = Math.max(0, height);
  const fillH = safeH * clamped;
  const topY = y + (safeH - fillH);
  const depth = Math.min(curveDepth, fillH * 0.45, safeW * 0.35);

  if (clamped <= 0 || safeW <= 0 || safeH <= 0) {
    return null;
  }

  // Concave ('lower'): edges cling slightly higher, middle dips down to topY.
  // Convex / opaque band ('upper'): middle arches up to topY while edges sit slightly lower.
  const leftY = meniscus === 'lower' ? Math.max(y, topY - depth) : topY + depth;
  const ctrlY = meniscus === 'lower' ? topY + depth : Math.max(y, topY - depth);
  const guideY = topY;

  const liquidPath = [
    `M ${x} ${leftY}`,
    `Q ${x + safeW / 2} ${ctrlY} ${x + safeW} ${leftY}`,
    `L ${x + safeW} ${y + safeH}`,
    `L ${x} ${y + safeH}`,
    'Z',
  ].join(' ');

  const meniscusArc = `M ${x} ${leftY} Q ${x + safeW / 2} ${ctrlY} ${x + safeW} ${leftY}`;

  return (
    <g className={className} data-meniscus={meniscus} data-level={clamped.toFixed(3)}>
      <defs>
        <clipPath id={clipId}>
          <rect x={x} y={y} width={safeW} height={safeH} rx={bottomRadius} ry={bottomRadius} />
        </clipPath>
      </defs>

      <g clipPath={'url(#' + clipId + ')'}>
        <path d={liquidPath} fill={fillColor} />
        {/* Warm vertical glare stripe along left glass wall */}
        <rect
          x={x + Math.max(2, safeW * 0.14)}
          y={topY + 2}
          width={Math.max(2, safeW * 0.12)}
          height={Math.max(0, fillH - 4)}
          rx={2}
          fill={T.glassShine}
          opacity="0.32"
        />
        {/* Crisp meniscus rim */}
        <path
          d={meniscusArc}
          fill="none"
          stroke={surfaceColor}
          strokeWidth={Math.max(2, Math.min(4, safeW * 0.08))}
          strokeLinecap="round"
          opacity="0.9"
        />
        <path
          d={meniscusArc}
          fill="none"
          stroke={T.ink}
          strokeWidth={T.innerStroke}
          strokeLinecap="round"
        />
      </g>

      {showGuideLine ? (
        <line
          x1={x - 8}
          y1={guideY}
          x2={x + safeW + 8}
          y2={guideY}
          stroke={T.ink}
          strokeWidth={T.thinStroke + 0.5}
          strokeDasharray="4 3"
        />
      ) : null}
    </g>
  );
}
