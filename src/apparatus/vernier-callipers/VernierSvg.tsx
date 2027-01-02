import { useRef, type PointerEvent } from 'react';
import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { ScaleTicks } from '@/apparatus/shared/ScaleTicks';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import {
  MAX_OPEN_CM,
  SLOT_SPECS,
  VSD_COUNT,
  clampJawGap,
  type DecomposedReading,
  type VernierSlotId,
} from './engine';

export interface VernierSvgProps {
  slotId: VernierSlotId;
  /** Physical gap between lower external jaws (cm). Stops hard at targetCm. */
  jawGapCm: number;
  /** True size of the currently placed object (0 for zero-check). */
  targetCm: number;
  /** Scale reading including zero error + parallax shift. Drives vernier tick position. */
  scaleReading: DecomposedReading;
  /** Hide coincidence highlight & callout tags strictly during Exam Test. */
  examMode: boolean;
  /** Highlight the Vernier slide carriage when a coach step points at it. */
  highlightTarget?: boolean;
  onDragGapCm: (nextGapCm: number) => void;
  onJawClampHit?: () => void;
  className?: string;
}

const VIEW_W = 760;
// Bottom padding: largest sphere (exam max 2.8 cm) reaches y = 204 + 103.6 = 307.6.
const VIEW_H = 324;
const MAIN_ZERO_X = 112;
const PX_PER_CM = 74;
const BEAM_Y = 92;
const BEAM_H = 54;
const BEAM_RIGHT_X = 648;
const VERNIER_PITCH_CM = 0.09; // 10 VSD = 9 MSD -> 0.09 cm each

const OBJECT_COLORS = {
  sphere: { base: '#D9582A', light: '#FFA559' },
  cylinder: { base: '#E09F1F', light: '#FFE89E' },
  block: { base: '#42933A', light: '#8AD07B' },
} as const;

/**
 * Pure procedural 2D SVG Vernier Callipers (DESIGN.md v3.0 Cartoon-Roast, ZERO BLUE).
 * Thick #1A1412 rounded strokes, warm champagne/sand metal fills, depth rod, inner jaws,
 * lower external jaws with hard-stop gripped object, locking screw, and draggable carriage.
 */
export function VernierSvg({
  slotId,
  jawGapCm,
  targetCm,
  scaleReading,
  examMode,
  highlightTarget = false,
  onDragGapCm,
  onJawClampHit,
  className,
}: VernierSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startGap: number; hitClamped: boolean } | null>(null);

  const jawOffsetPx = jawGapCm * PX_PER_CM;
  const slidingJawX = MAIN_ZERO_X + jawOffsetPx;
  const vernierZeroX = MAIN_ZERO_X + scaleReading.totalCm * PX_PER_CM;
  const spec = SLOT_SPECS[slotId];

  const clientToSvgX = (clientX: number): number => {
    const svg = svgRef.current;
    if (!svg) return clientX;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return clientX;
    return ((clientX - rect.left) / rect.width) * VIEW_W;
  };

  const handlePointerDown = (event: PointerEvent<SVGGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: clientToSvgX(event.clientX),
      startGap: jawGapCm,
      hitClamped: false,
    };
  };

  const handlePointerMove = (event: PointerEvent<SVGGElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const currentX = clientToSvgX(event.clientX);
    const deltaCm = (currentX - active.startX) / PX_PER_CM;
    const requested = active.startGap + deltaCm;
    const clamped = clampJawGap(requested, targetCm);
    if (requested < targetCm && clamped === targetCm && !active.hitClamped) {
      active.hitClamped = true;
      onJawClampHit?.();
    } else if (requested > targetCm + 0.05) {
      active.hitClamped = false;
    }
    onDragGapCm(clamped);
  };

  const handlePointerUp = (event: PointerEvent<SVGGElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore if already released */
    }
    dragRef.current = null;
  };

  const objWidthPx = Math.max(0, targetCm * PX_PER_CM);
  const objCenterX = MAIN_ZERO_X + objWidthPx / 2;
  const objCenterY = 204;

  // Depth rod sticks out right edge of main beam proportional to jaw opening.
  const depthRodEnd = Math.min(VIEW_W - 14, BEAM_RIGHT_X + Math.max(10, jawOffsetPx * 0.22));
  const depthRodDisplay = Math.min(VIEW_W - 16, BEAM_RIGHT_X + 4 + (jawGapCm / MAX_OPEN_CM) * 96);

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className={className}
      role="img"
      aria-label={'Vernier callipers measuring ' + spec.dimensionLabel}
      data-vernier-svg="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* Hard comic shadow beneath beam */}
      <rect
        x={MAIN_ZERO_X - 24}
        y={BEAM_Y + 7}
        width={BEAM_RIGHT_X - (MAIN_ZERO_X - 24)}
        height={BEAM_H}
        rx="8"
        fill={T.ink}
      />

      {/* Depth probe rod sliding out right side */}
      <rect
        x={BEAM_RIGHT_X - 8}
        y={BEAM_Y + BEAM_H / 2 - 5}
        width={Math.max(12, Math.max(depthRodEnd, depthRodDisplay) - (BEAM_RIGHT_X - 8))}
        height="10"
        rx="4"
        fill={T.metalShade}
        stroke={T.ink}
        strokeWidth={T.innerStroke + 0.8}
      />

      {/* Fixed left frame: upper internal jaw + main beam + lower external jaw */}
      <path
        d={[
          `M ${MAIN_ZERO_X - 38} ${BEAM_Y}`,
          `L ${MAIN_ZERO_X - 28} 40`,
          `L ${MAIN_ZERO_X} 26`,
          `L ${MAIN_ZERO_X} ${BEAM_Y}`,
          `L ${BEAM_RIGHT_X} ${BEAM_Y}`,
          `L ${BEAM_RIGHT_X} ${BEAM_Y + BEAM_H}`,
          `L ${MAIN_ZERO_X} ${BEAM_Y + BEAM_H}`,
          `L ${MAIN_ZERO_X} 248`,
          `L ${MAIN_ZERO_X - 18} 248`,
          `L ${MAIN_ZERO_X - 42} 194`,
          `L ${MAIN_ZERO_X - 42} ${BEAM_Y + BEAM_H}`,
          `Z`,
        ].join(' ')}
        fill={T.metalChampagne}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Soft flat sand shading strip along bottom of main beam */}
      <rect
        x={MAIN_ZERO_X + 2}
        y={BEAM_Y + BEAM_H - 13}
        width={BEAM_RIGHT_X - MAIN_ZERO_X - 6}
        height="10"
        rx="3"
        fill={T.metalSand}
      />

      {/* Cream highlight stripe across top edge of main beam */}
      <rect
        x={MAIN_ZERO_X + 2}
        y={BEAM_Y + 4}
        width={BEAM_RIGHT_X - MAIN_ZERO_X - 6}
        height="8"
        rx="3"
        fill={T.metalLight}
      />

      {/* Gripped object between lower external jaws (hard physical stop at targetCm) */}
      {spec.objectKind === 'sphere' && targetCm > 0 ? (
        <g data-object="sphere">
          <circle
            cx={objCenterX}
            cy={objCenterY}
            r={objWidthPx / 2}
            fill={OBJECT_COLORS.sphere.base}
            stroke={T.ink}
            strokeWidth={T.outerStroke - 0.5}
          />
          <circle
            cx={objCenterX - objWidthPx * 0.17}
            cy={objCenterY - objWidthPx * 0.17}
            r={Math.max(4, objWidthPx * 0.11)}
            fill={OBJECT_COLORS.sphere.light}
          />
        </g>
      ) : null}

      {spec.objectKind === 'cylinder' && targetCm > 0 ? (
        <g data-object="cylinder">
          {slotId === 'cylinder-d' ? (
            <>
              <rect
                x={MAIN_ZERO_X}
                y={162}
                width={objWidthPx}
                height={78}
                rx="10"
                fill={OBJECT_COLORS.cylinder.base}
                stroke={T.ink}
                strokeWidth={T.outerStroke - 0.5}
              />
              <ellipse
                cx={objCenterX}
                cy={162}
                rx={objWidthPx / 2}
                ry="8"
                fill={OBJECT_COLORS.cylinder.light}
                stroke={T.ink}
                strokeWidth={T.innerStroke + 0.5}
              />
            </>
          ) : (
            <>
              <rect
                x={MAIN_ZERO_X}
                y={172}
                width={objWidthPx}
                height={60}
                rx="6"
                fill={OBJECT_COLORS.cylinder.base}
                stroke={T.ink}
                strokeWidth={T.outerStroke - 0.5}
              />
              <rect
                x={MAIN_ZERO_X + 6}
                y={179}
                width={Math.max(0, objWidthPx - 12)}
                height="12"
                rx="4"
                fill={OBJECT_COLORS.cylinder.light}
                opacity="0.7"
              />
            </>
          )}
        </g>
      ) : null}

      {spec.objectKind === 'block' && targetCm > 0 ? (
        <g data-object="block">
          <rect
            x={MAIN_ZERO_X}
            y={170}
            width={objWidthPx}
            height={68}
            rx="6"
            fill={OBJECT_COLORS.block.base}
            stroke={T.ink}
            strokeWidth={T.outerStroke - 0.5}
          />
          <rect
            x={MAIN_ZERO_X + 8}
            y={177}
            width={Math.max(0, objWidthPx - 16)}
            height="10"
            rx="3"
            fill={OBJECT_COLORS.block.light}
            opacity="0.75"
          />
        </g>
      ) : null}

      {/* Main scale graduated ticks (0 to 7 cm, 0.1 cm minor ticks) */}
      <ScaleTicks
        min={0}
        max={7}
        majorStep={1}
        minorStep={0.1}
        orientation="horizontal"
        length={7 * PX_PER_CM}
        x={MAIN_ZERO_X}
        y={BEAM_Y + BEAM_H - 1}
        side="up"
        majorTickLength={19}
        minorTickLength={10}
        labelSize={14}
        labelGap={3}
        color={T.ink}
      />

      {/* "cm" label at right end of main beam: ends at x=650, clears "7" (ends ~633.6) and depth rod */}
      <text
        x={BEAM_RIGHT_X + 2}
        y={BEAM_Y + BEAM_H - 8}
        textAnchor="end"
        fill={T.ink}
        fontSize="13"
        fontWeight="700"
        style={{ fontFamily: T.tickFont }}
      >
        cm
      </text>

      {/* Draggable sliding Vernier carriage */}
      <g
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="cursor-ew-resize"
        style={{ touchAction: 'none' }}
        data-vernier-carriage="true"
      >
        {/* Shadow for sliding jaw */}
        <path
          d={[
            `M ${slidingJawX + 4} 252`,
            `L ${slidingJawX + 4} ${BEAM_Y + BEAM_H + 34}`,
            `L ${slidingJawX + 94} ${BEAM_Y + BEAM_H + 34}`,
            `L ${slidingJawX + 94} ${BEAM_Y - 12}`,
            `L ${slidingJawX + 4} ${BEAM_Y - 12}`,
            `Z`,
          ].join(' ')}
          fill={T.ink}
          opacity="0.22"
        />

        {/* Upper internal sliding jaw + sleeve + lower external sliding jaw */}
        <path
          d={[
            `M ${slidingJawX} ${BEAM_Y - 16}`,
            `L ${slidingJawX} 26`,
            `L ${slidingJawX + 26} 42`,
            `L ${slidingJawX + 34} ${BEAM_Y - 16}`,
            `L ${slidingJawX + 92} ${BEAM_Y - 16}`,
            `L ${slidingJawX + 92} ${BEAM_Y + BEAM_H + 30}`,
            `L ${slidingJawX + 40} ${BEAM_Y + BEAM_H + 30}`,
            `L ${slidingJawX + 40} 194`,
            `L ${slidingJawX + 18} 248`,
            `L ${slidingJawX} 248`,
            `Z`,
          ].join(' ')}
          fill={T.metalLight}
          stroke={highlightTarget ? T.mango : T.ink}
          strokeWidth={highlightTarget ? T.outerStroke + 1.5 : T.outerStroke}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Cutout window on sleeve showing the Main Scale underneath */}
        <rect
          x={slidingJawX + 6}
          y={BEAM_Y - 10}
          width="80"
          height="24"
          rx="4"
          fill={T.metalSand}
          stroke={T.ink}
          strokeWidth={T.innerStroke}
        />

        {/* Locking thumb screw on top */}
        <rect
          x={slidingJawX + 44}
          y={BEAM_Y - 30}
          width="18"
          height="14"
          rx="4"
          fill={T.brass}
          stroke={T.ink}
          strokeWidth={T.innerStroke + 0.5}
        />
        <line
          x1={slidingJawX + 49}
          y1={BEAM_Y - 29}
          x2={slidingJawX + 49}
          y2={BEAM_Y - 17}
          stroke={T.ink}
          strokeWidth="1.5"
        />
        <line
          x1={slidingJawX + 57}
          y1={BEAM_Y - 29}
          x2={slidingJawX + 57}
          y2={BEAM_Y - 17}
          stroke={T.ink}
          strokeWidth="1.5"
        />

        {/* Vernier engraved scale panel (0..10 divisions, positioned by scaleReading.totalCm) */}
        <rect
          x={vernierZeroX - 8}
          y={BEAM_Y + BEAM_H - 1}
          width={VSD_COUNT * VERNIER_PITCH_CM * PX_PER_CM + 18}
          height="34"
          rx="4"
          fill={T.cream}
          stroke={T.ink}
          strokeWidth={T.innerStroke}
        />

        {Array.from({ length: VSD_COUNT + 1 }, (_, k) => {
          const tickX = vernierZeroX + k * VERNIER_PITCH_CM * PX_PER_CM;
          const isMatch = !examMode && k === scaleReading.vc;
          return (
            <g key={'vsd-' + k}>
              {isMatch ? (
                <rect
                  x={tickX - 3.5}
                  y={BEAM_Y + BEAM_H - 1}
                  width="7"
                  height="20"
                  rx="2"
                  fill={T.mango}
                />
              ) : null}
              <line
                x1={tickX}
                y1={BEAM_Y + BEAM_H}
                x2={tickX}
                y2={BEAM_Y + BEAM_H + (k % 5 === 0 ? 15 : 10)}
                stroke={T.ink}
                strokeWidth={k % 5 === 0 ? 2.2 : 1.6}
                strokeLinecap="round"
              />
              {k === 0 || k === 5 || k === 10 ? (
                <text
                  x={tickX}
                  y={BEAM_Y + BEAM_H + 27.5}
                  textAnchor="middle"
                  fill={T.ink}
                  fontSize="11.5"
                  fontWeight="700"
                  style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
                >
                  {k}
                </text>
              ) : null}
            </g>
          );
        })}

        {/* Chunky orange drag nub right on the sliding jaw */}
        <rect
          x={slidingJawX + 46}
          y={BEAM_Y + BEAM_H + 40}
          width="36"
          height="16"
          rx="8"
          fill={T.accent}
          stroke={T.ink}
          strokeWidth={T.innerStroke + 0.5}
        />
        <line
          x1={slidingJawX + 58}
          y1={BEAM_Y + BEAM_H + 39}
          x2={slidingJawX + 58}
          y2={BEAM_Y + BEAM_H + 45}
          stroke={T.ink}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1={slidingJawX + 64}
          y1={BEAM_Y + BEAM_H + 39}
          x2={slidingJawX + 64}
          y2={BEAM_Y + BEAM_H + 45}
          stroke={T.ink}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <line
          x1={slidingJawX + 70}
          y1={BEAM_Y + BEAM_H + 39}
          x2={slidingJawX + 70}
          y2={BEAM_Y + BEAM_H + 45}
          stroke={T.ink}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>

      {/* Callout tags (strictly hidden in Exam Test!) */}
      <CalloutTag
        x={MAIN_ZERO_X + 68}
        y={26}
        label="Inner jaws"
        targetX={MAIN_ZERO_X + 12}
        targetY={42}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={BEAM_RIGHT_X + 42}
        y={BEAM_Y - 22}
        label="Depth rod"
        targetX={BEAM_RIGHT_X + 24}
        targetY={BEAM_Y + BEAM_H / 2}
        tone="cream"
        examMode={examMode}
      />
      {!examMode ? (
        <CalloutTag
          x={Math.min(VIEW_W - 60, Math.max(84, vernierZeroX + scaleReading.vc * VERNIER_PITCH_CM * PX_PER_CM))}
          y={BEAM_Y + BEAM_H + 74}
          label={'VC = ' + scaleReading.vc}
          targetX={vernierZeroX + scaleReading.vc * VERNIER_PITCH_CM * PX_PER_CM}
          targetY={BEAM_Y + BEAM_H + 17}
          tone="mango"
          examMode={examMode}
        />
      ) : null}
    </svg>
  );
}
