import { useMemo } from 'react';
import { CalloutTag } from '@/apparatus/shared/CalloutTag';
import { APPARATUS_TOKENS as T } from '@/apparatus/shared/tokens';

export interface PrismBoardSvgProps {
  /** Incidence dial angle i in degrees (40..75). */
  iDeg: number;
  /** Student's parked P3 P4 alignment angle in degrees (25..75). */
  parkDeg: number;
  /** Internal refracted angle r1 (deg) at the current dial; null when no trace exists. */
  r1Deg: number | null;
  /** Sighting eye level in degrees (-20..+20). */
  eyeDeg: number;
  /** Examiner-supplied prism angle A (fixed equilateral 60 deg). */
  aDeg: number;
  examMode: boolean;
  className?: string;
}

const VIEW_W = 760;
const VIEW_H = 470;
const DEG = Math.PI / 180;

/* Paper sheet inner box (the drawing sheet pasted on the board). */
const PAPER_L = 40;
const PAPER_T = 38;
const PAPER_R = 720;
const PAPER_B = 432;

/* Equilateral prism ABC: A apex, AB left face (incident), AC right face (emergent). */
const A_X = 372;
const A_Y = 105;
const B_X = 272;
const B_Y = 278.2;
const C_X = 472;
const C_Y = 278.2;
/** Normal to face AB (outward, pointing left-up) angle in SVG degrees. */
const AB_NORMAL_OUT_DEG = 210;

interface P {
  x: number;
  y: number;
}

function f1(n: number): string {
  return n.toFixed(1);
}

function dirOf(angleDeg: number): P {
  return { x: Math.cos(angleDeg * DEG), y: Math.sin(angleDeg * DEG) };
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const sx = cx + r * Math.cos(startDeg * DEG);
  const sy = cy + r * Math.sin(startDeg * DEG);
  const ex = cx + r * Math.cos(endDeg * DEG);
  const ey = cy + r * Math.sin(endDeg * DEG);
  const sweep = endDeg >= startDeg ? 1 : 0;
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return (
    'M ' + f1(sx) + ' ' + f1(sy) + ' A ' + r + ' ' + r + ' 0 ' + large + ' ' + sweep + ' ' + f1(ex) + ' ' + f1(ey)
  );
}

/** Distance a ray from (ox, oy) along (dx, dy) travels before leaving the paper sheet. */
function rayLengthInsidePaper(ox: number, oy: number, dx: number, dy: number): number {
  let t = Number.POSITIVE_INFINITY;
  if (dx > 1e-6) t = Math.min(t, (PAPER_R - ox) / dx);
  if (dx < -1e-6) t = Math.min(t, (PAPER_L - ox) / dx);
  if (dy > 1e-6) t = Math.min(t, (PAPER_B - oy) / dy);
  if (dy < -1e-6) t = Math.min(t, (PAPER_T - oy) / dy);
  return Number.isFinite(t) && t > 0 ? t : 0;
}

function lineMeet(p: P, d: P, q: P, e: P): { t: number; u: number; x: number; y: number } | null {
  const denom = d.x * e.y - d.y * e.x;
  if (Math.abs(denom) < 1e-9) return null;
  const ax = q.x - p.x;
  const ay = q.y - p.y;
  const t = (ax * e.y - ay * e.x) / denom;
  const u = (ax * d.y - ay * d.x) / denom;
  const x = p.x + t * d.x;
  const y = p.y + t * d.y;
  if (!Number.isFinite(t) || !Number.isFinite(u) || !Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }
  return { t, u, x, y };
}

function insidePaper(p: { x: number; y: number }): boolean {
  return p.x >= PAPER_L && p.x <= PAPER_R && p.y >= PAPER_T && p.y <= PAPER_B;
}

/** Small pin head (steel pin with mango/accent collar + hard comic shadow). */
function PinGlyph({ x, y, fill, label }: { x: number; y: number; fill: string; label: string }) {
  return (
    <g aria-hidden="true">
      <circle cx={x + 2} cy={y + 2.5} r={7.5} fill={T.ink} />
      <circle cx={x} cy={y} r={7.5} fill={fill} stroke={T.ink} strokeWidth={2.2} />
      <circle cx={x - 2.2} cy={y - 2.2} r={2} fill={T.cream} opacity="0.85" />
      <text
        x={x + 11}
        y={y - 8}
        fill={T.ink}
        fontSize="11"
        fontWeight="700"
        style={{ fontFamily: T.tickFont }}
      >
        {label}
      </text>
    </g>
  );
}

function EyeGlyph({ x, y, eyeDeg }: { x: number; y: number; eyeDeg: number }) {
  const pupilX = x + Math.max(-5, Math.min(5, eyeDeg * 0.25));
  return (
    <g aria-hidden="true">
      <ellipse cx={x + 2} cy={y + 2.5} rx={19} ry={11} fill={T.ink} />
      <ellipse cx={x} cy={y} rx={19} ry={11} fill={T.cream} stroke={T.ink} strokeWidth={2.6} />
      <circle cx={pupilX} cy={y} r={4.8} fill={T.ink} />
      <circle cx={pupilX - 1.5} cy={y - 1.6} r={1.5} fill={T.cream} />
    </g>
  );
}

/** Printed protractor arc centred at (cx, cy): 1-degree ticks, 10-degree numerals, highlighted sweep. */
function ProtractorArc({
  cx,
  cy,
  radius,
  startDeg,
  endDeg,
  markStart,
  markEnd,
  labelBaseDeg,
}: {
  cx: number;
  cy: number;
  radius: number;
  startDeg: number;
  endDeg: number;
  markStart: number;
  markEnd: number;
  /** Angle at which the printed scale reads 0; labels count degrees away from it. */
  labelBaseDeg: number;
}) {
  const ticks: Array<{ x1: number; y1: number; x2: number; y2: number; major: boolean }> = [];
  const labels: Array<{ x: number; y: number; text: string }> = [];
  const lo = Math.round(Math.min(startDeg, endDeg));
  const hi = Math.round(Math.max(startDeg, endDeg));
  const span = hi - lo;
  for (let step = 0; step <= span; step += 1) {
    const angle = lo + step;
    const unit = dirOf(angle);
    const grad = Math.round(Math.abs(angle - labelBaseDeg));
    const tLen = grad % 10 === 0 ? 12 : grad % 5 === 0 ? 8 : 4.5;
    ticks.push({
      x1: cx + unit.x * radius,
      y1: cy + unit.y * radius,
      x2: cx + unit.x * (radius - tLen),
      y2: cy + unit.y * (radius - tLen),
      major: grad % 10 === 0,
    });
    if (grad % 20 === 0) {
      const lx = cx + unit.x * (radius - 24);
      const ly = cy + unit.y * (radius - 24);
      labels.push({ x: lx, y: ly, text: String(grad) });
    }
  }
  return (
    <g aria-hidden="true">
      <path d={arcPath(cx, cy, radius, lo, hi)} fill="none" stroke={T.ink} strokeWidth={2.2} />
      {ticks.map((tick, index) => (
        <line
          key={'t' + index}
          x1={f1(tick.x1)}
          y1={f1(tick.y1)}
          x2={f1(tick.x2)}
          y2={f1(tick.y2)}
          stroke={T.ink}
          strokeWidth={tick.major ? 1.8 : 1.1}
          strokeLinecap="round"
        />
      ))}
      {labels.map((label, index) => (
        <text
          key={'l' + index}
          x={f1(label.x)}
          y={f1(label.y)}
          textAnchor="middle"
          dominantBaseline="central"
          fill={T.ink}
          fontSize="10"
          fontWeight="700"
          style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
        >
          {label.text}
        </text>
      ))}
      {Math.abs(markEnd - markStart) > 0.5 ? (
        <path
          d={arcPath(cx, cy, radius, markStart, markEnd)}
          fill="none"
          stroke={T.accentDeep}
          strokeWidth={4.5}
          strokeLinecap="round"
        />
      ) : null}
    </g>
  );
}

/**
 * Top-down pin-and-protractor prism board. Draws the incident ray from the student's i dial and
 * the emergent ray from the student's own P3 P4 park — never from the true i2, and no d value is
 * ever printed: the student reads the deviation off the printed protractor arcs.
 */
export function PrismBoardSvg({
  iDeg,
  parkDeg,
  r1Deg,
  eyeDeg,
  aDeg,
  examMode,
  className,
}: PrismBoardSvgProps) {
  const geometry = useMemo(() => {
    const qx = (B_X + A_X) / 2;
    const qy = (B_Y + A_Y) / 2;
    const Q: P = { x: qx, y: qy };
    const i = Math.min(85, Math.max(0, iDeg));
    const park = Math.min(85, Math.max(-10, parkDeg));

    // Incident ray travels toward Q along (30 - i) deg; the source lies back along the same line.
    const thInc = 30 - i;
    const dInc = dirOf(thInc);
    const backLen = Math.max(40, rayLengthInsidePaper(Q.x, Q.y, -dInc.x, -dInc.y) - 26);
    const source: P = { x: Q.x - dInc.x * backLen, y: Q.y - dInc.y * backLen };

    // Internal refracted segment from Q to face AC (r1 from the two-face chain).
    let R: P | null = null;
    if (r1Deg !== null && Number.isFinite(r1Deg)) {
      const dInner = dirOf(30 - r1Deg);
      const faceAC: P = { x: C_X - A_X, y: C_Y - A_Y };
      const hit = lineMeet(Q, dInner, { x: A_X, y: A_Y }, faceAC);
      if (hit && hit.t > 1 && hit.u >= 0 && hit.u <= 1) {
        R = { x: hit.x, y: hit.y };
      }
    }

    // Emergent ray from the student's PARK (never the true emergent direction).
    let emergEnd: P | null = null;
    let pinsOut: P[] = [];
    let eye: P | null = null;
    let Pmeet: P | null = null;
    if (R) {
      const thEmerg = -30 + park;
      const dEmerg = dirOf(thEmerg);
      const runLen = Math.max(80, rayLengthInsidePaper(R.x, R.y, dEmerg.x, dEmerg.y) - 38);
      emergEnd = { x: R.x + dEmerg.x * runLen, y: R.y + dEmerg.y * runLen };
      pinsOut = [
        { x: R.x + dEmerg.x * runLen * 0.4, y: R.y + dEmerg.y * runLen * 0.4 },
        { x: R.x + dEmerg.x * runLen * 0.66, y: R.y + dEmerg.y * runLen * 0.66 },
      ];
      eye = { x: R.x + dEmerg.x * (runLen + 22), y: R.y + dEmerg.y * (runLen + 22) };
      if (!insidePaper(eye)) {
        eye = { x: R.x + dEmerg.x * (runLen - 4), y: R.y + dEmerg.y * (runLen - 4) };
      }

      // Produced rays: incident straight on past Q, emergent produced backwards from R.
      const meet = lineMeet(Q, dInc, R, { x: -dEmerg.x, y: -dEmerg.y });
      if (meet && meet.t > 0 && meet.u > 0) {
        const candidate: P = { x: meet.x, y: meet.y };
        if (insidePaper(candidate)) {
          Pmeet = candidate;
        }
      }
    }

    const pinsIn: P[] = [
      { x: source.x + (Q.x - source.x) * 0.3, y: source.y + (Q.y - source.y) * 0.3 },
      { x: source.x + (Q.x - source.x) * 0.6, y: source.y + (Q.y - source.y) * 0.6 },
    ];

    return { Q, source, R, emergEnd, pinsIn, pinsOut, eye, Pmeet };
  }, [iDeg, parkDeg, r1Deg]);

  const {
    Q,
    source,
    R,
    emergEnd,
    pinsIn,
    pinsOut,
    eye,
    Pmeet,
  } = geometry;

  const normalOut = dirOf(AB_NORMAL_OUT_DEG);
  const normalIn = dirOf(AB_NORMAL_OUT_DEG - 180);
  const normalOuter: P = { x: Q.x + normalOut.x * 74, y: Q.y + normalOut.y * 74 };
  const normalAxis: P = { x: Q.x + normalOut.x * 122, y: Q.y + normalOut.y * 122 };
  const normalBack: P = { x: Q.x + normalIn.x * 84, y: Q.y + normalIn.y * 84 };

  const dSweepStart = 30 - iDeg;
  const dSweepEnd = R ? -30 + parkDeg : dSweepStart;

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label="Top-down pin and protractor board with a glass prism ABC, the normal at Q on face AB, the incident ray with pins P1 P2, the emergent ray with pins P3 P4 and printed protractor arcs"
      className={className}
      data-ob-prism-svg="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {/* Warm drawing board with hard comic shadow */}
      <rect x={15} y={16} width={VIEW_W - 20} height={VIEW_H - 20} rx={16} fill={T.ink} />
      <rect
        x={10}
        y={11}
        width={VIEW_W - 20}
        height={VIEW_H - 20}
        rx={16}
        fill={T.metalChampagne}
        stroke={T.ink}
        strokeWidth={T.outerStroke}
      />

      {/* White drawing paper sheet */}
      <rect
        x={PAPER_L}
        y={PAPER_T}
        width={PAPER_R - PAPER_L}
        height={PAPER_B - PAPER_T}
        rx={10}
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={2.6}
      />

      {/* Prism outline ABC (equilateral, thick ink, warm glass-amber fill) */}
      <polygon
        points={`${A_X},${A_Y} ${B_X},${B_Y} ${C_X},${C_Y}`}
        fill={T.mango}
        fillOpacity="0.28"
        stroke={T.ink}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      {/* Re-trace with warm glass tint fill over the mango wash */}
      <polygon
        points={`${A_X},${A_Y} ${B_X},${B_Y} ${C_X},${C_Y}`}
        fill="none"
        stroke={T.ink}
        strokeWidth={4.2}
        strokeLinejoin="round"
      />
      {/* Refracting angle marker at A (examiner-supplied 60 deg) */}
      <path
        d={arcPath(A_X, A_Y, 34, 90 + 30, 90 + 60)}
        fill="none"
        stroke={T.ink}
        strokeWidth={2}
      />
      <text
        x={A_X}
        y={A_Y - 14}
        textAnchor="middle"
        fill={T.ink}
        fontSize="13"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        A = {aDeg}°
      </text>
      <text
        x={B_X - 14}
        y={B_Y + 20}
        fill={T.ink}
        fontSize="13"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        B
      </text>
      <text
        x={C_X + 8}
        y={C_Y + 20}
        fill={T.ink}
        fontSize="13"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        C
      </text>

      {/* Dashed normal at Q (perpendicular to face AB) */}
      <line
        x1={f1(normalBack.x)}
        y1={f1(normalBack.y)}
        x2={f1(normalAxis.x)}
        y2={f1(normalAxis.y)}
        stroke={T.ink}
        strokeWidth={2.2}
        strokeDasharray="7 6"
        strokeLinecap="round"
      />
      <circle cx={f1(Q.x)} cy={f1(Q.y)} r={4} fill={T.cream} stroke={T.ink} strokeWidth={2} />
      <text
        x={f1(Q.x - 16)}
        y={f1(Q.y + 18)}
        textAnchor="end"
        fill={T.ink}
        fontSize="12"
        fontWeight="700"
        style={{ fontFamily: T.displayFont }}
      >
        Q
      </text>

      {/* Printed protractor arc at Q (0 at the normal, ticks every degree) */}
      <ProtractorArc
        cx={Q.x}
        cy={Q.y}
        radius={72}
        startDeg={AB_NORMAL_OUT_DEG - 82}
        endDeg={AB_NORMAL_OUT_DEG}
        markStart={AB_NORMAL_OUT_DEG - iDeg}
        markEnd={AB_NORMAL_OUT_DEG}
        labelBaseDeg={AB_NORMAL_OUT_DEG}
      />
      <text
        x={f1(normalOuter.x)}
        y={f1(normalOuter.y - 10)}
        textAnchor="middle"
        fill={T.ink}
        fontSize="12"
        fontWeight="700"
        style={{ fontFamily: T.tickFont }}
      >
        N
      </text>

      {/* Incident ray (student's i dial) + pins P1 P2 */}
      <line
        x1={f1(source.x)}
        y1={f1(source.y)}
        x2={f1(Q.x)}
        y2={f1(Q.y)}
        stroke={T.accentDeep}
        strokeWidth={3.4}
        strokeLinecap="round"
      />
      {/* Arrow head on the incident ray */}
      <path
        d="M 0 0 L -13 -6 L -13 6 Z"
        transform={
          'translate(' +
          f1(Q.x - 22 * Math.cos((30 - iDeg) * DEG)) +
          ' ' +
          f1(Q.y - 22 * Math.sin((30 - iDeg) * DEG)) +
          ') rotate(' +
          (30 - iDeg).toFixed(1) +
          ')'
        }
        fill={T.accentDeep}
        stroke={T.ink}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <PinGlyph x={pinsIn[0].x} y={pinsIn[0].y} fill={T.accent} label="P₁" />
      <PinGlyph x={pinsIn[1].x} y={pinsIn[1].y} fill={T.accent} label="P₂" />

      {/* Internal refracted segment Q -> R (from the chain's r1) */}
      {R ? (
        <line
          x1={f1(Q.x)}
          y1={f1(Q.y)}
          x2={f1(R.x)}
          y2={f1(R.y)}
          stroke={T.accentDeep}
          strokeWidth={3}
          strokeLinecap="round"
        />
      ) : null}

      {/* Produced incident ray (straight on past Q) + produced emergent backwards to meet */}
      {Pmeet ? (
        <>
          <line
            x1={f1(Q.x)}
            y1={f1(Q.y)}
            x2={f1(Pmeet.x)}
            y2={f1(Pmeet.y)}
            stroke={T.metalDeep}
            strokeWidth={2}
            strokeDasharray="6 6"
            strokeLinecap="round"
          />
          {R ? (
            <line
              x1={f1(R.x)}
              y1={f1(R.y)}
              x2={f1(Pmeet.x)}
              y2={f1(Pmeet.y)}
              stroke={T.metalDeep}
              strokeWidth={2}
              strokeDasharray="6 6"
              strokeLinecap="round"
            />
          ) : null}
          {/* Printed protractor arc at the produced-ray intersection — the student reads d here */}
          <ProtractorArc
            cx={Pmeet.x}
            cy={Pmeet.y}
            radius={50}
            startDeg={dSweepStart}
            endDeg={dSweepEnd}
            markStart={dSweepStart}
            markEnd={dSweepEnd}
            labelBaseDeg={dSweepStart}
          />
          <text
            x={f1(Pmeet.x + 4)}
            y={f1(Pmeet.y - 12)}
            fill={T.ink}
            fontSize="12"
            fontWeight="700"
            style={{ fontFamily: T.displayFont }}
          >
            d
          </text>
        </>
      ) : null}

      {/* Emergent ray (student's P3 P4 park) + pins P3 P4 */}
      {R && emergEnd ? (
        <>
          <line
            x1={f1(R.x)}
            y1={f1(R.y)}
            x2={f1(emergEnd.x)}
            y2={f1(emergEnd.y)}
            stroke={T.mangoDeep}
            strokeWidth={3.4}
            strokeLinecap="round"
          />
          <PinGlyph x={pinsOut[0].x} y={pinsOut[0].y} fill={T.mango} label="P₃" />
          <PinGlyph x={pinsOut[1].x} y={pinsOut[1].y} fill={T.mango} label="P₄" />
        </>
      ) : null}

      {/* Sighting eye on the emergent side */}
      {eye ? <EyeGlyph x={eye.x} y={eye.y} eyeDeg={eyeDeg} /> : null}

      {/* Guided-only callouts (CalloutTag hides itself in Exam Test) */}
      <CalloutTag
        x={118}
        y={62}
        label="Pins P₁ P₂ — incident ray"
        targetX={pinsIn[0].x}
        targetY={pinsIn[0].y}
        tone="cream"
        examMode={examMode}
      />
      <CalloutTag
        x={150}
        y={128}
        label="Normal at Q"
        targetX={normalOut.x * 44 + Q.x}
        targetY={normalOut.y * 44 + Q.y}
        tone="cream"
        examMode={examMode}
      />
      {R && pinsOut.length > 0 ? (
        <CalloutTag
          x={590}
          y={66}
          label="Pins P₃ P₄ — emergent ray"
          targetX={pinsOut[0].x}
          targetY={pinsOut[0].y}
          tone="mango"
          examMode={examMode}
        />
      ) : null}
      {Pmeet ? (
        <CalloutTag
          x={596}
          y={122}
          label="Protractor arc — read d here"
          targetX={Pmeet.x}
          targetY={Pmeet.y}
          tone="accent"
          examMode={examMode}
        />
      ) : null}

      {/* Guided-only static U-curve hint arrows */}
      {!examMode ? (
        <g aria-hidden="true" opacity="0.9">
          <text
            x={662}
            y={408}
            textAnchor="end"
            fill={T.ink}
            fontSize="12.5"
            fontWeight="700"
            style={{ fontFamily: T.tickFont }}
          >
            d low at minimum deviation
          </text>
          <path
            d="M 668 414 Q 668 398 654 398"
            fill="none"
            stroke={T.ink}
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </g>
      ) : null}
    </svg>
  );
}
