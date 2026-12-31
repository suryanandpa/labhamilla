import { describe, expect, it } from 'vitest';
import zoologyCatalog from '@data/syllabus/zoology/catalog.json';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import { getSlideById } from '@/apparatus/biology-shared';
import {
  BOTANY_PRACTICE_RUBRIC,
  PAN_LIMIT,
  PRACTICE_RUBRIC_NOTE,
  ZOO_04_PRACTICE_RUBRIC,
  ZOO_04_RUBRIC_NOTE,
  evaluateObservation,
  getMicroscopeLab,
  gradeMicroscopeAttempt,
  isFocusLocked,
  practiceRubricFor,
  practiceRubricNoteFor,
} from '@/apparatus/virtual-microscope/engine';
import {
  MICROSCOPE_COACH_STEPS,
  MICROSCOPE_DEMO_FRAMES,
  ZOO_04_COACH_STEPS,
  ZOO_04_DEMO_FRAMES,
  coachStepsFor,
  demoFramesFor,
} from '@/apparatus/virtual-microscope/microscopeCoachSteps';
import {
  ANATOMY_PALETTE,
  ZOO_04_ANATOMY_MODELS,
  ZOO_MODEL_HEXES,
  getAnatomyModel,
} from '@/apparatus/virtual-microscope/anatomyModelSpecs';
import { resolveCoachCopy } from '@/components/mascot/coachEngine';

const ZOO_04 = 'zoo-04-histology-models';
const MALAYALAM = /[\u0D00-\u0D7F]/;
const BLUE_CLASS =
  /\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|accent|decoration)-(?:blue|sky|cyan|indigo|teal|slate|navy|violet|purple)(?:-\d+)?\b/;

/** Raw source text of the new anatomy model modules. */
const MODEL_SOURCES = import.meta.glob(
  ['../anatomyModelSpecs.ts', '../anatomyModelArt.tsx', '../AnatomyModels.tsx'],
  { query: '?raw', import: 'default', eager: true },
) as unknown as Record<string, string>;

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

describe('zoo-04 histology lab config', () => {
  const catalog = zoologyCatalog as unknown as Catalog;
  const catalogLab = catalog.labs.find((entry) => entry.id === ZOO_04);
  const lab = getMicroscopeLab(ZOO_04);

  it('resolves the 6 histology slides with catalog-exact fields in order', () => {
    expect(lab.labId).toBe(ZOO_04);
    expect(catalogLab).toBeDefined();
    expect(lab.slides).toEqual([
      'tissue-skeletal-muscle-ts',
      'tissue-squamous-epithelium',
      'tissue-blood-smear',
      'tissue-cardiac-muscle',
      'tissue-nerve-motor-neuron',
      'tissue-areolar',
    ]);
    for (const slideId of lab.slides) {
      const entry = getSlideById(slideId);
      expect(entry, slideId).toBeDefined();
      expect(entry?.labId).toBe(ZOO_04);
      expect(entry?.apparatusId).toBe('app-virtual-microscope');
    }
    expect(lab.slides).toContain(lab.defaultSlideId);

    expect(lab.fields.map((field) => field.key)).toEqual([
      'slide_or_model',
      'tissue_organ',
      'features',
      'sketch_note',
    ]);
    expect(lab.fields.map((field) => field.key)).toEqual(
      (catalogLab?.observationSchema ?? []).map((field) => field.key),
    );
    expect(lab.fields.map((field) => field.label)).toEqual(
      (catalogLab?.observationSchema ?? []).map((field) => field.label),
    );
    expect(lab.workingObjective).toBe(40);
    expect(lab.hints).toHaveLength(6);
    expect(lab.referenceNotes).toHaveLength(7);
  });

  it('declares 6 unique hotspots that only pre-fill real fields inside the 760×560 field', () => {
    const fieldKeys = new Set(lab.fields.map((field) => field.key));
    expect(lab.hotspots).toHaveLength(6);
    const ids = new Set<string>();
    for (const hotspot of lab.hotspots) {
      expect(ids.has(hotspot.id), hotspot.id).toBe(false);
      ids.add(hotspot.id);
      expect(hotspot.x).toBeGreaterThanOrEqual(0);
      expect(hotspot.x).toBeLessThanOrEqual(760);
      expect(hotspot.y).toBeGreaterThanOrEqual(0);
      expect(hotspot.y).toBeLessThanOrEqual(560);
      expect(hotspot.fill).toBeDefined();
      expect(fieldKeys.has(hotspot.fill?.field ?? '')).toBe(true);
      expect(hotspot.fill?.field).toBe('tissue_organ');
    }
    expect(lab.hotspots.map((hotspot) => hotspot.id)).toEqual([
      'skeletal-muscle',
      'squamous-epithelium',
      'blood-smear',
      'cardiac-muscle',
      'nerve-tissue',
      'areolar-tissue',
    ]);
  });

  it('lists 6 anatomy model ids that all resolve in the model spec table', () => {
    expect(lab.models).toHaveLength(6);
    expect(lab.models).toEqual([
      'model-human-eye',
      'model-human-ear',
      'model-human-heart',
      'model-human-brain',
      'model-human-kidney',
      'model-human-skeleton',
    ]);
    for (const modelId of lab.models ?? []) {
      expect(getAnatomyModel(modelId), modelId).not.toBeNull();
    }
    // Bot labs keep no models section.
    expect(getMicroscopeLab('bot-01-mitosis-onion-root').models).toBeUndefined();
    expect(getMicroscopeLab('unknown-lab').labId).toBe('bot-01-mitosis-onion-root');
  });
});

describe('zoo-04 observation checks', () => {
  it('accepts a valid histology row and a guided model pre-fill row', () => {
    const valid = {
      slide_or_model: 'Slide 1',
      tissue_organ: 'Skeletal (striated) muscle',
      features: 'cross-striations with peripheral nuclei',
    };
    expect(evaluateObservation(ZOO_04, valid)).toEqual({ ok: true, issues: {} });
    expect(
      evaluateObservation(ZOO_04, { ...valid, sketch_note: 'drew fascicles, labelled nuclei' }),
    ).toEqual({ ok: true, issues: {} });

    for (const model of ZOO_04_ANATOMY_MODELS) {
      for (const part of model.parts) {
        const row = {
          slide_or_model: 'Model — ' + model.title,
          tissue_organ: model.title.replace('Human ', ''),
          features: part.label + ' — ' + part.function,
        };
        expect(evaluateObservation(ZOO_04, row), model.id + '/' + part.id).toEqual({
          ok: true,
          issues: {},
        });
      }
    }
  });

  it('flags each missing or invalid field and never throws', () => {
    const empty = evaluateObservation(ZOO_04, {});
    expect(empty.ok).toBe(false);
    expect(Object.keys(empty.issues).sort()).toEqual(['features', 'slide_or_model', 'tissue_organ']);
    expect(empty.issues.sketch_note).toBeUndefined();
    expect(empty.issues.slide_or_model).toBe('Slide / model number is required.');

    const bad = evaluateObservation(ZOO_04, {
      slide_or_model: 'banana',
      tissue_organ: 'banana',
      features: 'blurry',
    });
    expect(bad.ok).toBe(false);
    expect(Object.keys(bad.issues).sort()).toEqual(['features', 'slide_or_model', 'tissue_organ']);
    expect(bad.issues.features).toContain('at least 2 words');

    const valid = {
      slide_or_model: 'Slide 2',
      tissue_organ: 'Blood smear',
      features: 'biconcave red cells and stained white cells',
    };
    expect(evaluateObservation(ZOO_04, { ...valid, slide_or_model: '   ' }).issues.slide_or_model).toBeDefined();
    expect(evaluateObservation(ZOO_04, { ...valid, tissue_organ: 'unknown' }).issues.tissue_organ).toBeDefined();

    expect(() => evaluateObservation(ZOO_04, { slide_or_model: Number.NaN })).not.toThrow();
    expect(() => evaluateObservation('no-such-lab', {})).not.toThrow();
    expect(evaluateObservation('no-such-lab', {}).ok).toBe(false);
  });
});

describe('anatomy model specs and zero-blue audit', () => {
  it('defines 6 models × 5 parts with unique ids and complete label + function strings', () => {
    expect(ZOO_04_ANATOMY_MODELS).toHaveLength(6);
    const modelIds = new Set<string>();
    for (const model of ZOO_04_ANATOMY_MODELS) {
      expect(modelIds.has(model.id), model.id).toBe(false);
      modelIds.add(model.id);
      expect(model.title.length).toBeGreaterThan(3);
      expect(model.viewNote.length).toBeGreaterThan(3);
      expect(model.parts).toHaveLength(5);
      const partIds = new Set<string>();
      for (const part of model.parts) {
        expect(partIds.has(part.id), model.id + '/' + part.id).toBe(false);
        partIds.add(part.id);
        expect(part.label.length).toBeGreaterThan(2);
        expect(part.function.length).toBeGreaterThan(10);
        expect(Number.isFinite(part.x)).toBe(true);
        expect(Number.isFinite(part.y)).toBe(true);
        expect(part.x).toBeGreaterThan(0);
        expect(part.x).toBeLessThan(760);
        expect(part.y).toBeGreaterThan(0);
        expect(part.y).toBeLessThan(440);
        expect(MALAYALAM.test(part.label + part.function)).toBe(false);
      }
      expect(MALAYALAM.test(model.title + model.viewNote)).toBe(false);
      expect(getAnatomyModel(model.id)).toBe(model);
    }
    expect(getAnatomyModel('nope')).toBeNull();
    expect(getAnatomyModel(null)).toBeNull();
    expect(getAnatomyModel(undefined)).toBeNull();
    expect(getAnatomyModel('')).toBeNull();
  });

  it('keeps every anatomy hex warm and every model module free of blue utilities', () => {
    expect(ZOO_MODEL_HEXES.length).toBeGreaterThanOrEqual(10);
    expect([...ZOO_MODEL_HEXES].sort()).toEqual([...new Set(Object.values(ANATOMY_PALETTE))].sort());
    for (const hex of ZOO_MODEL_HEXES) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex), hex).toBe(false);
    }
    expect(Object.keys(MODEL_SOURCES)).toHaveLength(3);
    for (const [path, content] of Object.entries(MODEL_SOURCES)) {
      expect(content.length, path).toBeGreaterThan(500);
      const hexes = content.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of hexes) {
        expect(isBlueDominantHex(hex), path + ' -> ' + hex).toBe(false);
      }
      expect(BLUE_CLASS.test(content), path).toBe(false);
      expect(MALAYALAM.test(content), path).toBe(false);
      expect(content.includes('Math.' + 'random('), path).toBe(false);
      expect(/<img[^>]+src=["']https?:/i.test(content), path).toBe(false);
    }
  });
});

describe('zoo-04 practice rubric and catalog parity', () => {
  it('grades 4 checkpoints with the Zoology note and never invents DHSE sub-marks', () => {
    expect(ZOO_04_PRACTICE_RUBRIC).toHaveLength(4);
    expect(ZOO_04_PRACTICE_RUBRIC.map((item) => item.id)).toEqual(
      BOTANY_PRACTICE_RUBRIC.map((item) => item.id),
    );
    for (const item of ZOO_04_PRACTICE_RUBRIC) {
      expect(item.label.startsWith('Practice:')).toBe(true);
      expect(item.maxMarks).toBe(1);
    }
    expect(ZOO_04_PRACTICE_RUBRIC[0].label).toBe(
      'Practice: slide viewed at 40× or higher with focus locked',
    );
    expect(ZOO_04_RUBRIC_NOTE).toContain('Zoology');
    expect(ZOO_04_RUBRIC_NOTE).toContain('Not DHSE marks');
    expect(ZOO_04_RUBRIC_NOTE).toContain('pending');

    expect(practiceRubricFor(ZOO_04)).toBe(ZOO_04_PRACTICE_RUBRIC);
    expect(practiceRubricNoteFor(ZOO_04)).toBe(ZOO_04_RUBRIC_NOTE);
    expect(practiceRubricFor('bot-01-mitosis-onion-root')).toBe(BOTANY_PRACTICE_RUBRIC);
    expect(practiceRubricNoteFor('bot-02-dicot-monocot-anatomy')).toBe(PRACTICE_RUBRIC_NOTE);
    expect(practiceRubricNoteFor('unknown-lab')).toBe(PRACTICE_RUBRIC_NOTE);

    const full = gradeMicroscopeAttempt({
      labId: ZOO_04,
      focusLockedAtWorkingObjective: true,
      scannedAtLowPower: true,
      movedStageOrLamp: true,
      validObservationCount: 1,
      hasSketchNote: true,
      submitted: true,
    });
    expect(full.breakdown.earnedTotal).toBe(4);
    expect(full.breakdown.maxTotal).toBe(4);
    expect(full.breakdown.percentage).toBe(100);
    expect(full.breakdown.verdict).toBe('distinction');
    expect(full.notes).toContain('practice_readiness_only');
    expect(full.breakdown.items.map((item) => item.label)).toEqual(
      ZOO_04_PRACTICE_RUBRIC.map((item) => item.label),
    );

    const empty = gradeMicroscopeAttempt({
      labId: ZOO_04,
      focusLockedAtWorkingObjective: false,
      scannedAtLowPower: false,
      movedStageOrLamp: false,
      validObservationCount: 0,
      hasSketchNote: false,
      submitted: true,
    });
    expect(empty.breakdown.earnedTotal).toBe(0);
    expect(empty.breakdown.maxTotal).toBe(4);
    expect(empty.breakdown.percentage).toBe(0);
    expect(empty.breakdown.verdict).toBe('empty');
    expect(Number.isFinite(empty.breakdown.percentage)).toBe(true);
    const serialized = JSON.stringify(empty) + ZOO_04_RUBRIC_NOTE + empty.readinessLabel;
    expect(serialized).not.toContain('NaN');
    expect(serialized).not.toContain('0/0');
  });

  it('parity: zoo-04 is live, marks null, supports parallaxOffset and keeps the rubric untouched', () => {
    const catalog = zoologyCatalog as unknown as Catalog;
    const zoo04 = catalog.labs.find((entry) => entry.id === ZOO_04);
    expect(zoo04?.status).toBe('live');
    expect(zoo04?.marks).toBeNull();
    expect(zoo04?.apparatusId).toBe('app-virtual-microscope');
    expect(zoo04?.imperfectionsSupported).toContain('parallaxOffset');
    expect(zoo04?.imperfectionsSupported).toEqual(['parallaxOffset']);
    expect(catalog.rubric.totalMarks).toBe(20);
    expect(catalog.rubric.recordMarks).toBeNull();
    expect(catalog.rubric.vivaMarks).toBeNull();
    expect(catalog.rubric.preGateMarks).toBeNull();
    expect(catalog.rubric.internalSplitStatus).toBe('pending_official_circular_verification');
    for (const criterion of catalog.rubric.criteria) {
      if (criterion.id === 'total') expect(criterion.marks).toBe(20);
      else expect(criterion.marks).toBeNull();
    }
  });
});

describe('zoo-04 coach script and Watch How frames', () => {
  it('mirrors the 6 bot coach step ids and targets with focus_locked completion + not_locked copy', () => {
    expect(coachStepsFor(ZOO_04)).toBe(ZOO_04_COACH_STEPS);
    expect(coachStepsFor('bot-01-mitosis-onion-root')).toBe(MICROSCOPE_COACH_STEPS);
    expect(coachStepsFor('unknown-lab')).toBe(MICROSCOPE_COACH_STEPS);
    expect(ZOO_04_COACH_STEPS).toHaveLength(6);
    expect(ZOO_04_COACH_STEPS.map((step) => step.id)).toEqual(
      MICROSCOPE_COACH_STEPS.map((step) => step.id),
    );
    expect(ZOO_04_COACH_STEPS.map((step) => step.targetId)).toEqual(
      MICROSCOPE_COACH_STEPS.map((step) => step.targetId),
    );
    expect(ZOO_04_COACH_STEPS[2].completion).toEqual({ type: 'action', event: 'focus_locked' });
    expect(ZOO_04_COACH_STEPS[2].mistakes?.not_locked).toBeDefined();
    expect(ZOO_04_COACH_STEPS[4].completion).toEqual({ type: 'readings', count: 1 });
    for (const step of ZOO_04_COACH_STEPS) {
      for (const tier of ['classroom', 'chayakada', 'unfiltered'] as const) {
        const text = resolveCoachCopy(step.text, tier);
        expect(text.length).toBeGreaterThan(10);
        expect(/^Step\s+\d+\s*:/i.test(text)).toBe(false);
        expect(MALAYALAM.test(text)).toBe(false);
        for (const clue of step.clues ?? (step.clue ? [step.clue] : [])) {
          expect(resolveCoachCopy(clue, tier).length).toBeGreaterThan(10);
          expect(MALAYALAM.test(resolveCoachCopy(clue, tier))).toBe(false);
        }
        const notLocked = step.mistakes?.not_locked;
        if (notLocked) {
          expect(resolveCoachCopy(notLocked, tier).length).toBeGreaterThan(10);
          expect(MALAYALAM.test(resolveCoachCopy(notLocked, tier))).toBe(false);
        }
      }
    }
  });

  it('ships 6 Watch How frames from a 10× scan to a 100× finish with histology captions', () => {
    expect(demoFramesFor(ZOO_04)).toBe(ZOO_04_DEMO_FRAMES);
    expect(demoFramesFor('bot-01-mitosis-onion-root')).toBe(MICROSCOPE_DEMO_FRAMES);
    expect(demoFramesFor('unknown-lab')).toBe(MICROSCOPE_DEMO_FRAMES);
    expect(ZOO_04_DEMO_FRAMES).toHaveLength(6);
    ZOO_04_DEMO_FRAMES.forEach((frame, index) => {
      expect(frame.stepIndex).toBe(index);
      expect(frame.caption.length).toBeGreaterThan(10);
      expect(/^Step\s+\d+\s*:/i.test(frame.caption)).toBe(false);
      expect(MALAYALAM.test(frame.caption)).toBe(false);
      expect(Math.abs(frame.panX)).toBeLessThanOrEqual(PAN_LIMIT);
      expect(Math.abs(frame.panY)).toBeLessThanOrEqual(PAN_LIMIT);
    });
    expect(ZOO_04_DEMO_FRAMES[0].objective).toBe(10);
    expect(ZOO_04_DEMO_FRAMES[5].objective).toBe(100);
    expect(isFocusLocked(ZOO_04_DEMO_FRAMES[3])).toBe(true);
    expect(ZOO_04_DEMO_FRAMES[5].objective).toBeGreaterThan(ZOO_04_DEMO_FRAMES[0].objective);
    expect(ZOO_04_DEMO_FRAMES[1].panX).toBe(22);
    expect(ZOO_04_DEMO_FRAMES[1].panY).toBe(-12);
    expect(ZOO_04_DEMO_FRAMES[4].panX).toBe(-8);
    expect(ZOO_04_DEMO_FRAMES[4].panY).toBe(6);
  });
});
