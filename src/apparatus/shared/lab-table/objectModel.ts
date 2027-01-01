/**
 * Lab-Table object model (MIT License).
 *
 * Pure, serialisable data + pure helpers for the shared hands-on tabletop kernel.
 * Zero React, zero lab-specific chemistry, zero wall-clock, zero unseeded randomness.
 * Every helper is total: finite numbers only, never NaN, never throws.
 */

export type LabObjectKind =
  | 'reagent-bottle'
  | 'wash-bottle'
  | 'salt-container'
  | 'test-tube'
  | 'tube-rack'
  | 'tube-holder'
  | 'beaker'
  | 'burner'
  | 'wire-gauze'
  | 'glass-rod'
  | 'dropper'
  | 'watch-glass'
  | 'burette'
  | 'conical-flask'
  | 'pipette'
  | 'calorimeter'
  | 'thermometer'
  | 'stopclock';

/** Lab-defined reagent identifier (the kernel never inspects its meaning). */
export type ReagentId = string;

/** Meniscus curve direction for a liquid surface (generic glassware reading). */
export type MeniscusDirection = 'upper' | 'lower';

export type LabContents =
  | { kind: 'empty' }
  | {
      kind: 'solution';
      reagents: readonly ReagentId[];
      ofSalt?: boolean;
      tintHex?: string;
      volumeMl: number;
      meniscus?: MeniscusDirection;
    }
  | { kind: 'powder'; material: string; scoops: number };

export interface LabObject {
  id: string;
  kind: LabObjectKind;
  /** Catalog-verbatim reagent name or a neutral sample label ('Given salt'). */
  label: string;
  /** Home slot (shelf-1..n, rack-1..6, bench-burner, ...). */
  slotId: string;
  contents: LabContents;
  capped: boolean;
  hot: boolean;
  used: boolean;
  lit: boolean;
  /** Optional finite instrument display value (rig-defined: e.g. a scale reading or an elapsed count). */
  reading?: number;
}

export interface TableSlot {
  id: string;
  kind: string;
}

export interface TableObjectSet {
  objects: readonly LabObject[];
  slots: readonly TableSlot[];
}

/** Runtime mirror of the closed kind union (for tests and inventory validation). */
export const LAB_OBJECT_KINDS: readonly LabObjectKind[] = [
  'reagent-bottle',
  'wash-bottle',
  'salt-container',
  'test-tube',
  'tube-rack',
  'tube-holder',
  'beaker',
  'burner',
  'wire-gauze',
  'glass-rod',
  'dropper',
  'watch-glass',
  'burette',
  'conical-flask',
  'pipette',
  'calorimeter',
  'thermometer',
  'stopclock',
] as const;

export const EMPTY_CONTENTS: LabContents = { kind: 'empty' };

/** Volume one pour transfers into a vessel (ml). */
export const POUR_VOLUME_ML = 20;

/** Vessel capacity ceiling (ml). */
export const MAX_VESSEL_VOLUME_ML = 120;

function finiteOr(value: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clampVolume(value: number): number {
  return Math.max(0, Math.min(MAX_VESSEL_VOLUME_ML, Math.round(finiteOr(value, 0) * 100) / 100));
}

function clampScoops(value: number): number {
  return Math.max(0, Math.floor(finiteOr(value, 0)));
}

/**
 * Canonicalises contents: finite numbers, stable key order. The reagent list keeps
 * application order AND repeats, so a re-pour is visible in the state (the classic
 * "excess reagent" confirmatory is a repeat pour of the same reagent).
 */
export function normaliseContents(contents: LabContents | null | undefined): LabContents {
  if (!contents || typeof contents !== 'object') return EMPTY_CONTENTS;
  if (contents.kind === 'solution') {
    const reagents: ReagentId[] = [];
    const raw = Array.isArray(contents.reagents) ? contents.reagents : [];
    for (const reagent of raw) {
      if (typeof reagent === 'string' && reagent.length > 0) reagents.push(reagent);
    }
    return {
      kind: 'solution',
      reagents,
      ...(contents.ofSalt ? { ofSalt: true } : {}),
      ...(typeof contents.tintHex === 'string' && contents.tintHex.length > 0
        ? { tintHex: contents.tintHex }
        : {}),
      volumeMl: clampVolume(contents.volumeMl),
      ...(contents.meniscus === 'upper' || contents.meniscus === 'lower'
        ? { meniscus: contents.meniscus }
        : {}),
    };
  }
  if (contents.kind === 'powder') {
    return {
      kind: 'powder',
      material: typeof contents.material === 'string' ? contents.material : '',
      scoops: clampScoops(contents.scoops),
    };
  }
  return EMPTY_CONTENTS;
}

export interface LabObjectInit {
  id: string;
  kind: LabObjectKind;
  label: string;
  slotId: string;
  contents?: LabContents;
  capped?: boolean;
  hot?: boolean;
  used?: boolean;
  lit?: boolean;
  reading?: number;
}

export function createLabObject(init: LabObjectInit): LabObject {
  const contents = normaliseContents(init.contents ?? EMPTY_CONTENTS);
  const reading = init.reading;
  return {
    id: init.id,
    kind: init.kind,
    label: init.label,
    slotId: init.slotId,
    contents,
    capped: init.capped ?? false,
    hot: init.hot ?? false,
    used: init.used ?? contents.kind !== 'empty',
    lit: init.lit ?? false,
    ...(typeof reading === 'number' && Number.isFinite(reading) ? { reading } : {}),
  };
}

/** Finite instrument display value of an object; 0 when absent or non-finite. */
export function readingOf(object: LabObject | null | undefined): number {
  const value = object?.reading;
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function createTableObjectSet(
  objects: readonly LabObject[],
  slots: readonly TableSlot[] = [],
): TableObjectSet {
  return {
    objects: objects.map((item) => ({ ...item, contents: normaliseContents(item.contents) })),
    slots: slots.map((slot) => ({ ...slot })),
  };
}

export function objectById(set: TableObjectSet, id: string): LabObject | undefined {
  return set.objects.find((item) => item.id === id);
}

/** Immutable single-object replacement (unknown ids return the same set). */
export function withObject(set: TableObjectSet, next: LabObject): TableObjectSet {
  let changed = false;
  const objects = set.objects.map((item) => {
    if (item.id !== next.id) return item;
    changed = true;
    return { ...next, contents: normaliseContents(next.contents) };
  });
  if (!changed) return set;
  return { objects, slots: set.slots };
}

/** Immutable patch of one object by id (unknown ids return the same set). */
export function updateObject(
  set: TableObjectSet,
  id: string,
  patch: Partial<Omit<LabObject, 'id'>>,
): TableObjectSet {
  const current = objectById(set, id);
  if (!current) return set;
  const merged: LabObject = { ...current, ...patch, id: current.id };
  const contents = normaliseContents(merged.contents);
  const { reading, ...rest } = merged;
  const next: LabObject =
    typeof reading === 'number' && Number.isFinite(reading) ? { ...rest, reading } : rest;
  return withObject(set, { ...next, contents, used: next.used || contents.kind !== 'empty' });
}

/** Immutable contents replacement for one object. */
export function withContents(obj: LabObject, contents: LabContents): LabObject {
  const next = normaliseContents(contents);
  return { ...obj, contents: next, used: obj.used || next.kind !== 'empty' };
}

/* ------------------------------- Predicates ------------------------------- */

export function isEmpty(obj: LabObject): boolean {
  return obj.contents.kind === 'empty';
}

export function isPourable(obj: LabObject): boolean {
  return obj.kind === 'reagent-bottle' || obj.kind === 'wash-bottle';
}

export function isScoopable(obj: LabObject): boolean {
  return obj.kind === 'salt-container';
}

export function isVessel(obj: LabObject): boolean {
  return (
    obj.kind === 'test-tube' ||
    obj.kind === 'beaker' ||
    obj.kind === 'watch-glass' ||
    obj.kind === 'conical-flask' ||
    obj.kind === 'calorimeter'
  );
}

export function isHeatable(obj: LabObject): boolean {
  return (
    obj.kind === 'test-tube' ||
    obj.kind === 'beaker' ||
    obj.kind === 'conical-flask' ||
    obj.kind === 'calorimeter'
  );
}

export function isStirrer(obj: LabObject): boolean {
  return obj.kind === 'glass-rod';
}

export function isLitBurner(obj: LabObject): boolean {
  return obj.kind === 'burner' && obj.lit;
}

/** The reagent a pour source dispenses; null for every other kind. */
export function reagentIdOf(obj: LabObject): ReagentId | null {
  return isPourable(obj) ? obj.id : null;
}

/* ---------------------------- Contents transitions ------------------------ */

/** Adds a reagent pour to a vessel's contents (pour onto a powder wets the sample). */
export function addReagent(
  contents: LabContents,
  reagent: ReagentId,
  volumeMl: number = POUR_VOLUME_ML,
): LabContents {
  const current = normaliseContents(contents);
  if (current.kind === 'solution') {
    return normaliseContents({
      ...current,
      reagents: [...current.reagents, reagent],
      volumeMl: current.volumeMl + volumeMl,
    });
  }
  if (current.kind === 'powder') {
    return normaliseContents({
      kind: 'solution',
      reagents: [reagent],
      ofSalt: true,
      volumeMl,
    });
  }
  return normaliseContents({ kind: 'solution', reagents: [reagent], volumeMl });
}

/** Adds scoops of a powdered material (scooping onto a solution dissolves the sample). */
export function addPowder(contents: LabContents, material: string, scoops: number = 1): LabContents {
  const current = normaliseContents(contents);
  if (current.kind === 'powder') {
    return normaliseContents({
      kind: 'powder',
      material: current.material || material,
      scoops: current.scoops + scoops,
    });
  }
  if (current.kind === 'solution') {
    return normaliseContents({ ...current, ofSalt: true });
  }
  return normaliseContents({ kind: 'powder', material, scoops });
}
