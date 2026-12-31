import { useRef, type PointerEvent } from 'react';
import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { RHEOSTAT_MAX_OHMS } from './engine';

export interface CircuitBenchSvgProps {
  keyClosed: boolean;
  /** Live rheostat resistance in ohms (already clamped by the parent). */
  rheostatOhms: number;
  /** Lower rheostat stop in ohms: max(0, 20 - R) that keeps current <= 100 mA. */
  floorOhms: number;
  /** Examiner-supplied wire length (badge, visible in every mode). */
  lengthM: number;
  /** Examiner-supplied wire diameter (badge, visible in every mode). */
  diameterMm: number;
  /** Hide callout tags and dim interaction strictly during Exam Test. */
  examMode: boolean;
  /** Watch How walkthrough: controls are locked while the demo plays. */
  disabled?: boolean;
  onToggleKey: () => void;
  onRheostatChange: (nextOhms: number) => void;
  onRheostatClampHit?: () => void;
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

function BadgePill({
  x,
  y,
  text,
}: {
  x: number;
  y: number;
  text: string;
}) {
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

/**
 * Clean-room procedural 2D SVG DC circuit bench (zero blue, zero external assets).
 * Battery box, plug key, wrapped rheostat with a draggable slider, copper resistance wire board,
 * inline ammeter circle in series and voltmeter circle bridged in parallel.
 */
export function CircuitBenchSvg({
  keyClosed,
  rheostatOhms,
  floorOhms,
  lengthM,
  diameterMm,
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
    onRheostatChange(clamped);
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
      if (!disabled) onToggleKey();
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
          if (!disabled) onToggleKey();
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
