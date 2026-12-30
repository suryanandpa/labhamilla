import { useId, type ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { APPARATUS_TOKENS as T } from './tokens';

export interface LoupeFrameProps {
  /** Rendered width/height in px (default 180). */
  size?: number;
  /** Draw the Mango Gold #FFD83B focus ring around the lens. */
  highlight?: boolean;
  /** Exam Test guard: the magnified inset is hidden automatically during the test. */
  examMode?: boolean;
  /** Short caption pinned under the lens, e.g. "Magnified view". */
  caption?: string;
  /** SVG content drawn in the 160 x 160 coordinate space (lens centre is 80,80; inner radius 58). */
  children?: ReactNode;
  className?: string;
}

/**
 * Chunky circular magnified SVG inset frame with a thick #1A1412 rim, hard comic offset shadow
 * and an optional Mango Gold highlight ring. Hidden automatically in Exam Test.
 * Children render inside a 160 x 160 viewBox clipped to the circular lens.
 */
export function LoupeFrame({
  size = 180,
  highlight = false,
  examMode = false,
  caption,
  children,
  className,
}: LoupeFrameProps) {
  const clipId = useId().replace(/:/g, '');
  if (examMode) return null;

  return (
    <figure
      className={cn('m-0 inline-flex flex-col items-center gap-1.5', className)}
      data-loupe="true"
    >
      <svg
        viewBox="0 0 160 160"
        width={size}
        height={size}
        role="img"
        aria-label={caption ?? 'Magnified view'}
      >
        <defs>
          <clipPath id={clipId}>
            <circle cx="80" cy="80" r="58" />
          </clipPath>
        </defs>

        {/* Hard comic offset shadow (zero blur) */}
        <circle cx="86" cy="87" r="66" fill={T.ink} />

        {/* Warm cream lens backing */}
        <circle cx="80" cy="80" r="66" fill={T.elevated} />

        {/* Magnified content */}
        <g clipPath={'url(#' + clipId + ')'}>
          <rect x="10" y="10" width="140" height="140" fill={T.glassTint} />
          {children}
        </g>

        {/* Outer ink rim */}
        <circle
          cx="80"
          cy="80"
          r="66"
          fill="none"
          stroke={T.ink}
          strokeWidth={T.outerStroke + 1.5}
        />

        {/* Optional Mango Gold highlight ring */}
        {highlight ? (
          <circle cx="80" cy="80" r="74" fill="none" stroke={T.mango} strokeWidth="4.5" />
        ) : null}

        {/* Warm cream glass shine (never blue) */}
        <path
          d="M40 54 A46 46 0 0 1 62 38"
          fill="none"
          stroke={T.glassShine}
          strokeWidth="4.5"
          strokeLinecap="round"
          opacity="0.85"
        />
      </svg>

      {caption ? (
        <figcaption className="rounded-full border-2 border-[#1A1412] bg-[#FFD83B] px-2.5 py-0.5 font-display text-xs font-semibold leading-5 text-[#1A1412]">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}
