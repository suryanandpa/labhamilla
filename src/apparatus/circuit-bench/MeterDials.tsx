import type { KeyboardEvent } from 'react';
import { AnalogMeter } from '@/apparatus/shared/AnalogMeter';
import { DragHandle } from '@/apparatus/shared/DragHandle';
import { playSfx } from '@/utils/sfx';
import { MAX_PARALLAX_DEG, clampParallaxDeg } from './engine';
import type { CircuitPreset } from './circuitPresets';

export interface MeterDialsProps {
  /** Active circuit-bench preset (drives every AnalogMeter min/max/step/label config). */
  preset: CircuitPreset;
  /** Displayed reading for each meter, keyed by meter id (already zero/parallax-shifted). */
  meterValues: Readonly<Record<string, number | undefined>>;
  /** Optional subset of meter ids to render (the diode bias switch swaps the pair). */
  visibleMeterIds?: readonly string[];
  examMode: boolean;
  /** Watch How walkthrough: controls are locked while the demo plays. */
  disabled?: boolean;
  /** Coach highlight ring when the active step targets the meters panel. */
  highlighted?: boolean;
  /** ohm's-law only: current eye-level angle in degrees (-20..+20). */
  parallaxDeg?: number;
  onParallaxChange?: (deg: number) => void;
}

/**
 * `.micro-label` uppercases the whole sub-label, so keep the range tail (after the first
 * " · ") in a `normal-case` span to preserve SI unit casing (0–100 mA, 0–50 µA).
 */
function SubLabel({ text }: { text: string }) {
  const splitAt = text.indexOf(' · ');
  if (splitAt === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, splitAt)}
      {' · '}
      <span className="normal-case">{text.slice(splitAt + 3)}</span>
    </>
  );
}

/**
 * Readable meter panel: renders the active preset's AnalogMeter configs (the ohm's-law pair is
 * byte-identical: series 0-100 mA, LC 2 mA + parallel 0-3 V, LC 0.05 V) plus the eye-level
 * alignment control when the preset declares `eyeLevelControl` (ohm's-law only).
 */
export function MeterDials({
  preset,
  meterValues,
  visibleMeterIds,
  examMode,
  disabled = false,
  highlighted = false,
  parallaxDeg = 0,
  onParallaxChange,
}: MeterDialsProps) {
  const meters = visibleMeterIds
    ? preset.meters.filter((meter) => visibleMeterIds.includes(meter.id))
    : preset.meters;

  const handleEyeKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || !onParallaxChange) return;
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
        {meters.map((meter) => (
          <div key={meter.id} id={meter.id} className="flex flex-col items-center gap-1">
            <AnalogMeter
              min={meter.min}
              max={meter.max}
              value={meterValues[meter.id] ?? 0}
              majorStep={meter.majorStep}
              minorStep={meter.minorStep}
              unit={meter.unit}
              label={meter.label}
              size={224}
            />
            <span className="micro-label">
              <SubLabel text={meter.subLabel} />
            </span>
          </div>
        ))}
      </div>

      {/* Eye-level alignment control (ohm's-law only; its catalog alone lists parallaxOffset) */}
      {preset.eyeLevelControl ? (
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
            onChange={(e) => onParallaxChange?.(clampParallaxDeg(Number(e.target.value)))}
            className="h-11 w-full min-w-0 cursor-pointer accent-[#E09F1F] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-1"
          />
          {!examMode ? (
            <span className="mono-num shrink-0 text-xs font-bold text-ink">
              {parallaxDeg > 0 ? '+' : ''}
              {parallaxDeg}°
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
