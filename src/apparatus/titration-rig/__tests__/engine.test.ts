import { describe, expect, it } from 'vitest';
import { isBlueDominantHex } from '@/apparatus/shared/tokens';
import {
  BURETTE_CAPACITY_HUNDREDTHS,
  CHEMISTRY_EXPERIMENT_RUBRIC,
  CHEMISTRY_PAPER_TOTAL_MARKS,
  CHEMISTRY_RECORD_BOOK_MARKS,
  CONCORDANCE_WINDOW_HUNDREDTHS,
  EMPTY_PRE_GATE_CHECKS,
  ENDPOINT_TOLERANCE_HUNDREDTHS,
  FLASK_FILL,
  FLASK_STATE_LABELS,
  INTERNAL_SPLIT_NOTE,
  MAX_PARALLAX_DEG,
  OXALIC_EQUIVALENT_WEIGHT,
  OXALIC_MOLAR_MASS,
  PIPETTE_VOLUME_ML,
  PRE_GATE_ITEMS,
  PRE_GATE_SECONDS,
  TITRATION_PALETTE,
  TITRATION_VIVA_BANK,
  WARM_MAX_C,
  analyseConcordance,
  apparentReadingHundredths,
  applyStickyStopcock,
  buretteGraduationTicks,
  buretteReadingHundredths,
  buildReadinessChecklist,
  clampBurette,
  clampParallaxDeg,
  countPreGateChecks,
  deriveFlaskState,
  formatBuretteReading,
  generateTitrationSpec,
  gradeTitrationAttempt,
  initialParallaxDeg,
  isEndpointReached,
  isInEndpointBand,
  isPreGateComplete,
  isWithinOneMlBelowEndpoint,
  listTitrationHexes,
  massPerLitreFromNormality,
  normalityFromTitre,
  parallaxShiftHundredths,
  pickTitrationViva,
  preGateEarnedMarks,
  remainingLiquidHundredths,
  resultsFromTitre,
  toHundredths,
  trialObservationValues,
  trialTitreHundredths,
} from '../engine';
import {
  TITRATION_COACH_STEPS,
  TITRATION_DEMO_FRAMES,
} from '../titrationCoachSteps';
import type { FlaskState } from '../engine';

/* -------------------------------------------------------------------------- */

describe('Normality stoichiometry (N1V1 = N2V2)', () => {
  it('uses the equivalent weight 126 / 2 = 63 g/eq for hydrated oxalic acid', () => {
    expect(OXALIC_MOLAR_MASS).toBe(126);
    expect(OXALIC_EQUIVALENT_WEIGHT).toBe(63);
    expect(OXALIC_MOLAR_MASS / 2).toBe(OXALIC_EQUIVALENT_WEIGHT);
  });

  it('matches the catalog viva problem: 20 mL oxalic vs 16.0 mL of 0.1 N KMnO4', () => {
    expect(normalityFromTitre(0.1, 1600, PIPETTE_VOLUME_ML)).toBeCloseTo(0.08, 10);
    expect(massPerLitreFromNormality(0.08)).toBeCloseTo(5.04, 10);
    expect(resultsFromTitre(0.1, 1600)).toEqual({ n2: 0.08, massPerLitre: 5.04 });
  });

  it('computes another exam-style pair without float drift', () => {
    const res = resultsFromTitre(0.11, 1640);
    expect(res.n2).toBeCloseTo(0.0902, 10);
    expect(res.massPerLitre).toBeCloseTo(5.6826, 10);
    expect(normalityFromTitre(0.08, 2400)).toBeCloseTo(0.096, 10);
    expect(normalityFromTitre(0.12, 1200)).toBeCloseTo(0.072, 10);
  });

  it('returns 0 for non-finite or invalid inputs', () => {
    expect(normalityFromTitre(Number.NaN, 1600)).toBe(0);
    expect(normalityFromTitre(0.1, 1600, 0)).toBe(0);
    expect(massPerLitreFromNormality(Number.POSITIVE_INFINITY)).toBe(0);
    expect(resultsFromTitre(0.1, -50)).toEqual({ n2: 0, massPerLitre: 0 });
  });
});

/* -------------------------------------------------------------------------- */

describe('Concordant volume mean logic', () => {
  it('accepts tight trials and returns their rounded hundredths mean', () => {
    const res = analyseConcordance([1602, 1600, 1601]);
    expect(res.concordantHundredths).toEqual([1600, 1601, 1602]);
    expect(res.outlierHundredths).toEqual([]);
    expect(res.meanHundredths).toBe(1601);
    expect(res.hasTwoConcordant).toBe(true);
    expect(res.trialCount).toBe(3);
  });

  it('accepts a range that exactly spans 0.20 mL (each within 0.10 mL of the mean)', () => {
    const res = analyseConcordance([1600, 1580]);
    expect(CONCORDANCE_WINDOW_HUNDREDTHS).toBe(20);
    expect(res.concordantHundredths).toEqual([1580, 1600]);
    expect(res.meanHundredths).toBe(1590);
    expect(res.hasTwoConcordant).toBe(true);
  });

  it('rejects outliers from the mean', () => {
    const res = analyseConcordance([1605, 1650, 1600, 1609]);
    expect(res.concordantHundredths).toEqual([1600, 1605, 1609]);
    expect(res.outlierHundredths).toEqual([1650]);
    expect(res.meanHundredths).toBe(1605);
    expect(res.hasTwoConcordant).toBe(true);
  });

  it('keeps the largest cluster when there are more than two groups', () => {
    const res = analyseConcordance([1540, 1600, 1601, 1602, 1700]);
    expect(res.concordantHundredths).toEqual([1600, 1601, 1602]);
    expect(res.outlierHundredths).toEqual([1540, 1700]);
    expect(res.meanHundredths).toBe(1601);
  });

  it('flags fewer than two concordant trials using the earliest single trial', () => {
    const res = analyseConcordance([1621, 1600]);
    expect(res.concordantHundredths).toEqual([1600]);
    expect(res.outlierHundredths).toEqual([1621]);
    expect(res.meanHundredths).toBe(1600);
    expect(res.hasTwoConcordant).toBe(false);
    expect(res.trialCount).toBe(2);
  });

  it('handles empty, zero and non-finite input safely', () => {
    expect(analyseConcordance([])).toEqual({
      concordantHundredths: [],
      outlierHundredths: [],
      meanHundredths: null,
      hasTwoConcordant: false,
      trialCount: 0,
    });
    const res = analyseConcordance([0, -10, Number.NaN, 1600, 1600]);
    expect(res.concordantHundredths).toEqual([1600, 1600]);
    expect(res.trialCount).toBe(2);
    expect(res.meanHundredths).toBe(1600);
  });
});

/* -------------------------------------------------------------------------- */

describe('Exact integer burette math & upper-meniscus ticks', () => {
  it('clamps hundredths into [0, 5000]', () => {
    expect(BURETTE_CAPACITY_HUNDREDTHS).toBe(5000);
    expect(clampBurette(-20)).toBe(0);
    expect(clampBurette(5050)).toBe(5000);
    expect(clampBurette(Number.NaN)).toBe(0);
    expect(clampBurette(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampBurette(1634.6)).toBe(1635);
  });

  it('converts and formats 0.00, 0.05, 16.35, 24.80 and 50.00 mL', () => {
    expect(toHundredths(0)).toBe(0);
    expect(toHundredths(0.05)).toBe(5);
    expect(toHundredths(16.35)).toBe(1635);
    expect(toHundredths(24.8)).toBe(2480);
    expect(toHundredths(50)).toBe(5000);
    expect(formatBuretteReading(0)).toBe('0.00');
    expect(formatBuretteReading(5)).toBe('0.05');
    expect(formatBuretteReading(1635)).toBe('16.35');
    expect(formatBuretteReading(2480)).toBe('24.80');
    expect(formatBuretteReading(5000)).toBe('50.00');
    expect(formatBuretteReading(5500)).toBe('50.00');
  });

  it('computes final readings, remaining liquid and titres', () => {
    expect(buretteReadingHundredths(0, 1600)).toBe(1600);
    expect(buretteReadingHundredths(4990, 20)).toBe(5000);
    expect(buretteReadingHundredths(4000, 2000)).toBe(5000);
    expect(remainingLiquidHundredths(1635)).toBe(3365);
    expect(remainingLiquidHundredths(0)).toBe(5000);
    expect(remainingLiquidHundredths(5000)).toBe(0);
    expect(trialTitreHundredths(0, 1600)).toBe(1600);
    expect(trialTitreHundredths(50, 1650)).toBe(1600);
    expect(trialTitreHundredths(100, 50)).toBe(0);
  });

  it('generates ticks every 0.05 mL with 0.10 mL majors and 0.50 mL labels', () => {
    const ticks = buretteGraduationTicks(1635, 20);
    expect(ticks.map((t) => t.hundredths)).toEqual([1615, 1620, 1625, 1630, 1635, 1640, 1645, 1650, 1655]);
    expect(ticks.every((t) => t.hundredths % 5 === 0)).toBe(true);
    const half = ticks.find((t) => t.hundredths === 1635);
    expect(half?.half).toBe(true);
    expect(half?.major).toBe(false);
    expect(half?.label).toBeNull();
    const major = ticks.find((t) => t.hundredths === 1640);
    expect(major?.major).toBe(true);
    expect(major?.label).toBeNull();
    const labelled = ticks.find((t) => t.hundredths === 1650);
    expect(labelled?.label).toBe('16.5');
  });

  it('never emits ticks outside the 0..50 mL burette', () => {
    const full = buretteGraduationTicks(2500, 3000);
    expect(full).toHaveLength(1001);
    expect(full[0]?.hundredths).toBe(0);
    expect(full[full.length - 1]?.hundredths).toBe(5000);
    const top = buretteGraduationTicks(0, 20);
    expect(top[0]?.hundredths).toBe(0);
    expect(top.every((t) => t.hundredths >= 0)).toBe(true);
    const bottom = buretteGraduationTicks(5000, 20);
    expect(bottom[bottom.length - 1]?.hundredths).toBe(5000);
    expect(bottom.every((t) => t.hundredths <= 5000)).toBe(true);
    const collapsed = buretteGraduationTicks(1635, -5);
    expect(collapsed.map((t) => t.hundredths)).toEqual([1635]);
  });
});

/* -------------------------------------------------------------------------- */

describe('Flask colour state machine', () => {
  const base = {
    deliveredHundredths: 1600,
    vTrueHundredths: 1600,
    acidAdded: true,
    temperatureC: 65,
    swirled: true,
  };

  it('stays colourless until KMnO4 is delivered', () => {
    expect(deriveFlaskState({ ...base, deliveredHundredths: 0, acidAdded: false, temperatureC: 20 })).toBe('colourless');
    expect(deriveFlaskState({ ...base, deliveredHundredths: -30 })).toBe('colourless');
  });

  it('shows a transient pink flash below the endpoint that fades on swirling', () => {
    expect(deriveFlaskState({ ...base, deliveredHundredths: 500, swirled: false })).toBe('transient-pink');
    expect(deriveFlaskState({ ...base, deliveredHundredths: 500, swirled: true })).toBe('colourless');
    expect(deriveFlaskState({ ...base, deliveredHundredths: 1500, swirled: false })).toBe('transient-pink');
    expect(deriveFlaskState({ ...base, deliveredHundredths: 1500, swirled: true })).toBe('colourless');
  });

  it('identifies the 1.00 mL transient zone just below the endpoint', () => {
    expect(isWithinOneMlBelowEndpoint(1500, 1600)).toBe(true);
    expect(isWithinOneMlBelowEndpoint(1589, 1600)).toBe(true);
    expect(isWithinOneMlBelowEndpoint(1590, 1600)).toBe(false);
    expect(isWithinOneMlBelowEndpoint(1499, 1600)).toBe(false);
    expect(isWithinOneMlBelowEndpoint(0, 1600)).toBe(false);
  });

  it('turns permanent pale pink only inside +/-0.10 mL with acid, warmth and swirling', () => {
    expect(ENDPOINT_TOLERANCE_HUNDREDTHS).toBe(10);
    for (const d of [1590, 1595, 1600, 1605, 1610]) {
      expect(deriveFlaskState({ ...base, deliveredHundredths: d, swirled: true })).toBe('pale-pink');
      expect(deriveFlaskState({ ...base, deliveredHundredths: d, swirled: false })).toBe('transient-pink');
      expect(isInEndpointBand(d, 1600)).toBe(true);
    }
    expect(isEndpointReached({ ...base, deliveredHundredths: 1600 })).toBe(true);
    expect(isEndpointReached({ ...base, deliveredHundredths: 1600, swirled: false })).toBe(false);
    expect(isInEndpointBand(1589, 1600)).toBe(false);
    expect(isInEndpointBand(1611, 1600)).toBe(false);
    expect(deriveFlaskState({ ...base, deliveredHundredths: 1589, swirled: true })).toBe('colourless');
  });

  it('requires the warm 55..75 C window for the permanent pale pink', () => {
    expect(WARM_MAX_C).toBe(75);
    expect(deriveFlaskState({ ...base, temperatureC: 55 })).toBe('pale-pink');
    expect(deriveFlaskState({ ...base, temperatureC: 75 })).toBe('pale-pink');
    expect(deriveFlaskState({ ...base, temperatureC: 76 })).toBe('transient-pink');
    expect(deriveFlaskState({ ...base, temperatureC: 54 })).toBe('muddy-brown');
  });

  it('turns deep magenta on overshoot up to +1.50 mL, then muddy brown', () => {
    expect(deriveFlaskState({ ...base, deliveredHundredths: 1611, swirled: true })).toBe('overshoot-magenta');
    expect(deriveFlaskState({ ...base, deliveredHundredths: 1750, swirled: true })).toBe('overshoot-magenta');
    expect(deriveFlaskState({ ...base, deliveredHundredths: 1751, swirled: true })).toBe('muddy-brown');
    expect(deriveFlaskState({ ...base, deliveredHundredths: 2000, swirled: true })).toBe('muddy-brown');
  });

  it('turns muddy brown when acid is missing, flask is cold with >= 2.00 mL, or severely overshot', () => {
    expect(deriveFlaskState({ ...base, acidAdded: false, deliveredHundredths: 50 })).toBe('muddy-brown');
    expect(deriveFlaskState({ ...base, acidAdded: false, deliveredHundredths: 1600 })).toBe('muddy-brown');
    expect(deriveFlaskState({ ...base, temperatureC: 27, deliveredHundredths: 199 })).toBe('colourless');
    expect(deriveFlaskState({ ...base, temperatureC: 27, deliveredHundredths: 200, swirled: true })).toBe('muddy-brown');
    expect(deriveFlaskState({ ...base, temperatureC: 54, deliveredHundredths: 1590 })).toBe('muddy-brown');
    expect(deriveFlaskState({ ...base, temperatureC: 55, deliveredHundredths: 500, swirled: true })).toBe('colourless');
  });

  it('maps every flask state to a labelled warm fill colour', () => {
    const states: FlaskState[] = ['colourless', 'transient-pink', 'pale-pink', 'overshoot-magenta', 'muddy-brown'];
    for (const state of states) {
      expect(FLASK_FILL[state]).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(FLASK_STATE_LABELS[state].length).toBeGreaterThan(3);
    }
    expect(FLASK_FILL.colourless).toBe(TITRATION_PALETTE.clearOxalic);
    expect(FLASK_FILL['pale-pink']).toBe(TITRATION_PALETTE.palePink);
  });
});

/* -------------------------------------------------------------------------- */

describe('Seeded specs, parallax and sticky stopcock determinism', () => {
  it('uses the fixed benchmark in Guided Practice and Watch How', () => {
    for (const mode of ['learn', 'auto-demo'] as const) {
      const spec = generateTitrationSpec(123456, mode);
      expect(spec).toEqual({
        n1: 0.1,
        n2True: 0.08,
        vTrueHundredths: 1600,
        massPerLitreTrue: 5.04,
        v2Ml: 20,
        equivalentWeight: 63,
      });
    }
  });

  it('rolls deterministic exam specs within the locked bounds', () => {
    const n1Values = new Set<number>();
    const vValues = new Set<number>();
    for (let seed = 1; seed <= 60; seed += 1) {
      const a = generateTitrationSpec(seed, 'exam');
      const b = generateTitrationSpec(seed, 'exam');
      expect(a).toEqual(b);
      expect(a.n1).toBeGreaterThanOrEqual(0.08);
      expect(a.n1).toBeLessThanOrEqual(0.12);
      expect(Number.isInteger(Math.round(a.n1 * 100))).toBe(true);
      expect(Math.round(a.n1 * 100)).toBeGreaterThanOrEqual(8);
      expect(Math.round(a.n1 * 100)).toBeLessThanOrEqual(12);
      expect(a.vTrueHundredths).toBeGreaterThanOrEqual(1200);
      expect(a.vTrueHundredths).toBeLessThanOrEqual(2400);
      expect(a.vTrueHundredths % 20).toBe(0);
      expect(a.n2True).toBeCloseTo(normalityFromTitre(a.n1, a.vTrueHundredths), 10);
      expect(a.massPerLitreTrue).toBeCloseTo(massPerLitreFromNormality(a.n2True), 10);
      expect(Number.isFinite(a.n2True)).toBe(true);
      expect(Number.isFinite(a.massPerLitreTrue)).toBe(true);
      n1Values.add(a.n1);
      vValues.add(a.vTrueHundredths);
    }
    expect(n1Values.size).toBe(5);
    expect(vValues.size).toBeGreaterThan(20);
  });

  it('centres parallax at zero and clamps the eye angle to +/-20 degrees', () => {
    expect(MAX_PARALLAX_DEG).toBe(20);
    expect(clampParallaxDeg(0)).toBe(0);
    expect(clampParallaxDeg(12.4)).toBe(12);
    expect(clampParallaxDeg(-99)).toBe(-20);
    expect(clampParallaxDeg(99)).toBe(20);
    expect(clampParallaxDeg(Number.NaN)).toBe(0);
    expect(parallaxShiftHundredths(15, true)).toBe(15);
    expect(parallaxShiftHundredths(0, true)).toBe(0);
    expect(parallaxShiftHundredths(15, false)).toBe(0);
    expect(parallaxShiftHundredths(50, true)).toBe(20);
    expect(apparentReadingHundredths(1590, 10, true)).toBe(1600);
    expect(apparentReadingHundredths(1590, 10, false)).toBe(1590);
    expect(apparentReadingHundredths(4995, 10, true)).toBe(5000);
  });

  it('rolls a deterministic non-zero starting eye angle only when enabled', () => {
    expect(initialParallaxDeg(99, false)).toBe(0);
    const first = initialParallaxDeg(99, true);
    expect(first).toBe(initialParallaxDeg(99, true));
    expect(first).not.toBe(0);
    expect(Math.abs(first)).toBeGreaterThanOrEqual(6);
    expect(Math.abs(first)).toBeLessThanOrEqual(14);
  });

  it('injects a deterministic sticky-stopcock bonus in [0.05, 0.15] mL only at the endpoint window', () => {
    const far = applyStickyStopcock(1000, 100, 1600, 42, true);
    expect(far).toEqual({ deliveredHundredths: 1100, requestedHundredths: 100, bonusHundredths: 0, stickyFired: false });

    const crossing = applyStickyStopcock(1545, 5, 1600, 42, true);
    expect(crossing.stickyFired).toBe(true);
    expect(crossing.requestedHundredths).toBe(5);
    expect(crossing.bonusHundredths).toBeGreaterThanOrEqual(5);
    expect(crossing.bonusHundredths).toBeLessThanOrEqual(15);
    expect(crossing.deliveredHundredths).toBe(1550 + crossing.bonusHundredths);
    expect(applyStickyStopcock(1545, 5, 1600, 42, true)).toEqual(crossing);

    // Once inside the window, later drops are normal again.
    const next = applyStickyStopcock(crossing.deliveredHundredths, 5, 1600, 42, true);
    expect(next.stickyFired).toBe(false);
    expect(next.bonusHundredths).toBe(0);
    expect(next.deliveredHundredths).toBe(crossing.deliveredHundredths + 5);

    // Disabled mess-up never fires.
    expect(applyStickyStopcock(1545, 5, 1600, 42, false)).toEqual({
      deliveredHundredths: 1550,
      requestedHundredths: 5,
      bonusHundredths: 0,
      stickyFired: false,
    });
  });

  it('keeps sticky-stopcock seeds deterministic and varied', () => {
    const bonuses = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const res = applyStickyStopcock(1540, 10, 1600, seed, true);
      expect(res.stickyFired).toBe(true);
      expect(res.bonusHundredths).toBeGreaterThanOrEqual(5);
      expect(res.bonusHundredths).toBeLessThanOrEqual(15);
      bonuses.add(res.bonusHundredths);
    }
    expect(bonuses.size).toBeGreaterThan(3);
  });
});

/* -------------------------------------------------------------------------- */

describe('Observation logging keys (chemistry catalog)', () => {
  it('builds exact row keys for a trial', () => {
    const values = trialObservationValues({ trial: 2, initialHundredths: 0, finalHundredths: 1600 });
    expect(Object.keys(values)).toEqual([
      'trial',
      'oxalic_volume',
      'burette_initial',
      'burette_final',
      'kmno4_volume',
    ]);
    expect(values).toEqual({
      trial: 2,
      oxalic_volume: '20',
      burette_initial: '0.00',
      burette_final: '16.00',
      kmno4_volume: '16.00',
    });
  });

  it('uses final minus initial for non-zero initial readings', () => {
    const values = trialObservationValues({ trial: 1, initialHundredths: 50, finalHundredths: 1650 });
    expect(values.burette_initial).toBe('0.50');
    expect(values.burette_final).toBe('16.50');
    expect(values.kmno4_volume).toBe('16.00');
  });
});

/* -------------------------------------------------------------------------- */

describe('Pre-gate, viva and honest rubric', () => {
  it('requires all four principle & procedure confirmations to unlock the gate', () => {
    expect(PRE_GATE_SECONDS).toBe(300);
    expect(PRE_GATE_ITEMS).toHaveLength(4);
    expect(countPreGateChecks(EMPTY_PRE_GATE_CHECKS)).toBe(0);
    expect(isPreGateComplete(EMPTY_PRE_GATE_CHECKS)).toBe(false);
    expect(preGateEarnedMarks(EMPTY_PRE_GATE_CHECKS)).toBe(0);

    const partial = { ...EMPTY_PRE_GATE_CHECKS, examinerSupplied: true, acidAndHeat: true, selfIndicatorUpperMeniscus: true };
    expect(countPreGateChecks(partial)).toBe(3);
    expect(isPreGateComplete(partial)).toBe(false);
    expect(preGateEarnedMarks(partial)).toBe(0);

    const complete = { ...partial, normalityFormula: true };
    expect(countPreGateChecks(complete)).toBe(4);
    expect(isPreGateComplete(complete)).toBe(true);
    expect(preGateEarnedMarks(complete)).toBe(3);
  });

  it('grades only verified lines: pre-gate 3 + viva 2 = 5 with zero NaN', () => {
    expect(CHEMISTRY_EXPERIMENT_RUBRIC.map((item) => item.id)).toEqual(['pre-gate', 'viva']);
    expect(CHEMISTRY_EXPERIMENT_RUBRIC.map((item) => item.maxMarks)).toEqual([3, 2]);

    const full = gradeTitrationAttempt({ preGateComplete: true, vivaCorrect: true, vivaAnswered: true });
    expect(full.maxTotal).toBe(5);
    expect(full.earnedTotal).toBe(5);
    expect(full.percentage).toBe(100);
    expect(full.passed).toBe(true);
    expect(full.verdict).toBe('distinction');
    expect(full.items.map((item) => item.id)).toEqual(['pre-gate', 'viva']);

    const gateOnly = gradeTitrationAttempt({ preGateComplete: true, vivaCorrect: false, vivaAnswered: true });
    expect(gateOnly.earnedTotal).toBe(3);
    expect(gateOnly.percentage).toBe(60);
    expect(gateOnly.verdict).toBe('pass');

    const vivaOnly = gradeTitrationAttempt({ preGateComplete: false, vivaCorrect: true, vivaAnswered: true });
    expect(vivaOnly.earnedTotal).toBe(2);
    expect(vivaOnly.percentage).toBe(40);
    expect(vivaOnly.verdict).toBe('needs-practice');

    const none = gradeTitrationAttempt({ preGateComplete: false, vivaCorrect: false, vivaAnswered: false });
    expect(none.earnedTotal).toBe(0);
    expect(none.verdict).toBe('empty');

    for (const result of [full, gateOnly, vivaOnly, none]) {
      expect(Number.isFinite(result.earnedTotal)).toBe(true);
      expect(Number.isFinite(result.maxTotal)).toBe(true);
      expect(Number.isFinite(result.percentage)).toBe(true);
      for (const item of result.items) {
        expect(Number.isFinite(item.earned)).toBe(true);
        expect(Number.isFinite(item.maxMarks)).toBe(true);
        expect(Number.isFinite(item.ratio)).toBe(true);
        expect(item.earned).toBeGreaterThanOrEqual(0);
        expect(item.earned).toBeLessThanOrEqual(item.maxMarks);
      }
    }
  });

  it('keeps context marks and the pending-split note out of the graded breakdown', () => {
    expect(CHEMISTRY_PAPER_TOTAL_MARKS).toBe(40);
    expect(CHEMISTRY_RECORD_BOOK_MARKS).toBe(4);
    expect(INTERNAL_SPLIT_NOTE.toLowerCase()).toContain('internal titration sub-mark split');
    expect(INTERNAL_SPLIT_NOTE).toContain('pending official DHSE circular verification');
  });

  it('builds a pass/fail practice readiness checklist (not invented marks)', () => {
    const allPass = buildReadinessChecklist({
      acidAdded: true,
      warmedIdeally: true,
      concordantCount: 2,
      normalityOk: true,
      massOk: true,
      endpointQuality: 'pale-pink',
    });
    expect(allPass.map((item) => item.id)).toEqual(['acid', 'heat', 'concordance', 'calculation', 'endpoint']);
    expect(allPass.every((item) => item.passed)).toBe(true);

    const nonePass = buildReadinessChecklist({
      acidAdded: false,
      warmedIdeally: false,
      concordantCount: 1,
      normalityOk: false,
      massOk: true,
      endpointQuality: 'overshoot',
    });
    expect(nonePass.every((item) => !item.passed)).toBe(true);
    expect(nonePass.find((item) => item.id === 'endpoint')?.detail).toContain('Overshot');

    const muddy = buildReadinessChecklist({
      acidAdded: true,
      warmedIdeally: true,
      concordantCount: 2,
      normalityOk: true,
      massOk: false,
      endpointQuality: 'muddy',
    });
    expect(muddy.find((item) => item.id === 'calculation')?.passed).toBe(false);
    expect(muddy.find((item) => item.id === 'endpoint')?.detail).toContain('MnO2');
    expect(nonePass.every((item) => typeof item.passed === 'boolean')).toBe(true);
  });

  it('picks deterministic viva prompts and keeps the guided benchmark in practice', () => {
    expect(TITRATION_VIVA_BANK).toHaveLength(4);
    expect(new Set(TITRATION_VIVA_BANK.map((v) => v.id)).size).toBe(4);
    for (const viva of TITRATION_VIVA_BANK) {
      expect(viva.correctIndex).toBeGreaterThanOrEqual(0);
      expect(viva.correctIndex).toBeLessThan(viva.options.length);
      expect(viva.options.length).toBeGreaterThanOrEqual(2);
      expect(viva.explanation.length).toBeGreaterThan(20);
    }
    const guided = pickTitrationViva(7, 'learn');
    expect(guided.id).toBe('che-01-v4');
    expect(guided.options[guided.correctIndex]).toBe('0.08 N and 5.04 g/L');

    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const a = pickTitrationViva(seed, 'exam');
      expect(a).toEqual(pickTitrationViva(seed, 'exam'));
      expect(TITRATION_VIVA_BANK).toContain(a);
      seen.add(a.id);
    }
    expect(seen.size).toBe(4);
  });
});

/* -------------------------------------------------------------------------- */

describe('Coach steps & Watch How frames', () => {
  it('provides 7 tiered micro-steps with completion triggers and mistake roasts', () => {
    expect(TITRATION_COACH_STEPS).toHaveLength(7);
    expect(new Set(TITRATION_COACH_STEPS.map((step) => step.id)).size).toBe(7);
    const completions = TITRATION_COACH_STEPS.map((step) => step.completion);
    expect(completions).toContainEqual({ type: 'action', event: 'principle_confirmed' });
    expect(completions).toContainEqual({ type: 'action', event: 'setup_complete' });
    expect(completions).toContainEqual({ type: 'action', event: 'endpoint_reached' });
    expect(completions).toContainEqual({ type: 'readings', count: 1 });
    expect(completions).toContainEqual({ type: 'readings', count: 2 });
    const malayalam = /[\u0D00-\u0D7F]/;
    for (const step of TITRATION_COACH_STEPS) {
      expect(step.targetId).toBeTruthy();
      if (typeof step.text === 'object') {
        for (const tier of ['classroom', 'chayakada', 'unfiltered'] as const) {
          expect(step.text[tier].length).toBeGreaterThan(20);
          expect(malayalam.test(step.text[tier])).toBe(false);
        }
      }
      for (const mistake of Object.values(step.mistakes ?? {})) {
        if (typeof mistake === 'object') {
          for (const tier of ['classroom', 'chayakada', 'unfiltered'] as const) {
            expect(malayalam.test(mistake[tier])).toBe(false);
          }
        }
      }
    }
    const allMistakes = TITRATION_COACH_STEPS.flatMap((step) => Object.keys(step.mistakes ?? {}));
    for (const key of ['gate_incomplete', 'forgot_acid', 'forgot_heat', 'overshot', 'no_endpoint', 'not_concordant', 'wrong_math']) {
      expect(allMistakes).toContain(key);
    }
  });

  it('provides 7 Watch How frames without "Step N:" caption prefixes', () => {
    expect(TITRATION_DEMO_FRAMES).toHaveLength(7);
    expect(new Set(TITRATION_DEMO_FRAMES.map((frame) => frame.id)).size).toBe(7);
    for (const frame of TITRATION_DEMO_FRAMES) {
      expect(frame.caption.startsWith('Step ')).toBe(false);
      expect(frame.caption.length).toBeGreaterThan(30);
    }
    const transient = TITRATION_DEMO_FRAMES[4];
    const endpoint = TITRATION_DEMO_FRAMES[5];
    const finalFrame = TITRATION_DEMO_FRAMES[6];
    // Frame 5 must sit a full 1.00 mL below the 16.00 mL endpoint shown in Frame 6.
    expect(transient?.deliveredHundredths).toBe(1500);
    expect(endpoint?.deliveredHundredths).toBe(1600);
    expect(deriveFlaskState({
      deliveredHundredths: transient?.deliveredHundredths ?? 0,
      vTrueHundredths: 1600,
      acidAdded: transient?.acidAdded ?? false,
      temperatureC: transient?.temperatureC ?? 0,
      swirled: transient?.swirled ?? false,
    })).toBe('transient-pink');
    expect(deriveFlaskState({
      deliveredHundredths: endpoint?.deliveredHundredths ?? 0,
      vTrueHundredths: 1600,
      acidAdded: endpoint?.acidAdded ?? false,
      temperatureC: endpoint?.temperatureC ?? 0,
      swirled: endpoint?.swirled ?? false,
    })).toBe('pale-pink');
    expect(finalFrame?.showResult).toBe(true);
    expect(finalFrame?.loggedTrials).toBe(2);
  });
});

/* -------------------------------------------------------------------------- */

describe('Zero-blue crimson-magenta palette', () => {
  it('exports 8 hex colours and every one passes the isBlueDominantHex gate', () => {
    const hexes = listTitrationHexes();
    expect(hexes).toHaveLength(8);
    for (const hex of [...hexes, ...Object.values(FLASK_FILL)]) {
      expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isBlueDominantHex(hex)).toBe(false);
    }
  });

  it('keeps red above blue for the KMnO4 liquid, meniscus, endpoint and overshoot colours', () => {
    const redBlue = (hex: string) => {
      const r = parseInt(hex.slice(1, 3), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return r > b;
    };
    expect(redBlue(TITRATION_PALETTE.kmno4Liquid)).toBe(true);
    expect(redBlue(TITRATION_PALETTE.kmno4Deep)).toBe(true);
    expect(redBlue(TITRATION_PALETTE.meniscusRim)).toBe(true);
    expect(redBlue(TITRATION_PALETTE.palePink)).toBe(true);
    expect(redBlue(TITRATION_PALETTE.transientPink)).toBe(true);
    expect(redBlue(TITRATION_PALETTE.overshootMagenta)).toBe(true);
    expect(redBlue(TITRATION_PALETTE.muddyBrown)).toBe(true);
    expect(redBlue(TITRATION_PALETTE.clearOxalic)).toBe(true);
  });
});
