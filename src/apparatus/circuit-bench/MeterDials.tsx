import type { KeyboardEvent } from 'react';
import { AnalogMeter } from '@/apparatus/shared/AnalogMeter';
import { DragHandle } from '@/apparatus/shared/DragHandle';
import { playSfx } from '@/utils/sfx';
import { MAX_PARALLAX_DEG, clampParallaxDeg } from './engine';

export interface MeterDialsProps {
  /** Key state: open means resting zero (0 + zero error) and 0 V. */
  keyClosed: boolean;
  /** Displayed ammeter current in amperes (true + zero error + parallax shift). */
  displayedCurrentA: number;
  /** Displayed voltmeter voltage in volts (true + parallax shift). */
  displayedVoltageV: number;
  /** True seeded ammeter zero error in mA (resting needle offset with the key open). */
  zeroErrorMa: number;
  /** Current eye-level angle in degrees (-20..+20). */
  parallaxDeg: number;
  examMode: boolean;
  /** Watch How walkthrough: controls are locked while the demo plays. */
  disabled?: boolean;
  /** Coach highlight ring when the active step targets the meters panel. */
  highlighted?: boolean;
  onParallaxChange: (deg: number) => void;
}

/**
 * Readable meter panel: shared AnalogMeter #1 (ammeter, series, 0-100 mA, LC 2 mA) and
 * AnalogMeter #2 (voltmeter, parallel, 0-3 V, LC 0.05 V) plus the eye-level alignment control
 * that zeroes the parallax shift.
 */
export function MeterDials({
  keyClosed,
  displayedCurrentA,
  displayedVoltageV,
  zeroErrorMa,
  parallaxDeg,
  examMode,
  disabled = false,
  highlighted = false,
  onParallaxChange,
}: MeterDialsProps) {
  const ammeterMa = keyClosed ? displayedCurrentA * 1000 : zeroErrorMa;
  const voltmeterV = keyClosed ? displayedVoltageV : 0;

  const handleEyeKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const step = event.shiftKey ? 5 : 1;
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = parallaxDeg + step;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = parallaxDeg - step;
    else if (event.key === 'Home') next = 0;
    if (next === null) return;
    event.preventDefault();
    const clamped = clampParallaxDeg(next);
    if (clamped !== parallaxDeg) {
      playSfx('tactile-clack');
      onParallaxChange(clamped);
    }
  };

  const eyeHint =
    parallaxDeg === 0
      ? 'Eye 0° — level with the dials'
      : 'Eye ' + (parallaxDeg > 0 ? '+' : '') + parallaxDeg + '° — center it';

  return (
    <div
      id="circuit-bench-meters"
      className={
        'flex flex-col gap-3 ' +
        (highlighted ? 'outline outline-[3px] outline-offset-2 outline-[#FFA559]' : '')
      }
    >
      <div className="flex flex-wrap items-start justify-center gap-4 sm:gap-6">
        <div id="circuit-ammeter" className="flex flex-col items-center gap-1">
          <AnalogMeter
            min={0}
            max={100}
            value={ammeterMa}
            majorStep={20}
            minorStep={2}
            unit="mA"
            label="Ammeter (series)"
            size={224}
          />
          <span className="micro-label">Ammeter (series) · 0–100 mA</span>
        </div>
        <div id="circuit-voltmeter" className="flex flex-col items-center gap-1">
          <AnalogMeter
            min={0}
            max={3}
            value={voltmeterV}
            majorStep={1}
            minorStep={0.05}
            unit="V"
            label="Voltmeter (parallel)"
            size={224}
          />
          <span className="micro-label">Voltmeter (parallel) · 0–3 V</span>
        </div>
      </div>

      {/* Eye-level alignment control (id ring target for the zero-check step) */}
      <div
        id="circuit-eye-level"
        className="flex flex-col gap-1.5 rounded-btn border-2 border-line bg-card px-3 py-2 sm:flex-row sm:items-center sm:gap-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <DragHandle
            label="Adjust eye level with arrow keys"
            orientation="horizontal"
            disabled={disabled}
            onKeyDown={handleEyeKeyDown}
          />
          {!examMode ? (
            <span className="mono-num rounded-full border-2 border-rim bg-mango px-2.5 py-0.5 text-xs font-bold text-[#1A1412]">
              {eyeHint}
            </span>
          ) : (
            <span className="micro-label shrink-0">Eye level</span>
          )}
        </div>
        <input
          id="circuit-eye-slider"
          type="range"
          min={-MAX_PARALLAX_DEG}
          max={MAX_PARALLAX_DEG}
          step={1}
          value={parallaxDeg}
          disabled={disabled}
          aria-label="Eye level angle in degrees"
          onChange={(e) => onParallaxChange(clampParallaxDeg(Number(e.target.value)))}
          className="h-11 w-full min-w-0 cursor-pointer accent-[#E09F1F] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-1"
        />
        {!examMode ? (
          <span className="mono-num shrink-0 text-xs font-bold text-ink">
            {parallaxDeg > 0 ? '+' : ''}
            {parallaxDeg}°
          </span>
        ) : null}
      </div>
    </div>
  );
}
