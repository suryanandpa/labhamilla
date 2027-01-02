import type { KeyboardEvent } from 'react';
import { DragHandle } from '@/apparatus/shared/DragHandle';
import { LoupeFrame } from '@/apparatus/shared/LoupeFrame';
import { MeniscusFill } from '@/apparatus/shared/MeniscusFill';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import {
  MAX_PARALLAX_DEG,
  buretteGraduationTicks,
  clampParallaxDeg,
  formatBuretteReading,
  parallaxShiftHundredths,
} from './engine';
import { CHE_01_PRESET, type TitrationPreset } from './titrationPresets';

export interface MeniscusLoupeProps {
  /** True meniscus reading of the burette (hundredths). */
  trueReadingHundredths: number;
  /** Apparent reading seen through the lens (true + parallax shift, hundredths). */
  apparentReadingHundredths: number;
  /** Eye-level angle in whole degrees (-20..+20). */
  eyeAngleDeg: number;
  /** True when the parallaxOffset mess-up is active. */
  parallaxEnabled: boolean;
  /** True during Exam Test: lens stays usable, but every numeric helper pill is hidden. */
  examMode: boolean;
  /** Disable the eye-level controls during Watch How. */
  disabled?: boolean;
  /** Reagent / meniscus preset (defaults to che-01 upper meniscus KMnO4). */
  preset?: TitrationPreset;
  onEyeAngleChange: (deg: number) => void;
  size?: number;
  className?: string;
}

/* LoupeFrame clips to circle (80, 80, r = 58). Keep every tick / numeral / arc >= 3 px inside. */
const LENS_CX = 80;
const LENS_CY = 80;
const LENS_SAFE_R = 56.5;
const PX_PER_HUNDREDTH = 2.4;
const COL_X = 38;
const COL_W = 42;
const LIQUID_X = COL_X + 3;
const LIQUID_W = COL_W - 6;
const TICK_START_X = 84;
const LABEL_X = 97;
const LABEL_APPROX_W = 25;

function pointInLens(x: number, y: number): boolean {
  return Math.hypot(x - LENS_CX, y - LENS_CY) <= LENS_SAFE_R;
}

/** Conservative corner check for a 4-character graduation label ("16.4"). */
function labelFitsInLens(y: number): boolean {
  return (
    Math.hypot(LABEL_X + LABEL_APPROX_W - LENS_CX, Math.abs(y - LENS_CY) + 5.5) <= LENS_SAFE_R
  );
}

/**
 * Magnified meniscus circular lens wrapping the shared LoupeFrame.
 * KMnO4 (che-01) bends upward (upper meniscus, reading at the top of the arch); colourless
 * acidimetry/alkalimetry (che-02/03) dips downward (lower meniscus, reading at the bottom of the curve).
 *
 * LoupeFrame returns null when examMode={true}, so we always pass examMode={false} to keep the
 * optical lens usable by eye during Exam Test. Every numeric reading pill, shift helper, callout
 * and the dashed guide line is gated with !examMode instead; the caption stays neutral.
 */
export function MeniscusLoupe({
  trueReadingHundredths,
  apparentReadingHundredths,
  eyeAngleDeg,
  parallaxEnabled,
  examMode,
  disabled = false,
  preset = CHE_01_PRESET,
  onEyeAngleChange,
  size = 192,
  className,
}: MeniscusLoupeProps) {
  const apparent = apparentReadingHundredths;
  const shift = parallaxShiftHundredths(eyeAngleDeg, parallaxEnabled);
  const ticks = buretteGraduationTicks(apparent, 32, 10);

  const nudgeEye = (delta: number) => {
    if (disabled || !parallaxEnabled) return;
    onEyeAngleChange(clampParallaxDeg(eyeAngleDeg + delta));
  };

  const handleHandleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 5 : 1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      nudgeEye(step);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      nudgeEye(-step);
    } else if (event.key === 'Home') {
      event.preventDefault();
      if (!disabled && parallaxEnabled) onEyeAngleChange(0);
    }
  };

  return (
    <div id="titration-loupe" className={className} data-loupe-exam={examMode ? 'true' : 'false'}>
      <LoupeFrame
        size={size}
        highlight={!examMode && !parallaxEnabled}
        examMode={false}
        caption={examMode ? 'Magnified lens' : preset.titrant.meniscusLabel}
      >
        {/* Glass column backing tint */}
        <rect x={COL_X} y="6" width={COL_W} height="148" rx="5" fill={T.elevated} />

        {/* Preset titrant column with shared MeniscusFill (meniscus at lens centre y = 80) */}
        <MeniscusFill
          x={LIQUID_X}
          y={LENS_CY}
          width={LIQUID_W}
          height={96}
          level={1}
          meniscus={preset.titrant.meniscusRead}
          curveDepth={5.5}
          fillColor={preset.titrant.liquidHex}
          surfaceColor={preset.titrant.meniscusRimHex}
          showGuideLine={!examMode}
          bottomRadius={2}
        />

        {/* Glass column walls */}
        <line x1={COL_X} y1="4" x2={COL_X} y2="156" stroke={T.ink} strokeWidth="3" strokeLinecap="round" />
        <line
          x1={COL_X + COL_W}
          y1="4"
          x2={COL_X + COL_W}
          y2="156"
          stroke={T.ink}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <rect
          x={COL_X}
          y="5"
          width={COL_W}
          height="150"
          rx="5"
          fill="none"
          stroke={T.ink}
          strokeWidth="3.5"
        />

        {/* Graduation ticks every 0.05 mL (0.10 mL majors), positioned so the apparent level sits at y = 80 */}
        {ticks.map((tick) => {
          const y = LENS_CY + (tick.hundredths - apparent) * PX_PER_HUNDREDTH;
          const len = tick.major ? 12 : 6.5;
          if (!pointInLens(TICK_START_X, y) || !pointInLens(TICK_START_X + len, y)) return null;
          return (
            <line
              key={'loupe-tick-' + tick.hundredths}
              x1={TICK_START_X}
              y1={y}
              x2={TICK_START_X + len}
              y2={y}
              stroke={T.ink}
              strokeWidth={tick.major ? 2.2 : 1.4}
              strokeLinecap="round"
            />
          );
        })}

        {/* Numerals every 0.10 mL, only when the full glyph box safely clears the circular mask */}
        {ticks.map((tick) => {
          if (tick.label === null) return null;
          const y = LENS_CY + (tick.hundredths - apparent) * PX_PER_HUNDREDTH;
          if (!labelFitsInLens(y)) return null;
          return (
            <text
              key={'loupe-label-' + tick.hundredths}
              x={LABEL_X}
              y={y + 3.7}
              textAnchor="start"
              fill={T.ink}
              fontSize="10.5"
              fontWeight="700"
              style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
            >
              {tick.label}
            </text>
          );
        })}

        {/* Exam-safe tiny focus bracket at the apparent level: no numerals, no target bands */}
        <path
          d={
            'M ' +
            (TICK_START_X - 2) +
            ' ' +
            (LENS_CY - 4) +
            ' l -3 4 l 3 4 M ' +
            (TICK_START_X - 2) +
            ' ' +
            (LENS_CY + 4) +
            ' l -3 -4 l 3 -4'
          }
          fill="none"
          stroke={T.accentDeep}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </LoupeFrame>

      {!examMode ? (
        <div
          className="mt-2 flex max-w-[260px] flex-wrap items-center justify-center gap-1.5 text-center"
          data-loupe-helper="true"
        >
          <span
            data-loupe-reading="true"
            className="mono-num inline-flex items-center rounded-full border-2 border-rim bg-mango px-2.5 py-0.5 text-xs font-bold text-[#1A1412] shadow-[0_2px_0_var(--shadow-ink)]"
          >
            Lens: {formatBuretteReading(apparent)} mL
          </span>
          <span className="rounded-full border-2 border-rim bg-elevated px-2.5 py-0.5 text-xs font-bold text-ink">
            {parallaxEnabled
              ? 'Read ' + preset.titrant.meniscusRead + ' meniscus at eye level'
              : preset.titrant.meniscusRead === 'upper'
                ? 'Top of the arch = reading'
                : 'Bottom of the curve = reading'}
          </span>
          {parallaxEnabled && shift !== 0 ? (
            <span className="mono-num rounded-full border-2 border-rim bg-card px-2.5 py-0.5 text-xs font-bold text-ink">
              Eye shift {shift > 0 ? '+' : ''}
              {(shift / 100).toFixed(2)} mL · true {formatBuretteReading(trueReadingHundredths)} mL
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Eye-level control for the parallax mess-up. A physical control, usable in Exam Test too. */}
      {parallaxEnabled ? (
        <div className="mt-3 flex w-full flex-col gap-2 border-t-2 border-line pt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="titration-eye-angle" className="micro-label">
              Eye level (parallax)
            </label>
            <span className="mono-num text-xs font-bold text-ink">
              {eyeAngleDeg > 0 ? '+' : ''}
              {eyeAngleDeg}°{eyeAngleDeg === 0 ? ' · level' : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <DragHandle
              label="Nudge eye level with arrow keys"
              orientation="horizontal"
              disabled={disabled || !parallaxEnabled}
              onKeyDown={handleHandleKeyDown}
            />
            <input
              id="titration-eye-angle"
              name="titration-eye-angle"
              type="range"
              min={-MAX_PARALLAX_DEG}
              max={MAX_PARALLAX_DEG}
              step={1}
              value={eyeAngleDeg}
              disabled={disabled}
              aria-label="Eye level angle in degrees"
              aria-valuetext={eyeAngleDeg + ' degrees'}
              onChange={(e) => onEyeAngleChange(clampParallaxDeg(Number(e.target.value)))}
              className="h-11 min-w-0 flex-1 cursor-pointer accent-[#E09F1F] disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
          {!examMode ? (
            <p className="text-xs font-semibold text-ink-2">
              {eyeAngleDeg === 0
                ? 'Eye centred at 0°: the ' + preset.titrant.meniscusRead + ' meniscus reading is sharp.'
                : 'Centre the eye at 0° so the ' + preset.titrant.meniscusRead + ' meniscus sits on its true graduation.'}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
