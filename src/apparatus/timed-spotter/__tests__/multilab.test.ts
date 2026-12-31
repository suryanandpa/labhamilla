import { describe, expect, it } from 'vitest';
import botanyCatalog from '@data/syllabus/botany/catalog.json';
import zoologyCatalog from '@data/syllabus/zoology/catalog.json';
import syllabusIndex from '@/data/syllabusIndex.data.json';
import { getSlideById, getSlidesForLab } from '@/apparatus/biology-shared';
import {
  BOT_05_LAB_CONFIG,
  BOT_05_SLIDE_ORDER,
  SPOTTER_INFO,
  SPOTTER_LAB_CONFIG,
  SPOTTER_PRACTICE_RUBRIC,
  SPOTTER_PRACTICE_RUBRIC_NOTE,
  SPOTTER_SLIDE_ORDER,
  ZOO_03_LAB_CONFIG,
  ZOO_03_SLIDE_ORDER,
  buildSpotterDeck,
  evaluateSpotterObservation,
  getSpotterInfo,
  getSpotterLab,
  getSpotterSlideIds,
  gradeSpotterAttempt,
  practiceRubricFor,
  practiceRubricNoteFor,
  redactSlideForExam,
  seededChoiceRng,
  seededSpotterRng,
  timerPhase,
  validatorsFor,
  type SpotterGradeInput,
} from '@/apparatus/timed-spotter/engine';
import {
  BOT_05_COACH_STEPS,
  BOT_05_DEMO_FRAMES,
  SPOTTER_COACH_STEPS,
  SPOTTER_DEMO_FRAMES,
  ZOO_03_COACH_STEPS,
  ZOO_03_DEMO_FRAMES,
  coachStepsFor,
  demoFramesFor,
  type SpotterDemoFrame,
} from '@/apparatus/timed-spotter/spotterCoachSteps';
import { resolveCoachCopy } from '@/components/mascot/coachEngine';

const BOT_04 = 'bot-04-plant-spotters';
const ZOO_03 = 'zoo-03-specimen-spotters';
const BOT_05 = 'bot-05-ecology-biotech-spotters';
const ALL_LABS = [BOT_04, ZOO_03, BOT_05] as const;
const RUBRIC_IDS = [
  'practice-spotter-identify',
  'practice-spotter-characters',
  'practice-spotter-group',
  'practice-spotter-time',
];

const MALAYALAM = /[\u0D00-\u0D7F]/;

const BOT_04_IDS = [
  'spotter-oscillatoria',
  'spotter-rhizopus',
  'spotter-spirogyra',
  'spotter-agaricus',
  'spotter-pinus-cones',
];

type CatalogLab = {
  id: string;
  status: string;
  marks: number | null;
  apparatusId: string | null;
  imperfectionsSupported: string[];
  observationSchema: Array<{ key: string; label: string }>;
};
type Catalog = {
  rubric: {
    totalMarks: number;
    recordMarks: number | null;
    vivaMarks: number | null;
    preGateMarks: number | null;
    internalSplitStatus?: string;
    criteria: Array<{ id: string; marks: number | null; verified: boolean }>;
  };
  labs: CatalogLab[];
};

describe('multilab spotter decks are deterministic and lab-scoped', () => {
  it('builds the same deck twice for every seed and lab, and differs across seeds', () => {
    for (const labId of [ZOO_03, BOT_05]) {
      const ids = getSpotterSlideIds(labId);
      const signatures = new Set<string>();
      for (let seed = 1; seed <= 40; seed += 1) {
        const a = buildSpotterDeck(seed, labId);
        const b = buildSpotterDeck(seed, labId);
        expect(b, labId + ' seed ' + seed).toEqual(a);
        expect(a.map((station) => station.slideId).sort()).toEqual([...ids].sort());
        expect(a.map((station) => station.position)).toEqual(ids.map((_, index) => index));
        expect(a).toHaveLength(labId === ZOO_03 ? 8 : 6);
        for (const station of a) {
          expect([...station.optionIds].sort()).toEqual([...ids].sort());
          expect(station.optionIds).toHaveLength(ids.length);
          expect(station.optionIds).toContain(station.slideId);
          expect(station.correctOptionId).toBe(station.slideId);
        }
        signatures.add(a.map((station) => station.slideId).join('>'));
      }
      expect(signatures.size).toBeGreaterThan(1);
    }
  });

  it('keeps option sets strictly lab-scoped (no plant names on zoo-03, no animal genera on botany cards)', () => {
    const labelsFor = (labId: string): string[] =>
      getSpotterSlideIds(labId).map((id) => getSpotterInfo(id)?.optionLabel ?? '');
    const bot04Labels = labelsFor(BOT_04);
    const zoo03Labels = labelsFor(ZOO_03);
    const bot05Labels = labelsFor(BOT_05);

    expect(zoo03Labels).toHaveLength(8);
    expect(bot05Labels).toHaveLength(6);
    expect(bot04Labels).toHaveLength(5);

    const zooSet = new Set(zoo03Labels);
    for (const label of [...bot04Labels, ...bot05Labels]) {
      expect(zooSet.has(label), label).toBe(false);
    }
    const plantSet = new Set([...bot04Labels, ...bot05Labels]);
    for (const label of zoo03Labels) {
      expect(plantSet.has(label), label).toBe(false);
    }

    // No botany card id ever appears on a zoo-03 station and vice versa.
    const botAnyIds = new Set([...getSpotterSlideIds(BOT_04), ...getSpotterSlideIds(BOT_05)]);
    for (const seed of [0, 1, 42, 2026]) {
      for (const station of buildSpotterDeck(seed, ZOO_03)) {
        for (const optionId of station.optionIds) {
          expect(botAnyIds.has(optionId), optionId).toBe(false);
        }
      }
      for (const station of buildSpotterDeck(seed, BOT_05)) {
        for (const optionId of station.optionIds) {
          expect(ZOO_03_SLIDE_ORDER.includes(optionId), optionId).toBe(false);
        }
      }
    }

    expect(getSpotterSlideIds(ZOO_03)).toEqual([...ZOO_03_SLIDE_ORDER]);
    expect(getSpotterSlideIds(BOT_05)).toEqual([...BOT_05_SLIDE_ORDER]);
    expect(getSpotterSlideIds(BOT_04)).toEqual([...SPOTTER_SLIDE_ORDER]);
    expect(getSpotterSlideIds('unknown-lab')).toEqual([...SPOTTER_SLIDE_ORDER]);
  });

  it('wires distinct per-lab salts while keeping the bot-04 streams unchanged', () => {
    const stream = (fn: (lab: string) => () => number) => (lab: string) => {
      const rng = fn(lab);
      return [rng(), rng(), rng(), rng()];
    };
    const deckStream = stream((lab) => seededSpotterRng(2026, lab));
    const choiceStream = stream((lab) => seededChoiceRng(2026, 1, lab));

    // Determinism holds per lab.
    for (const lab of ALL_LABS) {
      expect(deckStream(lab)).toEqual(deckStream(lab));
      expect(choiceStream(lab)).toEqual(choiceStream(lab));
    }
    // Bot-04 defaults are byte-identical to the pre-task single-argument calls.
    const legacyDeck = seededSpotterRng(2026);
    const legacySeq = [legacyDeck(), legacyDeck(), legacyDeck(), legacyDeck()];
    expect(deckStream(BOT_04)).toEqual(legacySeq);
    const legacyChoice = seededChoiceRng(2026, 1);
    expect(choiceStream(BOT_04)).toEqual([
      legacyChoice(),
      legacyChoice(),
      legacyChoice(),
      legacyChoice(),
    ]);

    // Distinct salts: the same seed gives a different stream in every lab.
    expect(deckStream(BOT_04)).not.toEqual(deckStream(ZOO_03));
    expect(deckStream(BOT_04)).not.toEqual(deckStream(BOT_05));
    expect(deckStream(ZOO_03)).not.toEqual(deckStream(BOT_05));
    expect(choiceStream(BOT_04)).not.toEqual(choiceStream(ZOO_03));
    expect(choiceStream(BOT_04)).not.toEqual(choiceStream(BOT_05));
    expect(choiceStream(ZOO_03)).not.toEqual(choiceStream(BOT_05));

    // Same seed → different deck signatures across the three labs.
    const signatures = new Set(
      ALL_LABS.map((lab) =>
        buildSpotterDeck(7, lab)
          .map((station) => station.slideId)
          .join('>'),
      ),
    );
    expect(signatures.size).toBe(3);
  });
});

describe('per-lab thresholds, grading and rubrics', () => {
  const zooFull: SpotterGradeInput = {
    labId: ZOO_03,
    correctIdentifications: 5,
    answeredStations: 8,
    timedOutStations: 0,
    characterNotes: 3,
    groupNotes: 3,
    importanceNotes: 3,
    savedObservations: 2,
    submitted: true,
    totalStations: 8,
  };
  const bot05Full: SpotterGradeInput = {
    labId: BOT_05,
    correctIdentifications: 4,
    answeredStations: 6,
    timedOutStations: 0,
    characterNotes: 3,
    groupNotes: 3,
    savedObservations: 2,
    submitted: true,
    totalStations: 6,
  };

  it('awards 4/4 for zoo-03 with 5 of 8 identifications + adaptation and importance counts', () => {
    const result = gradeSpotterAttempt(zooFull);
    expect(result.breakdown.earnedTotal).toBe(4);
    expect(result.breakdown.maxTotal).toBe(4);
    expect(result.breakdown.percentage).toBe(100);
    expect(Number.isFinite(result.breakdown.percentage)).toBe(true);
    expect(result.breakdown.items.map((item) => item.id)).toEqual(RUBRIC_IDS);
    expect(result.notes).toContain('practice_readiness_only');
    expect(result.readinessLabel).toContain('Practice ready');

    const fourOfEight = gradeSpotterAttempt({ ...zooFull, correctIdentifications: 4 });
    const identify = fourOfEight.breakdown.items.find(
      (item) => item.id === 'practice-spotter-identify',
    );
    expect(identify?.earned).toBe(0);
    expect(identify?.feedback).toContain('5 are needed');
    expect(fourOfEight.breakdown.earnedTotal).toBe(3);

    const noImportance = gradeSpotterAttempt({ ...zooFull, importanceNotes: 0 });
    expect(
      noImportance.breakdown.items.find((item) => item.id === 'practice-spotter-group')?.earned,
    ).toBe(0);
    expect(noImportance.breakdown.earnedTotal).toBe(3);

    const noAdaptation = gradeSpotterAttempt({ ...zooFull, groupNotes: 2 });
    expect(
      noAdaptation.breakdown.items.find((item) => item.id === 'practice-spotter-group')?.earned,
    ).toBe(0);

    const twoChars = gradeSpotterAttempt({ ...zooFull, characterNotes: 2 });
    expect(
      twoChars.breakdown.items.find((item) => item.id === 'practice-spotter-characters')?.earned,
    ).toBe(0);
  });

  it('awards 4/4 for bot-05 at 4 of 6 and fails the identify checkpoint at 3 of 6', () => {
    const pass = gradeSpotterAttempt(bot05Full);
    expect(pass.breakdown.earnedTotal).toBe(4);
    expect(pass.breakdown.maxTotal).toBe(4);
    expect(pass.breakdown.percentage).toBe(100);

    const threeOfSix = gradeSpotterAttempt({ ...bot05Full, correctIdentifications: 3 });
    const identify = threeOfSix.breakdown.items.find(
      (item) => item.id === 'practice-spotter-identify',
    );
    expect(identify?.earned).toBe(0);
    expect(identify?.feedback).toContain('4 are needed');
    expect(threeOfSix.breakdown.earnedTotal).toBe(3);

    const twoNotes = gradeSpotterAttempt({ ...bot05Full, groupNotes: 2 });
    expect(
      twoNotes.breakdown.items.find((item) => item.id === 'practice-spotter-group')?.earned,
    ).toBe(0);
  });

  it('clamps junk inputs for both new labs and keeps maxTotal 4 with zero NaN or 0/0', () => {
    for (const lab of [ZOO_03, BOT_05]) {
      const total = lab === ZOO_03 ? 8 : 6;
      for (const junk of [-1, Number.NaN, Number.POSITIVE_INFINITY, 999]) {
        const result = gradeSpotterAttempt({
          labId: lab,
          correctIdentifications: junk,
          answeredStations: junk,
          timedOutStations: 0,
          characterNotes: junk,
          groupNotes: junk,
          importanceNotes: junk,
          savedObservations: junk,
          submitted: true,
          totalStations: total,
        });
        expect(Number.isFinite(result.breakdown.percentage)).toBe(true);
        expect(result.breakdown.percentage).toBeGreaterThanOrEqual(0);
        expect(result.breakdown.percentage).toBeLessThanOrEqual(100);
        expect(result.breakdown.maxTotal).toBe(4);
        const serialized = JSON.stringify(result);
        expect(serialized).not.toContain('NaN');
        expect(serialized).not.toContain('0/0');
        expect(result.breakdown.earnedTotal).toBe(junk === 999 ? 4 : 0);
      }

      // A junk timeout count clamps to the deck size and fails only the timer checkpoint.
      const timedOutJunk = gradeSpotterAttempt({
        labId: lab,
        correctIdentifications: 999,
        answeredStations: 999,
        timedOutStations: 999,
        characterNotes: 999,
        groupNotes: 999,
        importanceNotes: 999,
        savedObservations: 999,
        submitted: true,
        totalStations: total,
      });
      expect(timedOutJunk.breakdown.maxTotal).toBe(4);
      expect(timedOutJunk.breakdown.earnedTotal).toBe(3);
      expect(
        timedOutJunk.breakdown.items.find((item) => item.id === 'practice-spotter-time')?.earned,
      ).toBe(0);
      expect(Number.isFinite(timedOutJunk.breakdown.percentage)).toBe(true);
    }
  });

  it('defines three lab rubrics with stable ids, Practice: labels and honest notes', () => {
    for (const lab of ALL_LABS) {
      const rubric = practiceRubricFor(lab);
      expect(rubric, lab).toHaveLength(4);
      expect(rubric.map((item) => item.id)).toEqual(RUBRIC_IDS);
      for (const item of rubric) {
        expect(item.label.startsWith('Practice:')).toBe(true);
        expect(item.maxMarks).toBe(1);
      }
      const note = practiceRubricNoteFor(lab);
      expect(note).toContain('Not DHSE marks');
      expect(note).toContain('pending');
    }
    expect(practiceRubricFor(BOT_04)).toBe(SPOTTER_PRACTICE_RUBRIC);
    expect(practiceRubricNoteFor(BOT_04)).toBe(SPOTTER_PRACTICE_RUBRIC_NOTE);
    expect(practiceRubricFor('unknown-lab')).toBe(SPOTTER_PRACTICE_RUBRIC);

    const zooRubric = practiceRubricFor(ZOO_03);
    expect(zooRubric[0].label).toBe('Practice: at least 5 of 8 identifications correct');
    expect(zooRubric[2].label).toBe(
      'Practice: adaptation and economic importance recorded for at least 3 spots',
    );
    const bot05Rubric = practiceRubricFor(BOT_05);
    expect(bot05Rubric[0].label).toBe('Practice: at least 4 of 6 identifications correct');
    expect(bot05Rubric[2].label).toBe(
      'Practice: ecological / biotechnological significance recorded for at least 3 spots',
    );
    expect(practiceRubricNoteFor(ZOO_03)).toContain('Zoology');
    expect(practiceRubricNoteFor(BOT_05)).toContain('Botany');
  });

  it('redacts zoo-03 and bot-05 manifest rows during Exam Test while keeping attribution', () => {
    for (const id of ['specimen-cockroach', 'spotter-cuscuta']) {
      const entry = getSlideById(id);
      expect(entry, id).toBeDefined();
      if (!entry) continue;
      const hidden = redactSlideForExam(entry, { hideSpecimen: true, position: 3 });
      expect(hidden.label).toBe('Spotter 3');
      expect(hidden.title).toBeNull();
      expect(hidden.species).toBeNull();
      expect(hidden.magnification).toBeNull();
      expect(hidden.usage).toBeNull();
      expect(hidden.wikimediaFile).toBeNull();
      expect(hidden.sourceUrl).toBeNull();
      expect(hidden.author).toBe(entry.author);
      expect(hidden.license).toBe(entry.license);
      expect(hidden.licenseUrl).toBe(entry.licenseUrl);
      const serialized = JSON.stringify(hidden);
      expect(serialized).not.toContain(entry.species);
      expect(serialized).not.toContain(entry.wikimediaFile);
      expect(serialized).not.toContain(entry.sourceUrl);
    }
  });
});

describe('per-lab observation validators', () => {
  it('validates zoo-03 identification, adaptation and importance with the lab keyword sets', () => {
    const zoo = validatorsFor(ZOO_03);
    expect(zoo.identification('Cockroach (Periplaneta)')).toBe(true);
    expect(zoo.identification('Spirogyra')).toBe(false);
    expect(zoo.secondary('Suckers anchor it inside the host')).toBe(true);
    expect(zoo.secondary('ok')).toBe(false);
    expect(zoo.importance('Edible prawn — a fishery resource')).toBe(true);
    expect(zoo.importance('banana')).toBe(false);
    expect(zoo.importance('ok')).toBe(false);
    expect(zoo.importance('')).toBe(false);
  });

  it('validates bot-05 identification and significance with the lab keyword sets', () => {
    const bot = validatorsFor(BOT_05);
    expect(bot.identification('Bt cotton')).toBe(true);
    expect(bot.identification('Cuscuta')).toBe(true);
    expect(bot.identification('Agaricus')).toBe(false);
    expect(bot.identification('Spirogyra')).toBe(false);
    expect(bot.secondary('Pollution indicator — lichens vanish as SO2 rises')).toBe(true);
    expect(bot.secondary('Crop pest — total stem parasite')).toBe(true);
    expect(bot.secondary('ok')).toBe(false);
    expect(bot.secondary('blurry picture')).toBe(false);
    expect(bot.importance('anything at all')).toBe(false);
  });

  it('accepts a complete observation row for every zoo-03 and bot-05 card', () => {
    for (const slideId of ZOO_03_SLIDE_ORDER) {
      const info = SPOTTER_INFO[slideId];
      const result = evaluateSpotterObservation(ZOO_03, {
        spotter: info.species,
        characters: info.characters[0],
        adaptation: info.adaptation ?? '',
        importance: info.importance ?? '',
      });
      expect(result, slideId).toEqual({ ok: true, issues: {} });
    }
    for (const slideId of BOT_05_SLIDE_ORDER) {
      const info = SPOTTER_INFO[slideId];
      const result = evaluateSpotterObservation(BOT_05, {
        spotter: info.species,
        characters: info.characters[0],
        significance: info.significance ?? '',
      });
      expect(result, slideId).toEqual({ ok: true, issues: {} });
    }
  });

  it('flags every missing or junk field and never throws', () => {
    const zooEmpty = evaluateSpotterObservation(ZOO_03, {});
    expect(zooEmpty.ok).toBe(false);
    expect(Object.keys(zooEmpty.issues).sort()).toEqual([
      'adaptation',
      'characters',
      'importance',
      'spotter',
    ]);
    expect(zooEmpty.issues.importance).toBe('Economic / ecological importance is required.');

    const zooBad = evaluateSpotterObservation(ZOO_03, {
      spotter: 'banana',
      characters: 'blurry',
      adaptation: 'ok',
      importance: 'yes',
    });
    expect(zooBad.ok).toBe(false);
    expect(Object.keys(zooBad.issues).sort()).toEqual([
      'adaptation',
      'characters',
      'importance',
      'spotter',
    ]);
    expect(zooBad.issues.spotter).toBe('Pick one of the spotter identifications.');
    expect(
      evaluateSpotterObservation(ZOO_03, { characters: 'two blurry' }).issues.characters,
    ).toBe('Mention a recognised diagnostic character.');

    const botEmpty = evaluateSpotterObservation(BOT_05, {});
    expect(Object.keys(botEmpty.issues).sort()).toEqual(['characters', 'significance', 'spotter']);
    const botBad = evaluateSpotterObservation(BOT_05, {
      spotter: 'banana',
      characters: 'blurry',
      significance: 'ok',
    });
    expect(Object.keys(botBad.issues).sort()).toEqual(['characters', 'significance', 'spotter']);

    expect(() =>
      evaluateSpotterObservation(ZOO_03, {
        spotter: Number.NaN,
        characters: Number.POSITIVE_INFINITY,
        adaptation: '',
      }),
    ).not.toThrow();
    expect(() => evaluateSpotterObservation('unknown-lab', {})).not.toThrow();
  });
});

describe('lab configs, catalogs and info completeness', () => {
  it('keeps the bot-04 config identical and adds zoo-03 + bot-05 configs', () => {
    expect(getSpotterLab(BOT_04)).toBe(SPOTTER_LAB_CONFIG);
    expect(getSpotterLab('unknown-lab')).toBe(SPOTTER_LAB_CONFIG);
    expect(getSpotterLab(ZOO_03)).toBe(ZOO_03_LAB_CONFIG);
    expect(getSpotterLab(BOT_05)).toBe(BOT_05_LAB_CONFIG);

    expect(ZOO_03_LAB_CONFIG.subject).toBe('zoology');
    expect(ZOO_03_LAB_CONFIG.taskTitle).toBe('Identify animal spotters against the clock');
    expect(ZOO_03_LAB_CONFIG.hints).toHaveLength(8);
    expect(ZOO_03_LAB_CONFIG.referenceNotes).toHaveLength(8);
    expect(ZOO_03_LAB_CONFIG.idThreshold).toBe(5);
    expect(ZOO_03_LAB_CONFIG.notesThreshold).toBe(3);

    expect(BOT_05_LAB_CONFIG.subject).toBe('botany');
    expect(BOT_05_LAB_CONFIG.taskTitle).toBe(
      'Identify ecology & biotech spotters against the clock',
    );
    expect(BOT_05_LAB_CONFIG.hints).toHaveLength(6);
    expect(BOT_05_LAB_CONFIG.referenceNotes).toHaveLength(6);
    expect(BOT_05_LAB_CONFIG.idThreshold).toBe(4);
    expect(BOT_05_LAB_CONFIG.notesThreshold).toBe(3);

    expect(SPOTTER_LAB_CONFIG.subject).toBe('botany');
    expect(SPOTTER_LAB_CONFIG.idThreshold).toBe(3);
    expect(SPOTTER_LAB_CONFIG.notesThreshold).toBe(2);
  });

  it('keeps bot-04 spotter info byte-unchanged and completes the 19-row table', () => {
    expect(Object.keys(SPOTTER_INFO)).toHaveLength(19);
    const bot04Snapshot: Record<string, { optionLabel: string; species: string; note: string }> = {
      'spotter-oscillatoria': {
        optionLabel: 'Oscillatoria',
        species: 'Oscillatoria sp.',
        note: 'Oscillatoria: an unbranched filamentous cyanobacterium with trichomes and hormogonia.',
      },
      'spotter-rhizopus': {
        optionLabel: 'Rhizopus',
        species: 'Rhizopus sp.',
        note: 'Rhizopus: the black bread mould — sporangium on an aerial sporangiophore above coenocytic hyphae.',
      },
      'spotter-spirogyra': {
        optionLabel: 'Spirogyra',
        species: 'Spirogyra sp.',
        note: 'Spirogyra: an unbranched green filament with a spiral ribbon-like chloroplast and pyrenoids.',
      },
      'spotter-agaricus': {
        optionLabel: 'Agaricus',
        species: 'Agaricus campestris',
        note: 'Agaricus: a basidiomycete mushroom with cap, gills, stipe and annulus.',
      },
      'spotter-pinus-cones': {
        optionLabel: 'Pinus',
        species: 'Pinus sp.',
        note: 'Pinus: male cones in clusters and a woody female cone carrying naked seeds on its scales.',
      },
    };
    for (const id of BOT_04_IDS) {
      const info = SPOTTER_INFO[id];
      expect(info, id).toBeDefined();
      expect(info.optionLabel).toBe(bot04Snapshot[id].optionLabel);
      expect(info.species).toBe(bot04Snapshot[id].species);
      expect(info.note).toBe(bot04Snapshot[id].note);
      expect(info.adaptation).toBeUndefined();
      expect(info.importance).toBeUndefined();
      expect(info.significance).toBeUndefined();
    }

    for (const id of ZOO_03_SLIDE_ORDER) {
      const info = getSpotterInfo(id);
      expect(info, id).not.toBeNull();
      expect(info?.adaptation?.length ?? 0, id).toBeGreaterThan(20);
      expect(info?.importance?.length ?? 0, id).toBeGreaterThan(20);
      expect(info?.significance, id).toBeUndefined();
      expect(info?.characters.length ?? 0, id).toBeGreaterThanOrEqual(2);
    }
    for (const id of BOT_05_SLIDE_ORDER) {
      const info = getSpotterInfo(id);
      expect(info, id).not.toBeNull();
      expect(info?.significance?.length ?? 0, id).toBeGreaterThan(20);
      expect(info?.adaptation, id).toBeUndefined();
      expect(info?.importance, id).toBeUndefined();
      expect(info?.characters.length ?? 0, id).toBeGreaterThanOrEqual(2);
    }
    expect(ZOO_03_SLIDE_ORDER).toHaveLength(8);
    expect(BOT_05_SLIDE_ORDER).toHaveLength(6);
    expect(getSlidesForLab(ZOO_03).map((entry) => entry.id).sort()).toEqual(
      [...ZOO_03_SLIDE_ORDER].sort(),
    );
    expect(getSlidesForLab(BOT_05).map((entry) => entry.id).sort()).toEqual(
      [...BOT_05_SLIDE_ORDER].sort(),
    );
  });

  it('parity: zoo-03, zoo-04 and bot-05 are live with marks null and honest rubrics', () => {
    const zoology = zoologyCatalog as unknown as Catalog;
    const botany = botanyCatalog as unknown as Catalog;
    const index = syllabusIndex as { subjects: Array<{ subject: string; labCount: number }>; labs: Array<{ id: string; status: string }> };

    const zoo03 = zoology.labs.find((lab) => lab.id === ZOO_03);
    const zoo04 = zoology.labs.find((lab) => lab.id === 'zoo-04-histology-models');
    const bot05 = botany.labs.find((lab) => lab.id === BOT_05);

    expect(zoo03?.status).toBe('live');
    expect(zoo03?.marks).toBeNull();
    expect(zoo03?.apparatusId).toBe('app-timed-spotter');
    expect(zoo03?.imperfectionsSupported).toEqual([]);
    expect(zoo04?.status).toBe('live');
    expect(zoo04?.marks).toBeNull();
    expect(zoo04?.apparatusId).toBe('app-virtual-microscope');
    expect(zoo04?.imperfectionsSupported).toEqual(['parallaxOffset']);
    expect(bot05?.status).toBe('live');
    expect(bot05?.marks).toBeNull();
    expect(bot05?.apparatusId).toBe('app-timed-spotter');
    expect(bot05?.imperfectionsSupported).toEqual([]);

    // Observation schema keys + labels match the engine configs in order.
    expect(zoo03?.observationSchema.map((field) => field.key)).toEqual([
      'spotter',
      'characters',
      'adaptation',
      'importance',
    ]);
    expect(getSpotterLab(ZOO_03).fields.map((field) => field.key)).toEqual(
      zoo03?.observationSchema.map((field) => field.key),
    );
    expect(getSpotterLab(ZOO_03).fields.map((field) => field.label)).toEqual(
      zoo03?.observationSchema.map((field) => field.label),
    );
    expect(bot05?.observationSchema.map((field) => field.key)).toEqual([
      'spotter',
      'characters',
      'significance',
    ]);
    expect(getSpotterLab(BOT_05).fields.map((field) => field.key)).toEqual(
      bot05?.observationSchema.map((field) => field.key),
    );
    expect(getSpotterLab(BOT_05).fields.map((field) => field.label)).toEqual(
      bot05?.observationSchema.map((field) => field.label),
    );
    expect(getSpotterLab(BOT_04).fields.map((field) => field.key)).toEqual([
      'spotter',
      'characters',
      'group',
    ]);

    // Rubric blocks untouched: total 20, every sub-mark null, pending circular verification.
    for (const catalog of [zoology, botany]) {
      expect(catalog.rubric.totalMarks).toBe(20);
      expect(catalog.rubric.recordMarks).toBeNull();
      expect(catalog.rubric.vivaMarks).toBeNull();
      expect(catalog.rubric.preGateMarks).toBeNull();
      expect(catalog.rubric.internalSplitStatus).toBe('pending_official_circular_verification');
      for (const criterion of catalog.rubric.criteria) {
        if (criterion.id === 'total') expect(criterion.marks).toBe(20);
        else expect(criterion.marks).toBeNull();
      }
    }

    for (const id of [ZOO_03, 'zoo-04-histology-models', BOT_05]) {
      expect(index.labs.find((row) => row.id === id)?.status, id).toBe('live');
    }
    // labCount counts catalog labs, not live labs.
    expect(index.subjects.find((row) => row.subject === 'botany')?.labCount).toBe(10);
    expect(index.subjects.find((row) => row.subject === 'zoology')?.labCount).toBe(4);
  });
});

describe('per-lab coach scripts and Watch How frames', () => {
  it('defines 6 zoo-03 + 6 bot-05 coach steps with valid targets and three-tier copy', () => {
    expect(coachStepsFor(BOT_04)).toBe(SPOTTER_COACH_STEPS);
    expect(coachStepsFor('unknown-lab')).toBe(SPOTTER_COACH_STEPS);
    expect(coachStepsFor(ZOO_03)).toBe(ZOO_03_COACH_STEPS);
    expect(coachStepsFor(BOT_05)).toBe(BOT_05_COACH_STEPS);
    expect(SPOTTER_COACH_STEPS).toHaveLength(6);
    expect(ZOO_03_COACH_STEPS).toHaveLength(6);
    expect(BOT_05_COACH_STEPS).toHaveLength(6);

    const validTargets = new Set(['spotter-card', 'spotter-options', 'spotter-notebook']);
    for (const steps of [ZOO_03_COACH_STEPS, BOT_05_COACH_STEPS]) {
      expect(steps.map((step) => step.id)).toEqual(SPOTTER_COACH_STEPS.map((step) => step.id));
      expect(steps.map((step) => step.targetId)).toEqual(
        SPOTTER_COACH_STEPS.map((step) => step.targetId),
      );
      expect(steps[4].completion).toEqual({ type: 'readings', count: 1 });
      for (const step of steps) {
        expect(validTargets.has(step.targetId ?? '')).toBe(true);
        for (const tier of ['classroom', 'chayakada', 'unfiltered'] as const) {
          const text = resolveCoachCopy(step.text, tier);
          expect(text.length).toBeGreaterThan(10);
          expect(/^Step\s+\d+\s*:/i.test(text)).toBe(false);
          expect(MALAYALAM.test(text)).toBe(false);
          if (step.clue) {
            const clue = resolveCoachCopy(step.clue, tier);
            expect(clue.length).toBeGreaterThan(10);
            expect(MALAYALAM.test(clue)).toBe(false);
          }
        }
      }
    }
    expect(resolveCoachCopy(ZOO_03_COACH_STEPS[3].text, 'classroom')).toContain('adaptation');
    expect(resolveCoachCopy(BOT_05_COACH_STEPS[3].text, 'classroom')).toContain('significance');
  });

  it('ships 5 Watch How frames per new spotter lab across the calm / warn / critical phases', () => {
    expect(demoFramesFor(BOT_04)).toBe(SPOTTER_DEMO_FRAMES);
    expect(demoFramesFor('unknown-lab')).toBe(SPOTTER_DEMO_FRAMES);
    expect(demoFramesFor(ZOO_03)).toBe(ZOO_03_DEMO_FRAMES);
    expect(demoFramesFor(BOT_05)).toBe(BOT_05_DEMO_FRAMES);

    const cases: Array<[string, readonly string[], readonly SpotterDemoFrame[]]> = [
      [ZOO_03, ZOO_03_SLIDE_ORDER, ZOO_03_DEMO_FRAMES],
      [BOT_05, BOT_05_SLIDE_ORDER, BOT_05_DEMO_FRAMES],
    ];
    for (const [, ids, frames] of cases) {
      expect(frames).toHaveLength(5);
      frames.forEach((frame, index) => {
        expect(frame.stepIndex).toBe(index);
        expect(ids).toContain(frame.slideId);
        expect(frame.selectedOptionId).toBe(frame.slideId);
        expect(frame.caption.length).toBeGreaterThan(10);
        expect(/^Step\s+\d+\s*:/i.test(frame.caption)).toBe(false);
        expect(MALAYALAM.test(frame.caption)).toBe(false);
      });
      expect(new Set(frames.map((frame) => frame.slideId)).size).toBe(5);
      expect(frames.map((frame) => frame.remainingSeconds)).toEqual([90, 71, 42, 24, 19]);
      expect(frames.map((frame) => timerPhase(frame.remainingSeconds))).toEqual([
        'calm',
        'calm',
        'warn',
        'warn',
        'critical',
      ]);
    }
    expect(ZOO_03_DEMO_FRAMES[0].slideId).toBe('specimen-cockroach');
    expect(ZOO_03_DEMO_FRAMES[4].slideId).toBe('specimen-ascaris');
    expect(BOT_05_DEMO_FRAMES[0].slideId).toBe('spotter-lichen-parmelia');
    expect(BOT_05_DEMO_FRAMES[4].slideId).toBe('spotter-bioreactor');
  });

  it('carries zero Malayalam across every new lab config, hint, note and coach string', () => {
    const payload = JSON.stringify({
      zoo: ZOO_03_LAB_CONFIG,
      bot05: BOT_05_LAB_CONFIG,
      zooSteps: ZOO_03_COACH_STEPS,
      bot05Steps: BOT_05_COACH_STEPS,
      zooFrames: ZOO_03_DEMO_FRAMES,
      bot05Frames: BOT_05_DEMO_FRAMES,
      zooInfo: ZOO_03_SLIDE_ORDER.map((id) => SPOTTER_INFO[id]),
      bot05Info: BOT_05_SLIDE_ORDER.map((id) => SPOTTER_INFO[id]),
    });
    expect(MALAYALAM.test(payload)).toBe(false);
    expect(payload.length).toBeGreaterThan(2000);
  });
});
