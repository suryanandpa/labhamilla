import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { isBlueDominantHex } from '../tokens';
import {
  EMPTY_CONTENTS,
  LAB_OBJECT_KINDS,
  POUR_VOLUME_ML,
  addPowder,
  addReagent,
  createLabObject,
  createTableObjectSet,
  isEmpty,
  isHeatable,
  isVessel,
  normaliseContents,
  objectById,
  readingOf,
  reagentIdOf,
  updateObject,
  withContents,
  type LabContents,
  type LabObject,
  type TableObjectSet,
} from '../lab-table/objectModel';
import {
  IDLE_PROMPT_TEXT,
  TABLE_VERBS,
  VERB_SFX,
  applyVerb,
  beatFor,
  carryGuidanceFor,
  dockSurfaceFor,
  resolvePairVerb,
  singleTargetVerbs,
  type TableVerbId,
} from '../lab-table/verbs';
import {
  NEUTRAL_OUTCOME,
  matchReaction,
  matchReactionRule,
  type ReactionRule,
  type ReactionTable,
} from '../lab-table/reactionTables';
import {
  appendTableEvent,
  lastTableBeat,
  replayTableEvents,
  tableLogFromJson,
  tableLogToJson,
  type TableEvent,
  QUIP_MAX_PER_VERB,
  pickLabTableQuip,
  type TableLog,
} from '../lab-table/eventLog';
import {
  LAB_TABLE_FORBIDDEN_ATTRS,
  OPTICAL_LOUPE_KINDS,
  hintSurfaceVisible,
  listLabTableGuardSweep,
  opticalLoupeKind,
  outcomeVisible,
  revealVisible,
} from '../lab-table/examGuard';
import {
  BuretteGauge,
  TableObjectArt,
  ThermometerGauge,
  buretteReadingHundredths,
  formatPlateLabel,
} from '../lab-table/scene/TableObjectArt';
import {
  BEAT_FRAME_MS,
  CLOSE_UP_EASE_CURVE,
  CLOSE_UP_EASE_MS,
  CLOSE_UP_MAGNIFICATION,
  CLOSE_UP_PAD_FACTOR,
  CLOSE_UP_RETURN_CURVE,
  CLOSE_UP_RETURN_MS,
  CLOSE_UP_VERBS,
  FLOATING_TEXT_PLACEMENTS,
  MIN_HIT_PX,
  POUR_STREAM_ARC_LIFT,
  POUR_STREAM_DRAW_MS,
  POUR_STREAM_DROPLETS,
  POUR_STREAM_HIGHLIGHT,
  POUR_STREAM_STROKE,
  POUR_STREAM_TOTAL_MS,
  STAGE_WIDTH,
  TABLE_BREAKPOINTS,
  TEXT_FACES,
  VIEWBOX_HEIGHT,
  ZOOM_LEVELS,
  buildTableLayout,
  clampPan,
  clampZoom,
  closeUpCssTransition,
  closeUpFocusRect,
  closeUpTimeline,
  composeCloseUpTransform,
  hitTest,
  isCloseUpVerb,
  loupeCropFor,
  placementById,
  pourStreamGeometry,
  stepZoom,
  type CloseUpComposeInput,
  type CloseUpFocus,
  type TableBreakpoint,
  type TableLayoutEntry,
} from '../lab-table/scene/geometry';
import {
  BACKDROP_DESK_EDGE_MARGIN,
  BACKDROP_DRESSING_MIN_FREE,
  BACKDROP_DRESSING_TOP_INSET,
  BACKDROP_FLOOR_FIRST_SEAM,
  BACKDROP_FLOOR_SEAM_STEP,
  BACKDROP_PLANK_HEIGHT,
  BACKDROP_PLANK_INSET,
  BACKDROP_PLANK_OVERLAP,
  BACKDROP_TILE_GAP,
  BACKDROP_TILE_PITCH,
  TableBackdrop,
  deriveBackdropAnchors,
  planBackdrop,
  type BackdropAnchors,
  type BackdropRect,
} from '../lab-table/scene/TableBackdrop';
import { LabTableScene } from '../lab-table/scene/LabTableScene';
import { SFX_NAMES } from '@/utils/sfx';
import { mulberry32 } from '@/utils/seededRandom';

/* -------------------------------------------------------------------------- */

const MALAYALAM_RE = /[\u0D00-\u0D7F]/;
const UNSEEDED_RANDOM = 'Math.' + 'random(';

/** Raw source of every kernel module (no node:fs needed). */
const RAW_SOURCE = import.meta.glob('../lab-table/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

const CHEMISTRY_WORDS =
  /\b(?:carbonate|acetate|chloride|nitrate|sulphate|ammonium|cation|anion|CuSO)/i;

function baseSet(): TableObjectSet {
  const objects: LabObject[] = [
    createLabObject({ id: 'sample-jar', kind: 'salt-container', label: 'Given sample', slotId: 'bench-a' }),
    createLabObject({ id: 'rinse-bottle', kind: 'wash-bottle', label: 'Water', slotId: 'shelf-1' }),
    createLabObject({ id: 'bottle-fizz', kind: 'reagent-bottle', label: 'Reagent A', slotId: 'shelf-2' }),
    createLabObject({ id: 'bottle-quiet', kind: 'reagent-bottle', label: 'Reagent B', slotId: 'shelf-3' }),
    createLabObject({ id: 'tube-1', kind: 'test-tube', label: 'Tube 1', slotId: 'rack-1' }),
    createLabObject({ id: 'tube-2', kind: 'test-tube', label: 'Tube 2', slotId: 'rack-2' }),
    createLabObject({ id: 'burner-1', kind: 'burner', label: 'Burner', slotId: 'bench-burner', lit: true }),
    createLabObject({ id: 'rod-1', kind: 'glass-rod', label: 'Glass rod', slotId: 'bench-rod' }),
  ];
  return createTableObjectSet(objects, [{ id: 'shelf-1', kind: 'shelf' }]);
}

const TEST_RULES: ReactionTable = [
  {
    id: 'rule-fizz',
    when: (ctx) => ctx.actorReagent === 'bottle-fizz' && ctx.target.contents.kind === 'solution',
    resolve: () => ({
      kind: 'gas',
      caption: 'Brisk fizzing.',
      glyph: { shape: 'bubbles', tintHex: '#FFF8F0' },
    }),
  },
  {
    id: 'rule-fizz-hot',
    when: (ctx) => ctx.heated && ctx.actorReagent === null && ctx.target.hot,
    resolve: () => ({
      kind: 'smell',
      caption: 'Sharp smell on warming.',
      glyph: { shape: 'fume-plume', tintHex: '#D9CBB4' },
    }),
  },
  {
    id: 'rule-refuse',
    when: (ctx) => ctx.actorReagent === 'bottle-quiet' && ctx.target.contents.kind === 'solution',
    resolve: () => ({
      kind: 'none',
      caption: 'Nothing transfers.',
      glyph: { shape: 'clear', tintHex: '#FFF8F0' },
      refused: true,
    }),
  },
];

const VERB_POOL: readonly TableVerbId[] = TABLE_VERBS;

function seededSequence(seed: number, steps: number): TableLog {
  const rng = mulberry32(seed);
  const ids = baseSet().objects.map((obj) => obj.id);
  let log: TableLog = [];
  for (let i = 0; i < steps; i += 1) {
    const verb = VERB_POOL[Math.floor(rng() * VERB_POOL.length)];
    const actorId = ids[Math.floor(rng() * ids.length)];
    const targetId = ids[Math.floor(rng() * ids.length)];
    log = appendTableEvent(log, {
      verb,
      actorId,
      targetId: targetId === actorId ? null : targetId,
      reactionRuleId: null,
    });
  }
  return log;
}

function buildIncremental(seed: number, steps: number): TableObjectSet {
  const rng = mulberry32(seed);
  const initial = baseSet();
  const ids = initial.objects.map((obj) => obj.id);
  let state = initial;
  let seq = 0;
  for (let i = 0; i < steps; i += 1) {
    const verb = VERB_POOL[Math.floor(rng() * VERB_POOL.length)];
    const actorId = ids[Math.floor(rng() * ids.length)];
    const targetId = ids[Math.floor(rng() * ids.length)];
    const result = applyVerb(state, verb, actorId, targetId === actorId ? null : targetId, TEST_RULES, {
      seq,
    });
    state = result.state;
    seq += 1;
  }
  return state;
}

/* ================================ group 1 ================================= */

describe('1. Lab-table object model', () => {
  it('creates objects with finite, serialisable values and a closed kind union', () => {
    const set = baseSet();
    expect(LAB_OBJECT_KINDS).toHaveLength(18);
    expect(new Set(LAB_OBJECT_KINDS).size).toBe(18);
    for (const obj of set.objects) {
      expect(LAB_OBJECT_KINDS).toContain(obj.kind);
      expect(JSON.parse(JSON.stringify(obj))).toEqual(obj);
    }
    expect(set.slots).toEqual([{ id: 'shelf-1', kind: 'shelf' }]);
  });

  it('keeps every contents transition finite and NaN-free', () => {
    const set = baseSet();
    const tube = createLabObject({ id: 't', kind: 'test-tube', label: 'Tube', slotId: 'rack-1' });
    expect(isEmpty(tube)).toBe(true);
    expect(reagentIdOf(tube)).toBeNull();

    const bottle = createLabObject({ id: 'b', kind: 'reagent-bottle', label: 'B', slotId: 'shelf-1' });
    expect(reagentIdOf(bottle)).toBe('b');

    let contents = addReagent(tube.contents, 'b', Number.NaN);
    expect(contents.kind).toBe('solution');
    if (contents.kind === 'solution') {
      expect(Number.isNaN(contents.volumeMl)).toBe(false);
      expect(contents.volumeMl).toBe(0);
      expect(contents.reagents).toEqual(['b']);
    }

    contents = addReagent(addReagent(tube.contents, 'b', POUR_VOLUME_ML), 'b', POUR_VOLUME_ML);
    if (contents.kind === 'solution') {
      expect(contents.reagents).toEqual(['b', 'b']);
      expect(contents.volumeMl).toBe(POUR_VOLUME_ML * 2);
    }

    const powder = addPowder(EMPTY_CONTENTS, 'sample-jar', 2);
    expect(powder.kind).toBe('powder');
    if (powder.kind === 'powder') expect(powder.scoops).toBe(2);

    const wetted = addReagent(powder, 'b', POUR_VOLUME_ML);
    expect(wetted.kind).toBe('solution');
    if (wetted.kind === 'solution') expect(wetted.ofSalt).toBe(true);

    const refilled = updateObject(set, 'tube-1', { contents: wetted, hot: true });
    const updated = objectById(refilled, 'tube-1');
    expect(updated?.hot).toBe(true);
    expect(updated?.used).toBe(true);
    expect(JSON.parse(JSON.stringify(updated))).toEqual(updated);
    for (const obj of refilled.objects) {
      const serialised = JSON.stringify(obj);
      expect(serialised.includes('null')).toBe(false);
    }
  });

  it('never mutates the input set on an update', () => {
    const set = baseSet();
    const next = withContents(objectById(set, 'tube-1') as LabObject, addPowder(EMPTY_CONTENTS, 'x', 1));
    expect(next.id).toBe('tube-1');
    expect(objectById(set, 'tube-1')?.contents.kind).toBe('empty');
    expect(updateObject(set, 'missing-id', { hot: true })).toBe(set);
  });
});

/* ================================ group 2 ================================= */

describe('2. Lab-table verbs', () => {
  it('resolves the affordance matrix from one shared function', () => {
    const set = baseSet();
    const get = (id: string) => objectById(set, id) as LabObject;
    expect(resolvePairVerb(get('bottle-fizz'), get('tube-1'))).toBe('pour');
    expect(resolvePairVerb(get('rinse-bottle'), get('tube-2'))).toBe('pour');
    expect(resolvePairVerb(get('sample-jar'), get('tube-1'))).toBe('scoop');
    expect(resolvePairVerb(get('burner-1'), get('tube-1'))).toBe('heat');
    expect(resolvePairVerb(get('rod-1'), get('bottle-fizz'))).toBe('dip');
    expect(resolvePairVerb(get('rod-1'), get('tube-1'))).toBe('stir');
    expect(resolvePairVerb(get('burner-1'), get('bottle-fizz'))).toBeNull();
    expect(resolvePairVerb(get('tube-1'), get('tube-2'))).toBeNull();
    expect(resolvePairVerb(get('tube-1'), null)).toBeNull();

    const filled = objectById(
      updateObject(set, 'tube-1', { contents: addReagent(EMPTY_CONTENTS, 'rinse-bottle', POUR_VOLUME_ML) }),
      'tube-1',
    ) as LabObject;
    expect(resolvePairVerb(filled, filled)).toBe('swirl');
    expect(singleTargetVerbs(filled)).toEqual(['swirl', 'drain', 'cap']);
    expect(singleTargetVerbs(get('tube-1'))).toEqual(['swirl', 'cap']);
    expect(singleTargetVerbs(get('burner-1'))).toEqual([]);
  });

  it('reuses ONLY the shipped 8-name SFX palette with one beat per verb', () => {
    expect(Object.keys(VERB_SFX).sort()).toEqual([...TABLE_VERBS].sort());
    for (const verb of TABLE_VERBS) {
      const name = VERB_SFX[verb];
      expect(SFX_NAMES).toContain(name);
      const beat = beatFor(verb);
      expect(beat.verb).toBe(verb);
      expect(beat.sfx).toBe(name);
      expect(Number.isFinite(beat.frames)).toBe(true);
      expect(beat.frames).toBeGreaterThan(0);
    }
    expect(SFX_NAMES).toHaveLength(8);
  });

  it('pours, scoops, heats, drains and caps through the pure reducer', () => {
    const initial = baseSet();
    const poured = applyVerb(initial, 'pour', 'rinse-bottle', 'tube-1', TEST_RULES, { seq: 0 });
    expect(poured.event).toEqual({
      seq: 0,
      verb: 'pour',
      actorId: 'rinse-bottle',
      targetId: 'tube-1',
      reactionRuleId: null,
    });
    const tube = objectById(poured.state, 'tube-1') as LabObject;
    expect(tube.contents.kind).toBe('solution');
    if (tube.contents.kind === 'solution') expect(tube.contents.reagents).toEqual(['rinse-bottle']);
    expect(poured.outcome).toEqual(NEUTRAL_OUTCOME);

    const scooped = applyVerb(initial, 'scoop', 'sample-jar', 'tube-1', TEST_RULES, { seq: 1 });
    expect(objectById(scooped.state, 'tube-1')?.contents.kind).toBe('powder');

    const fizz = applyVerb(scooped.state, 'pour', 'bottle-fizz', 'tube-1', TEST_RULES, { seq: 2 });
    expect(fizz.outcome?.kind).toBe('gas');
    expect(fizz.event.reactionRuleId).toBe('rule-fizz');
    expect(fizz.beat.animation).toBe('pour-arc');

    const heated = applyVerb(scooped.state, 'heat', 'burner-1', 'tube-1', TEST_RULES, { seq: 3 });
    expect(objectById(heated.state, 'tube-1')?.hot).toBe(true);
    expect(heated.outcome?.kind).toBe('smell');

    const capped = applyVerb(scooped.state, 'cap', 'tube-1', null, TEST_RULES, { seq: 4 });
    expect(objectById(capped.state, 'tube-1')?.capped).toBe(true);
    const uncapped = applyVerb(capped.state, 'cap', 'tube-1', null, TEST_RULES, { seq: 5 });
    expect(objectById(uncapped.state, 'tube-1')?.capped).toBe(false);

    const drained = applyVerb(poured.state, 'drain', 'tube-1', null, TEST_RULES, { seq: 6 });
    expect(objectById(drained.state, 'tube-1')?.contents.kind).toBe('empty');
  });

  it('is pure: identical inputs give deep-equal state, event, beat and outcome', () => {
    const initial = baseSet();
    const a = applyVerb(initial, 'pour', 'bottle-fizz', 'tube-1', TEST_RULES, { seq: 7 });
    const b = applyVerb(initial, 'pour', 'bottle-fizz', 'tube-1', TEST_RULES, { seq: 7 });
    expect(a).toEqual(b);
    expect(a.state).not.toBe(b.state);
  });

  it('keeps repeat pours idempotent-plus and refuses a refused transfer', () => {
    const initial = baseSet();
    const first = applyVerb(initial, 'pour', 'bottle-fizz', 'tube-1', TEST_RULES, { seq: 0 });
    const second = applyVerb(first.state, 'pour', 'bottle-fizz', 'tube-1', TEST_RULES, { seq: 1 });
    const tube = objectById(second.state, 'tube-1') as LabObject;
    if (tube.contents.kind === 'solution') {
      expect(tube.contents.reagents).toEqual(['bottle-fizz', 'bottle-fizz']);
      expect(tube.contents.volumeMl).toBe(POUR_VOLUME_ML * 2);
    }
    expect(second.outcome?.caption).toBe(first.outcome?.caption);

    const scooped = applyVerb(initial, 'scoop', 'sample-jar', 'tube-1', TEST_RULES, { seq: 2 });
    const refused = applyVerb(scooped.state, 'pour', 'bottle-quiet', 'tube-1', TEST_RULES, { seq: 3 });
    expect(refused.outcome?.refused).toBe(true);
    expect(refused.event.reactionRuleId).toBe('rule-refuse');
    const untouched = objectById(refused.state, 'tube-1') as LabObject;
    expect(untouched.contents.kind).toBe('powder');
    if (untouched.contents.kind === 'powder') expect(untouched.contents.scoops).toBe(1);
  });

  it('appends exactly one event for every verb, even for an impossible pair', () => {
    const initial = baseSet();
    for (const verb of TABLE_VERBS) {
      const result = applyVerb(initial, verb, 'burner-1', 'bottle-fizz', TEST_RULES, { seq: 9 });
      expect(result.event.verb).toBe(verb);
      expect(result.event.seq).toBe(9);
      expect(result.beat.verb).toBe(verb);
      expect(result.state.objects).toHaveLength(initial.objects.length);
    }
  });

  it('fills the neutral outcome for content verbs that match no rule', () => {
    const initial = baseSet();
    const watered = applyVerb(initial, 'pour', 'rinse-bottle', 'tube-1', TEST_RULES, { seq: 0 });
    expect(watered.outcome).toEqual(NEUTRAL_OUTCOME);
    expect(watered.event.reactionRuleId).toBeNull();
    const picked = applyVerb(initial, 'pick', 'tube-1', null, TEST_RULES, { seq: 1 });
    expect(picked.outcome).toBeNull();
  });
});

/* ================================ group 3 ================================= */

describe('3. No-chemistry proof and reaction tables', () => {
  it('ships zero lab-specific chemistry in the kernel raw source', () => {
    const files = Object.entries(RAW_SOURCE);
    expect(files.length).toBeGreaterThanOrEqual(6);
    for (const [path, content] of files) {
      expect(content.length, path).toBeGreaterThan(50);
      expect(path.includes('test-tube-rack'), path).toBe(false);
      expect(CHEMISTRY_WORDS.test(content), path).toBe(false);
      expect(/from\s+['"][^'"]*test-tube-rack/.test(content), path).toBe(false);
      expect(MALAYALAM_RE.test(content), path).toBe(false);
      expect(content.includes(UNSEEDED_RANDOM), path).toBe(false);
      expect(/https?:\/\//.test(content), path).toBe(false);
      expect(/<img[^>]+src=["']https?:/i.test(content), path).toBe(false);
      expect(content.includes('DEC' + '-') || content.includes('TASK' + '-')).toBe(false);
    }
  });

  it('resolves rules first-match and falls back to the neutral outcome', () => {
    const set = baseSet();
    const tube = objectById(set, 'tube-1') as LabObject;
    const filled = withContents(tube, addReagent(tube.contents, 'bottle-fizz', POUR_VOLUME_ML));
    const ctx = { actorReagent: 'bottle-fizz', target: filled, heated: false };
    expect(matchReactionRule(TEST_RULES, ctx)?.id).toBe('rule-fizz');
    expect(matchReaction(TEST_RULES, ctx)?.kind).toBe('gas');
    expect(matchReaction(TEST_RULES, { ...ctx, heated: true })?.kind).toBe('gas');
    expect(matchReaction(TEST_RULES, { ...ctx, actorReagent: 'bottle-unknown' })).toBeNull();
    expect(matchReaction([], ctx)).toBeNull();
    expect(NEUTRAL_OUTCOME.kind).toBe('none');
    expect(NEUTRAL_OUTCOME.caption).toBe('No visible change.');
    expect(NEUTRAL_OUTCOME.refused).toBeUndefined();
  });

  it('honours first-match ordering when two rules both apply', () => {
    const set = baseSet();
    const tube = objectById(set, 'tube-2', ) as LabObject;
    const hot = { ...tube, hot: true };
    const ordered: ReactionTable = [
      {
        id: 'first',
        when: () => true,
        resolve: () => ({ kind: 'flame', caption: 'first', glyph: { shape: 'flame-tongue', tintHex: '#F3722C' } }),
      },
      {
        id: 'second',
        when: () => true,
        resolve: () => ({ kind: 'none', caption: 'second', glyph: { shape: 'clear', tintHex: '#FFF8F0' } }),
      },
    ];
    expect(matchReactionRule(ordered, { actorReagent: null, target: hot, heated: true })?.id).toBe('first');
    const rules: readonly ReactionRule[] = ordered;
    expect(rules).toHaveLength(2);
  });
});

/* ================================ group 4 ================================= */

describe('4. Event log determinism', () => {
  it('appends monotonic sequence numbers', () => {
    let log: TableLog = [];
    for (let i = 0; i < 5; i += 1) {
      log = appendTableEvent(log, { verb: 'pick', actorId: 'tube-1', targetId: null, reactionRuleId: null });
    }
    expect(log.map((event) => event.seq)).toEqual([0, 1, 2, 3, 4]);
  });

  it('replays byte-identically over 60 seeded sequences', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const log = seededSequence(seed, 40);
      const replayed = replayTableEvents(baseSet(), log, TEST_RULES);
      const incremental = buildIncremental(seed, 40);
      expect(JSON.parse(JSON.stringify(replayed))).toEqual(JSON.parse(JSON.stringify(incremental)));
      expect(replayTableEvents(baseSet(), log, TEST_RULES)).toEqual(replayed);
    }
  });

  it('round-trips JSON with a fixed key order and zero clock fields', () => {
    const log = seededSequence(42, 30);
    const json = tableLogToJson(log);
    const restored = tableLogFromJson(json);
    expect(restored).toEqual(log);
    expect(tableLogToJson(restored)).toBe(json);
    for (const event of log) {
      expect(Object.keys(event)).toEqual(['seq', 'verb', 'actorId', 'targetId', 'reactionRuleId']);
      expect(typeof event.seq).toBe('number');
    }
    expect(json.includes('time')).toBe(false);
    expect(json.includes('date')).toBe(false);
    expect(json.includes('random')).toBe(false);
    expect(tableLogFromJson('not json')).toEqual([]);
    expect(tableLogFromJson('{"seq":1}')).toEqual([]);
  });

  it('produces the same log twice for the same seed', () => {
    const a: TableEvent[] = [...seededSequence(7, 25)];
    const b: TableEvent[] = [...seededSequence(7, 25)];
    expect(a).toEqual(b);
  });

  it('picks bench quips from the log alone (replay-stable, throttled)', () => {
    const pool = ['first', 'second', 'third'];
    let log: TableLog = [];
    const picks: Array<string | null> = [];
    for (let index = 0; index < 6; index += 1) {
      log = appendTableEvent(log, {
        verb: 'pour',
        actorId: 'bottle-fizz',
        targetId: 'tube-1',
        reactionRuleId: null,
      });
      picks.push(pickLabTableQuip(pool, log, 'pour'));
    }
    expect(picks).toEqual(['first', 'second', 'third', 'first', null, null]);
    expect(QUIP_MAX_PER_VERB).toBe(4);
    // A verb with no pool draws nothing, and an empty pool never throws.
    expect(pickLabTableQuip([], log, 'pour')).toBeNull();
    // Same log, same pick — replaying the log reproduces every quip.
    expect(pickLabTableQuip(pool, log, 'pour')).toBe(pickLabTableQuip(pool, log, 'pour'));
  });

  it('keeps the quip picker outcome-blind (same beat, any chemistry, same quip)', () => {
    // Only three inputs exist: the rig's pool, the log and the visible verb.
    expect(pickLabTableQuip.length).toBe(3);

    const pool = ['quip-a', 'quip-b'];
    const richOutcomes: ReactionTable = [
      {
        id: 'loud',
        when: () => true,
        resolve: () => ({ kind: 'gas', caption: 'LOUD', glyph: { shape: 'bubbles', tintHex: '#FFF8F0' } }),
      },
    ];
    const quietOutcomes: ReactionTable = [];

    const run = (reactions: ReactionTable): Array<string | null> => {
      let state = baseSet();
      let log: TableLog = [];
      const picks: Array<string | null> = [];
      for (let index = 0; index < 3; index += 1) {
        const result = applyVerb(state, 'pour', 'bottle-fizz', 'tube-1', reactions, { seq: index });
        state = result.state;
        log = appendTableEvent(log, result.event);
        expect(result.outcome === null || result.outcome.kind !== 'none').toBe(
          reactions.length > 0,
        );
        picks.push(pickLabTableQuip(pool, log, 'pour'));
      }
      return picks;
    };

    const loud = run(richOutcomes);
    const quiet = run(quietOutcomes);
    expect(loud).toEqual(quiet);
    expect(loud).toEqual(['quip-a', 'quip-b', 'quip-a']);
  });
});

/* ================================ group 5 ================================= */

/** 13 shelf + 14 bench entries — the frozen layout fixture for the geometry groups. */
const faceEntries: TableLayoutEntry[] = [
  ...Array.from({ length: 13 }, (_, index) => ({ id: 'bottle-' + index, zone: 'shelf' as const })),
  ...Array.from({ length: 14 }, (_, index) => ({ id: 'bench-' + index, zone: 'bench' as const })),
];

describe('5. Exam-guard seams and geometry', () => {
  it('gates outcomes, hints and reveals from one seam set', () => {
    expect(outcomeVisible('exam', false)).toBe(false);
    expect(outcomeVisible('exam', true)).toBe(true);
    expect(outcomeVisible('learn', false)).toBe(true);
    expect(outcomeVisible('auto-demo', false)).toBe(true);
    expect(revealVisible(false)).toBe(false);
    expect(revealVisible(true)).toBe(true);
    expect(hintSurfaceVisible('exam')).toBe(false);
    expect(hintSurfaceVisible('learn')).toBe(true);
    expect(hintSurfaceVisible('auto-demo')).toBe(true);
    expect(LAB_TABLE_FORBIDDEN_ATTRS).toEqual(['data-lt-true', 'data-correct', 'data-answer']);
    const sweep = listLabTableGuardSweep();
    expect(sweep).toContain('#lt-scene');
    expect(sweep).toContain('#lt-readiness');
    expect(sweep).toContain('[data-lt-option-set]');
    for (const attr of LAB_TABLE_FORBIDDEN_ATTRS) expect(sweep).toContain(attr);
  });

  it('keeps every hit rect at least 44 px and non-overlapping at 360 / 768 / 1280', () => {
    for (const breakpoint of TABLE_BREAKPOINTS) {
      const layout = buildTableLayout(breakpoint, faceEntries);
      expect(layout.placements).toHaveLength(faceEntries.length);
      expect(layout.hits).toHaveLength(faceEntries.length);
      for (const hit of layout.hits) {
        expect(hit.width, breakpoint + ' ' + hit.id).toBeGreaterThanOrEqual(MIN_HIT_PX);
        expect(hit.height, breakpoint + ' ' + hit.id).toBeGreaterThanOrEqual(MIN_HIT_PX);
        expect(hit.width, breakpoint + ' ' + hit.id).toBeCloseTo(layout.cell * layout.scale, 5);
      }
      for (let i = 0; i < layout.hits.length; i += 1) {
        for (let j = i + 1; j < layout.hits.length; j += 1) {
          const a = layout.hits[i];
          const b = layout.hits[j];
          const overlapX = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
          const overlapY = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
          expect(overlapX > 0.001 && overlapY > 0.001, breakpoint + ' ' + a.id + ' vs ' + b.id).toBe(false);
        }
      }
      for (const placement of layout.placements) {
        expect(placement.x).toBeGreaterThanOrEqual(0);
        expect(placement.y).toBeGreaterThanOrEqual(0);
        expect(placement.x + placement.size).toBeLessThanOrEqual(1200);
      }
      const last = layout.placements[layout.placements.length - 1];
      expect(last.y + last.size).toBeLessThanOrEqual(layout.viewBoxHeight);
    }
  });

  it('lays out the 360 bench at the measured 272 px stage: 200-unit cells, 1320-tall box, ≥44 px, zero overlap, centre-hits-self', () => {
    expect(STAGE_WIDTH[360]).toBe(272);
    expect(VIEWBOX_HEIGHT[360]).toBe(1320);
    expect(VIEWBOX_HEIGHT[768]).toBe(760);
    expect(VIEWBOX_HEIGHT[1280]).toBe(760);
    const expectedCells: Record<TableBreakpoint, number> = { 360: 200, 768: 80, 1280: 72 };
    for (const breakpoint of TABLE_BREAKPOINTS) {
      const layout = buildTableLayout(breakpoint, faceEntries);
      expect(layout.cell, 'cell ' + breakpoint).toBe(expectedCells[breakpoint]);
      expect(layout.scale, 'scale ' + breakpoint).toBeCloseTo(STAGE_WIDTH[breakpoint] / 1200, 10);
      expect(layout.viewBoxHeight, 'viewBoxHeight ' + breakpoint).toBe(
        Math.max(VIEWBOX_HEIGHT[breakpoint], layout.placements.reduce((max, placement) => Math.max(max, placement.y + placement.size), 0) + 8),
      );
      expect(layout.viewBoxHeight, 'floor ' + breakpoint).toBeGreaterThanOrEqual(VIEWBOX_HEIGHT[breakpoint]);
      for (const hit of layout.hits) {
        expect(hit.width, breakpoint + ' ' + hit.id).toBeGreaterThanOrEqual(MIN_HIT_PX);
        expect(hit.height, breakpoint + ' ' + hit.id).toBeGreaterThanOrEqual(MIN_HIT_PX);
      }
      for (let i = 0; i < layout.hits.length; i += 1) {
        for (let j = i + 1; j < layout.hits.length; j += 1) {
          const a = layout.hits[i];
          const b = layout.hits[j];
          const overlapX = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
          const overlapY = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
          expect(overlapX > 0.001 && overlapY > 0.001, breakpoint + ' ' + a.id + ' vs ' + b.id).toBe(false);
        }
      }
      for (const hit of layout.hits) {
        expect(hitTest(layout, hit.left + hit.width / 2, hit.top + hit.height / 2), breakpoint + ' ' + hit.id).toBe(
          hit.id,
        );
      }
      for (const placement of layout.placements) {
        expect(placement.x).toBeGreaterThanOrEqual(0);
        expect(placement.y).toBeGreaterThanOrEqual(0);
        expect(placement.x + placement.size).toBeLessThanOrEqual(1200);
        expect(placement.y + placement.size).toBeLessThanOrEqual(layout.viewBoxHeight);
      }
    }
    const layout360 = buildTableLayout(360, faceEntries);
    expect(layout360.viewBoxHeight).toBeGreaterThanOrEqual(1264);
    expect(layout360.viewBoxHeight).toBe(1320);
    expect(layout360.stageHeight).toBeCloseTo(299.2, 5);
    expect(layout360.desk.farY).toBe(644);
    expect(layout360.desk.nearY).toBe(1272);
    const bottom = placementById(layout360, 'bench-13');
    expect(bottom).toBeDefined();
    if (!bottom) return;
    const crop = loupeCropFor(bottom, 2.5, layout360.viewBoxHeight);
    expect(crop.y).toBeGreaterThanOrEqual(0);
    expect(crop.y).toBeLessThanOrEqual(layout360.viewBoxHeight - crop.size);
    const centreY = bottom.y + bottom.size / 2;
    expect(centreY).toBeGreaterThanOrEqual(crop.y);
    expect(centreY).toBeLessThanOrEqual(crop.y + crop.size);
  });

  it('hit-tests the layout and centres the loupe crop on an object', () => {
    const layout = buildTableLayout(360, faceEntries);
    const placement = placementById(layout, 'bottle-0');
    expect(placement).toBeDefined();
    if (!placement) return;
    const hit = layout.hits.find((entry) => entry.id === 'bottle-0');
    expect(hit).toBeDefined();
    if (!hit) return;
    expect(hitTest(layout, hit.left + hit.width / 2, hit.top + hit.height / 2)).toBe('bottle-0');
    expect(hitTest(layout, -10, -10)).toBeNull();
    const crop = loupeCropFor(placement, 2.5);
    expect(crop.factor).toBe(2.5);
    expect(crop.size).toBeGreaterThanOrEqual(MIN_HIT_PX);
    expect(crop.x).toBeGreaterThanOrEqual(0);
    expect(crop.y).toBeGreaterThanOrEqual(0);
    expect(crop.x + crop.size).toBeLessThanOrEqual(1200);
    expect(crop.y + crop.size).toBeLessThanOrEqual(760);
  });

  it('clamps zoom to the ladder and pans to the zoomed bounds', () => {
    expect(ZOOM_LEVELS).toEqual([1, 1.75, 2.5]);
    expect(clampZoom(0.2)).toBe(1);
    expect(clampZoom(99)).toBe(2.5);
    expect(stepZoom(1, 1)).toBe(1.75);
    expect(stepZoom(1.75, 1)).toBe(2.5);
    expect(stepZoom(2.5, 1)).toBe(2.5);
    expect(stepZoom(2.5, -1)).toBe(1.75);
    expect(stepZoom(1, -1)).toBe(1);
    expect(clampPan({ x: 9999, y: 9999 }, 1, 344, 218)).toEqual({ x: 0, y: 0 });
    const pan = clampPan({ x: 9999, y: -9999 }, 2.5, 344, 218);
    expect(pan.x).toBeCloseTo(258, 5);
    expect(pan.y).toBeCloseTo(-163.5, 5);
  });

  it('places every floating text on a token face', () => {
    expect(FLOATING_TEXT_PLACEMENTS.length).toBeGreaterThan(0);
    for (const placement of FLOATING_TEXT_PLACEMENTS) {
      expect(TEXT_FACES).toContain(placement.face);
      expect(Number.isFinite(placement.x)).toBe(true);
      expect(Number.isFinite(placement.y)).toBe(true);
    }
  });
});

/* ================================ group 6 ================================= */

describe('6. Action close-up camera (pure)', () => {
  it('frames one object with a padded, clamped focus rect', () => {
    for (const breakpoint of [360, 1280] as const) {
      const layout = buildTableLayout(breakpoint, faceEntries);
      const placement = placementById(layout, 'bottle-0');
      expect(placement, 'placement ' + breakpoint).toBeDefined();
      if (!placement) continue;
      const focus = closeUpFocusRect(layout, 'bottle-0');
      expect(focus, 'focus ' + breakpoint).not.toBeNull();
      if (!focus) continue;
      const pad = CLOSE_UP_PAD_FACTOR * placement.size;
      expect(focus.width, 'pad ' + breakpoint).toBeCloseTo(placement.size + pad * 2, 6);
      expect(focus.height, 'pad ' + breakpoint).toBeCloseTo(placement.size + pad * 2, 6);
      /* contains the placement square */
      expect(focus.x).toBeLessThanOrEqual(placement.x + 1e-9);
      expect(focus.y).toBeLessThanOrEqual(placement.y + 1e-9);
      expect(focus.x + focus.width).toBeGreaterThanOrEqual(placement.x + placement.size - 1e-9);
      expect(focus.y + focus.height).toBeGreaterThanOrEqual(placement.y + placement.size - 1e-9);
      /* stays inside the world box */
      expect(focus.x).toBeGreaterThanOrEqual(0);
      expect(focus.y).toBeGreaterThanOrEqual(0);
      expect(focus.x + focus.width).toBeLessThanOrEqual(1200);
      expect(focus.y + focus.height).toBeLessThanOrEqual(layout.viewBoxHeight);
    }
    /* An edge placement clamps to the box edge; an unknown id is null. */
    const edgeLayout = buildTableLayout(360, faceEntries);
    const edge = closeUpFocusRect(edgeLayout, 'bottle-0');
    expect(edge?.x).toBe(0);
    expect(edge?.y).toBe(0);
    expect(closeUpFocusRect(edgeLayout, 'no-such-object')).toBeNull();
  });

  it('triggers only on the pour, scoop and heat beats', () => {
    expect([...CLOSE_UP_VERBS]).toEqual(['pour', 'scoop', 'heat']);
    for (const verb of TABLE_VERBS) {
      expect(isCloseUpVerb(verb), verb).toBe(CLOSE_UP_VERBS.includes(verb));
    }
    expect(TABLE_VERBS.filter((verb) => isCloseUpVerb(verb))).toEqual(['pour', 'scoop', 'heat']);
    for (const verb of ['pick', 'place', 'stir', 'swirl', 'dip', 'drain', 'cap'] as const) {
      expect(isCloseUpVerb(verb), verb).toBe(false);
      const timeline = closeUpTimeline(verb, false);
      expect(timeline.active, verb).toBe(false);
      expect(timeline.magnification, verb).toBe(1);
      expect(timeline.easeMs, verb).toBe(0);
      expect(timeline.holdMs, verb).toBe(0);
      expect(timeline.returnMs, verb).toBe(0);
    }
  });

  it('eases in with the house spring, holds for the beat frames and eases back; reduced motion is an instant cut', () => {
    expect(CLOSE_UP_MAGNIFICATION).toBe(1.35);
    for (const verb of CLOSE_UP_VERBS) {
      const frameMs = beatFor(verb).frames * BEAT_FRAME_MS;
      expect(frameMs, verb).toBeGreaterThan(0);
      const eased = closeUpTimeline(verb, false);
      expect(eased.active).toBe(true);
      expect(eased.magnification).toBe(CLOSE_UP_MAGNIFICATION);
      expect(eased.holdMs).toBe(frameMs);
      expect(eased.easeMs).toBe(CLOSE_UP_EASE_MS);
      expect(eased.easeMs).toBeGreaterThan(0);
      expect(eased.returnMs).toBe(CLOSE_UP_RETURN_MS);
      expect(eased.returnMs).toBeGreaterThan(0);
      expect(eased.mode).toBe('eased');
      expect(eased.easeCurve).toBe('cubic-bezier(0.34, 1.56, 0.64, 1)');
      expect(eased.returnCurve).toBe('cubic-bezier(0.16, 1, 0.3, 1)');

      const cut = closeUpTimeline(verb, true);
      expect(cut.active).toBe(true);
      expect(cut.easeMs).toBe(0);
      expect(cut.returnMs).toBe(0);
      expect(cut.mode).toBe('cut');
      expect(cut.magnification).toBe(CLOSE_UP_MAGNIFICATION);
      expect(cut.holdMs).toBe(frameMs);
    }
    expect(closeUpCssTransition(160, CLOSE_UP_EASE_CURVE)).toBe(
      'transform 160ms cubic-bezier(0.34, 1.56, 0.64, 1)',
    );
    expect(closeUpCssTransition(CLOSE_UP_RETURN_MS, CLOSE_UP_RETURN_CURVE)).toBe(
      'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
    );
  });

  it('composes the push over the student zoom and pan inside the stage clamp', () => {
    const layout360 = buildTableLayout(360, faceEntries);
    const focus = closeUpFocusRect(layout360, 'bottle-0') as CloseUpFocus;
    const k = CLOSE_UP_MAGNIFICATION;
    const baseInput = {
      zoom: 1,
      pan: { x: 0, y: 0 },
      stageWidth: layout360.stageWidth,
      stageHeight: layout360.stageHeight,
      viewBoxWidth: 1200,
      viewBoxHeight: layout360.viewBoxHeight,
      focus,
    };
    expect(composeCloseUpTransform({ ...baseInput, magnification: 1 })).toEqual({
      scale: 1,
      x: 0,
      y: 0,
    });
    const centred: CloseUpFocus = {
      x: 600 - 100,
      y: layout360.viewBoxHeight / 2 - 100,
      width: 200,
      height: 200,
    };
    const centredTransform = composeCloseUpTransform({
      ...baseInput,
      focus: centred,
      magnification: k,
    });
    expect(centredTransform.scale).toBe(k);
    expect(centredTransform.x).toBeCloseTo(0, 9);
    expect(centredTransform.y).toBeCloseTo(0, 9);

    for (const breakpoint of [360, 1280] as const) {
      const layout = buildTableLayout(breakpoint, faceEntries);
      const rects = layout.placements
        .map((placement) => closeUpFocusRect(layout, placement.id))
        .filter((rect): rect is CloseUpFocus => Boolean(rect));
      expect(rects.length, 'rects ' + breakpoint).toBe(layout.placements.length);
      for (const zoom of ZOOM_LEVELS) {
        const rng = mulberry32(2027 + breakpoint + zoom * 100);
        for (let step = 0; step < 60; step += 1) {
          const pan = clampPan(
            { x: (rng() - 0.5) * 4000, y: (rng() - 0.5) * 4000 },
            zoom,
            layout.stageWidth,
            layout.stageHeight,
          );
          const rect = rects[step % rects.length];
          const camera = composeCloseUpTransform({
            zoom,
            pan,
            stageWidth: layout.stageWidth,
            stageHeight: layout.stageHeight,
            viewBoxWidth: 1200,
            viewBoxHeight: layout.viewBoxHeight,
            focus: rect,
            magnification: k,
          });
          expect(camera.scale, 'scale ' + breakpoint).toBe(k);
          expect(Number.isFinite(camera.x)).toBe(true);
          expect(Number.isFinite(camera.y)).toBe(true);
          const tFinal = { x: k * pan.x + camera.x, y: k * pan.y + camera.y };
          const z = k * zoom;
          expect(Math.abs(tFinal.x)).toBeLessThanOrEqual(((z - 1) * layout.stageWidth) / 2 + 1e-9);
          expect(Math.abs(tFinal.y)).toBeLessThanOrEqual(((z - 1) * layout.stageHeight) / 2 + 1e-9);
        }
      }
    }
  });

  it('is a pure deterministic function of the beat (replay-stable) and never NaN', () => {
    const layout = buildTableLayout(360, faceEntries);
    const focus = closeUpFocusRect(layout, 'bottle-0') as CloseUpFocus;
    const base: CloseUpComposeInput = {
      zoom: 1.75,
      pan: { x: 12, y: -8 },
      stageWidth: layout.stageWidth,
      stageHeight: layout.stageHeight,
      viewBoxWidth: 1200,
      viewBoxHeight: layout.viewBoxHeight,
      focus,
      magnification: CLOSE_UP_MAGNIFICATION,
    };
    const first = composeCloseUpTransform(base);
    expect(composeCloseUpTransform(base)).toEqual(first);
    expect(JSON.parse(JSON.stringify(first))).toEqual(first);

    const rng = mulberry32(99);
    for (let index = 0; index < 60; index += 1) {
      const verb = CLOSE_UP_VERBS[Math.floor(rng() * CLOSE_UP_VERBS.length)];
      const zoom = ZOOM_LEVELS[Math.floor(rng() * ZOOM_LEVELS.length)];
      const pan = clampPan(
        { x: (rng() - 0.5) * 500, y: (rng() - 0.5) * 500 },
        zoom,
        layout.stageWidth,
        layout.stageHeight,
      );
      const rect = closeUpFocusRect(layout, 'bench-' + (index % 14)) as CloseUpFocus;
      const timeline = closeUpTimeline(verb, index % 2 === 0);
      const input: CloseUpComposeInput = {
        zoom,
        pan,
        stageWidth: layout.stageWidth,
        stageHeight: layout.stageHeight,
        viewBoxWidth: 1200,
        viewBoxHeight: layout.viewBoxHeight,
        focus: rect,
        magnification: timeline.magnification,
      };
      const a = composeCloseUpTransform(input);
      expect(composeCloseUpTransform(input)).toEqual(a);
      expect(Number.isFinite(a.scale) && Number.isFinite(a.x) && Number.isFinite(a.y)).toBe(true);
    }

    const badInputs: CloseUpComposeInput[] = [
      { ...base, magnification: Number.NaN },
      { ...base, magnification: Number.POSITIVE_INFINITY },
      { ...base, stageWidth: Number.NaN },
      { ...base, stageHeight: Number.POSITIVE_INFINITY },
      { ...base, viewBoxHeight: Number.NaN },
      { ...base, zoom: Number.NaN },
      { ...base, pan: { x: Number.NaN, y: 0 } },
      { ...base, focus: { x: Number.NaN, y: 0, width: 10, height: 10 } },
      { ...base, focus: { x: 0, y: 0, width: Number.POSITIVE_INFINITY, height: 10 } },
    ];
    for (const bad of badInputs) {
      const out = composeCloseUpTransform(bad);
      expect(Number.isFinite(out.scale)).toBe(true);
      expect(Number.isFinite(out.x)).toBe(true);
      expect(Number.isFinite(out.y)).toBe(true);
      expect(out).toEqual({ scale: 1, x: 0, y: 0 });
    }
  });
});

/* ================================ group 7 ================================= */

describe('7. Held-item tray, idle prompt and guard-sweep coherence', () => {
  it('derives exactly one dock surface: tray while carrying, prompt otherwise', () => {
    expect(dockSurfaceFor({ carryId: 'tube-1', demoMode: false })).toBe('tray');
    expect(dockSurfaceFor({ carryId: null, demoMode: false })).toBe('idle-prompt');
    expect(dockSurfaceFor({ carryId: 'tube-1', demoMode: true })).toBe('none');
    expect(dockSurfaceFor({ carryId: null, demoMode: true })).toBe('none');
    expect(dockSurfaceFor({ carryId: 'tube-1', demoMode: false, locked: true })).toBe('none');
    expect(dockSurfaceFor({ carryId: null, demoMode: false, locked: true })).toBe('none');
    /* A single input object: no mode/exam parameter, so Exam Test visibility is by construction. */
    expect(dockSurfaceFor.length).toBe(1);
  });

  it('ships neutral chemistry-free guidance for every kind and the verbatim idle prompt', () => {
    expect(IDLE_PROMPT_TEXT).toBe('Tap anything on the bench to pick it up');
    const identityRe = /copper|zinc|lead|barium|calcium|magnesium|sodium/i;
    for (const kind of LAB_OBJECT_KINDS) {
      const line = carryGuidanceFor(kind);
      expect(typeof line, kind).toBe('string');
      expect(line.length, kind).toBeGreaterThan(0);
      expect(line.length, kind).toBeLessThanOrEqual(90);
      expect(MALAYALAM_RE.test(line), kind).toBe(false);
      expect(CHEMISTRY_WORDS.test(line), kind).toBe(false);
      expect(identityRe.test(line), kind).toBe(false);
      expect(line.endsWith('.'), kind).toBe(true);
      expect(/^[\x20-\x7E\u2014]+$/.test(line), kind).toBe(true);
    }
    expect(carryGuidanceFor('salt-container')).toContain('scoop');
    expect(carryGuidanceFor('burner')).toContain('heat');
    expect(carryGuidanceFor('glass-rod')).toContain('stir');
    expect(carryGuidanceFor('reagent-bottle')).toBe(carryGuidanceFor('wash-bottle'));
    expect(carryGuidanceFor('reagent-bottle')).toContain('pour');
  });

  it('keeps the guard sweep coherent with the new dock surfaces', () => {
    const sweep = listLabTableGuardSweep();
    for (const id of ['#lt-tray', '#lt-tray-label', '#lt-tray-putback', '#lt-tray-hint', '#lt-idle-prompt', '#lt-quip']) {
      expect(sweep).toContain(id);
    }
    expect(sweep).not.toContain('#lt-carry-chip');
    expect(new Set(sweep).size).toBe(sweep.length);
    expect(sweep).toContain('[data-lt-option-set]');
    expect(sweep).toContain('[data-lt-scene]');
    for (const attr of LAB_TABLE_FORBIDDEN_ATTRS) expect(sweep).toContain(attr);
    const source = Object.values(RAW_SOURCE).join('\n');
    const kernelIds = [
      '#lt-scene',
      '#lt-tray',
      '#lt-tray-label',
      '#lt-tray-putback',
      '#lt-tray-hint',
      '#lt-idle-prompt',
      '#lt-outcome-caption',
      '#lt-quip',
      '#lt-loupe',
      '#lt-stage-rail',
      '#lt-shelf-legend',
      '#lt-verb-toolbar',
    ];
    for (const id of kernelIds) {
      expect(sweep).toContain(id);
      expect(source.includes('id="' + id.slice(1) + '"'), id).toBe(true);
    }
    expect(source).toContain('data-lt-camera');
  });

  it('resolves the last beat from the log and round-trips the camera inputs', () => {
    expect(lastTableBeat([])).toBeNull();
    const log = seededSequence(31, 30);
    const last = log[log.length - 1];
    const beat = lastTableBeat(log);
    expect(beat).toEqual({
      seq: last.seq,
      verb: last.verb,
      actorId: last.actorId,
      targetId: last.targetId,
    });
    expect(beat).toEqual(lastTableBeat(log));
    expect(JSON.parse(JSON.stringify(beat))).toEqual(beat);
    expect(Object.keys(beat as object)).toEqual(['seq', 'verb', 'actorId', 'targetId']);
    /* Unknown shapes never throw. */
    expect(lastTableBeat(null as unknown as TableLog)).toBeNull();
    expect(lastTableBeat(undefined as unknown as TableLog)).toBeNull();
    expect(lastTableBeat([null as unknown as TableEvent])).toBeNull();
    expect(lastTableBeat([{ seq: 0 } as unknown as TableEvent])).toBeNull();
    /* Camera inputs round-trip through JSON. */
    const layout = buildTableLayout(360, faceEntries);
    const focus = closeUpFocusRect(layout, 'bottle-0');
    expect(focus).not.toBeNull();
    const roundTripped = JSON.parse(
      JSON.stringify({
        focus,
        timeline: closeUpTimeline('pour', false),
        stageWidth: layout.stageWidth,
        stageHeight: layout.stageHeight,
        viewBoxHeight: layout.viewBoxHeight,
      }),
    );
    expect(roundTripped.focus).toEqual(focus);
    expect(roundTripped.timeline).toEqual(closeUpTimeline('pour', false));
  });
});

/* ================================ group 8 ================================= */

function buretteWith(
  volumeMl: number,
  meniscus: 'upper' | 'lower',
  tintHex = '#F7ECD4',
): LabObject {
  return createLabObject({
    id: 'burette',
    kind: 'burette',
    label: 'Burette',
    slotId: 'bench-burette',
    contents: { kind: 'solution', reagents: ['titrant'], volumeMl, tintHex, meniscus },
  });
}

describe('8. Glassware kinds, gauge and optical loupe seam', () => {
  it('adds the three glassware kinds with unique ids and neutral guidance lines', () => {
    expect(LAB_OBJECT_KINDS).toHaveLength(18);
    expect(new Set(LAB_OBJECT_KINDS).size).toBe(18);
    for (const kind of ['burette', 'conical-flask', 'pipette'] as const) {
      expect(LAB_OBJECT_KINDS).toContain(kind);
      const line = carryGuidanceFor(kind);
      expect(typeof line).toBe('string');
      expect(line.length).toBeLessThanOrEqual(90);
      expect(line.endsWith('.')).toBe(true);
      expect(/^[\x20-\x7E\u2014]+$/.test(line)).toBe(true);
      expect(CHEMISTRY_WORDS.test(line)).toBe(false);
    }
  });

  it('keeps hundredth-mL precision and an optional meniscus direction through normaliseContents', () => {
    const precise = normaliseContents({
      kind: 'solution',
      reagents: ['titrant'],
      volumeMl: 33.95,
      meniscus: 'lower',
    });
    expect(precise.kind).toBe('solution');
    if (precise.kind !== 'solution') return;
    expect(precise.volumeMl).toBe(33.95);
    expect(precise.meniscus).toBe('lower');
    expect(JSON.parse(JSON.stringify(precise))).toEqual(precise);

    const clamped = normaliseContents({ kind: 'solution', reagents: [], volumeMl: 120.13 });
    if (clamped.kind === 'solution') expect(clamped.volumeMl).toBe(120);
    const nan = normaliseContents({ kind: 'solution', reagents: [], volumeMl: Number.NaN });
    if (nan.kind === 'solution') expect(nan.volumeMl).toBe(0);
    const integer = normaliseContents({ kind: 'solution', reagents: [], volumeMl: 40 });
    if (integer.kind === 'solution') expect(integer.volumeMl).toBe(40);

    const upper = normaliseContents({
      kind: 'solution',
      reagents: [],
      volumeMl: 10,
      meniscus: 'upper',
    });
    if (upper.kind === 'solution') expect(upper.meniscus).toBe('upper');

    const invalid = normaliseContents({
      kind: 'solution',
      reagents: [],
      volumeMl: 10,
      meniscus: 'sideways' as unknown as 'lower',
    });
    expect('meniscus' in invalid).toBe(false);
    const plain = normaliseContents({ kind: 'solution', reagents: [], volumeMl: 10 });
    expect('meniscus' in plain).toBe(false);
  });

  it('resolves the glassware pair verbs without changing any salt pair', () => {
    const make = (kind: LabObject['kind'], id: string, lit = false) =>
      createLabObject({ id, kind, label: id, slotId: 's', lit });
    const bottle = make('reagent-bottle', 'bottle');
    const wash = make('wash-bottle', 'wash');
    const salt = make('salt-container', 'salt');
    const tube = make('test-tube', 'tube');
    const beaker = make('beaker', 'beaker');
    const burner = make('burner', 'burner', true);
    const rod = make('glass-rod', 'rod');
    const burette = make('burette', 'burette');
    const flask = make('conical-flask', 'flask');
    const pipette = make('pipette', 'pipette');

    expect(resolvePairVerb(bottle, burette)).toBe('pour');
    expect(resolvePairVerb(bottle, flask)).toBe('pour');
    expect(resolvePairVerb(wash, burette)).toBe('pour');
    expect(resolvePairVerb(pipette, bottle)).toBe('dip');
    expect(resolvePairVerb(pipette, flask)).toBe('pour');
    expect(resolvePairVerb(burner, flask)).toBe('heat');

    /* Salt pairs stay exactly as shipped. */
    expect(resolvePairVerb(bottle, tube)).toBe('pour');
    expect(resolvePairVerb(wash, beaker)).toBe('pour');
    expect(resolvePairVerb(salt, tube)).toBe('scoop');
    expect(resolvePairVerb(burner, tube)).toBe('heat');
    expect(resolvePairVerb(rod, bottle)).toBe('dip');
    expect(resolvePairVerb(rod, tube)).toBe('stir');
    expect(resolvePairVerb(burner, bottle)).toBeNull();
    expect(resolvePairVerb(tube, beaker)).toBeNull();

    expect(isVessel(flask)).toBe(true);
    expect(isVessel(burette)).toBe(false);
    expect(isVessel(pipette)).toBe(false);
    expect(isHeatable(flask)).toBe(true);
    expect(isHeatable(burette)).toBe(false);
  });

  it('keeps the optical loupe seam scoped to the graduated instrument', () => {
    expect(OPTICAL_LOUPE_KINDS).toEqual(['burette', 'thermometer']);
    for (const kind of LAB_OBJECT_KINDS) {
      expect(opticalLoupeKind(kind), kind).toBe(kind === 'burette' || kind === 'thermometer');
    }
    expect(listLabTableGuardSweep()).toEqual([
      '#lt-scene',
      '#lt-tray',
      '#lt-tray-label',
      '#lt-tray-putback',
      '#lt-tray-hint',
      '#lt-idle-prompt',
      '#lt-outcome-caption',
      '#lt-quip',
      '#lt-loupe',
      '#lt-stage-rail',
      '#lt-shelf-legend',
      '#lt-verb-toolbar',
      '#lt-log-panel',
      '#lt-log-btn',
      '#lt-readiness',
      '#lt-reveal-card',
      '#lt-submit-btn',
      '[data-lt-option-set]',
      '[data-lt-scene]',
      ...LAB_TABLE_FORBIDDEN_ATTRS,
    ]);
  });

  it('renders the meniscus gauge under SSR with tick numerals only when the readout is hidden', () => {
    const lower = buretteWith(34, 'lower');
    const upper = buretteWith(34, 'upper');
    expect(buretteReadingHundredths(lower)).toBe(1600);
    expect(buretteReadingHundredths(createLabObject({ id: 'e', kind: 'burette', label: 'B', slotId: 's' }))).toBe(0);

    const withReadout = renderToStaticMarkup(
      createElement(BuretteGauge, { object: lower, showReadout: true }),
    );
    expect(withReadout).toContain('16.00 mL');

    const optical = renderToStaticMarkup(
      createElement(BuretteGauge, { object: lower, showReadout: false }),
    );
    expect(optical.includes('mL')).toBe(false);
    expect(optical.includes('16.00')).toBe(false);
    expect(optical).toMatch(/<text[^>]*>16\.0<\/text>/);

    const upperOptical = renderToStaticMarkup(
      createElement(BuretteGauge, { object: upper, showReadout: false }),
    );
    expect(upperOptical).not.toBe(optical);
    const pathsOf = (markup: string) => markup.match(/ d="[^"]*"/g) ?? [];
    expect(pathsOf(upperOptical)).not.toEqual(pathsOf(optical));

    const empty = renderToStaticMarkup(
      createElement(BuretteGauge, {
        object: createLabObject({ id: 'e', kind: 'burette', label: 'B', slotId: 's' }),
        showReadout: true,
      }),
    );
    expect(empty).toContain('0.00 mL');

    for (const markup of [withReadout, optical, upperOptical, empty]) {
      const hexes = markup.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of hexes) expect(isBlueDominantHex(hex), hex).toBe(false);
    }
  });

  it('keeps the kernel additions free of chemistry words, unseeded randomness, URLs and governance refs', () => {
    const privateGovernanceRe = new RegExp('\\b(?:' + 'DEC' + '-\\d+|' + 'TASK' + '-\\d+|' + 'com' + 'ms' + '\\/)');
    const privateFilesRe = new RegExp('AGEN' + 'TS\\.md|opencode\\.json' + 'c|\\.open' + 'code|scri' + 'pts\\/');
    const names = [
      'objectModel.ts',
      'verbs.ts',
      'examGuard.ts',
      'index.ts',
      'scene/TableObjectArt.tsx',
      'scene/TableBackdrop.tsx',
      'scene/LabTableScene.tsx',
    ];
    const files = Object.entries(RAW_SOURCE);
    for (const suffix of names) {
      const entry = files.find(([path]) => path.endsWith(suffix));
      expect(entry, suffix).toBeDefined();
      if (!entry) continue;
      const content = entry[1];
      expect(CHEMISTRY_WORDS.test(content), suffix).toBe(false);
      expect(content.includes(UNSEEDED_RANDOM), suffix).toBe(false);
      expect(/https?:\/\//.test(content), suffix).toBe(false);
      expect(privateGovernanceRe.test(content), suffix).toBe(false);
      expect(privateFilesRe.test(content), suffix).toBe(false);
    }
    const meniscus: LabContents = { kind: 'solution', reagents: [], volumeMl: 1, meniscus: 'upper' };
    expect(meniscus.kind).toBe('solution');
  });
});

/* ================================ group 9 ================================= */

describe('9. Calorimeter instruments, optional reading and thermometer gauge', () => {
  it('adds the three instrument kinds with neutral guidance, vessel rules and the optical seam', () => {
    expect(LAB_OBJECT_KINDS).toHaveLength(18);
    expect(new Set(LAB_OBJECT_KINDS).size).toBe(18);
    const identityRe = /copper|zinc|lead|barium|calcium|magnesium|sodium/i;
    for (const kind of ['calorimeter', 'thermometer', 'stopclock'] as const) {
      expect(LAB_OBJECT_KINDS).toContain(kind);
      const line = carryGuidanceFor(kind);
      expect(typeof line, kind).toBe('string');
      expect(line.length, kind).toBeGreaterThan(0);
      expect(line.length, kind).toBeLessThanOrEqual(90);
      expect(line.endsWith('.'), kind).toBe(true);
      expect(/^[\x20-\x7E\u2014]+$/.test(line), kind).toBe(true);
      expect(CHEMISTRY_WORDS.test(line), kind).toBe(false);
      expect(identityRe.test(line), kind).toBe(false);
    }
    const make = (kind: LabObject['kind'], id: string) =>
      createLabObject({ id, kind, label: id, slotId: 's' });
    const bottle = make('reagent-bottle', 'bottle');
    const wash = make('wash-bottle', 'wash');
    const salt = make('salt-container', 'salt');
    const tube = make('test-tube', 'tube');
    const beaker = make('beaker', 'beaker');
    const burner = createLabObject({
      id: 'burner',
      kind: 'burner',
      label: 'burner',
      slotId: 's',
      lit: true,
    });
    const rod = make('glass-rod', 'rod');
    const flask = make('conical-flask', 'flask');
    const pipette = make('pipette', 'pipette');
    const calorimeter = make('calorimeter', 'calorimeter');
    const thermometer = make('thermometer', 'thermometer');
    const stopclock = make('stopclock', 'stopclock');

    expect(isVessel(calorimeter)).toBe(true);
    expect(isHeatable(calorimeter)).toBe(true);
    expect(isVessel(thermometer)).toBe(false);
    expect(isVessel(stopclock)).toBe(false);
    expect(isHeatable(thermometer)).toBe(false);
    expect(resolvePairVerb(bottle, calorimeter)).toBe('pour');
    expect(resolvePairVerb(rod, calorimeter)).toBe('stir');
    expect(resolvePairVerb(burner, calorimeter)).toBe('heat');
    /* Existing pairs stay exactly as shipped. */
    expect(resolvePairVerb(bottle, tube)).toBe('pour');
    expect(resolvePairVerb(wash, beaker)).toBe('pour');
    expect(resolvePairVerb(salt, tube)).toBe('scoop');
    expect(resolvePairVerb(burner, tube)).toBe('heat');
    expect(resolvePairVerb(rod, bottle)).toBe('dip');
    expect(resolvePairVerb(rod, tube)).toBe('stir');
    expect(resolvePairVerb(bottle, flask)).toBe('pour');
    expect(resolvePairVerb(pipette, flask)).toBe('pour');
    expect(resolvePairVerb(pipette, bottle)).toBe('dip');
    expect(resolvePairVerb(thermometer, calorimeter)).toBeNull();
    expect(resolvePairVerb(stopclock, calorimeter)).toBeNull();
    expect(OPTICAL_LOUPE_KINDS).toEqual(['burette', 'thermometer']);
  });

  it('carries an optional finite instrument reading that round-trips and defaults to zero', () => {
    const withReading = createLabObject({
      id: 'thermometer',
      kind: 'thermometer',
      label: 'Thermometer',
      slotId: 'bench-thermometer',
      reading: 78.3,
    });
    expect(withReading.reading).toBe(78.3);
    expect(readingOf(withReading)).toBe(78.3);
    expect(JSON.parse(JSON.stringify(withReading))).toEqual(withReading);

    const plain = createLabObject({ id: 'plain', kind: 'thermometer', label: 'T', slotId: 's' });
    expect('reading' in plain).toBe(false);
    expect(Object.keys(plain)).toEqual([
      'id',
      'kind',
      'label',
      'slotId',
      'contents',
      'capped',
      'hot',
      'used',
      'lit',
    ]);
    expect(readingOf(plain)).toBe(0);
    expect(readingOf(null)).toBe(0);
    expect(readingOf(undefined)).toBe(0);

    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const dropped = createLabObject({
        id: 'bad',
        kind: 'stopclock',
        label: 'S',
        slotId: 's',
        reading: bad,
      });
      expect('reading' in dropped).toBe(false);
      expect(readingOf({ ...dropped, reading: bad } as LabObject)).toBe(0);
    }

    const set = createTableObjectSet([withReading]);
    const kept = updateObject(set, 'thermometer', { hot: true });
    expect(objectById(kept, 'thermometer')?.reading).toBe(78.3);
    const replaced = updateObject(set, 'thermometer', { reading: 42.5 });
    expect(objectById(replaced, 'thermometer')?.reading).toBe(42.5);
    const cleared = updateObject(set, 'thermometer', { reading: Number.NaN });
    expect('reading' in (objectById(cleared, 'thermometer') ?? {})).toBe(false);
  });

  it('renders the thermometer gauge under SSR with the readout chip only when asked', () => {
    const thermometer = createLabObject({
      id: 'thermometer',
      kind: 'thermometer',
      label: 'Thermometer',
      slotId: 'bench-thermometer',
      reading: 78.3,
    });
    const withReadout = renderToStaticMarkup(
      createElement(ThermometerGauge, { object: thermometer, showReadout: true }),
    );
    expect(withReadout).toContain('data-thermometer-gauge="true"');
    expect(withReadout).toContain('data-gauge-readout="true"');
    expect(withReadout).toContain('78.3 °C');
    expect(withReadout).toMatch(/<text[^>]*>7[0-9]<\/text>/);

    const scaleOnly = renderToStaticMarkup(
      createElement(ThermometerGauge, { object: thermometer, showReadout: false }),
    );
    expect(scaleOnly.includes('°C')).toBe(false);
    expect(scaleOnly.includes('78.3')).toBe(false);
    expect(scaleOnly).not.toContain('data-gauge-readout');
    expect(scaleOnly).toMatch(/<text[^>]*>7[0-9]<\/text>/);

    for (const markup of [withReadout, scaleOnly]) {
      const hexes = markup.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of hexes) expect(isBlueDominantHex(hex), hex).toBe(false);
    }

    const nanObject = { ...thermometer, reading: Number.NaN } as LabObject;
    const nanMarkup = renderToStaticMarkup(
      createElement(ThermometerGauge, { object: nanObject, showReadout: true }),
    );
    expect(nanMarkup).toContain('0.0 °C');
    const emptyMarkup = renderToStaticMarkup(
      createElement(ThermometerGauge, {
        object: createLabObject({ id: 'e', kind: 'thermometer', label: 'T', slotId: 's' }),
        showReadout: false,
      }),
    );
    expect(emptyMarkup).toContain('data-thermometer-gauge="true"');
  });

  it('renders the three instrument arts under SSR with warm colours only', () => {
    const makeArt = (kind: LabObject['kind'], extra: Partial<LabObject> = {}) =>
      createLabObject({ id: kind, kind, label: kind, slotId: 'bench', ...extra });
    const cases: LabObject[] = [
      makeArt('calorimeter'),
      makeArt('calorimeter', {
        contents: {
          kind: 'solution',
          reagents: ['hot-water'],
          volumeMl: 80,
          tintHex: '#FFB877',
        },
        hot: true,
      }),
      makeArt('thermometer', { reading: 82 }),
      makeArt('stopclock', { reading: 0 }),
      makeArt('stopclock', { reading: 3 }),
    ];
    const markups: string[] = [];
    for (const object of cases) {
      const markup = renderToStaticMarkup(
        createElement(TableObjectArt, { object, x: 0, y: 0, size: 100, artScale: 1 }),
      );
      markups.push(markup);
      expect(markup.length).toBeGreaterThan(50);
      expect(markup).toContain('data-lt-object-art="' + object.kind + '"');
      const hexes = markup.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      expect(hexes.length).toBeGreaterThan(0);
      for (const hex of hexes) expect(isBlueDominantHex(hex), hex).toBe(false);
    }
    expect(markups[1]).not.toBe(markups[0]);
    expect(markups[4]).not.toBe(markups[3]);
  });

  it('keeps the edited kernel modules free of topic words and private references', () => {
    const privateGovernanceRe = new RegExp('\\b(?:' + 'DEC' + '-\\d+|' + 'TASK' + '-\\d+|' + 'com' + 'ms' + '\\/)');
    const privateFilesRe = new RegExp('AGEN' + 'TS\\.md|opencode\\.json' + 'c|\\.open' + 'code|scri' + 'pts\\/');
    const topicRe = /Newton|rate of cooling|\u03b8|experiment/i;
    const names = [
      'objectModel.ts',
      'verbs.ts',
      'examGuard.ts',
      'index.ts',
      'scene/TableObjectArt.tsx',
      'scene/TableBackdrop.tsx',
      'scene/LabTableScene.tsx',
    ];
    const files = Object.entries(RAW_SOURCE);
    for (const suffix of names) {
      const entry = files.find(([path]) => path.endsWith(suffix));
      expect(entry, suffix).toBeDefined();
      if (!entry) continue;
      const content = entry[1];
      expect(CHEMISTRY_WORDS.test(content), suffix).toBe(false);
      expect(topicRe.test(content), suffix).toBe(false);
      expect(content.includes(UNSEEDED_RANDOM), suffix).toBe(false);
      expect(/https?:\/\//.test(content), suffix).toBe(false);
      expect(privateGovernanceRe.test(content), suffix).toBe(false);
      expect(privateFilesRe.test(content), suffix).toBe(false);
      /* "excess" survives only in the pre-existing objectModel comment line. */
      const excessHits = (content.match(/excess/gi) ?? []).length;
      expect(excessHits, suffix).toBe(suffix === 'objectModel.ts' ? 1 : 0);
    }
  });
});

/* ================================ group 10 ================================ */

function anchorsFor(breakpoint: TableBreakpoint, entries: readonly TableLayoutEntry[]): BackdropAnchors {
  const layout = buildTableLayout(breakpoint, entries);
  return {
    ...layout.desk,
    viewBoxHeight: layout.viewBoxHeight,
    ...deriveBackdropAnchors(layout),
  };
}

const DESKTOP_SHELF_ENTRIES: TableLayoutEntry[] = [
  ...Array.from({ length: 16 }, (_, index) => ({ id: 'bottle-' + index, zone: 'shelf' as const })),
  ...Array.from({ length: 14 }, (_, index) => ({ id: 'bench-' + index, zone: 'bench' as const })),
];

const SMALL_360_ENTRIES: TableLayoutEntry[] = [
  ...Array.from({ length: 2 }, (_, index) => ({ id: 'bottle-' + index, zone: 'shelf' as const })),
  ...Array.from({ length: 4 }, (_, index) => ({ id: 'bench-' + index, zone: 'bench' as const })),
];

const ZOO02_360_ENTRIES: TableLayoutEntry[] = [
  ...Array.from({ length: 8 }, (_, index) => ({ id: 'bottle-' + index, zone: 'shelf' as const })),
  ...Array.from({ length: 2 }, (_, index) => ({ id: 'bench-' + index, zone: 'bench' as const })),
];

function backdropLayer(markup: string, layer: string, next?: string): string {
  const start = markup.indexOf('data-lt-backdrop-layer="' + layer + '"');
  expect(start).toBeGreaterThanOrEqual(0);
  if (!next) return markup.slice(start);
  const end = markup.indexOf('data-lt-backdrop-layer="' + next + '"', start);
  expect(end).toBeGreaterThan(start);
  return markup.slice(start, end);
}

function rectsOverlap(a: BackdropRect, b: BackdropRect): boolean {
  const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return overlapX > 0 && overlapY > 0;
}

describe('10. Shared room backdrop art', () => {
  it('pins the room constants and keeps the plan pure and total', () => {
    expect(BACKDROP_TILE_PITCH).toBe(120);
    expect(BACKDROP_DRESSING_MIN_FREE).toBe(180);
    expect(BACKDROP_FLOOR_SEAM_STEP).toBe(96);
    const anchors = anchorsFor(1280, DESKTOP_SHELF_ENTRIES);
    const first = planBackdrop(anchors);
    const second = planBackdrop(anchors);
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    const broken: BackdropAnchors = {
      farY: Number.NaN,
      nearY: Number.POSITIVE_INFINITY,
      farHalfWidth: Number.NaN,
      nearHalfWidth: Number.NEGATIVE_INFINITY,
      viewBoxHeight: Number.NaN,
      shelfRowBaselines: [Number.NaN, 96],
      benchBottom: Number.NaN,
    };
    const sane = planBackdrop(broken);
    const numbers: number[] = [
      sane.wallBandHeight,
      sane.tileColumns,
      sane.tileRows,
      sane.floorTop,
      sane.freeTop,
      sane.freeHeight,
    ];
    for (const seam of sane.deskSeams) numbers.push(seam.y, seam.x1, seam.x2);
    numbers.push(...sane.floorSeams);
    for (const plank of sane.shelfPlanks) numbers.push(plank.x, plank.y, plank.width, plank.height);
    for (const piece of sane.dressing) numbers.push(piece.x, piece.y, piece.width, piece.height);
    for (const value of numbers) expect(Number.isFinite(value)).toBe(true);
    expect(sane.deskPath.includes('NaN')).toBe(false);
    expect(sane.deskPath.includes('Infinity')).toBe(false);
    expect(() => planBackdrop(undefined as unknown as BackdropAnchors)).not.toThrow();
  });

  it('derives shelf baselines and the bench bottom from a layout', () => {
    const desktop = buildTableLayout(1280, DESKTOP_SHELF_ENTRIES);
    expect(deriveBackdropAnchors(desktop)).toEqual({ shelfRowBaselines: [96], benchBottom: 208 });
    const che04 = buildTableLayout(360, faceEntries);
    expect(deriveBackdropAnchors(che04)).toEqual({ shelfRowBaselines: [224, 424, 624], benchBottom: 1264 });
    const small = buildTableLayout(360, SMALL_360_ENTRIES);
    expect(deriveBackdropAnchors(small)).toEqual({ shelfRowBaselines: [224], benchBottom: 464 });
    const empty = buildTableLayout(1280, []);
    const derived = deriveBackdropAnchors(empty);
    expect(derived.shelfRowBaselines).toEqual([]);
    expect(derived.benchBottom).toBe(empty.desk.farY + 20);
    const nothing = deriveBackdropAnchors(null as unknown as Parameters<typeof deriveBackdropAnchors>[0]);
    expect(nothing.shelfRowBaselines).toEqual([]);
    expect(Number.isFinite(nothing.benchBottom)).toBe(true);
  });

  it('tiles the wall up to the desk far edge on every breakpoint', () => {
    const cases: Array<{ anchors: BackdropAnchors; farY: number; rows: number }> = [
      { anchors: anchorsFor(1280, faceEntries), farY: 116, rows: 1 },
      { anchors: anchorsFor(768, faceEntries), farY: 124, rows: 1 },
      { anchors: anchorsFor(360, SMALL_360_ENTRIES), farY: 244, rows: 2 },
      { anchors: anchorsFor(360, ZOO02_360_ENTRIES), farY: 444, rows: 4 },
      { anchors: anchorsFor(360, faceEntries), farY: 644, rows: 6 },
    ];
    for (const entry of cases) {
      expect(entry.anchors.farY).toBe(entry.farY);
      const plan = planBackdrop(entry.anchors);
      expect(plan.wallBandHeight).toBe(entry.farY);
      expect(plan.tileColumns).toBe(10);
      expect(plan.tileRows).toBe(
        Math.max(1, Math.ceil((entry.farY - BACKDROP_TILE_GAP) / BACKDROP_TILE_PITCH)),
      );
      expect(plan.tileRows).toBe(entry.rows);
      const markup = renderToStaticMarkup(createElement(TableBackdrop, { anchors: entry.anchors }));
      const wall = backdropLayer(markup, 'wall', 'floor');
      const tiles = [
        ...wall.matchAll(
          /<rect x="(\d+)" y="([\d.]+)" width="(\d+)" height="([\d.]+)" rx="10" fill="(#[0-9a-fA-F]{6})"/g,
        ),
      ];
      expect(tiles.length).toBe(entry.rows * 10);
      for (const tile of tiles) {
        const y = Number(tile[2]);
        const height = Number(tile[4]);
        expect(height).toBeGreaterThanOrEqual(8);
        expect(y + height).toBeLessThanOrEqual(entry.farY);
        expect(Number(tile[1])).toBeGreaterThanOrEqual(0);
        expect(Number(tile[1]) + Number(tile[3])).toBeLessThanOrEqual(1200);
      }
    }
  });

  it('lays one wooden plank under every shelf row', () => {
    const anchors = anchorsFor(360, faceEntries);
    const plan = planBackdrop(anchors);
    expect(plan.shelfPlanks).toHaveLength(anchors.shelfRowBaselines.length);
    expect(plan.shelfPlanks).toHaveLength(3);
    expect(BACKDROP_PLANK_INSET).toBe(40);
    expect(BACKDROP_PLANK_OVERLAP).toBe(12);
    expect(BACKDROP_PLANK_HEIGHT).toBe(26);
    plan.shelfPlanks.forEach((plank, index) => {
      const baseline = anchors.shelfRowBaselines[index];
      expect(plank.x).toBe(BACKDROP_PLANK_INSET);
      expect(plank.width).toBe(1200 - BACKDROP_PLANK_INSET * 2);
      expect(plank.y).toBe(baseline - BACKDROP_PLANK_OVERLAP);
      expect(plank.height).toBe(BACKDROP_PLANK_HEIGHT);
      if (index > 0) expect(plank.y).toBeGreaterThan(plan.shelfPlanks[index - 1].y);
    });
    const last = plan.shelfPlanks[plan.shelfPlanks.length - 1];
    expect(last.y + last.height).toBe(anchors.farY - 6);
    const desktop = planBackdrop(anchorsFor(1280, DESKTOP_SHELF_ENTRIES));
    expect(desktop.shelfPlanks).toHaveLength(1);
    expect(desktop.shelfPlanks[0].y).toBe(96 - BACKDROP_PLANK_OVERLAP);
    expect(desktop.shelfPlanks[0].y + desktop.shelfPlanks[0].height).toBe(116 - 6);
  });

  it('keeps the exact shipped desk trapezoid with three grain seams', () => {
    const cases: Array<{
      breakpoint: TableBreakpoint;
      entries: readonly TableLayoutEntry[];
      farY: number;
      nearY: number;
    }> = [
      { breakpoint: 1280, entries: faceEntries, farY: 116, nearY: 712 },
      { breakpoint: 768, entries: faceEntries, farY: 124, nearY: 712 },
      { breakpoint: 360, entries: faceEntries, farY: 644, nearY: 1272 },
    ];
    for (const entry of cases) {
      const anchors = anchorsFor(entry.breakpoint, entry.entries);
      expect(anchors.farY).toBe(entry.farY);
      expect(anchors.nearY).toBe(entry.nearY);
      const plan = planBackdrop(anchors);
      expect(plan.deskPath).toBe(
        'M130 ' +
          entry.farY +
          ' L1070 ' +
          entry.farY +
          ' L1200 ' +
          entry.nearY +
          ' L0 ' +
          entry.nearY +
          ' Z',
      );
      expect(plan.floorTop).toBe(entry.nearY);
      expect(plan.deskSeams).toHaveLength(3);
      const span = entry.nearY - entry.farY;
      for (const seam of plan.deskSeams) {
        expect(seam.x1).toBeLessThan(seam.x2);
        const halfWidth = 470 + ((600 - 470) * (seam.y - entry.farY)) / span;
        expect(seam.x1).toBeGreaterThan(600 - halfWidth);
        expect(seam.x2).toBeLessThan(600 + halfWidth);
      }
    }
  });

  it('paints the floor band with seams stepping away from the desk near edge', () => {
    const cooling = planBackdrop(anchorsFor(360, SMALL_360_ENTRIES));
    expect(cooling.floorSeams).toEqual([760, 856, 952, 1048, 1144, 1240]);
    expect(cooling.floorSeams).toHaveLength(6);
    cooling.floorSeams.forEach((seam, index) => {
      expect(seam).toBe(712 + BACKDROP_FLOOR_FIRST_SEAM + index * BACKDROP_FLOOR_SEAM_STEP);
      expect(seam).toBeGreaterThan(712);
      expect(seam).toBeLessThan(1320 - 10);
    });
    const desktop = planBackdrop(anchorsFor(1280, DESKTOP_SHELF_ENTRIES));
    expect(desktop.floorTop).toBe(712);
    expect(desktop.floorSeams).toEqual([]);
    const che04 = planBackdrop(anchorsFor(360, faceEntries));
    expect(che04.floorTop).toBe(1272);
    expect(che04.floorSeams).toEqual([]);
  });

  it('dresses the bench only when the free foreground is at least 180 units', () => {
    const order = ['mat', 'towel-roll', 'pen-cup', 'record-book'];
    const che04 = planBackdrop(anchorsFor(360, faceEntries));
    expect(che04.freeHeight).toBe(-28);
    expect(che04.dressing).toEqual([]);
    const zoo02 = planBackdrop(anchorsFor(360, ZOO02_360_ENTRIES));
    expect(zoo02.freeHeight).toBe(12);
    expect(zoo02.dressing).toEqual([]);
    const dressed: Array<[TableBreakpoint, readonly TableLayoutEntry[], number]> = [
      [1280, faceEntries, 468],
      [768, faceEntries, 452],
      [360, SMALL_360_ENTRIES, 212],
    ];
    for (const [breakpoint, entries, free] of dressed) {
      const plan = planBackdrop(anchorsFor(breakpoint, entries));
      expect(plan.freeHeight, breakpoint + '').toBe(free);
      expect(plan.dressing.map((piece) => piece.id)).toEqual(order);
    }
    const zeroFree: BackdropAnchors = {
      farY: 116,
      nearY: 712,
      farHalfWidth: 470,
      nearHalfWidth: 600,
      viewBoxHeight: 760,
      shelfRowBaselines: [96],
      benchBottom: 712 - BACKDROP_DESK_EDGE_MARGIN - BACKDROP_DRESSING_TOP_INSET,
    };
    expect(planBackdrop(zeroFree).freeHeight).toBe(0);
    expect(planBackdrop(zeroFree).dressing).toEqual([]);
    const atMinimum: BackdropAnchors = {
      ...zeroFree,
      benchBottom: zeroFree.benchBottom - BACKDROP_DRESSING_MIN_FREE,
    };
    expect(planBackdrop(atMinimum).freeHeight).toBe(BACKDROP_DRESSING_MIN_FREE);
    expect(planBackdrop(atMinimum).dressing).toHaveLength(4);
  });

  it('keeps every dressing piece inside the desk, above the near edge and clear of objects', () => {
    for (const breakpoint of TABLE_BREAKPOINTS) {
      const columns = Math.floor(1200 / buildTableLayout(breakpoint, []).cell);
      for (let shelfRows = 1; shelfRows <= 3; shelfRows += 1) {
        for (let benchRows = 1; benchRows <= 3; benchRows += 1) {
          const entries: TableLayoutEntry[] = [
            ...Array.from({ length: shelfRows * columns }, (_, index) => ({
              id: 'sh-' + index,
              zone: 'shelf' as const,
            })),
            ...Array.from({ length: benchRows * columns }, (_, index) => ({
              id: 'be-' + index,
              zone: 'bench' as const,
            })),
          ];
          const layout = buildTableLayout(breakpoint, entries);
          const anchors = anchorsFor(breakpoint, entries);
          const plan = planBackdrop(anchors);
          const label = breakpoint + ' / ' + shelfRows + ' / ' + benchRows;
          const freeTop = anchors.benchBottom + BACKDROP_DRESSING_TOP_INSET;
          expect(plan.freeTop, label).toBe(freeTop);
          const freeBottom = anchors.nearY - BACKDROP_DESK_EDGE_MARGIN;
          expect(plan.freeHeight, label).toBe(freeBottom - freeTop);
          if (plan.freeHeight < BACKDROP_DRESSING_MIN_FREE) {
            expect(plan.dressing, label).toEqual([]);
            continue;
          }
          expect(plan.dressing, label).toHaveLength(4);
          const span = anchors.nearY - anchors.farY;
          const halfWidthAt = (y: number) =>
            anchors.farHalfWidth + ((anchors.nearHalfWidth - anchors.farHalfWidth) * (y - anchors.farY)) / span;
          for (const piece of plan.dressing) {
            const name = label + ' ' + piece.id;
            expect(piece.y, name).toBeGreaterThanOrEqual(freeTop);
            expect(piece.y + piece.height, name).toBeLessThanOrEqual(freeBottom);
            expect(piece.x, name).toBeGreaterThanOrEqual(600 - halfWidthAt(piece.y) + 16);
            expect(piece.x + piece.width, name).toBeLessThanOrEqual(600 + halfWidthAt(piece.y) - 16);
            expect(piece.x, name).toBeGreaterThanOrEqual(600 - halfWidthAt(piece.y + piece.height) + 16);
            expect(piece.x + piece.width, name).toBeLessThanOrEqual(
              600 + halfWidthAt(piece.y + piece.height) - 16,
            );
            for (const placement of layout.placements) {
              const cell: BackdropRect = {
                x: placement.x,
                y: placement.y,
                width: placement.size,
                height: placement.size,
              };
              expect(rectsOverlap(piece, cell), name + ' vs ' + placement.id).toBe(false);
            }
          }
          for (let i = 0; i < plan.dressing.length; i += 1) {
            for (let j = i + 1; j < plan.dressing.length; j += 1) {
              expect(
                rectsOverlap(plan.dressing[i], plan.dressing[j]),
                label + ' ' + plan.dressing[i].id + ' vs ' + plan.dressing[j].id,
              ).toBe(false);
            }
          }
        }
      }
    }
  });

  it('renders the dressed desktop room as static token-only markup', () => {
    const anchors = anchorsFor(1280, DESKTOP_SHELF_ENTRIES);
    expect(anchors).toEqual({
      farY: 116,
      nearY: 712,
      farHalfWidth: 470,
      nearHalfWidth: 600,
      viewBoxHeight: 760,
      shelfRowBaselines: [96],
      benchBottom: 208,
    });
    const markup = renderToStaticMarkup(createElement(TableBackdrop, { anchors }));
    expect(markup).toContain('class="lt-backdrop"');
    expect(markup).toContain('data-lt-backdrop="true"');
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('pointer-events="none"');
    for (const layer of ['wall', 'floor', 'shelf', 'desk', 'dressing']) {
      expect(markup).toContain('data-lt-backdrop-layer="' + layer + '"');
    }
    for (const piece of ['mat', 'towel-roll', 'pen-cup', 'record-book']) {
      expect(markup).toContain('data-lt-backdrop-piece="' + piece + '"');
    }
    for (const banned of ['<text', '<animate', ' id="', 'href', 'url(', 'var(--', 'class="animate']) {
      expect(markup.includes(banned), banned).toBe(false);
    }
    const hexes = markup.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
    expect(hexes.length).toBeGreaterThan(0);
    for (const hex of hexes) expect(isBlueDominantHex(hex), hex).toBe(false);
    expect(renderToStaticMarkup(createElement(TableBackdrop, { anchors }))).toBe(markup);
  });

  it('renders the 360 fixtures with their plank counts, floor band and dressing gate', () => {
    const che04 = renderToStaticMarkup(
      createElement(TableBackdrop, { anchors: anchorsFor(360, faceEntries) }),
    );
    expect(che04.includes('data-lt-backdrop-layer="dressing"')).toBe(false);
    expect(backdropLayer(che04, 'shelf', 'desk').match(/<rect /g) ?? []).toHaveLength(3);
    expect(backdropLayer(che04, 'floor', 'shelf')).toMatch(/y="1272"[^>]*height="48"/);
    expect(che04).toContain('y="0" width="1200" height="1320"');

    const zoo02 = renderToStaticMarkup(
      createElement(TableBackdrop, { anchors: anchorsFor(360, ZOO02_360_ENTRIES) }),
    );
    expect(zoo02.includes('data-lt-backdrop-layer="dressing"')).toBe(false);
    expect(backdropLayer(zoo02, 'shelf', 'desk').match(/<rect /g) ?? []).toHaveLength(2);

    const cooling = renderToStaticMarkup(
      createElement(TableBackdrop, { anchors: anchorsFor(360, SMALL_360_ENTRIES) }),
    );
    expect(cooling).toContain('data-lt-backdrop-layer="dressing"');
    for (const piece of ['mat', 'towel-roll', 'pen-cup', 'record-book']) {
      expect(cooling).toContain('data-lt-backdrop-piece="' + piece + '"');
    }
    expect(backdropLayer(cooling, 'shelf', 'desk').match(/<rect /g) ?? []).toHaveLength(1);
    const coolingFloor = backdropLayer(cooling, 'floor', 'shelf');
    for (const seam of [760, 856, 952, 1048, 1144, 1240]) {
      expect(coolingFloor).toContain('M0 ' + seam + ' H1200');
    }
  });

  it('keeps the backdrop module token-only, word-free and wired into the scene', () => {
    const files = Object.entries(RAW_SOURCE);
    const backdropEntry = files.find(([path]) => path.endsWith('scene/TableBackdrop.tsx'));
    expect(backdropEntry).toBeDefined();
    if (!backdropEntry) return;
    const source = backdropEntry[1];
    expect(source.length).toBeGreaterThan(200);
    expect(source.match(/#[0-9a-fA-F]{6}/)).toBeNull();
    expect(source.includes('#')).toBe(false);
    expect(source).toContain('APPARATUS_TOKENS');
    expect(source).toContain("import { memo } from 'react'");
    expect(source).toContain("from '../../tokens'");
    expect(source).toContain("from './geometry'");
    const importPaths = [...source.matchAll(/from\s+'([^']+)'/g)].map((match) => match[1]).sort();
    expect(importPaths).toEqual(['../../tokens', './geometry', 'react']);
    expect(source.includes(UNSEEDED_RANDOM)).toBe(false);
    expect(CHEMISTRY_WORDS.test(source)).toBe(false);
    expect(/Newton|rate of cooling|\u03b8|experiment/i.test(source)).toBe(false);
    expect(source.includes('animate')).toBe(false);
    expect(source.includes('<text')).toBe(false);
    expect(source.includes(' id="')).toBe(false);
    expect(source.includes('var(--')).toBe(false);
    expect(MALAYALAM_RE.test(source)).toBe(false);
    expect(source).toContain('lt-backdrop');

    const sceneEntry = files.find(([path]) => path.endsWith('scene/LabTableScene.tsx'));
    expect(sceneEntry).toBeDefined();
    if (!sceneEntry) return;
    const scene = sceneEntry[1];
    expect(scene).toContain('import { TableBackdrop');
    expect(scene).toContain('deriveBackdropAnchors');
    expect(scene).toContain('<TableBackdrop anchors={anchors} />');
    expect(scene).toContain('const anchors = useMemo');
    expect(scene.includes('function Backdrop(')).toBe(false);
    expect(scene.includes('className="lt-backdrop"')).toBe(false);
    const svgStart = scene.indexOf('<svg');
    expect(svgStart).toBeGreaterThan(0);
    expect(scene.indexOf('<TableBackdrop', svgStart)).toBeGreaterThan(svgStart);
    expect(scene.indexOf('<TableBackdrop', svgStart)).toBeLessThan(
      scene.indexOf('layout.placements.map(', svgStart),
    );
  });
});

/* ================================ group 11 ================================ */

describe('11. Pour-stream beat juice', () => {
  it('is total: unknown, equal or broken placements resolve to null', () => {
    const layout = buildTableLayout(1280, faceEntries);
    expect(pourStreamGeometry(layout, 'nope', 'bench-0')).toBeNull();
    expect(pourStreamGeometry(layout, 'bottle-0', 'nope')).toBeNull();
    expect(pourStreamGeometry(layout, 'bottle-0', 'bottle-0')).toBeNull();
    const brokenX = {
      ...layout,
      placements: layout.placements.map((placement) => ({ ...placement, x: Number.NaN })),
    };
    expect(pourStreamGeometry(brokenX, 'bottle-0', 'bench-0')).toBeNull();
    const brokenY = {
      ...layout,
      placements: layout.placements.map((placement) => ({ ...placement, y: Number.POSITIVE_INFINITY })),
    };
    expect(pourStreamGeometry(brokenY, 'bottle-0', 'bench-0')).toBeNull();
    expect(pourStreamGeometry(null as never, 'bottle-0', 'bench-0')).toBeNull();
  });

  it('draws a lifted arc from the actor spout anchor to the target mouth with three droplets', () => {
    const layout = buildTableLayout(1280, faceEntries);
    const actorPlacement = placementById(layout, 'bottle-0');
    const targetPlacement = placementById(layout, 'bench-0');
    expect(actorPlacement).toBeDefined();
    expect(targetPlacement).toBeDefined();
    if (!actorPlacement || !targetPlacement) return;
    const stream = pourStreamGeometry(layout, 'bottle-0', 'bench-0');
    expect(stream).not.toBeNull();
    if (!stream) return;
    expect(stream.actor.x).toBe(actorPlacement.x + actorPlacement.size / 2);
    expect(stream.actor.y).toBe(actorPlacement.y + actorPlacement.size * 0.86);
    expect(stream.target.x).toBe(targetPlacement.x + targetPlacement.size / 2);
    expect(stream.target.y).toBe(targetPlacement.y + targetPlacement.size * 0.24);
    /* Screen space: y grows downward, so the shelf actor anchor sits above the bench mouth. */
    expect(stream.actor.y).toBeLessThan(stream.target.y);
    expect(stream.control.x).toBe((stream.actor.x + stream.target.x) / 2);
    expect(stream.control.y).toBeLessThan(Math.min(stream.actor.y, stream.target.y));
    expect(stream.control.y).toBe(
      Math.min(stream.actor.y, stream.target.y) -
        Math.max(24, POUR_STREAM_ARC_LIFT * Math.abs(stream.actor.y - stream.target.y)),
    );
    expect(stream.path).toBe(
      'M' +
        stream.actor.x +
        ' ' +
        stream.actor.y +
        ' Q' +
        stream.control.x +
        ' ' +
        stream.control.y +
        ' ' +
        stream.target.x +
        ' ' +
        stream.target.y,
    );
    expect(stream.length).toBeGreaterThan(
      Math.hypot(stream.target.x - stream.actor.x, stream.target.y - stream.actor.y),
    );
    expect(stream.droplets).toHaveLength(POUR_STREAM_DROPLETS);
    expect(POUR_STREAM_DROPLETS).toBe(3);
    expect(stream.droplets.map((drop) => drop.r)).toEqual([5.5, 4.5, 3.5]);
    const minX = Math.min(stream.actor.x, stream.target.x, stream.control.x);
    const maxX = Math.max(stream.actor.x, stream.target.x, stream.control.x);
    const minY = Math.min(stream.actor.y, stream.target.y, stream.control.y);
    const maxY = Math.max(stream.actor.y, stream.target.y, stream.control.y);
    const stops = [0.62, 0.78, 0.92];
    stream.droplets.forEach((drop, index) => {
      const t = stops[index];
      const u = 1 - t;
      const curveX = u * u * stream.actor.x + 2 * u * t * stream.control.x + t * t * stream.target.x;
      const curveY = u * u * stream.actor.y + 2 * u * t * stream.control.y + t * t * stream.target.y;
      expect(drop.x).toBeCloseTo(curveX, 9);
      expect(drop.y).toBeCloseTo(curveY, 9);
      expect(drop.x).toBeGreaterThanOrEqual(minX);
      expect(drop.x).toBeLessThanOrEqual(maxX);
      expect(drop.y).toBeGreaterThanOrEqual(minY);
      expect(drop.y).toBeLessThanOrEqual(maxY);
    });
    const benchToBench = pourStreamGeometry(layout, 'bench-0', 'bench-1');
    expect(benchToBench).not.toBeNull();
    if (!benchToBench) return;
    expect(benchToBench.actor.y).toBeGreaterThan(benchToBench.target.y);
    expect(benchToBench.control.y).toBeLessThan(
      Math.min(benchToBench.actor.y, benchToBench.target.y),
    );
    expect(benchToBench.length).toBeGreaterThan(
      Math.hypot(
        benchToBench.target.x - benchToBench.actor.x,
        benchToBench.target.y - benchToBench.actor.y,
      ),
    );
  });

  it('is deterministic, order-independent and colour-free', () => {
    const layout = buildTableLayout(768, faceEntries);
    const first = pourStreamGeometry(layout, 'bottle-3', 'bench-5');
    const second = pourStreamGeometry(layout, 'bottle-3', 'bench-5');
    expect(first).not.toBeNull();
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    const reversed = pourStreamGeometry(layout, 'bench-5', 'bottle-3');
    expect(reversed).not.toBeNull();
    expect(pourStreamGeometry(layout, 'bottle-3', 'bench-5')).toEqual(first);
    expect(reversed).not.toEqual(first);
    const serialised = JSON.stringify(first);
    expect(serialised.includes('#')).toBe(false);
    expect(serialised.includes('tint')).toBe(false);
  });

  it('keeps the stream timeline inside the camera hold and leaves the close-up math untouched', () => {
    expect(POUR_STREAM_STROKE).toBeGreaterThanOrEqual(5);
    expect(POUR_STREAM_STROKE).toBeLessThanOrEqual(9);
    expect(POUR_STREAM_HIGHLIGHT).toBeGreaterThan(0);
    expect(POUR_STREAM_HIGHLIGHT).toBeLessThan(POUR_STREAM_STROKE);
    expect(POUR_STREAM_ARC_LIFT).toBe(0.18);
    expect(POUR_STREAM_DRAW_MS).toBe(240);
    expect(POUR_STREAM_TOTAL_MS).toBe(560);
    expect(CLOSE_UP_EASE_MS + beatFor('pour').frames * BEAT_FRAME_MS).toBe(560);
    expect(POUR_STREAM_TOTAL_MS).toBeLessThanOrEqual(
      CLOSE_UP_EASE_MS + beatFor('pour').frames * BEAT_FRAME_MS,
    );
    expect(CLOSE_UP_MAGNIFICATION).toBe(1.35);
    expect([...CLOSE_UP_VERBS]).toEqual(['pour', 'scoop', 'heat']);
  });

  it('wires the overlay to the pour hold window with neutral tokens only', () => {
    const files = Object.entries(RAW_SOURCE);
    const sceneEntry = files.find(([path]) => path.endsWith('scene/LabTableScene.tsx'));
    expect(sceneEntry).toBeDefined();
    if (!sceneEntry) return;
    const scene = sceneEntry[1];
    expect(scene).toContain('data-lt-beat-juice="pour"');
    expect(scene).toContain("lastBeat?.verb === 'pour'");
    expect(scene).toContain('releasedBeat !== lastBeat');
    expect(scene).toContain('POUR_STREAM_STROKE');
    expect(scene).toContain('POUR_STREAM_HIGHLIGHT');
    expect(scene).toContain('POUR_STREAM_DRAW_MS');
    expect(scene).toContain('POUR_STREAM_TOTAL_MS');
    expect(scene).toContain('POUR_STREAM_DROPLETS');
    expect(scene).toContain('stroke={T.accent}');
    expect(scene).toContain('T.liquidPale');
    expect(scene).toContain('T.liquidGold');
    const juiceStart = scene.indexOf('data-lt-beat-juice="pour"');
    const juiceEnd = scene.indexOf('</svg>', juiceStart);
    expect(juiceEnd).toBeGreaterThan(juiceStart);
    const block = scene.slice(juiceStart, juiceEnd);
    expect(block).toContain('reducedMotion');
    expect(block.includes('setState')).toBe(false);
    expect(block.includes('setReleasedBeat')).toBe(false);
    expect(block.includes('tintHex')).toBe(false);
    expect(block.includes('contents')).toBe(false);
    const svgStart = scene.indexOf('<svg');
    expect(juiceStart).toBeGreaterThan(scene.indexOf('layout.placements.map(', svgStart));
    expect(scene.indexOf('<TableBackdrop', svgStart)).toBeLessThan(
      scene.indexOf('layout.placements.map(', svgStart),
    );
  });

  it('adds the pour helper to geometry with zero hex literals and no object tint', () => {
    const files = Object.entries(RAW_SOURCE);
    const geometryEntry = files.find(([path]) => path.endsWith('scene/geometry.ts'));
    expect(geometryEntry).toBeDefined();
    if (!geometryEntry) return;
    const source = geometryEntry[1];
    expect(source).toContain('pourStreamGeometry');
    const blockStart = source.indexOf('const POUR_STREAM_STROKE');
    expect(blockStart).toBeGreaterThan(0);
    const block = source.slice(blockStart);
    expect(block.match(/#[0-9a-fA-F]{6}/)).toBeNull();
    expect(block.includes('#')).toBe(false);
    expect(block.includes('tintHex')).toBe(false);
    expect(block.includes('contents')).toBe(false);
  });
});

/* ================================ group 12 ================================ */

describe('12. Cap toolbar label reflects the held vessel state', () => {
  it('switches the cap verb label between Cap and Uncap with no chemistry words', () => {
    const base = createTableObjectSet(
      [createLabObject({ id: 'tube-1', kind: 'test-tube', label: 'Tube 1', slotId: 'rack-1' })],
      [],
    );
    const layoutEntries: TableLayoutEntry[] = [{ id: 'tube-1', zone: 'bench' }];
    const renderScene = (set: TableObjectSet): string =>
      renderToStaticMarkup(
        createElement(LabTableScene, {
          objectSet: set,
          layoutEntries,
          carryId: 'tube-1',
          outcome: null,
          quip: null,
          quipNonce: 0,
          stageOrder: [],
          stageLabels: {},
          stageCurrent: '',
          shelfLegend: [],
          examMode: false,
          demoMode: false,
          lastBeat: null,
          onActivate: () => undefined,
          onVerb: () => undefined,
        }),
      );

    const uncapped = renderScene(base);
    expect(uncapped).toContain('id="lt-verb-cap"');
    expect(uncapped).toContain('>Cap<');
    expect(uncapped).not.toContain('>Uncap<');
    expect(uncapped).toContain('aria-label="Cap the object in hand"');

    const capped = applyVerb(base, 'cap', 'tube-1', null, TEST_RULES, { seq: 0 }).state;
    expect(objectById(capped, 'tube-1')?.capped).toBe(true);
    const cappedMarkup = renderScene(capped);
    expect(cappedMarkup).toContain('id="lt-verb-cap"');
    expect(cappedMarkup).toContain('>Uncap<');
    expect(cappedMarkup).not.toContain('>Cap<');
    expect(cappedMarkup).toContain('aria-label="Uncap the object in hand"');
    expect(CHEMISTRY_WORDS.test('Uncap the object in hand')).toBe(false);
    expect(CHEMISTRY_WORDS.test('Cap the object in hand')).toBe(false);
    expect(CHEMISTRY_WORDS.test('Uncap')).toBe(false);
  });
});

/* ================================ group 13 ================================ */

const UX_TABLE_ENTRIES: TableLayoutEntry[] = [
  { id: 'sample-jar', zone: 'bench' },
  { id: 'rinse-bottle', zone: 'shelf' },
  { id: 'bottle-fizz', zone: 'shelf' },
  { id: 'bottle-quiet', zone: 'shelf' },
  { id: 'tube-1', zone: 'bench' },
  { id: 'tube-2', zone: 'bench' },
  { id: 'burner-1', zone: 'bench' },
  { id: 'rod-1', zone: 'bench' },
];

function renderUxScene(overrides: Partial<Parameters<typeof LabTableScene>[0]> = {}): string {
  return renderToStaticMarkup(
    createElement(LabTableScene, {
      objectSet: baseSet(),
      layoutEntries: UX_TABLE_ENTRIES,
      carryId: null,
      outcome: null,
      quip: null,
      quipNonce: 0,
      stageOrder: [],
      stageLabels: {},
      stageCurrent: '',
      shelfLegend: [],
      examMode: false,
      demoMode: false,
      lastBeat: null,
      onActivate: () => undefined,
      onVerb: () => undefined,
      ...overrides,
    }),
  );
}

function expectNoBlue(markup: string): void {
  const hexes = markup.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
  for (const hex of hexes) expect(isBlueDominantHex(hex), hex).toBe(false);
}

describe('13. Readable plate labels, fullscreen toggle and actionable tray targets', () => {
  it('formats plate labels purely, shortens cleanly and never bakes in object names', () => {
    expect(formatPlateLabel('  Reagent A  ')).toBe('Reagent A');
    expect(formatPlateLabel('Water')).toBe('Water');
    expect(formatPlateLabel('   ')).toBe('');
    const long = formatPlateLabel('A deliberately long bench label', 13);
    expect(long.length).toBeLessThanOrEqual(13);
    expect(long.endsWith('…')).toBe(true);
    const tight = formatPlateLabel('Sample name here', 1);
    expect(tight.length).toBeLessThanOrEqual(3);
    expect(tight.endsWith('…')).toBe(true);
    const hardCut = formatPlateLabel('abcdefghijklmnopqrstuvwxyz', 8);
    expect(hardCut.length).toBeLessThanOrEqual(8);
    expect(hardCut.endsWith('…')).toBe(true);
    expect(formatPlateLabel('Unseen sample', Number.NaN)).toBe('Unseen sample');
    for (const sample of ['Reagent A', 'Rinse water', 'Given sample', long, tight, hardCut]) {
      expect(CHEMISTRY_WORDS.test(sample), sample).toBe(false);
      expect(MALAYALAM_RE.test(sample), sample).toBe(false);
      expect(/^[\x20-\x7E\u2026]+$/.test(sample), sample).toBe(true);
    }
  });

  it('prints real public labels on bottles, wash bottles and sample containers', () => {
    const cases: Array<{ kind: LabObject['kind']; label: string; plateLimit: number }> = [
      { kind: 'reagent-bottle', label: 'Reagent A', plateLimit: 11 },
      { kind: 'wash-bottle', label: 'Rinse water', plateLimit: 11 },
      { kind: 'salt-container', label: 'Given sample', plateLimit: 10 },
    ];
    for (const item of cases) {
      const object = createLabObject({
        id: 'o-' + item.kind,
        kind: item.kind,
        label: item.label,
        slotId: 'bench',
      });
      const markup = renderToStaticMarkup(
        createElement(TableObjectArt, { object, x: 0, y: 0, size: 100, artScale: 1 }),
      );
      expect(markup).toContain('data-lt-object-art="' + item.kind + '"');
      expect(markup).toContain('data-lt-name-plate="true"');
      /* The name plate pill carries the full label and the object plate carries the fitted label. */
      expect(markup).toContain('>' + item.label + '<');
      expect(markup).toContain('>' + formatPlateLabel(item.label, item.plateLimit) + '<');
      const texts = markup.match(/<text[^>]*>[^<]*<\/text>/g) ?? [];
      expect(texts.length).toBeGreaterThanOrEqual(2);
      for (const text of texts) {
        expect(text).toContain('fill="#1A1412"');
        expect(MALAYALAM_RE.test(text)).toBe(false);
        expect(CHEMISTRY_WORDS.test(text)).toBe(false);
      }
      expect(markup).not.toMatch(/<text[^>]*>\s*<\/text>/);
      expectNoBlue(markup);
    }
    const longBottle = createLabObject({
      id: 'long',
      kind: 'reagent-bottle',
      label: 'A deliberately long bench label',
      slotId: 'shelf-1',
    });
    const longMarkup = renderToStaticMarkup(
      createElement(TableObjectArt, { object: longBottle, x: 0, y: 0, size: 100, artScale: 1 }),
    );
    expect(longMarkup).toContain('>A deliberate…<');
    expect(longMarkup).toContain('>A delibera…<');
    expectNoBlue(longMarkup);
  });

  it('always renders #lt-fullscreen-btn regardless of native requestFullscreen support', () => {
    const markup = renderUxScene();
    expect(markup).toContain('id="lt-fullscreen-btn"');
    expect(markup).toContain('aria-label="Open the lab table fullscreen"');
    expect(markup).toContain('<span>Fullscreen</span>');
    expect(markup).toContain('aria-pressed="false"');

    const globalWithDocument = globalThis as { document?: unknown };
    const originalDocument = globalWithDocument.document;
    try {
      globalWithDocument.document = { documentElement: {} };
      expect(renderUxScene()).toContain('id="lt-fullscreen-btn"');
      globalWithDocument.document = {
        documentElement: { requestFullscreen: () => Promise.resolve() },
      };
      expect(renderUxScene()).toContain('id="lt-fullscreen-btn"');
    } finally {
      if (originalDocument === undefined) delete globalWithDocument.document;
      else globalWithDocument.document = originalDocument;
    }
  });

  it('wires fullscreen state to a toggle, a fixed overlay, an exit label and fullscreenchange sync', () => {
    const sceneSource =
      Object.entries(RAW_SOURCE).find(([path]) => path.endsWith('scene/LabTableScene.tsx'))?.[1] ??
      '';
    expect(sceneSource).toContain("addEventListener('fullscreenchange'");
    expect(sceneSource).toContain('setIsFullscreen');
    expect(sceneSource).toContain('requestFullscreen');
    expect(sceneSource).toContain('exitFullscreen');
    expect(sceneSource).toContain('document.exitFullscreen');
    expect(sceneSource).toContain('fixed inset-0 z-50 gap-3 overflow-y-auto bg-canvas p-3 sm:p-4');
    expect(sceneSource).toContain("isFullscreen ? 'Exit' : 'Fullscreen'");
    expect(sceneSource).toContain('Minimize2');
    expect(sceneSource).toContain('Exit fullscreen');
    expect(sceneSource).not.toContain('fullscreenAvailable');
  });

  it('renders actionable target buttons inside #lt-tray above the stage when carrying', () => {
    const markup = renderUxScene({ carryId: 'rinse-bottle' });
    expect(markup).toContain('id="lt-tray"');
    expect(markup).toContain('id="lt-tray-label"');
    expect(markup).toContain('In hand: Water');
    expect(markup).toContain('Use on:');
    expect(markup).toContain('id="lt-tray-target-tube-1"');
    expect(markup).toContain('id="lt-tray-target-tube-2"');
    expect(markup).toContain('aria-label="Use Water on Tube 1"');
    expect(markup).not.toContain('id="lt-tray-target-bottle-fizz"');
    expect(markup).not.toContain('id="lt-tray-target-rinse-bottle"');
    expect(markup).not.toContain('id="lt-tray-target-burner-1"');
    /* A glass rod can be dipped into a pourable bottle, so it is a valid target too. */
    expect(markup).toContain('id="lt-tray-target-rod-1"');
    /* Valid targets carry the dashed rim marker on the tabletop and stay at full opacity. */
    expect(markup).toContain('stroke="#1DB954"');
    /* The tray surfaces above the tilted desk stage. */
    const trayIndex = markup.indexOf('id="lt-tray"');
    const stageIndex = markup.indexOf('aria-label="Lab table with reagent shelf and bench apparatus"');
    expect(trayIndex).toBeGreaterThan(0);
    expect(stageIndex).toBeGreaterThan(trayIndex);
    const targetButton =
      markup.match(/<button[^>]*id="lt-tray-target-tube-1"[^>]*>/)?.[0] ?? '';
    expect(targetButton).toContain('min-h-11');
    expect(targetButton).toContain('min-w-11');

    /* Holding a tube offers the burner, bottles, rod and sample container; never the other tube. */
    const holdingTube = renderUxScene({ carryId: 'tube-1' });
    expect(holdingTube).toContain('id="lt-tray-target-burner-1"');
    expect(holdingTube).toContain('id="lt-tray-target-rinse-bottle"');
    expect(holdingTube).toContain('id="lt-tray-target-rod-1"');
    expect(holdingTube).toContain('id="lt-tray-target-sample-jar"');
    expect(holdingTube).not.toContain('id="lt-tray-target-tube-2"');

    /* The held object shows the lifted badge; no idle prompt while carrying. */
    expect(markup).toContain('data-lt-in-hand="true"');
    expect(markup).not.toContain('id="lt-idle-prompt"');
  });

  it('keeps the normal-play loupe for graduated instruments and Watch How focus only', () => {
    expect(renderUxScene({ carryId: 'rinse-bottle' })).not.toContain('id="lt-loupe"');
    expect(renderUxScene({ carryId: 'tube-1' })).not.toContain('id="lt-loupe"');
    expect(renderUxScene({ demoMode: true, focusObjectId: 'rinse-bottle' })).toContain(
      'id="lt-loupe"',
    );

    const opticalSet = createTableObjectSet([
      createLabObject({
        id: 'burette-1',
        kind: 'burette',
        label: 'Burette',
        slotId: 'bench',
        contents: {
          kind: 'solution',
          reagents: ['b'],
          volumeMl: 30,
          meniscus: 'lower',
        },
      }),
    ]);
    const opticalEntries: TableLayoutEntry[] = [{ id: 'burette-1', zone: 'bench' }];
    const optical = renderUxScene({
      objectSet: opticalSet,
      layoutEntries: opticalEntries,
      carryId: 'burette-1',
    });
    expect(optical).toContain('id="lt-loupe"');
    expect(optical).toContain('data-burette-gauge="true"');

    const examOptical = renderUxScene({
      objectSet: opticalSet,
      layoutEntries: opticalEntries,
      carryId: 'burette-1',
      examMode: true,
    });
    expect(examOptical).toContain('id="lt-loupe"');
    expect(examOptical).not.toContain('data-gauge-readout');
  });
});


