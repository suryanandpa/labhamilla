/**
 * Lab-Table verb system (MIT License).
 *
 * ONE pure reducer shared by the tap path, the pointer-drag path and the keyboard path:
 * `resolvePairVerb` answers "what does this pair do", `applyVerb` answers "what is the next
 * state, the event, the animation beat and the reactive outcome". Zero React, zero wall-clock,
 * zero unseeded randomness: the same inputs always produce a deep-equal result.
 */
import type { SfxName } from '@/utils/sfx';
import {
  POUR_VOLUME_ML,
  addPowder,
  addReagent,
  EMPTY_CONTENTS,
  isEmpty,
  isHeatable,
  isLitBurner,
  isPourable,
  isScoopable,
  isStirrer,
  isVessel,
  objectById,
  reagentIdOf,
  withContents,
  withObject,
  type LabObject,
  type LabObjectKind,
  type TableObjectSet,
} from './objectModel';
import {
  NEUTRAL_OUTCOME,
  matchReactionRule,
  type ReactionOutcome,
  type ReactionTable,
} from './reactionTables';
import type { TableEvent } from './eventLog';

export type TableVerbId =
  | 'pick'
  | 'place'
  | 'pour'
  | 'scoop'
  | 'heat'
  | 'stir'
  | 'swirl'
  | 'dip'
  | 'drain'
  | 'cap';

/** Closed verb set: every verb is keyboard-reachable and tap-reachable. */
export const TABLE_VERBS: readonly TableVerbId[] = [
  'pick',
  'place',
  'pour',
  'scoop',
  'heat',
  'stir',
  'swirl',
  'dip',
  'drain',
  'cap',
] as const;

export type TableAnimation =
  | 'lift'
  | 'set-down'
  | 'pour-arc'
  | 'sprinkle'
  | 'flame-flicker'
  | 'rod-circling'
  | 'vortex'
  | 'submerge'
  | 'empty-out'
  | 'close-cap';

export interface TableBeat {
  verb: TableVerbId;
  sfx: SfxName;
  animation: TableAnimation;
  /** Deterministic stepped-keyframe length (never wall-clock state). */
  frames: number;
}

export type VerbSfxMap = Readonly<Record<TableVerbId, SfxName>>;

/** Reuses the shipped 8-name SFX palette only — zero new SFX names. */
export const VERB_SFX: VerbSfxMap = {
  pick: 'pop-bubble',
  place: 'tactile-clack',
  pour: 'water-plop',
  scoop: 'coconut-bonk',
  heat: 'sizzle-warn',
  stir: 'whoosh-snap',
  swirl: 'whoosh-snap',
  dip: 'water-plop',
  drain: 'water-plop',
  cap: 'tactile-clack',
};

const VERB_ANIMATION: Readonly<Record<TableVerbId, TableAnimation>> = {
  pick: 'lift',
  place: 'set-down',
  pour: 'pour-arc',
  scoop: 'sprinkle',
  heat: 'flame-flicker',
  stir: 'rod-circling',
  swirl: 'vortex',
  dip: 'submerge',
  drain: 'empty-out',
  cap: 'close-cap',
};

const VERB_FRAMES: Readonly<Record<TableVerbId, number>> = {
  pick: 6,
  place: 6,
  pour: 10,
  scoop: 8,
  heat: 12,
  stir: 10,
  swirl: 10,
  dip: 8,
  drain: 8,
  cap: 6,
};

/** Verbs that change what a vessel holds (their outcome defaults to the neutral beat). */
const CONTENT_VERBS: ReadonlySet<TableVerbId> = new Set<TableVerbId>([
  'pour',
  'scoop',
  'heat',
  'stir',
  'swirl',
  'drain',
]);

export function beatFor(verb: TableVerbId): TableBeat {
  return {
    verb,
    sfx: VERB_SFX[verb],
    animation: VERB_ANIMATION[verb],
    frames: VERB_FRAMES[verb],
  };
}

/**
 * Affordance matrix: what does acting with `actor` on `target` do?
 * `null` means the pair is an honest no-op beat (never a crash).
 */
export function resolvePairVerb(actor: LabObject, target: LabObject | null): TableVerbId | null {
  if (!actor) return null;
  if (!target || target.id === actor.id) {
    if (!isVessel(actor)) return null;
    if (!isEmpty(actor)) return 'swirl';
    return actor.capped ? 'cap' : null;
  }
  if (isPourable(actor) && isVessel(target)) return 'pour';
  if (isPourable(actor) && target.kind === 'burette') return 'pour';
  if (isScoopable(actor) && isVessel(target)) return 'scoop';
  if (isLitBurner(actor) && isHeatable(target)) return 'heat';
  if (isStirrer(actor)) {
    if (isPourable(target)) return 'dip';
    if (isVessel(target)) return 'stir';
    return null;
  }
  if (actor.kind === 'pipette' && isPourable(target)) return 'dip';
  if (actor.kind === 'pipette' && isVessel(target)) return 'pour';
  return null;
}

/** Single-target verbs exposed on the verb toolbar for the held / focused object. */
export function singleTargetVerbs(obj: LabObject | null | undefined): TableVerbId[] {
  if (!obj || !isVessel(obj)) return [];
  const verbs: TableVerbId[] = ['swirl'];
  if (!isEmpty(obj)) verbs.push('drain');
  verbs.push('cap');
  return verbs;
}

/* --------------------------- Held-item dock surface ----------------------- */

/** The undecorated idle-dock prompt (constant interface text — safe in every mode incl. Exam Test). */
export const IDLE_PROMPT_TEXT = 'Tap anything on the bench to pick it up';

const CARRY_GUIDANCE: Readonly<Record<LabObjectKind, string>> = {
  'reagent-bottle': 'Tap a vessel on the bench to pour it.',
  'wash-bottle': 'Tap a vessel on the bench to pour it.',
  'salt-container': 'Tap a test tube to scoop a pinch into it.',
  'test-tube': 'Tap a bottle, the burner or the rod to use it — or put it back.',
  'beaker': 'Tap a bottle, the burner or the rod to use it — or put it back.',
  'watch-glass': 'Tap a bottle, the burner or the rod to use it — or put it back.',
  'burner': 'Tap a vessel on the bench to heat it.',
  'glass-rod': 'Tap a bottle to dip it, or a tube to stir it.',
  'dropper': 'Tap another object to use it — or put it back.',
  'tube-rack': 'Tap another object to use it — or put it back.',
  'tube-holder': 'Tap another object to use it — or put it back.',
  'wire-gauze': 'Tap another object to use it — or put it back.',
  'burette': 'The burette is clamped — use the stopcock pad to run it.',
  'conical-flask': 'The flask sits on the tile — swirl or log a trial from the bench.',
  'pipette': 'Tap the given solution bottle to fill it, or the flask to deliver.',
  'calorimeter': 'Tap a bottle to fill it, or leave it resting on the bench.',
  'thermometer': 'Tap the thermometer to read its scale.',
  'stopclock': 'Tap the stopclock to advance its reading.',
};

/** Held-object guidance: one neutral line per object kind (never identity, never chemistry). */
export function carryGuidanceFor(kind: LabObjectKind): string {
  return CARRY_GUIDANCE[kind] ?? 'Tap another object to use it — or put it back.';
}

export interface DockSurfaceInput {
  /** Object currently in hand, or null. */
  carryId: string | null;
  /** Watch How: the bench replays a frame and ignores input. */
  demoMode: boolean;
  /** Post-submit: the bench no longer accepts taps. */
  locked?: boolean;
}
export type DockSurface = 'tray' | 'idle-prompt' | 'none';
/** ONE derivation: the tray replaces the prompt while carrying; nothing shows in Watch How or after submit. */
export function dockSurfaceFor(input: DockSurfaceInput): DockSurface {
  if (input.demoMode || input.locked) return 'none';
  if (input.carryId) return 'tray';
  return 'idle-prompt';
}

export interface VerbContext {
  /** Explicit heated override (defaults to the target's own `hot` flag). */
  heated?: boolean;
  /** Monotonic event sequence number supplied by the log (defaults to 0). */
  seq?: number;
}

export interface VerbResult {
  state: TableObjectSet;
  event: TableEvent;
  beat: TableBeat;
  outcome: ReactionOutcome | null;
}

function normalisedSeq(ctx: VerbContext): number {
  const raw = ctx.seq;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
  return Math.max(0, Math.floor(raw));
}

/**
 * Applies one verb to a pure state. Validates affordances, mutates contents through the
 * object-model helpers, resolves the reaction and appends exactly one event.
 * A rule that resolves as `refused` tips the bottle but transfers nothing.
 */
export function applyVerb(
  state: TableObjectSet,
  verb: TableVerbId,
  actorId: string,
  targetId: string | null,
  reactions: ReactionTable,
  ctx: VerbContext = {},
): VerbResult {
  const seq = normalisedSeq(ctx);
  const actor = objectById(state, actorId);
  const target = targetId === null || targetId === actorId ? undefined : objectById(state, targetId);

  let nextState = state;
  let subject: LabObject | undefined;
  let outcome: ReactionOutcome | null = null;
  let ruleId: string | null = null;

  const resolve = (candidate: LabObject, reagent: string | null, isHot: boolean) => {
    const matched = matchReactionRule(reactions, {
      actorReagent: reagent,
      target: candidate,
      heated: isHot,
    });
    if (matched) {
      const resolved = matched.resolve({
        actorReagent: reagent,
        target: candidate,
        heated: isHot,
      });
      ruleId = matched.id;
      return resolved;
    }
    return null;
  };

  if (actor && verb === 'pour' && isPourable(actor) && target && isVessel(target) && !target.capped) {
    const reagent = reagentIdOf(actor) ?? actor.id;
    const poured = withContents(target, addReagent(target.contents, reagent, POUR_VOLUME_ML));
    const resolved = resolve(poured, reagent, ctx.heated ?? poured.hot);
    if (resolved?.refused) {
      // Affordance refusal: the bottle tips, nothing transfers.
      outcome = resolved;
      subject = target;
    } else {
      outcome = resolved;
      subject = poured;
      nextState = withObject(nextState, poured);
      nextState = withObject(nextState, { ...actor, used: true });
    }
  } else if (actor && verb === 'scoop' && isScoopable(actor) && target && isVessel(target)) {
    const scooped = withContents(target, addPowder(target.contents, actor.id, 1));
    const resolved = resolve(scooped, null, ctx.heated ?? scooped.hot);
    if (resolved?.refused) {
      outcome = resolved;
      subject = target;
    } else {
      outcome = resolved;
      subject = scooped;
      nextState = withObject(nextState, scooped);
      nextState = withObject(nextState, { ...actor, used: true });
    }
  } else if (actor && verb === 'heat' && isLitBurner(actor) && target && isVessel(target)) {
    const hot: LabObject = { ...target, hot: true };
    const resolved = resolve(hot, null, true);
    outcome = resolved;
    subject = hot;
    nextState = withObject(nextState, hot);
  } else if (actor && verb === 'stir' && isStirrer(actor) && target && isVessel(target)) {
    outcome = resolve(target, null, ctx.heated ?? target.hot);
    subject = target;
  } else if (actor && verb === 'swirl' && isVessel(actor)) {
    outcome = resolve(actor, null, ctx.heated ?? actor.hot);
    subject = actor;
  } else if (actor && verb === 'drain' && isVessel(actor)) {
    const drained: LabObject = {
      ...actor,
      contents: EMPTY_CONTENTS,
      hot: false,
      used: true,
    };
    nextState = withObject(nextState, drained);
    subject = drained;
  } else if (actor && verb === 'cap' && isVessel(actor)) {
    const flipped: LabObject = { ...actor, capped: !actor.capped };
    nextState = withObject(nextState, flipped);
    subject = flipped;
  } else if (actor && verb === 'dip' && isStirrer(actor) && target && isPourable(target)) {
    outcome = resolve(target, reagentIdOf(target), ctx.heated ?? false);
    subject = target;
  }

  if (outcome === null && subject && CONTENT_VERBS.has(verb)) {
    outcome = NEUTRAL_OUTCOME;
  }

  const event: TableEvent = {
    seq,
    verb,
    actorId,
    targetId,
    reactionRuleId: ruleId,
  };

  return {
    state: nextState,
    event,
    beat: beatFor(verb),
    outcome,
  };
}
