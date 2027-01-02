import { LoupeFrame } from '@/apparatus/shared/LoupeFrame';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { VSD_COUNT, formatCm, type DecomposedReading } from './engine';

export interface LoupeInsetProps {
  /** Exact reading currently displayed on the Vernier & Main scales. */
  scaleReading: DecomposedReading;
  /** True during Exam Test: hides coincidence highlight, Match pill, and auto-readout. */
  examMode: boolean;
  /** Rendered diameter of the circular lens in px (default 228). */
  size?: number;
  className?: string;
}

const CENTER_X = 80;
const LENS_CENTER_Y = 80;
const MIDLINE_Y = 78;
const PX_PER_CM_LOUPE = 82;
const VSD_PITCH_CM = 0.09;

/** Everything drawn inside the lens must stay this far from the centre (clip radius is 58). */
const LENS_SAFE_R = 56.5;
const MAIN_TICK_LEN = { cm: 12, half: 8, minor: 6 } as const;
const VERNIER_TICK_LEN = { major: 20, minor: 12 } as const;
/** Baseline of the main-scale integer numerals (glyphs sit roughly y 54.6..62). */
const MAIN_LABEL_Y = 62;
/** Baseline of the vernier 0 / 5 / 10 numerals (glyphs sit roughly y 100..109.5). */
const VERNIER_LABEL_Y = 109;

function insideLens(x: number, y: number): boolean {
  return Math.hypot(x - CENTER_X, y - LENS_CENTER_Y) <= LENS_SAFE_R;
}

/** Conservative corner check for a single-digit main-scale numeral (font 11.5, half-width 4.2). */
function mainLabelFits(x: number): boolean {
  return Math.hypot(Math.abs(x - CENTER_X) + 4.2, LENS_CENTER_Y - (MAIN_LABEL_Y - 8.6)) <= 55;
}

/** Conservative corner check for a vernier 0 / 5 / 10 numeral (font 10.5, half-width 6.5). */
function vernierLabelFits(x: number): boolean {
  return Math.hypot(Math.abs(x - CENTER_X) + 6.5, VERNIER_LABEL_Y + 0.8 - LENS_CENTER_Y) <= LENS_SAFE_R;
}

/**
 * 4x magnified circular alignment loupe wrapping shared LoupeFrame.
 * Scaled to 82 px/cm so ALL 0..10 vernier ticks, 0/5/10 labels and nearby main-scale
 * numerals sit comfortably inside the r=58 circular mask; main-scale numerals are only
 * drawn when their full glyph box clears the mask. The "Match: N" pill lives outside the
 * lens mask below the circle (and stays strictly hidden in Exam Test).
 */
export function LoupeInset({
  scaleReading,
  examMode,
  size = 228,
  className,
}: LoupeInsetProps) {
  const vernierZeroCm = scaleReading.totalCm;
  // Center the 160x160 lens roughly at the middle of the 0..10 Vernier scale so every tick stays visible.
  const viewCenterCm = vernierZeroCm + 0.45;

  const cmToX = (cm: number) => CENTER_X + (cm - viewCenterCm) * PX_PER_CM_LOUPE;

  // Candidate main scale tenths spanning [-0.85 cm, +0.85 cm] around viewCenterCm.
  const minTenth = Math.floor((viewCenterCm - 0.85) * 10);
  const maxTenth = Math.ceil((viewCenterCm + 0.85) * 10);
  const mainTicks: number[] = [];
  for (let t = minTenth; t <= maxTenth; t += 1) {
    const x = cmToX(t / 10);
    const isCm = t % 10 === 0;
    const isHalf = !isCm && Math.abs(t % 10) === 5;
    const len = isCm ? MAIN_TICK_LEN.cm : isHalf ? MAIN_TICK_LEN.half : MAIN_TICK_LEN.minor;
    if (insideLens(x, MIDLINE_Y) && insideLens(x, MIDLINE_Y - len)) {
      mainTicks.push(t);
    }
  }

  const coincideX = cmToX(vernierZeroCm + scaleReading.vc * VSD_PITCH_CM);
  const vernierZeroX = cmToX(vernierZeroCm);

  return (
    <div id="vernier-loupe" className={className} data-loupe-exam={examMode ? 'true' : 'false'}>
      <LoupeFrame
        size={size}
        highlight={!examMode}
        examMode={false}
        caption={examMode ? '4× Optical Loupe' : '4× Zoom · VC = ' + scaleReading.vc}
      >
        {/* Champagne main beam strip (upper half, y 34..78) */}
        <rect x="0" y="34" width="160" height={MIDLINE_Y - 34} fill={T.metalChampagne} />
        {/* Warm cream vernier strip (lower half, y 78..122) */}
        <rect x="0" y={MIDLINE_Y} width="160" height="44" fill={T.cream} />

        {/* Horizontal parting line */}
        <line x1="0" y1={MIDLINE_Y} x2="160" y2={MIDLINE_Y} stroke={T.ink} strokeWidth="2.2" />

        {/* Coincidence mango highlight band (STRICTLY hidden in Exam Test) */}
        {!examMode ? (
          <rect
            x={coincideX - 4}
            y="46"
            width="8"
            height="64"
            rx="3"
            fill={T.mango}
            opacity="0.92"
          />
        ) : null}

        {/* Main scale ticks + safe integer-cm numerals */}
        {mainTicks.map((tenth) => {
          const x = cmToX(tenth / 10);
          const isCm = tenth % 10 === 0;
          const isHalf = !isCm && Math.abs(tenth % 10) === 5;
          const h = isCm ? MAIN_TICK_LEN.cm : isHalf ? MAIN_TICK_LEN.half : MAIN_TICK_LEN.minor;
          const showLabel = isCm && tenth >= 0 && mainLabelFits(x);
          return (
            <g key={'lm-' + tenth}>
              <line
                x1={x}
                y1={MIDLINE_Y}
                x2={x}
                y2={MIDLINE_Y - h}
                stroke={T.ink}
                strokeWidth={isCm ? 2.4 : 1.5}
                strokeLinecap="round"
              />
              {showLabel ? (
                <text
                  x={x}
                  y={MAIN_LABEL_Y}
                  textAnchor="middle"
                  fill={T.ink}
                  fontSize="11.5"
                  fontWeight="700"
                  style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
                >
                  {tenth / 10}
                </text>
              ) : null}
            </g>
          );
        })}

        {/* Vernier scale ticks (0..10) — fixed lens positions around the vernier zero */}
        {Array.from({ length: VSD_COUNT + 1 }, (_, k) => {
          const x = cmToX(vernierZeroCm + k * VSD_PITCH_CM);
          const isMajor = k === 0 || k === 5 || k === 10;
          const len = isMajor ? VERNIER_TICK_LEN.major : VERNIER_TICK_LEN.minor;
          if (!insideLens(x, MIDLINE_Y) || !insideLens(x, MIDLINE_Y + len)) return null;
          const isMatch = !examMode && k === scaleReading.vc;
          return (
            <g key={'lv-' + k}>
              <line
                x1={x}
                y1={MIDLINE_Y}
                x2={x}
                y2={MIDLINE_Y + len}
                stroke={T.ink}
                strokeWidth={isMatch ? 2.6 : isMajor ? 2.2 : 1.4}
                strokeLinecap="round"
              />
              {isMajor && vernierLabelFits(x) ? (
                <text
                  x={x}
                  y={VERNIER_LABEL_Y}
                  textAnchor="middle"
                  fill={T.ink}
                  fontSize="10.5"
                  fontWeight="700"
                  style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
                >
                  {k}
                </text>
              ) : null}
            </g>
          );
        })}

        {/* Tiny vernier zero arrow pointing upward */}
        <path d={'M ' + vernierZeroX + ' ' + (MIDLINE_Y + 1) + ' l -3 6 h 6 z'} fill={T.accentDeep} />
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
            Match: {scaleReading.vc}
          </span>
          <span className="mono-num rounded-full border-2 border-rim bg-elevated px-2.5 py-0.5 text-xs font-bold text-ink">
            MSR {scaleReading.msrCm.toFixed(1)} cm
          </span>
          <span className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink">
            TR {formatCm(scaleReading.totalCm)} cm
          </span>
        </div>
      ) : (
        <p className="mt-2 text-center text-xs font-semibold text-ink-2">
          Read MSR left of orange arrow, then spot the aligned tick (0–9).
        </p>
      )}
    </div>
  );
}
