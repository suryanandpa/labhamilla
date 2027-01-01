import { describe, expect, it } from 'vitest';
import {
  EMPTY_CONTENTS,
  LAB_OBJECT_KINDS,
  POUR_VOLUME_ML,
  addPowder,
  addReagent,
  createLabObject,
  createTableObjectSet,
  isEmpty,
  objectById,
  reagentIdOf,
  updateObject,
  withContents,
  type LabObject,
  type TableObjectSet,
} from '../lab-table/objectModel';
import {
  TABLE_VERBS,
  VERB_SFX,
  applyVerb,
  beatFor,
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
  hintSurfaceVisible,
  listLabTableGuardSweep,
  outcomeVisible,
  revealVisible,
} from '../lab-table/examGuard';
import {
  FLOATING_TEXT_PLACEMENTS,
  MIN_HIT_PX,
  TABLE_BREAKPOINTS,
  TEXT_FACES,
  ZOOM_LEVELS,
  buildTableLayout,
  clampPan,
  clampZoom,
  hitTest,
  loupeCropFor,
  placementById,
  stepZoom,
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
    expect(LAB_OBJECT_KINDS).toHaveLength(12);
    expect(new Set(LAB_OBJECT_KINDS).size).toBe(12);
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

  const faceEntries: TableLayoutEntry[] = [
    ...Array.from({ length: 13 }, (_, index) => ({ id: 'bottle-' + index, zone: 'shelf' as const })),
    ...Array.from({ length: 14 }, (_, index) => ({ id: 'bench-' + index, zone: 'bench' as const })),
  ];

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
      expect(last.y + last.size).toBeLessThanOrEqual(760);
    }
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


