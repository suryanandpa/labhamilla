import { useRef, type PointerEvent } from 'react';
import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import type { CircuitBenchVariant } from './circuitPresets';
import { RHEOSTAT_MAX_OHMS } from './engine';

export interface GalvanometerBenchSvgState {
  shuntConnected: boolean;
  rBoxOhms: number;
  shuntOhms: number;
}

export interface DiodeBenchSvgState {
  bias: 'forward' | 'reverse';
  component: 'diode' | 'zener';
  psuV: number;
}

export interface CircuitBenchSvgProps {
  /** Preset bench variant; defaults to the ohm's-law bench so existing call sites stay unchanged. */
  benchVariant?: CircuitBenchVariant;
  keyClosed?: boolean;
  /** Live rheostat resistance in ohms (already clamped by the parent). */
  rheostatOhms?: number;
  /** Lower rheostat stop in ohms: max(0, 20 - R) that keeps current <= 100 mA. */
  floorOhms?: number;
  /** Examiner-supplied wire length (badge, visible in every mode). */
  lengthM?: number;
  /** Examiner-supplied wire diameter (badge, visible in every mode). */
  diameterMm?: number;
  /** Hide callout tags and dim interaction strictly during Exam Test. */
  examMode: boolean;
  /** Watch How walkthrough: controls are locked while the demo plays. */
  disabled?: boolean;
  onToggleKey?: () => void;
  onRheostatChange?: (nextOhms: number) => void;
  onRheostatClampHit?: () => void;
  /** Galvanometer branch: toggle the shunt key K2. */
  onToggleShunt?: () => void;
  /** Galvanometer branch state (benchVariant === 'galvanometer'). */
  galv?: GalvanometerBenchSvgState;
  /** Diode branch state (benchVariant === 'diode'). */
  diode?: DiodeBenchSvgState;
  className?: string;
}

const VIEW_W = 760;
const VIEW_H = 380;

/** Rheostat slider track: x is proportional to the resistance (0..95 ohms). */
const REO_TRACK_X0 = 262;
const REO_TRACK_X1 = 498;

function sliderXFor(ohms: number): number {
  const safe = Number.isFinite(ohms) ? Math.min(RHEOSTAT_MAX_OHMS, Math.max(0, ohms)) : 0;
  return REO_TRACK_X0 + (safe / RHEOSTAT_MAX_OHMS) * (REO_TRACK_X1 - REO_TRACK_X0);
}

/** SVG wire route: battery -> key -> ammeter -> rheostat -> wire; voltmeter parallel across the wire. */
const WIRE_PATH = [
  // Battery negative post (top) -> top rail -> right riser -> wire right terminal.
  'M 96 100 L 96 40 L 724 40 L 724 172 L 700 172',
  // Battery positive post (bottom) -> down into the key.
  'M 96 172 L 96 222',
  // Key bottom contact -> bottom rail -> ammeter -> rheostat -> left riser -> wire left terminal.
  'M 96 260 L 96 330 L 538 330 L 538 172 L 580 172',
  // Voltmeter parallel bridge across the two wire terminals.
  'M 580 172 L 580 232 L 618 232',
  'M 700 172 L 700 232 L 662 232',
].join(' ');

/** Galvanometer wire route: cell -> K1 -> R box -> galvanometer, shunt box + K2 across the galvanometer. */
const WIRE_GALV = [
  'M 96 100 L 96 40 L 724 40 L 724 172 L 700 172',
  'M 96 172 L 96 222',
  'M 96 260 L 96 330 L 538 330 L 538 172 L 580 172',
  // Shunt branch across the galvanometer terminals: left drop -> shunt box -> K2 -> right riser.
  'M 580 172 L 580 300 L 590 300',
  'M 654 300 L 662 300',
  'M 706 300 L 724 300 L 724 172',
].join(' ');

/** Diode wire route: PSU -> K -> ammeter -> series R -> diode/zener; voltmeter bridged across the diode. */
const WIRE_DIODE = [
  'M 96 100 L 96 40 L 724 40 L 724 172 L 700 172',
  'M 96 172 L 96 222',
  'M 96 260 L 96 330 L 538 330 L 538 172 L 580 172',
  'M 580 172 L 580 232 L 618 232',
  'M 700 172 L 700 232 L 662 232',
].join(' ');

function coilPath(): string {
  const parts: string[] = ['M 262 334'];
  for (let i = 0; i < 19; i += 1) parts.push('q 6 -16 12 0');
  parts.push('L 498 334');
  return parts.join(' ');
}

function boardCoilPath(): string {
  const parts: string[] = ['M 582 150'];
  for (let i = 0; i < 8; i += 1) parts.push('q 7 -24 14 0');
  parts.push('L 696 150 L 696 172');
  return parts.join(' ');
}

/** Zig-zag resistor symbol along y = 300 between x = x0 and x = x1 (used by the R box and shunt box). */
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

function BadgePill({
  x,
  y,
  text,
}: {
  x: number;
  y: number;
  text: string;
}) {
  const width = Math.max(60, Math.round(text.length * 7.2 + 24));
  const left = x - width / 2;
  const top = y - 12;
  return (
    <g aria-hidden="true">
      <rect x={left + 2} y={top + 2} width={width} height={24} rx={12} fill={T.ink} />
      <rect
        x={left}
        y={top}
        width={width}
        height={24}
        rx={12}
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
        fontSize="12.5"
        fontWeight="700"
        style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
      >
        {text}
      </text>
    </g>
  );
}

/** Always-cream bench board face shared by every variant. */
function BenchBoard() {
  return (
    <>
      <rect x={13} y={13} width={744} height={364} rx={16} fill={T.ink} />
      <rect
        x={8}
        y={8}
        width={744}
        height={364}
        rx={16}
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
    </>
  );
}

/** Hard comic offset shadow + thick ink wire path, reused by every variant. */
function BenchWires({ d }: { d: string }) {
  return (
    <>
      <path
        d={d}
        transform="translate(4 4)"
        fill="none"
        stroke={T.ink}
        strokeWidth={8}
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

/** Static "I ->" current-direction marker on the bottom rail. */
function CurrentFlowArrow() {
  return (
    <g aria-hidden="true" data-current-flow="on">
      <line
        x1={110}
        y1={330}
        x2={154}
        y2={330}
        stroke={T.accentDeep}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <path
        d="M 150 323 L 161 330 L 150 337"
        fill="none"
        stroke={T.accentDeep}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x={124}
        y={314}
        textAnchor="middle"
        fill={T.ink}
        fontSize="13"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        I →
      </text>
    </g>
  );
}

/** Brass DC supply box (battery glyph) with the examiner-supplied badge. */
function SupplyBox({ badge }: { badge: string }) {
  return (
    <g id="circuit-battery">
      <rect x={36} y={100} width={120} height={78} rx={12} fill={T.ink} />
      <rect
        x={40}
        y={100}
        width={112}
        height={72}
        rx={12}
        fill={T.brass}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <rect x={48} y={150} width={96} height={14} rx={7} fill={T.brassDeep} />
      <rect x={48} y={110} width={96} height={6} rx={3} fill={T.metalLight} opacity="0.85" />
      {/* Brass terminal posts: top is negative, bottom is positive */}
      <circle cx={96} cy={100} r={8} fill={T.brass} stroke={T.ink} strokeWidth={3} />
      <text
        x={96}
        y={100.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={T.ink}
        fontSize="13"
        fontWeight="700"
        style={{ fontFamily: T.tickFont }}
      >
        −
      </text>
      <circle cx={96} cy={172} r={8} fill={T.brass} stroke={T.ink} strokeWidth={3} />
      <text
        x={96}
        y={172.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={T.ink}
        fontSize="13"
        fontWeight="700"
        style={{ fontFamily: T.tickFont }}
      >
        +
      </text>
      <BadgePill x={96} y={82} text={badge} />
    </g>
  );
}

/** Plug key glyph (interactive when onToggle + aria are provided). */
function PlugKey({
  closed,
  id = 'circuit-bench-key',
  onToggle,
  disabled,
  label = 'Plug key',
  interactive = true,
}: {
  closed: boolean;
  id?: string;
  onToggle?: () => void;
  disabled?: boolean;
  label?: string;
  interactive?: boolean;
}) {
  const handleKeyActivate = (event: { key: string; preventDefault: () => void }) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!disabled) onToggle?.();
    }
  };
  return (
    <g
      id={id}
      role={interactive ? 'button' : 'img'}
      tabIndex={interactive ? 0 : undefined}
      aria-pressed={interactive ? closed : undefined}
      aria-label={
        interactive
          ? closed
            ? label + ' closed, tap to open'
            : label + ' open, tap to close'
          : label + ' closed'
      }
      onClick={
        interactive
          ? () => {
              if (!disabled) onToggle?.();
            }
          : undefined
      }
      onKeyDown={interactive ? handleKeyActivate : undefined}
      style={
        interactive
          ? {
              cursor: disabled ? 'not-allowed' : 'pointer',
              pointerEvents: disabled ? 'none' : undefined,
            }
          : undefined
      }
    >
      <rect x={52} y={202} width={88} height={74} rx={12} fill="transparent" />
      <rect x={61} y={210} width={76} height={66} rx={12} fill={T.ink} />
      <rect
        x={58}
        y={206}
        width={76}
        height={66}
        rx={12}
        fill={T.metalLight}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <circle cx={96} cy={222} r={7} fill={T.brass} stroke={T.ink} strokeWidth={2.5} />
      <circle cx={96} cy={260} r={7} fill={T.brass} stroke={T.ink} strokeWidth={2.5} />
      {/* Lever arm: swings open around the bottom contact */}
      <g transform={closed ? undefined : 'rotate(38 96 260)'}>
        <rect
          x={91}
          y={210}
          width={10}
          height={54}
          rx={5}
          fill={T.brass}
          stroke={T.ink}
          strokeWidth={2.5}
        />
        <circle cx={96} cy={208} r={8} fill={T.accentDeep} stroke={T.ink} strokeWidth={2.5} />
      </g>
    </g>
  );
}

/** Inline schematic meter circle with its caption above. */
function InlineMeter({
  cx,
  cy,
  text,
  caption,
  fontSize = 20,
}: {
  cx: number;
  cy: number;
  text: string;
  caption: string;
  fontSize?: number;
}) {
  return (
    <g aria-hidden="true">
      <circle cx={cx + 3} cy={cy + 3} r={22} fill={T.ink} />
      <circle cx={cx} cy={cy} r={22} fill={T.cream} stroke={T.ink} strokeWidth={T.outerStroke} />
      <text
        x={cx}
        y={cy + 1}
        textAnchor="middle"
        dominantBaseline="central"
        fill={T.ink}
        fontSize={fontSize}
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        {text}
      </text>
      <text
        x={cx}
        y={cy - 36}
        textAnchor="middle"
        fill={T.ink}
        fontSize="12.5"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        {caption}
      </text>
    </g>
  );
}

/* ========================================================================== */
/* Ohm's-law branch — the original ohm's-law bench (unchanged render path)    */
/* ========================================================================== */

function OhmsLawSvg({
  keyClosed = false,
  rheostatOhms = RHEOSTAT_MAX_OHMS,
  floorOhms = 0,
  lengthM = 0,
  diameterMm = 0,
  examMode,
  disabled = false,
  onToggleKey,
  onRheostatChange,
  onRheostatClampHit,
  className,
}: CircuitBenchSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startOhms: number;
    hitClamped: boolean;
  } | null>(null);

  const sliderX = sliderXFor(rheostatOhms);
  const safeFloor = Math.min(RHEOSTAT_MAX_OHMS, Math.max(0, floorOhms));
  const coil = coilPath();
  const wireCoil = boardCoilPath();

  const clientToSvgX = (clientX: number): number => {
    const svg = svgRef.current;
    if (!svg) return clientX;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return clientX;
    return ((clientX - rect.left) / rect.width) * VIEW_W;
  };

  const handleSliderPointerDown = (event: PointerEvent<SVGGElement>) => {
    if (disabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: clientToSvgX(event.clientX),
      startOhms: rheostatOhms,
      hitClamped: false,
    };
  };

  const handleSliderPointerMove = (event: PointerEvent<SVGGElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId || disabled) return;
    const currentX = clientToSvgX(event.clientX);
    const deltaOhms = ((currentX - active.startX) / (REO_TRACK_X1 - REO_TRACK_X0)) * RHEOSTAT_MAX_OHMS;
    const requested = active.startOhms + deltaOhms;
    const clamped = Math.min(RHEOSTAT_MAX_OHMS, Math.max(safeFloor, requested));
    const hitLow = requested < safeFloor - 0.2 && clamped === safeFloor;
    const hitHigh = requested > RHEOSTAT_MAX_OHMS + 0.2 && clamped === RHEOSTAT_MAX_OHMS;
    if ((hitLow || hitHigh) && !active.hitClamped) {
      active.hitClamped = true;
      onRheostatClampHit?.();
    } else if (!hitLow && !hitHigh) {
      active.hitClamped = false;
    }
    onRheostatChange?.(clamped);
  };

  const handleSliderPointerUp = (event: PointerEvent<SVGGElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore if already released */
    }
    dragRef.current = null;
  };

  const handleKeyActivate = (event: { key: string; preventDefault: () => void }) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!disabled) onToggleKey?.();
    }
  };

  return (
    <svg
      ref={svgRef}
      id="circuit-bench-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label="DC circuit bench with battery, plug key, ammeter, rheostat and resistance wire"
      className={className}
      data-circuit-bench-svg="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* Always-cream bench board face: its own light surface so every ink wire and outline
          stays legible in both Warm Light and Espresso Dark (same rule as the dial window). */}
      <rect x={13} y={13} width={744} height={364} rx={16} fill={T.ink} />
      <rect
        x={8}
        y={8}
        width={744}
        height={364}
        rx={16}
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />

      {/* Hard comic offset shadow under every connecting wire */}
      <path
        d={WIRE_PATH}
        transform="translate(4 4)"
        fill="none"
        stroke={T.ink}
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Thick ink connecting wires */}
      <path
        d={WIRE_PATH}
        fill="none"
        stroke={T.ink}
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Current direction indicator when the key is closed */}
      {keyClosed ? (
        <g aria-hidden="true" data-current-flow="on">
          <line
            x1={110}
            y1={330}
            x2={154}
            y2={330}
            stroke={T.accentDeep}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <path
            d="M 150 323 L 161 330 L 150 337"
            fill="none"
            stroke={T.accentDeep}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x={124}
            y={314}
            textAnchor="middle"
            fill={T.ink}
            fontSize="13"
            fontWeight="700"
            style={{ fontFamily: T.displayFont }}
          >
            I →
          </text>
        </g>
      ) : null}

      {/* ------------------------------- Battery ------------------------------ */}
      <g id="circuit-battery">
        <rect x={36} y={100} width={120} height={78} rx={12} fill={T.ink} />
        <rect
          x={40}
          y={100}
          width={112}
          height={72}
          rx={12}
          fill={T.brass}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <rect x={48} y={150} width={96} height={14} rx={7} fill={T.brassDeep} />
        <rect x={48} y={110} width={96} height={6} rx={3} fill={T.metalLight} opacity="0.85" />
        {/* Brass terminal posts: top is negative, bottom is positive */}
        <circle cx={96} cy={100} r={8} fill={T.brass} stroke={T.ink} strokeWidth={3} />
        <text
          x={96}
          y={100.5}
          textAnchor="middle"
          dominantBaseline="central"
          fill={T.ink}
          fontSize="13"
          fontWeight="700"
          style={{ fontFamily: T.tickFont }}
        >
          −
        </text>
        <circle cx={96} cy={172} r={8} fill={T.brass} stroke={T.ink} strokeWidth={3} />
        <text
          x={96}
          y={172.5}
          textAnchor="middle"
          dominantBaseline="central"
          fill={T.ink}
          fontSize="13"
          fontWeight="700"
          style={{ fontFamily: T.tickFont }}
        >
          +
        </text>
        <BadgePill x={96} y={82} text="E = 2.0 V" />
      </g>

      {/* ------------------------------ Plug key ------------------------------ */}
      <g
        id="circuit-bench-key"
        role="button"
        tabIndex={0}
        aria-pressed={keyClosed}
        aria-label={keyClosed ? 'Plug key closed, tap to open' : 'Plug key open, tap to close'}
        onClick={() => {
          if (!disabled) onToggleKey?.();
        }}
        onKeyDown={handleKeyActivate}
        style={{
          cursor: disabled ? 'not-allowed' : 'pointer',
          pointerEvents: disabled ? 'none' : undefined,
        }}
      >
        <rect x={52} y={202} width={88} height={74} rx={12} fill="transparent" />
        <rect x={61} y={210} width={76} height={66} rx={12} fill={T.ink} />
        <rect
          x={58}
          y={206}
          width={76}
          height={66}
          rx={12}
          fill={T.metalLight}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <circle cx={96} cy={222} r={7} fill={T.brass} stroke={T.ink} strokeWidth={2.5} />
        <circle cx={96} cy={260} r={7} fill={T.brass} stroke={T.ink} strokeWidth={2.5} />
        {/* Lever arm: swings open around the bottom contact */}
        <g transform={keyClosed ? undefined : 'rotate(38 96 260)'}>
          <rect
            x={91}
            y={210}
            width={10}
            height={54}
            rx={5}
            fill={T.brass}
            stroke={T.ink}
            strokeWidth={2.5}
          />
          <circle cx={96} cy={208} r={8} fill={T.accentDeep} stroke={T.ink} strokeWidth={2.5} />
        </g>
      </g>

      {/* ------------------------------ Rheostat ------------------------------ */}
      <g id="circuit-bench-rheostat">
        <rect x={235} y={305} width={300} height={60} rx={14} fill={T.ink} />
        <rect
          x={230}
          y={300}
          width={300}
          height={60}
          rx={14}
          fill={T.metalChampagne}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <rect x={242} y={306} width={276} height={7} rx={3.5} fill={T.metalLight} opacity="0.9" />
        {/* Wrapped coil */}
        <path
          d={coil}
          fill="none"
          stroke={T.ink}
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={coil}
          fill="none"
          stroke={T.brassDeep}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Draggable slider knob */}
        <g
          onPointerDown={handleSliderPointerDown}
          onPointerMove={handleSliderPointerMove}
          onPointerUp={handleSliderPointerUp}
          onPointerCancel={handleSliderPointerUp}
          className={disabled ? undefined : 'cursor-ew-resize'}
          style={{ touchAction: 'none', pointerEvents: disabled ? 'none' : undefined }}
          data-rheostat-slider="true"
        >
          <circle cx={sliderX} cy={294} r={24} fill="transparent" />
          <circle cx={sliderX + 3} cy={296} r={12} fill={T.ink} />
          <circle
            cx={sliderX}
            cy={292}
            r={12}
            fill={T.accent}
            stroke={T.ink}
            strokeWidth={3}
          />
          <circle cx={sliderX} cy={292} r={3.5} fill={T.ink} />
          <line
            x1={sliderX}
            y1={304}
            x2={sliderX}
            y2={322}
            stroke={T.ink}
            strokeWidth={4}
            strokeLinecap="round"
          />
        </g>
      </g>

      {/* ------------------------ Resistance wire board ---------------------- */}
      <g id="circuit-wire-resistor">
        <rect x={553} y={61} width={168} height={116} rx={12} fill={T.ink} />
        <rect
          x={548}
          y={56}
          width={168}
          height={116}
          rx={12}
          fill={T.metalLight}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <rect x={556} y={62} width={152} height={4} rx={2} fill={T.glassShine} opacity="0.9" />
        <BadgePill x={632} y={82} text={'L = ' + lengthM.toFixed(2) + ' m'} />
        <BadgePill x={632} y={108} text={'d = ' + diameterMm.toFixed(2) + ' mm'} />
        {/* Copper coil */}
        <path
          d={wireCoil}
          fill="none"
          stroke={T.ink}
          strokeWidth={8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={wireCoil}
          fill="none"
          stroke={T.coralDeep}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Terminal posts */}
        {[580, 700].map((cx) => (
          <g key={'wire-post-' + cx}>
            <circle cx={cx} cy={172} r={8} fill={T.brass} stroke={T.ink} strokeWidth={2.5} />
            <circle cx={cx} cy={172} r={2.6} fill={T.ink} />
          </g>
        ))}
      </g>

      {/* --------------------- Series ammeter inline circle ------------------- */}
      <g aria-hidden="true">
        <circle cx={199} cy={333} r={22} fill={T.ink} />
        <circle
          cx={196}
          cy={330}
          r={22}
          fill={T.cream}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <text
          x={196}
          y={331}
          textAnchor="middle"
          dominantBaseline="central"
          fill={T.ink}
          fontSize="20"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          A
        </text>
        <text
          x={196}
          y={296}
          textAnchor="middle"
          fill={T.ink}
          fontSize="12"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          Ammeter
        </text>
      </g>

      {/* -------------------- Parallel voltmeter bridge circle ---------------- */}
      <g aria-hidden="true">
        <circle cx={643} cy={235} r={22} fill={T.ink} />
        <circle
          cx={640}
          cy={232}
          r={22}
          fill={T.cream}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <text
          x={640}
          y={233}
          textAnchor="middle"
          dominantBaseline="central"
          fill={T.ink}
          fontSize="20"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          V
        </text>
      </g>

      {/* Callout tags (auto-hidden in Exam Test) */}
      <CalloutTag
        x={196}
        y={238}
        label="Plug key"
        targetX={134}
        targetY={238}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={300}
        y={250}
        label="Rheostat"
        targetX={300}
        targetY={304}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={640}
        y={292}
        label="Voltmeter across the wire"
        targetX={640}
        targetY={254}
        tone="cream"
        examMode={examMode}
      />
    </svg>
  );
}

/* ========================================================================== */
/* Galvanometer branch — half-deflection bench                                */
/* ========================================================================== */

function GalvanometerSvg({
  keyClosed = false,
  examMode,
  disabled = false,
  onToggleKey,
  onToggleShunt,
  galv,
  className,
}: CircuitBenchSvgProps) {
  const shuntConnected = galv?.shuntConnected ?? false;
  const rBoxOhms = galv?.rBoxOhms ?? 900;
  const shuntOhms = galv?.shuntOhms ?? 90;

  const handleShuntKeyActivate = (event: { key: string; preventDefault: () => void }) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!disabled) onToggleShunt?.();
    }
  };

  return (
    <svg
      id="circuit-bench-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label="Galvanometer half-deflection bench with cell, plug key, resistance box R, galvanometer and shunt box S with key K2"
      className={className}
      data-circuit-bench-svg="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <BenchBoard />
      <BenchWires d={WIRE_GALV} />
      {keyClosed ? <CurrentFlowArrow /> : null}

      <SupplyBox badge="E = 2.0 V" />
      <PlugKey closed={keyClosed} onToggle={onToggleKey} disabled={disabled} />

      {/* Resistance box R on the bottom rail */}
      <g id="circuit-galvanometer-rbox">
        <rect x={235} y={305} width={300} height={60} rx={14} fill={T.ink} />
        <rect
          x={230}
          y={300}
          width={300}
          height={60}
          rx={14}
          fill={T.metalChampagne}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <rect x={242} y={306} width={276} height={7} rx={3.5} fill={T.metalLight} opacity="0.9" />
        <text
          x={380}
          y={355}
          textAnchor="middle"
          fill={T.ink}
          fontSize="12.5"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          Resistance box R
        </text>
        {[300, 380, 460].map((cx, index) => (
          <g key={'rbox-dial-' + index}>
            <circle cx={cx} cy={323} r={13} fill={T.metalLight} stroke={T.ink} strokeWidth={2.5} />
            <line
              x1={cx}
              y1={323}
              x2={cx + (index === 0 ? -6 : index === 1 ? 4 : 7)}
              y2={323 - (index === 0 ? 7 : index === 1 ? 9 : 5)}
              stroke={T.accentDeep}
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            <circle cx={cx} cy={323} r={2.8} fill={T.ink} />
          </g>
        ))}
        <BadgePill x={380} y={280} text={'R = ' + rBoxOhms.toFixed(0) + ' Ω'} />
      </g>

      {/* Galvanometer board */}
      <g id="circuit-galvanometer-coil">
        <rect x={553} y={61} width={168} height={116} rx={12} fill={T.ink} />
        <rect
          x={548}
          y={56}
          width={168}
          height={116}
          rx={12}
          fill={T.metalLight}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <rect x={556} y={62} width={152} height={4} rx={2} fill={T.glassShine} opacity="0.9" />
        <text
          x={632}
          y={80}
          textAnchor="middle"
          fill={T.ink}
          fontSize="12.5"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          Galvanometer
        </text>
        <circle cx={632} cy={123} r={28} fill={T.cream} stroke={T.ink} strokeWidth={T.outerStroke} />
        <text
          x={632}
          y={124}
          textAnchor="middle"
          dominantBaseline="central"
          fill={T.ink}
          fontSize="22"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          G
        </text>
        {/* Terminal posts */}
        {[580, 700].map((cx) => (
          <g key={'galv-post-' + cx}>
            <circle cx={cx} cy={172} r={8} fill={T.brass} stroke={T.ink} strokeWidth={2.5} />
            <circle cx={cx} cy={172} r={2.6} fill={T.ink} />
          </g>
        ))}
      </g>

      {/* Shunt box S across the galvanometer */}
      <g id="circuit-galvanometer-shunt">
        <rect x={593} y={277} width={64} height={52} rx={10} fill={T.ink} />
        <rect
          x={590}
          y={274}
          width={64}
          height={52}
          rx={10}
          fill={T.metalChampagne}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <path
          d={zigzagPath(596, 648, 300, 9, 3)}
          fill="none"
          stroke={T.ink}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <BadgePill x={622} y={254} text={'S = ' + shuntOhms.toFixed(1) + ' Ω'} />
        <text
          x={622}
          y={344}
          textAnchor="middle"
          fill={T.ink}
          fontSize="12.5"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          Shunt box S
        </text>
      </g>

      {/* Shunt key K2 in series with the shunt box */}
      <g
        id="circuit-shunt-key"
        role="button"
        tabIndex={0}
        aria-pressed={shuntConnected}
        aria-label={shuntConnected ? 'Shunt key K2 closed, tap to open' : 'Shunt key K2 open, tap to close'}
        onClick={() => {
          if (!disabled) onToggleShunt?.();
        }}
        onKeyDown={handleShuntKeyActivate}
        style={{
          cursor: disabled ? 'not-allowed' : 'pointer',
          pointerEvents: disabled ? 'none' : undefined,
        }}
      >
        <rect x={656} y={270} width={56} height={60} rx={12} fill="transparent" />
        <rect x={664} y={278} width={44} height={48} rx={10} fill={T.ink} />
        <rect
          x={662}
          y={276}
          width={44}
          height={48}
          rx={10}
          fill={T.metalLight}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <circle cx={672} cy={300} r={5} fill={T.brass} stroke={T.ink} strokeWidth={2} />
        <circle cx={696} cy={300} r={5} fill={T.brass} stroke={T.ink} strokeWidth={2} />
        <g transform={shuntConnected ? undefined : 'rotate(-40 696 300)'}>
          <rect
            x={670}
            y={296}
            width={28}
            height={8}
            rx={4}
            fill={T.brass}
            stroke={T.ink}
            strokeWidth={2.2}
          />
        </g>
        <text
          x={684}
          y={340}
          textAnchor="middle"
          fill={T.ink}
          fontSize="12.5"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          K2
        </text>
      </g>

      {/* Callout tags (auto-hidden in Exam Test) */}
      <CalloutTag
        x={196}
        y={238}
        label="Plug key K1"
        targetX={134}
        targetY={238}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={300}
        y={250}
        label="Resistance box R"
        targetX={300}
        targetY={304}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={430}
        y={100}
        label="Galvanometer"
        targetX={558}
        targetY={116}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={468}
        y={206}
        label="Shunt box S across it"
        targetX={598}
        targetY={322}
        tone="cream"
        examMode={examMode}
      />
    </svg>
  );
}

/* ========================================================================== */
/* Diode & Zener branch — forward/reverse characteristics bench                */
/* ========================================================================== */

function DiodeSvg({
  examMode,
  disabled = false,
  diode,
  className,
}: CircuitBenchSvgProps) {
  const bias = diode?.bias ?? 'forward';
  const component = diode?.component ?? 'diode';
  const reverse = bias === 'reverse';

  return (
    <svg
      id="circuit-bench-svg"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label="Diode and Zener characteristics bench with DC power supply, plug key, series resistance, diode and meters"
      className={className}
      data-circuit-bench-svg="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <BenchBoard />
      <BenchWires d={WIRE_DIODE} />
      <CurrentFlowArrow />

      <SupplyBox badge="PSU 0–12 V" />
      <PlugKey closed label="Plug key" interactive={false} disabled={disabled} />

      {/* Series resistance 1 kΩ on the bottom rail */}
      <g id="circuit-diode-series-resistor">
        <rect x={235} y={305} width={300} height={60} rx={14} fill={T.ink} />
        <rect
          x={230}
          y={300}
          width={300}
          height={60}
          rx={14}
          fill={T.metalChampagne}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <rect x={242} y={306} width={276} height={7} rx={3.5} fill={T.metalLight} opacity="0.9" />
        <path
          d={zigzagPath(290, 470, 332, 12, 5)}
          fill="none"
          stroke={T.ink}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={zigzagPath(290, 470, 332, 12, 5)}
          fill="none"
          stroke={T.brassDeep}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <BadgePill x={380} y={280} text="R_s = 1 kΩ" />
      </g>

      {/* Inline series meter: milliammeter forward, microammeter reverse */}
      <InlineMeter
        cx={196}
        cy={330}
        text={reverse ? 'µA' : 'mA'}
        caption={reverse ? 'Microammeter' : 'Milliammeter'}
        fontSize={13}
      />

      {/* Diode / Zener board */}
      <g id="circuit-diode-board">
        <rect x={553} y={61} width={168} height={116} rx={12} fill={T.ink} />
        <rect
          x={548}
          y={56}
          width={168}
          height={116}
          rx={12}
          fill={T.metalLight}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <rect x={556} y={62} width={152} height={4} rx={2} fill={T.glassShine} opacity="0.9" />
        <BadgePill x={632} y={78} text={reverse ? 'Reverse bias' : 'Forward bias'} />
        {/* Leads from the board edges to the diode symbol */}
        <path
          d="M 580 122 L 612 122"
          fill="none"
          stroke={T.ink}
          strokeWidth={4}
          strokeLinecap="round"
        />
        <path
          d="M 652 122 L 700 122"
          fill="none"
          stroke={T.ink}
          strokeWidth={4}
          strokeLinecap="round"
        />
        <g transform={reverse ? 'translate(1264 0) scale(-1 1)' : undefined}>
          <path
            d="M 612 102 L 650 122 L 612 142 Z"
            fill={T.coralDeep}
            stroke={T.ink}
            strokeWidth={3.5}
            strokeLinejoin="round"
          />
          {component === 'zener' ? (
            <path
              d="M 642 94 L 650 102 L 650 142 L 658 150"
              fill="none"
              stroke={T.ink}
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <path
              d="M 650 100 L 650 144"
              fill="none"
              stroke={T.ink}
              strokeWidth={4}
              strokeLinecap="round"
            />
          )}
        </g>
        <text
          x={632}
          y={165}
          textAnchor="middle"
          fill={T.ink}
          fontSize="12.5"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          {component === 'zener' ? 'Zener diode' : 'Diode'}
        </text>
        {/* Terminal posts */}
        {[580, 700].map((cx) => (
          <g key={'diode-post-' + cx}>
            <circle cx={cx} cy={172} r={8} fill={T.brass} stroke={T.ink} strokeWidth={2.5} />
            <circle cx={cx} cy={172} r={2.6} fill={T.ink} />
          </g>
        ))}
      </g>

      {/* Parallel voltmeter bridge circle across the diode */}
      <g aria-hidden="true">
        <circle cx={643} cy={235} r={22} fill={T.ink} />
        <circle
          cx={640}
          cy={232}
          r={22}
          fill={T.cream}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <text
          x={640}
          y={233}
          textAnchor="middle"
          dominantBaseline="central"
          fill={T.ink}
          fontSize="20"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          V
        </text>
      </g>

      {/* Callout tags (auto-hidden in Exam Test) */}
      <CalloutTag
        x={196}
        y={238}
        label="Plug key"
        targetX={134}
        targetY={238}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={300}
        y={250}
        label="Series resistance 1 kΩ"
        targetX={300}
        targetY={304}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={468}
        y={100}
        label={component === 'zener' ? 'Zener diode' : 'Diode'}
        targetX={558}
        targetY={116}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={640}
        y={292}
        label="Voltmeter across the diode"
        targetX={640}
        targetY={254}
        tone="cream"
        examMode={examMode}
      />
    </svg>
  );
}

/**
 * Clean-room procedural 2D SVG DC circuit bench (zero blue, zero external assets).
 * Dispatches on the preset bench variant; the default ohm's-law branch is the original
 * battery / plug key / wrapped rheostat / wire board bench (unchanged render path).
 */
export function CircuitBenchSvg(props: CircuitBenchSvgProps) {
  const variant = props.benchVariant ?? 'ohms-law';
  if (variant === 'galvanometer') return <GalvanometerSvg {...props} />;
  if (variant === 'diode') return <DiodeSvg {...props} />;
  return <OhmsLawSvg {...props} />;
}
