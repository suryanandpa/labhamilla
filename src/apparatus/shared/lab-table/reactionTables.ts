/**
 * Lab-Table reaction tables (MIT License).
 *
 * DATA-driven outcomes: the kernel ships NO rules and knows NO chemistry. A rig supplies
 * its own `ReactionTable` whose rules resolve captions from its own pinned, dossier-verbatim
 * observation wording. Resolution is a pure first-match over the table.
 */
import type { LabObject, ReagentId } from './objectModel';

export type ReactionOutcomeKind =
  | 'none'
  | 'colour-change'
  | 'precipitate'
  | 'gas'
  | 'smell'
  | 'flame'
  | 'dissolve';

export type ReactionGlyphShape =
  | 'bubbles'
  | 'ppt-cluster'
  | 'fume-plume'
  | 'swatch'
  | 'smell-squiggle'
  | 'flame-tongue'
  | 'clear';

export interface ReactionGlyph {
  shape: ReactionGlyphShape;
  tintHex: string;
}

export interface ReactionOutcome {
  kind: ReactionOutcomeKind;
  /** The lab's dossier-verbatim observation wording. Never an identity hint. */
  caption: string;
  glyph: ReactionGlyph;
  /**
   * Bench affordance refusal: the bottle tips, nothing transfers, and the caption states
   * the lab's own procedure requirement. Absent on every ordinary outcome.
   */
  refused?: boolean;
}

export interface ReactionContext {
  /** Reagent dispensed by the acting object, or null for non-pour verbs. */
  actorReagent: ReagentId | null;
  /** The vessel being acted on (already carrying the transfer for pour / scoop). */
  target: LabObject;
  heated: boolean;
}

export interface ReactionRule {
  id: string;
  when: (ctx: ReactionContext) => boolean;
  resolve: (ctx: ReactionContext) => ReactionOutcome;
}

export type ReactionTable = readonly ReactionRule[];

/** Neutral bench outcome: no observable change. */
export const NEUTRAL_OUTCOME: ReactionOutcome = {
  kind: 'none',
  caption: 'No visible change.',
  glyph: { shape: 'clear', tintHex: '#FFF8F0' },
};

/** First matching rule, or null. Pure and total. */
export function matchReactionRule(table: ReactionTable, ctx: ReactionContext): ReactionRule | null {
  for (const rule of table) {
    if (rule.when(ctx)) return rule;
  }
  return null;
}

/** First-match outcome, or null when no rule applies. */
export function matchReaction(table: ReactionTable, ctx: ReactionContext): ReactionOutcome | null {
  const rule = matchReactionRule(table, ctx);
  return rule ? rule.resolve(ctx) : null;
}
