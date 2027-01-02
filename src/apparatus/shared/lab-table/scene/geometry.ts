/**
 * Lab-Table scene geometry (MIT License). Pure functions only.
 *
 * A 1200 x 760 desktop world (taller on the 360 layout: see `VIEWBOX_HEIGHT`) with three
 * zones (shelf band, bench band, dock strip) laid out per breakpoint so that EVERY object
 * keeps a >= 44 px hit area and no two hit areas overlap. Also owns the zoom / pan clamps,
 * the loupe crop math, the action close-up camera math and the floating-text face contract.
 */
import { beatFor, type TableVerbId } from '../verbs';

export const TABLE_VIEWBOX = { width: 1200, height: 760 } as const;

export const TABLE_BREAKPOINTS = [360, 768, 1280] as const;
export type TableBreakpoint = (typeof TABLE_BREAKPOINTS)[number];

/** Minimum tap target in CSS pixels (the mobile-first law). */
export const MIN_HIT_PX = 44;

/** Zoom ladder for the tabletop (the mobile-unreadable family solved by design). */
export const ZOOM_LEVELS = [1, 1.75, 2.5] as const;
export type TableZoom = (typeof ZOOM_LEVELS)[number];

/** CSS px width of the scene stage box per breakpoint (page padding already removed). */
export const STAGE_WIDTH: Readonly<Record<TableBreakpoint, number>> = {
  360: 272,
  768: 720,
  1280: 1120,
};

/** World-unit cell per breakpoint, chosen so `cell * scale >= MIN_HIT_PX`. */
const CELL_SIZE: Readonly<Record<TableBreakpoint, number>> = {
  360: 200,
  768: 80,
  1280: 72,
};

/** World-box height per breakpoint: the 360 grid needs three 200-unit rows per zone. */
export const VIEWBOX_HEIGHT: Readonly<Record<TableBreakpoint, number>> = {
  360: 1320,
  768: 760,
  1280: 760,
};

const SHELF_TOP = 24;
const BAND_GAP = 40;

/**
 * Faux-depth desk plane: the tabletop is seen from a gentle top-down
 * oblique angle, so the far edge (under the raised shelf) is narrower than the near
 * edge (the dock strip). Cartoon perspective only — a desk, not an isometric engine.
 */
export interface DeskPlane {
  /** World-unit y of the desk's far edge (the shelf sits just behind it). */
  farY: number;
  /** World-unit y of the desk's near edge (the dock strip). */
  nearY: number;
  /** Half-width of the desk at the far edge. */
  farHalfWidth: number;
  /** Half-width of the desk at the near edge. */
  nearHalfWidth: number;
}

export const DESK_NEAR_Y = 712;
const DESK_FAR_HALF_WIDTH = 470;
const DESK_NEAR_HALF_WIDTH = 600;

/** Far-edge objects are drawn a touch smaller (they read as further away). */
export const ZONE_ART_SCALE: Readonly<Record<TableZone, number>> = {
  shelf: 0.84,
  bench: 1,
};

export type TableZone = 'shelf' | 'bench';

export interface TableLayoutEntry {
  id: string;
  zone: TableZone;
}

export interface TablePlacement extends TableLayoutEntry {
  /** World-unit left edge inside the 1200-wide viewBox. */
  x: number;
  /** World-unit top edge inside the breakpoint's viewBox height. */
  y: number;
  /** World-unit square cell edge (also the hit cell). */
  size: number;
  /** Art scale inside the cell: the far shelf reads smaller than the near bench. */
  artScale: number;
}

export interface TableHitRect {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TableLayout {
  breakpoint: TableBreakpoint;
  /** CSS px width of the scene stage box. */
  stageWidth: number;
  stageHeight: number;
  /** World-box height (760 on desktop, taller on the 360 layout: see `VIEWBOX_HEIGHT`). */
  viewBoxHeight: number;
  /** CSS px per world unit. */
  scale: number;
  cell: number;
  placements: readonly TablePlacement[];
  hits: readonly TableHitRect[];
  /** The tilted desk surface the objects stand on. */
  desk: DeskPlane;
}

/** Picks the layout breakpoint nearest to the live viewport width. */
export function breakpointForWidth(width: number): TableBreakpoint {
  const safe = Number.isFinite(width) && width > 0 ? width : TABLE_BREAKPOINTS[0];
  if (safe >= 1024) return 1280;
  if (safe >= 600) return 768;
  return 360;
}

function gridRows(items: readonly TableLayoutEntry[], columns: number): TableLayoutEntry[][] {
  const rows: TableLayoutEntry[][] = [];
  for (let index = 0; index < items.length; index += columns) {
    rows.push(items.slice(index, index + columns));
  }
  return rows;
}

/**
 * Deterministic per-breakpoint layout. Objects are packed into grid cells inside their zone
 * band: cells never overlap, and each cell projects to at least MIN_HIT_PX CSS pixels.
 */
export function buildTableLayout(
  breakpoint: TableBreakpoint,
  entries: readonly TableLayoutEntry[],
): TableLayout {
  const scale = STAGE_WIDTH[breakpoint] / TABLE_VIEWBOX.width;
  const cell = CELL_SIZE[breakpoint];
  const columns = Math.max(1, Math.floor(TABLE_VIEWBOX.width / cell));

  const shelf = entries.filter((entry) => entry.zone === 'shelf');
  const bench = entries.filter((entry) => entry.zone === 'bench');
  const shelfRows = gridRows(shelf, columns);
  const benchRows = gridRows(bench, columns);

  const placements: TablePlacement[] = [];

  shelfRows.forEach((row, rowIndex) => {
    const startX = (TABLE_VIEWBOX.width - row.length * cell) / 2;
    row.forEach((entry, columnIndex) => {
      placements.push({
        id: entry.id,
        zone: entry.zone,
        x: startX + columnIndex * cell,
        y: SHELF_TOP + rowIndex * cell,
        size: cell,
        artScale: ZONE_ART_SCALE.shelf,
      });
    });
  });
  const cursorY = SHELF_TOP + shelfRows.length * cell + BAND_GAP;

  benchRows.forEach((row, rowIndex) => {
    const startX = (TABLE_VIEWBOX.width - row.length * cell) / 2;
    row.forEach((entry, columnIndex) => {
      placements.push({
        id: entry.id,
        zone: entry.zone,
        x: startX + columnIndex * cell,
        y: cursorY + rowIndex * cell,
        size: cell,
        artScale: ZONE_ART_SCALE.bench,
      });
    });
  });

  const hits: TableHitRect[] = placements.map((placement) => {
    const width = Math.max(MIN_HIT_PX, placement.size * scale);
    const height = Math.max(MIN_HIT_PX, placement.size * scale);
    return {
      id: placement.id,
      left: placement.x * scale,
      top: placement.y * scale,
      width,
      height,
    };
  });

  const rows = shelfRows.length + benchRows.length;
  const contentBottom = placements.reduce((max, placement) => Math.max(max, placement.y + placement.size), 0);
  const viewBoxHeight = Math.max(VIEWBOX_HEIGHT[breakpoint], contentBottom + 8);
  const stageHeight = Math.max(
    STAGE_WIDTH[breakpoint] * (viewBoxHeight / TABLE_VIEWBOX.width),
    contentBottom * scale,
  );

  const desk: DeskPlane = {
    farY: SHELF_TOP + shelfRows.length * cell + BAND_GAP * 0.5,
    nearY: Math.max(DESK_NEAR_Y, contentBottom + 8),
    farHalfWidth: DESK_FAR_HALF_WIDTH,
    nearHalfWidth: DESK_NEAR_HALF_WIDTH,
  };

  return {
    breakpoint,
    stageWidth: STAGE_WIDTH[breakpoint],
    stageHeight,
    viewBoxHeight,
    scale,
    cell,
    placements,
    hits: rows > 0 ? hits : [],
    desk,
  };
}

export function placementById(layout: TableLayout, id: string): TablePlacement | undefined {
  return layout.placements.find((placement) => placement.id === id);
}

/** Hit-tests a point in stage CSS pixels; returns the object id under it, or null. */
export function hitTest(layout: TableLayout, left: number, top: number): string | null {
  for (const hit of layout.hits) {
    if (left >= hit.left && left <= hit.left + hit.width && top >= hit.top && top <= hit.top + hit.height) {
      return hit.id;
    }
  }
  return null;
}

/* ------------------------------- Zoom / pan ------------------------------- */

export function clampZoom(zoom: number): number {
  const safe = Number.isFinite(zoom) ? zoom : 1;
  return Math.min(ZOOM_LEVELS[ZOOM_LEVELS.length - 1], Math.max(ZOOM_LEVELS[0], safe));
}

export function stepZoom(zoom: number, direction: 1 | -1): number {
  const current = clampZoom(zoom);
  if (direction > 0) {
    for (const level of ZOOM_LEVELS) {
      if (level > current + 0.001) return level;
    }
    return ZOOM_LEVELS[ZOOM_LEVELS.length - 1];
  }
  for (let index = ZOOM_LEVELS.length - 1; index >= 0; index -= 1) {
    const level = ZOOM_LEVELS[index];
    if (level < current - 0.001) return level;
  }
  return ZOOM_LEVELS[0];
}

export interface StagePan {
  x: number;
  y: number;
}

/** Keeps the zoomed tabletop inside its own bounds (never pans past an edge). */
export function clampPan(pan: StagePan, zoom: number, stageWidth: number, stageHeight: number): StagePan {
  const safeZoom = clampZoom(zoom);
  const limitX = Math.max(0, ((safeZoom - 1) * stageWidth) / 2);
  const limitY = Math.max(0, ((safeZoom - 1) * stageHeight) / 2);
  const x = Number.isFinite(pan.x) ? pan.x : 0;
  const y = Number.isFinite(pan.y) ? pan.y : 0;
  return {
    x: Math.min(limitX, Math.max(-limitX, x)),
    y: Math.min(limitY, Math.max(-limitY, y)),
  };
}

/* --------------------------------- Loupe --------------------------------- */

export interface LoupeCrop {
  id: string;
  /** World-unit crop origin (shown through the magnifier). */
  x: number;
  y: number;
  size: number;
  /** Zoom factor of the crop. */
  factor: number;
}

/** Crops a centred window on an object for the magnifier inset. */
export function loupeCropFor(
  placement: TablePlacement,
  factor = 2.5,
  viewBoxHeight: number = TABLE_VIEWBOX.height,
): LoupeCrop {
  const safeFactor = Number.isFinite(factor) && factor > 1 ? factor : 2.5;
  const safeHeight =
    Number.isFinite(viewBoxHeight) && viewBoxHeight > 0 ? viewBoxHeight : TABLE_VIEWBOX.height;
  const size = Math.max(MIN_HIT_PX, placement.size * 1.6);
  const centreX = placement.x + placement.size / 2;
  const centreY = placement.y + placement.size / 2;
  const x = Math.min(Math.max(0, centreX - size / 2), TABLE_VIEWBOX.width - size);
  const y = Math.min(Math.max(0, centreY - size / 2), Math.max(0, safeHeight - size));
  return { id: placement.id, x, y, size, factor: safeFactor };
}

/* ---------------------------- Action close-up ---------------------------- */

/** Close-up verbs: the reference-video action beat set (pour, scoop, heat). */
export const CLOSE_UP_VERBS: readonly TableVerbId[] = ['pour', 'scoop', 'heat'];
/** Extra camera magnification on top of the student zoom. */
export const CLOSE_UP_MAGNIFICATION = 1.35;
/** Push-in duration (house spring, within the 140-180 ms pop-in band). */
export const CLOSE_UP_EASE_MS = 160;
/** Ease-back duration (house punch curve, within the 180-220 ms band). */
export const CLOSE_UP_RETURN_MS = 200;
/** Frame length used to turn a beat's stepped frames into a hold duration. */
export const BEAT_FRAME_MS = 40;
export const CLOSE_UP_EASE_CURVE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
export const CLOSE_UP_RETURN_CURVE = 'cubic-bezier(0.16, 1, 0.3, 1)';
/** Padding around the focused cell, as a fraction of the cell edge. */
export const CLOSE_UP_PAD_FACTOR = 0.28;

export interface CloseUpFocus {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** CSS px translate + scale of the camera layer. */
export interface CameraLayerTransform {
  scale: number;
  x: number;
  y: number;
}

/** Focus rect around ONE object's cell, padded and clamped inside [0,1200] x [0,layout.viewBoxHeight]. Unknown id -> null. */
export function closeUpFocusRect(layout: TableLayout, objectId: string): CloseUpFocus | null {
  const placement = placementById(layout, objectId);
  if (!placement) return null;
  const boxWidth = TABLE_VIEWBOX.width;
  const boxHeight = layout.viewBoxHeight;
  const pad = placement.size * CLOSE_UP_PAD_FACTOR;
  const span = Math.min(placement.size + pad * 2, boxWidth);
  const height = Math.min(placement.size + pad * 2, boxHeight);
  const x = Math.min(Math.max(0, placement.x - pad), Math.max(0, boxWidth - span));
  const y = Math.min(Math.max(0, placement.y - pad), Math.max(0, boxHeight - height));
  return { x, y, width: span, height };
}

export function isCloseUpVerb(verb: TableVerbId): boolean {
  return CLOSE_UP_VERBS.includes(verb);
}

export interface CloseUpTimeline {
  /** Verb is a close-up verb. */
  active: boolean;
  /** `CLOSE_UP_MAGNIFICATION` when active, 1 when inactive. */
  magnification: number;
  /** `CLOSE_UP_EASE_MS` (eased) | 0 (reduced motion). */
  easeMs: number;
  /** `beatFor(verb).frames * BEAT_FRAME_MS` when active, 0 when inactive. */
  holdMs: number;
  /** `CLOSE_UP_RETURN_MS` (eased) | 0 (reduced motion). */
  returnMs: number;
  mode: 'eased' | 'cut';
  easeCurve: string;
  returnCurve: string;
}

/** Deterministic timeline of one beat: same (verb, reducedMotion) -> deep-equal result. Instant cut under reduced motion. */
export function closeUpTimeline(verb: TableVerbId, reducedMotion: boolean): CloseUpTimeline {
  const active = isCloseUpVerb(verb);
  const cut = Boolean(reducedMotion);
  return {
    active,
    magnification: active ? CLOSE_UP_MAGNIFICATION : 1,
    easeMs: active && !cut ? CLOSE_UP_EASE_MS : 0,
    holdMs: active ? beatFor(verb).frames * BEAT_FRAME_MS : 0,
    returnMs: active && !cut ? CLOSE_UP_RETURN_MS : 0,
    mode: cut ? 'cut' : 'eased',
    easeCurve: cut ? 'linear' : CLOSE_UP_EASE_CURVE,
    returnCurve: cut ? 'linear' : CLOSE_UP_RETURN_CURVE,
  };
}

/** `transform 160ms cubic-bezier(0.34, 1.56, 0.64, 1)` — the CSS transition shorthand for one phase. */
export function closeUpCssTransition(ms: number, curve: string): string {
  const safeMs = Number.isFinite(ms) && ms >= 0 ? ms : 0;
  return `transform ${safeMs}ms ${curve}`;
}

export interface CloseUpComposeInput {
  zoom: number;
  pan: StagePan;
  stageWidth: number;
  stageHeight: number;
  viewBoxWidth: number;
  viewBoxHeight: number;
  focus: CloseUpFocus;
  magnification: number;
}

/**
 * Camera-layer transform so that  final(p) = c + Z.(p - c) + tTarget  (Z = k.zoom, c = stage centre):
 *   tTarget = clampPan({ x: Z.(W/2 - fx), y: Z.(H/2 - fy) }, Z, W, H),  fx/fy = focus centre in stage px
 *   camera  = { scale: k, x: tTarget.x - k.panSafe.x, y: tTarget.y - k.panSafe.y }
 * The camera layer wraps the untouched student zoom layer: final = camera then zoom.
 * magnification <= 1 or any non-finite input -> identity { scale: 1, x: 0, y: 0 }.
 */
export function composeCloseUpTransform(input: CloseUpComposeInput): CameraLayerTransform {
  const identity: CameraLayerTransform = { scale: 1, x: 0, y: 0 };
  const { zoom, pan, stageWidth, stageHeight, viewBoxWidth, viewBoxHeight, focus, magnification } =
    input;
  const finite = [
    magnification,
    zoom,
    pan.x,
    pan.y,
    stageWidth,
    stageHeight,
    viewBoxWidth,
    viewBoxHeight,
    focus.x,
    focus.y,
    focus.width,
    focus.height,
  ].every((value) => Number.isFinite(value));
  if (!finite) return identity;
  if (magnification <= 1) return identity;
  if (stageWidth <= 0 || stageHeight <= 0 || viewBoxWidth <= 0 || viewBoxHeight <= 0) return identity;
  if (focus.width <= 0 || focus.height <= 0) return identity;

  const k = magnification;
  const safeZoom = clampZoom(zoom);
  const panSafe = clampPan(pan, safeZoom, stageWidth, stageHeight);
  const z = k * safeZoom;
  const fx = ((focus.x + focus.width / 2) / viewBoxWidth) * stageWidth;
  const fy = ((focus.y + focus.height / 2) / viewBoxHeight) * stageHeight;
  const target = clampPan(
    { x: z * (stageWidth / 2 - fx), y: z * (stageHeight / 2 - fy) },
    z,
    stageWidth,
    stageHeight,
  );
  return {
    scale: k,
    x: target.x - k * panSafe.x,
    y: target.y - k * panSafe.y,
  };
}

/* --------------------------- Floating text contract ---------------------- */

/**
 * Where a floating SVG <text> sits and which surface it is drawn on:
 * `cream` / `mango` / `accent` = a token face carrying ink text;
 * `token-text` = `fill="var(--text-primary)"` over a dark-mode-capable surface.
 */
export type TextFace = 'cream' | 'mango' | 'accent' | 'token-text';

export const TEXT_FACES: readonly TextFace[] = ['cream', 'mango', 'accent', 'token-text'] as const;

export interface FloatingTextPlacement {
  id: string;
  x: number;
  y: number;
  face: TextFace;
}

export const FLOATING_TEXT_PLACEMENTS: readonly FloatingTextPlacement[] = [
  { id: 'lt-shelf-band-label', x: 26, y: 18, face: 'cream' },
  { id: 'lt-bench-band-label', x: 26, y: 300, face: 'cream' },
  { id: 'lt-tube-caption', x: 600, y: 742, face: 'token-text' },
  { id: 'lt-outcome-caption', x: 600, y: 716, face: 'token-text' },
] as const;

export function floatingTextPlacements(): readonly FloatingTextPlacement[] {
  return FLOATING_TEXT_PLACEMENTS;
}

/* --------------------------- Pour-stream beat juice ---------------------- */

/** World-unit width of the poured stream. */
export const POUR_STREAM_STROKE = 7;
/** Inner highlight width of the poured stream. */
export const POUR_STREAM_HIGHLIGHT = 3;
/** Control-point lift as a fraction of the anchor drop. */
export const POUR_STREAM_ARC_LIFT = 0.18;
/** Dash-draw duration of the stream (ms). */
export const POUR_STREAM_DRAW_MS = 240;
/** Overlay lifetime (ms): fits inside the close-up ease plus the pour hold. */
export const POUR_STREAM_TOTAL_MS = 560;
/** Number of droplets riding the stream. */
export const POUR_STREAM_DROPLETS = 3;

export interface PourStreamGeometry {
  actor: { x: number; y: number };
  target: { x: number; y: number };
  control: { x: number; y: number };
  /** `M{ax} {ay} Q{cx} {cy} {tx} {ty}` */
  path: string;
  /** 24-sample polyline length of the curve (longer than the straight chord). */
  length: number;
  droplets: readonly { x: number; y: number; r: number }[];
}

const POUR_STREAM_SAMPLES = 24;
const POUR_STREAM_DROPLET_STOPS: readonly number[] = [0.62, 0.78, 0.92];
const POUR_STREAM_DROPLET_RADII: readonly number[] = [5.5, 4.5, 3.5];
const POUR_STREAM_MIN_LIFT = 24;

function pourStreamPoint(
  actor: { x: number; y: number },
  control: { x: number; y: number },
  target: { x: number; y: number },
  t: number,
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * actor.x + 2 * u * t * control.x + t * t * target.x,
    y: u * u * actor.y + 2 * u * t * control.y + t * t * target.y,
  };
}

/**
 * Neutral pour-stream arc for one pour beat: from the actor's spout anchor to the target's
 * mouth, control lifted above both. Unknown or equal ids, missing placements or any
 * non-finite number resolve to null; identical inputs give deep-equal output.
 */
export function pourStreamGeometry(
  layout: TableLayout,
  actorId: string,
  targetId: string,
): PourStreamGeometry | null {
  if (actorId === targetId) return null;
  const placements = layout && Array.isArray(layout.placements) ? layout.placements : [];
  const actorPlacement = placements.find((placement) => placement.id === actorId);
  const targetPlacement = placements.find((placement) => placement.id === targetId);
  if (!actorPlacement || !targetPlacement) return null;
  const actor = {
    x: actorPlacement.x + actorPlacement.size / 2,
    y: actorPlacement.y + actorPlacement.size * 0.86,
  };
  const target = {
    x: targetPlacement.x + targetPlacement.size / 2,
    y: targetPlacement.y + targetPlacement.size * 0.24,
  };
  const control = {
    x: (actor.x + target.x) / 2,
    y: Math.min(actor.y, target.y) - Math.max(POUR_STREAM_MIN_LIFT, POUR_STREAM_ARC_LIFT * Math.abs(actor.y - target.y)),
  };
  const finite = [actor.x, actor.y, target.x, target.y, control.x, control.y].every((value) =>
    Number.isFinite(value),
  );
  if (!finite) return null;
  let length = 0;
  let previous = actor;
  for (let sample = 1; sample <= POUR_STREAM_SAMPLES; sample += 1) {
    const point = pourStreamPoint(actor, control, target, sample / POUR_STREAM_SAMPLES);
    length += Math.hypot(point.x - previous.x, point.y - previous.y);
    previous = point;
  }
  if (!Number.isFinite(length)) return null;
  const droplets = POUR_STREAM_DROPLET_STOPS.map((stop, index) => ({
    ...pourStreamPoint(actor, control, target, stop),
    r: POUR_STREAM_DROPLET_RADII[index],
  }));
  return {
    actor,
    target,
    control,
    path: `M${actor.x} ${actor.y} Q${control.x} ${control.y} ${target.x} ${target.y}`,
    length,
    droplets,
  };
}
