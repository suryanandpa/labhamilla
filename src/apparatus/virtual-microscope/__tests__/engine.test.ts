import { describe, expect, it } from 'vitest';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import botanyCatalog from '@data/syllabus/botany/catalog.json';
import {
  SLIDE_LICENSE_DEEDS,
  SLIDE_MANIFEST,
  decodeWikimediaFile,
  getSlideById,
  getSlidesForApparatus,
  getSlidesForLab,
} from '@/apparatus/biology-shared';
import {
  BOTANY_PRACTICE_RUBRIC,
  BRIGHTNESS_IDEAL,
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  COARSE_IDEAL,
  COARSE_MAX,
  COARSE_MIN,
  FINE_IDEAL,
  FINE_MAX,
  FINE_MIN,
  MICROSCOPE_LABS,
  MICROSCOPE_OBJECTIVES,
  OBJECTIVE_SPECS,
  PAN_LIMIT,
  PRACTICE_RUBRIC_NOTE,
  brightnessScore,
  bubbleSpec,
  clampBrightness,
  clampCoarse,
  clampFine,
  clampPan,
  evaluateObservation,
  focusDeviation,
  focusScore,
  getMicroscopeLab,
  gradeMicroscopeAttempt,
  hasAnyObservationValue,
  initialMicroscopeState,
  isFocusLocked,
  normalizeObjective,
  opticalQualityScore,
  seededMicroscopeRng,
  type MicroscopeState,
} from '@/apparatus/virtual-microscope/engine';
import { resolveCoachCopy } from '@/components/mascot/coachEngine';
import {
  MICROSCOPE_COACH_STEPS,
  MICROSCOPE_DEMO_FRAMES,
} from '@/apparatus/virtual-microscope/microscopeCoachSteps';

const IDEAL: MicroscopeState = {
  objective: 10,
  coarse: COARSE_IDEAL,
  fine: FINE_IDEAL,
  brightness: BRIGHTNESS_IDEAL,
  panX: 0,
  panY: 0,
};

const LAB_IDS = [
  'bot-01-mitosis-onion-root',
  'bot-02-dicot-monocot-anatomy',
  'bot-03-cs-anther',
] as const;

/** Raw source text of every new biology-shared + virtual-microscope module (no node:fs needed). */
const SOURCE_FILES = import.meta.glob(['../*.{ts,tsx}', '../../biology-shared/*.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;

describe('virtual microscope optical engine', () => {
  it('normalises objectives to the three real stops', () => {
    expect(MICROSCOPE_OBJECTIVES).toEqual([10, 40, 100]);
    expect(normalizeObjective(Number.NaN)).toBe(10);
    expect(normalizeObjective(5)).toBe(10);
    expect(normalizeObjective(24.9)).toBe(10);
    expect(normalizeObjective(25)).toBe(40);
    expect(normalizeObjective(69)).toBe(40);
    expect(normalizeObjective(70)).toBe(100);
    expect(normalizeObjective(400)).toBe(100);
  });

  it('clamps every knob and the stage travel, turning NaN into a safe value', () => {
    expect(clampCoarse(Number.NaN)).toBe(COARSE_IDEAL);
    expect(clampCoarse(-5)).toBe(COARSE_MIN);
    expect(clampCoarse(150)).toBe(COARSE_MAX);
    expect(clampCoarse(12.6)).toBe(13);
    expect(clampFine(Number.NaN)).toBe(FINE_IDEAL);
    expect(clampFine(-11)).toBe(FINE_MIN);
    expect(clampFine(11)).toBe(FINE_MAX);
    expect(clampFine(1.26)).toBe(1.5);
    expect(clampBrightness(Number.NaN)).toBe(BRIGHTNESS_IDEAL);
    expect(clampBrightness(0)).toBe(BRIGHTNESS_MIN);
    expect(clampBrightness(200)).toBe(BRIGHTNESS_MAX);
    expect(clampPan(100, -100)).toEqual({ x: PAN_LIMIT, y: -PAN_LIMIT });
    expect(clampPan(Number.NaN, Number.POSITIVE_INFINITY)).toEqual({ x: 0, y: 0 });
    expect(clampPan(3.4, -2.6)).toEqual({ x: 3, y: -3 });
  });

  it('gives 100 % focus and a lock at the ideal position for every objective', () => {
    for (const objective of MICROSCOPE_OBJECTIVES) {
      const state: MicroscopeState = { ...IDEAL, objective };
      expect(focusDeviation(state)).toBe(0);
      expect(focusScore(state)).toBe(100);
      expect(isFocusLocked(state)).toBe(true);
    }
  });

  it('tightens focus tolerance with magnification: 10x is more forgiving than 40x and 100x', () => {
    expect(OBJECTIVE_SPECS[10].focusTolerance).toBeGreaterThan(OBJECTIVE_SPECS[40].focusTolerance);
    expect(OBJECTIVE_SPECS[40].focusTolerance).toBeGreaterThan(OBJECTIVE_SPECS[100].focusTolerance);

    const offset = { coarse: COARSE_IDEAL + 8, fine: 2 };
    const at10: MicroscopeState = { ...IDEAL, ...offset, objective: 10 };
    const at40: MicroscopeState = { ...IDEAL, ...offset, objective: 40 };
    const at100: MicroscopeState = { ...IDEAL, ...offset, objective: 100 };
    expect(focusScore(at10)).toBeGreaterThan(focusScore(at40));
    expect(focusScore(at40)).toBeGreaterThan(focusScore(at100));
    expect(isFocusLocked(at10)).toBe(true);
    expect(isFocusLocked(at40)).toBe(false);
    expect(isFocusLocked(at100)).toBe(false);
  });

  it('locks and unlocks exactly at each objective boundary', () => {
    // 10x tolerance 8, coarse weight 0.5: coarse 66 is exactly on the edge.
    expect(isFocusLocked({ objective: 10, coarse: 66, fine: 0 })).toBe(true);
    expect(focusScore({ objective: 10, coarse: 66, fine: 0 })).toBe(50);
    expect(isFocusLocked({ objective: 10, coarse: 67, fine: 0 })).toBe(false);
    // 40x tolerance 4.5, fine weight 1.1: fine 4 is locked (4.4), fine 4.5 is not (4.95).
    expect(isFocusLocked({ objective: 40, coarse: 50, fine: 4 })).toBe(true);
    expect(isFocusLocked({ objective: 40, coarse: 50, fine: 4.5 })).toBe(false);
    // 100x tolerance 2.4, fine weight 1.6: fine 1.5 is locked (2.4), fine 2 is not (3.2).
    expect(isFocusLocked({ objective: 100, coarse: 50, fine: 1.5 })).toBe(true);
    expect(isFocusLocked({ objective: 100, coarse: 50, fine: 2 })).toBe(false);
    // Coarse alone at 100x: coarse 53 gives 2.1 and locks; coarse 54 gives 2.8 and does not.
    expect(isFocusLocked({ objective: 100, coarse: 53, fine: 0 })).toBe(true);
    expect(isFocusLocked({ objective: 100, coarse: 54, fine: 0 })).toBe(false);
  });

  it('keeps focus, brightness and optical scores finite and inside 0-100 even for junk input', () => {
    const junk: MicroscopeState = {
      objective: 10,
      coarse: Number.NaN,
      fine: Number.POSITIVE_INFINITY,
      brightness: Number.NaN,
      panX: Number.NaN,
      panY: Number.NaN,
    };
    expect(focusScore(junk)).toBe(100);
    expect(brightnessScore(junk)).toBe(100);
    expect(opticalQualityScore(junk)).toBe(100);

    const far: MicroscopeState = { ...IDEAL, coarse: 100, fine: -10, brightness: 65 };
    expect(focusScore(far)).toBe(0);
    expect(brightnessScore(far)).toBe(0);
    expect(opticalQualityScore(far)).toBe(0);

    const extreme: MicroscopeState = { ...IDEAL, coarse: 0, fine: 10, brightness: 135 };
    for (const score of [focusScore(extreme), brightnessScore(extreme), opticalQualityScore(extreme)]) {
      expect(Number.isInteger(score)).toBe(true);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    }
  });

  it('scores lamp brightness around 100 % with 0 at the extremes', () => {
    expect(brightnessScore({ brightness: 100 })).toBe(100);
    expect(brightnessScore({ brightness: 90 })).toBe(50);
    expect(brightnessScore({ brightness: 110 })).toBe(50);
    expect(brightnessScore({ brightness: 65 })).toBe(0);
    expect(brightnessScore({ brightness: 135 })).toBe(0);
    expect(brightnessScore({ brightness: 80 })).toBe(0);
  });

  it('blends 85 % focus and 15 % brightness into the optical quality score', () => {
    expect(opticalQualityScore(IDEAL)).toBe(100);
    const mixed: MicroscopeState = { ...IDEAL, coarse: 66, brightness: 90 };
    expect(focusScore(mixed)).toBe(50);
    expect(brightnessScore(mixed)).toBe(50);
    expect(opticalQualityScore(mixed)).toBe(50);
  });
});

describe('virtual microscope seeded imperfections (Real Lab Mess-Ups)', () => {
  it('produces the same deterministic stream for the same seed', () => {
    const a = seededMicroscopeRng(2026);
    const b = seededMicroscopeRng(2026);
    const seqA = [a(), a(), a(), a()];
    const seqB = [b(), b(), b(), b()];
    expect(seqA).toEqual(seqB);
    for (const value of seqA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    const c = seededMicroscopeRng(7);
    expect([c(), c(), c(), c()]).not.toEqual(seqA);
  });

  it('places the same air bubble within the field bounds for a given seed', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const first = bubbleSpec(seed);
      const second = bubbleSpec(seed);
      expect(second).toEqual(first);
      expect(first.x).toBeGreaterThanOrEqual(-54);
      expect(first.x).toBeLessThanOrEqual(54);
      expect(first.y).toBeGreaterThanOrEqual(-40);
      expect(first.y).toBeLessThanOrEqual(40);
      expect(first.radius).toBeGreaterThanOrEqual(14);
      expect(first.radius).toBeLessThanOrEqual(24);
    }
  });

  it('starts clean when imperfections are off, and drifted with a bubble when on', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const clean = initialMicroscopeState(seed, false);
      expect(clean).toEqual({ ...IDEAL, bubble: null });
    }

    const driftedA = initialMicroscopeState(4242, true);
    const driftedB = initialMicroscopeState(4242, true);
    expect(driftedB).toEqual(driftedA);

    let sawDrift = false;
    for (let seed = 1; seed <= 30; seed += 1) {
      const messy = initialMicroscopeState(seed, true);
      expect(messy.objective).toBe(10);
      expect(messy.bubble).not.toBeNull();
      expect(messy.coarse).not.toBe(COARSE_IDEAL);
      expect(messy.fine).not.toBe(FINE_IDEAL);
      expect(messy.brightness).not.toBe(BRIGHTNESS_IDEAL);
      expect(Math.abs(messy.panX)).toBeLessThanOrEqual(PAN_LIMIT);
      expect(Math.abs(messy.panY)).toBeLessThanOrEqual(PAN_LIMIT);
      if (messy.panX !== 0 || messy.panY !== 0) sawDrift = true;
    }
    expect(sawDrift).toBe(true);
  });
});

describe('virtual microscope lab configs and observation validation', () => {
  it('exposes bot-01, bot-02 and bot-03 with the exact catalog observation keys in order', () => {
    const labs = (botanyCatalog as { labs: Array<{ id: string; observationSchema: Array<{ key: string }> }> }).labs;
    for (const labId of LAB_IDS) {
      const lab = getMicroscopeLab(labId);
      expect(lab.labId).toBe(labId);
      const catalogLab = labs.find((entry) => entry.id === labId);
      expect(catalogLab).toBeDefined();
      expect(lab.fields.map((field) => field.key)).toEqual(
        (catalogLab?.observationSchema ?? []).map((field) => field.key),
      );
      expect(lab.slides).toContain(lab.defaultSlideId);
      expect(lab.referenceNotes.length).toBeGreaterThan(0);
      expect(lab.hotspots.length).toBeGreaterThan(0);
    }
    expect(getMicroscopeLab('unknown-lab').labId).toBe('bot-01-mitosis-onion-root');
  });

  it('only lets hotspots pre-fill real fields with in-bounds coordinates', () => {
    for (const labId of LAB_IDS) {
      const lab = getMicroscopeLab(labId);
      const fieldKeys = new Set(lab.fields.map((field) => field.key));
      const hotspotIds = new Set<string>();
      for (const hotspot of lab.hotspots) {
        expect(hotspotIds.has(hotspot.id)).toBe(false);
        hotspotIds.add(hotspot.id);
        expect(hotspot.x).toBeGreaterThanOrEqual(0);
        expect(hotspot.x).toBeLessThanOrEqual(760);
        expect(hotspot.y).toBeGreaterThanOrEqual(0);
        expect(hotspot.y).toBeLessThanOrEqual(560);
        if (hotspot.fill) expect(fieldKeys.has(hotspot.fill.field)).toBe(true);
      }
    }
  });

  it('accepts a valid bot-01 observation and flags each missing or invalid field', () => {
    const valid = { stage: 'Metaphase', features: 'chromosomes lined along the equator', cell_count: '12' };
    expect(evaluateObservation('bot-01-mitosis-onion-root', valid)).toEqual({ ok: true, issues: {} });
    expect(evaluateObservation('bot-01-mitosis-onion-root', { ...valid, cell_count: 12 })).toEqual({
      ok: true,
      issues: {},
    });

    const empty = evaluateObservation('bot-01-mitosis-onion-root', {});
    expect(empty.ok).toBe(false);
    expect(Object.keys(empty.issues).sort()).toEqual(['cell_count', 'features', 'stage']);
    expect(empty.issues.sketch_note).toBeUndefined();

    const bad = evaluateObservation('bot-01-mitosis-onion-root', {
      stage: 'banana',
      features: 'blurry',
      cell_count: '12.5',
    });
    expect(bad.ok).toBe(false);
    expect(Object.keys(bad.issues).sort()).toEqual(['cell_count', 'features', 'stage']);

    expect(evaluateObservation('bot-01-mitosis-onion-root', { ...valid, cell_count: '0' }).issues.cell_count).toBeDefined();
    expect(evaluateObservation('bot-01-mitosis-onion-root', { ...valid, cell_count: '501' }).issues.cell_count).toBeDefined();
    expect(evaluateObservation('bot-01-mitosis-onion-root', { ...valid, cell_count: 'lots' }).issues.cell_count).toBeDefined();
    expect(evaluateObservation('bot-01-mitosis-onion-root', { ...valid, features: '   ' }).issues.features).toBeDefined();
  });

  it('validates bot-02 and bot-03 observations against their own keywords', () => {
    expect(
      evaluateObservation('bot-02-dicot-monocot-anatomy', {
        specimen: 'Dicot stem (Helianthus)',
        ground_plan: 'vascular bundles in a ring with cambium',
        enlarged_part: 'xylem vessels and phloem in one bundle',
        sketch_note: 'ground plan + enlarged sector labelled',
      }),
    ).toEqual({ ok: true, issues: {} });

    const badBot02 = evaluateObservation('bot-02-dicot-monocot-anatomy', {
      specimen: 'potato',
      ground_plan: 'round',
      enlarged_part: 'xylem',
    });
    expect(badBot02.ok).toBe(false);
    expect(Object.keys(badBot02.issues).sort()).toEqual(['enlarged_part', 'ground_plan', 'specimen']);

    expect(
      evaluateObservation('bot-03-cs-anther', {
        structure: 'Tapetum',
        features: 'nourishes developing pollen grains',
      }),
    ).toEqual({ ok: true, issues: {} });

    const badBot03 = evaluateObservation('bot-03-cs-anther', { structure: 'banana', features: 'tapetum' });
    expect(badBot03.ok).toBe(false);
    expect(Object.keys(badBot03.issues).sort()).toEqual(['features', 'structure']);
  });

  it('detects whether an observation row has any value at all', () => {
    expect(hasAnyObservationValue({})).toBe(false);
    expect(hasAnyObservationValue({ stage: '   ', features: '' })).toBe(false);
    expect(hasAnyObservationValue({ stage: 'Anaphase' })).toBe(true);
    expect(hasAnyObservationValue({ cell_count: 0 })).toBe(true);
  });
});

describe('botany catalog honesty (marks: null)', () => {
  it('marks bot-01..07 live while bot-08..10 stay shell-ready', () => {
    type CatalogLab = {
      id: string;
      status: string;
      marks: number | null;
      apparatusId: string;
      imperfectionsSupported: string[];
    };
    const catalog = botanyCatalog as {
      rubric: { internalSplitStatus?: string };
      labs: CatalogLab[];
    };
    for (const labId of LAB_IDS) {
      const lab = catalog.labs.find((entry) => entry.id === labId);
      expect(lab?.status).toBe('live');
      expect(lab?.marks).toBeNull();
      expect(lab?.apparatusId).toBe('app-virtual-microscope');
      expect(lab?.imperfectionsSupported).toContain('parallaxOffset');
    }
    const others = catalog.labs.filter(
      (entry) =>
        !(LAB_IDS as readonly string[]).includes(entry.id) &&
        entry.id !== 'bot-04-plant-spotters' &&
        entry.id !== 'bot-05-ecology-biotech-spotters' &&
        entry.id !== 'bot-06-solanaceae-taxonomy' &&
        entry.id !== 'bot-07-pigment-chromatography',
    );
    expect(others.length).toBeGreaterThan(0);
    for (const lab of others) expect(lab.status).toBe('shell-ready');
    const spotterLab = catalog.labs.find((entry) => entry.id === 'bot-04-plant-spotters');
    expect(spotterLab?.status).toBe('live');
    expect(spotterLab?.marks).toBeNull();
    const biotechSpotterLab = catalog.labs.find(
      (entry) => entry.id === 'bot-05-ecology-biotech-spotters',
    );
    expect(biotechSpotterLab?.status).toBe('live');
    expect(biotechSpotterLab?.marks).toBeNull();
    expect(catalog.rubric.internalSplitStatus).toBe('pending_official_circular_verification');
  });

  it('grades against a 4-checkpoint practice readiness rubric, never invented DHSE sub-marks', () => {
    expect(BOTANY_PRACTICE_RUBRIC).toHaveLength(4);
    expect(BOTANY_PRACTICE_RUBRIC.reduce((sum, item) => sum + item.maxMarks, 0)).toBe(4);
    expect(new Set(BOTANY_PRACTICE_RUBRIC.map((item) => item.id)).size).toBe(4);
    for (const item of BOTANY_PRACTICE_RUBRIC) {
      expect(item.label.startsWith('Practice:')).toBe(true);
      expect(item.maxMarks).toBe(1);
    }
    expect(PRACTICE_RUBRIC_NOTE).toContain('Not DHSE marks');
    expect(PRACTICE_RUBRIC_NOTE).toContain('pending');
  });

  it('awards 4/4 and 100 % for a complete submitted attempt', () => {
    const result = gradeMicroscopeAttempt({
      labId: 'bot-01-mitosis-onion-root',
      focusLockedAtWorkingObjective: true,
      scannedAtLowPower: true,
      movedStageOrLamp: true,
      validObservationCount: 1,
      hasSketchNote: true,
      submitted: true,
    });
    expect(result.breakdown.earnedTotal).toBe(4);
    expect(result.breakdown.maxTotal).toBe(4);
    expect(result.breakdown.percentage).toBe(100);
    expect(result.breakdown.verdict).toBe('distinction');
    expect(result.notes).toContain('practice_readiness_only');
    expect(result.notes).not.toContain('focus_not_locked');
    expect(result.readinessLabel).toContain('Practice ready');
    expect(result.breakdown.items.map((item) => item.id)).toEqual(BOTANY_PRACTICE_RUBRIC.map((item) => item.id));
    for (const item of result.breakdown.items) {
      expect(item.earned).toBe(1);
      expect(item.maxMarks).toBe(1);
    }
  });

  it('returns 0/4, 0 % and an empty verdict for nothing done, with no NaN or 0/0 text', () => {
    const result = gradeMicroscopeAttempt({
      labId: 'bot-03-cs-anther',
      focusLockedAtWorkingObjective: false,
      scannedAtLowPower: false,
      movedStageOrLamp: false,
      validObservationCount: 0,
      hasSketchNote: false,
      submitted: true,
    });
    expect(result.breakdown.earnedTotal).toBe(0);
    expect(result.breakdown.maxTotal).toBe(4);
    expect(result.breakdown.percentage).toBe(0);
    expect(result.breakdown.verdict).toBe('empty');
    expect(result.notes).toEqual(
      expect.arrayContaining([
        'focus_not_locked',
        'scan_or_adjust_missing',
        'no_valid_observation',
        'sketch_note_missing',
        'practice_readiness_only',
      ]),
    );
    expect(result.readinessLabel).toContain('0 of 4');
    const serialized = JSON.stringify(result) + PRACTICE_RUBRIC_NOTE + result.readinessLabel;
    expect(serialized).not.toContain('NaN');
    expect(serialized).not.toContain('0/0');
  });

  it('requires submission for the sketch checkpoint and both scan actions for the scan checkpoint', () => {
    const base = {
      labId: 'bot-02-dicot-monocot-anatomy',
      focusLockedAtWorkingObjective: true,
      scannedAtLowPower: true,
      movedStageOrLamp: true,
      validObservationCount: 1,
      hasSketchNote: true,
    };
    const unsubmitted = gradeMicroscopeAttempt({ ...base, submitted: false });
    expect(unsubmitted.breakdown.earnedTotal).toBe(3);
    expect(unsubmitted.breakdown.percentage).toBe(75);
    const sketchItem = unsubmitted.breakdown.items.find((item) => item.id === 'practice-diagram-notes');
    expect(sketchItem?.earned).toBe(0);
    expect(sketchItem?.feedback).toContain('submit');

    const scanOnly = gradeMicroscopeAttempt({ ...base, movedStageOrLamp: false, submitted: true });
    expect(scanOnly.breakdown.items.find((item) => item.id === 'practice-stage-scan')?.earned).toBe(0);
    expect(scanOnly.breakdown.earnedTotal).toBe(3);

    const lampOnly = gradeMicroscopeAttempt({ ...base, scannedAtLowPower: false, submitted: true });
    expect(lampOnly.breakdown.items.find((item) => item.id === 'practice-stage-scan')?.earned).toBe(0);
    expect(lampOnly.breakdown.earnedTotal).toBe(3);
  });

  it('keeps every number finite for NaN, negative and Infinity observation counts', () => {
    const base = {
      labId: 'bot-01-mitosis-onion-root',
      focusLockedAtWorkingObjective: true,
      scannedAtLowPower: true,
      movedStageOrLamp: true,
      hasSketchNote: true,
      submitted: true,
    };
    for (const count of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -5, 0]) {
      const result = gradeMicroscopeAttempt({ ...base, validObservationCount: count });
      expect(result.breakdown.earnedTotal).toBe(3);
      expect(result.breakdown.maxTotal).toBe(4);
      expect(result.breakdown.percentage).toBe(75);
      expect(Number.isFinite(result.breakdown.percentage)).toBe(true);
      expect(JSON.stringify(result)).not.toContain('NaN');
      expect(result.notes).toContain('no_valid_observation');
    }
    const fractional = gradeMicroscopeAttempt({ ...base, validObservationCount: 2.9 });
    expect(fractional.breakdown.earnedTotal).toBe(4);
    expect(fractional.readinessLabel).toContain('4');
  });
});

describe('watch how choreography and coach steps', () => {
  it('has 6 controlled frames that progress from 10x scan to a locked 40x field and 100x finish', () => {
    expect(MICROSCOPE_DEMO_FRAMES).toHaveLength(6);
    MICROSCOPE_DEMO_FRAMES.forEach((frame, index) => {
      expect(frame.stepIndex).toBe(index);
      expect(MICROSCOPE_OBJECTIVES).toContain(frame.objective);
      expect(Number.isFinite(frame.coarse)).toBe(true);
      expect(Number.isFinite(frame.fine)).toBe(true);
      expect(Number.isFinite(frame.brightness)).toBe(true);
      expect(frame.caption.length).toBeGreaterThan(10);
      expect(/^Step\s+\d+\s*:/i.test(frame.caption)).toBe(false);
      expect(Math.abs(frame.panX)).toBeLessThanOrEqual(PAN_LIMIT);
      expect(Math.abs(frame.panY)).toBeLessThanOrEqual(PAN_LIMIT);
    });
    expect(MICROSCOPE_DEMO_FRAMES[0].objective).toBe(10);
    const lockFrame = MICROSCOPE_DEMO_FRAMES[3];
    expect(lockFrame.objective).toBe(40);
    expect(isFocusLocked(lockFrame)).toBe(true);
    expect(MICROSCOPE_DEMO_FRAMES[5].objective).toBe(100);
  });

  it('defines 6 coach steps with the focus-lock completion action and valid targets', () => {
    expect(MICROSCOPE_COACH_STEPS).toHaveLength(6);
    expect(new Set(MICROSCOPE_COACH_STEPS.map((step) => step.id)).size).toBe(6);
    const stepIds = MICROSCOPE_COACH_STEPS.map((step) => step.id);
    expect(stepIds).toEqual([
      'ms-pick-slide',
      'ms-scan-10x',
      'ms-high-dry',
      'ms-stage-lamp',
      'ms-log-reading',
      'ms-sketch-submit',
    ]);
    const focusStep = MICROSCOPE_COACH_STEPS[2];
    expect(focusStep.completion).toEqual({ type: 'action', event: 'focus_locked' });
    expect(focusStep.mistakes?.not_locked).toBeDefined();
    expect(MICROSCOPE_COACH_STEPS[4].completion).toEqual({ type: 'readings', count: 1 });
    for (const step of MICROSCOPE_COACH_STEPS) {
      expect(step.targetId).toBeTruthy();
      for (const tier of ['classroom', 'chayakada', 'unfiltered'] as const) {
        expect(resolveCoachCopy(step.text, tier).length).toBeGreaterThan(5);
      }
    }
  });
});

describe('biology-shared slide manifest', () => {
  it('lists 35 unique, fully credited slides split 16 microscope + 19 spotter', () => {
    expect(SLIDE_MANIFEST).toHaveLength(35);
    expect(getSlidesForApparatus('app-virtual-microscope')).toHaveLength(16);
    expect(getSlidesForApparatus('app-timed-spotter')).toHaveLength(19);

    const ids = new Set<string>();
    const files = new Set<string>();
    for (const entry of SLIDE_MANIFEST) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      expect(entry.id).toMatch(/^[a-z0-9-]+$/);
      expect(files.has(entry.file)).toBe(false);
      files.add(entry.file);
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
      expect(entry.apparatusId === 'app-virtual-microscope' || entry.apparatusId === 'app-timed-spotter').toBe(true);
    }
  });

  it('resolves slides by id, lab and apparatus', () => {
    for (const entry of SLIDE_MANIFEST) {
      expect(getSlideById(entry.id)).toBe(entry);
    }
    expect(getSlideById('nope')).toBeUndefined();
    expect(getSlideById(null)).toBeUndefined();
    expect(getSlideById(undefined)).toBeUndefined();

    expect(getSlidesForLab('bot-01-mitosis-onion-root')).toHaveLength(4);
    expect(getSlidesForLab('bot-02-dicot-monocot-anatomy')).toHaveLength(5);
    expect(getSlidesForLab('bot-03-cs-anther')).toHaveLength(1);
    expect(getSlidesForLab('bot-04-plant-spotters').every((entry) => entry.apparatusId === 'app-timed-spotter')).toBe(true);
  });

  it('every microscope lab slide resolves and belongs to that lab', () => {
    for (const labId of LAB_IDS) {
      const lab = MICROSCOPE_LABS[labId];
      expect(lab).toBeDefined();
      for (const slideId of lab.slides) {
        const entry = getSlideById(slideId);
        expect(entry, slideId).toBeDefined();
        expect(entry?.labId).toBe(labId);
        expect(entry?.apparatusId).toBe('app-virtual-microscope');
      }
      const labSlides = getSlidesForLab(labId).map((entry) => entry.id);
      expect([...lab.slides].sort()).toEqual([...labSlides].sort());
    }
  });

  it('decodes Wikimedia file titles from the URL', () => {
    expect(
      decodeWikimediaFile(
        'https://commons.wikimedia.org/wiki/File:Mitosis_(261_13)_Pressed;_root_meristem_of_onion_(cells_in_prophase,_metaphase,_anaphase,_telophase).jpg',
      ),
    ).toBe('Mitosis (261 13) Pressed; root meristem of onion (cells in prophase, metaphase, anaphase, telophase).jpg');
    expect(decodeWikimediaFile('https://commons.wikimedia.org/wiki/File:Foo_bar%20baz.jpg')).toBe('Foo bar baz.jpg');
    expect(decodeWikimediaFile('https://example.org/no-file-marker')).toBe('');
  });

  it('lazy-loads each .webp per slide and never imports one statically at module top level', () => {
    const manifestSource = Object.entries(SOURCE_FILES).find(([path]) => path.endsWith('slideManifest.ts'))?.[1];
    expect(manifestSource).toBeDefined();
    const text = manifestSource ?? '';
    const lazyImports = text.match(/loadImage:\s*\(\)\s*=>\s*import\('\.[^']+\.webp'\)/g) ?? [];
    expect(lazyImports).toHaveLength(35);
    expect(text).not.toMatch(/^\s*import\s+[^;]*\.webp/m);
    expect(text).not.toMatch(/import\s+\w+\s+from\s+'[^']*\.webp'/);
    for (const entry of SLIDE_MANIFEST) {
      expect(text).toContain(entry.file);
    }
  });
});

describe('static design and hygiene audits for the new modules', () => {
  it('scans every new source file', () => {
    expect(Object.keys(SOURCE_FILES).length).toBeGreaterThanOrEqual(10);
    for (const [path, content] of Object.entries(SOURCE_FILES)) {
      expect(content.length, path).toBeGreaterThan(50);
    }
  });

  it('contains zero blue-dominant hex colours or blue Tailwind utilities', () => {
    const blueClass =
      /\b(?:bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|accent|decoration)-(?:blue|sky|cyan|indigo|teal|slate|navy|violet|purple)(?:-\d+)?\b/;
    for (const [path, content] of Object.entries(SOURCE_FILES)) {
      const hexes = content.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of hexes) {
        expect(isBlueDominantHex(hex), path + ' -> ' + hex).toBe(false);
      }
      expect(blueClass.test(content), path).toBe(false);
    }
  });

  it('contains zero Malayalam Unicode, zero unseeded random calls and zero shortcut comments', () => {
    const unseededRandomCall = 'Math.' + 'random(';
    const shortcutComment = new RegExp('short' + 'cut\\s*:');
    for (const [path, content] of Object.entries(SOURCE_FILES)) {
      expect(/[\u0D00-\u0D7F]/.test(content), path).toBe(false);
      expect(content.includes(unseededRandomCall), path).toBe(false);
      expect(shortcutComment.test(content), path).toBe(false);
      expect(/<img[^>]+src=["']https?:/i.test(content), path).toBe(false);
    }
  });

  it('keeps the Slide Info popover accessible and exam-safe in source', () => {
    const popover = Object.entries(SOURCE_FILES).find(([path]) => path.endsWith('SlideInfoPopover.tsx'))?.[1] ?? '';
    expect(popover).toContain('role="dialog"');
    expect(popover).toContain('aria-expanded');
    expect(popover).toContain("event.key === 'Escape'");
    expect(popover).toContain('target="_blank"');
    expect(popover).toContain('rel="noopener noreferrer"');
    expect(popover).toContain('examActive');
    expect(popover).toContain('const showSpecimen = !examActive;');
  });

  it('guards the microscope bench for Exam Test and uses no browser-only globals in engine', () => {
    const main = Object.entries(SOURCE_FILES).find(([path]) => path.endsWith('VirtualMicroscope.tsx'))?.[1] ?? '';
    expect(main).toContain('examActive={isExam && !submitted}');
    expect(main).toContain('referenceNotes = submitted ? lab.referenceNotes : []');
    expect(main).toContain('result.notes');
    const engine = Object.entries(SOURCE_FILES).find(([path]) => path.endsWith('virtual-microscope/engine.ts'))?.[1] ?? '';
    expect(engine).not.toContain('document.');
    expect(engine).not.toContain('window.');
  });
});
