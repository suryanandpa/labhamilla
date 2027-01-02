/**
 * Lab-Table procedural object art (MIT License).
 *
 * One memoised render function per object kind, drawn in a local 100 x 100 box so the
 * scene can place it anywhere on the tilted desk. Every colour is a shared instrument
 * token (warm / neutral only — the files carry no palette of their own) plus the object's
 * own contents tint. Thick ink outlines, hard offset shadows, zero idle motion: only
 * honest bench state (a lit flame, hot vapour) animates.
 */
import { memo } from 'react';
import { MeniscusFill } from '../../MeniscusFill';
import { APPARATUS_TOKENS as T } from '../../tokens';
import { readingOf, type LabObject } from '../objectModel';
import type { ReactionGlyph } from '../reactionTables';

const INK = T.ink;
const OUTLINE = 3.2;
const BURETTE_CAPACITY_ML = 50;
const FLASK_CAPACITY_ML = 120;

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Shortens a public object label into a legible plate caption. Pure and total:
 * whitespace is collapsed, the text never exceeds `maxLength`, and an over-long
 * label is cut at a word boundary when that keeps most of the line, then ends
 * with an ellipsis. No object names or domain words are baked in here.
 */
export function formatPlateLabel(label: string, maxLength: number = 13): string {
  const clean = String(label ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  const rawLimit = Number.isFinite(maxLength) ? Math.floor(maxLength) : 13;
  const limit = Math.max(3, rawLimit);
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit - 1);
  const lastSpace = cut.lastIndexOf(' ');
  const keepWholeWord = lastSpace >= Math.ceil((limit - 1) * 0.6);
  const base = keepWholeWord ? cut.slice(0, lastSpace) : cut;
  return base.replace(/[\s.,;:-]+$/, '') + '…';
}

/** Burette reading in integer hundredths derived from the liquid level (0 empty .. 0.00 full reading). */
export function buretteReadingHundredths(object: LabObject): number {
  const contents = object.contents;
  if (contents.kind !== 'solution') return 0;
  const volume = clampNumber(contents.volumeMl, 0, BURETTE_CAPACITY_ML);
  return Math.round((BURETTE_CAPACITY_ML - volume) * 100);
}

export interface TableObjectArtProps {
  object: LabObject;
  /** World-unit cell origin and size. */
  x: number;
  y: number;
  size: number;
  artScale: number;
  /** True when the object is in hand or keyboard-focused. */
  highlight?: boolean;
  /** True when the object is the one currently in hand (shows the lifted badge). */
  held?: boolean;
  /** True while carrying when the held object can act on this target. */
  isValidTarget?: boolean;
  /** True while something else is in hand (the rest of the bench recedes). */
  demoted?: boolean;
}

function liquidLevel(volumeMl: number): number {
  const ratio = Math.max(0, Math.min(1, volumeMl / 120));
  return Math.round(ratio * 54);
}

function GlassTube(props: { object: LabObject }) {
  const { object } = props;
  const contents = object.contents;
  const level = contents.kind === 'solution' ? liquidLevel(contents.volumeMl) : contents.kind === 'powder' ? 14 : 0;
  const fill = contents.kind === 'solution' ? contents.tintHex ?? T.glassTint : T.card;
  return (
    <g transform="rotate(-5 50 50)">
      {/* hard comic shadow */}
      <path d="M40 18 L40 72 A18 18 0 0 0 76 72 L76 18 Z" fill={INK} />
      {/* glass */}
      <path
        d="M32 14 L32 68 A18 18 0 0 0 68 68 L68 14 Z"
        fill={T.glassTint}
        stroke={INK}
        strokeWidth={OUTLINE}
      />
      {level > 0 ? (
        <path
          d={`M36 ${86 - level} L36 68 A14 14 0 0 0 64 68 L64 ${86 - level} Z`}
          fill={fill}
          stroke={INK}
          strokeWidth={2}
        />
      ) : null}
      {contents.kind === 'powder' ? (
        <path d="M37 82 Q50 74 63 82 L63 84 L37 84 Z" fill={T.card} stroke={INK} strokeWidth={2} />
      ) : null}
      {/* rim */}
      <ellipse cx="50" cy="14" rx="18" ry="5.5" fill={T.elevated} stroke={INK} strokeWidth={OUTLINE} />
      {/* glass shine */}
      <path d="M38 30 L38 60" stroke={T.glassShine} strokeWidth={3} strokeLinecap="round" />
      {object.hot ? (
        <g stroke={T.accent} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.9}>
          <path d="M42 4 Q46 -4 42 -10" />
          <path d="M58 4 Q62 -4 58 -10" />
        </g>
      ) : null}
      {object.capped ? (
        <rect x="30" y="2" width="40" height="10" rx="4" fill={T.metalChampagne} stroke={INK} strokeWidth={2.6} />
      ) : null}
    </g>
  );
}

function ReagentBottle(props: { object: LabObject }) {
  const { object } = props;
  const plateLabel = formatPlateLabel(object.label, 11);
  return (
    <g>
      <rect x="19" y="28" width="64" height="62" rx="10" fill={INK} />
      <rect x="12" y="20" width="64" height="62" rx="10" fill={T.glassTint} stroke={INK} strokeWidth={OUTLINE} />
      {/* visible top face — the desk is seen at a gentle tilt */}
      <ellipse cx="44" cy="22" rx="32" ry="8" fill={T.elevated} stroke={INK} strokeWidth={OUTLINE} />
      {/* amber reagent body */}
      <path d="M16 52 L72 52 L72 74 Q72 78 68 78 L20 78 Q16 78 16 74 Z" fill={T.brass} stroke={INK} strokeWidth={2.4} />
      <path d="M20 56 L30 56 L30 74 L20 74 Z" fill={T.liquidGold} opacity={0.55} />
      {/* neck + cap */}
      <rect x="34" y="6" width="20" height="16" fill={T.metalChampagne} stroke={INK} strokeWidth={2.6} />
      <rect x="30" y="0" width="28" height="9" rx="4" fill={T.metalShade} stroke={INK} strokeWidth={2.6} />
      {/* label plate with the real public label */}
      <rect x="15" y="36" width="58" height="21" rx="5" fill={T.card} stroke={INK} strokeWidth={2.2} />
      <text
        x="44"
        y="49.6"
        textAnchor="middle"
        fill={INK}
        fontSize="7.2"
        fontWeight="700"
        pointerEvents="bounding-box"
        style={{ fontFamily: T.displayFont }}
      >
        {plateLabel}
      </text>
    </g>
  );
}

function WashBottleArt(props: { object: LabObject }) {
  const { object } = props;
  const plateLabel = formatPlateLabel(object.label, 11);
  return (
    <g>
      <rect x="19" y="34" width="58" height="56" rx="12" fill={INK} />
      <rect x="12" y="26" width="58" height="56" rx="12" fill={T.elevated} stroke={INK} strokeWidth={OUTLINE} />
      <ellipse cx="41" cy="28" rx="29" ry="7" fill={T.card} stroke={INK} strokeWidth={OUTLINE} />
      <path d="M18 58 L64 58 L64 74 Q64 80 58 80 L24 80 Q18 80 18 74 Z" fill={T.liquidPale} stroke={INK} strokeWidth={2.2} />
      {/* label plate with the real public label */}
      <rect x="14" y="37" width="54" height="19" rx="5" fill={T.card} stroke={INK} strokeWidth={2.2} />
      <text
        x="41"
        y="50.2"
        textAnchor="middle"
        fill={INK}
        fontSize="7.1"
        fontWeight="700"
        pointerEvents="bounding-box"
        style={{ fontFamily: T.displayFont }}
      >
        {plateLabel}
      </text>
      {/* spout */}
      <path
        d="M56 30 Q86 22 88 4"
        fill="none"
        stroke={INK}
        strokeWidth={7}
        strokeLinecap="round"
      />
      <path
        d="M56 30 Q86 22 88 4"
        fill="none"
        stroke={T.metalChampagne}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <rect x="30" y="14" width="16" height="12" rx="4" fill={T.metalShade} stroke={INK} strokeWidth={2.4} />
    </g>
  );
}

function SaltContainer(props: { object: LabObject }) {
  const { object } = props;
  const plateLabel = formatPlateLabel(object.label, 10);
  return (
    <g>
      <rect x="17" y="34" width="68" height="56" rx="12" fill={INK} />
      <rect x="10" y="26" width="68" height="56" rx="12" fill={T.glassTint} stroke={INK} strokeWidth={OUTLINE} />
      <ellipse cx="44" cy="28" rx="34" ry="9" fill={T.elevated} stroke={INK} strokeWidth={OUTLINE} />
      {/* the sample: a neutral white solid, never a species colour */}
      <path d="M16 60 Q44 50 72 60 L72 74 Q72 78 68 78 L20 78 Q16 78 16 74 Z" fill={T.card} stroke={INK} strokeWidth={2.2} />
      <rect x="15" y="38" width="58" height="20" rx="5" fill={T.card} stroke={INK} strokeWidth={2.2} />
      <text
        x="44"
        y="51.6"
        textAnchor="middle"
        fill={INK}
        fontSize="7.2"
        fontWeight="700"
        pointerEvents="bounding-box"
        style={{ fontFamily: T.displayFont }}
      >
        {plateLabel}
      </text>
      <rect x="30" y="14" width="28" height="14" rx="5" fill={T.metalShade} stroke={INK} strokeWidth={2.6} />
    </g>
  );
}

function Burner(props: { object: LabObject }) {
  const lit = props.object.lit;
  return (
    <g>
      <ellipse cx="52" cy="86" rx="34" ry="12" fill={INK} />
      <ellipse cx="46" cy="78" rx="34" ry="12" fill={T.metalShade} stroke={INK} strokeWidth={OUTLINE} />
      <rect x="38" y="42" width="16" height="36" rx="5" fill={T.metalChampagne} stroke={INK} strokeWidth={OUTLINE} />
      <rect x="30" y="34" width="32" height="12" rx="4" fill={T.metalSand} stroke={INK} strokeWidth={2.6} />
      {lit ? (
        <g className="animate-pulse">
          <path
            d="M46 34 Q34 22 46 6 Q58 22 46 34 Z"
            fill={T.accent}
            stroke={INK}
            strokeWidth={2.4}
          />
          <path d="M46 32 Q40 24 46 14 Q52 24 46 32 Z" fill={T.mango} />
        </g>
      ) : null}
    </g>
  );
}

function WireGauze() {
  return (
    <g>
      <rect x="14" y="24" width="72" height="52" rx="4" fill={INK} />
      <rect x="8" y="16" width="72" height="52" rx="4" fill={T.metalChampagne} stroke={INK} strokeWidth={OUTLINE} />
      <path
        d="M20 20 L20 64 M32 20 L32 64 M44 20 L44 64 M56 20 L56 64 M68 20 L68 64 M8 30 L80 30 M8 42 L80 42 M8 54 L80 54"
        stroke={INK}
        strokeWidth={1.4}
        opacity={0.55}
      />
    </g>
  );
}

function GlassRod() {
  return (
    <g transform="rotate(-28 50 50)">
      <rect x="42" y="6" width="14" height="88" rx="7" fill={INK} />
      <rect x="36" y="2" width="14" height="88" rx="7" fill={T.glassTint} stroke={INK} strokeWidth={OUTLINE} />
      <path d="M40 14 L40 74" stroke={T.glassShine} strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

function Dropper() {
  return (
    <g>
      <rect x="40" y="20" width="20" height="70" rx="8" fill={INK} />
      <rect x="34" y="14" width="20" height="70" rx="8" fill={T.glassTint} stroke={INK} strokeWidth={OUTLINE} />
      <ellipse cx="44" cy="14" rx="13" ry="10" fill={T.metalShade} stroke={INK} strokeWidth={OUTLINE} />
      <path d="M34 40 Q44 46 54 40 L54 66 L34 66 Z" fill={T.liquidGold} opacity={0.5} />
    </g>
  );
}

function WatchGlass() {
  return (
    <g>
      <path d="M14 44 Q50 92 86 44 Z" fill={INK} />
      <path d="M8 36 Q50 84 92 36 Z" fill={T.glassTint} stroke={INK} strokeWidth={OUTLINE} />
      <path d="M24 44 Q50 74 74 44" fill="none" stroke={T.glassShine} strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

function TubeHolder() {
  return (
    <g transform="rotate(14 50 50)">
      <rect x="20" y="28" width="54" height="14" rx="7" fill={INK} />
      <rect x="14" y="20" width="54" height="14" rx="7" fill={T.metalSand} stroke={INK} strokeWidth={OUTLINE} />
      <rect x="24" y="40" width="14" height="54" rx="7" fill={T.metalShade} stroke={INK} strokeWidth={2.6} />
      <ellipse cx="31" cy="92" rx="10" ry="6" fill={T.metalChampagne} stroke={INK} strokeWidth={2.4} />
    </g>
  );
}

function BuretteArt(props: { object: LabObject }) {
  const { object } = props;
  const contents = object.contents;
  const level =
    contents.kind === 'solution'
      ? clampNumber(contents.volumeMl / BURETTE_CAPACITY_ML, 0, 1)
      : 0;
  const tint = contents.kind === 'solution' ? contents.tintHex ?? T.glassTint : T.glassTint;
  const meniscus = contents.kind === 'solution' ? contents.meniscus ?? 'lower' : 'lower';
  const graduationTicks = Array.from({ length: 12 }, (_, index) => ({
    y: 15 + index * 5,
    major: index % 4 === 0,
  }));
  return (
    <g>
      {/* retort stand base + rod */}
      <ellipse cx="30" cy="90" rx="26" ry="8" fill={INK} />
      <rect x="8" y="82" width="44" height="11" rx="5" fill={T.metalSand} stroke={INK} strokeWidth={OUTLINE} />
      <rect x="22" y="11" width="8" height="74" rx="3" fill={T.metalChampagne} stroke={INK} strokeWidth={2.6} />
      <circle cx="26" cy="10" r="5" fill={T.accent} stroke={INK} strokeWidth={2.4} />
      {/* clamp arms */}
      <rect x="28" y="26" width="18" height="6" rx="3" fill={T.metalSand} stroke={INK} strokeWidth={2.2} />
      <rect x="28" y="54" width="18" height="6" rx="3" fill={T.metalSand} stroke={INK} strokeWidth={2.2} />
      {/* graduated glass column */}
      <rect x="44" y="8" width="22" height="68" rx="6" fill={T.glassTint} stroke={INK} strokeWidth={OUTLINE} />
      {contents.kind === 'solution' && level > 0 ? (
        <MeniscusFill
          x={47}
          y={11}
          width={16}
          height={62}
          level={level}
          meniscus={meniscus}
          curveDepth={4}
          fillColor={tint}
          surfaceColor={T.liquidPale}
          bottomRadius={3}
        />
      ) : null}
      <g stroke={INK} strokeWidth={1.6} strokeLinecap="round">
        {graduationTicks.map((tick) => (
          <line
            key={'burette-grad-' + tick.y}
            x1={58}
            y1={tick.y}
            x2={tick.major ? 64 : 61}
            y2={tick.y}
          />
        ))}
      </g>
      <path d="M49 16 L49 58" stroke={T.glassShine} strokeWidth={2.6} strokeLinecap="round" />
      {/* stopcock key + tip */}
      <rect x="46" y="76" width="18" height="8" rx="3" fill={T.metalChampagne} stroke={INK} strokeWidth={2.4} />
      <rect x="66" y="72" width="13" height="15" rx="4" fill={T.accentDeep} stroke={INK} strokeWidth={2.4} />
      <circle cx="72.5" cy="79.5" r="2.4" fill={T.mango} />
      <path d="M52 84 L58 84 L56 95 L54 95 Z" fill={T.glassTint} stroke={INK} strokeWidth={2.2} />
    </g>
  );
}

function ConicalFlaskArt(props: { object: LabObject }) {
  const { object } = props;
  const contents = object.contents;
  const ratio =
    contents.kind === 'solution'
      ? clampNumber(contents.volumeMl / FLASK_CAPACITY_ML, 0, 1)
      : 0;
  const tint = contents.kind === 'solution' ? contents.tintHex ?? T.liquidPale : T.liquidPale;
  const neckLeft = 43;
  const neckRight = 57;
  const neckBottom = 38;
  const baseY = 82;
  const baseLeft = 23;
  const baseRight = 77;
  const surfaceY = baseY - ratio * (baseY - neckBottom);
  const widthAt = (y: number) => {
    const t = clampNumber((y - neckBottom) / (baseY - neckBottom), 0, 1);
    return {
      left: neckLeft + (baseLeft - neckLeft) * t,
      right: neckRight + (baseRight - neckRight) * t,
    };
  };
  const surface = widthAt(surfaceY);
  return (
    <g>
      {/* white tile plate baked under the flask */}
      <rect x="12" y="83" width="76" height="10" rx="3" fill={T.card} stroke={INK} strokeWidth={2.4} />
      <line x1="20" y1="88" x2="44" y2="88" stroke={T.sand} strokeWidth="2" strokeLinecap="round" />
      {/* conical glass body */}
      <path
        d="M43 38 L23 78 Q21 82 27 82 L73 82 Q79 82 77 78 L57 38 Z"
        fill={T.card}
        stroke={INK}
        strokeWidth={OUTLINE}
        strokeLinejoin="round"
      />
      {contents.kind === 'solution' && ratio > 0 ? (
        <g>
          <path
            d={
              'M ' +
              surface.left.toFixed(2) +
              ' ' +
              surfaceY.toFixed(2) +
              ' L 27 80 L 73 80 L ' +
              surface.right.toFixed(2) +
              ' ' +
              surfaceY.toFixed(2) +
              ' Z'
            }
            fill={tint}
          />
          <line x1={surface.left + 1} y1={surfaceY} x2={surface.right - 1} y2={surfaceY} stroke={T.glassEdge} strokeWidth={2} strokeLinecap="round" />
        </g>
      ) : null}
      {/* neck + lip */}
      <rect x="43" y="18" width="14" height="24" fill={T.card} stroke={INK} strokeWidth={OUTLINE} />
      <rect x="38" y="14" width="24" height="8" rx="4" fill={T.card} stroke={INK} strokeWidth={2.6} />
      <path d="M36 66 L48 50" stroke={T.glassShine} strokeWidth={3} strokeLinecap="round" />
      <path d="M33 74 L37 69" stroke={T.glassEdge} strokeWidth={2} strokeLinecap="round" />
      {object.hot ? (
        <g stroke={T.accent} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.9}>
          <path d="M46 8 Q50 0 46 -6" />
          <path d="M56 8 Q60 0 56 -6" />
        </g>
      ) : null}
    </g>
  );
}

function PipetteArt(props: { object: LabObject }) {
  const { object } = props;
  const contents = object.contents;
  const filled = contents.kind === 'solution' && contents.volumeMl > 0;
  const tint = contents.kind === 'solution' ? contents.tintHex ?? T.glassTint : T.glassTint;
  return (
    <g>
      <path d="M46 72 L54 72 L52 94 L48 94 Z" fill={T.glassTint} stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
      <rect x="45" y="8" width="10" height="66" rx="4" fill={T.glassTint} stroke={INK} strokeWidth={2.6} />
      <ellipse cx="50" cy="40" rx="13" ry="16" fill={T.glassTint} stroke={INK} strokeWidth={2.6} />
      {filled ? (
        <g>
          <rect x="48" y="56" width="4" height="16" fill={tint} />
          <ellipse cx="50" cy="40" rx="9" ry="12" fill={tint} />
          <path d="M47 68 L53 68 L51.5 88 L48.5 88 Z" fill={tint} opacity={0.85} />
        </g>
      ) : null}
      <rect x="42" y="3" width="16" height="6" rx="3" fill={T.metalShade} stroke={INK} strokeWidth={2.2} />
      <line x1="45" y1="62" x2="55" y2="62" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      <line x1="45" y1="66" x2="55" y2="66" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M47 16 L47 26" stroke={T.glassShine} strokeWidth="2.4" strokeLinecap="round" />
    </g>
  );
}

function CalorimeterArt(props: { object: LabObject }) {
  const { object } = props;
  const contents = object.contents;
  const ratio =
    contents.kind === 'solution' ? clampNumber(contents.volumeMl / 120, 0, 1) : 0;
  const tint = contents.kind === 'solution' ? contents.tintHex ?? T.liquidPale : T.liquidPale;
  const bodyTop = 30;
  const bodyBottom = 84;
  const surfaceY = bodyBottom - ratio * (bodyBottom - bodyTop);
  return (
    <g>
      {/* hard comic shadow */}
      <ellipse cx="54" cy="88" rx="32" ry="7" fill={INK} />
      {/* two side handles */}
      <path
        d="M18 44 Q6 44 6 56 Q6 68 18 68"
        fill="none"
        stroke={INK}
        strokeWidth={OUTLINE}
        strokeLinecap="round"
      />
      <path
        d="M82 44 Q94 44 94 56 Q94 68 82 68"
        fill="none"
        stroke={INK}
        strokeWidth={OUTLINE}
        strokeLinecap="round"
      />
      <path d="M18 46 Q9 46 9 56 Q9 66 18 66" fill="none" stroke={T.brass} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M82 46 Q91 46 91 56 Q91 66 82 66" fill="none" stroke={T.brass} strokeWidth={2.4} strokeLinecap="round" />
      {/* cylindrical metal body */}
      <rect
        x="18"
        y={bodyTop}
        width="64"
        height={bodyBottom - bodyTop}
        rx="10"
        fill={T.brass}
        stroke={INK}
        strokeWidth={OUTLINE}
      />
      <rect x="18" y="52" width="64" height="14" fill={T.metalDeep} opacity={0.35} />
      {contents.kind === 'solution' && ratio > 0 ? (
        <rect
          x="22"
          y={surfaceY}
          width="56"
          height={Math.max(0, bodyBottom - 4 - surfaceY)}
          rx="6"
          fill={tint}
          stroke={INK}
          strokeWidth={2}
        />
      ) : null}
      <path d="M25 36 L25 74" stroke={T.card} strokeWidth={3} strokeLinecap="round" opacity={0.55} />
      {/* thick rim with the lid plate baked on */}
      <ellipse cx="50" cy={bodyTop} rx="32" ry="8" fill={T.metalDeep} stroke={INK} strokeWidth={OUTLINE} />
      <rect x="26" y="14" width="48" height="14" rx="5" fill={T.accentDeep} stroke={INK} strokeWidth={OUTLINE} />
      {/* glass stirrer stub */}
      <rect x="56" y="4" width="7" height="30" rx="3" fill={T.glassTint} stroke={INK} strokeWidth={2.4} />
      {object.hot ? (
        <g stroke={T.accent} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.9}>
          <path d="M34 10 Q30 2 34 -4" />
          <path d="M42 10 Q38 2 42 -4" />
        </g>
      ) : null}
    </g>
  );
}

function ThermometerArt(props: { object: LabObject }) {
  const { object } = props;
  const reading = clampNumber(readingOf(object), 0, 100);
  const columnTop = 14;
  const columnBottom = 76;
  const height = columnBottom - columnTop;
  const fillHeight = (reading / 100) * height;
  const levelY = columnBottom - fillHeight;
  const ticks = Array.from({ length: 9 }, (_, index) => ({
    y: 18 + index * 7,
    major: index % 2 === 0,
  }));
  return (
    <g>
      {/* warm backing plate */}
      <rect
        x="28"
        y="4"
        width="52"
        height="94"
        rx="10"
        fill={T.metalChampagne}
        stroke={INK}
        strokeWidth={OUTLINE}
      />
      {/* glass stem */}
      <rect x="42" y="10" width="18" height="70" rx="9" fill={T.glassTint} stroke={INK} strokeWidth={2.6} />
      {/* mercury column */}
      {fillHeight > 0 ? (
        <rect x="46" y={levelY} width="10" height={fillHeight} rx="4" fill={T.alert} />
      ) : null}
      {/* bulb */}
      <circle cx="51" cy="84" r="10" fill={T.alert} stroke={INK} strokeWidth={2.6} />
      <path d="M47 80 Q48 78 50 78" stroke={T.card} strokeWidth="2" strokeLinecap="round" fill="none" />
      {/* warm tick marks (ink only, no numerals in the table art) */}
      <g stroke={INK} strokeWidth={1.8} strokeLinecap="round">
        {ticks.map((tick) => (
          <line
            key={'thermo-tick-' + tick.y}
            x1="61"
            y1={tick.y}
            x2={tick.major ? 71 : 66}
            y2={tick.y}
          />
        ))}
      </g>
    </g>
  );
}

function StopclockArt(props: { object: LabObject }) {
  const { object } = props;
  const reading = clampNumber(readingOf(object), 0, 6);
  const handAngle = (reading / 6) * 360;
  const ticks = Array.from({ length: 12 }, (_, index) => index * 30);
  return (
    <g>
      {/* hard comic shadow */}
      <circle cx="54" cy="56" r="38" fill={INK} />
      {/* crown button */}
      <rect x="44" y="4" width="16" height="13" rx="4" fill={T.metalChampagne} stroke={INK} strokeWidth={2.6} />
      {/* warm metal ring */}
      <circle cx="50" cy="52" r="36" fill={T.metalChampagne} stroke={INK} strokeWidth={OUTLINE} />
      {/* cream dial face */}
      <circle cx="50" cy="52" r="27" fill={T.card} stroke={INK} strokeWidth={2.4} />
      {/* minute ticks */}
      <g stroke={INK} strokeLinecap="round">
        {ticks.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const inner = deg % 90 === 0 ? 19 : 22;
          const sin = Math.sin(rad);
          const cos = Math.cos(rad);
          return (
            <line
              key={'stopclock-tick-' + deg}
              x1={50 + sin * inner}
              y1={52 - cos * inner}
              x2={50 + sin * 25}
              y2={52 - cos * 25}
              strokeWidth={deg % 90 === 0 ? 2.4 : 1.6}
            />
          );
        })}
      </g>
      {/* one hand driven by the instrument display value (0..6 -> 0..360 degrees) */}
      <g transform={'rotate(' + handAngle + ' 50 52)'}>
        <line x1="50" y1="52" x2="50" y2="31" stroke={T.accentDeep} strokeWidth="4" strokeLinecap="round" />
      </g>
      <circle cx="50" cy="52" r="4" fill={T.accentDeep} stroke={INK} strokeWidth={2} />
    </g>
  );
}

/**
 * Memoised object art. Props are the object identity plus its layout cell, so a pointer
 * frame that only moves the carry chip never re-renders the whole bench.
 */
export const TableObjectArt = memo(function TableObjectArt(props: TableObjectArtProps) {
  const { object, x, y, size, artScale, highlight, held, isValidTarget, demoted } = props;
  const draw = size * artScale;
  const scale = draw / 100;
  const originX = x + (size - draw) / 2;
  const originY = y + (size - draw) / 2;
  const plateLabel = formatPlateLabel(object.label, 13);

  let art: React.ReactNode = null;
  switch (object.kind) {
    case 'reagent-bottle':
      art = <ReagentBottle object={object} />;
      break;
    case 'wash-bottle':
      art = <WashBottleArt object={object} />;
      break;
    case 'salt-container':
      art = <SaltContainer object={object} />;
      break;
    case 'test-tube':
    case 'beaker':
      art = <GlassTube object={object} />;
      break;
    case 'burner':
      art = <Burner object={object} />;
      break;
    case 'wire-gauze':
      art = <WireGauze />;
      break;
    case 'glass-rod':
      art = <GlassRod />;
      break;
    case 'dropper':
      art = <Dropper />;
      break;
    case 'watch-glass':
      art = <WatchGlass />;
      break;
    case 'tube-holder':
    case 'tube-rack':
      art = <TubeHolder />;
      break;
    case 'burette':
      art = <BuretteArt object={object} />;
      break;
    case 'conical-flask':
      art = <ConicalFlaskArt object={object} />;
      break;
    case 'pipette':
      art = <PipetteArt object={object} />;
      break;
    case 'calorimeter':
      art = <CalorimeterArt object={object} />;
      break;
    case 'thermometer':
      art = <ThermometerArt object={object} />;
      break;
    case 'stopclock':
      art = <StopclockArt object={object} />;
      break;
  }

  return (
    <g
      transform={`translate(${originX} ${originY}) scale(${scale})`}
      opacity={demoted && !highlight && !isValidTarget ? 0.72 : 1}
      data-lt-object-art={object.kind}
    >
      {art}
      {/* Compact opaque name plate under the object, legible in light and dark themes */}
      <g data-lt-name-plate="true">
        <rect x="-3" y="79" width="106" height="20" rx="6" fill={T.cream} stroke={INK} strokeWidth={1.8} />
        <text
          x="50"
          y="93.6"
          textAnchor="middle"
          fill={INK}
          fontSize="12.4"
          fontWeight="700"
          pointerEvents="bounding-box"
          style={{ fontFamily: T.displayFont }}
        >
          {plateLabel}
        </text>
      </g>
      {isValidTarget && !highlight ? (
        <rect
          x="1.5"
          y="1.5"
          width="97"
          height="97"
          rx="14"
          fill="none"
          stroke={T.palm}
          strokeWidth={4}
          strokeDasharray="8 6"
          strokeLinecap="round"
        />
      ) : null}
      {highlight ? (
        <rect
          x="2"
          y="-6"
          width="96"
          height="102"
          rx="14"
          fill="none"
          stroke={T.mango}
          strokeWidth={5}
        />
      ) : null}
      {held ? (
        <g data-lt-in-hand="true">
          <rect x="14" y="-6" width="72" height="19" rx="9.5" fill={T.mango} stroke={INK} strokeWidth={2.4} />
          <text
            x="50"
            y="8.4"
            textAnchor="middle"
            fill={INK}
            fontSize="11.5"
            fontWeight="700"
            pointerEvents="bounding-box"
            style={{ fontFamily: T.displayFont }}
          >
            In hand
          </text>
        </g>
      ) : null}
    </g>
  );
});

/**
 * Magnified meniscus gauge for a graduated column (100 x 100 local box). The liquid surface
 * sits at the centre; graduations every 0.05 mL and numerals every 0.10 mL stay inside a
 * +/-0.32 mL window around the reading. In Exam Test only the scale and its tick numerals
 * render (`showReadout` false): no readout chip, no colour word, no meniscus name.
 */
export const BuretteGauge = memo(function BuretteGauge({
  object,
  showReadout,
}: {
  object: LabObject;
  showReadout: boolean;
}) {
  const contents = object.contents;
  const reading = buretteReadingHundredths(object);
  const tint = contents.kind === 'solution' ? contents.tintHex ?? T.glassTint : T.glassTint;
  const meniscus = contents.kind === 'solution' ? contents.meniscus ?? 'lower' : 'lower';
  const colX = 26;
  const colW = 40;
  const colTop = 8;
  const colBottom = 92;
  const surfaceY = 50;
  const pxPerHundredth = 84 / 64;
  const ticks: Array<{ hundredths: number; y: number; major: boolean; label: string | null }> = [];
  const first = Math.max(0, Math.ceil((reading - 32) / 5) * 5);
  const last = Math.min(5000, Math.floor((reading + 32) / 5) * 5);
  for (let hundredths = first; hundredths <= last; hundredths += 5) {
    ticks.push({
      hundredths,
      y: surfaceY + (hundredths - reading) * pxPerHundredth,
      major: hundredths % 10 === 0,
      label: hundredths % 10 === 0 ? (hundredths / 100).toFixed(1) : null,
    });
  }
  return (
    <g data-burette-gauge="true">
      <rect x={colX} y={colTop} width={colW} height={colBottom - colTop} rx="5" fill={T.elevated} />
      <MeniscusFill
        x={colX + 3}
        y={surfaceY}
        width={colW - 6}
        height={colBottom - surfaceY - 3}
        level={1}
        meniscus={meniscus}
        curveDepth={6}
        fillColor={tint}
        surfaceColor={T.liquidPale}
        bottomRadius={2}
      />
      <line x1={colX} y1={colTop - 1} x2={colX} y2={colBottom + 1} stroke={INK} strokeWidth={3} strokeLinecap="round" />
      <line x1={colX + colW} y1={colTop - 1} x2={colX + colW} y2={colBottom + 1} stroke={INK} strokeWidth={3} strokeLinecap="round" />
      <rect x={colX} y={colTop} width={colW} height={colBottom - colTop} rx="5" fill="none" stroke={INK} strokeWidth={3} />
      {ticks.map((tick) => (
        <line
          key={'gauge-tick-' + tick.hundredths}
          x1={colX + colW}
          y1={tick.y}
          x2={colX + colW + (tick.major ? 11 : 6)}
          y2={tick.y}
          stroke={INK}
          strokeWidth={tick.major ? 1.6 : 1}
          strokeLinecap="round"
        />
      ))}
      {ticks.map((tick) =>
        tick.label !== null ? (
          <text
            key={'gauge-label-' + tick.hundredths}
            x={colX + colW + 13}
            y={tick.y + 3}
            textAnchor="start"
            fill={INK}
            fontSize="9.2"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            {tick.label}
          </text>
        ) : null,
      )}
      <path
        d={
          'M ' +
          (colX - 3) +
          ' ' +
          (surfaceY - 4) +
          ' l -3 4 l 3 4 M ' +
          (colX - 3) +
          ' ' +
          (surfaceY + 4) +
          ' l -3 -4 l 3 -4'
        }
        fill="none"
        stroke={T.accentDeep}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {showReadout ? (
        <g data-gauge-readout="true">
          <rect x="10" y="1.5" width="80" height="17" rx="6" fill={T.cream} stroke={INK} strokeWidth="1.8" />
          <text
            x="50"
            y="13.4"
            textAnchor="middle"
            fill={INK}
            fontSize="9.4"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            {(reading / 100).toFixed(2) + ' mL'}
          </text>
        </g>
      ) : null}
    </g>
  );
});

/**
 * Magnified thermometer scale for a direct-reading instrument (100 x 100 local box). The
 * reading sits at the centre; half-degree ticks and every-two-degree labels fill a
 * +/-6 degree window. The optional chip shows the numeric readout when `showReadout`.
 */
export const ThermometerGauge = memo(function ThermometerGauge({
  object,
  showReadout,
}: {
  object: LabObject;
  showReadout: boolean;
}) {
  const reading = clampNumber(readingOf(object), -40, 160);
  const colX = 18;
  const colW = 22;
  const colTop = 8;
  const colBottom = 92;
  const centreY = 50;
  const pxPerDegree = 6.4;
  const halfSpanDegrees = 6;
  const ticks: Array<{ tenths: number; y: number; major: boolean; label: string | null }> = [];
  const firstTenths = Math.ceil(((reading - halfSpanDegrees) * 10) / 5) * 5;
  const lastTenths = Math.floor(((reading + halfSpanDegrees) * 10) / 5) * 5;
  for (let tenths = firstTenths; tenths <= lastTenths; tenths += 5) {
    const value = tenths / 10;
    const y = centreY - (value - reading) * pxPerDegree;
    if (y < colTop || y > colBottom) continue;
    const major = tenths % 10 === 0;
    const label = tenths % 20 === 0 ? String(Math.round(value)) : null;
    ticks.push({ tenths, y, major, label });
  }
  return (
    <g data-thermometer-gauge="true">
      <rect x={colX} y={colTop} width={colW} height={colBottom - colTop} rx="5" fill={T.glassTint} />
      <rect
        x={colX + 3}
        y={centreY}
        width={colW - 6}
        height={colBottom - 3 - centreY}
        rx="3"
        fill={T.alert}
      />
      <line x1={colX} y1={colTop - 1} x2={colX} y2={colBottom + 1} stroke={INK} strokeWidth={3} strokeLinecap="round" />
      <line
        x1={colX + colW}
        y1={colTop - 1}
        x2={colX + colW}
        y2={colBottom + 1}
        stroke={INK}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <rect
        x={colX}
        y={colTop}
        width={colW}
        height={colBottom - colTop}
        rx="5"
        fill="none"
        stroke={INK}
        strokeWidth={3}
      />
      <line
        x1={colX}
        y1={centreY}
        x2={colX + colW}
        y2={centreY}
        stroke={T.accentDeep}
        strokeWidth={1.4}
        strokeDasharray="3 2"
      />
      {ticks.map((tick) => (
        <line
          key={'thermo-gauge-tick-' + tick.tenths}
          x1={colX + colW}
          y1={tick.y}
          x2={colX + colW + (tick.major ? 11 : 6)}
          y2={tick.y}
          stroke={INK}
          strokeWidth={tick.major ? 1.6 : 1}
          strokeLinecap="round"
        />
      ))}
      {ticks.map((tick) =>
        tick.label !== null ? (
          <text
            key={'thermo-gauge-label-' + tick.tenths}
            x={colX + colW + 13}
            y={tick.y + 3}
            textAnchor="start"
            fill={INK}
            fontSize="9.2"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            {tick.label}
          </text>
        ) : null,
      )}
      <path
        d={
          'M ' +
          (colX - 3) +
          ' ' +
          (centreY - 4) +
          ' l -3 4 l 3 4 M ' +
          (colX - 3) +
          ' ' +
          (centreY + 4) +
          ' l -3 -4 l 3 -4'
        }
        fill="none"
        stroke={T.accentDeep}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {showReadout ? (
        <g data-gauge-readout="true">
          <rect x="10" y="1.5" width="80" height="17" rx="6" fill={T.cream} stroke={INK} strokeWidth="1.8" />
          <text
            x="50"
            y="13.4"
            textAnchor="middle"
            fill={INK}
            fontSize="9.4"
            fontWeight="700"
            style={{ fontFamily: T.tickFont, fontVariantNumeric: 'tabular-nums' }}
          >
            {reading.toFixed(1) + ' °C'}
          </text>
        </g>
      ) : null}
    </g>
  );
});

export interface OutcomeGlyphProps {
  glyph: ReactionGlyph;
  /** Rendered size in CSS px. */
  size?: number;
}

/** Outcome pictograms: bubbles, precipitate clusters, fume plumes, swatches, squiggles. */
export const OutcomeGlyph = memo(function OutcomeGlyph(props: OutcomeGlyphProps) {
  const { glyph, size = 48 } = props;
  const tint = glyph.tintHex;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      {glyph.shape === 'bubbles' ? (
        <g stroke={T.ink} strokeWidth={2.4}>
          <circle cx="20" cy="42" r="9" fill={tint} />
          <circle cx="40" cy="30" r="7" fill={tint} />
          <circle cx="44" cy="48" r="5" fill={tint} />
          <circle cx="24" cy="22" r="4" fill={tint} />
        </g>
      ) : null}
      {glyph.shape === 'ppt-cluster' ? (
        <g stroke={T.ink} strokeWidth={2.2}>
          <circle cx="20" cy="40" r="8" fill={tint} />
          <circle cx="38" cy="44" r="7" fill={tint} />
          <circle cx="30" cy="24" r="6" fill={tint} />
          <circle cx="46" cy="26" r="5" fill={tint} />
        </g>
      ) : null}
      {glyph.shape === 'fume-plume' ? (
        <g fill={tint} stroke={T.ink} strokeWidth={2.2}>
          <path d="M24 54 Q14 38 26 26 Q36 16 30 4" fill="none" strokeWidth={7} strokeLinecap="round" />
          <path d="M40 54 Q30 38 42 26 Q52 16 46 4" fill="none" strokeWidth={7} strokeLinecap="round" />
        </g>
      ) : null}
      {glyph.shape === 'swatch' ? (
        <g>
          <rect x="8" y="16" width="52" height="38" rx="10" fill={T.ink} />
          <rect x="4" y="10" width="52" height="38" rx="10" fill={tint} stroke={T.ink} strokeWidth={2.6} />
        </g>
      ) : null}
      {glyph.shape === 'smell-squiggle' ? (
        <g fill="none" stroke={tint} strokeWidth={5} strokeLinecap="round">
          <path d="M10 40 Q18 26 26 40 Q34 54 42 40 Q50 26 56 38" />
          <path d="M10 22 Q18 8 26 22 Q34 36 42 22" strokeWidth={3.4} />
        </g>
      ) : null}
      {glyph.shape === 'flame-tongue' ? (
        <g>
          <path d="M32 58 Q14 44 32 8 Q50 44 32 58 Z" fill={tint} stroke={T.ink} strokeWidth={2.6} />
          <path d="M32 52 Q22 42 32 22 Q42 42 32 52 Z" fill={T.mango} />
        </g>
      ) : null}
      {glyph.shape === 'clear' ? (
        <circle cx="32" cy="32" r="18" fill="none" stroke={tint} strokeWidth={3} strokeDasharray="6 6" />
      ) : null}
    </svg>
  );
});
