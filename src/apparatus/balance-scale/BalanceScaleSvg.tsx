import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import {
  BS_SCALE_MAX_DIV,
  BS_SCALE_MIN_DIV,
  PLG_MB_PALETTE_ADDITIONS,
  type BalanceWeightChip,
} from './engine';
import type { BalanceScaleScaleSpec } from './balanceScalePresets';

export interface CommonBalanceSvgProps {
  benchVariant?: 'common-balance';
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

/** Force-board scene state (phy-a-03). */
export interface ForceBoardScene {
  /** Composed force on the left hanger (P), in g wt. */
  forcePGwt: number;
  /** Composed force on the right hanger (Q), in g wt. */
  forceQGwt: number;
  /** True when a steady state is captured (the threads settle at alpha / beta). */
  steady: boolean;
  /** Equilibrium angle between the P and Q threads (deg); null when un-steady. */
  thetaDeg: number | null;
  /** P thread angle from the vertical (deg); null when un-steady. */
  alphaDeg: number | null;
  /** Q thread angle from the vertical (deg); null when un-steady. */
  betaDeg: number | null;
  /** Ink dots along the three thread directions (the marked-directions action). */
  marked: boolean;
  /** True when a load is hung on the P hanger. */
  pHung: boolean;
  /** True when a load is hung on the Q hanger. */
  qHung: boolean;
}

export interface ForceBoardSvgProps {
  benchVariant: 'force-board';
  examMode: boolean;
  disabled?: boolean;
  className?: string;
  scene: ForceBoardScene;
}

/** Moment-bar scene state (phy-a-04). */
export interface MomentBarScene {
  /** True when the captured bar state is level; false tips it. */
  level: boolean;
  /** Visual tilt in degrees (clamped); 0 = horizontal. */
  tiltDeg: number;
  /** Hook positions on the printed metre scale (cm); null when that hook is empty. */
  w1PosCm: number | null;
  w2PosCm: number | null;
  unknownPosCm: number | null;
  /** Hooked mass totals (g) driving the stack glyphs; 0 = no load. */
  w1G: number;
  w2G: number;
  unknownG: number;
  /** Knife-edge (pivot) position in cm. */
  pivotCm: number;
  /** True once the bar has been steadied (instrument output shown by the bench). */
  captured: boolean;
}

export interface MomentBarSvgProps {
  benchVariant: 'moment-bar';
  examMode: boolean;
  disabled?: boolean;
  className?: string;
  scene: MomentBarScene;
}

export type BalanceScaleSvgProps =
  | CommonBalanceSvgProps
  | ForceBoardSvgProps
  | MomentBarSvgProps;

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
function CommonBalanceScene({
  scaleSpec,
  examMode,
  disabled = false,
  solidPlaced,
  placedChips,
  pointerDiv,
  extremes,
  className,
}: CommonBalanceSvgProps) {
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

/* ========================================================================== */
/* FORCE BOARD — parallelogram law scene (phy-a-03, procedural 2D SVG)         */
/* ========================================================================== */

const [PL_PAPER_FILL, PL_PULLEY_FILL, PL_THREAD_FILL, PL_PROTRACTOR_FILL] =
  PLG_MB_PALETTE_ADDITIONS;

const PL_PAPER = { x: 150, y: 96, w: 460, h: 410 };
const PL_RAIL_Y = 88;
const PL_RING_X = 380;
const PL_RING_Y = 300;
const PL_THREAD_LEN = 214;
const PL_UNSTEADY_RING = { x: 452, y: 356 };

interface PlPoint {
  x: number;
  y: number;
}

function plClampPoint(point: PlPoint): PlPoint {
  return {
    x: Math.min(590, Math.max(170, point.x)),
    y: Math.min(300, Math.max(112, point.y)),
  };
}

function plPulleyAt(px: number, py: number, key: string) {
  return (
    <g key={key}>
      <line x1={px} y1={py} x2={px} y2={PL_RAIL_Y} stroke={T.ink} strokeWidth={6} strokeLinecap="round" />
      <line
        x1={px}
        y1={py}
        x2={px}
        y2={PL_RAIL_Y}
        stroke={T.metalSand}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <circle cx={px + 3} cy={py + 3} r={17} fill={T.ink} />
      <circle cx={px} cy={py} r={17} fill={PL_PULLEY_FILL} stroke={T.ink} strokeWidth={3.6} />
      <circle cx={px} cy={py} r={5} fill={T.ink} />
    </g>
  );
}

/** Weight-stack bars hanging under a pulley (P / Q hanger). */
function plHangerStack(cx: number, topY: number, bars: number, key: string) {
  const count = Math.max(0, Math.min(4, bars));
  if (count === 0) return null;
  return (
    <g key={key}>
      {Array.from({ length: count }, (_, index) => {
        const y = topY + index * 15;
        return (
          <g key={key + '-' + index}>
            <rect x={cx - 25} y={y + 3} width={52} height={14} rx={6} fill={T.ink} />
            <rect
              x={cx - 27}
              y={y}
              width={52}
              height={14}
              rx={6}
              fill={index % 2 === 0 ? T.mango : T.metalLight}
              stroke={T.ink}
              strokeWidth={2.2}
            />
          </g>
        );
      })}
    </g>
  );
}

/** The unknown given-body glyph hanging from the central ring. */
function plUnknownBody(cx: number, topY: number) {
  return (
    <g>
      <rect x={cx - 20} y={topY + 3} width={44} height={32} rx={9} fill={T.ink} />
      <rect
        x={cx - 22}
        y={topY}
        width={44}
        height={30}
        rx={9}
        fill={T.metalSand}
        stroke={T.ink}
        strokeWidth={3}
      />
      <path
        d={'M ' + (cx - 18) + ' ' + (topY + 20) + ' L ' + (cx + 14) + ' ' + (topY + 8)}
        fill="none"
        stroke={T.accentDeep}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <circle cx={cx - 11} cy={topY + 8} r={2.6} fill={T.ink} />
    </g>
  );
}

function plBarsFor(forceGwt: number, hung: boolean): number {
  if (!hung) return 0;
  if (!Number.isFinite(forceGwt) || forceGwt <= 0) return 1;
  return Math.max(1, Math.min(4, Math.round(forceGwt / 22)));
}

function ForceBoardSceneSvg({
  examMode,
  scene,
  className,
}: {
  examMode: boolean;
  scene: ForceBoardScene;
  className?: string;
}) {
  const DEG_RAD = Math.PI / 180;
  const steadyGeometry =
    scene.steady && scene.alphaDeg !== null && scene.betaDeg !== null;
  const alpha = steadyGeometry ? (scene.alphaDeg as number) : 0;
  const beta = steadyGeometry ? (scene.betaDeg as number) : 0;

  const leftPulley = steadyGeometry
    ? plClampPoint({
        x: PL_RING_X - PL_THREAD_LEN * Math.sin(alpha * DEG_RAD),
        y: PL_RING_Y - PL_THREAD_LEN * Math.cos(alpha * DEG_RAD),
      })
    : { x: 252, y: 138 };
  const rightPulley = steadyGeometry
    ? plClampPoint({
        x: PL_RING_X + PL_THREAD_LEN * Math.sin(beta * DEG_RAD),
        y: PL_RING_Y - PL_THREAD_LEN * Math.cos(beta * DEG_RAD),
      })
    : { x: 508, y: 138 };

  const ring = steadyGeometry ? { x: PL_RING_X, y: PL_RING_Y } : PL_UNSTEADY_RING;
  const bodyTop = steadyGeometry ? ring.y + 112 : 464;

  const leftHangerTop = Math.min(478, leftPulley.y + 108);
  const rightHangerTop = Math.min(478, rightPulley.y + 108);
  const leftBars = plBarsFor(scene.forcePGwt, scene.pHung);
  const rightBars = plBarsFor(scene.forceQGwt, scene.qHung);

  // Protractor: semicircle graduations centred at the ring (ticks every 15 degrees).
  const protractorTicks: Array<{ x1: number; y1: number; x2: number; y2: number; key: string }> = [];
  for (let k = -6; k <= 6; k += 1) {
    const phi = k * 15 * DEG_RAD;
    const major = k % 3 === 0;
    const outer = 92;
    const inner = major ? 78 : 84;
    protractorTicks.push({
      x1: PL_RING_X + inner * Math.sin(phi),
      y1: PL_RING_Y - inner * Math.cos(phi),
      x2: PL_RING_X + outer * Math.sin(phi),
      y2: PL_RING_Y - outer * Math.cos(phi),
      key: 'pl-pro-' + k,
    });
  }

  const arcEndpoint = (angleDeg: number, radius: number): PlPoint => ({
    x: ring.x - radius * Math.sin(angleDeg * DEG_RAD),
    y: ring.y - radius * Math.cos(angleDeg * DEG_RAD),
  });
  const arcStart = arcEndpoint(steadyGeometry ? alpha : 0, 70);
  const arcEnd = arcEndpoint(steadyGeometry ? -beta : 0, 70);
  const arcMidAngle = steadyGeometry ? (beta - alpha) / 2 : 0;
  const thetaLabel = {
    x: ring.x + 54 * Math.sin(arcMidAngle * DEG_RAD),
    y: ring.y - 54 * Math.cos(arcMidAngle * DEG_RAD),
  };

  const pMid = {
    x: (ring.x + leftPulley.x) / 2,
    y: (ring.y + leftPulley.y) / 2,
  };
  const qMid = {
    x: (ring.x + rightPulley.x) / 2,
    y: (ring.y + rightPulley.y) / 2,
  };

  const markOn = (from: PlPoint, to: PlPoint, fractions: readonly number[], key: string) =>
    fractions.map((fraction, index) => (
      <circle
        key={key + '-' + index}
        cx={from.x + (to.x - from.x) * fraction}
        cy={from.y + (to.y - from.y) * fraction}
        r={3.4}
        fill={PL_THREAD_FILL}
      />
    ));

  return (
    <svg
      id="bs-pl-bench-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label="Vertical force board with two smooth pulleys, three threads, a central ring, a protractor arc and hanging weights"
      className={className}
      data-bs-pl-bench-apparatus="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <BenchBoard />

      {/* Top rail clamped with the two pulleys */}
      <g aria-hidden="true">
        <rect x={PL_PAPER.x - 8} y={66} width={PL_PAPER.w + 16} height={22} rx={8} fill={T.ink} />
        <rect
          x={PL_PAPER.x - 8}
          y={62}
          width={PL_PAPER.w + 16}
          height={22}
          rx={8}
          fill={WOOD}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <line
          x1={PL_PAPER.x + 14}
          y1={70}
          x2={PL_PAPER.x + PL_PAPER.w - 14}
          y2={70}
          stroke={T.metalLight}
          strokeWidth={3}
          strokeLinecap="round"
          opacity="0.8"
        />
      </g>

      {/* Fixed white paper on the board */}
      <g aria-hidden="true">
        <rect
          x={PL_PAPER.x + 4}
          y={PL_PAPER.y + 4}
          width={PL_PAPER.w}
          height={PL_PAPER.h}
          rx={10}
          fill={T.ink}
        />
        <rect
          x={PL_PAPER.x}
          y={PL_PAPER.y}
          width={PL_PAPER.w}
          height={PL_PAPER.h}
          rx={10}
          fill={PL_PAPER_FILL}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <circle cx={PL_PAPER.x + 22} cy={PL_PAPER.y + 22} r={5} fill={T.ink} />
        <circle cx={PL_PAPER.x + PL_PAPER.w - 22} cy={PL_PAPER.y + 22} r={5} fill={T.ink} />
      </g>

      {/* Threads (ring to pulley, pulley to hanger, ring to body) */}
      <g aria-hidden="true">
        <line
          x1={ring.x}
          y1={ring.y}
          x2={leftPulley.x}
          y2={leftPulley.y}
          stroke={PL_THREAD_FILL}
          strokeWidth={3.4}
          strokeLinecap="round"
        />
        <line
          x1={ring.x}
          y1={ring.y}
          x2={rightPulley.x}
          y2={rightPulley.y}
          stroke={PL_THREAD_FILL}
          strokeWidth={3.4}
          strokeLinecap="round"
        />
        <line
          x1={leftPulley.x}
          y1={leftPulley.y}
          x2={leftPulley.x}
          y2={leftHangerTop}
          stroke={PL_THREAD_FILL}
          strokeWidth={3.4}
          strokeLinecap="round"
        />
        <line
          x1={rightPulley.x}
          y1={rightPulley.y}
          x2={rightPulley.x}
          y2={rightHangerTop}
          stroke={PL_THREAD_FILL}
          strokeWidth={3.4}
          strokeLinecap="round"
        />
        <line
          x1={ring.x}
          y1={ring.y + 12}
          x2={ring.x}
          y2={bodyTop}
          stroke={PL_THREAD_FILL}
          strokeWidth={3.4}
          strokeLinecap="round"
        />
      </g>

      {/* Protractor semicircle at the ring (instrument graduations) */}
      <g aria-hidden="true">
        <path
          d={
            'M ' +
            (PL_RING_X - 92) +
            ' ' +
            PL_RING_Y +
            ' A 92 92 0 0 1 ' +
            (PL_RING_X + 92) +
            ' ' +
            PL_RING_Y +
            ' L ' +
            PL_RING_X +
            ' ' +
            PL_RING_Y +
            ' Z'
          }
          fill={PL_PROTRACTOR_FILL}
          stroke={T.ink}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        {protractorTicks.map((tick) => (
          <line
            key={tick.key}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke={T.ink}
            strokeWidth={2}
            strokeLinecap="round"
          />
        ))}
        <text
          x={PL_RING_X}
          y={PL_RING_Y - 98}
          textAnchor="middle"
          fill={T.ink}
          fontSize="11"
          fontWeight="700"
          style={{ fontFamily: T.tickFont }}
        >
          0°
        </text>
        <text
          x={PL_RING_X - 104}
          y={PL_RING_Y + 6}
          textAnchor="middle"
          fill={T.ink}
          fontSize="11"
          fontWeight="700"
          style={{ fontFamily: T.tickFont }}
        >
          90°
        </text>
        <text
          x={PL_RING_X + 104}
          y={PL_RING_Y + 6}
          textAnchor="middle"
          fill={T.ink}
          fontSize="11"
          fontWeight="700"
          style={{ fontFamily: T.tickFont }}
        >
          90°
        </text>
      </g>

      {/* Angle arc between the P and Q threads */}
      {steadyGeometry && scene.thetaDeg !== null ? (
        <g aria-hidden="true">
          <path
            d={
              'M ' +
              arcStart.x +
              ' ' +
              arcStart.y +
              ' A 70 70 0 0 1 ' +
              arcEnd.x +
              ' ' +
              arcEnd.y
            }
            fill="none"
            stroke={T.accentDeep}
            strokeWidth={5}
            strokeLinecap="round"
          />
          <text
            x={thetaLabel.x}
            y={thetaLabel.y + 5}
            textAnchor="middle"
            fill={T.ink}
            fontSize="16"
            fontWeight="700"
            style={{ fontFamily: T.displayFont }}
          >
            θ
          </text>
        </g>
      ) : null}

      {/* Pulleys and hanger stacks */}
      {plPulleyAt(leftPulley.x, leftPulley.y, 'pl-pulley-left')}
      {plPulleyAt(rightPulley.x, rightPulley.y, 'pl-pulley-right')}
      {plHangerStack(leftPulley.x, leftHangerTop, leftBars, 'pl-hanger-left')}
      {plHangerStack(rightPulley.x, rightHangerTop, rightBars, 'pl-hanger-right')}

      {/* Central ring and the unknown body */}
      <g aria-hidden="true">
        <circle cx={ring.x + 3} cy={ring.y + 3} r={14} fill={T.ink} />
        <circle cx={ring.x} cy={ring.y} r={14} fill={T.metalSand} stroke={T.ink} strokeWidth={3.4} />
        <circle cx={ring.x} cy={ring.y} r={5} fill={T.ink} />
      </g>
      {plUnknownBody(ring.x, bodyTop)}

      {/* Thread labels */}
      <g aria-hidden="true">
        <text
          x={pMid.x - 16}
          y={pMid.y - 2}
          textAnchor="middle"
          fill={T.ink}
          fontSize="15"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          P
        </text>
        <text
          x={qMid.x + 16}
          y={qMid.y - 2}
          textAnchor="middle"
          fill={T.ink}
          fontSize="15"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          Q
        </text>
        <text
          x={ring.x + 34}
          y={bodyTop + 22}
          textAnchor="middle"
          fill={T.ink}
          fontSize="15"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          W
        </text>
      </g>

      {/* Marked direction ink dots (the marked-directions action) */}
      {scene.marked && steadyGeometry ? (
        <g id="bs-pl-direction-marks" aria-hidden="true">
          {markOn(ring, leftPulley, [0.28, 0.62], 'pl-mark-p')}
          {markOn(ring, rightPulley, [0.28, 0.62], 'pl-mark-q')}
          {markOn(ring, { x: ring.x, y: bodyTop }, [0.34, 0.68], 'pl-mark-w')}
        </g>
      ) : null}

      {/* Guided-only callout tags (auto-hidden in Exam Test) */}
      <CalloutTag
        x={80}
        y={170}
        label="Force P — left thread"
        targetX={leftPulley.x}
        targetY={leftPulley.y}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={684}
        y={170}
        label="Force Q — right thread"
        targetX={rightPulley.x}
        targetY={rightPulley.y}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={70}
        y={456}
        label="Unknown weight W"
        targetX={ring.x}
        targetY={bodyTop + 16}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={640}
        y={62}
        label="Protractor at ring"
        targetX={PL_RING_X + 60}
        targetY={PL_RING_Y - 66}
        tone="cream"
        examMode={examMode}
      />
    </svg>
  );
}

/* ========================================================================== */
/* MOMENT BAR — principle of moments scene (phy-a-04, procedural 2D SVG)       */
/* ========================================================================== */

const MB_X0 = 110;
const MB_SPAN = 540;
const MB_SCALE_Y = 226;
const MB_BAR_H = 30;
const MB_STACK_TOP = 336;

function mbXOf(cm: number): number {
  return MB_X0 + (cm / 100) * MB_SPAN;
}

const MB_SCALE_TICKS: readonly { cm: number; len: number; label: string | null }[] = Array.from(
  { length: 101 },
  (_, cm) => ({
    cm,
    len: cm % 10 === 0 ? 12 : cm % 5 === 0 ? 8 : 5,
    label: cm % 10 === 0 ? String(cm) : null,
  }),
);

function mbStackBars(cx: number, topY: number, bars: number, key: string) {
  const count = Math.max(0, Math.min(4, bars));
  if (count === 0) return null;
  return (
    <g key={key}>
      {Array.from({ length: count }, (_, index) => {
        const y = topY + index * 16;
        return (
          <g key={key + '-' + index}>
            <rect x={cx - 22} y={y + 3} width={46} height={14} rx={6} fill={T.ink} />
            <rect
              x={cx - 24}
              y={y}
              width={46}
              height={14}
              rx={6}
              fill={index % 2 === 0 ? T.mango : T.metalLight}
              stroke={T.ink}
              strokeWidth={2.2}
            />
          </g>
        );
      })}
    </g>
  );
}

function mbUnknownBody(cx: number, topY: number) {
  return (
    <g>
      <rect x={cx - 17} y={topY + 3} width={38} height={28} rx={8} fill={T.ink} />
      <rect
        x={cx - 19}
        y={topY}
        width={38}
        height={26}
        rx={8}
        fill={T.metalSand}
        stroke={T.ink}
        strokeWidth={3}
      />
      <path
        d={'M ' + (cx - 15) + ' ' + (topY + 17) + ' L ' + (cx + 12) + ' ' + (topY + 7)}
        fill="none"
        stroke={T.accentDeep}
        strokeWidth={3.6}
        strokeLinecap="round"
      />
    </g>
  );
}

function mbBarsFor(massG: number): number {
  if (!Number.isFinite(massG) || massG <= 0) return 0;
  return Math.max(1, Math.min(4, Math.round(massG / 25)));
}

function MomentBarSceneSvg({
  examMode,
  scene,
  className,
}: {
  examMode: boolean;
  scene: MomentBarScene;
  className?: string;
}) {
  const DEG_RAD = Math.PI / 180;
  const pivotX = mbXOf(scene.pivotCm);
  const tilt = Number.isFinite(scene.tiltDeg) ? Math.max(-7, Math.min(7, scene.tiltDeg)) : 0;
  const tiltRad = tilt * DEG_RAD;
  const barRotate = 'rotate(' + tilt + ' ' + pivotX + ' ' + MB_SCALE_Y + ')';
  const apexY = MB_SCALE_Y + MB_BAR_H / 2 + 4;

  const attachFor = (cm: number): PlPoint => {
    const dx = mbXOf(cm) - pivotX;
    return {
      x: pivotX + dx * Math.cos(tiltRad),
      y: MB_SCALE_Y + dx * Math.sin(tiltRad) + MB_BAR_H / 2,
    };
  };

  const hookList: Array<{
    key: string;
    posCm: number;
    kind: 'known' | 'unknown';
    bars: number;
  }> = [];
  if (scene.w1PosCm !== null) {
    hookList.push({ key: 'mb-hook-w1', posCm: scene.w1PosCm, kind: 'known', bars: mbBarsFor(scene.w1G) });
  }
  if (scene.w2PosCm !== null) {
    hookList.push({ key: 'mb-hook-w2', posCm: scene.w2PosCm, kind: 'known', bars: mbBarsFor(scene.w2G) });
  }
  if (scene.unknownPosCm !== null) {
    hookList.push({
      key: 'mb-hook-unknown',
      posCm: scene.unknownPosCm,
      kind: 'unknown',
      bars: 1,
    });
  }

  const levelOrTilt = scene.captured ? (scene.level ? 'level' : 'tipped') : 'resting';

  return (
    <svg
      id="bs-mb-bench-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label="Metre scale moment bar balanced on a knife-edge stand with hanging masses and a printed 0 to 100 centimetre scale"
      className={className}
      data-bs-mb-bench-apparatus="true"
      data-bs-mb-state={levelOrTilt}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <BenchBoard />

      {/* Knife-edge stand (fixed upright under the pivot) */}
      <g aria-hidden="true">
        <rect x={pivotX - 14 + 4} y={apexY + 46} width={34} height={78} rx={10} fill={T.ink} />
        <rect
          x={pivotX - 14}
          y={apexY + 46}
          width={32}
          height={78}
          rx={10}
          fill={WOOD}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <line
          x1={pivotX - 4}
          y1={apexY + 60}
          x2={pivotX - 4}
          y2={apexY + 112}
          stroke={WOOD_DEEP}
          strokeWidth={3}
          strokeLinecap="round"
          opacity="0.7"
        />
        <rect x={pivotX - 96 + 5} y={apexY + 120 + 4} width={202} height={24} rx={11} fill={T.ink} />
        <rect
          x={pivotX - 96}
          y={apexY + 120}
          width={202}
          height={22}
          rx={11}
          fill={T.brass}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <rect
          x={pivotX - 78}
          y={apexY + 127}
          width={166}
          height={6}
          rx={3}
          fill={T.metalLight}
          opacity="0.8"
        />
        <path
          d={
            'M ' +
            (pivotX - 30 + 4) +
            ' ' +
            (apexY + 50) +
            ' L ' +
            (pivotX + 4) +
            ' ' +
            (apexY + 4) +
            ' L ' +
            (pivotX + 30 + 4) +
            ' ' +
            (apexY + 50) +
            ' Z'
          }
          fill={T.ink}
        />
        <path
          d={
            'M ' +
            (pivotX - 30) +
            ' ' +
            (apexY + 48) +
            ' L ' +
            pivotX +
            ' ' +
            apexY +
            ' L ' +
            (pivotX + 30) +
            ' ' +
            (apexY + 48) +
            ' Z'
          }
          fill={PL_PULLEY_FILL}
          stroke={T.ink}
          strokeWidth={3.6}
          strokeLinejoin="round"
        />
      </g>

      {/* Tilted metre scale: bar, printed 0-100 cm graduations, hook loops, CG marker */}
      <g transform={barRotate} aria-hidden="true">
        <rect
          x={MB_X0 - 10 + 4}
          y={MB_SCALE_Y - MB_BAR_H / 2 + 4}
          width={MB_SPAN + 20}
          height={MB_BAR_H}
          rx={9}
          fill={T.ink}
        />
        <rect
          x={MB_X0 - 10}
          y={MB_SCALE_Y - MB_BAR_H / 2}
          width={MB_SPAN + 20}
          height={MB_BAR_H}
          rx={9}
          fill={T.metalLight}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <line
          x1={MB_X0}
          y1={MB_SCALE_Y - MB_BAR_H / 2 + 6}
          x2={MB_X0 + MB_SPAN}
          y2={MB_SCALE_Y - MB_BAR_H / 2 + 6}
          stroke={T.metalLight}
          strokeWidth={2.4}
          strokeLinecap="round"
          opacity="0.9"
        />
        {MB_SCALE_TICKS.map((tick) => {
          const x = mbXOf(tick.cm);
          return (
            <line
              key={'mb-tick-' + tick.cm}
              x1={x}
              y1={MB_SCALE_Y + MB_BAR_H / 2 - 2}
              x2={x}
              y2={MB_SCALE_Y + MB_BAR_H / 2 - 2 - tick.len}
              stroke={T.ink}
              strokeWidth={tick.label ? 2.4 : 1.4}
              strokeLinecap="round"
            />
          );
        })}
        {MB_SCALE_TICKS.filter((tick) => tick.label !== null).map((tick) => (
          <text
            key={'mb-num-' + tick.cm}
            x={mbXOf(tick.cm)}
            y={MB_SCALE_Y + MB_BAR_H / 2 + 16}
            textAnchor="middle"
            fill={T.ink}
            fontSize="10.5"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            {tick.label}
          </text>
        ))}
        {hookList.map((hook) => (
          <circle
            key={hook.key + '-loop'}
            cx={mbXOf(hook.posCm)}
            cy={MB_SCALE_Y + MB_BAR_H / 2 - 3}
            r={4.5}
            fill={T.brass}
            stroke={T.ink}
            strokeWidth={2.4}
          />
        ))}
        {/* CG marker sitting on the pivot */}
        <path
          d={
            'M ' +
            pivotX +
            ' ' +
            (MB_SCALE_Y - MB_BAR_H / 2 - 2) +
            ' L ' +
            (pivotX + 10) +
            ' ' +
            (MB_SCALE_Y - MB_BAR_H / 2 - 14) +
            ' L ' +
            (pivotX - 10) +
            ' ' +
            (MB_SCALE_Y - MB_BAR_H / 2 - 14) +
            ' Z'
          }
          fill={T.accentDeep}
          stroke={T.ink}
          strokeWidth={2.6}
          strokeLinejoin="round"
        />
        <text
          x={pivotX}
          y={MB_SCALE_Y - MB_BAR_H / 2 - 20}
          textAnchor="middle"
          fill={T.ink}
          fontSize="11"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          CG
        </text>
      </g>

      {/* Hook threads and mass stacks (hang vertically from the tilted bar) */}
      <g aria-hidden="true">
        {hookList.map((hook) => {
          const attach = attachFor(hook.posCm);
          const stackTop = Math.max(MB_STACK_TOP, attach.y + 54);
          return (
            <g key={hook.key}>
              <line
                x1={attach.x}
                y1={attach.y}
                x2={attach.x}
                y2={stackTop}
                stroke={PL_THREAD_FILL}
                strokeWidth={3.2}
                strokeLinecap="round"
              />
              {hook.kind === 'unknown'
                ? mbUnknownBody(attach.x, stackTop)
                : mbStackBars(attach.x, stackTop, hook.bars, hook.key + '-stack')}
            </g>
          );
        })}
      </g>

      {/* Guided-only callout tags (auto-hidden in Exam Test) */}
      <CalloutTag
        x={80}
        y={96}
        label="Knife-edge at CG"
        targetX={pivotX}
        targetY={apexY + 16}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={672}
        y={330}
        label="Known masses — right"
        targetX={mbXOf(scene.w1PosCm ?? scene.pivotCm)}
        targetY={MB_STACK_TOP + 6}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={78}
        y={342}
        label="Unknown mass — left"
        targetX={mbXOf(scene.unknownPosCm ?? scene.pivotCm)}
        targetY={MB_STACK_TOP + 6}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={642}
        y={128}
        label="Metre scale 0–100 cm"
        targetX={mbXOf(88)}
        targetY={MB_SCALE_Y - 12}
        tone="cream"
        examMode={examMode}
      />
    </svg>
  );
}

/**
 * Procedural 2D SVG bench dispatcher: default / absent benchVariant renders the common
 * balance scene byte-identically; the force-board and moment-bar variants serve the two
 * preset labs on the same rig.
 */
export function BalanceScaleSvg(props: BalanceScaleSvgProps) {
  if (props.benchVariant === 'force-board') {
    return (
      <ForceBoardSceneSvg
        examMode={props.examMode}
        scene={props.scene}
        className={props.className}
      />
    );
  }
  if (props.benchVariant === 'moment-bar') {
    return (
      <MomentBarSceneSvg
        examMode={props.examMode}
        scene={props.scene}
        className={props.className}
      />
    );
  }
  return <CommonBalanceScene {...props} />;
}
