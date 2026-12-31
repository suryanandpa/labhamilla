import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import {
  BS_SCALE_MAX_DIV,
  BS_SCALE_MIN_DIV,
  type BalanceWeightChip,
} from './engine';
import type { BalanceScaleScaleSpec } from './balanceScalePresets';

export interface BalanceScaleSvgProps {
  scaleSpec: BalanceScaleScaleSpec;
  examMode: boolean;
  /** Watch How walkthrough: controls are locked while the demo plays. */
  disabled?: boolean;
  /** True once the given solid sits in the left pan. */
  solidPlaced: boolean;
  /** Weight chips currently in the right pan (stacked on the pan). */
  placedChips: readonly BalanceWeightChip[];
  /** Pointer rest position displayed on the scale, in divisions. */
  pointerDiv: number;
  /** First-swing turning-point markers after a release (div); null while the beam is held. */
  extremes: { leftDiv: number; rightDiv: number } | null;
  className?: string;
}

const VIEW_W = 760;
const VIEW_H = 540;
const PIVOT_X = 380;
const PIVOT_Y = 120;
const BEAM_HALF = 280;
const POINTER_LEN = 220;
const MAX_SWING_DEG = 28;
/** Beam tilt is far smaller than the pointer swing (the pointer is the long arm). */
const BEAM_TILT_FACTOR = 0.22;
const DEG = Math.PI / 180;

/** Warm wood pillar + brass base (clean-room, zero blue). */
const WOOD = '#C47A3D';
const WOOD_DEEP = '#8C5A2B';

interface Point {
  x: number;
  y: number;
}

/** Point on the circle swept by the pointer tip for a division value. */
function arcPoint(div: number, radius: number): Point {
  const clamped = Math.min(BS_SCALE_MAX_DIV, Math.max(BS_SCALE_MIN_DIV, div));
  const theta = (clamped / BS_SCALE_MAX_DIV) * MAX_SWING_DEG * DEG;
  return {
    x: PIVOT_X + radius * Math.sin(theta),
    y: PIVOT_Y + radius * Math.cos(theta),
  };
}

/** Continuous (unclamped) angle in degrees for a division value. */
function swingDegFor(div: number): number {
  if (!Number.isFinite(div)) return 0;
  const clamped = Math.min(BS_SCALE_MAX_DIV, Math.max(BS_SCALE_MIN_DIV, div));
  return (clamped / BS_SCALE_MAX_DIV) * MAX_SWING_DEG;
}

function tickLabel(value: number): string {
  if (value === 0) return '0';
  const magnitude = Math.abs(value);
  const text = Number.isInteger(magnitude) ? String(magnitude) : magnitude.toFixed(1);
  return (value > 0 ? '+' : '−') + text;
}

/** Integer-safe tick values from the preset's scale spec (zero centred, minors). */
function buildScaleTickValues(scaleSpec: BalanceScaleScaleSpec): number[] {
  const span = scaleSpec.max - scaleSpec.min;
  if (!Number.isFinite(span) || span <= 0 || scaleSpec.minorStep <= 0) return [];
  const steps = Math.round(span / scaleSpec.minorStep);
  const values: number[] = [];
  for (let index = 0; index <= steps; index += 1) {
    values.push(Math.round((scaleSpec.min + index * scaleSpec.minorStep) * 10) / 10);
  }
  return values;
}

function isMajorTick(value: number, majorStep: number): boolean {
  if (!Number.isFinite(majorStep) || majorStep <= 0) return false;
  const ratio = value / majorStep;
  return Math.abs(ratio - Math.round(ratio)) < 1e-9;
}

function BenchBoard() {
  return (
    <>
      <rect x={13} y={13} width={744} height={524} rx={16} fill={T.ink} />
      <rect
        x={8}
        y={8}
        width={744}
        height={524}
        rx={16}
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
    </>
  );
}

/** Central pillar with a brass base plate (drawn behind the beam). */
function Pillar() {
  return (
    <g aria-hidden="true">
      <rect x={PIVOT_X - 14 + 4} y={PIVOT_Y + 12} width={32} height={370} rx={10} fill={T.ink} />
      <rect
        x={PIVOT_X - 14}
        y={PIVOT_Y + 12}
        width={32}
        height={370}
        rx={10}
        fill={WOOD}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <line
        x1={PIVOT_X - 4}
        y1={PIVOT_Y + 40}
        x2={PIVOT_X - 4}
        y2={PIVOT_Y + 350}
        stroke={WOOD_DEEP}
        strokeWidth={3}
        strokeLinecap="round"
        opacity="0.7"
      />
      <rect x={PIVOT_X - 108 + 5} y={498} width={226} height={30} rx={12} fill={T.ink} />
      <rect
        x={PIVOT_X - 108}
        y={498}
        width={226}
        height={26}
        rx={12}
        fill={T.brass}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <rect x={PIVOT_X - 88} y={506} width={186} height={7} rx={3.5} fill={T.metalLight} opacity="0.8" />
    </g>
  );
}

/** Weight chips stacked on the right pan (labels for the first four, then a count). */
function PanChips({ chips, cx, rimY }: { chips: readonly BalanceWeightChip[]; cx: number; rimY: number }) {
  if (chips.length === 0) return null;
  const shown = chips.slice(0, 4);
  const hidden = chips.length - shown.length;
  return (
    <g aria-hidden="true">
      {shown.map((chip, index) => {
        const y = rimY - 14 - index * 16;
        return (
          <g key={chip.id}>
            <rect x={cx - 25} y={y + 3} width={54} height={15} rx={6} fill={T.ink} />
            <rect
              x={cx - 27}
              y={y}
              width={54}
              height={15}
              rx={6}
              fill={index % 2 === 0 ? T.mango : T.metalLight}
              stroke={T.ink}
              strokeWidth={2.2}
            />
            <text
              x={cx}
              y={y + 8}
              textAnchor="middle"
              dominantBaseline="central"
              fill={T.ink}
              fontSize="9.5"
              fontWeight="700"
              style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
            >
              {chip.label}
            </text>
          </g>
        );
      })}
      {hidden > 0 ? (
        <text
          x={cx}
          y={rimY - 14 - shown.length * 16 + 6}
          textAnchor="middle"
          fill={T.ink}
          fontSize="10.5"
          fontWeight="700"
          style={{ fontFamily: T.tickFont }}
        >
          +{hidden}
        </text>
      ) : null}
    </g>
  );
}

/** The given solid glyph sitting in the left pan. */
function GivenSolid({ cx, rimY }: { cx: number; rimY: number }) {
  const top = rimY - 38;
  return (
    <g aria-hidden="true">
      <rect x={cx - 24} y={top + 3} width={48} height={32} rx={9} fill={T.ink} />
      <rect
        x={cx - 26}
        y={top}
        width={48}
        height={30}
        rx={9}
        fill={T.metalSand}
        stroke={T.ink}
        strokeWidth={3}
      />
      <path
        d={'M ' + (cx - 22) + ' ' + (top + 20) + ' L ' + (cx + 18) + ' ' + (top + 8)}
        fill="none"
        stroke={T.accentDeep}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <circle cx={cx - 14} cy={top + 8} r={3} fill={T.ink} />
    </g>
  );
}

/** Hanging pan with chains from the beam end. */
function Pan({ end, rimY }: { end: Point; rimY: number }) {
  const cx = end.x;
  return (
    <g aria-hidden="true">
      <line
        x1={end.x}
        y1={end.y + 8}
        x2={cx - 44}
        y2={rimY}
        stroke={T.ink}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <line
        x1={end.x}
        y1={end.y + 8}
        x2={cx + 44}
        y2={rimY}
        stroke={T.ink}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <path
        d={
          'M ' +
          (cx - 60) +
          ' ' +
          (rimY + 4) +
          ' Q ' +
          cx +
          ' ' +
          (rimY + 52) +
          ' ' +
          (cx + 60) +
          ' ' +
          (rimY + 4) +
          ' Z'
        }
        fill={T.ink}
        transform="translate(4 4)"
      />
      <path
        d={
          'M ' +
          (cx - 60) +
          ' ' +
          (rimY + 4) +
          ' Q ' +
          cx +
          ' ' +
          (rimY + 52) +
          ' ' +
          (cx + 60) +
          ' ' +
          (rimY + 4) +
          ' Z'
        }
        fill={T.metalChampagne}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
        strokeLinejoin="round"
      />
      <line
        x1={cx - 58}
        y1={rimY + 2}
        x2={cx + 58}
        y2={rimY + 2}
        stroke={T.ink}
        strokeWidth={8}
        strokeLinecap="round"
      />
      <line
        x1={cx - 56}
        y1={rimY + 2}
        x2={cx + 56}
        y2={rimY + 2}
        stroke={T.brass}
        strokeWidth={3}
        strokeLinecap="round"
      />
    </g>
  );
}

/**
 * Clean-room procedural 2D SVG common-balance bench (zero blue, zero external assets).
 * One warm board carries the pillar, beam, hanging pointer, the printed ±10 div scale with
 * turning-point markers, and the two pans. The app NEVER prints a rest position: the printed
 * readouts are the turning points only — the student takes the mean themselves.
 */
export function BalanceScaleSvg({
  scaleSpec,
  examMode,
  disabled = false,
  solidPlaced,
  placedChips,
  pointerDiv,
  extremes,
  className,
}: BalanceScaleSvgProps) {
  const swingDeg = swingDegFor(pointerDiv);
  const beamDeg = swingDeg * BEAM_TILT_FACTOR;
  const beamRad = -beamDeg * DEG;

  const leftEnd: Point = {
    x: PIVOT_X - BEAM_HALF * Math.cos(beamRad),
    y: PIVOT_Y - BEAM_HALF * Math.sin(beamRad),
  };
  const rightEnd: Point = {
    x: PIVOT_X + BEAM_HALF * Math.cos(beamRad),
    y: PIVOT_Y + BEAM_HALF * Math.sin(beamRad),
  };
  const leftRimY = leftEnd.y + 108;
  const rightRimY = rightEnd.y + 108;

  const tickValues = buildScaleTickValues(scaleSpec);
  const labelValues = [-10, -5, 0, 5, 10].filter(
    (value) => value >= scaleSpec.min && value <= scaleSpec.max,
  );
  const arcStart = arcPoint(scaleSpec.min, POINTER_LEN);
  const arcEnd = arcPoint(scaleSpec.max, POINTER_LEN);

  const pointerTransition = disabled ? 'none' : 'transform 460ms cubic-bezier(0.3, 1.35, 0.6, 1)';
  const pointerStyle = {
    transform: 'rotate(' + -swingDeg + 'deg)',
    transformOrigin: PIVOT_X + 'px ' + PIVOT_Y + 'px',
    transition: pointerTransition,
  } as const;
  const beamStyle = {
    transform: 'rotate(' + -beamDeg + 'deg)',
    transformOrigin: PIVOT_X + 'px ' + PIVOT_Y + 'px',
    transition: pointerTransition,
  } as const;

  const markerAt = (div: number): Point => arcPoint(div, POINTER_LEN + 8);

  return (
    <svg
      id="bs-bench-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label="Common balance bench with central pillar, beam, hanging pointer, ±10 division pointer scale and two pans"
      className={className}
      data-bs-balance-svg="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <BenchBoard />
      <Pillar />

      {/* ------------------------- Printed pointer scale -------------------- */}
      <g id="bs-scale" aria-hidden="true">
        <rect x={244} y={306} width={274} height={84} rx={14} fill={T.ink} transform="translate(4 4)" />
        <rect
          x={240}
          y={304}
          width={274}
          height={84}
          rx={14}
          fill={T.metalLight}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <path
          d={
            'M ' +
            arcStart.x +
            ' ' +
            arcStart.y +
            ' A ' +
            POINTER_LEN +
            ' ' +
            POINTER_LEN +
            ' 0 0 0 ' +
            arcEnd.x +
            ' ' +
            arcEnd.y
          }
          fill="none"
          stroke={T.ink}
          strokeWidth={3}
          strokeLinecap="round"
        />
        {tickValues.map((value) => {
          const major = isMajorTick(value, scaleSpec.majorStep);
          const outer = arcPoint(value, POINTER_LEN);
          const inner = arcPoint(value, POINTER_LEN - (major ? 14 : 8));
          return (
            <line
              key={'bs-tick-' + value}
              x1={outer.x}
              y1={outer.y}
              x2={inner.x}
              y2={inner.y}
              stroke={T.ink}
              strokeWidth={major ? 2.4 : 1.3}
              strokeLinecap="round"
            />
          );
        })}
        {labelValues.map((value) => {
          const spot = arcPoint(value, POINTER_LEN + 22);
          return (
            <text
              key={'bs-tick-label-' + value}
              x={spot.x}
              y={spot.y + 4}
              textAnchor="middle"
              fill={T.ink}
              fontSize="13"
              fontWeight="700"
              style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
            >
              {tickLabel(value)}
            </text>
          );
        })}
        <text
          x={482}
          y={378}
          textAnchor="end"
          fill={T.ink}
          fontSize="10.5"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          {scaleSpec.unit}
        </text>
      </g>

      {/* --------------------- Turning-point ink markers -------------------- */}
      {extremes ? (
        <g id="bs-extreme-markers" aria-hidden="true">
          {[extremes.leftDiv, extremes.rightDiv].map((div, index) => {
            const spot = markerAt(div);
            const base = arcPoint(div, POINTER_LEN + 2);
            return (
              <g key={'bs-marker-' + index}>
                <line
                  x1={base.x}
                  y1={base.y}
                  x2={spot.x}
                  y2={spot.y}
                  stroke={T.ink}
                  strokeWidth={3}
                  strokeLinecap="round"
                />
                <rect
                  x={spot.x - 6}
                  y={spot.y - 6}
                  width={12}
                  height={12}
                  rx={2}
                  transform={'rotate(45 ' + spot.x + ' ' + spot.y + ')'}
                  fill={T.accentDeep}
                  stroke={T.ink}
                  strokeWidth={2.4}
                />
              </g>
            );
          })}
        </g>
      ) : null}

      {/* ------------------------------- Beam ------------------------------- */}
      <g style={beamStyle}>
        <rect
          x={PIVOT_X - BEAM_HALF + 4}
          y={PIVOT_Y - 5}
          width={BEAM_HALF * 2}
          height={18}
          rx={9}
          fill={T.ink}
        />
        <rect
          x={PIVOT_X - BEAM_HALF}
          y={PIVOT_Y - 9}
          width={BEAM_HALF * 2}
          height={18}
          rx={9}
          fill={T.brass}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <line
          x1={PIVOT_X - BEAM_HALF + 18}
          y1={PIVOT_Y - 4}
          x2={PIVOT_X + BEAM_HALF - 18}
          y2={PIVOT_Y - 4}
          stroke={T.metalLight}
          strokeWidth={3}
          strokeLinecap="round"
          opacity="0.85"
        />
        <circle cx={PIVOT_X - BEAM_HALF} cy={PIVOT_Y} r={9} fill={T.brassDeep} stroke={T.ink} strokeWidth={3} />
        <circle cx={PIVOT_X + BEAM_HALF} cy={PIVOT_Y} r={9} fill={T.brassDeep} stroke={T.ink} strokeWidth={3} />
      </g>

      {/* ------------------------------ Pointer ----------------------------- */}
      <g id="bs-pointer" style={pointerStyle} aria-hidden="true">
        <rect
          x={PIVOT_X - 4}
          y={PIVOT_Y}
          width={8}
          height={POINTER_LEN - 20}
          rx={4}
          fill={T.ink}
        />
        <path
          d={
            'M ' +
            (PIVOT_X - 11) +
            ' ' +
            (PIVOT_Y + POINTER_LEN - 26) +
            ' L ' +
            (PIVOT_X + 11) +
            ' ' +
            (PIVOT_Y + POINTER_LEN - 26) +
            ' L ' +
            PIVOT_X +
            ' ' +
            (PIVOT_Y + POINTER_LEN) +
            ' Z'
          }
          fill={T.accentDeep}
          stroke={T.ink}
          strokeWidth={2.8}
          strokeLinejoin="round"
        />
      </g>

      {/* Pivot cap over the beam + pointer foot */}
      <g aria-hidden="true">
        <circle cx={PIVOT_X + 3} cy={PIVOT_Y + 3} r={14} fill={T.ink} />
        <circle cx={PIVOT_X} cy={PIVOT_Y} r={14} fill={T.metalSand} stroke={T.ink} strokeWidth={T.outerStroke} />
        <circle cx={PIVOT_X} cy={PIVOT_Y} r={4.5} fill={T.ink} />
      </g>

      {/* ------------------------------- Pans ------------------------------- */}
      <Pan end={leftEnd} rimY={leftRimY} />
      <Pan end={rightEnd} rimY={rightRimY} />
      {solidPlaced ? <GivenSolid cx={leftEnd.x} rimY={leftRimY} /> : null}
      <PanChips chips={placedChips} cx={rightEnd.x} rimY={rightRimY} />

      {/* ------------------------------ Callouts ---------------------------- */}
      <CalloutTag
        x={150}
        y={48}
        label="Given solid — left pan"
        targetX={leftEnd.x}
        targetY={leftRimY - 24}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={612}
        y={48}
        label="Standard weights — right pan"
        targetX={rightEnd.x}
        targetY={rightRimY - 24}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={612}
        y={432}
        label="Pointer scale"
        targetX={484}
        targetY={330}
        tone="cream"
        examMode={examMode}
      />
    </svg>
  );
}
