import { useRef, type PointerEvent } from 'react';
import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { ScaleTicks } from '@/apparatus/shared/ScaleTicks';
import { positionToValue } from '@/apparatus/shared/scaleMath';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import {
  MB_JOCKEY_MAX_CM,
  MB_JOCKEY_MIN_CM,
  MB_JOCKEY_STEP_CM,
  MB_WIRE_CM,
  type BridgeGapOrder,
} from './engine';
import type { MetreBridgeVariant } from './metreBridgePresets';

export interface BridgeSvgState {
  gapOrder: BridgeGapOrder;
  rBoxOhms: number;
  jockeyCm: number;
}

export interface PotSvgState {
  rBoxOhms: number;
  jockeyCm: number;
  shuntClosed: boolean;
}

export interface MetreBridgeSvgProps {
  benchVariant: MetreBridgeVariant;
  keyClosed: boolean;
  examMode: boolean;
  /** Watch How walkthrough: controls are locked while the demo plays. */
  disabled?: boolean;
  /** Examiner-supplied bridge wire geometry (m, mm) for the gap badges. */
  lengthM?: number;
  diameterMm?: number;
  /** Examiner badge on the supply box ('E = 2.0 V' | 'Driver 2.0 V'). */
  supplyBadge?: string;
  bridge?: BridgeSvgState;
  pot?: PotSvgState;
  onToggleKey?: () => void;
  onJockeyChange?: (cm: number) => void;
  onToggleShunt?: () => void;
  className?: string;
}

const VIEW_W = 760;
const VIEW_H = 500;
const WIRE_X0 = 80;
const WIRE_X1 = 680;
const WIRE_TRACK = WIRE_X1 - WIRE_X0;
const WIRE_Y = 200;
const GAP_Y = 72;
const MID_X = 380;
const GALV_X = 380;
const GALV_Y = 126;
const GALV_R = 19;
const BOTTOM_Y = 444;
/** Warm copper for the given-wire coil (zero-blue palette literal). */
const COPPER = '#C47A3D';
const COPPER_DEEP = '#8C5A2B';

function BadgePill({ x, y, text }: { x: number; y: number; text: string }) {
  const width = Math.max(56, Math.round(text.length * 6.4 + 22));
  const left = x - width / 2;
  const top = y - 11;
  return (
    <g aria-hidden="true">
      <rect x={left + 2} y={top + 2} width={width} height={22} rx={11} fill={T.ink} />
      <rect
        x={left}
        y={top}
        width={width}
        height={22}
        rx={11}
        fill={T.mango}
        stroke={T.ink}
        strokeWidth={2}
      />
      <text
        x={x}
        y={y + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={T.ink}
        fontSize="11"
        fontWeight="700"
        style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
      >
        {text}
      </text>
    </g>
  );
}

function BenchBoard() {
  return (
    <>
      <rect x={13} y={13} width={744} height={478} rx={16} fill={T.ink} />
      <rect
        x={8}
        y={8}
        width={744}
        height={478}
        rx={16}
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
    </>
  );
}

/** Hard comic offset shadow + thick ink wire rails. */
function Rails({ d }: { d: string }) {
  return (
    <>
      <path
        d={d}
        transform="translate(4 4)"
        fill="none"
        stroke={T.ink}
        strokeWidth={9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={d}
        fill="none"
        stroke={T.ink}
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

function zigzagPath(x0: number, x1: number, y: number, amp: number, teeth: number): string {
  const span = x1 - x0;
  const step = span / (teeth * 2 + 2);
  const parts: string[] = ['M ' + x0 + ' ' + y];
  let x = x0 + step;
  parts.push('L ' + x + ' ' + y);
  for (let i = 0; i < teeth * 2; i += 1) {
    x += step;
    parts.push('L ' + x + ' ' + (i % 2 === 0 ? y - amp : y + amp));
  }
  x = x1;
  parts.push('L ' + x + ' ' + y);
  return parts.join(' ');
}

function coilPath(cx: number, y: number): string {
  const parts: string[] = ['M ' + (cx - 54) + ' ' + y];
  for (let i = 0; i < 9; i += 1) parts.push('q 6 -18 12 0');
  return parts.join(' ');
}

/** Bridge left/right gap: resistance box decade glyph. */
function RBoxGapGlyph({ cx, rBoxOhms }: { cx: number; rBoxOhms: number }) {
  const zig = zigzagPath(cx - 56, cx + 56, GAP_Y, 12, 6);
  return (
    <g aria-hidden="true">
      <rect x={cx - 71} y={GAP_Y - 22} width={150} height={52} rx={12} fill={T.ink} />
      <rect
        x={cx - 75}
        y={GAP_Y - 26}
        width={150}
        height={52}
        rx={12}
        fill={T.metalLight}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <path
        d={zig}
        fill="none"
        stroke={T.ink}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={zig}
        fill="none"
        stroke={T.brassDeep}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <BadgePill x={cx} y={GAP_Y + 44} text={'R = ' + rBoxOhms.toFixed(1) + ' Ω'} />
    </g>
  );
}

/** Bridge left/right gap: given-wire coil with examiner L / d badges. */
function GivenWireGapGlyph({
  cx,
  lengthM,
  diameterMm,
}: {
  cx: number;
  lengthM: number;
  diameterMm: number;
}) {
  const coil = coilPath(cx, GAP_Y);
  return (
    <g aria-hidden="true">
      <rect x={cx - 71} y={GAP_Y - 22} width={150} height={52} rx={12} fill={T.ink} />
      <rect
        x={cx - 75}
        y={GAP_Y - 26}
        width={150}
        height={52}
        rx={12}
        fill={T.metalChampagne}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <path
        d={coil}
        fill="none"
        stroke={T.ink}
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={coil}
        fill="none"
        stroke={COPPER}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <BadgePill x={cx} y={GAP_Y + 44} text="Given wire S" />
      <BadgePill x={cx - 48} y={GAP_Y + 72} text={'L = ' + lengthM.toFixed(2) + ' m'} />
      <BadgePill x={cx + 50} y={GAP_Y + 72} text={'d = ' + diameterMm.toFixed(2) + ' mm'} />
    </g>
  );
}

/** Brass DC supply box (battery / driver) with the examiner badge. */
function SupplyBox({ badge }: { badge: string }) {
  return (
    <g id="mb-battery">
      <rect x={116} y={410} width={124} height={64} rx={12} fill={T.ink} />
      <rect
        x={112}
        y={410}
        width={124}
        height={60}
        rx={12}
        fill={T.brass}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <rect x={122} y={420} width={104} height={6} rx={3} fill={T.metalLight} opacity="0.85" />
      <rect x={126} y={448} width={96} height={10} rx={5} fill={T.brassDeep} />
      <circle cx={112} cy={BOTTOM_Y} r={8} fill={T.brass} stroke={T.ink} strokeWidth={3} />
      <circle cx={236} cy={BOTTOM_Y} r={8} fill={T.brass} stroke={T.ink} strokeWidth={3} />
      <BadgePill x={174} y={394} text={badge} />
    </g>
  );
}

/** Inline given-cell glyph for the potentiometer secondary circuit. */
function GivenCellGlyph() {
  return (
    <g id="pot-cell-box">
      <rect x={175} y={49} width={118} height={54} rx={12} fill={T.ink} />
      <rect
        x={171}
        y={45}
        width={118}
        height={54}
        rx={12}
        fill={T.metalLight}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <line
        x1={205}
        y1={58}
        x2={205}
        y2={86}
        stroke={T.ink}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <line
        x1={228}
        y1={66}
        x2={228}
        y2={78}
        stroke={T.ink}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <text
        x={262}
        y={73}
        textAnchor="middle"
        dominantBaseline="central"
        fill={T.ink}
        fontSize="11"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        Given cell
      </text>
    </g>
  );
}

/** Centre-zero galvanometer post glyph (the working dial lives in MeterDials). */
function GalvanometerGlyph() {
  return (
    <g aria-hidden="true">
      <circle cx={GALV_X + 3} cy={GALV_Y + 3} r={GALV_R + 2} fill={T.ink} />
      <circle
        cx={GALV_X}
        cy={GALV_Y}
        r={GALV_R}
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <text
        x={GALV_X}
        y={GALV_Y + 1}
        textAnchor="middle"
        dominantBaseline="central"
        fill={T.ink}
        fontSize="19"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        G
      </text>
    </g>
  );
}

/**
 * Clean-room procedural 2D SVG wire-and-jockey bench (zero blue, zero external assets).
 * One shared board chrome serves the metre bridge (gaps + copper strip) and the
 * potentiometer (given cell + shunt branch) with a jockey that drags along the scale.
 */
export function MetreBridgeSvg({
  benchVariant,
  keyClosed,
  examMode,
  disabled = false,
  lengthM = 0.8,
  diameterMm = 0.34,
  supplyBadge,
  bridge,
  pot,
  onToggleKey,
  onJockeyChange,
  onToggleShunt,
  className,
}: MetreBridgeSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragPointerRef = useRef<number | null>(null);
  const isBridge = benchVariant === 'bridge';

  const gapOrder: BridgeGapOrder = bridge?.gapOrder ?? 'normal';
  const rBoxOhms = (isBridge ? bridge?.rBoxOhms : pot?.rBoxOhms) ?? (isBridge ? 10 : 5);
  const rawJockeyCm = (isBridge ? bridge?.jockeyCm : pot?.jockeyCm) ?? 0;
  const jockeyCm = Number.isFinite(rawJockeyCm)
    ? Math.min(MB_JOCKEY_MAX_CM, Math.max(MB_JOCKEY_MIN_CM, rawJockeyCm))
    : 0;
  const shuntClosed = pot?.shuntClosed ?? false;
  const badge = supplyBadge ?? (isBridge ? 'E = 2.0 V' : 'Driver 2.0 V');

  const jockeyX = WIRE_X0 + (jockeyCm / MB_WIRE_CM) * WIRE_TRACK;
  const jockeyLead =
    'M ' +
    GALV_X +
    ' ' +
    (GALV_Y + GALV_R) +
    ' Q ' +
    (GALV_X + jockeyX) / 2 +
    ' 172 ' +
    jockeyX +
    ' 172';

  const emitJockeyAt = (clientX: number) => {
    if (disabled || !onJockeyChange) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * VIEW_W;
    const cm = positionToValue(
      svgX - WIRE_X0,
      WIRE_TRACK,
      MB_JOCKEY_MIN_CM,
      MB_JOCKEY_MAX_CM,
      MB_JOCKEY_STEP_CM,
    );
    onJockeyChange(cm);
  };

  const handleJockeyPointerDown = (event: PointerEvent<SVGRectElement>) => {
    if (disabled || !onJockeyChange) return;
    dragPointerRef.current = event.pointerId;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* ignore if capture is unavailable */
    }
    emitJockeyAt(event.clientX);
  };

  const handleJockeyPointerMove = (event: PointerEvent<SVGRectElement>) => {
    if (dragPointerRef.current !== event.pointerId) return;
    emitJockeyAt(event.clientX);
  };

  const handleJockeyPointerUp = (event: PointerEvent<SVGRectElement>) => {
    if (dragPointerRef.current !== event.pointerId) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore if already released */
    }
    dragPointerRef.current = null;
  };

  const makeKeyActivate =
    (onActivate: (() => void) | undefined) =>
    (event: { key: string; preventDefault: () => void }) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!disabled) onActivate?.();
      }
    };

  const bridgeRails = 'M 80 200 L 80 72 L 680 72 L 680 200';
  const potRails = 'M 80 200 L 80 72 L 380 72 L 380 107';
  const bottomLoop = 'M 80 200 L 80 444 L 680 444 L 680 200';

  const leftCallout = gapOrder === 'normal' ? 'Left gap: R from the box' : 'Left gap: given wire S';
  const rightCallout =
    gapOrder === 'normal' ? 'Right gap: given wire S' : 'Right gap: R from the box';

  return (
    <svg
      ref={svgRef}
      id="mb-bench-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={
        isBridge
          ? 'Metre bridge bench with 100 cm wire scale, jockey, resistance box, given wire and centre-zero galvanometer'
          : 'Potentiometer bench with 100 cm wire scale, jockey, driver and given cells, shunt resistance box and key K'
      }
      className={className}
      data-mb-bench-svg="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <BenchBoard />
      <Rails d={isBridge ? bridgeRails : potRails} />
      <Rails d={bottomLoop} />

      {/* Current-direction marker when the plug key is closed */}
      {keyClosed ? (
        <g data-jockey-flow="on" aria-hidden="true">
          <path
            d="M 498 184 L 532 184 M 524 177 L 533 184 L 524 191"
            fill="none"
            stroke={T.accentDeep}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x={488}
            y={189}
            textAnchor="end"
            fill={T.ink}
            fontSize="14"
            fontWeight="700"
            style={{ fontFamily: T.displayFont }}
          >
            I →
          </text>
        </g>
      ) : null}

      {/* -------------------------- 100 cm wire + printed scale -------------- */}
      <g id="mb-wire-scale">
        <line
          x1={WIRE_X0 + 3}
          y1={WIRE_Y + 4}
          x2={WIRE_X1 + 3}
          y2={WIRE_Y + 4}
          stroke={T.ink}
          strokeWidth={11}
          strokeLinecap="round"
        />
        <line
          x1={WIRE_X0}
          y1={WIRE_Y}
          x2={WIRE_X1}
          y2={WIRE_Y}
          stroke={T.ink}
          strokeWidth={9}
          strokeLinecap="round"
        />
        <line
          x1={WIRE_X0}
          y1={WIRE_Y}
          x2={WIRE_X1}
          y2={WIRE_Y}
          stroke={COPPER}
          strokeWidth={4}
          strokeLinecap="round"
        />
        <line
          x1={WIRE_X0 + 4}
          y1={WIRE_Y - 1}
          x2={WIRE_X1 - 4}
          y2={WIRE_Y - 1}
          stroke={COPPER_DEEP}
          strokeWidth={1.4}
          strokeLinecap="round"
          opacity="0.65"
        />
        <circle cx={WIRE_X0} cy={WIRE_Y} r={7} fill={T.brass} stroke={T.ink} strokeWidth={3} />
        <circle cx={WIRE_X1} cy={WIRE_Y} r={7} fill={T.brass} stroke={T.ink} strokeWidth={3} />
        <ScaleTicks
          min={0}
          max={MB_WIRE_CM}
          majorStep={10}
          minorStep={1}
          length={WIRE_TRACK}
          x={WIRE_X0}
          y={WIRE_Y + 14}
          orientation="horizontal"
          side="down"
          majorTickLength={11}
          minorTickLength={6}
          labelSize={10}
          labelGap={2}
          color={T.ink}
          minorStrokeWidth={1.4}
          majorStrokeWidth={2.4}
        />
        <text
          x={WIRE_X1 + 16}
          y={WIRE_Y + 31}
          textAnchor="start"
          fill={T.ink}
          fontSize="11"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          cm
        </text>
      </g>

      {/* --------------------------- Bridge gap rail ------------------------- */}
      {isBridge ? (
        <>
          <RBoxGapGlyph cx={gapOrder === 'normal' ? 230 : 530} rBoxOhms={rBoxOhms} />
          <GivenWireGapGlyph
            cx={gapOrder === 'normal' ? 530 : 230}
            lengthM={lengthM}
            diameterMm={diameterMm}
          />
          {/* Middle copper strip joining the two gaps to the galvanometer */}
          <g aria-hidden="true">
            <rect x={369} y={56} width={22} height={32} rx={5} fill={T.ink} />
            <rect
              x={366}
              y={55}
              width={22}
              height={30}
              rx={5}
              fill={COPPER}
              stroke={T.ink}
              strokeWidth={3}
            />
            <line
              x1={MID_X}
              y1={85}
              x2={MID_X}
              y2={GALV_Y - GALV_R}
              stroke={T.ink}
              strokeWidth={4}
              strokeLinecap="round"
            />
          </g>
        </>
      ) : (
        /* ------------------------- Potentiometer branch -------------------- */
        <>
          <GivenCellGlyph />
          {/* Shunt branch across the given cell: R box + key K */}
          <g aria-hidden="true">
            <path
              d="M 128 72 L 128 128 L 334 128 L 334 72"
              fill="none"
              stroke={T.ink}
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x={176} y={110} width={94} height={44} rx={10} fill={T.ink} />
            <rect
              x={170}
              y={106}
              width={94}
              height={44}
              rx={10}
              fill={T.metalLight}
              stroke={T.ink}
              strokeWidth={T.outerStroke}
            />
            <path
              d={zigzagPath(184, 250, 128, 10, 4)}
              fill="none"
              stroke={T.ink}
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={zigzagPath(184, 250, 128, 10, 4)}
              fill="none"
              stroke={T.brassDeep}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <BadgePill x={217} y={182} text={'R = ' + rBoxOhms.toFixed(0) + ' Ω'} />
          </g>
          <g
            id="pot-shunt-key"
            role="button"
            tabIndex={0}
            aria-pressed={shuntClosed}
            aria-label={
              shuntClosed ? 'Shunt key K closed, tap to open' : 'Shunt key K open, tap to close'
            }
            onClick={() => {
              if (!disabled) onToggleShunt?.();
            }}
            onKeyDown={makeKeyActivate(onToggleShunt)}
            style={{
              cursor: disabled ? 'not-allowed' : 'pointer',
              pointerEvents: disabled ? 'none' : undefined,
            }}
          >
            <rect x={260} y={98} width={68} height={62} rx={12} fill="transparent" />
            <rect x={274} y={106} width={46} height={44} rx={10} fill={T.ink} />
            <rect
              x={270}
              y={106}
              width={46}
              height={44}
              rx={10}
              fill={T.metalLight}
              stroke={T.ink}
              strokeWidth={T.outerStroke}
            />
            <circle cx={281} cy={128} r={5} fill={T.brass} stroke={T.ink} strokeWidth={2} />
            <circle cx={305} cy={128} r={5} fill={T.brass} stroke={T.ink} strokeWidth={2} />
            <g transform={shuntClosed ? undefined : 'rotate(-38 281 128)'}>
              <rect
                x={277}
                y={123}
                width={32}
                height={9}
                rx={4.5}
                fill={T.brass}
                stroke={T.ink}
                strokeWidth={2.2}
              />
            </g>
            <text
              x={293}
              y={144}
              textAnchor="middle"
              fill={T.ink}
              fontSize="12"
              fontWeight="700"
              style={{ fontFamily: T.displayFont }}
            >
              K
            </text>
          </g>
          <BadgePill x={640} y={44} text="Wire 100 cm" />
        </>
      )}

      {/* ------------------------- Galvanometer + jockey lead ----------------- */}
      <path
        d={jockeyLead}
        fill="none"
        stroke={T.ink}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <GalvanometerGlyph />

      {/* Jockey drag surface (pointer drag along the wire) */}
      <rect
        x={64}
        y={150}
        width={640}
        height={96}
        fill="transparent"
        aria-hidden="true"
        data-jockey-drag="true"
        onPointerDown={handleJockeyPointerDown}
        onPointerMove={handleJockeyPointerMove}
        onPointerUp={handleJockeyPointerUp}
        onPointerCancel={handleJockeyPointerUp}
        style={{
          touchAction: 'none',
          cursor: disabled ? 'default' : 'ew-resize',
          pointerEvents: disabled ? 'none' : undefined,
        }}
      />

      {/* Jockey T-probe on the wire */}
      <g id="mb-jockey" aria-hidden="true">
        <line
          x1={jockeyX}
          y1={176}
          x2={jockeyX}
          y2={WIRE_Y - 6}
          stroke={T.ink}
          strokeWidth={6}
          strokeLinecap="round"
        />
        <path
          d={
            'M ' +
            (jockeyX - 8) +
            ' 188 L ' +
            (jockeyX + 8) +
            ' 188 L ' +
            jockeyX +
            ' 200 Z'
          }
          fill={T.accentDeep}
          stroke={T.ink}
          strokeWidth={2.6}
          strokeLinejoin="round"
        />
        <circle cx={jockeyX + 2} cy={172} r={11} fill={T.ink} />
        <circle
          cx={jockeyX}
          cy={170}
          r={11}
          fill={T.accent}
          stroke={T.ink}
          strokeWidth={3}
        />
        <circle cx={jockeyX} cy={170} r={3.4} fill={T.ink} />
      </g>

      {/* ------------------------------ Supply box --------------------------- */}
      <SupplyBox badge={badge} />

      {/* ------------------------------ Plug key ----------------------------- */}
      <g
        id="mb-bench-key"
        role="button"
        tabIndex={0}
        aria-pressed={keyClosed}
        aria-label={keyClosed ? 'Plug key closed, tap to open' : 'Plug key open, tap to close'}
        onClick={() => {
          if (!disabled) onToggleKey?.();
        }}
        onKeyDown={makeKeyActivate(onToggleKey)}
        style={{
          cursor: disabled ? 'not-allowed' : 'pointer',
          pointerEvents: disabled ? 'none' : undefined,
        }}
      >
        <rect x={296} y={406} width={100} height={74} rx={12} fill="transparent" />
        <rect x={308} y={414} width={84} height={56} rx={12} fill={T.ink} />
        <rect
          x={304}
          y={414}
          width={84}
          height={52}
          rx={12}
          fill={T.metalLight}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <circle cx={322} cy={440} r={6} fill={T.brass} stroke={T.ink} strokeWidth={2.4} />
        <circle cx={370} cy={440} r={6} fill={T.brass} stroke={T.ink} strokeWidth={2.4} />
        <g transform={keyClosed ? undefined : 'rotate(-38 322 440)'}>
          <rect
            x={318}
            y={434}
            width={54}
            height={11}
            rx={5.5}
            fill={T.brass}
            stroke={T.ink}
            strokeWidth={2.4}
          />
          <circle cx={374} cy={440} r={7} fill={T.accentDeep} stroke={T.ink} strokeWidth={2.4} />
        </g>
      </g>

      {/* Potentiometer primary-circuit rheostat (fixed gradient) */}
      {!isBridge ? (
        <g id="pot-rheostat" aria-hidden="true">
          <rect x={454} y={414} width={144} height={60} rx={12} fill={T.ink} />
          <rect
            x={450}
            y={410}
            width={144}
            height={60}
            rx={12}
            fill={T.metalChampagne}
            stroke={T.ink}
            strokeWidth={T.outerStroke}
          />
          <path
            d={zigzagPath(462, 582, 444, 11, 5)}
            fill="none"
            stroke={T.ink}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={zigzagPath(462, 582, 444, 11, 5)}
            fill="none"
            stroke={T.brassDeep}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ) : null}

      {/* ------------------------------ Callouts ----------------------------- */}
      <CalloutTag
        x={146}
        y={276}
        label="Jockey"
        targetX={jockeyX}
        targetY={206}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={346}
        y={372}
        label="Plug key"
        targetX={346}
        targetY={414}
        tone="cream"
        examMode={examMode}
      />
      {isBridge ? (
        <>
          <CalloutTag
            x={230}
            y={34}
            label={leftCallout}
            targetX={230}
            targetY={56}
            tone="cream"
            examMode={examMode}
          />
          <CalloutTag
            x={530}
            y={34}
            label={rightCallout}
            targetX={530}
            targetY={56}
            tone="cream"
            examMode={examMode}
          />
        </>
      ) : (
        <CalloutTag
          x={472}
          y={96}
          label="Shunt key K"
          targetX={293}
          targetY={122}
          tone="cream"
          examMode={examMode}
        />
      )}
    </svg>
  );
}
