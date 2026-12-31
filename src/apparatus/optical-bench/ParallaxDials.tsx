import type { KeyboardEvent } from 'react';
import { CircleAlert, CheckCircle2, Eye } from 'lucide-react';
import { DragHandle } from '@/apparatus/shared/DragHandle';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { playSfx } from '@/utils/sfx';
import {
  OB_EYE_MAX_DEG,
  OB_EYE_TEST_MIN_DEG,
  OB_PARALLAX_TOL_MM,
  clampEyeDeg,
} from './engine';

export interface ParallaxDialsProps {
  /** Eye-level angle in degrees (-20..+20). */
  eyeDeg: number;
  /**
   * Displayed RELATIVE parallax shift (mm) from obParallaxGapMm(imagePark, vTrue, eyeDeg).
   * Never an absolute image position — the inset only ever shows the relative separation.
   */
  gapMm: number;
  examMode: boolean;
  /** Watch How walkthrough: controls are locked while the demo plays. */
  disabled?: boolean;
  /** Coach highlight ring when the active step targets the eye-level slider. */
  highlightEye?: boolean;
  onEyeChange?: (deg: number) => void;
}

const HIGHLIGHT = 'outline outline-[3px] outline-offset-2 outline-[#FFA559]';
const INSET_W = 280;
const INSET_H = 148;

function clampShiftPx(gapMm: number): number {
  if (!Number.isFinite(gapMm)) return 0;
  const raw = gapMm * 14;
  return Math.max(-66, Math.min(66, raw));
}

/** Clean-room side-view inset: eye head, the two needle glyphs and the RELATIVE shift only. */
function ParallaxInset({
  eyeDeg,
  gapMm,
  showNumber,
}: {
  eyeDeg: number;
  gapMm: number;
  showNumber: boolean;
}) {
  const swung = Math.abs(eyeDeg) >= OB_EYE_TEST_MIN_DEG;
  const shiftPx = clampShiftPx(gapMm);
  const needleX = 140;
  const imageX = needleX + shiftPx;
  const eyeX = 140 + eyeDeg * 1.7;
  const baseY = 112;
  const arrowY = 96;
  const shiftVisible = swung && Math.abs(shiftPx) >= 1;

  return (
    <svg
      id="ob-parallax-view"
      viewBox={`0 0 ${INSET_W} ${INSET_H}`}
      role="img"
      aria-label="Side-view parallax inset: the image needle and the image seen from your eye level"
      data-ob-parallax-view="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* hard comic shadow + cream face (always legible in both themes) */}
      <rect x={11} y={13} width={INSET_W - 22} height={INSET_H - 24} rx={12} fill={T.ink} />
      <rect
        x={6}
        y={8}
        width={INSET_W - 22}
        height={INSET_H - 24}
        rx={12}
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={3.5}
      />

      {/* sight lines from the eye to the two needle heads */}
      <line
        x1={eyeX}
        y1={38}
        x2={needleX}
        y2={50}
        stroke={T.metalDeep}
        strokeWidth={1.6}
        strokeDasharray="5 5"
        strokeLinecap="round"
      />
      <line
        x1={eyeX}
        y1={38}
        x2={imageX}
        y2={50}
        stroke={T.accentDeep}
        strokeWidth={1.6}
        strokeDasharray="5 5"
        strokeLinecap="round"
      />

      {/* bench edge */}
      <line
        x1={30}
        y1={baseY}
        x2={INSET_W - 36}
        y2={baseY}
        stroke={T.ink}
        strokeWidth={4.5}
        strokeLinecap="round"
      />

      {/* needle pin */}
      <line
        x1={needleX}
        y1={54}
        x2={needleX}
        y2={baseY}
        stroke={T.ink}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <circle cx={needleX} cy={52} r={11} fill={T.mango} stroke={T.ink} strokeWidth={2.6} />
      <text
        x={needleX}
        y={52.6}
        textAnchor="middle"
        dominantBaseline="central"
        fill={T.ink}
        fontSize="12"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        N
      </text>

      {/* image marker pin */}
      <line
        x1={imageX}
        y1={54}
        x2={imageX}
        y2={baseY}
        stroke={T.accentDeep}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <rect
        x={imageX - 9}
        y={43}
        width={18}
        height={18}
        rx={4}
        transform={'rotate(45 ' + imageX + ' 52)'}
        fill={T.accent}
        stroke={T.ink}
        strokeWidth={2.4}
      />
      <text
        x={imageX}
        y={52.6}
        textAnchor="middle"
        dominantBaseline="central"
        fill={T.ink}
        fontSize="11"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        I
      </text>

      {/* relative shift arrow only while the eye is swung off-axis */}
      {shiftVisible ? (
        <g data-parallax-arrow="true" aria-hidden="true">
          <line
            x1={Math.min(needleX, imageX) + 3}
            y1={arrowY}
            x2={Math.max(needleX, imageX) - 3}
            y2={arrowY}
            stroke={T.ink}
            strokeWidth={3}
            strokeLinecap="round"
          />
          <path
            d={
              imageX > needleX
                ? 'M ' + (imageX - 2) + ' ' + arrowY + ' L ' + (imageX - 11) + ' ' + (arrowY - 6) + ' L ' + (imageX - 11) + ' ' + (arrowY + 6) + ' Z'
                : 'M ' + (imageX + 2) + ' ' + arrowY + ' L ' + (imageX + 11) + ' ' + (arrowY - 6) + ' L ' + (imageX + 11) + ' ' + (arrowY + 6) + ' Z'
            }
            fill={T.accentDeep}
            stroke={T.ink}
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
        </g>
      ) : null}

      {/* eye head */}
      <ellipse cx={eyeX} cy={30} rx={19} ry={11} fill={T.cream} stroke={T.ink} strokeWidth={3.2} />
      <circle cx={eyeX + Math.max(-5, Math.min(5, eyeDeg * 0.3))} cy={30} r={5} fill={T.ink} />
      <circle
        cx={eyeX + Math.max(-5, Math.min(5, eyeDeg * 0.3)) - 1.6}
        cy={28.4}
        r={1.6}
        fill={T.cream}
      />

      {showNumber ? (
        <text
          x={INSET_W / 2 - 5}
          y={INSET_H - 32}
          textAnchor="middle"
          fill={T.ink}
          fontSize="10"
          fontWeight="700"
          style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
        >
          relative shift {gapMm >= 0 ? '+' : '−'}
          {Math.abs(gapMm).toFixed(1)} mm
        </text>
      ) : null}
    </svg>
  );
}

/**
 * Instrument panel: the side-view parallax inset, the eye-level control and the alignment pill.
 * Everything here is the instrument's own view — visible in ALL modes (the exam task is reading
 * the parked needle), while the inset only ever renders the RELATIVE shift, never a truth value.
 */
export function ParallaxDials({
  eyeDeg,
  gapMm,
  examMode,
  disabled = false,
  highlightEye = false,
  onEyeChange,
}: ParallaxDialsProps) {
  const eye = clampEyeDeg(eyeDeg);
  const swung = Math.abs(eye) >= OB_EYE_TEST_MIN_DEG;
  const gapVisible = swung && Math.abs(gapMm) > OB_PARALLAX_TOL_MM;

  const pillText = !swung
    ? 'Swing your eye level to test the parallax'
    : gapVisible
      ? 'Parallax visible — slide the image needle'
      : 'No parallax at this angle';
  const pillTone = !swung ? 'neutral' : gapVisible ? 'warn' : 'ok';

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || !onEyeChange) return;
    const step = event.shiftKey ? 5 : 1;
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = eye + step;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = eye - step;
    else if (event.key === 'Home') next = 0;
    if (next === null) return;
    event.preventDefault();
    const clamped = clampEyeDeg(next);
    if (clamped !== eye) {
      playSfx('tactile-clack');
      onEyeChange(clamped);
    }
  };

  return (
    <div
      id="ob-bench-instruments"
      className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4"
    >
      {/* Side-view parallax inset */}
      <div className="min-w-0 sm:flex-1">
        <ParallaxInset eyeDeg={eye} gapMm={gapMm} showNumber={!examMode} />
      </div>

      {/* Eye-level control + alignment pill */}
      <div className="flex min-w-0 flex-col gap-2 sm:flex-1">
        <div
          id="ob-eye-level"
          className={
            'flex flex-col gap-1.5 rounded-btn border-2 border-line bg-card px-3 py-2 ' +
            (highlightEye ? HIGHLIGHT : '')
          }
        >
          <div className="flex flex-wrap items-center gap-2">
            <DragHandle
              label="Adjust eye level with arrow keys"
              orientation="horizontal"
              disabled={disabled}
              onKeyDown={handleKeyDown}
            />
            <span className="micro-label shrink-0">Eye level</span>
            <span className="mono-num rounded-full border-2 border-rim bg-mango px-2.5 py-0.5 text-xs font-bold text-[#1A1412]">
              {eye > 0 ? '+' : ''}
              {eye}°
            </span>
          </div>
          <input
            id="ob-eye-slider"
            type="range"
            min={-OB_EYE_MAX_DEG}
            max={OB_EYE_MAX_DEG}
            step={1}
            value={eye}
            disabled={disabled}
            aria-label="Eye level angle in degrees"
            onChange={(e) => onEyeChange?.(clampEyeDeg(Number(e.target.value)))}
            className="h-11 w-full min-w-0 cursor-pointer accent-[#E09F1F] disabled:cursor-not-allowed disabled:opacity-60"
          />
          <p className="text-[11px] font-semibold leading-snug text-ink-2">
            Swing the eye sideways and watch the two pins in the inset — they separate only when
            the image needle is away from the image.
          </p>
        </div>

        <p
          id="ob-alignment-pill"
          role="status"
          aria-live="polite"
          className={
            'flex min-h-11 items-center gap-2 rounded-btn border-2 border-rim px-3 py-2 text-xs font-bold ' +
            (pillTone === 'ok'
              ? 'bg-palm text-[#1A1412]'
              : pillTone === 'warn'
                ? 'bg-accent-soft text-accent-text'
                : 'bg-elevated text-ink')
          }
        >
          {pillTone === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : pillTone === 'warn' ? (
            <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{pillText}</span>
        </p>
      </div>
    </div>
  );
}
