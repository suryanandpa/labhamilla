/**
 * Lab-Table typed replayable event log (MIT License).
 *
 * The log is the single grading input and the determinism proof: zero wall-clock fields,
 * zero randomness, fixed key order, stable JSON round-trip. Replaying a log from the initial
 * object set reproduces the exact scene state.
 */
import type { TableObjectSet } from './objectModel';
import { applyVerb, type TableVerbId } from './verbs';
import type { ReactionTable } from './reactionTables';

export interface TableEvent {
  /** Monotonic sequence number (0-based, equals the log length before appending). */
  seq: number;
  verb: TableVerbId;
  actorId: string;
  targetId: string | null;
  /** Matched reaction rule id, or null when no rule applied. */
  reactionRuleId: string | null;
}

export type TableLog = readonly TableEvent[];

export const EMPTY_TABLE_LOG: TableLog = [];

/** Appends one event with `seq = log.length`. Pure: returns a new log. */
export function appendTableEvent(log: TableLog, event: Omit<TableEvent, 'seq'>): TableLog {
  const next: TableEvent = {
    seq: log.length,
    verb: event.verb,
    actorId: event.actorId,
    targetId: event.targetId,
    reactionRuleId: event.reactionRuleId,
  };
  return [...log, next];
}

/** The most recent beat of a log — the camera/dock derivation input (pure, no wall-clock). */
export interface TableBeatRef {
  seq: number;
  verb: TableVerbId;
  actorId: string;
  targetId: string | null;
}

/** Resolves the last beat of a log; an empty or malformed log yields null (never throws). */
export function lastTableBeat(log: TableLog): TableBeatRef | null {
  if (!Array.isArray(log) || log.length === 0) return null;
  const last = log[log.length - 1] as Partial<TableEvent> | null | undefined;
  if (!last || typeof last !== 'object') return null;
  if (typeof last.verb !== 'string' || typeof last.actorId !== 'string') return null;
  return {
    seq: typeof last.seq === 'number' && Number.isFinite(last.seq) ? last.seq : 0,
    verb: last.verb as TableVerbId,
    actorId: last.actorId,
    targetId: typeof last.targetId === 'string' ? last.targetId : null,
  };
}

/** Pure fold over `applyVerb`: replaying a log reproduces the incrementally built state. */
export function replayTableEvents(
  initial: TableObjectSet,
  log: TableLog,
  reactions: ReactionTable,
): TableObjectSet {
  let state = initial;
  for (const event of log) {
    const result = applyVerb(state, event.verb, event.actorId, event.targetId, reactions, {
      seq: event.seq,
    });
    state = result.state;
  }
  return state;
}

/* ------------------------ Outcome-blind bench quip ----------------------- */

/** How many times one verb may draw a watching-partner quip in a session. */
export const QUIP_MAX_PER_VERB = 4;

/**
 * Picks the watching-partner quip for the beat that just landed.
 *
 * OUTCOME-BLIND BY CONSTRUCTION: the only inputs are the rig's string pool, the event log
 * and the visible verb. Nothing about the reaction, the outcome kind, the truth or the
 * student's correctness ever reaches this function, so the same beat draws from the same
 * pool whether the chemistry is right, wrong, or nothing at all. Selection is a pure
 * function of the log (prior count of that verb mod pool length): zero RNG, replay-stable.
 *
 * `log` is the log INCLUDING the beat being reacted to (its last event).
 */
export function pickLabTableQuip<T>(
  pool: readonly T[],
  log: TableLog,
  verb: TableVerbId,
): T | null {
  if (!Array.isArray(pool) || pool.length === 0) return null;
  const limit = log.length > 0 && log[log.length - 1].verb === verb ? log.length - 1 : log.length;
  let prior = 0;
  for (let index = 0; index < limit; index += 1) {
    if (log[index].verb === verb) prior += 1;
  }
  if (prior >= QUIP_MAX_PER_VERB) return null;
  return pool[prior % pool.length] ?? null;
}

/** Stable JSON (fixed key order, no whitespace) for `AttemptSubmission.meta` evidence. */
export function tableLogToJson(log: TableLog): string {
  const rows = log.map((event) => ({
    seq: event.seq,
    verb: event.verb,
    actorId: event.actorId,
    targetId: event.targetId,
    reactionRuleId: event.reactionRuleId,
  }));
  return JSON.stringify(rows);
}

/** Parses a log written by `tableLogToJson`; malformed input yields an empty log. */

export function tableLogFromJson(raw: string): TableLog {
  if (typeof raw !== 'string' || raw.length === 0) return EMPTY_TABLE_LOG;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return EMPTY_TABLE_LOG;
  }
  if (!Array.isArray(parsed)) return EMPTY_TABLE_LOG;
  const log: TableEvent[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const verb = typeof row.verb === 'string' ? (row.verb as TableVerbId) : null;
    const actorId = typeof row.actorId === 'string' ? row.actorId : null;
    if (!verb || !actorId) continue;
    log.push({
      seq: log.length,
      verb,
      actorId,
      targetId: typeof row.targetId === 'string' ? row.targetId : null,
      reactionRuleId: typeof row.reactionRuleId === 'string' ? row.reactionRuleId : null,
    });
  }
  return log;
}
