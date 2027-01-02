import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';
import { SPRING_REST_POINTER_CM, STOPWATCH_OSC_COUNT } from './engine';
import type { StopwatchPhase } from './oscillationCoachSteps';
import type { OscillationVariant } from './oscillationPresets';

export interface OscillationSvgProps {
  benchVariant: OscillationVariant;
  examMode: boolean;
  /** Eye level in degrees (-20..+20) — the sighting view only, never a truth value. */
  eyeDeg: number;
  /** Stopwatch display in seconds (elapsed while running, frozen value when frozen). */
  stopwatchDisplayS: number;
  stopwatchPhase: StopwatchPhase;
  /** Completed oscillation counter 0..10. */
  oscCount: number;
  /** Spring branch: dial load (g) and the apparent pointer reading on the scale (cm). */
  spring?: { loadG: number; apparentPointerCm: number };
  /** Pendulum branch: dial length L (cm), release angle (deg) and the apparent L reading (cm). */
  pendulum?: { lengthCm: number; amplitudeDeg: number; apparentLengthCm: number };
  className?: string;
}

const VIEW_W = 760;
const VIEW_H = 640;

/** Spring scale geometry: 14.00 cm .. 32.00 cm mapped top-to-bottom. */
const SP_SCALE_TOP = 190;
const SP_SCALE_MIN_CM = 14;
const SP_SCALE_MAX_CM = 32;
const SP_PX_PER_CM = 13;
const SP_COIL_X = 190;
const SP_COIL_TOP = 124;
const SP_SCALE_X = 300;
const SP_SCALE_W = 72;

/** Pendulum geometry. */
const PD_SUSP_X = 262;
const PD_SUSP_Y = 120;
const PD_PX_PER_CM = 3.3;
const PD_SCALE_X = 330;
const PD_SCALE_W = 64;
const PD_MIN_CM = 0;
const PD_MAX_CM = 130;
const PD_BOB_R = 17;
const DEG = Math.PI / 180;

const COIL = '#C27F0A';
const WOOD = '#C47A3D';
const WOOD_DEEP = '#8C5A2B';

function springPointerY(readingCm: number): number {
  const clamped = Math.min(SP_SCALE_MAX_CM, Math.max(SP_SCALE_MIN_CM, readingCm));
  return SP_SCALE_TOP + (clamped - SP_SCALE_MIN_CM) * SP_PX_PER_CM;
}

function springScaleY(cm: number): number {
  return SP_SCALE_TOP + (cm - SP_SCALE_MIN_CM) * SP_PX_PER_CM;
}

/** Procedural helical-spring coil from the anchor to the hanger plate. */
function springCoilPath(topY: number, bottomY: number): string {
  const height = Math.max(24, bottomY - topY);
  const loops = 12;
  const seg = height / loops;
  const halfW = 42;
  let d = 'M ' + SP_COIL_X + ' ' + topY;
  for (let index = 0; index < loops; index += 1) {
    const yA = topY + seg * index;
    const yB = yA + seg;
    const side = index % 2 === 0 ? -1 : 1;
    const bulgeX = SP_COIL_X + side * halfW;
    d +=
      ' C ' +
      bulgeX +
      ' ' +
      (yA + seg * 0.18).toFixed(1) +
      ', ' +
      bulgeX +
      ' ' +
      (yB - seg * 0.18).toFixed(1) +
      ', ' +
      SP_COIL_X +
      ' ' +
      yB.toFixed(1);
  }
  return d;
}

/** Opening arc path around the pendulum suspension point (angles in degrees from vertical). */
function protractorArc(radius: number, fromDeg: number, toDeg: number): string {
  const x1 = PD_SUSP_X + radius * Math.sin(fromDeg * DEG);
  const y1 = PD_SUSP_Y + radius * Math.cos(fromDeg * DEG);
  const x2 = PD_SUSP_X + radius * Math.sin(toDeg * DEG);
  const y2 = PD_SUSP_Y + radius * Math.cos(toDeg * DEG);
  const large = Math.abs(toDeg - fromDeg) > 180 ? 1 : 0;
  return (
    'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) +
    ' A ' + radius + ' ' + radius + ' 0 ' + large + ' 1 ' + x2.toFixed(1) + ' ' + y2.toFixed(1)
  );
}

function powPoint(radius: number, deg: number): { x: number; y: number } {
  return {
    x: PD_SUSP_X + radius * Math.sin(deg * DEG),
    y: PD_SUSP_Y + radius * Math.cos(deg * DEG),
  };
}

function signedDegLabel(deg: number): string {
  if (deg === 0) return '0°';
  return (deg > 0 ? '+' : '−') + Math.abs(deg) + '°';
}

function BenchBoard() {
  return (
    <>
      <rect x={13} y={13} width={VIEW_W - 16} height={VIEW_H - 16} rx={16} fill={T.ink} />
      <rect
        x={8}
        y={8}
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

/** Shared gated stopwatch face: 2-dp virtual readout + 0/10 oscillation counter. */
function StopwatchFace({
  displayS,
  phase,
  oscCount,
}: {
  displayS: number;
  phase: StopwatchPhase;
  oscCount: number;
}) {
  const cx = 644;
  const cy = 112;
  const safe = Number.isFinite(displayS) ? Math.max(0, displayS) : 0;
  const handDeg = (safe % 60) * 6;
  const handX = cx + 34 * Math.sin(handDeg * DEG);
  const handY = cy - 34 * Math.cos(handDeg * DEG);
  const statusText = phase === 'running' ? 'Timing…' : phase === 'frozen' ? 'Frozen' : 'Ready';
  const ticks = Array.from({ length: 12 }, (_, index) => index * 30);
  return (
    <g aria-hidden="true">
      {/* Crown + hard shadow + face */}
      <rect x={cx - 9} y={cy - 74} width={18} height={14} rx={4} fill={T.metalShade} stroke={T.ink} strokeWidth={3} />
      <circle cx={cx + 4} cy={cy + 4} r={56} fill={T.ink} />
      <circle cx={cx} cy={cy} r={56} fill={T.cream} stroke={T.ink} strokeWidth={T.outerStroke} />
      {ticks.map((deg) => {
        const outer = powPoint(50, deg);
        const inner = powPoint(deg % 90 === 0 ? 40 : 44, deg);
        return (
          <line
            key={'sw-tick-' + deg}
            x1={cx + (outer.x - PD_SUSP_X)}
            y1={cy + (outer.y - PD_SUSP_Y)}
            x2={cx + (inner.x - PD_SUSP_X)}
            y2={cy + (inner.y - PD_SUSP_Y)}
            stroke={T.ink}
            strokeWidth={deg % 90 === 0 ? 3 : 2}
            strokeLinecap="round"
          />
        );
      })}
      <line
        x1={cx}
        y1={cy}
        x2={handX}
        y2={handY}
        stroke={T.accentDeep}
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      <circle cx={cx} cy={cy} r={5} fill={T.mango} stroke={T.ink} strokeWidth={2.4} />

      {/* Digital display window: the instrument's own output, the student reads it */}
      <rect x={cx - 68} y={180} width={136} height={36} rx={9} fill={T.metalLight} stroke={T.ink} strokeWidth={3.2} />
      <text
        id="osc-stopwatch"
        x={cx}
        y={205}
        textAnchor="middle"
        fill={T.ink}
        fontSize="22"
        fontWeight="700"
        aria-label="Virtual stopwatch in seconds"
        style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
      >
        {safe.toFixed(2) + ' s'}
      </text>

      {/* Oscillation counter 0/10 */}
      <rect x={cx - 58} y={228} width={124} height={30} rx={15} fill={T.ink} opacity="0.9" />
      <rect x={cx - 62} y={224} width={124} height={30} rx={15} fill={T.mango} stroke={T.ink} strokeWidth={2.6} />
      <text
        id="osc-osc-counter"
        x={cx}
        y={240}
        textAnchor="middle"
        dominantBaseline="central"
        fill={T.ink}
        fontSize="14"
        fontWeight="700"
        aria-label="Completed oscillations"
        style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
      >
        {String(oscCount) + '/' + STOPWATCH_OSC_COUNT}
      </text>
      <text
        x={cx}
        y={272}
        textAnchor="middle"
        fill={T.ink}
        fontSize="13"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        {'Oscillations · ' + statusText}
      </text>
    </g>
  );
}

/** Shared eye-level inset: the eye drifts off level and the sight line tilts (relative view only). */
function EyeLevelInset({ eyeDeg }: { eyeDeg: number }) {
  const cx = 644;
  const cy = 380;
  const safe = Number.isFinite(eyeDeg) ? Math.max(-20, Math.min(20, eyeDeg)) : 0;
  const dy = safe * 1.25;
  return (
    <g aria-hidden="true">
      <rect x={cx - 86} y={cy - 52} width={172} height={118} rx={12} fill={T.metalLight} stroke={T.ink} strokeWidth={3.2} />
      {/* Vertical pointer reference line */}
      <line x1={cx - 56} y1={cy - 38} x2={cx - 56} y2={cy + 46} stroke={T.ink} strokeWidth={3} strokeLinecap="round" />
      <line x1={cx - 62} y1={cy + 4} x2={cx - 50} y2={cy + 4} stroke={T.accentDeep} strokeWidth={3.6} strokeLinecap="round" />
      {/* Sight line from the eye to the pointer mark */}
      <line
        x1={cx + 44}
        y1={cy + dy}
        x2={cx - 56}
        y2={cy + 4}
        stroke={T.ink}
        strokeWidth={2.6}
        strokeDasharray="7 5"
        strokeLinecap="round"
      />
      {/* Eye */}
      <ellipse cx={cx + 44} cy={cy + dy} rx={24} ry={13} fill={T.cream} stroke={T.ink} strokeWidth={3} />
      <circle cx={cx + 38} cy={cy + dy} r={6} fill={T.ink} />
      <text
        x={cx}
        y={cy + 60}
        textAnchor="middle"
        fill={T.ink}
        fontSize="13"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        {'Eye level ' + signedDegLabel(safe)}
      </text>
    </g>
  );
}

/** Spring bench scene: rigid support, procedural coil, hanger + discs, pointer on a mm scale. */
function SpringScene({
  loadG,
  apparentPointerCm,
  examMode,
}: {
  loadG: number;
  apparentPointerCm: number;
  examMode: boolean;
}) {
  const safeReading = Number.isFinite(apparentPointerCm)
    ? Math.max(SP_SCALE_MIN_CM, Math.min(SP_SCALE_MAX_CM, apparentPointerCm))
    : SPRING_REST_POINTER_CM;
  const pointerY = springPointerY(safeReading);
  const restY = springScaleY(SPRING_REST_POINTER_CM);
  const coilBottom = Math.max(SP_COIL_TOP + 54, pointerY - 78);
  const discCount = Math.max(0, Math.min(7, Math.round((Number.isFinite(loadG) ? loadG : 0) / 50)));
  const scaleHeight = springScaleY(SP_SCALE_MAX_CM) - SP_SCALE_TOP;

  // Millimetre graduations (every 0.1 cm), with longer half-centimetre and centimetre ticks.
  const ticks: Array<{ cm: number; len: number; major: boolean }> = [];
  for (let step = 0; step <= (SP_SCALE_MAX_CM - SP_SCALE_MIN_CM) * 10; step += 1) {
    const cm = SP_SCALE_MIN_CM + step / 10;
    ticks.push({ cm, len: step % 10 === 0 ? 20 : step % 5 === 0 ? 14 : 8, major: step % 10 === 0 });
  }

  return (
    <>
      {/* Rigid support bar with hatching */}
      <rect x={70} y={97} width={356} height={22} rx={8} fill={T.ink} opacity="0.9" />
      <rect x={64} y={92} width={356} height={22} rx={8} fill={WOOD} stroke={T.ink} strokeWidth={T.outerStroke} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((index) => (
        <line
          key={'hatch-' + index}
          x1={82 + index * 42}
          y1={110}
          x2={100 + index * 42}
          y2={96}
          stroke={WOOD_DEEP}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      ))}

      {/* Spring anchor hook */}
      <path
        d={'M ' + SP_COIL_X + ' 114 L ' + SP_COIL_X + ' ' + SP_COIL_TOP}
        fill="none"
        stroke={T.ink}
        strokeWidth={5}
        strokeLinecap="round"
      />

      {/* Procedural helical coil (ink outline then amber body) */}
      <path
        d={springCoilPath(SP_COIL_TOP, coilBottom)}
        fill="none"
        stroke={T.ink}
        strokeWidth={10}
        strokeLinecap="round"
      />
      <path
        d={springCoilPath(SP_COIL_TOP, coilBottom)}
        fill="none"
        stroke={COIL}
        strokeWidth={5.5}
        strokeLinecap="round"
      />

      {/* Hanger plate + slotted weight discs */}
      <rect
        x={SP_COIL_X - 34}
        y={coilBottom + 2}
        width={68}
        height={11}
        rx={4}
        fill={T.metalShade}
        stroke={T.ink}
        strokeWidth={3}
      />
      {Array.from({ length: discCount }, (_, index) => (
        <rect
          key={'disc-' + index}
          x={SP_COIL_X - 25}
          y={coilBottom + 16 + index * 13}
          width={50}
          height={11}
          rx={5}
          fill={index % 2 === 0 ? T.brass : T.brassDeep}
          stroke={T.ink}
          strokeWidth={2.4}
        />
      ))}

      {/* Scale + pointer + resting mark */}
      <g id="osc-sp-pointer-scale">
        {/* Vertical metre scale with hard shadow */}
        <rect x={SP_SCALE_X + 4} y={SP_SCALE_TOP + 4} width={SP_SCALE_W} height={scaleHeight} rx={8} fill={T.ink} />
        <rect
          x={SP_SCALE_X}
          y={SP_SCALE_TOP}
          width={SP_SCALE_W}
          height={scaleHeight}
          rx={8}
          fill={T.cream}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        {ticks.map((tick) => {
          const y = springScaleY(tick.cm);
          return (
            <line
              key={'sp-tick-' + tick.cm.toFixed(1)}
              x1={SP_SCALE_X + 2}
              y1={y}
              x2={SP_SCALE_X + 2 + tick.len}
              y2={y}
              stroke={T.ink}
              strokeWidth={tick.major ? 2.2 : 1.3}
              strokeLinecap="round"
            />
          );
        })}
        {[14, 16, 18, 20, 22, 24, 26, 28, 30, 32].map((cm) => (
          <text
            key={'sp-label-' + cm}
            x={SP_SCALE_X + SP_SCALE_W - 5}
            y={springScaleY(cm) + 4.2}
            textAnchor="end"
            fill={T.ink}
            fontSize="12.5"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            {cm.toFixed(0)}
          </text>
        ))}

        {/* Resting mark at the fixed 20.00 cm bench reference */}
        <line
          x1={SP_SCALE_X - 54}
          y1={restY}
          x2={SP_SCALE_X}
          y2={restY}
          stroke={T.mango}
          strokeWidth={3}
          strokeDasharray="6 5"
          strokeLinecap="round"
        />
        <polygon
          points={
            (SP_SCALE_X - 16) + ',' + restY + ' ' +
            (SP_SCALE_X - 2) + ',' + (restY - 8) + ' ' +
            (SP_SCALE_X - 2) + ',' + (restY + 8)
          }
          fill={T.mango}
          stroke={T.ink}
          strokeWidth={2.4}
          strokeLinejoin="round"
        />
        <text
          x={SP_SCALE_X - 20}
          y={restY + 4.5}
          textAnchor="end"
          fill={T.ink}
          fontSize="12"
          fontWeight="700"
          style={{ fontFamily: T.tickFont }}
        >
          rest
        </text>

        {/* Pointer needle from the hanger to the scale (apparent reading depends on eye level) */}
        <line
          x1={SP_COIL_X}
          y1={pointerY}
          x2={SP_SCALE_X + 44}
          y2={pointerY}
          stroke={T.ink}
          strokeWidth={9}
          strokeLinecap="round"
        />
        <line
          x1={SP_COIL_X}
          y1={pointerY}
          x2={SP_SCALE_X + 44}
          y2={pointerY}
          stroke={T.accentDeep}
          strokeWidth={4.6}
          strokeLinecap="round"
        />
        <polygon
          points={
            (SP_SCALE_X + 56) + ',' + pointerY + ' ' +
            (SP_SCALE_X + 40) + ',' + (pointerY - 8) + ' ' +
            (SP_SCALE_X + 40) + ',' + (pointerY + 8)
          }
          fill={T.accentDeep}
          stroke={T.ink}
          strokeWidth={2.4}
          strokeLinejoin="round"
        />
      </g>

      {!examMode ? (
        <>
          <CalloutTag
            x={244}
            y={60}
            label="Resting pointer = your zero"
            targetX={SP_SCALE_X - 8}
            targetY={restY}
            tone="mango"
          />
          <CalloutTag
            x={562}
            y={560}
            label="Count a full to-and-fro as one oscillation"
            targetX={590}
            targetY={224}
            tone="accent"
          />
          <CalloutTag
            x={584}
            y={454}
            label="Keep the eye level with the pointer"
            targetX={600}
            targetY={384}
            tone="cream"
          />
        </>
      ) : null}
    </>
  );
}

/** Pendulum bench scene: clamp stand, thread + swinging bob, metre scale and protractor arc. */
function PendulumScene({
  lengthCm,
  amplitudeDeg,
  apparentLengthCm,
  examMode,
}: {
  lengthCm: number;
  amplitudeDeg: number;
  apparentLengthCm: number;
  examMode: boolean;
}) {
  const safeL = Number.isFinite(lengthCm) ? Math.max(PD_MIN_CM, Math.min(PD_MAX_CM, lengthCm)) : 70;
  const safeAmp = Number.isFinite(amplitudeDeg) ? Math.max(0, Math.min(20, amplitudeDeg)) : 8;
  const safeApparent = Number.isFinite(apparentLengthCm)
    ? Math.max(PD_MIN_CM, Math.min(PD_MAX_CM, apparentLengthCm))
    : safeL;
  const lPx = safeL * PD_PX_PER_CM;
  const bobX = PD_SUSP_X + lPx * Math.sin(safeAmp * DEG);
  const bobY = PD_SUSP_Y + lPx * Math.cos(safeAmp * DEG);
  const apparentY = PD_SUSP_Y + safeApparent * PD_PX_PER_CM;
  const scaleHeight = (PD_MAX_CM - PD_MIN_CM) * PD_PX_PER_CM;

  return (
    <>
      {/* Clamp stand: base, rod, clamp arm and boss */}
      <rect x={96} y={560} width={164} height={22} rx={9} fill={T.ink} />
      <rect x={90} y={554} width={164} height={22} rx={9} fill={WOOD} stroke={T.ink} strokeWidth={T.outerStroke} />
      <rect x={150} y={108} width={18} height={448} rx={5} fill={T.metalSand} stroke={T.ink} strokeWidth={4} />
      <rect x={146} y={98} width={134} height={20} rx={7} fill={T.metalChampagne} stroke={T.ink} strokeWidth={4} />
      <circle cx={158} cy={108} r={11} fill={T.metalShade} stroke={T.ink} strokeWidth={3.4} />
      <circle cx={PD_SUSP_X} cy={PD_SUSP_Y} r={6} fill={T.mango} stroke={T.ink} strokeWidth={2.6} />

      {/* Protractor arc around the suspension point with the < 10 degree comfort band */}
      <g id="osc-pd-protractor">
        <path d={protractorArc(96, -20, 20)} fill="none" stroke={T.ink} strokeWidth={3.4} strokeLinecap="round" />
        <path d={protractorArc(88, -10, 10)} fill="none" stroke={T.palm} strokeWidth={6} strokeLinecap="round" opacity="0.9" />
        {[-20, -15, -10, -5, 0, 5, 10, 15, 20].map((deg) => {
          const outer = powPoint(96, deg);
          const inner = powPoint(deg % 10 === 0 ? 82 : 88, deg);
          return (
            <line
              key={'pd-prot-' + deg}
              x1={outer.x}
              y1={outer.y}
              x2={inner.x}
              y2={inner.y}
              stroke={T.ink}
              strokeWidth={deg % 10 === 0 ? 2.8 : 2}
              strokeLinecap="round"
            />
          );
        })}
        {[-20, 0, 20].map((deg) => {
          const at = powPoint(112, deg);
          return (
            <text
              key={'pd-prot-label-' + deg}
              x={at.x}
              y={at.y + 4}
              textAnchor="middle"
              fill={T.ink}
              fontSize="11"
              fontWeight="700"
              style={{ fontFamily: T.tickFont }}
            >
              {Math.abs(deg) + '°'}
            </text>
          );
        })}
        {/* Release-angle ray */}
        <line
          x1={PD_SUSP_X}
          y1={PD_SUSP_Y}
          x2={powPoint(108, safeAmp).x}
          y2={powPoint(108, safeAmp).y}
          stroke={T.accentDeep}
          strokeWidth={3.6}
          strokeLinecap="round"
        />
      </g>

      {/* Thread + spherical bob */}
      <line
        x1={PD_SUSP_X}
        y1={PD_SUSP_Y}
        x2={bobX}
        y2={bobY}
        stroke={T.ink}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <g id="osc-pd-bob">
        <circle cx={bobX + 4} cy={bobY + 4} r={PD_BOB_R} fill={T.ink} />
        <circle cx={bobX} cy={bobY} r={PD_BOB_R} fill={T.brass} stroke={T.ink} strokeWidth={T.outerStroke} />
        <circle cx={bobX - 5} cy={bobY - 6} r={5.5} fill={T.mango} opacity="0.85" />
      </g>

      {/* Length scale alongside the thread */}
      <g id="osc-pd-length-scale">
        <rect x={PD_SCALE_X + 4} y={PD_SUSP_Y + 4} width={PD_SCALE_W} height={scaleHeight} rx={8} fill={T.ink} />
        <rect
          x={PD_SCALE_X}
          y={PD_SUSP_Y}
          width={PD_SCALE_W}
          height={scaleHeight}
          rx={8}
          fill={T.cream}
          stroke={T.ink}
          strokeWidth={T.outerStroke}
        />
        {Array.from({ length: PD_MAX_CM - PD_MIN_CM + 1 }, (_, index) => index + PD_MIN_CM).map((cm) => {
          const y = PD_SUSP_Y + cm * PD_PX_PER_CM;
          return (
            <line
              key={'pd-tick-' + cm}
              x1={PD_SCALE_X + 2}
              y1={y}
              x2={PD_SCALE_X + (cm % 10 === 0 ? 20 : cm % 5 === 0 ? 14 : 8)}
              y2={y}
              stroke={T.ink}
              strokeWidth={cm % 10 === 0 ? 2.2 : 1.3}
              strokeLinecap="round"
            />
          );
        })}
        {[10, 30, 50, 70, 90, 110, 130].map((cm) => (
          <text
            key={'pd-label-' + cm}
            x={PD_SCALE_X + PD_SCALE_W - 5}
            y={PD_SUSP_Y + cm * PD_PX_PER_CM + 4.2}
            textAnchor="end"
            fill={T.ink}
            fontSize="12.5"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            {String(cm)}
          </text>
        ))}
        {/* Apparent bob-centre reading marker (shifts with the eye level only) */}
        <polygon
          points={
            (PD_SCALE_X - 16) + ',' + apparentY + ' ' +
            (PD_SCALE_X - 2) + ',' + (apparentY - 8) + ' ' +
            (PD_SCALE_X - 2) + ',' + (apparentY + 8)
          }
          fill={T.accentDeep}
          stroke={T.ink}
          strokeWidth={2.4}
          strokeLinejoin="round"
        />
      </g>

      {!examMode ? (
        <>
          <CalloutTag
            x={236}
            y={442}
            label="Read L to the centre of the bob"
            targetX={Math.min(bobX + 40, 330)}
            targetY={bobY}
            tone="mango"
          />
          <CalloutTag
            x={562}
            y={560}
            label="Count a full to-and-fro as one oscillation"
            targetX={590}
            targetY={224}
            tone="accent"
          />
          <CalloutTag
            x={584}
            y={454}
            label="Keep the eye level with the pointer"
            targetX={600}
            targetY={384}
            tone="cream"
          />
        </>
      ) : null}
    </>
  );
}

/**
 * Clean-room procedural SVG bench for both oscillation presets (zero blue by construction).
 * Renders only the student's own setting, the sighting view and the instrument's own output —
 * no expected extension, period, k or g text exists in any mode.
 */
export function OscillationSvg({
  benchVariant,
  examMode,
  eyeDeg,
  stopwatchDisplayS,
  stopwatchPhase,
  oscCount,
  spring,
  pendulum,
  className,
}: OscillationSvgProps) {
  const isSpring = benchVariant === 'spring';
  return (
    <svg
      viewBox={'0 0 ' + VIEW_W + ' ' + VIEW_H}
      role="img"
      aria-label={
        isSpring
          ? 'Helical spring oscillation bench with a pointer on a vertical metre scale and a gated stopwatch'
          : 'Simple pendulum oscillation bench with a protractor and a gated stopwatch'
      }
      className={className}
      style={{ width: '100%', height: 'auto', display: 'block' }}
      data-osc-svg="true"
    >
      <BenchBoard />

      {isSpring ? (
        <SpringScene
          loadG={spring?.loadG ?? 50}
          apparentPointerCm={spring?.apparentPointerCm ?? SPRING_REST_POINTER_CM}
          examMode={examMode}
        />
      ) : (
        <PendulumScene
          lengthCm={pendulum?.lengthCm ?? 70}
          amplitudeDeg={pendulum?.amplitudeDeg ?? 8}
          apparentLengthCm={pendulum?.apparentLengthCm ?? pendulum?.lengthCm ?? 70}
          examMode={examMode}
        />
      )}

      {/* Instrument chrome is always the right-hand column */}
      <line x1={508} y1={26} x2={508} y2={VIEW_H - 26} stroke={T.ink} strokeWidth={2.4} opacity="0.25" />
      <StopwatchFace displayS={stopwatchDisplayS} phase={stopwatchPhase} oscCount={oscCount} />
      <EyeLevelInset eyeDeg={eyeDeg} />
    </svg>
  );
}

export default OscillationSvg;
