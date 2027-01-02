import { useRef, type PointerEvent } from 'react';
import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { ScaleTicks } from '@/apparatus/shared/ScaleTicks';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import {
  CSD_COUNT,
  MAX_OPEN_MM,
  SLOT_SPECS,
  clampSpindleGap,
  type DecomposedMmReading,
  type ScrewGaugeSlotId,
} from './engine';

export interface ScrewGaugeSvgProps {
  slotId: ScrewGaugeSlotId;
  /** Physical gap between anvil and spindle faces (mm). Stops hard at targetMm. */
  gapMm: number;
  /** True size of the currently gripped specimen (0 for zero-check). */
  targetMm: number;
  /** Scale reading including zero error + parallax shift. Drives the thimble edge + dial. */
  scaleReading: DecomposedMmReading;
  /** Hide coincidence highlights and callout tags strictly during Exam Test. */
  examMode: boolean;
  onDragGapMm: (nextGapMm: number) => void;
  onSpindleClampHit?: () => void;
  className?: string;
}

const VIEW_W = 1000;
const VIEW_H = 340;
const AXIS_Y = 168;
const ANVIL_X = 126;
/** Exaggerated visual scale so a 0.82 mm wire reads clearly. */
const PX_PER_MM = 26;
const SLEEVE_X0 = ANVIL_X + MAX_OPEN_MM * PX_PER_MM + 8; // 394
const SCALE_LEN = MAX_OPEN_MM * PX_PER_MM; // 260
const SLEEVE_END_X = SLEEVE_X0 + SCALE_LEN; // 654
const THIMBLE_W = 268;
const RATCHET_W = 50;

const FRAME_PATH =
  'M 112 150 C 70 150 56 178 56 200 C 56 254 96 286 164 286 L 328 286 C 362 286 392 274 398 240 L 398 204';

/**
 * Pure procedural 2D SVG screw gauge in chunky cartoon style (zero blue).
 * Horizontal U-frame with fixed anvil on the left, sliding spindle + sleeve pitch scale,
 * rotating circular-scale thimble drum (50 ink divisions) and a knurled ratchet knob.
 * The thimble group is pointer-draggable and hard-stops on the specimen.
 */
export function ScrewGaugeSvg({
  slotId,
  gapMm,
  targetMm,
  scaleReading,
  examMode,
  onDragGapMm,
  onSpindleClampHit,
  className,
}: ScrewGaugeSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startGap: number; hitClamped: boolean } | null>(
    null,
  );

  const spec = SLOT_SPECS[slotId];
  const spindleFaceX = ANVIL_X + gapMm * PX_PER_MM;
  const thimbleEdgeX = Math.max(24, SLEEVE_X0 + scaleReading.totalMm * PX_PER_MM);
  const ratchetX = thimbleEdgeX + THIMBLE_W - 6;
  const rotDeg = (scaleReading.csr / CSD_COUNT) * 360;
  const dialCx = thimbleEdgeX + 86;
  const dialCy = AXIS_Y;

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
      startGap: gapMm,
      hitClamped: false,
    };
  };

  const handlePointerMove = (event: PointerEvent<SVGGElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const currentX = clientToSvgX(event.clientX);
    const deltaMm = (currentX - active.startX) / PX_PER_MM;
    const requested = active.startGap + deltaMm;
    const clamped = clampSpindleGap(requested, targetMm);
    if (requested < targetMm - 0.02 && clamped === targetMm && !active.hitClamped) {
      active.hitClamped = true;
      onSpindleClampHit?.();
    } else if (requested > targetMm + 0.05) {
      active.hitClamped = false;
    }
    onDragGapMm(clamped);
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

  const objWidthPx = Math.max(0, targetMm * PX_PER_MM);
  const spindleRodWidth = Math.max(6, SLEEVE_X0 + 8 - spindleFaceX);

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className={className}
      role="img"
      aria-label={'Screw gauge measuring ' + spec.dimensionLabel}
      data-screw-svg="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* Hard comic shadow under the C-frame */}
      <path
        d={FRAME_PATH}
        transform="translate(5 5)"
        fill="none"
        stroke={T.ink}
        strokeWidth={38}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Fixed C-frame tube */}
      <path
        d={FRAME_PATH}
        fill="none"
        stroke={T.ink}
        strokeWidth={38}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={FRAME_PATH}
        fill="none"
        stroke={T.metalChampagne}
        strokeWidth={29}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={FRAME_PATH}
        fill="none"
        stroke={T.metalLight}
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.85"
      />

      {/* Fixed anvil block */}
      <rect
        x={94}
        y={118}
        width={32}
        height={100}
        rx={10}
        fill={T.metalChampagne}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <rect x={100} y={126} width={8} height={34} rx={4} fill={T.metalLight} />
      <rect x={120} y={124} width={6} height={88} rx={3} fill={T.metalSand} />

      {/* Gripped specimen clamped against the anvil face */}
      {spec.objectKind === 'wire' && targetMm > 0 ? (
        <g data-object="wire">
          <rect
            x={ANVIL_X}
            y={AXIS_Y - 24}
            width={objWidthPx}
            height={48}
            rx={Math.min(12, objWidthPx / 2)}
            fill={T.coralDeep}
            stroke={T.ink}
            strokeWidth={T.outerStroke}
          />
          <rect
            x={ANVIL_X + 3}
            y={AXIS_Y - 16}
            width={Math.max(0, objWidthPx - 6)}
            height={10}
            rx={4}
            fill={T.coral}
            opacity="0.92"
          />
        </g>
      ) : null}

      {spec.objectKind === 'plate' && targetMm > 0 ? (
        <g data-object="plate">
          <rect
            x={ANVIL_X}
            y={AXIS_Y - 54}
            width={objWidthPx}
            height={108}
            rx={8}
            fill={T.glassTint}
            stroke={T.ink}
            strokeWidth={T.outerStroke}
          />
          <rect
            x={ANVIL_X + 4}
            y={AXIS_Y - 46}
            width={Math.max(2, objWidthPx - 8)}
            height={12}
            rx={4}
            fill={T.glassShine}
            opacity="0.85"
          />
          <line
            x1={ANVIL_X + objWidthPx - 5}
            y1={AXIS_Y - 40}
            x2={ANVIL_X + objWidthPx - 5}
            y2={AXIS_Y + 40}
            stroke={T.glassEdge}
            strokeWidth={3}
            strokeLinecap="round"
          />
        </g>
      ) : null}

      {/* Sliding spindle rod (spindle face on the left, enters the sleeve on the right) */}
      <rect
        x={spindleFaceX}
        y={AXIS_Y - 19}
        width={spindleRodWidth}
        height={38}
        rx={7}
        fill={T.metalLight}
        stroke={T.ink}
        strokeWidth={T.outerStroke - 0.5}
      />
      <line
        x1={spindleFaceX + 8}
        y1={AXIS_Y - 10}
        x2={Math.max(spindleFaceX + 10, SLEEVE_X0 - 4)}
        y2={AXIS_Y - 10}
        stroke={T.metalLight}
        strokeWidth={4}
        strokeLinecap="round"
        opacity="0.9"
      />
      <rect
        x={spindleFaceX}
        y={AXIS_Y - 24}
        width={9}
        height={48}
        rx={3}
        fill={T.metalSand}
        stroke={T.ink}
        strokeWidth={T.outerStroke - 1}
      />

      {/* Fixed sleeve carrying the pitch scale (mm above, half-mm below the reference line) */}
      {/* Sleeve fill extends 10px past each scale end so the 0 and 10 numerals sit fully on champagne. */}
      <rect
        x={SLEEVE_X0 - 10}
        y={124}
        width={SCALE_LEN + 20}
        height={88}
        rx={10}
        fill={T.metalChampagne}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <rect x={SLEEVE_X0 + 5} y={129} width={SCALE_LEN - 10} height={8} rx={4} fill={T.metalLight} />
      <rect x={SLEEVE_X0 + 5} y={200} width={SCALE_LEN - 10} height={7} rx={3} fill={T.metalSand} opacity="0.85" />

      {/* Reference line (the sleeve datum the circular scale is read against) */}
      <line
        x1={SLEEVE_X0}
        y1={AXIS_Y}
        x2={SLEEVE_END_X}
        y2={AXIS_Y}
        stroke={T.ink}
        strokeWidth={2.6}
        strokeLinecap="round"
      />

      {/* Integer millimetre marks above the reference line */}
      <ScaleTicks
        min={0}
        max={MAX_OPEN_MM}
        majorStep={1}
        minorStep={1}
        orientation="horizontal"
        length={SCALE_LEN}
        x={SLEEVE_X0}
        y={AXIS_Y}
        side="up"
        majorTickLength={17}
        minorTickLength={17}
        majorStrokeWidth={2.2}
        minorStrokeWidth={2.2}
        showBaseLine={false}
        color={T.ink}
        labelSize={10}
        labelGap={4}
      />

      {/* Half-millimetre marks below the reference line */}
      <ScaleTicks
        min={0}
        max={MAX_OPEN_MM}
        majorStep={1}
        minorStep={0.5}
        orientation="horizontal"
        length={SCALE_LEN}
        x={SLEEVE_X0}
        y={AXIS_Y}
        side="down"
        majorTickLength={5}
        minorTickLength={11}
        majorStrokeWidth={1.8}
        minorStrokeWidth={2}
        showBaseLine={false}
        showLabels={false}
        color={T.ink}
      />

      {/* Draggable thimble drum + circular scale dial + ratchet */}
      <g
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="cursor-ew-resize"
        style={{ touchAction: 'none' }}
        data-screw-thimble="true"
      >
        {/* Hard comic shadow */}
        <rect
          x={thimbleEdgeX + 5}
          y={117}
          width={THIMBLE_W}
          height={112}
          rx={16}
          fill={T.ink}
        />

        {/* Thimble body */}
        <rect
          x={thimbleEdgeX}
          y={112}
          width={THIMBLE_W}
          height={112}
          rx={16}
          fill={T.metalLight}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />

        {/* Cream circular-scale face panel */}
        <rect
          x={thimbleEdgeX + 8}
          y={120}
          width={THIMBLE_W - 16}
          height={96}
          rx={11}
          fill={T.cream}
          stroke={T.ink}
          strokeWidth={T.innerStroke}
        />

        {/* Measurement edge bevel */}
        <rect
          x={thimbleEdgeX}
          y={112}
          width={10}
          height={112}
          rx={5}
          fill={T.metalChampagne}
          stroke={T.ink}
          strokeWidth={T.innerStroke + 0.5}
        />

        {/* Grip grooves on the right half of the drum */}
        {Array.from({ length: 5 }, (_, i) => (
          <line
            key={'grip-' + i}
            x1={thimbleEdgeX + 164 + i * 18}
            y1={130}
            x2={thimbleEdgeX + 164 + i * 18}
            y2={206}
            stroke={T.metalShade}
            strokeWidth={4}
            strokeLinecap="round"
          />
        ))}

        {/* Rotating circular scale dial (50 ink divisions + 0 / 25 / 50 labels) */}
        <g transform={`rotate(${rotDeg} ${dialCx} ${dialCy})`} data-thimble-dial="true">
          <circle cx={dialCx} cy={dialCy} r={36} fill={T.metalLight} stroke={T.ink} strokeWidth={T.innerStroke + 1} />
          <circle cx={dialCx} cy={dialCy} r={7} fill={T.brass} stroke={T.ink} strokeWidth={T.innerStroke} />
          {Array.from({ length: CSD_COUNT }, (_, k) => {
            const angle = ((-90 + (k * 360) / CSD_COUNT) * Math.PI) / 180;
            const isMajor = k % 5 === 0;
            const r1 = isMajor ? 24 : 27;
            return (
              <line
                key={'csd-' + k}
                x1={dialCx + Math.cos(angle) * r1}
                y1={dialCy + Math.sin(angle) * r1}
                x2={dialCx + Math.cos(angle) * 34}
                y2={dialCy + Math.sin(angle) * 34}
                stroke={T.ink}
                strokeWidth={isMajor ? 2 : 1.2}
                strokeLinecap="round"
              />
            );
          })}
          <text
            x={dialCx + Math.cos(((-90 - 24) * Math.PI) / 180) * 18.5}
            y={dialCy + Math.sin(((-90 - 24) * Math.PI) / 180) * 18.5}
            textAnchor="middle"
            dominantBaseline="central"
            fill={T.ink}
            fontSize="11"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            0
          </text>
          <text
            x={dialCx + Math.cos(((-90 + 24) * Math.PI) / 180) * 18.5}
            y={dialCy + Math.sin(((-90 + 24) * Math.PI) / 180) * 18.5}
            textAnchor="middle"
            dominantBaseline="central"
            fill={T.ink}
            fontSize="11"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            50
          </text>
          <text
            x={dialCx}
            y={dialCy + 17}
            textAnchor="middle"
            dominantBaseline="central"
            fill={T.ink}
            fontSize="11"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            25
          </text>
        </g>

        {/* Ratchet stop knob */}
        <rect
          x={ratchetX + 4}
          y={AXIS_Y - 30}
          width={RATCHET_W}
          height={68}
          rx={14}
          fill={T.ink}
        />
        <rect
          x={ratchetX}
          y={AXIS_Y - 34}
          width={RATCHET_W}
          height={68}
          rx={14}
          fill={T.metalSand}
          stroke={T.ink}
          strokeWidth={T.outerStroke - 0.5}
        />
        {Array.from({ length: 3 }, (_, i) => (
          <line
            key={'knurl-' + i}
            x1={ratchetX + 13 + i * 11}
            y1={AXIS_Y - 23}
            x2={ratchetX + 13 + i * 11}
            y2={AXIS_Y + 23}
            stroke={T.ink}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        ))}
      </g>

      {/* Callout tags (auto-hidden in Exam Test by CalloutTag) */}
      <CalloutTag
        x={Math.min(VIEW_W - 70, Math.max(110, ratchetX + RATCHET_W / 2 - 30))}
        y={62}
        label="Ratchet stop"
        targetX={ratchetX + RATCHET_W / 2}
        targetY={AXIS_Y - 36}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={SLEEVE_X0 + 104}
        y={62}
        label="Reference line"
        targetX={SLEEVE_X0 + 44}
        targetY={AXIS_Y - 2}
        tone="cream"
        examMode={examMode}
      />
    </svg>
  );
}
