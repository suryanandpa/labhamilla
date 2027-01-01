/**
 * Lab-Table scene geometry (MIT License). Pure functions only.
 *
 * A 1200 x 760 world with three zones (shelf band, bench band, dock strip) laid out per
 * breakpoint so that EVERY object keeps a >= 44 px hit area and no two hit areas overlap.
 * Also owns the zoom / pan clamps, the loupe crop math and the floating-text face contract.
 */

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
  360: 344,
  768: 720,
  1280: 1120,
};

/** World-unit cell per breakpoint, chosen so `cell * scale >= MIN_HIT_PX`. */
const CELL_SIZE: Readonly<Record<TableBreakpoint, number>> = {
  360: 160,
  768: 80,
  1280: 72,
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
  /** World-unit left edge inside the 1200 x 760 viewBox. */
  x: number;
  /** World-unit top edge inside the 1200 x 760 viewBox. */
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
  const stageHeight = Math.max(
    STAGE_WIDTH[breakpoint] * (TABLE_VIEWBOX.height / TABLE_VIEWBOX.width),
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
export function loupeCropFor(placement: TablePlacement, factor = 2.5): LoupeCrop {
  const safeFactor = Number.isFinite(factor) && factor > 1 ? factor : 2.5;
  const size = Math.max(MIN_HIT_PX, placement.size * 1.6);
  const centreX = placement.x + placement.size / 2;
  const centreY = placement.y + placement.size / 2;
  const x = Math.min(Math.max(0, centreX - size / 2), TABLE_VIEWBOX.width - size);
  const y = Math.min(Math.max(0, centreY - size / 2), TABLE_VIEWBOX.height - size);
  return { id: placement.id, x, y, size, factor: safeFactor };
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
