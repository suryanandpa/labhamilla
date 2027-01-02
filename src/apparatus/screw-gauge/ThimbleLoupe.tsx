import { LoupeFrame } from '@/apparatus/shared/LoupeFrame';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { CSD_COUNT, formatMm, type DecomposedMmReading } from './engine';

export interface ThimbleLoupeProps {
  /** Exact reading currently displayed on the sleeve pitch scale + thimble circular scale. */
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
const REF_Y = 82;
const EDGE_X = 96;
const PX_PER_MM_LOUPE = 24;
const CSD_SPACING_Y = 11;
const MM_LABEL_Y = 63;

function insideLens(x: number, y: number): boolean {
  return Math.hypot(x - CENTER_X, y - CENTER_Y) <= SAFE_R;
}

/** Conservative corner check for a 1–2 character sleeve numeral (font 11). */
function sleeveLabelFits(x: number): boolean {
  return Math.hypot(Math.abs(x - CENTER_X) + 7, MM_LABEL_Y - 5.5 - CENTER_Y) <= SAFE_R;
}

/**
 * 4x magnified circular loupe wrapping shared LoupeFrame.
 * Left: champagne sleeve strip with integer mm marks above the reference line and
 * half-mm marks below. Right: cream thimble edge strip with circular divisions marching
 * vertically past the reference line. The mango band marks the coinciding division and
 * stays strictly hidden during Exam Test.
 */
export function ThimbleLoupe({ scaleReading, examMode, size = 228, className }: ThimbleLoupeProps) {
  const observed = scaleReading.totalMm;
  const csr = scaleReading.csr;
  const sleeveToX = (mm: number) => EDGE_X + (mm - observed) * PX_PER_MM_LOUPE;

  const integerTicks: number[] = [];
  const firstInteger = Math.floor(observed) - 4;
  const lastInteger = Math.floor(observed) + 2;
  for (let mm = firstInteger; mm <= lastInteger; mm += 1) {
    const x = sleeveToX(mm);
    if (x > EDGE_X + 0.5) continue;
    if (x < 6 || x > 154) continue;
    if (!insideLens(x, REF_Y) || !insideLens(x, REF_Y - 14)) continue;
    integerTicks.push(mm);
  }

  const halfTicks: number[] = [];
  for (let mm = firstInteger; mm <= lastInteger; mm += 1) {
    const value = mm + 0.5;
    if (value > observed + 0.001) continue;
    const x = sleeveToX(value);
    if (x > EDGE_X + 0.5) continue;
    if (x < 6 || x > 154) continue;
    if (!insideLens(x, REF_Y) || !insideLens(x, REF_Y + 9)) continue;
    halfTicks.push(value);
  }

  const psrX = sleeveToX(scaleReading.psrMm);

  return (
    <div id="screw-loupe" className={className} data-loupe-exam={examMode ? 'true' : 'false'}>
      <LoupeFrame
        size={size}
        highlight={!examMode}
        examMode={false}
        caption={examMode ? 'Magnified lens' : '4× Zoom · CSR = ' + csr}
      >
        {/* Champagne sleeve strip (left) + cream thimble edge strip (right) */}
        <rect x="0" y="8" width={EDGE_X} height="144" fill={T.metalChampagne} />
        <rect x={EDGE_X} y="8" width={160 - EDGE_X} height="144" fill={T.cream} />

        {/* Sleeve highlight strip + reference line */}
        <rect x="0" y="40" width={EDGE_X} height="7" fill={T.metalLight} opacity="0.85" />
        <line x1="12" y1={REF_Y} x2={EDGE_X + 34} y2={REF_Y} stroke={T.ink} strokeWidth="2.4" strokeLinecap="round" />

        {/* Thimble edge divider */}
        <line x1={EDGE_X} y1="8" x2={EDGE_X} y2="152" stroke={T.ink} strokeWidth="2.8" />

        {/* Half-millimetre marks below the reference line */}
        {halfTicks.map((value) => (
          <line
            key={'half-' + value}
            x1={sleeveToX(value)}
            y1={REF_Y}
            x2={sleeveToX(value)}
            y2={REF_Y + 9}
            stroke={T.ink}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        ))}

        {/* Integer millimetre marks + safe numerals above the reference line */}
        {integerTicks.map((mm) => {
          const x = sleeveToX(mm);
          return (
            <g key={'mm-' + mm}>
              <line
                x1={x}
                y1={REF_Y}
                x2={x}
                y2={REF_Y - 14}
                stroke={T.ink}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              {sleeveLabelFits(x) ? (
                <text
                  x={x}
                  y={MM_LABEL_Y}
                  textAnchor="middle"
                  fill={T.ink}
                  fontSize="11"
                  fontWeight="700"
                  style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
                >
                  {mm}
                </text>
              ) : null}
            </g>
          );
        })}

        {/* Mango coincidence band on the aligned circular tick (hidden in Exam Test) */}
        {!examMode ? (
          <rect
            x={EDGE_X + 2}
            y={REF_Y - 6}
            width="35"
            height="12"
            rx="4"
            fill={T.mango}
            opacity="0.92"
          />
        ) : null}

        {/* Circular scale divisions marching along the thimble edge */}
        {Array.from({ length: 9 }, (_, index) => {
          const j = index - 4;
          const y = REF_Y + j * CSD_SPACING_Y;
          if (!insideLens(EDGE_X + 10, y) || y < 14 || y > 146) return null;
          const value = (((csr - j) % CSD_COUNT) + CSD_COUNT) % CSD_COUNT;
          const isMajor = value % 5 === 0;
          const isMatch = !examMode && j === 0;
          return (
            <line
              key={'csd-' + j}
              x1={EDGE_X + 4}
              y1={y}
              x2={EDGE_X + (isMajor ? 32 : 26)}
              y2={y}
              stroke={T.ink}
              strokeWidth={isMatch ? 3 : isMajor ? 2.2 : 1.5}
              strokeLinecap="round"
            />
          );
        })}

        {/* Tiny orange arrow pointing at the PSR tick */}
        <path
          d={'M ' + psrX + ' 91 l -4 8 h 8 z'}
          fill={T.accentDeep}
        />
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
          Read the last full sleeve mark, then the aligned circular division.
        </p>
      )}
    </div>
  );
}
