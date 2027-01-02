import { describe, expect, it } from 'vitest';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import botanyCatalog from '@data/syllabus/botany/catalog.json';
import syllabusIndex from '@/data/syllabusIndex.data.json';
import {
  SLIDE_LICENSE_DEEDS,
  decodeWikimediaFile,
  getSlideById,
  getSlidesForLab,
} from '@/apparatus/biology-shared';
import {
  EXAM_STATION_SECONDS,
  PRACTICE_STATION_SECONDS,
  SPOTTER_CHARACTER_KEYWORDS,
  SPOTTER_FIELDS,
  SPOTTER_GROUP_KEYWORDS,
  SPOTTER_INFO,
  SPOTTER_PRACTICE_RUBRIC,
  SPOTTER_PRACTICE_RUBRIC_NOTE,
  SPOTTER_SLIDE_ORDER,
  TIMER_CRITICAL_SECONDS,
  TIMER_PHASE_CLASSES,
  TIMER_PHASE_LABEL,
  TIMER_WARN_SECONDS,
  buildSpotterDeck,
  emptyStationAnswer,
  evaluateSpotterObservation,
  formatClock,
  getSpotterInfo,
  getSpotterLab,
  getSpotterSlideIds,
  gradeSpotterAttempt,
  hasAnyObservationValue,
  isValidCharactersText,
  isValidGroupText,
  isValidSpotterText,
  optionLabelFor,
  redactSlideForExam,
  seededChoiceRng,
  seededSpotterRng,
  shouldPlaySizzleWarn,
  shuffleDeterministic,
  stationOutcome,
  stationSecondsForMode,
  timerPhase,
} from '@/apparatus/timed-spotter/engine';
import {
  SPOTTER_COACH_STEPS,
  SPOTTER_DEMO_FRAMES,
} from '@/apparatus/timed-spotter/spotterCoachSteps';
import { resolveCoachCopy } from '@/components/mascot/coachEngine';

const LAB_ID = 'bot-04-plant-spotters';

const BOT_04_IDS = [
  'spotter-oscillatoria',
  'spotter-rhizopus',
  'spotter-spirogyra',
  'spotter-agaricus',
  'spotter-pinus-cones',
] as const;

const BOT_05_IDS = [
  'spotter-lichen-parmelia',
  'spotter-cuscuta',
  'spotter-loranthus',
  'spotter-orchid-velamen-ts',
  'spotter-bt-cotton',
  'spotter-bioreactor',
] as const;

const ZOO_03_IDS = [
  'specimen-cockroach',
  'specimen-sycon',
  'specimen-obelia',
  'specimen-taenia',
  'specimen-fasciola',
  'specimen-prawn',
  'specimen-starfish',
  'specimen-ascaris',
] as const;

const VALID_FULL_GRADE = {
  labId: LAB_ID,
  correctIdentifications: 5,
  answeredStations: 5,
  timedOutStations: 0,
  characterNotes: 5,
  groupNotes: 5,
  savedObservations: 5,
  submitted: true,
  totalStations: 5,
};

/** Raw source text of every timed-spotter + biology-shared module (no node:fs needed). */
const RAW_SOURCE_FILES = import.meta.glob(['../*.{ts,tsx}', '../../biology-shared/*.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

/** Normalises Vite's relative glob keys to `timed-spotter/…` and `biology-shared/…`. */
const SOURCE_FILES: Record<string, string> = Object.fromEntries(
  Object.entries(RAW_SOURCE_FILES).map(([path, content]) => {
    if (path.startsWith('../../biology-shared/')) {
      return ['biology-shared/' + path.slice('../../biology-shared/'.length), content];
    }
    if (path.startsWith('../')) return ['timed-spotter/' + path.slice(3), content];
    return [path, content];
  }),
);

function sourceOf(suffix: string): string {
  return Object.entries(SOURCE_FILES).find(([path]) => path.endsWith(suffix))?.[1] ?? '';
}

describe('timed spotter deterministic deck (mulberry32 only)', () => {
  it('produces the same PRNG stream for the same seed and differs across seeds', () => {
    const a = seededSpotterRng(2026);
    const b = seededSpotterRng(2026);
    const seqA = [a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b()];
    expect(seqA).toEqual(seqB);
    for (const value of seqA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    const c = seededSpotterRng(7);
    expect([c(), c(), c(), c()]).not.toEqual(seqA);

    // Each station gets its own salted choice stream.
    const first = seededChoiceRng(2026, 0);
    const firstAgain = seededChoiceRng(2026, 0);
    const second = seededChoiceRng(2026, 1);
    expect([first(), first(), first()]).toEqual([firstAgain(), firstAgain(), firstAgain()]);
    const third = seededChoiceRng(2026, 1);
    expect([third(), third(), third()]).not.toEqual([firstAgain(), firstAgain(), firstAgain()]);
    expect(typeof second).toBe('function');
  });

  it('shuffles deterministically into a permutation of the input', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    const rngA = seededSpotterRng(99);
    const rngB = seededSpotterRng(99);
    const shuffledA = shuffleDeterministic(items, rngA);
    const shuffledB = shuffleDeterministic(items, rngB);
    expect(shuffledA).toEqual(shuffledB);
    expect([...shuffledA].sort()).toEqual([...items].sort());
    expect(items).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('builds the same deck (card order + choice order) for the same seed', () => {
    const a = buildSpotterDeck(2026, LAB_ID);
    const b = buildSpotterDeck(2026, LAB_ID);
    expect(b).toEqual(a);
    expect(a).toHaveLength(5);
    expect(a.map((station) => station.slideId).sort()).toEqual([...BOT_04_IDS].sort());
    expect(a.map((station) => station.position)).toEqual([0, 1, 2, 3, 4]);

    for (const station of a) {
      expect(station.optionIds).toHaveLength(5);
      expect([...station.optionIds].sort()).toEqual([...BOT_04_IDS].sort());
      expect(station.optionIds).toContain(station.slideId);
      expect(station.correctOptionId).toBe(station.slideId);
    }
  });

  it('shuffles card order and answer-choice order differently across seeds', () => {
    const deckSignatures = new Set<string>();
    const choiceSignatures = new Set<string>();
    for (let seed = 1; seed <= 20; seed += 1) {
      const deck = buildSpotterDeck(seed, LAB_ID);
      deckSignatures.add(deck.map((station) => station.slideId).join('>'));
      choiceSignatures.add(deck[0].optionIds.join('>'));
    }
    expect(deckSignatures.size).toBeGreaterThan(1);
    expect(choiceSignatures.size).toBeGreaterThan(1);
  });

  it('offers the same full option set on every station so no choice list leaks the card', () => {
    for (const seed of [0, 1, 42, 2026, 777777]) {
      const deck = buildSpotterDeck(seed, LAB_ID);
      for (const station of deck) {
        expect([...station.optionIds].sort()).toEqual([...BOT_04_IDS].sort());
        expect(optionLabelFor(station.slideId)).toBe(SPOTTER_INFO[station.slideId].optionLabel);
      }
    }
    expect(optionLabelFor('unknown-slide')).toBe('unknown-slide');
  });

  it('falls back to the bot-04 deck for unknown labs and non-finite seeds', () => {
    expect(getSpotterSlideIds()).toEqual([...BOT_04_IDS]);
    expect(getSpotterSlideIds(LAB_ID)).toEqual([...BOT_04_IDS]);
    expect(getSpotterSlideIds('bot-05-ecology-biotech-spotters')).toEqual([...BOT_05_IDS]);
    expect(getSpotterSlideIds('zoo-03-specimen-spotters')).toEqual([...ZOO_03_IDS]);
    expect(getSpotterSlideIds('does-not-exist')).toEqual([...BOT_04_IDS]);
    expect(buildSpotterDeck(Number.NaN, LAB_ID)).toEqual(buildSpotterDeck(0, LAB_ID));
    expect(buildSpotterDeck(Number.POSITIVE_INFINITY, LAB_ID)).toEqual(buildSpotterDeck(0, LAB_ID));
    expect(buildSpotterDeck(5, 'unknown-lab')).toEqual(buildSpotterDeck(5, LAB_ID));
  });
});

describe('station timer thresholds, phases and durations', () => {
  it('runs a strict 120 s station in Exam Test and an optional 90 s station in practice', () => {
    expect(EXAM_STATION_SECONDS).toBe(120);
    expect(PRACTICE_STATION_SECONDS).toBe(90);
    expect(stationSecondsForMode('exam')).toBe(120);
    expect(stationSecondsForMode('learn')).toBe(90);
    expect(stationSecondsForMode('auto-demo')).toBe(90);
  });

  it('formats mm:ss clocks and clamps junk input to 00:00', () => {
    expect(formatClock(120)).toBe('02:00');
    expect(formatClock(90)).toBe('01:30');
    expect(formatClock(59)).toBe('00:59');
    expect(formatClock(19)).toBe('00:19');
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(-12)).toBe('00:00');
    expect(formatClock(Number.NaN)).toBe('00:00');
    expect(formatClock(Number.POSITIVE_INFINITY)).toBe('00:00');
  });

  it('moves Palm Green → Mango → Alert Red at the exact thresholds', () => {
    expect(TIMER_WARN_SECONDS).toBe(45);
    expect(TIMER_CRITICAL_SECONDS).toBe(20);
    expect(timerPhase(120)).toBe('calm');
    expect(timerPhase(90)).toBe('calm');
    expect(timerPhase(46)).toBe('calm');
    expect(timerPhase(45)).toBe('warn');
    expect(timerPhase(24)).toBe('warn');
    expect(timerPhase(20)).toBe('warn');
    expect(timerPhase(19)).toBe('critical');
    expect(timerPhase(0)).toBe('critical');
    expect(timerPhase(-5)).toBe('critical');
    expect(timerPhase(Number.NaN)).toBe('critical');
    expect(Object.keys(TIMER_PHASE_LABEL).sort()).toEqual(['calm', 'critical', 'warn']);
  });

  it('colours the chip Palm Green → Mango → Alert Red #D6302C with white text, zero blue', () => {
    expect(TIMER_PHASE_CLASSES.calm).toContain('bg-palm');
    expect(TIMER_PHASE_CLASSES.warn).toContain('bg-mango');
    expect(TIMER_PHASE_CLASSES.critical).toContain('bg-[#D6302C]');
    expect(TIMER_PHASE_CLASSES.critical).toContain('text-white');
    for (const value of Object.values(TIMER_PHASE_CLASSES)) {
      const hexes = value.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of hexes) expect(isBlueDominantHex(hex), hex).toBe(false);
    }
    for (const value of Object.values(TIMER_PHASE_LABEL)) {
      expect(value.length).toBeGreaterThan(3);
    }
  });

  it('fires sizzle-warn exactly once when the clock crosses under 20 s', () => {
    expect(shouldPlaySizzleWarn(21, 20, false)).toBe(false);
    expect(shouldPlaySizzleWarn(20, 19, false)).toBe(true);
    expect(shouldPlaySizzleWarn(19, 18, false)).toBe(false);
    expect(shouldPlaySizzleWarn(20, 19, true)).toBe(false);
    expect(shouldPlaySizzleWarn(90, 89, false)).toBe(false);
    expect(shouldPlaySizzleWarn(1, 0, false)).toBe(false);
    expect(shouldPlaySizzleWarn(Number.NaN, 19, false)).toBe(true);

    // Full 90 s countdown: the warning fires once, at 19 s remaining.
    let fired = false;
    let fireCount = 0;
    let fireAt = -1;
    for (let remaining = 90; remaining > 0; remaining -= 1) {
      if (shouldPlaySizzleWarn(remaining, remaining - 1, fired)) {
        fired = true;
        fireCount += 1;
        fireAt = remaining - 1;
      }
    }
    expect(fireCount).toBe(1);
    expect(fireAt).toBe(19);
  });
});

describe('Exam Test redaction helpers', () => {
  it('strips species, title, usage, Wikimedia file and source URL while keeping author, license and deed', () => {
    const slides = getSlidesForLab(LAB_ID);
    expect(slides).toHaveLength(5);
    slides.forEach((entry, index) => {
      const hidden = redactSlideForExam(entry, { hideSpecimen: true, position: index + 1 });
      expect(hidden.label).toBe('Spotter ' + (index + 1));
      expect(hidden.alt).toBe('Spotter ' + (index + 1) + ' micrograph');
      expect(hidden.title).toBeNull();
      expect(hidden.species).toBeNull();
      expect(hidden.magnification).toBeNull();
      expect(hidden.usage).toBeNull();
      expect(hidden.wikimediaFile).toBeNull();
      expect(hidden.sourceUrl).toBeNull();

      // Attribution is never hidden during Exam Test.
      expect(hidden.author).toBe(entry.author);
      expect(hidden.license).toBe(entry.license);
      expect(hidden.licenseUrl).toBe(entry.licenseUrl);

      // The redacted card metadata must not serialise any specimen spoiler.
      const serialized = JSON.stringify(hidden);
      expect(serialized).not.toContain(entry.title);
      expect(serialized).not.toContain(entry.species);
      expect(serialized).not.toContain(entry.wikimediaFile);
      expect(serialized).not.toContain(entry.sourceUrl);
      expect(serialized).not.toContain(entry.usage);
    });
  });

  it('reveals the full slide metadata once the specimen is no longer hidden', () => {
    const slides = getSlidesForLab(LAB_ID);
    slides.forEach((entry, index) => {
      const shown = redactSlideForExam(entry, { hideSpecimen: false, position: index + 1 });
      expect(shown.label).toBe(entry.title);
      expect(shown.alt).toBe(entry.title + ' micrograph');
      expect(shown.title).toBe(entry.title);
      expect(shown.species).toBe(entry.species);
      expect(shown.magnification).toBe(entry.magnification);
      expect(shown.usage).toBe(entry.usage);
      expect(shown.wikimediaFile).toBe(entry.wikimediaFile);
      expect(shown.sourceUrl).toBe(entry.sourceUrl);
      expect(shown.author).toBe(entry.author);
      expect(shown.license).toBe(entry.license);
      expect(shown.licenseUrl).toBe(entry.licenseUrl);
    });
  });

  it('clamps the neutral position label to a safe Spotter N', () => {
    const entry = getSlideById('spotter-oscillatoria');
    expect(entry).toBeDefined();
    if (!entry) return;
    expect(redactSlideForExam(entry, { hideSpecimen: true, position: 0 }).label).toBe('Spotter 1');
    expect(redactSlideForExam(entry, { hideSpecimen: true, position: -3 }).label).toBe('Spotter 1');
    expect(redactSlideForExam(entry, { hideSpecimen: true, position: Number.NaN }).label).toBe(
      'Spotter 1',
    );
    expect(redactSlideForExam(entry, { hideSpecimen: true, position: 2.9 }).label).toBe('Spotter 2');
  });

  it('classifies station outcomes without exposing anything before reveal', () => {
    const station = { correctOptionId: 'spotter-spirogyra' };
    expect(stationOutcome(station, undefined)).toBe('unanswered');
    expect(stationOutcome(station, { selectedOptionId: null, timedOut: true })).toBe('timed-out');
    expect(stationOutcome(station, { selectedOptionId: null, timedOut: false })).toBe('unanswered');
    expect(stationOutcome(station, { selectedOptionId: 'spotter-spirogyra', timedOut: false })).toBe(
      'correct',
    );
    expect(stationOutcome(station, { selectedOptionId: 'spotter-pinus-cones', timedOut: false })).toBe(
      'wrong',
    );
    expect(emptyStationAnswer()).toEqual({ selectedOptionId: null, locked: false, timedOut: false });
  });

  it('guards the Exam Test DOM in source: redacted meta, hideSpecimen popover and no data-correct', () => {
    const main = sourceOf('timed-spotter/TimedSpotter.tsx');
    const card = sourceOf('timed-spotter/SpotterCard.tsx');
    expect(main).toContain('redactSlideForExam(slide, { hideSpecimen, position: displayPosition })');
    expect(main).toContain('examActive={hideSpecimen}');
    expect(main).toContain('const reveal = isDemo || (isExam ? submitted : currentAnswer.locked);');
    expect(main).toContain('const info = reveal ? getSpotterInfo(currentSlideId) : null;');
    expect(main).toContain('referenceNotes = submitted ? lab.referenceNotes : []');
    expect(main).toContain('submitted && !isDemo');
    expect(main).toContain('useSlideImage(slide)');
    expect(main).toContain('onRecordReading(record)');
    expect(main).toContain('onCoachEvent(\'reading_recorded\')');
    expect(main).toContain('onActionEvent(\'reading_recorded\')');
    expect(main).toContain('imperfectionsOn: false');
    expect(card).toContain('aria-label={meta.alt}');
    expect(card).toContain('aria-pressed={selected}');
    expect(card).toContain('reveal && info');
    // The micrograph is an SVG <image>, never an <img src> that could point off-origin.
    expect(card).not.toMatch(/<img\b/);
    expect(card).toContain('href={imageUrl}');
    for (const [path, content] of Object.entries(SOURCE_FILES)) {
      expect(/data-[a-z-]*correct/i.test(content), path).toBe(false);
      expect(/is-correct|correct-option|data-answer/i.test(content), path).toBe(false);
    }
  });
});

describe('bot-04 lab config and observation validation', () => {
  it('uses the exact bot-04 catalog observation keys: spotter, characters, group', () => {
    const catalog = botanyCatalog as {
      labs: Array<{ id: string; observationSchema: Array<{ key: string; label: string }> }>;
    };
    const catalogLab = catalog.labs.find((entry) => entry.id === LAB_ID);
    expect(catalogLab).toBeDefined();
    expect(catalogLab?.observationSchema.map((field) => field.key)).toEqual([
      'spotter',
      'characters',
      'group',
    ]);
    const lab = getSpotterLab(LAB_ID);
    expect(lab.fields.map((field) => field.key)).toEqual(['spotter', 'characters', 'group']);
    expect(SPOTTER_FIELDS.map((field) => field.key)).toEqual(['spotter', 'characters', 'group']);
    for (const field of lab.fields) {
      expect(field.required).toBe(true);
      expect(field.helper.length).toBeGreaterThan(5);
    }
    expect(getSpotterLab('unknown-lab').fields.map((field) => field.key)).toEqual([
      'spotter',
      'characters',
      'group',
    ]);
    expect(lab.taskBrief.length).toBeGreaterThan(20);
    expect(lab.hints.length).toBeGreaterThanOrEqual(3);
    expect(lab.referenceNotes.length).toBeGreaterThanOrEqual(5);
  });

  it('accepts a valid observation for every bot-04 spotter and flags each missing field', () => {
    for (const slideId of BOT_04_IDS) {
      const info = SPOTTER_INFO[slideId];
      const result = evaluateSpotterObservation(LAB_ID, {
        spotter: info.species,
        characters: info.characters[0],
        group: info.group,
      });
      expect(result, slideId).toEqual({ ok: true, issues: {} });
    }

    const valid = {
      spotter: 'Oscillatoria sp.',
      characters: 'unbranched filament with trichomes',
      group: 'Cyanobacteria',
    };
    expect(evaluateSpotterObservation(LAB_ID, valid)).toEqual({ ok: true, issues: {} });

    const empty = evaluateSpotterObservation(LAB_ID, {});
    expect(empty.ok).toBe(false);
    expect(Object.keys(empty.issues).sort()).toEqual(['characters', 'group', 'spotter']);

    const bad = evaluateSpotterObservation(LAB_ID, {
      spotter: 'banana',
      characters: 'blurry',
      group: 'banana',
    });
    expect(bad.ok).toBe(false);
    expect(Object.keys(bad.issues).sort()).toEqual(['characters', 'group', 'spotter']);

    expect(
      evaluateSpotterObservation(LAB_ID, { ...valid, characters: 'two blurry' }).issues.characters,
    ).toBeDefined();
    expect(
      evaluateSpotterObservation(LAB_ID, { ...valid, group: '   ' }).issues.group,
    ).toBeDefined();
  });

  it('exposes text validators and a has-any-value helper', () => {
    for (const keyword of ['oscillatoria', 'rhizopus', 'spirogyra', 'agaricus', 'pinus']) {
      expect(isValidSpotterText(keyword)).toBe(true);
    }
    expect(isValidSpotterText('')).toBe(false);
    expect(isValidSpotterText('banana')).toBe(false);
    expect(isValidSpotterText(undefined)).toBe(false);

    expect(isValidCharactersText('unbranched filament')).toBe(true);
    expect(isValidCharactersText('spiral chloroplast')).toBe(true);
    expect(isValidCharactersText('cap and gills')).toBe(true);
    expect(isValidCharactersText('sporangium on a sporangiophore')).toBe(true);
    expect(isValidCharactersText('male and female cones')).toBe(true);
    expect(isValidCharactersText('blurry')).toBe(false);
    expect(isValidCharactersText('two blurry')).toBe(false);
    expect(isValidCharactersText('')).toBe(false);

    expect(isValidGroupText('Cyanobacteria')).toBe(true);
    expect(isValidGroupText('Chlorophyta')).toBe(true);
    expect(isValidGroupText('Gymnospermae')).toBe(true);
    expect(isValidGroupText('Basidiomycota')).toBe(true);
    expect(isValidGroupText('Zygomycota')).toBe(true);
    expect(isValidGroupText('banana')).toBe(false);
    expect(isValidGroupText('')).toBe(false);

    expect(SPOTTER_CHARACTER_KEYWORDS.length).toBeGreaterThan(30);
    expect(SPOTTER_GROUP_KEYWORDS.length).toBeGreaterThan(15);

    expect(hasAnyObservationValue({})).toBe(false);
    expect(hasAnyObservationValue({ spotter: '   ', characters: '' })).toBe(false);
    expect(hasAnyObservationValue({ spotter: 'Pinus' })).toBe(true);
  });
});

describe('botany catalog honesty and practice readiness scoring (marks: null)', () => {
  it('flips bot-04 and bot-05 to live in the catalog and syllabus index', () => {
    type CatalogLab = {
      id: string;
      status: string;
      marks: number | null;
      apparatusId: string | null;
      imperfectionsSupported: string[];
    };
    const catalog = botanyCatalog as {
      rubric: { internalSplitStatus?: string };
      labs: CatalogLab[];
    };
    const bot04 = catalog.labs.find((entry) => entry.id === LAB_ID);
    expect(bot04?.status).toBe('live');
    expect(bot04?.marks).toBeNull();
    expect(bot04?.apparatusId).toBe('app-timed-spotter');
    expect(bot04?.imperfectionsSupported).toEqual([]);
    const bot05 = catalog.labs.find((entry) => entry.id === 'bot-05-ecology-biotech-spotters');
    expect(bot05?.status).toBe('live');
    expect(bot05?.marks).toBeNull();
    expect(bot05?.apparatusId).toBe('app-timed-spotter');
    expect(bot05?.imperfectionsSupported).toEqual([]);
    for (const id of [
      'bot-06-solanaceae-taxonomy',
      'bot-07-pigment-chromatography',
    ]) {
      expect(catalog.labs.find((entry) => entry.id === id)?.status, id).toBe('live');
    }
    for (const id of [
      'bot-08-hydrilla-photosynthesis',
      'bot-09-yeast-fermentation',
      'bot-10-stomata-distribution',
    ]) {
      expect(catalog.labs.find((entry) => entry.id === id)?.status, id).toBe('shell-ready');
    }
    expect(catalog.rubric.internalSplitStatus).toBe('pending_official_circular_verification');

    const index = syllabusIndex as { labs: Array<{ id: string; status: string }> };
    const indexBot04 = index.labs.find((entry) => entry.id === LAB_ID);
    expect(indexBot04?.status).toBe('live');
    expect(
      index.labs.find((entry) => entry.id === 'bot-05-ecology-biotech-spotters')?.status,
    ).toBe('live');
    for (const id of [
      'bot-06-solanaceae-taxonomy',
      'bot-07-pigment-chromatography',
    ]) {
      expect(index.labs.find((entry) => entry.id === id)?.status, id).toBe('live');
    }
    for (const id of [
      'bot-08-hydrilla-photosynthesis',
      'bot-09-yeast-fermentation',
      'bot-10-stomata-distribution',
    ]) {
      expect(index.labs.find((entry) => entry.id === id)?.status, id).toBe('shell-ready');
    }
  });

  it('defines a 4-checkpoint practice readiness rubric, never invented DHSE sub-marks', () => {
    expect(SPOTTER_PRACTICE_RUBRIC).toHaveLength(4);
    expect(SPOTTER_PRACTICE_RUBRIC.reduce((sum, item) => sum + item.maxMarks, 0)).toBe(4);
    expect(new Set(SPOTTER_PRACTICE_RUBRIC.map((item) => item.id)).size).toBe(4);
    for (const item of SPOTTER_PRACTICE_RUBRIC) {
      expect(item.label.startsWith('Practice:')).toBe(true);
      expect(item.maxMarks).toBe(1);
    }
    expect(SPOTTER_PRACTICE_RUBRIC_NOTE).toContain('Not DHSE marks');
    expect(SPOTTER_PRACTICE_RUBRIC_NOTE).toContain('pending');
  });

  it('awards 4/4 and 100 % for a complete submitted attempt', () => {
    const result = gradeSpotterAttempt(VALID_FULL_GRADE);
    expect(result.breakdown.earnedTotal).toBe(4);
    expect(result.breakdown.maxTotal).toBe(4);
    expect(result.breakdown.percentage).toBe(100);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(result.notes).toContain('practice_readiness_only');
    expect(result.notes).not.toContain('identifications_below_threshold');
    expect(result.notes).not.toContain('station_timed_out');
    expect(result.notes).not.toContain('no_observation_saved');
    expect(result.readinessLabel).toContain('Practice ready');
    expect(result.breakdown.items.map((item) => item.id)).toEqual(
      SPOTTER_PRACTICE_RUBRIC.map((item) => item.id),
    );
    for (const item of result.breakdown.items) {
      expect(item.earned).toBe(1);
      expect(item.maxMarks).toBe(1);
    }
  });

  it('returns 0/4, 0 % and no NaN or 0/0 text for nothing done', () => {
    const result = gradeSpotterAttempt({
      labId: LAB_ID,
      correctIdentifications: 0,
      answeredStations: 0,
      timedOutStations: 0,
      characterNotes: 0,
      groupNotes: 0,
      savedObservations: 0,
      submitted: true,
    });
    expect(result.breakdown.earnedTotal).toBe(0);
    expect(result.breakdown.maxTotal).toBe(4);
    expect(result.breakdown.percentage).toBe(0);
    expect(result.breakdown.verdict).toBe('empty');
    expect(result.notes).toEqual(
      expect.arrayContaining([
        'identifications_below_threshold',
        'characters_missing',
        'group_missing',
        'time_discipline_missing',
        'no_observation_saved',
        'practice_readiness_only',
      ]),
    );
    expect(result.readinessLabel).toContain('0 of 4');
    const serialized = JSON.stringify(result) + SPOTTER_PRACTICE_RUBRIC_NOTE + result.readinessLabel;
    expect(serialized).not.toContain('NaN');
    expect(serialized).not.toContain('0/0');
  });

  it('requires 3 correct identifications, 2 notes stations and a strict no-timeout submission', () => {
    const twoCorrect = gradeSpotterAttempt({ ...VALID_FULL_GRADE, correctIdentifications: 2 });
    expect(twoCorrect.breakdown.items.find((item) => item.id === 'practice-spotter-identify')?.earned).toBe(0);
    expect(twoCorrect.breakdown.earnedTotal).toBe(3);

    const threeCorrect = gradeSpotterAttempt({ ...VALID_FULL_GRADE, correctIdentifications: 3 });
    expect(threeCorrect.breakdown.items.find((item) => item.id === 'practice-spotter-identify')?.earned).toBe(1);

    const oneNote = gradeSpotterAttempt({
      ...VALID_FULL_GRADE,
      characterNotes: 1,
      groupNotes: 1,
    });
    expect(oneNote.breakdown.items.find((item) => item.id === 'practice-spotter-characters')?.earned).toBe(0);
    expect(oneNote.breakdown.items.find((item) => item.id === 'practice-spotter-group')?.earned).toBe(0);
    expect(oneNote.breakdown.earnedTotal).toBe(2);

    const timedOut = gradeSpotterAttempt({ ...VALID_FULL_GRADE, timedOutStations: 1 });
    expect(timedOut.breakdown.items.find((item) => item.id === 'practice-spotter-time')?.earned).toBe(0);
    expect(timedOut.notes).toContain('station_timed_out');
    expect(timedOut.breakdown.earnedTotal).toBe(3);

    const unsubmitted = gradeSpotterAttempt({ ...VALID_FULL_GRADE, submitted: false });
    expect(unsubmitted.breakdown.items.find((item) => item.id === 'practice-spotter-time')?.earned).toBe(0);
    expect(unsubmitted.breakdown.percentage).toBe(75);

    const noAnswers = gradeSpotterAttempt({ ...VALID_FULL_GRADE, answeredStations: 0 });
    expect(noAnswers.breakdown.items.find((item) => item.id === 'practice-spotter-time')?.earned).toBe(0);

    const noSaved = gradeSpotterAttempt({ ...VALID_FULL_GRADE, savedObservations: 0 });
    expect(noSaved.notes).toContain('no_observation_saved');
    expect(noSaved.breakdown.earnedTotal).toBe(4);
  });

  it('keeps every number finite for NaN, negative, Infinity and fractional counts', () => {
    for (const count of [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      -5,
      0,
    ]) {
      const result = gradeSpotterAttempt({
        labId: LAB_ID,
        correctIdentifications: count,
        answeredStations: count,
        timedOutStations: count,
        characterNotes: count,
        groupNotes: count,
        savedObservations: count,
        submitted: true,
      });
      expect(Number.isFinite(result.breakdown.percentage)).toBe(true);
      expect(result.breakdown.percentage).toBeGreaterThanOrEqual(0);
      expect(result.breakdown.percentage).toBeLessThanOrEqual(100);
      expect(result.breakdown.maxTotal).toBe(4);
      expect(result.breakdown.earnedTotal).toBe(0);
      const serialized = JSON.stringify(result);
      expect(serialized).not.toContain('NaN');
      expect(serialized).not.toContain('0/0');
    }

    const huge = gradeSpotterAttempt({
      ...VALID_FULL_GRADE,
      correctIdentifications: 99,
      characterNotes: 99,
      groupNotes: 99,
    });
    expect(huge.breakdown.earnedTotal).toBe(4);

    const fractional = gradeSpotterAttempt({ ...VALID_FULL_GRADE, correctIdentifications: 3.9 });
    expect(fractional.breakdown.earnedTotal).toBe(4);

    const shorterDeck = gradeSpotterAttempt({
      ...VALID_FULL_GRADE,
      totalStations: 3,
      correctIdentifications: 3,
      characterNotes: 2,
      groupNotes: 2,
    });
    expect(shorterDeck.breakdown.earnedTotal).toBe(4);
    expect(shorterDeck.breakdown.maxTotal).toBe(4);
  });
});

describe('watch how choreography and coach steps', () => {
  it('has exactly 5 deterministic frames covering all bot-04 cards and all three timer phases', () => {
    expect(SPOTTER_DEMO_FRAMES).toHaveLength(5);
    SPOTTER_DEMO_FRAMES.forEach((frame, index) => {
      expect(frame.stepIndex).toBe(index);
      expect(BOT_04_IDS).toContain(frame.slideId);
      expect(Number.isFinite(frame.remainingSeconds)).toBe(true);
      expect(frame.remainingSeconds).toBeGreaterThanOrEqual(0);
      expect(frame.selectedOptionId).toBe(frame.slideId);
      expect(frame.caption.length).toBeGreaterThan(10);
      expect(/^Step\s+\d+\s*:/i.test(frame.caption)).toBe(false);
    });
    expect(new Set(SPOTTER_DEMO_FRAMES.map((frame) => frame.slideId)).size).toBe(5);
    expect(SPOTTER_DEMO_FRAMES.map((frame) => timerPhase(frame.remainingSeconds))).toEqual([
      'calm',
      'calm',
      'warn',
      'warn',
      'critical',
    ]);
    expect(SPOTTER_DEMO_FRAMES[0].slideId).toBe('spotter-oscillatoria');
    expect(SPOTTER_DEMO_FRAMES[4].slideId).toBe('spotter-pinus-cones');
  });

  it('defines 6 coach steps with valid targets and three-tier copy', () => {
    expect(SPOTTER_COACH_STEPS).toHaveLength(6);
    expect(new Set(SPOTTER_COACH_STEPS.map((step) => step.id)).size).toBe(6);
    expect(SPOTTER_COACH_STEPS.map((step) => step.id)).toEqual([
      'ts-scan-card',
      'ts-pick-identification',
      'ts-note-characters',
      'ts-note-group',
      'ts-save-observation',
      'ts-check-submit',
    ]);
    const saveStep = SPOTTER_COACH_STEPS[4];
    expect(saveStep.completion).toEqual({ type: 'readings', count: 1 });
    const validTargets = new Set(['spotter-card', 'spotter-options', 'spotter-notebook']);
    for (const step of SPOTTER_COACH_STEPS) {
      expect(step.targetId).toBeTruthy();
      expect(validTargets.has(step.targetId ?? '')).toBe(true);
      for (const tier of ['classroom', 'chayakada', 'unfiltered'] as const) {
        const text = resolveCoachCopy(step.text, tier);
        expect(text.length).toBeGreaterThan(5);
        expect(/^Step\s+\d+\s*:/i.test(text)).toBe(false);
        expect(/[\u0D00-\u0D7F]/.test(text)).toBe(false);
      }
    }
    const main = sourceOf('timed-spotter/TimedSpotter.tsx');
    expect(main).toContain('demoStepIndex = 0');
    expect(main).toContain('onAutoDemoStateChange?.(');
    expect(main).toContain('totalSteps: demoFrames.length');
    expect(main).toContain('demoFrames.length - 1');
    expect(main).not.toContain('catalog.json');
  });
});

describe('biology-shared spotter manifest completeness', () => {
  it('lists all 5 bot-04 cards with author, license, deed and Wikimedia source', () => {
    const slides = getSlidesForLab(LAB_ID);
    expect(slides).toHaveLength(5);
    expect(slides.map((entry) => entry.id)).toEqual([...BOT_04_IDS]);
    expect(slides.map((entry) => entry.id)).toEqual(SPOTTER_SLIDE_ORDER);

    for (const entry of slides) {
      expect(entry.apparatusId).toBe('app-timed-spotter');
      expect(entry.labId).toBe(LAB_ID);
      expect(entry.file).toBe(entry.id + '.webp');
      expect(entry.author.trim().length).toBeGreaterThan(2);
      expect(entry.author.toLowerCase()).not.toContain('unknown');
      expect(Object.keys(SLIDE_LICENSE_DEEDS)).toContain(entry.license);
      expect(entry.licenseUrl).toBe(SLIDE_LICENSE_DEEDS[entry.license]);
      expect(entry.licenseUrl.startsWith('https://creativecommons.org/')).toBe(true);
      expect(entry.sourceUrl.startsWith('https://commons.wikimedia.org/wiki/File:')).toBe(true);
      expect(entry.wikimediaFile.length).toBeGreaterThan(3);
      expect(entry.wikimediaFile).toBe(decodeWikimediaFile(entry.sourceUrl));
      expect(entry.title.length).toBeGreaterThan(3);
      expect(entry.species.length).toBeGreaterThan(2);
      expect(typeof entry.loadImage).toBe('function');

      const info = getSpotterInfo(entry.id);
      expect(info, entry.id).not.toBeNull();
      expect(info?.slideId).toBe(entry.id);
      expect(info?.optionLabel.length).toBeGreaterThan(2);
      expect(info?.species.length).toBeGreaterThan(2);
      expect(info?.group.length).toBeGreaterThan(4);
      expect(info?.characters.length).toBeGreaterThanOrEqual(2);
      expect(info?.note.length).toBeGreaterThan(10);
    }

    expect(Object.keys(SPOTTER_INFO).sort()).toEqual(
      [...BOT_04_IDS, ...ZOO_03_IDS, ...BOT_05_IDS].sort(),
    );
    const lichen = getSpotterInfo('spotter-lichen-parmelia');
    expect(lichen).not.toBeNull();
    expect(lichen?.slideId).toBe('spotter-lichen-parmelia');
    expect(lichen?.optionLabel).toBe('Lichen (Parmelia)');
    expect(lichen?.species).toBe('Parmelia barrenoae (foliose lichen)');
    expect(lichen?.group).toContain('symbiosis');
    expect(lichen?.characters).toHaveLength(3);
    expect(lichen?.significance).toContain('pollution indicator');
    expect(lichen?.adaptation).toBeUndefined();
    expect(lichen?.importance).toBeUndefined();
    expect(lichen?.note.length).toBeGreaterThan(10);
    expect(getSpotterInfo('nope')).toBeNull();
    expect(getSpotterInfo(null)).toBeNull();
    expect(getSpotterInfo(undefined)).toBeNull();
    expect(getSlidesForLab('bot-05-ecology-biotech-spotters')).toHaveLength(6);
  });

  it('lazy-loads the micrographs through biology-shared without external URLs', () => {
    const manifest = sourceOf('biology-shared/slideManifest.ts');
    expect(manifest).toContain("getSlidesForLab");
    expect(manifest).toContain('loadImage: () => import(');
    expect(manifest).not.toMatch(/<img[^>]+src=["']https?:/i);
    const engine = sourceOf('timed-spotter/engine.ts');
    expect(engine).toContain("from '@/apparatus/biology-shared'");
    expect(engine).toContain('getSlidesForLab(labId)');
  });
});

describe('static design and hygiene audits for the timed-spotter module', () => {
  it('scans every new source file', () => {
    const timedSpotterFiles = Object.keys(SOURCE_FILES).filter((path) =>
      path.includes('timed-spotter/'),
    );
    expect(timedSpotterFiles.length).toBeGreaterThanOrEqual(4);
    for (const [path, content] of Object.entries(SOURCE_FILES)) {
      expect(content.length, path).toBeGreaterThan(50);
    }
  });

  it('contains zero blue-dominant hex colours, blue Tailwind utilities or #3E8E35', () => {
    const blueClass =
      /\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|accent|decoration)-(?:blue|sky|cyan|indigo|teal|slate|navy|violet|purple)(?:-\d+)?\b/;
    for (const [path, content] of Object.entries(SOURCE_FILES)) {
      const hexes = content.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of hexes) {
        expect(isBlueDominantHex(hex), path + ' -> ' + hex).toBe(false);
      }
      expect(blueClass.test(content), path).toBe(false);
      expect(content.toLowerCase().includes('#3e8e35'), path).toBe(false);
    }
  });

  it('contains zero Malayalam Unicode, unseeded random calls and external img URLs', () => {
    const unseededRandomCall = 'Math.' + 'random(';
    const shortcutComment = new RegExp('short' + 'cut\\s*:');
    for (const [path, content] of Object.entries(SOURCE_FILES)) {
      expect(/[\u0D00-\u0D7F]/.test(content), path).toBe(false);
      expect(content.includes(unseededRandomCall), path).toBe(false);
      expect(shortcutComment.test(content), path).toBe(false);
      expect(/<img[^>]+src=["']https?:/i.test(content), path).toBe(false);
      expect(/src=\{?["']https?:/i.test(content), path).toBe(false);
    }
  });

  it('uses the botany subject accent tokens and keeps the engine DOM-free', () => {
    const main = sourceOf('timed-spotter/TimedSpotter.tsx');
    const card = sourceOf('timed-spotter/SpotterCard.tsx');
    expect(main).toContain('tone="subject"');
    expect(card).toContain('text-subject-text');
    expect(main).not.toContain('fill="#1A1412"');
    expect(card).not.toContain('fill="#1A1412"');
    const engine = sourceOf('timed-spotter/engine.ts');
    expect(engine).not.toContain('document.');
    expect(engine).not.toContain('window.');
    expect(engine).not.toContain('Math.random');
    expect(engine).toContain('mulberry32(');
    expect(engine).toContain('gradeAttempt(');
  });

  it('wires the timer chip, sizzle warning and records the observation events', () => {
    const main = sourceOf('timed-spotter/TimedSpotter.tsx');
    expect(main).toContain("playSfx('sizzle-warn')");
    expect(main).toContain('shouldPlaySizzleWarn(');
    expect(main).toContain("playSfx('coconut-bonk')");
    expect(main).toContain('TIMER_PHASE_CLASSES[phase]');
    expect(main).toContain('role="timer"');
    expect(main).toContain('practiceRubricFor(labId)');
    expect(main).toContain('onRecordReading(record)');
    expect(main).toContain('id="spotter-notebook"');
  });
});
