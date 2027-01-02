import { useRef, type PointerEvent } from 'react';
import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { ScaleTicks } from '@/apparatus/shared/ScaleTicks';
import { positionToValue } from '@/apparatus/shared/scaleMath';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { OB_RAIL_CM, OB_STEP_CM } from './engine';
import type { OpticalBenchElementGlyph, OpticalBenchVariant } from './opticalBenchPresets';

export interface OpticalBenchSvgProps {
  benchVariant: OpticalBenchVariant;
  elementVariant: OpticalBenchElementGlyph;
  /** Element stand position on the rail (cm): 70.0 lens variants, 140.0 mirror. */
  standCm: number;
  /** Object needle clamp position on the rail (cm). */
  objectCm: number;
  /** Image needle clamp position on the rail (cm). */
  imageCm: number;
  /** Eye-level angle in degrees (-20..+20) for the eye glyph. */
  eyeDeg: number;
  examMode: boolean;
  /** Watch How walkthrough: controls are locked while the demo plays. */
  disabled?: boolean;
  /** Examiner badge strings (f1 / R) — visible in ALL modes. */
  badges: readonly string[];
  /** Stand badge text passed as an aria hint (the DOM badge lives in the bench card). */
  standLabel: string;
  onObjectChange?: (cm: number) => void;
  onImageChange?: (cm: number) => void;
  className?: string;
}

const VIEW_W = 760;
const VIEW_H = 470;
const RAIL_X0 = 72;
const RAIL_X1 = 712;
const RAIL_TRACK = RAIL_X1 - RAIL_X0;
const RAIL_Y = 356;
const RAIL_TOP = RAIL_Y - 10;
const AXIS_Y = 190;
const BOARD_L = 8;
const BOARD_R = VIEW_W - 8;
const LIQUID_GOLD = '#FFD83B';
const LIQUID_SHINE = '#FFE89E';

function xOfCm(cm: number): number {
  const ratio = Math.min(1, Math.max(0, cm / OB_RAIL_CM));
  return RAIL_X0 + ratio * RAIL_TRACK;
}

function clampBadgeCenter(centerX: number, width: number): number {
  const half = width / 2;
  return Math.min(BOARD_R - 10 - half, Math.max(BOARD_L + 10 + half, centerX));
}

function badgeWidth(text: string): number {
  return Math.max(56, Math.round(text.length * 7.2 + 24));
}

/** Mango pill badge with hard comic shadow (zero-blue warm palette). */
function SvgBadge({
  x,
  y,
  text,
  fill = T.mango,
}: {
  x: number;
  y: number;
  text: string;
  fill?: string;
}) {
  const width = badgeWidth(text);
  const cx = clampBadgeCenter(x, width);
  const left = cx - width / 2;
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
        fill={fill}
        stroke={T.ink}
        strokeWidth={2}
      />
      <text
        x={cx}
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

/** Small warm readout pill (cream face, ink text) used for position readouts. */
function ReadoutPill({ x, y, text }: { x: number; y: number; text: string }) {
  const width = Math.max(58, Math.round(text.length * 7.4 + 20));
  const cx = clampBadgeCenter(x, width);
  const left = cx - width / 2;
  const top = y - 12;
  return (
    <g aria-hidden="true">
      <rect x={left} y={top + 2} width={width} height={24} rx={12} fill={T.ink} opacity="0.9" />
      <rect
        x={left}
        y={top}
        width={width}
        height={24}
        rx={12}
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={2}
      />
      <text
        x={cx}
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

function Board() {
  return (
    <>
      <rect x={BOARD_L + 5} y={BOARD_L + 5} width={VIEW_W - 16} height={VIEW_H - 16} rx={16} fill={T.ink} />
      <rect
        x={BOARD_L}
        y={BOARD_L}
        width={VIEW_W - 16}
        height={VIEW_H - 16}
        rx={16}
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
    </>
  );
}

/** Wooden 150 cm bench rail with its printed scale (major 10 cm, minor 1 cm). */
function RailChrome() {
  return (
    <>
      {/* Rail feet */}
      <path
        d={`M ${RAIL_X0 - 6} ${RAIL_Y + 10} L ${RAIL_X0 + 16} ${RAIL_Y + 10} L ${RAIL_X0 + 26} ${RAIL_Y + 34} L ${RAIL_X0 - 16} ${RAIL_Y + 34} Z`}
        fill={T.metalSand}
        stroke={T.ink}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <path
        d={`M ${RAIL_X1 - 16} ${RAIL_Y + 10} L ${RAIL_X1 + 6} ${RAIL_Y + 10} L ${RAIL_X1 + 16} ${RAIL_Y + 34} L ${RAIL_X1 - 26} ${RAIL_Y + 34} Z`}
        fill={T.metalSand}
        stroke={T.ink}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      {/* Hard comic shadow under the rail bar */}
      <rect
        x={RAIL_X0 - 14 + 4}
        y={RAIL_TOP + 4}
        width={RAIL_TRACK + 28}
        height={24}
        rx={9}
        fill={T.ink}
      />
      <rect
        x={RAIL_X0 - 14}
        y={RAIL_TOP}
        width={RAIL_TRACK + 28}
        height={24}
        rx={9}
        fill={T.metalChampagne}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />
      <line
        x1={RAIL_X0}
        y1={RAIL_TOP + 6}
        x2={RAIL_X1}
        y2={RAIL_TOP + 6}
        stroke={T.ink}
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity="0.35"
      />
      <g id="ob-rail-scale">
        <ScaleTicks
          min={0}
          max={OB_RAIL_CM}
          majorStep={10}
          minorStep={1}
          length={RAIL_TRACK}
          x={RAIL_X0}
          y={RAIL_TOP + 24}
          orientation="horizontal"
          side="down"
          majorTickLength={10}
          minorTickLength={5}
          labelSize={12}
          labelGap={3}
          color={T.ink}
          minorStrokeWidth={1.3}
          majorStrokeWidth={2.3}
        />
        <text
          x={RAIL_X1 + 20}
          y={RAIL_TOP + 38}
          textAnchor="start"
          fill={T.ink}
          fontSize="13"
          fontWeight="700"
          style={{ fontFamily: T.displayFont }}
        >
          cm
        </text>
      </g>
    </>
  );
}

/** Small optical-axis hairline with inward arrow ticks. */
function OpticalAxis() {
  return (
    <g aria-hidden="true">
      <line
        x1={RAIL_X0}
        y1={AXIS_Y}
        x2={RAIL_X1}
        y2={AXIS_Y}
        stroke={T.metalDeep}
        strokeWidth={1.6}
        strokeDasharray="10 8"
        strokeLinecap="round"
        opacity="0.55"
      />
      <text
        x={RAIL_X0 - 6}
        y={AXIS_Y - 14}
        textAnchor="end"
        fill={T.ink}
        fontSize="12"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        axis
      </text>
    </g>
  );
}

/** Needle stand glyph: rail clamp + pillar + horizontal needle tip at the optical axis. */
function NeedleGlyph({
  x,
  direction,
  clampFill,
  marker,
}: {
  x: number;
  direction: 1 | -1;
  clampFill: string;
  marker: string;
}) {
  const tipX = x + direction * 40;
  const bladeBase = x + direction * 6;
  return (
    <>
      {/* pillar */}
      <rect
        x={x - 4.5}
        y={AXIS_Y - 4}
        width={9}
        height={RAIL_TOP - (AXIS_Y - 4)}
        rx={3}
        fill={T.metalSand}
        stroke={T.ink}
        strokeWidth={2.6}
      />
      {/* cross clamp at the axis */}
      <rect
        x={x - 9}
        y={AXIS_Y - 9}
        width={18}
        height={18}
        rx={5}
        fill={T.metalChampagne}
        stroke={T.ink}
        strokeWidth={2.6}
      />
      {/* needle blade + tip */}
      <line
        x1={bladeBase}
        y1={AXIS_Y}
        x2={tipX - direction * 8}
        y2={AXIS_Y}
        stroke={T.ink}
        strokeWidth={4.2}
        strokeLinecap="round"
      />
      <path
        d={
          'M ' +
          tipX +
          ' ' +
          AXIS_Y +
          ' L ' +
          (tipX - direction * 12) +
          ' ' +
          (AXIS_Y - 6) +
          ' L ' +
          (tipX - direction * 12) +
          ' ' +
          (AXIS_Y + 6) +
          ' Z'
        }
        fill={marker}
        stroke={T.ink}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      {/* rail clamp */}
      <rect
        x={x - 20}
        y={RAIL_TOP - 16}
        width={40}
        height={22}
        rx={7}
        fill={clampFill}
        stroke={T.ink}
        strokeWidth={3}
      />
      <circle cx={x} cy={RAIL_TOP - 5} r={3.6} fill={T.ink} />
    </>
  );
}

/** Continuous-line eye glyph: pupil slides with the eye-level angle. */
function EyeGlyph({ x, eyeDeg }: { x: number; eyeDeg: number }) {
  const px = x + Math.max(-5, Math.min(5, (eyeDeg / 20) * 5));
  const y = 126;
  return (
    <g aria-hidden="true">
      <line
        x1={x}
        y1={y + 10}
        x2={x}
        y2={AXIS_Y - 12}
        stroke={T.metalDeep}
        strokeWidth={1.6}
        strokeDasharray="5 5"
      />
      <ellipse cx={x} cy={y} rx={17} ry={10} fill={T.cream} stroke={T.ink} strokeWidth={3.2} />
      <circle cx={px} cy={y} r={4.6} fill={T.ink} />
      <circle cx={px - 1.4} cy={y - 1.4} r={1.4} fill={T.cream} />
    </g>
  );
}

/** Mounted-element stand glyphs: convex lens / concave mirror / lens pair / liquid stack. */
function ElementGlyph({ variant, x }: { variant: OpticalBenchElementGlyph; x: number }) {
  const stemTop =
    variant === 'mirror' ? 238 : variant === 'liquid-stack' ? 262 : variant === 'lens-pair' ? 232 : 232;
  return (
    <g id="ob-element-stand">
      {/* stand pillar + rail clamp */}
      <rect
        x={x - 4.5}
        y={stemTop}
        width={9}
        height={RAIL_TOP - 12 - stemTop}
        rx={3}
        fill={T.metalSand}
        stroke={T.ink}
        strokeWidth={2.6}
      />
      <rect
        x={x - 24}
        y={RAIL_TOP - 16}
        width={48}
        height={22}
        rx={7}
        fill={T.brass}
        stroke={T.ink}
        strokeWidth={3}
      />
      <circle cx={x} cy={RAIL_TOP - 5} r={3.6} fill={T.ink} />

      {variant === 'lens' ? (
        <g>
          <ellipse
            cx={x}
            cy={AXIS_Y}
            rx={13}
            ry={46}
            fill={T.glassTint}
            stroke={T.ink}
            strokeWidth={T.outerStroke}
          />
          <path
            d={`M ${x - 5} ${AXIS_Y - 32} Q ${x - 9} ${AXIS_Y} ${x - 5} ${AXIS_Y + 32}`}
            fill="none"
            stroke={T.glassEdge}
            strokeWidth={2.4}
            strokeLinecap="round"
          />
          <line
            x1={x + 5}
            y1={AXIS_Y - 26}
            x2={x + 5}
            y2={AXIS_Y - 6}
            stroke={T.glassShine}
            strokeWidth={2.6}
            strokeLinecap="round"
          />
          <rect
            x={x - 7}
            y={AXIS_Y + 42}
            width={14}
            height={8}
            rx={3}
            fill={T.brass}
            stroke={T.ink}
            strokeWidth={2.2}
          />
        </g>
      ) : null}

      {variant === 'mirror' ? (
        <g>
          {/* concave mirror curve facing LEFT (towards the needles) */}
          <path
            d={`M ${x} ${AXIS_Y - 48} Q ${x - 26} ${AXIS_Y} ${x} ${AXIS_Y + 48} Q ${x - 9} ${AXIS_Y} ${x} ${AXIS_Y - 48} Z`}
            fill={T.glassTint}
            stroke={T.ink}
            strokeWidth={T.outerStroke}
            strokeLinejoin="round"
          />
          {/* silvered back hatch */}
          {[-34, -17, 0, 17, 34].map((dy) => (
            <line
              key={dy}
              x1={x - 3}
              y1={AXIS_Y + dy}
              x2={x + 8}
              y2={AXIS_Y + dy + 9}
              stroke={T.ink}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          ))}
          <rect
            x={x - 5}
            y={AXIS_Y + 46}
            width={22}
            height={8}
            rx={3}
            fill={T.brass}
            stroke={T.ink}
            strokeWidth={2.2}
          />
        </g>
      ) : null}

      {variant === 'lens-pair' ? (
        <g>
          {/* convex lens */}
          <ellipse
            cx={x - 4}
            cy={AXIS_Y}
            rx={11}
            ry={44}
            fill={T.glassTint}
            stroke={T.ink}
            strokeWidth={3.6}
          />
          {/* concave lens pressed in full contact */}
          <path
            d={
              'M ' +
              (x + 3) +
              ' ' +
              (AXIS_Y - 40) +
              ' L ' +
              (x + 21) +
              ' ' +
              (AXIS_Y - 40) +
              ' Q ' +
              (x + 10) +
              ' ' +
              AXIS_Y +
              ' ' +
              (x + 21) +
              ' ' +
              (AXIS_Y + 40) +
              ' L ' +
              (x + 3) +
              ' ' +
              (AXIS_Y + 40) +
              ' Q ' +
              (x + 14) +
              ' ' +
              AXIS_Y +
              ' ' +
              (x + 3) +
              ' ' +
              (AXIS_Y - 40) +
              ' Z'
            }
            fill={T.cream}
            stroke={T.ink}
            strokeWidth={3.4}
            strokeLinejoin="round"
          />
          {/* contact clamp */}
          <rect
            x={x - 10}
            y={AXIS_Y + 42}
            width={38}
            height={9}
            rx={4}
            fill={T.brass}
            stroke={T.ink}
            strokeWidth={2.2}
          />
        </g>
      ) : null}

      {variant === 'liquid-stack' ? (
        <g>
          {/* flat plane mirror base */}
          <rect x={x - 60 + 3} y={264 + 3} width={120} height={13} rx={5} fill={T.ink} />
          <rect
            x={x - 60}
            y={264}
            width={120}
            height={13}
            rx={5}
            fill={T.metalSand}
            stroke={T.ink}
            strokeWidth={3.2}
          />
          {[-42, -21, 0, 21, 42].map((dx) => (
            <line
              key={dx}
              x1={x + dx}
              y1={278}
              x2={x + dx + 7}
              y2={286}
              stroke={T.ink}
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          ))}
          {/* liquid film: thin at the centre, thick at the edges (plano-concave) */}
          <path
            d={
              'M ' +
              (x - 44) +
              ' 264 L ' +
              (x - 44) +
              ' ' +
              (AXIS_Y + 22) +
              ' Q ' +
              x +
              ' ' +
              (AXIS_Y + 64) +
              ' ' +
              (x + 44) +
              ' ' +
              (AXIS_Y + 22) +
              ' L ' +
              (x + 44) +
              ' 264 Z'
            }
            fill={LIQUID_GOLD}
            stroke={T.ink}
            strokeWidth={2.8}
            strokeLinejoin="round"
          />
          <path
            d={`M ${x - 24} 258 Q ${x} 270 ${x + 24} 258`}
            fill="none"
            stroke={LIQUID_SHINE}
            strokeWidth={2.6}
            strokeLinecap="round"
          />
          {/* convex lens sitting on the liquid */}
          <ellipse
            cx={x}
            cy={AXIS_Y}
            rx={12}
            ry={40}
            fill={T.glassTint}
            stroke={T.ink}
            strokeWidth={T.outerStroke}
          />
          <path
            d={`M ${x - 5} ${AXIS_Y - 26} Q ${x - 8} ${AXIS_Y} ${x - 5} ${AXIS_Y + 26}`}
            fill="none"
            stroke={T.glassEdge}
            strokeWidth={2.4}
            strokeLinecap="round"
          />
        </g>
      ) : null}
    </g>
  );
}

/**
 * Clean-room procedural 2D SVG optical bench (zero blue, zero external assets):
 * 150 cm printed rail, mounted element stand, two draggable needle stands, eye-level glyph,
 * examiner badges (all modes) and guided-only callouts.
 */
export function OpticalBenchSvg({
  benchVariant,
  elementVariant,
  standCm,
  objectCm,
  imageCm,
  eyeDeg,
  examMode,
  disabled = false,
  badges,
  standLabel,
  onObjectChange,
  onImageChange,
  className,
}: OpticalBenchSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ pointerId: number; target: 'object' | 'image' } | null>(null);
  const isMirror = benchVariant === 'mirror';
  const stand = Math.min(OB_RAIL_CM, Math.max(0, standCm));
  const objectPos = Math.min(stand, Math.max(0, objectCm));
  const imageMin = isMirror ? 0 : stand;
  const imageMax = isMirror ? 140 : OB_RAIL_CM;
  const imagePos = Math.min(imageMax, Math.max(imageMin, imageCm));

  const xStand = xOfCm(stand);
  const xObj = xOfCm(objectPos);
  const xImg = xOfCm(imagePos);
  const objectDir: 1 | -1 = 1;
  const imageDir: 1 | -1 = isMirror ? 1 : -1;
  const eyeX = Math.min(722, Math.max(84, xImg + 30));

  const emitAt = (clientX: number, target: 'object' | 'image') => {
    if (disabled) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * VIEW_W;
    const cm = positionToValue(svgX - RAIL_X0, RAIL_TRACK, 0, OB_RAIL_CM, OB_STEP_CM);
    if (target === 'object') onObjectChange?.(cm);
    else onImageChange?.(cm);
  };

  const handleNeedleDown = (target: 'object' | 'image', event: PointerEvent<SVGRectElement>) => {
    if (disabled) return;
    if (target === 'object' && !onObjectChange) return;
    if (target === 'image' && !onImageChange) return;
    dragRef.current = { pointerId: event.pointerId, target };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* ignore if capture is unavailable */
    }
    emitAt(event.clientX, target);
  };

  const handlePointerMove = (event: PointerEvent<SVGRectElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    emitAt(event.clientX, drag.target);
  };

  const handlePointerUp = (event: PointerEvent<SVGRectElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore if already released */
    }
    dragRef.current = null;
  };

  const dragStyle = {
    touchAction: 'none' as const,
    cursor: disabled ? ('default' as const) : ('ew-resize' as const),
    pointerEvents: disabled ? ('none' as const) : undefined,
  };

  const standCallout =
    standLabel.length > 0
      ? standLabel
      : (isMirror ? 'Mirror stand · ' : 'Lens stand · ') + stand.toFixed(1) + ' cm';

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={
        isMirror
          ? 'Optical bench with a 150 centimetre rail, a concave mirror stand at ' +
            stand.toFixed(1) +
            ' centimetres and two needles in front of the mirror'
          : 'Optical bench with a 150 centimetre rail, a mounted lens stand at ' +
            stand.toFixed(1) +
            ' centimetres, an object needle and an image needle'
      }
      className={className}
      data-ob-bench-svg="true"
      data-element-glyph={elementVariant}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      <Board />
      <OpticalAxis />
      <RailChrome />

      {/* Mounted element stand */}
      <ElementGlyph variant={elementVariant} x={xStand} />

      {/* Examiner-supplied badges (visible in ALL modes) */}
      <g id="ob-supply-badges">
        {badges.map((badge, index) => (
          <SvgBadge key={badge} x={xStand} y={92 - index * 26} text={badge} />
        ))}
      </g>

      {/* Eye glyph above the image needle */}
      <EyeGlyph x={eyeX} eyeDeg={eyeDeg} />

      {/* Needle stands: object needle (left) + image needle */}
      <g id="ob-object-needle">
        <NeedleGlyph x={xObj} direction={objectDir} clampFill={T.accent} marker={T.accentDeep} />
        <ReadoutPill x={xObj} y={RAIL_TOP - 34} text={objectPos.toFixed(1) + ' cm'} />
        <rect
          x={xObj - 24}
          y={AXIS_Y - 22}
          width={48}
          height={RAIL_TOP - AXIS_Y + 46}
          fill="transparent"
          aria-hidden="true"
          data-ob-needle-drag="object"
          onPointerDown={(event) => handleNeedleDown('object', event)}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={dragStyle}
        />
      </g>
      <g id="ob-image-needle">
        <NeedleGlyph x={xImg} direction={imageDir} clampFill={T.mango} marker={T.accentDeep} />
        <ReadoutPill x={xImg} y={RAIL_TOP - 58} text={imagePos.toFixed(1) + ' cm'} />
        <rect
          x={xImg - 24}
          y={AXIS_Y - 22}
          width={48}
          height={RAIL_TOP - AXIS_Y + 46}
          fill="transparent"
          aria-hidden="true"
          data-ob-needle-drag="image"
          onPointerDown={(event) => handleNeedleDown('image', event)}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={dragStyle}
        />
      </g>

      {/* Guided-only callouts (CalloutTag hides itself in Exam Test) */}
      <CalloutTag
        x={108}
        y={40}
        label="Object needle"
        targetX={xObj}
        targetY={AXIS_Y - 14}
        tone="cream"
        examMode={examMode}
      />
      {standLabel.length === 0 ? (
        <CalloutTag
          x={xStand}
          y={40}
          label={standCallout}
          targetX={xStand}
          targetY={AXIS_Y - 56}
          tone="mango"
          examMode={examMode}
        />
      ) : null}
      <CalloutTag
        x={652}
        y={40}
        label="Image needle"
        targetX={xImg}
        targetY={AXIS_Y - 14}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={150}
        y={128}
        label="No parallax view"
        targetX={eyeX}
        targetY={126}
        tone="accent"
        examMode={examMode}
      />
    </svg>
  );
}
