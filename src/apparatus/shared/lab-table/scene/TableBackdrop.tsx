/**
 * Shared room backdrop art for the lab-table scene (MIT License).
 *
 * Five calm decorative layers behind the bench objects, back to front: a tiled wall
 * splash-back, the floor band below the desk edge, one wooden plank under every shelf
 * row, the warm wood desk top and a dressed bench (mat, towel roll, pen cup, record
 * book). Every colour is a shared warm instrument token; the markup is pure static SVG
 * with no words, no ids and no motion.
 */
import { memo } from 'react';
import { APPARATUS_TOKENS as T } from '../../tokens';
import { TABLE_VIEWBOX, type DeskPlane, type TableLayout } from './geometry';

export const BACKDROP_TILE_PITCH = 120;
export const BACKDROP_TILE_GAP = 4;
export const BACKDROP_PLANK_OVERLAP = 12;
export const BACKDROP_PLANK_HEIGHT = 26;
export const BACKDROP_PLANK_INSET = 40;
export const BACKDROP_FLOOR_SEAM_STEP = 96;
export const BACKDROP_FLOOR_FIRST_SEAM = 48;
export const BACKDROP_DRESSING_MIN_FREE = 180;
export const BACKDROP_DRESSING_TOP_INSET = 16;
export const BACKDROP_DESK_EDGE_MARGIN = 20;
export const BACKDROP_FRAME_OUTLINE = 3;

export interface BackdropAnchors {
  farY: number;
  nearY: number;
  farHalfWidth: number;
  nearHalfWidth: number;
  viewBoxHeight: number;
  shelfRowBaselines: readonly number[];
  benchBottom: number;
}

export interface BackdropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type BackdropDressingId = 'mat' | 'towel-roll' | 'pen-cup' | 'record-book';

export interface BackdropDressingPiece extends BackdropRect {
  id: BackdropDressingId;
  rotate?: number;
}

export interface BackdropPlan {
  wallBandHeight: number;
  tileColumns: number;
  tileRows: number;
  shelfPlanks: readonly BackdropRect[];
  deskPath: string;
  deskSeams: readonly { y: number; x1: number; x2: number }[];
  floorTop: number;
  floorSeams: readonly number[];
  freeTop: number;
  freeHeight: number;
  dressing: readonly BackdropDressingPiece[];
}

const TILE_MIN_HEIGHT = 8;
const TILE_RADIUS = 10;
const PLANK_RADIUS = 8;
const DESK_BEVEL_DEPTH = 26;
const DESK_LIP_DEPTH = 18;
const FLOOR_SHADOW_DEPTH = 10;
const FLOOR_SEAM_BOTTOM_GAP = 10;

/** Finite room-box fallbacks for any broken anchor. */
const SAFE_FAR_Y = 116;
const SAFE_NEAR_Y = 712;
const SAFE_VIEWBOX_HEIGHT = 760;
const SAFE_FAR_HALF_WIDTH = 470;
const SAFE_NEAR_HALF_WIDTH = 600;
const ROOM_MAX_FAR_Y = 2000;
const ROOM_MAX_NEAR_Y = 4000;
const ROOM_MAX_VIEWBOX_HEIGHT = 8000;

const DESK_SEAM_FRACTIONS: readonly number[] = [0.3, 0.54, 0.78];
const DESK_SEAM_MARGIN = 70;

/* Dressing anchors as fractions of the free foreground and the far half-width. */
const MAT_HALF_WIDTH_FACTOR = 0.72;
const MAT_TOP_FRACTION = 0.24;
const MAT_HEIGHT_FRACTION = 0.42;
const ROLL_OFFSET_FACTOR = 0.86;
const ROLL_TOP_FRACTION = 0.04;
const ROLL_HEIGHT_FRACTION = 0.36;
const ROLL_WIDTH_FACTOR = 0.6;
const CUP_OFFSET_FACTOR = 0.88;
const CUP_TOP_FRACTION = 0.1;
const CUP_HEIGHT_FRACTION = 0.26;
const CUP_WIDTH_FACTOR = 0.82;
const BOOK_OFFSET_FACTOR = 0.42;
const BOOK_CENTRE_FRACTION = 0.82;
const BOOK_WIDTH_FACTOR = 0.36;
const BOOK_HEIGHT_PER_WIDTH = 0.66;
const BOOK_MAX_HEIGHT_FRACTION = 0.3;
const BOOK_ROTATION = -6;

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function fallbackBenchBottom(desk: DeskPlane): number {
  return Number.isFinite(desk.farY) ? desk.farY + 20 : SAFE_FAR_Y + 20;
}

function halfWidthAt(anchors: BackdropAnchors, y: number): number {
  const span = anchors.nearY - anchors.farY;
  const progress = span > 0 ? (y - anchors.farY) / span : 0;
  return anchors.farHalfWidth + (anchors.nearHalfWidth - anchors.farHalfWidth) * progress;
}

interface NormalizedAnchors {
  farY: number;
  nearY: number;
  farHalfWidth: number;
  nearHalfWidth: number;
  viewBoxHeight: number;
  shelfRowBaselines: number[];
  benchBottom: number;
}

function normalizeAnchors(anchors: BackdropAnchors): NormalizedAnchors {
  const source = anchors ?? ({} as BackdropAnchors);
  const halfWidthLimit = TABLE_VIEWBOX.width / 2;
  const farY = Math.min(ROOM_MAX_FAR_Y, Math.max(0, finiteOr(source.farY, SAFE_FAR_Y)));
  const nearY = Math.min(ROOM_MAX_NEAR_Y, Math.max(farY, finiteOr(source.nearY, SAFE_NEAR_Y)));
  const viewBoxHeight = Math.min(
    ROOM_MAX_VIEWBOX_HEIGHT,
    Math.max(nearY, finiteOr(source.viewBoxHeight, SAFE_VIEWBOX_HEIGHT)),
  );
  const farHalfWidth = Math.min(
    halfWidthLimit,
    Math.max(0, finiteOr(source.farHalfWidth, SAFE_FAR_HALF_WIDTH)),
  );
  const nearHalfWidth = Math.min(
    halfWidthLimit,
    Math.max(0, finiteOr(source.nearHalfWidth, SAFE_NEAR_HALF_WIDTH)),
  );
  const rawBaselines = Array.isArray(source.shelfRowBaselines) ? source.shelfRowBaselines : [];
  const shelfRowBaselines = [...new Set(rawBaselines.filter((value) => Number.isFinite(value)))].sort(
    (a, b) => a - b,
  );
  const benchBottom = finiteOr(source.benchBottom, farY + 20);
  return { farY, nearY, farHalfWidth, nearHalfWidth, viewBoxHeight, shelfRowBaselines, benchBottom };
}

/**
 * Reads the room anchors a layout implies: the bottom edge of every shelf row and the
 * lowest bench cell. Missing or broken placements are skipped, never thrown on.
 */
export function deriveBackdropAnchors(
  layout: Pick<TableLayout, 'placements' | 'desk' | 'viewBoxHeight'>,
): { shelfRowBaselines: number[]; benchBottom: number } {
  const placements = layout && Array.isArray(layout.placements) ? layout.placements : [];
  const shelfBaselines = new Set<number>();
  let benchBottom = Number.NEGATIVE_INFINITY;
  for (const placement of placements) {
    if (!placement) continue;
    const bottom = placement.y + placement.size;
    if (!Number.isFinite(bottom)) continue;
    if (placement.zone === 'shelf') shelfBaselines.add(bottom);
    else if (placement.zone === 'bench') benchBottom = Math.max(benchBottom, bottom);
  }
  const fallback = layout && layout.desk ? fallbackBenchBottom(layout.desk) : SAFE_FAR_Y + 20;
  return {
    shelfRowBaselines: [...shelfBaselines].sort((a, b) => a - b),
    benchBottom: Number.isFinite(benchBottom) ? benchBottom : fallback,
  };
}

function planDressing(a: NormalizedAnchors, freeTop: number, freeHeight: number): BackdropDressingPiece[] {
  const cx = TABLE_VIEWBOX.width / 2;
  const halfWidth = a.farHalfWidth;
  const mat: BackdropDressingPiece = {
    id: 'mat',
    x: cx - MAT_HALF_WIDTH_FACTOR * halfWidth,
    y: freeTop + MAT_TOP_FRACTION * freeHeight,
    width: MAT_HALF_WIDTH_FACTOR * 2 * halfWidth,
    height: MAT_HEIGHT_FRACTION * freeHeight,
  };
  const rollHeight = ROLL_HEIGHT_FRACTION * freeHeight;
  const rollWidth = ROLL_WIDTH_FACTOR * rollHeight;
  const towelRoll: BackdropDressingPiece = {
    id: 'towel-roll',
    x: cx - ROLL_OFFSET_FACTOR * halfWidth - rollWidth / 2,
    y: freeTop + ROLL_TOP_FRACTION * freeHeight,
    width: rollWidth,
    height: rollHeight,
  };
  const cupHeight = CUP_HEIGHT_FRACTION * freeHeight;
  const cupWidth = CUP_WIDTH_FACTOR * cupHeight;
  const penCup: BackdropDressingPiece = {
    id: 'pen-cup',
    x: cx + CUP_OFFSET_FACTOR * halfWidth - cupWidth / 2,
    y: freeTop + CUP_TOP_FRACTION * freeHeight,
    width: cupWidth,
    height: cupHeight,
  };
  const bookHeight = Math.min(
    BOOK_HEIGHT_PER_WIDTH * BOOK_WIDTH_FACTOR * halfWidth,
    BOOK_MAX_HEIGHT_FRACTION * freeHeight,
  );
  const bookWidth = bookHeight / BOOK_HEIGHT_PER_WIDTH;
  const recordBook: BackdropDressingPiece = {
    id: 'record-book',
    x: cx - BOOK_OFFSET_FACTOR * halfWidth - bookWidth / 2,
    y: freeTop + BOOK_CENTRE_FRACTION * freeHeight - bookHeight / 2,
    width: bookWidth,
    height: bookHeight,
    rotate: BOOK_ROTATION,
  };
  return [mat, towelRoll, penCup, recordBook];
}

/** Pure room plan: every layer's geometry from the anchors, dressed only when the free foreground allows. */
export function planBackdrop(anchors: BackdropAnchors): BackdropPlan {
  const a = normalizeAnchors(anchors);
  const cx = TABLE_VIEWBOX.width / 2;
  const wallBandHeight = a.farY;
  const tileColumns = Math.max(1, Math.floor(TABLE_VIEWBOX.width / BACKDROP_TILE_PITCH));
  const tileRows = Math.max(1, Math.ceil((wallBandHeight - BACKDROP_TILE_GAP) / BACKDROP_TILE_PITCH));
  const shelfPlanks: BackdropRect[] = a.shelfRowBaselines.map((baseline) => ({
    x: BACKDROP_PLANK_INSET,
    y: baseline - BACKDROP_PLANK_OVERLAP,
    width: TABLE_VIEWBOX.width - BACKDROP_PLANK_INSET * 2,
    height: BACKDROP_PLANK_HEIGHT,
  }));
  const farL = cx - a.farHalfWidth;
  const farR = cx + a.farHalfWidth;
  const nearL = cx - a.nearHalfWidth;
  const nearR = cx + a.nearHalfWidth;
  const deskPath = `M${farL} ${a.farY} L${farR} ${a.farY} L${nearR} ${a.nearY} L${nearL} ${a.nearY} Z`;
  const deskSeams = DESK_SEAM_FRACTIONS.map((fraction) => {
    const y = a.farY + (a.nearY - a.farY) * fraction;
    const span = halfWidthAt(a, y);
    const x1 = cx - span + DESK_SEAM_MARGIN;
    const x2 = Math.max(x1, cx + span - DESK_SEAM_MARGIN);
    return { y, x1, x2 };
  });
  const floorTop = a.nearY;
  const floorSeams: number[] = [];
  for (
    let seam = floorTop + BACKDROP_FLOOR_FIRST_SEAM;
    seam < a.viewBoxHeight - FLOOR_SEAM_BOTTOM_GAP;
    seam += BACKDROP_FLOOR_SEAM_STEP
  ) {
    floorSeams.push(seam);
  }
  const freeTop = a.benchBottom + BACKDROP_DRESSING_TOP_INSET;
  const freeBottom = a.nearY - BACKDROP_DESK_EDGE_MARGIN;
  const freeHeight = freeBottom - freeTop;
  const dressing =
    freeHeight >= BACKDROP_DRESSING_MIN_FREE ? planDressing(a, freeTop, freeHeight) : [];
  return {
    wallBandHeight,
    tileColumns,
    tileRows,
    shelfPlanks,
    deskPath,
    deskSeams,
    floorTop,
    floorSeams,
    freeTop,
    freeHeight,
    dressing,
  };
}

/* ------------------------------ Dressing art ------------------------------ */

function DressingPiece({
  piece,
  freeHeight,
}: {
  piece: BackdropDressingPiece;
  freeHeight: number;
}) {
  if (piece.id === 'mat') {
    return (
      <g data-lt-backdrop-piece="mat">
        <rect
          x={piece.x}
          y={piece.y}
          width={piece.width}
          height={piece.height}
          rx={26}
          fill={T.sand}
          fillOpacity={0.55}
          stroke={T.ink}
          strokeOpacity={0.25}
          strokeWidth={3}
          strokeDasharray="18 14"
        />
      </g>
    );
  }
  if (piece.id === 'towel-roll') {
    const centre = piece.x + piece.width / 2;
    const radius = piece.width / 2;
    const rim = piece.width * 0.16;
    const bodyTop = piece.y + rim;
    const bodyBottom = piece.y + piece.height - rim;
    const shadeX = piece.x + piece.width * 0.66;
    const outline = `M${piece.x} ${bodyTop} L${piece.x} ${bodyBottom} A${radius} ${rim} 0 0 0 ${
      piece.x + piece.width
    } ${bodyBottom} L${piece.x + piece.width} ${bodyTop}`;
    return (
      <g data-lt-backdrop-piece="towel-roll">
        <ellipse
          cx={centre}
          cy={piece.y + piece.height}
          rx={radius * 1.12}
          ry={rim * 0.42}
          fill={T.ink}
          opacity={0.14}
        />
        <path d={`${outline} Z`} fill={T.card} stroke={T.ink} strokeWidth={3} strokeLinejoin="round" />
        <path
          d={`M${shadeX} ${bodyTop} L${piece.x + piece.width} ${bodyTop} L${
            piece.x + piece.width
          } ${bodyBottom} A${radius} ${rim} 0 0 1 ${shadeX} ${bodyBottom + rim * 0.947} Z`}
          fill={T.sand}
        />
        <path d={outline} fill="none" stroke={T.ink} strokeWidth={3} />
        <ellipse cx={centre} cy={bodyTop} rx={radius} ry={rim} fill={T.elevated} stroke={T.ink} strokeWidth={3} />
        <ellipse
          cx={centre}
          cy={bodyTop}
          rx={radius * 0.5}
          ry={rim * 0.5}
          fill={T.metalChampagne}
          stroke={T.ink}
          strokeWidth={2}
        />
        <ellipse cx={centre} cy={bodyTop} rx={radius * 0.26} ry={rim * 0.26} fill={T.metalShade} />
      </g>
    );
  }
  if (piece.id === 'pen-cup') {
    const centre = piece.x + piece.width / 2;
    const baseY = piece.y + piece.height;
    const stalkBaseY = piece.y + piece.height * 0.24;
    const stalkTipY = piece.y - CUP_TOP_FRACTION * freeHeight;
    const stalkRise = stalkBaseY - stalkTipY;
    const stalkWidth = Math.max(3, piece.width * 0.055);
    const stalks: readonly { angle: number; colour: string }[] = [
      { angle: -12, colour: T.metalDeep },
      { angle: 0, colour: T.accentDeep },
      { angle: 12, colour: T.metalShade },
    ];
    return (
      <g data-lt-backdrop-piece="pen-cup">
        <ellipse
          cx={centre}
          cy={baseY}
          rx={piece.width * 0.56}
          ry={piece.height * 0.1}
          fill={T.ink}
          opacity={0.14}
        />
        {stalks.map((stalk) => {
          const lean = Math.tan((stalk.angle * Math.PI) / 180) * stalkRise;
          return (
            <path
              key={stalk.angle}
              d={`M${centre + lean * 0.16} ${stalkBaseY} L${centre + lean} ${stalkTipY}`}
              fill="none"
              stroke={stalk.colour}
              strokeWidth={stalkWidth}
              strokeLinecap="round"
            />
          );
        })}
        <path
          d={`M${piece.x} ${piece.y} L${piece.x + piece.width} ${piece.y} L${
            piece.x + piece.width * 0.92
          } ${baseY} L${piece.x + piece.width * 0.08} ${baseY} Z`}
          fill={T.metalSand}
          stroke={T.ink}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <rect
          x={piece.x}
          y={piece.y}
          width={piece.width}
          height={piece.height * 0.22}
          rx={piece.height * 0.09}
          fill={T.metalLight}
          stroke={T.ink}
          strokeWidth={3}
        />
      </g>
    );
  }
  const centreX = piece.x + piece.width / 2;
  const centreY = piece.y + piece.height / 2;
  const coverWidth = piece.width - 5;
  const coverHeight = piece.height - 5;
  const labelWidth = piece.width * 0.46;
  const labelHeight = piece.height * 0.24;
  const labelX = piece.x + 12 + (coverWidth - 12 - labelWidth) / 2;
  const labelY = piece.y + (coverHeight - labelHeight) / 2;
  const spineWidth = Math.min(12, coverWidth * 0.16);
  return (
    <g
      data-lt-backdrop-piece="record-book"
      transform={`rotate(${piece.rotate ?? 0} ${centreX} ${centreY})`}
    >
      <rect x={piece.x + 5} y={piece.y + 5} width={piece.width} height={piece.height} rx={8} fill={T.ink} />
      <rect
        x={piece.x + 4}
        y={piece.y + 4}
        width={coverWidth}
        height={coverHeight}
        rx={6}
        fill={T.cream}
        stroke={T.ink}
        strokeWidth={3}
      />
      <rect
        x={piece.x}
        y={piece.y}
        width={coverWidth}
        height={coverHeight}
        rx={6}
        fill={T.metalDeep}
        stroke={T.ink}
        strokeWidth={3}
      />
      <rect
        x={piece.x}
        y={piece.y}
        width={spineWidth}
        height={coverHeight}
        rx={4}
        fill={T.metalShade}
        stroke={T.ink}
        strokeWidth={3}
      />
      <rect
        x={labelX}
        y={labelY}
        width={labelWidth}
        height={labelHeight}
        rx={4}
        fill={T.card}
        stroke={T.ink}
        strokeWidth={2}
      />
      <g stroke={T.ink} strokeWidth={2} strokeLinecap="round" opacity={0.55} fill="none">
        <path
          d={`M${labelX + labelWidth * 0.14} ${labelY + labelHeight * 0.38} H${
            labelX + labelWidth * 0.86
          }`}
        />
        <path
          d={`M${labelX + labelWidth * 0.14} ${labelY + labelHeight * 0.68} H${
            labelX + labelWidth * 0.6
          }`}
        />
      </g>
    </g>
  );
}

/* ------------------------------- The room -------------------------------- */

export interface TableBackdropProps {
  anchors: BackdropAnchors;
}

function TableBackdropView({ anchors }: TableBackdropProps) {
  const a = normalizeAnchors(anchors);
  const plan = planBackdrop(a);
  const cx = TABLE_VIEWBOX.width / 2;
  const farL = cx - a.farHalfWidth;
  const farR = cx + a.farHalfWidth;
  const nearL = cx - a.nearHalfWidth;
  const nearR = cx + a.nearHalfWidth;
  const tileWidth = BACKDROP_TILE_PITCH - BACKDROP_TILE_GAP * 2;
  const tiles: Array<{ key: string; x: number; y: number; width: number; height: number; fill: string }> = [];
  for (let row = 0; row < plan.tileRows; row += 1) {
    const y = row * BACKDROP_TILE_PITCH + BACKDROP_TILE_GAP;
    const height = Math.min(tileWidth, plan.wallBandHeight - y);
    if (height < TILE_MIN_HEIGHT) continue;
    for (let column = 0; column < plan.tileColumns; column += 1) {
      tiles.push({
        key: column + '-' + row,
        x: column * BACKDROP_TILE_PITCH + BACKDROP_TILE_GAP,
        y,
        width: tileWidth,
        height,
        fill: (column + row) % 2 === 0 ? T.cream : T.elevated,
      });
    }
  }
  const floorHeight = Math.max(0, a.viewBoxHeight - plan.floorTop);
  return (
    <g className="lt-backdrop" data-lt-backdrop="true" aria-hidden="true" pointerEvents="none">
      {/* wall: sand grout ground under the whole room box, tiled splash-back up to the desk far edge */}
      <g data-lt-backdrop-layer="wall">
        <rect x={0} y={0} width={TABLE_VIEWBOX.width} height={a.viewBoxHeight} fill={T.sand} />
        {tiles.map((tile) => (
          <rect
            key={tile.key}
            x={tile.x}
            y={tile.y}
            width={tile.width}
            height={tile.height}
            rx={TILE_RADIUS}
            fill={tile.fill}
          />
        ))}
      </g>
      {/* floor: the room floor below the desk near edge, seams stepping away from the bench */}
      <g data-lt-backdrop-layer="floor">
        <rect x={0} y={plan.floorTop} width={TABLE_VIEWBOX.width} height={floorHeight} fill={T.sand} />
        <rect
          x={0}
          y={plan.floorTop + DESK_LIP_DEPTH}
          width={TABLE_VIEWBOX.width}
          height={FLOOR_SHADOW_DEPTH}
          fill={T.ink}
          opacity={0.14}
        />
        <g stroke={T.metalChampagne} strokeWidth={2} opacity={0.8} fill="none">
          {plan.floorSeams.map((seam) => (
            <path key={seam} d={`M0 ${seam} H${TABLE_VIEWBOX.width}`} />
          ))}
        </g>
      </g>
      {/* shelf planks: one wooden board under every shelf row */}
      <g data-lt-backdrop-layer="shelf">
        {plan.shelfPlanks.map((plank, index) => (
          <g key={index}>
            <rect
              x={plank.x}
              y={plank.y}
              width={plank.width}
              height={plank.height}
              rx={PLANK_RADIUS}
              fill={T.metalSand}
              stroke={T.ink}
              strokeWidth={BACKDROP_FRAME_OUTLINE}
            />
            <path
              d={`M${plank.x + 16} ${plank.y + plank.height - 7} H${plank.x + plank.width - 16}`}
              fill="none"
              stroke={T.metalShade}
              strokeWidth={5}
              strokeLinecap="round"
            />
            <g stroke={T.metalDeep} strokeWidth={2} opacity={0.35} strokeLinecap="round" fill="none">
              <path d={`M${plank.x + plank.width * 0.08} ${plank.y + 8} h${plank.width * 0.06}`} />
              <path d={`M${plank.x + plank.width * 0.34} ${plank.y + 11} h${plank.width * 0.09}`} />
              <path d={`M${plank.x + plank.width * 0.7} ${plank.y + 9} h${plank.width * 0.07}`} />
            </g>
          </g>
        ))}
      </g>
      {/* desk: the exact tilted trapezoid, warm light wood, bevel, grain seams and ink near lip */}
      <g data-lt-backdrop-layer="desk">
        <path
          d={plan.deskPath}
          fill={T.metalLight}
          stroke={T.ink}
          strokeWidth={BACKDROP_FRAME_OUTLINE}
        />
        <path
          d={`M${farL} ${a.farY} L${farR} ${a.farY} L${farR - DESK_BEVEL_DEPTH} ${
            a.farY + DESK_BEVEL_DEPTH
          } L${farL + DESK_BEVEL_DEPTH} ${a.farY + DESK_BEVEL_DEPTH} Z`}
          fill={T.metalChampagne}
          opacity={0.9}
        />
        <g stroke={T.metalChampagne} strokeWidth={3} opacity={0.75} strokeLinecap="round" fill="none">
          {plan.deskSeams.map((seam) => (
            <path key={seam.y} d={`M${seam.x1} ${seam.y} H${seam.x2}`} />
          ))}
        </g>
        <path
          d={`M${nearL} ${a.nearY} L${nearR} ${a.nearY} L${nearR} ${a.nearY + DESK_LIP_DEPTH} L${nearL} ${
            a.nearY + DESK_LIP_DEPTH
          } Z`}
          fill={T.ink}
          opacity={0.85}
        />
      </g>
      {/* dressing: the dressed bench pieces in their fixed order */}
      {plan.dressing.length > 0 ? (
        <g data-lt-backdrop-layer="dressing">
          {plan.dressing.map((piece) => (
            <DressingPiece key={piece.id} piece={piece} freeHeight={plan.freeHeight} />
          ))}
        </g>
      ) : null}
    </g>
  );
}

export const TableBackdrop = memo(TableBackdropView);
