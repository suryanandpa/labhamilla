import { LoupeFrame } from '@/apparatus/shared/LoupeFrame';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { CSD_COUNT, formatMm, type DecomposedMmReading } from './engine';

export interface SpherometerLoupeProps {
  /** Exact reading currently displayed on the pitch scale + circular disc. */
  scaleReading: DecomposedMmReading;
  /** True during Exam Test: hides the mango coincidence band, Match pill and auto-readouts. */
  examMode: boolean;
  /** Rendered diameter of the circular lens in px (default 228). */
  size?: number;
  className?: string;
}

const CENTER_X = 80;
const CENTER_Y = 80;
const SAFE_R = 56.5;
const INDEX_Y = 42;
const TICK_SPACING_X = 13;
const TICK_TOP_Y = 46;

function insideLens(x: number, y: number): boolean {
  return Math.hypot(x - CENTER_X, y - CENTER_Y) <= SAFE_R;
}

/**
 * 4x magnified circular-scale loupe wrapping shared LoupeFrame.
 * A fixed champagne index strip sits above the cream disc rim; the circular divisions
 * (0..99) march horizontally past the index pointer. The aligned division gets a mango
 * band that stays strictly hidden during Exam Test.
 */
export function SpherometerLoupe({ scaleReading, examMode, size = 228, className }: SpherometerLoupeProps) {
  const csr = scaleReading.csr;

  return (
    <div id="sphe-loupe" className={className} data-loupe-exam={examMode ? 'true' : 'false'}>
      <LoupeFrame
        size={size}
        highlight={!examMode}
        examMode={false}
        caption={examMode ? 'Magnified lens' : '4× Zoom · CSR = ' + csr}
      >
        {/* Fixed champagne index strip (top) */}
        <rect x="0" y="4" width="160" height="38" fill={T.metalChampagne} />
        <rect x="0" y="10" width="160" height="6" fill={T.metalLight} opacity="0.85" />
        <line x1="0" y1={INDEX_Y} x2="160" y2={INDEX_Y} stroke={T.ink} strokeWidth="2.6" />

        {/* Cream rotating disc rim strip (bottom) */}
        <rect x="0" y={INDEX_Y} width="160" height="118" fill={T.cream} />
        <line x1="0" y1="144" x2="160" y2="144" stroke={T.metalShade} strokeWidth="2" opacity="0.7" />

        {/* Mango coincidence band on the aligned circular division (hidden in Exam Test) */}
        {!examMode ? (
          <rect
            x={CENTER_X - 7}
            y={INDEX_Y + 2}
            width="14"
            height="46"
            rx="4"
            fill={T.mango}
            opacity="0.92"
          />
        ) : null}

        {/* Circular scale divisions marching horizontally past the index */}
        {Array.from({ length: 9 }, (_, index) => {
          const j = index - 4;
          const x = CENTER_X + j * TICK_SPACING_X;
          if (!insideLens(x, INDEX_Y + 8) || x < 4 || x > 156) return null;
          const value = (((csr - j) % CSD_COUNT) + CSD_COUNT) % CSD_COUNT;
          const isMajor = value % 5 === 0;
          const isMatch = !examMode && j === 0;
          const length = isMatch ? 38 : isMajor ? 32 : 24;
          return (
            <line
              key={'sp-csd-' + j}
              x1={x}
              y1={TICK_TOP_Y}
              x2={x}
              y2={Math.min(148, TICK_TOP_Y + length)}
              stroke={T.ink}
              strokeWidth={isMatch ? 3 : isMajor ? 2.2 : 1.5}
              strokeLinecap="round"
            />
          );
        })}

        {/* Small division numerals beside the index for major ticks (guided only) */}
        {Array.from({ length: 9 }, (_, index) => {
          if (examMode) return null;
          const j = index - 4;
          const x = CENTER_X + j * TICK_SPACING_X;
          const value = (((csr - j) % CSD_COUNT) + CSD_COUNT) % CSD_COUNT;
          if (value % 10 !== 0) return null;
          if (!insideLens(x, INDEX_Y + 52)) return null;
          return (
            <text
              key={'sp-csd-label-' + j}
              x={x}
              y={INDEX_Y + 57}
              textAnchor="middle"
              fill={T.ink}
              fontSize="10.5"
              fontWeight="700"
              style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
            >
              {value}
            </text>
          );
        })}

        {/* Fixed index pointer pointing down at the aligned division */}
        <path d={'M ' + CENTER_X + ' ' + (INDEX_Y + 2) + ' l -7 -10 h 14 z'} fill={T.ink} />
      </LoupeFrame>

      {!examMode ? (
        <div
          className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-center"
          data-loupe-helper="true"
        >
          <span
            data-loupe-match="true"
            className="mono-num inline-flex items-center rounded-full border-2 border-rim bg-mango px-2.5 py-0.5 text-xs font-bold text-[#1A1412] shadow-[0_2px_0_var(--shadow-ink)]"
          >
            Match: {csr}
          </span>
          <span className="mono-num rounded-full border-2 border-rim bg-elevated px-2.5 py-0.5 text-xs font-bold text-ink">
            PSR {scaleReading.psrMm.toFixed(1)} mm
          </span>
          <span className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink">
            TR {formatMm(scaleReading.totalMm)} mm
          </span>
        </div>
      ) : (
        <p className="mt-2 text-center text-xs font-semibold text-ink-2">
          Read the pitch scale mark, then the aligned circular division.
        </p>
      )}
    </div>
  );
}
