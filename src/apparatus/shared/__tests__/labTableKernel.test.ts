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
  stepZoom,
  type CloseUpComposeInput,
  type CloseUpFocus,
  type TableBreakpoint,
  type TableLayoutEntry,
} from '../lab-table/scene/geometry';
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


