import { useRef, type PointerEvent } from 'react';
import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { ScaleTicks } from '@/apparatus/shared/ScaleTicks';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import {
  CSD_COUNT,
  SLOT_SPECS,
  clampSpindleGap,
  type DecomposedMmReading,
  type SpherometerSlotId,
} from './engine';

export interface SpherometerSvgProps {
  slotId: SpherometerSlotId;
  /** Current screw descent (mm). Stops hard at targetMm. */
  gapMm: number;
  /** True target for this slot: 0 for plane-ref, plate thickness or depression h. */
  targetMm: number;
  /** Scale reading including zero error + parallax shift. Drives the disc rotation. */
  scaleReading: DecomposedMmReading;
  /** Hide callout tags and collision hints strictly during Exam Test. */
  examMode: boolean;
  onDragGapMm: (nextGapMm: number) => void;
  onSpindleClampHit?: () => void;
  className?: string;
}

const VIEW_W = 640;
const VIEW_H = 460;
const CX = 320;
const BENCH_Y = 360;
/** Exaggerated visual scale so plate thickness and depression h read clearly. */
const PX_PER_MM = 12;
const DISC_CY = 92;
const DISC_R = 48;
const SCALE_Y0 = 204;
const SCALE_PX_PER_MM = 14;
const SCALE_MAX_MM = 8;

const CURVE_HALF_CHORD = 210;

/** Surface lift of the convex dome at horizontal offset dx from the centre. */
function domeLift(crownH: number, dx: number): number {
  if (crownH <= 0) return 0;
  const a = CURVE_HALF_CHORD;
  const r = (a * a + crownH * crownH) / (2 * crownH);
  const inner = r * r - dx * dx;
  if (inner <= 0) return 0;
  return Math.sqrt(inner) - (r - crownH);
}

/**
 * Pure procedural 2D SVG spherometer in chunky cartoon style (zero blue).
 * Vertical scene: three brass legs resting on a plane glass sheet, central micrometer screw
 * passing through a chunky head, vertical pitch scale, rotating 100-division circular disc
 * (0 / 50 / 100 labels) and a bench surface that swaps between plane glass, a glass plate
 * slab and a convex lens dome. The disc is pointer-draggable and hard-stops on the specimen.
 */
export function SpherometerSvg({
  slotId,
  gapMm,
  targetMm,
  scaleReading,
  examMode,
  onDragGapMm,
  onSpindleClampHit,
  className,
}: SpherometerSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ pointerId: number; startY: number; startGap: number; hitClamped: boolean } | null>(
    null,
  );

  const spec = SLOT_SPECS[slotId];
  const rotDeg = (scaleReading.csr / CSD_COUNT) * 360;

  const targetPx = spec.objectKind === 'plane' ? 0 : targetMm * PX_PER_MM;
  const crownH = spec.objectKind === 'curve' ? Math.max(8, targetPx) : 0;
  const domeR =
    crownH > 0 ? (CURVE_HALF_CHORD * CURVE_HALF_CHORD + crownH * crownH) / (2 * crownH) : 0;
  const footDx = 150;
  const footLift = spec.objectKind === 'curve' ? domeLift(crownH, footDx) : 0;
  const footY = BENCH_Y - footLift;

  const tipY = Math.max(140, Math.min(BENCH_Y, BENCH_Y - gapMm * PX_PER_MM));
  const rodHeight = Math.max(8, tipY - DISC_CY);

  const clampedPsr = Math.min(SCALE_MAX_MM, Math.max(0, scaleReading.psrMm));
  const psrPointerY = SCALE_Y0 + clampedPsr * SCALE_PX_PER_MM;

  const clientToSvgY = (clientY: number): number => {
    const svg = svgRef.current;
    if (!svg) return clientY;
    const rect = svg.getBoundingClientRect();
    if (rect.height <= 0) return clientY;
    return ((clientY - rect.top) / rect.height) * VIEW_H;
  };

  const handlePointerDown = (event: PointerEvent<SVGGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startY: clientToSvgY(event.clientY),
      startGap: gapMm,
      hitClamped: false,
    };
  };

  const handlePointerMove = (event: PointerEvent<SVGGElement>) => {
    const active = dragRef.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const currentY = clientToSvgY(event.clientY);
    const deltaMm = (currentY - active.startY) / PX_PER_MM;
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

  const labelRadius = 25;
  const labelTicks: readonly number[] = [0, 50];

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className={className}
      role="img"
      aria-label={'Spherometer on ' + spec.dimensionLabel}
      data-spherometer-svg="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* Hard comic shadow + plane glass sheet on the bench */}
      <rect x={66} y={365} width={512} height={24} rx={12} fill={T.ink} />
      <rect
        x={60}
        y={BENCH_Y}
        width={520}
        height={24}
        rx={12}
        fill={T.glassTint}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <rect x={72} y={BENCH_Y + 5} width={496} height={6} rx={3} fill={T.glassShine} opacity="0.85" />
      <line
        x1={72}
        y1={BENCH_Y + 15}
        x2={568}
        y2={BENCH_Y + 15}
        stroke={T.glassEdge}
        strokeWidth={3}
        strokeLinecap="round"
      />

      {/* Back leg (behind the central screw and specimen) */}
      <line
        x1={CX}
        y1={190}
        x2={CX}
        y2={BENCH_Y - 6}
        stroke={T.ink}
        strokeWidth={22}
        strokeLinecap="round"
      />
      <line
        x1={CX}
        y1={190}
        x2={CX}
        y2={BENCH_Y - 6}
        stroke={T.brass}
        strokeWidth={13}
        strokeLinecap="round"
      />
      <line
        x1={CX - 3}
        y1={198}
        x2={CX - 3}
        y2={BENCH_Y - 14}
        stroke={T.brassDeep}
        strokeWidth={3}
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Bench specimen: glass plate slab under the central screw */}
      {spec.objectKind === 'plate' && targetPx > 0 ? (
        <g data-object="plate">
          <rect
            x={CX + 4}
            y={BENCH_Y - targetPx + 5}
            width={156}
            height={targetPx}
            rx={9}
            fill={T.ink}
            opacity="0.28"
          />
          <rect
            x={CX - 78}
            y={BENCH_Y - targetPx}
            width={156}
            height={Math.max(14, targetPx)}
            rx={9}
            fill={T.glassTint}
            stroke={T.ink}
            strokeWidth={T.outerStroke}
          />
          <rect
            x={CX - 68}
            y={BENCH_Y - targetPx + 8}
            width={136}
            height={10}
            rx={5}
            fill={T.glassShine}
            opacity="0.85"
          />
          <line
            x1={CX + 56}
            y1={BENCH_Y - targetPx + 12}
            x2={CX + 56}
            y2={BENCH_Y - 12}
            stroke={T.glassEdge}
            strokeWidth={3}
            strokeLinecap="round"
          />
        </g>
      ) : null}

      {/* Bench specimen: convex lens dome under the spherometer */}
      {spec.objectKind === 'curve' && crownH > 0 ? (
        <g data-object="curve">
          <ellipse
            cx={CX + 6}
            cy={BENCH_Y - 4}
            rx={218}
            ry={10}
            fill={T.ink}
            opacity="0.25"
          />
          <path
            d={
              'M ' +
              (CX - CURVE_HALF_CHORD) +
              ' ' +
              BENCH_Y +
              ' A ' +
              domeR +
              ' ' +
              domeR +
              ' 0 0 1 ' +
              (CX + CURVE_HALF_CHORD) +
              ' ' +
              BENCH_Y +
              ' Z'
            }
            fill={T.glassTint}
            stroke={T.ink}
            strokeWidth={T.outerStroke}
            strokeLinejoin="round"
          />
          <ellipse
            cx={CX - 96}
            cy={BENCH_Y - crownH * 0.72}
            rx={38}
            ry={7}
            fill={T.glassShine}
            opacity="0.85"
            transform={'rotate(-24 ' + (CX - 96) + ' ' + (BENCH_Y - crownH * 0.72) + ')'}
          />
          <path
            d={
              'M ' +
              (CX - 150) +
              ' ' +
              (BENCH_Y - crownH * 0.2) +
              ' Q ' +
              CX +
              ' ' +
              (BENCH_Y - crownH * 1.1) +
              ' ' +
              (CX + 150) +
              ' ' +
              (BENCH_Y - crownH * 0.2)
            }
            fill="none"
            stroke={T.glassEdge}
            strokeWidth={3}
            strokeLinecap="round"
            opacity="0.65"
          />
        </g>
      ) : null}

      {/* Front-left brass leg */}
      <line
        x1={CX - 108}
        y1={192}
        x2={CX - footDx}
        y2={footY}
        stroke={T.ink}
        strokeWidth={22}
        strokeLinecap="round"
      />
      <line
        x1={CX - 108}
        y1={192}
        x2={CX - footDx}
        y2={footY}
        stroke={T.brass}
        strokeWidth={13}
        strokeLinecap="round"
      />
      <line
        x1={CX - 111}
        y1={200}
        x2={CX - footDx - 3}
        y2={footY - 8}
        stroke={T.brassDeep}
        strokeWidth={3}
        strokeLinecap="round"
        opacity="0.7"
      />
      <ellipse
        cx={CX - footDx}
        cy={footY}
        rx={16}
        ry={7}
        fill={T.brass}
        stroke={T.ink}
        strokeWidth={3}
      />

      {/* Front-right brass leg */}
      <line
        x1={CX + 108}
        y1={192}
        x2={CX + footDx}
        y2={footY}
        stroke={T.ink}
        strokeWidth={22}
        strokeLinecap="round"
      />
      <line
        x1={CX + 108}
        y1={192}
        x2={CX + footDx}
        y2={footY}
        stroke={T.brass}
        strokeWidth={13}
        strokeLinecap="round"
      />
      <line
        x1={CX + 105}
        y1={200}
        x2={CX + footDx - 3}
        y2={footY - 8}
        stroke={T.brassDeep}
        strokeWidth={3}
        strokeLinecap="round"
        opacity="0.7"
      />
      <ellipse
        cx={CX + footDx}
        cy={footY}
        rx={16}
        ry={7}
        fill={T.brass}
        stroke={T.ink}
        strokeWidth={3}
      />

      {/* Head plate holding the central screw */}
      <rect
        x={CX - 114}
        y={154}
        width={228}
        height={46}
        rx={16}
        fill={T.ink}
      />
      <rect
        x={CX - 110}
        y={150}
        width={220}
        height={46}
        rx={16}
        fill={T.metalChampagne}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <rect x={CX - 100} y={156} width={200} height={8} rx={4} fill={T.metalLight} />
      <rect x={CX - 100} y={178} width={200} height={7} rx={3} fill={T.metalSand} opacity="0.85" />

      {/* Central micrometer screw rod descending to the surface */}
      <rect
        x={CX - 8}
        y={DISC_CY}
        width={16}
        height={rodHeight}
        rx={6}
        fill={T.metalLight}
        stroke={T.ink}
        strokeWidth={T.outerStroke - 0.5}
      />
      <line
        x1={CX - 3}
        y1={DISC_CY + 12}
        x2={CX - 3}
        y2={Math.max(DISC_CY + 14, tipY - 14)}
        stroke={T.metalLight}
        strokeWidth={3}
        strokeLinecap="round"
        opacity="0.9"
      />
      {/* Screw tip cone touching the surface */}
      <path
        d={
          'M ' +
          (CX - 9) +
          ' ' +
          (tipY - 12) +
          ' L ' +
          CX +
          ' ' +
          tipY +
          ' L ' +
          (CX + 9) +
          ' ' +
          (tipY - 12) +
          ' Z'
        }
        fill={T.metalDeep}
        stroke={T.ink}
        strokeWidth={3}
        strokeLinejoin="round"
      />

      {/* Vertical pitch scale strip beside the screw */}
      <rect
        x={CX + 18}
        y={196}
        width={48}
        height={140}
        rx={8}
        fill={T.metalChampagne}
        stroke={T.ink}
        strokeWidth={T.outerStroke - 1}
      />
      <ScaleTicks
        min={0}
        max={SCALE_MAX_MM}
        majorStep={1}
        minorStep={0.5}
        orientation="vertical"
        length={(SCALE_MAX_MM - 1) * SCALE_PX_PER_MM + 14}
        x={CX + 26}
        y={SCALE_Y0}
        side="right"
        majorTickLength={10}
        minorTickLength={5}
        majorStrokeWidth={2}
        minorStrokeWidth={1.4}
        showBaseLine={false}
        color={T.ink}
        labelSize={11}
        labelGap={2}
      />
      {/* Orange PSR pointer on the pitch scale */}
      <path
        d={'M ' + (CX + 26) + ' ' + psrPointerY + ' l -8 -5 v 10 z'}
        fill={T.accentDeep}
      />

      {/* Draggable rotating circular disc (100 ink divisions + 0 / 50 / 100 labels) */}
      <g
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="cursor-ns-resize"
        style={{ touchAction: 'none' }}
        data-spherometer-disc="true"
      >
        <circle cx={CX + 5} cy={DISC_CY + 5} r={DISC_R} fill={T.ink} />
        <circle
          cx={CX}
          cy={DISC_CY}
          r={DISC_R}
          fill={T.cream}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        <circle cx={CX} cy={DISC_CY} r={42} fill={T.metalLight} opacity="0.6" />

        {Array.from({ length: CSD_COUNT }, (_, k) => {
          const angle = ((-90 + (k * 360) / CSD_COUNT + rotDeg) * Math.PI) / 180;
          const isMajor = k % 10 === 0;
          const r1 = isMajor ? 33 : 37;
          return (
            <line
              key={'disc-' + k}
              x1={CX + Math.cos(angle) * r1}
              y1={DISC_CY + Math.sin(angle) * r1}
              x2={CX + Math.cos(angle) * 46}
              y2={DISC_CY + Math.sin(angle) * 46}
              stroke={T.ink}
              strokeWidth={isMajor ? 2.2 : 1}
              strokeLinecap="round"
            />
          );
        })}

        {labelTicks.map((value) => {
          const angle = ((-90 + (value * 360) / CSD_COUNT + rotDeg) * Math.PI) / 180;
          return (
            <text
              key={'disc-label-' + value}
              x={CX + Math.cos(angle) * labelRadius}
              y={DISC_CY + Math.sin(angle) * labelRadius}
              textAnchor="middle"
              dominantBaseline="central"
              fill={T.ink}
              fontSize="11.5"
              fontWeight="700"
              style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
            >
              {value}
            </text>
          );
        })}

        {/* 100 label beside 0 at the top of the circular scale */}
        {(() => {
          const angle = ((-90 + rotDeg) * Math.PI) / 180;
          return (
            <text
              x={CX + Math.cos(angle) * 14}
              y={DISC_CY + Math.sin(angle) * 14}
              textAnchor="middle"
              dominantBaseline="central"
              fill={T.ink}
              fontSize="9.5"
              fontWeight="700"
              style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
            >
              100
            </text>
          );
        })()}

        {/* Central hub */}
        <circle cx={CX} cy={DISC_CY} r={9} fill={T.brass} stroke={T.ink} strokeWidth={3} />
      </g>

      {/* Callout tags (auto-hidden in Exam Test by CalloutTag) */}
      <CalloutTag
        x={500}
        y={64}
        label="Circular disc"
        targetX={CX + 38}
        targetY={DISC_CY - 16}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={545}
        y={252}
        label="Pitch scale"
        targetX={CX + 62}
        targetY={252}
        tone="cream"
        examMode={examMode}
      />
    </svg>
  );
}
