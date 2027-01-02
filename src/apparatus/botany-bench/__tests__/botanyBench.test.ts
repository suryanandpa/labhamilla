import botanyCatalog from '@data/syllabus/botany/catalog.json';
import syllabusIndex from '@/data/syllabusIndex.data.json';
import { describe, expect, it } from 'vitest';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import {
  BOTANY_BENCH_RUBRIC_BY_LAB,
  BOTANY_BENCH_RUBRIC_NOTE,
  BOT_06_ID,
  BOT_07_ID,
  listBotanyPaletteHexes,
} from '../shared';
import {
  CANONICAL_FORMULA_CORE,
  SOLANACEAE_CHARACTER_SPECS,
  SOLANACEAE_DEMO_FRAMES,
  SOLANACEAE_SPECIMENS,
  SOLANACEAE_VIVA_POOL,
  WHORL_ORDER,
  generateSolanaceaeSpecimen,
  gradeSolanaceaeAttempt,
  isSolanaceaeFormulaCorrect,
  pickSolanaceaeViva,
} from '../solanaceaeLab';
import {
  CHROMATOGRAPHY_DEMO_FRAMES,
  CHROMATOGRAPHY_VIVA_POOL,
  bandPositionsAtProgress,
  computeRf,
  doesSpotWashOut,
  generateChromatographyRun,
  gradeChromatographyAttempt,
  pickChromatographyViva,
} from '../chromatographyLab';

const MALAYALAM_RE = /[\u0D00-\u0D7F]/;

describe('botany-bench palette and hygiene firewalls', () => {
  it('uses zero blue-dominant hex literals across the shared botany palette', () => {
    const hexes = listBotanyPaletteHexes();
    expect(hexes.length).toBeGreaterThan(20);
    for (const hex of hexes) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex), hex).toBe(false);
    }
  });

  it('keeps honest 4-checkpoint practice readiness rubrics with zero Malayalam Unicode', () => {
    for (const id of [BOT_06_ID, BOT_07_ID]) {
      const spec = BOTANY_BENCH_RUBRIC_BY_LAB[id];
      expect(spec).toHaveLength(4);
      expect(spec.reduce((sum, item) => sum + item.maxMarks, 0)).toBe(4);
      expect(spec.every((item) => item.label.startsWith('Practice:'))).toBe(true);
    }
    expect(BOTANY_BENCH_RUBRIC_NOTE).toContain('Not DHSE marks');
    expect(BOTANY_BENCH_RUBRIC_NOTE).toContain('pending');
    expect(JSON.stringify(SOLANACEAE_VIVA_POOL)).not.toMatch(MALAYALAM_RE);
    expect(JSON.stringify(CHROMATOGRAPHY_VIVA_POOL)).not.toMatch(MALAYALAM_RE);
  });
});

describe('bot-06 Solanaceae taxonomy engine', () => {
  it('returns deterministic specimens and validates the canonical floral formula', () => {
    expect(generateSolanaceaeSpecimen(42, 'learn').id).toBe('solanum-nigrum');
    expect(generateSolanaceaeSpecimen(1234, 'exam')).toEqual(generateSolanaceaeSpecimen(1234, 'exam'));

    const seen = new Set(Array.from({ length: 80 }, (_, seed) => generateSolanaceaeSpecimen(seed + 1, 'exam').id));
    expect(seen.size).toBe(SOLANACEAE_SPECIMENS.length);

    expect(isSolanaceaeFormulaCorrect([...CANONICAL_FORMULA_CORE, 'epipetalous']).ok).toBe(true);
    expect(isSolanaceaeFormulaCorrect(CANONICAL_FORMULA_CORE).ok).toBe(false);
    expect(isSolanaceaeFormulaCorrect(['actino', 'bisex', 'k5', 'c5u', 'a5', 'g2sup', 'epipetalous']).ok).toBe(false);
  });

  it('prevents worked-conclusion viva collisions across 200 exam seeds', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const specimen = generateSolanaceaeSpecimen(seed, 'exam');
      const prompt = pickSolanaceaeViva(seed, 'exam', specimen);
      expect(prompt.workedConclusionTags ?? [], `seed=${seed}`).not.toContain(specimen.id);
    }
  });

  it('grades cleanly from 0/4 to 4/4 with zero NaN', () => {
    const specimen = generateSolanaceaeSpecimen(1, 'learn');
    const viva = pickSolanaceaeViva(1, 'learn', specimen);
    const fullChars = Object.fromEntries(SOLANACEAE_CHARACTER_SPECS.map((s) => [s.id, s.correctValue]));

    const empty = gradeSolanaceaeAttempt({
      specimen,
      placedWhorls: [],
      characters: {},
      savedRowsCount: 0,
      formulaTokens: [],
      vivaSelectedIndex: null,
      vivaPrompt: viva,
    });
    expect(empty.breakdown.earnedTotal).toBe(0);
    expect(empty.breakdown.maxTotal).toBe(4);
    expect(Number.isFinite(empty.breakdown.percentage)).toBe(true);

    const full = gradeSolanaceaeAttempt({
      specimen,
      placedWhorls: WHORL_ORDER,
      characters: fullChars,
      savedRowsCount: 1,
      formulaTokens: [...CANONICAL_FORMULA_CORE, 'epipetalous'],
      vivaSelectedIndex: viva.correctIndex,
      vivaPrompt: viva,
    });
    expect(full.breakdown.earnedTotal).toBe(4);
    expect(full.breakdown.percentage).toBe(100);
    expect(SOLANACEAE_DEMO_FRAMES.length).toBeGreaterThanOrEqual(4);
  });
});

describe('bot-07 paper chromatography engine', () => {
  it('enforces Carotene > Xanthophyll > Chl a > Chl b order across 60 exam seeds', () => {
    expect(generateChromatographyRun(1, 'learn')).toEqual(generateChromatographyRun(999, 'learn'));
    for (let seed = 1; seed <= 60; seed += 1) {
      const run = generateChromatographyRun(seed, 'exam');
      expect(run.solventFrontCm).toBeGreaterThanOrEqual(8.0);
      expect(run.solventFrontCm).toBeLessThanOrEqual(10.5);
      for (let i = 0; i < 3; i += 1) {
        expect(run.bands[i].rf).toBeGreaterThan(run.bands[i + 1].rf);
        expect(run.bands[i].distanceCm).toBeGreaterThan(run.bands[i + 1].distanceCm);
      }
      expect(isBlueDominantHex(run.bands[2].fillHex)).toBe(false);
    }
  });

  it('triggers wash-out when solvent meets or exceeds the baseline and computes finite Rf', () => {
    expect(doesSpotWashOut(1.0, 2.0)).toBe(false);
    expect(doesSpotWashOut(1.9, 2.0)).toBe(false);
    expect(doesSpotWashOut(2.0, 2.0)).toBe(true);
    expect(doesSpotWashOut(2.4, 2.0)).toBe(true);
    expect(computeRf(4.5, 9.0)).toBe(0.5);
    expect(computeRf(9.5, 9.0)).toBeNull();
    expect(computeRf(2, 0)).toBeNull();

    const run = generateChromatographyRun(1, 'learn');
    const mid = bandPositionsAtProgress(run, 50);
    expect(mid.solventMovedCm).toBeCloseTo(4.5, 2);
  });

  it('guards the band-order viva prompt in Exam Test across 200 seeds', () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const prompt = pickChromatographyViva(seed, 'exam');
      expect(prompt.workedConclusionTags ?? [], `seed=${seed}`).not.toContain('rf-band-order');
    }
  });

  it('grades cleanly from 0/4 to 4/4 with zero NaN', () => {
    const run = generateChromatographyRun(1, 'learn');
    const viva = pickChromatographyViva(1, 'learn');
    const full = gradeChromatographyAttempt({
      run,
      baselineDrawn: true,
      spotTaps: 3,
      solventDepthCm: 1.0,
      washedOutEver: false,
      progressPct: 100,
      frontMarked: true,
      entries: run.bands.map((band) => ({
        pigmentId: band.id,
        pigmentCm: band.distanceCm,
        solventCm: run.solventFrontCm,
        rf: band.rf,
      })),
      vivaSelectedIndex: viva.correctIndex,
      vivaPrompt: viva,
    });
    expect(full.breakdown.earnedTotal).toBe(4);
    expect(full.breakdown.percentage).toBe(100);
    expect(CHROMATOGRAPHY_DEMO_FRAMES.length).toBeGreaterThanOrEqual(4);
  });
});

describe('bot-06 and bot-07 catalog & index parity', () => {
  it('marks bot-06 and bot-07 live on app-botany-bench with honest null marks and 17 keys', () => {
    const catalog = botanyCatalog as { labs: Array<Record<string, unknown>> };
    const index = syllabusIndex as { labs: Array<Record<string, unknown>> };
    for (const id of [BOT_06_ID, BOT_07_ID]) {
      const row = catalog.labs.find((entry) => entry.id === id);
      const idx = index.labs.find((entry) => entry.id === id);
      expect(row?.status).toBe('live');
      expect(row?.marks).toBeNull();
      expect(row?.apparatusId).toBe('app-botany-bench');
      expect(Object.keys(row ?? {})).toHaveLength(17);
      expect((row?.vivaBank as unknown[]) ?? []).toHaveLength(4);
      expect((row?.faultDebugger as unknown[]) ?? []).toHaveLength(3);
      expect(idx?.status).toBe('live');
      expect(idx?.apparatusId).toBe('app-botany-bench');
    }
  });
});
