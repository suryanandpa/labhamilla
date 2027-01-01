/**
 * Pure per-lab wiring for the four Test Tube Rack labs (MIT License).
 *
 * One shared rig serves che-04 salt analysis plus the che-05, zoo-01 and zoo-02 presets.
 * Every helper here is a deterministic pure function (zero React): spec generation, viva
 * picking, station truth lookup, grading, readiness, submit metadata, reveal blocks,
 * stage derivation and station unlocking. The salt wiring delegates to the existing
 * engine functions so the che-04 DOM and behaviour stay identical.
 */
import type { ExamMode } from '@/types';
import type { ReadingValue } from '@/types/apparatus';
import type { RubricBreakdown } from '@/types/rubric';
import { formatAttemptId } from '@/utils/seededRandom';
import { ANALYSIS_STAGE_LABELS, ANALYSIS_STAGE_ORDER, deriveAnalysisStage } from './analysisStage';
import {
  ANION_LABELS,
  ANION_STATION_IDS,
  BIO_MOLECULE_LABELS,
  BIO_SAMPLE_SLOT_IDS,
  BIO_TEST_STATION_IDS,
  CATION_GROUP_OF,
  CATION_LABELS,
  CATION_WALK_STATION_IDS,
  ORGANIC_GROUP_LABELS,
  ORGANIC_SAMPLE_SLOT_IDS,
  ORGANIC_STATION_IDS,
  URINE_CONSTITUENT_IDS,
  URINE_CONSTITUENT_LABELS,
  URINE_STATION_IDS,
  URINE_TEST_STATION_IDS,
  ZOO_01_RUBRIC_NOTE,
  ZOO_02_RUBRIC_NOTE,
  bioStationInferenceFor,
  bioStationObservationFor,
  buildOrganicReadinessChecklist,
  buildSaltReadinessChecklist,
  confirmatoryForAnion,
  confirmatoryForCation,
  generateBioSpec,
  generateOrganicSpec,
  generateSaltSpec,
  generateUrineSpec,
  gradeOrganicAttempt,
  gradeSaltAttempt,
  gradeZoo01Attempt,
  gradeZoo02Attempt,
  isPositiveCationInference,
  organicStationInferenceFor,
  organicStationObservationFor,
  pickBioViva,
  pickOrganicViva,
  pickSaltViva,
  pickUrineViva,
  stationInferenceFor,
  stationObservationFor,
  urineStationInferenceFor,
  urineStationObservationFor,
  type BioGradeInput,
  type BioSpec,
  type OrganicGradeInput,
  type OrganicSpec,
  type SaltGradeInput,
  type SaltSpec,
  type SaltVivaPrompt,
  type UrineGradeInput,
  type UrineSpec,
} from './engine';
import {
  SALT_PRESET,
  type RackConclusionMenuSpec,
  type RackLabPreset,
  type SaltFormulaInputCopy,
  type TestTubeRackLabId,
} from './saltAnalysisPresets';
import { URINE_MENU_ID_OF } from './urineAnalysisLab';

/* ------------------------------- Types ----------------------------------- */

export interface RackWiringRow {
  stationId: string;
  sampleId: string;
  observation: string;
  inference: string;
}

/** Generalized attempt input shared by the four wirings (pure data, no React state). */
export interface RackAttemptInput {
  vivaCorrect: boolean;
  vivaAnswered: boolean;
  /** Active tracked rows in logging order. */
  rows: readonly RackWiringRow[];
  /** Conclusion menu id -> selected option label (null when none). */
  conclusions: Readonly<Record<string, string | null>>;
  /** Salt-only formula text (ignored by the three preset labs). */
  formulaInput: string;
}

export interface RackReadinessItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface RackGradedAttempt {
  breakdown: RubricBreakdown;
  notes: string[];
}

export type RackSpec = SaltSpec | OrganicSpec | BioSpec | UrineSpec;

export interface RackStageInput {
  /** Salt: clear solution prepared. Others: preliminary/setup station performed. */
  setupDone: boolean;
  rows: readonly RackWiringRow[];
}

export interface RackStageSpec {
  order: readonly string[];
  labels: Readonly<Record<string, string>>;
  derive(input: RackStageInput): string;
}

export interface RackReveal {
  title: string;
  ariaLabel: string;
  lines: readonly string[];
}

export interface RackLabWiring {
  labId: TestTubeRackLabId;
  /** Observation row id suffix (salt rows keep their existing prefix). */
  labSlug: string;
  generateSpec(seed: number, mode: ExamMode): RackSpec;
  pickViva(seed: number, mode: ExamMode): SaltVivaPrompt;
  observationFor(spec: RackSpec, stationId: string, sampleId: string): string;
  inferenceFor(spec: RackSpec, stationId: string, sampleId: string): string;
  grade(input: RackAttemptInput, spec: RackSpec): RackGradedAttempt;
  buildReadiness(input: RackAttemptInput, spec: RackSpec): RackReadinessItem[];
  conclusions(preset: RackLabPreset): readonly RackConclusionMenuSpec[];
  formulaInput: SaltFormulaInputCopy | null;
  stages: RackStageSpec;
  computeStationUnlocked(
    preset: RackLabPreset,
    setupDone: boolean,
    rows: readonly RackWiringRow[],
  ): Record<string, boolean>;
  buildSubmitMeta(input: RackAttemptInput, spec: RackSpec, seed: number): Record<string, ReadingValue>;
  reveal(spec: RackSpec): RackReveal;
  vivaBadge: string;
  vivaFootnote: string;
  setupFeedback: { exam: string; guided: string };
  isSubmitHighlighted(input: RackAttemptInput): boolean;
  givenBottleLabel: string;
}

/* ----------------------------- Salt wiring ------------------------------- */

const CHEMISTRY_VIVA_FOOTNOTE =
  'Verified surface: viva voce (2 marks). Qualitative performance is practice readiness only — qualitative sub-marks stay pending official circular verification.';

const SALT_PRELIMINARY_ID = 'ttr-stn-preliminary';
const SALT_ANION_CONFIRM_ID = 'ttr-stn-anion-confirm';
const SALT_CATION_CONFIRM_ID = 'ttr-stn-cation-confirm';

/** Maps the generalized input onto the existing salt grade-input shape (zero reimplementation). */
function saltGradeInputFrom(input: RackAttemptInput, spec: SaltSpec): SaltGradeInput {
  const latestByStation = new Map<string, RackWiringRow>();
  for (const row of input.rows) latestByStation.set(row.stationId, row);
  const preliminaryRow = latestByStation.get(SALT_PRELIMINARY_ID);
  const anionConfirmRow = latestByStation.get(SALT_ANION_CONFIRM_ID);
  const cationConfirmRow = latestByStation.get(SALT_CATION_CONFIRM_ID);
  const hitGroup = CATION_GROUP_OF[spec.cation];
  const requiredWalk = CATION_WALK_STATION_IDS.slice(0, hitGroup + 1);
  const cationWalkComplete = requiredWalk.every((stationId) => latestByStation.has(stationId));
  return {
    vivaCorrect: input.vivaCorrect,
    vivaAnswered: input.vivaAnswered,
    preliminaryRecorded: Boolean(preliminaryRow),
    anionSelection: input.conclusions['ttr-conclusion-anion'] ?? null,
    anionConfirmRecorded: Boolean(anionConfirmRow),
    anionInferenceMatches: Boolean(
      anionConfirmRow &&
        anionConfirmRow.inference === stationInferenceFor(spec, SALT_ANION_CONFIRM_ID),
    ),
    cationWalkComplete,
    cationSelection: input.conclusions['ttr-conclusion-cation'] ?? null,
    cationConfirmRecorded: Boolean(cationConfirmRow),
    cationInferenceMatches: Boolean(
      cationConfirmRow &&
        cationConfirmRow.inference === stationInferenceFor(spec, SALT_CATION_CONFIRM_ID),
    ),
    formulaInput: input.formulaInput,
  };
}

/**
 * Salt station unlock map, derived ONLY from the student's own recorded rows and the
 * solution-prep state (moved verbatim from the rig component): anion stations unlock
 * once the solution is ready; cation stations unlock in classic order.
 */
function computeSaltStationUnlocked(
  preset: RackLabPreset,
  setupDone: boolean,
  rows: readonly RackWiringRow[],
): Record<string, boolean> {
  const latest = new Map<string, RackWiringRow>();
  for (const row of rows) latest.set(row.stationId, row);
  const anionConfirmRecorded = latest.has(SALT_ANION_CONFIRM_ID);
  let nextWalk: string | null = null;
  let hit = false;
  for (const stationId of CATION_WALK_STATION_IDS) {
    const row = latest.get(stationId);
    if (!row) {
      nextWalk = stationId;
      break;
    }
    if (isPositiveCationInference(row.inference)) {
      hit = true;
      break;
    }
  }
  const confirmUnlocked = hit || nextWalk === null;
  const unlocked: Record<string, boolean> = {};
  for (const station of preset.stations) {
    if (station.id === SALT_PRELIMINARY_ID) unlocked[station.id] = true;
    else if ((ANION_STATION_IDS as readonly string[]).includes(station.id)) {
      unlocked[station.id] = setupDone;
    } else if (station.id === 'ttr-stn-zero-group') unlocked[station.id] = anionConfirmRecorded;
    else if (station.id === SALT_CATION_CONFIRM_ID) {
      unlocked[station.id] = anionConfirmRecorded && confirmUnlocked;
    } else unlocked[station.id] = anionConfirmRecorded && nextWalk === station.id;
  }
  return unlocked;
}

/** Light linear walk for the three preset labs: station N+1 unlocks when N has a row. */
function computeLinearStationUnlocked(
  preset: RackLabPreset,
  rows: readonly RackWiringRow[],
): Record<string, boolean> {
  const logged = new Set(rows.map((row) => row.stationId));
  const unlocked: Record<string, boolean> = {};
  preset.stations.forEach((station, index) => {
    if (index === 0) {
      unlocked[station.id] = true;
      return;
    }
    const previous = preset.stations[index - 1];
    unlocked[station.id] = Boolean(previous && logged.has(previous.id));
  });
  return unlocked;
}

const SALT_WIRING: RackLabWiring = {
  labId: 'che-04-salt-analysis',
  labSlug: 'salt',
  generateSpec: (seed, mode) => generateSaltSpec(seed, mode),
  pickViva: (seed, mode) => pickSaltViva(seed, mode),
  observationFor: (spec, stationId) => stationObservationFor(spec as SaltSpec, stationId),
  inferenceFor: (spec, stationId) => stationInferenceFor(spec as SaltSpec, stationId),
  grade: (input, spec) => {
    const saltSpec = spec as SaltSpec;
    const saltInput = saltGradeInputFrom(input, saltSpec);
    const breakdown = gradeSaltAttempt(saltInput);
    const readiness = buildSaltReadinessChecklist(saltInput, saltSpec);
    const passedCount = readiness.filter((item) => item.passed).length;
    return {
      breakdown,
      notes: ['practice-readiness-items:' + passedCount + '/' + readiness.length],
    };
  },
  buildReadiness: (input, spec) =>
    buildSaltReadinessChecklist(saltGradeInputFrom(input, spec as SaltSpec), spec as SaltSpec),
  conclusions: (preset) =>
    'conclusions' in preset ? preset.conclusions : [preset.conclusionAnion, preset.conclusionCation],
  formulaInput: SALT_PRESET.formulaInput,
  stages: {
    order: ANALYSIS_STAGE_ORDER,
    labels: ANALYSIS_STAGE_LABELS,
    derive: ({ setupDone, rows }) =>
      deriveAnalysisStage({
        solutionPrepared: setupDone,
        anionConfirmRecorded: rows.some((row) => row.stationId === SALT_ANION_CONFIRM_ID),
        cationConfirmRecorded: rows.some((row) => row.stationId === SALT_CATION_CONFIRM_ID),
      }),
  },
  computeStationUnlocked: (preset, setupDone, rows) =>
    computeSaltStationUnlocked(preset, setupDone, rows),
  buildSubmitMeta: (input, spec, seed) => {
    const saltSpec = spec as SaltSpec;
    return {
      trueAnion: ANION_LABELS[saltSpec.anion],
      trueCation: CATION_LABELS[saltSpec.cation],
      trueFormula: saltSpec.formula,
      trueName: saltSpec.name,
      selectedAnion: input.conclusions['ttr-conclusion-anion'] ?? '',
      selectedCation: input.conclusions['ttr-conclusion-cation'] ?? '',
      selectedFormula: input.formulaInput,
      attemptId: formatAttemptId(seed),
    };
  },
  reveal: (spec) => {
    const saltSpec = spec as SaltSpec;
    return {
      title: 'Reference Salt & Viva Explanation',
      ariaLabel: 'Reference salt and viva explanation',
      lines: [
        'The given salt is ' +
          saltSpec.name +
          '; formula ' +
          saltSpec.formula +
          '. Anion confirmed: ' +
          ANION_LABELS[saltSpec.anion] +
          ' — ' +
          confirmatoryForAnion(saltSpec.anion) +
          ' Cation confirmed: ' +
          CATION_LABELS[saltSpec.cation] +
          ' — ' +
          confirmatoryForCation(saltSpec.cation),
      ],
    };
  },
  vivaBadge: '2 verified marks',
  vivaFootnote: CHEMISTRY_VIVA_FOOTNOTE,
  setupFeedback: {
    exam: 'Clear aqueous solution ready.',
    guided: 'Clear aqueous solution ready — note the appearance, then record the preliminary row.',
  },
  isSubmitHighlighted: (input) =>
    input.rows.some((row) => row.stationId === SALT_CATION_CONFIRM_ID),
  givenBottleLabel: 'Given salt',
};

/* ---------------------------- Organic wiring ----------------------------- */

function organicSlotFromSampleId(sampleId: string): string {
  const slot = sampleId.replace('ttr-org-sample-', '');
  return (ORGANIC_SAMPLE_SLOT_IDS as readonly string[]).includes(slot) ? slot : '1';
}

function organicGradeInputFrom(input: RackAttemptInput): OrganicGradeInput {
  const conclusions: Record<string, string | null> = {};
  for (const slot of ORGANIC_SAMPLE_SLOT_IDS) {
    conclusions[slot] = input.conclusions['ttr-org-conclusion-' + slot] ?? null;
  }
  return {
    vivaCorrect: input.vivaCorrect,
    vivaAnswered: input.vivaAnswered,
    rows: input.rows.map((row) => ({
      stationId: row.stationId,
      sampleSlot: organicSlotFromSampleId(row.sampleId),
      observation: row.observation,
      inference: row.inference,
    })),
    conclusions,
  };
}

const ORGANIC_WIRING: RackLabWiring = {
  labId: 'che-05-organic-functional-groups',
  labSlug: 'organic',
  generateSpec: (seed, mode) => generateOrganicSpec(seed, mode),
  pickViva: (seed, mode) => pickOrganicViva(seed, mode),
  observationFor: (spec, stationId, sampleId) =>
    organicStationObservationFor(spec as OrganicSpec, stationId, organicSlotFromSampleId(sampleId)),
  inferenceFor: (spec, stationId, sampleId) =>
    organicStationInferenceFor(spec as OrganicSpec, stationId, organicSlotFromSampleId(sampleId)),
  grade: (input, spec) => {
    const organicInput = organicGradeInputFrom(input);
    const breakdown = gradeOrganicAttempt(organicInput);
    const readiness = buildOrganicReadinessChecklist(organicInput, spec as OrganicSpec);
    const passedCount = readiness.filter((item) => item.passed).length;
    return {
      breakdown,
      notes: ['practice-readiness-items:' + passedCount + '/' + readiness.length],
    };
  },
  buildReadiness: (input, spec) =>
    buildOrganicReadinessChecklist(organicGradeInputFrom(input), spec as OrganicSpec),
  conclusions: (preset) => ('conclusions' in preset ? preset.conclusions : []),
  formulaInput: null,
  stages: {
    order: ['samples', 'screening', 'report'],
    labels: { samples: 'Samples', screening: 'Screening', report: 'Report' },
    derive: ({ rows }) => {
      const logged = new Set(rows.map((row) => row.stationId));
      if (!logged.has('ttr-org-stn-preliminary')) return 'samples';
      const allScreening = ORGANIC_STATION_IDS.every(
        (stationId) => stationId === 'ttr-org-stn-preliminary' || logged.has(stationId),
      );
      return allScreening ? 'report' : 'screening';
    },
  },
  computeStationUnlocked: (preset, _setupDone, rows) => computeLinearStationUnlocked(preset, rows),
  buildSubmitMeta: (input, spec, seed) => {
    const organicSpec = spec as OrganicSpec;
    const trueAssignment: Record<string, string> = {};
    const selectedAssignment: Record<string, string> = {};
    for (const slot of ORGANIC_SAMPLE_SLOT_IDS) {
      trueAssignment[slot] = ORGANIC_GROUP_LABELS[organicSpec.assignment[slot]];
      selectedAssignment[slot] = input.conclusions['ttr-org-conclusion-' + slot] ?? '';
    }
    return {
      trueAssignment: JSON.stringify(trueAssignment),
      selectedAssignment: JSON.stringify(selectedAssignment),
      attemptId: formatAttemptId(seed),
    };
  },
  reveal: (spec) => {
    const organicSpec = spec as OrganicSpec;
    return {
      title: 'Reference Functional Groups & Viva Explanation',
      ariaLabel: 'Reference functional groups and viva explanation',
      lines: ORGANIC_SAMPLE_SLOT_IDS.map(
        (slot) => 'Sample ' + slot + ': ' + ORGANIC_GROUP_LABELS[organicSpec.assignment[slot]],
      ),
    };
  },
  vivaBadge: '2 verified marks',
  vivaFootnote: CHEMISTRY_VIVA_FOOTNOTE,
  setupFeedback: {
    exam: 'Sample ready.',
    guided: 'Sample ready — note the colour and smell, then record the preliminary row.',
  },
  isSubmitHighlighted: (input) =>
    ORGANIC_SAMPLE_SLOT_IDS.every((slot) => Boolean(input.conclusions['ttr-org-conclusion-' + slot])),
  givenBottleLabel: 'Five organic samples',
};

/* ------------------------------ Bio wiring ------------------------------- */

function bioSlotFromSampleId(sampleId: string): string {
  const slot = sampleId.replace('ttr-bio-sample-', '').toUpperCase();
  return (BIO_SAMPLE_SLOT_IDS as readonly string[]).includes(slot) ? slot : 'A';
}

function bioGradeInputFrom(input: RackAttemptInput, spec: BioSpec): BioGradeInput {
  const pairKeys = new Set<string>();
  for (const row of input.rows) {
    if ((BIO_TEST_STATION_IDS as readonly string[]).includes(row.stationId)) {
      pairKeys.add(row.stationId + ':' + bioSlotFromSampleId(row.sampleId));
    }
  }
  const allPairsRecorded = BIO_TEST_STATION_IDS.every((stationId) =>
    BIO_SAMPLE_SLOT_IDS.every((slot) => pairKeys.has(stationId + ':' + slot)),
  );
  const observationsMatch =
    input.rows.length > 0 &&
    input.rows.every(
      (row) =>
        row.observation ===
        bioStationObservationFor(spec, row.stationId, bioSlotFromSampleId(row.sampleId)),
    );
  const identificationsCorrect = (['A', 'B', 'C'] as const).every(
    (slot) =>
      input.conclusions['ttr-bio-conclusion-' + slot.toLowerCase()] ===
      BIO_MOLECULE_LABELS[spec.assignment[slot]],
  );
  return {
    vivaCorrect: input.vivaCorrect,
    vivaAnswered: input.vivaAnswered,
    allPairsRecorded,
    observationsMatch,
    identificationsCorrect,
  };
}

function bioReadinessFrom(input: BioGradeInput): RackReadinessItem[] {
  return [
    {
      id: 'practice-bio-tests',
      label: 'Every test run on every sample',
      passed: input.allPairsRecorded,
      detail: input.allPairsRecorded
        ? 'All 12 test x sample rows are recorded.'
        : "Run iodine, Benedict's and Biuret tests on samples A–D and log every row.",
    },
    {
      id: 'practice-bio-observations',
      label: 'Observations match the bench',
      passed: input.observationsMatch,
      detail: input.observationsMatch
        ? 'Every logged observation matches the bench output.'
        : 'Log observations that match the bench output for each row.',
    },
    {
      id: 'practice-bio-identify',
      label: 'Samples A, B and C identified',
      passed: input.identificationsCorrect,
      detail: input.identificationsCorrect
        ? 'Samples A, B and C are correctly identified.'
        : 'Select the correct biomolecule for samples A, B and C.',
    },
    {
      id: 'practice-bio-viva',
      label: 'Quick viva answered correctly',
      passed: input.vivaCorrect,
      detail: input.vivaCorrect
        ? 'Quick viva answered correctly.'
        : 'Answer the quick viva self-check.',
    },
  ];
}

const BIO_WIRING: RackLabWiring = {
  labId: 'zoo-01-biomolecule-tests',
  labSlug: 'bio',
  generateSpec: (seed, mode) => generateBioSpec(seed, mode),
  pickViva: (seed, mode) => pickBioViva(seed, mode),
  observationFor: (spec, stationId, sampleId) =>
    bioStationObservationFor(spec as BioSpec, stationId, bioSlotFromSampleId(sampleId)),
  inferenceFor: (spec, stationId, sampleId) =>
    bioStationInferenceFor(spec as BioSpec, stationId, bioSlotFromSampleId(sampleId)),
  grade: (input, spec) => {
    const result = gradeZoo01Attempt(bioGradeInputFrom(input, spec as BioSpec));
    return { breakdown: result.breakdown, notes: [...result.notes, result.readinessLabel] };
  },
  buildReadiness: (input, spec) => bioReadinessFrom(bioGradeInputFrom(input, spec as BioSpec)),
  conclusions: (preset) => ('conclusions' in preset ? preset.conclusions : []),
  formulaInput: null,
  stages: {
    order: ['setup', 'tests', 'report'],
    labels: { setup: 'Setup', tests: 'Tests', report: 'Report' },
    derive: ({ rows }) => {
      const logged = new Set(rows.map((row) => row.stationId));
      if (!logged.has('ttr-bio-stn-preliminary')) return 'setup';
      const allTests = BIO_TEST_STATION_IDS.every((stationId) => logged.has(stationId));
      return allTests ? 'report' : 'tests';
    },
  },
  computeStationUnlocked: (preset, _setupDone, rows) => computeLinearStationUnlocked(preset, rows),
  buildSubmitMeta: (input, spec, seed) => {
    const bioSpec = spec as BioSpec;
    const trueAssignment: Record<string, string> = {};
    for (const slot of BIO_SAMPLE_SLOT_IDS) {
      trueAssignment[slot] = BIO_MOLECULE_LABELS[bioSpec.assignment[slot]];
    }
    const selectedAssignment: Record<string, string> = {};
    for (const slot of ['A', 'B', 'C'] as const) {
      selectedAssignment[slot] = input.conclusions['ttr-bio-conclusion-' + slot.toLowerCase()] ?? '';
    }
    return {
      trueAssignment: JSON.stringify(trueAssignment),
      selectedAssignment: JSON.stringify(selectedAssignment),
      attemptId: formatAttemptId(seed),
    };
  },
  reveal: (spec) => {
    const bioSpec = spec as BioSpec;
    return {
      title: 'Reference Biomolecules & Viva Explanation',
      ariaLabel: 'Reference biomolecules and viva explanation',
      lines: BIO_SAMPLE_SLOT_IDS.map(
        (slot) => 'Sample ' + slot + ': ' + BIO_MOLECULE_LABELS[bioSpec.assignment[slot]],
      ),
    };
  },
  vivaBadge: 'Practice self-check',
  vivaFootnote: ZOO_01_RUBRIC_NOTE,
  setupFeedback: {
    exam: 'Sample ready.',
    guided: 'Sample tube ready — note the sample code, then run the chemical tests.',
  },
  isSubmitHighlighted: (input) =>
    (['a', 'b', 'c'] as const).every((slot) => Boolean(input.conclusions['ttr-bio-conclusion-' + slot])),
  givenBottleLabel: 'Samples A–D',
};

/* ----------------------------- Urine wiring ------------------------------ */

function urineGradeInputFrom(input: RackAttemptInput, spec: UrineSpec): UrineGradeInput {
  const logged = new Set(input.rows.map((row) => row.stationId));
  const allStationsRecorded = URINE_STATION_IDS.every((stationId) => logged.has(stationId));
  const observationsMatch =
    input.rows.length > 0 &&
    input.rows.every(
      (row) => row.observation === urineStationObservationFor(spec, row.stationId),
    );
  const verdictsCorrect = URINE_CONSTITUENT_IDS.every((id) => {
    const expected = spec.constituents.includes(id) ? 'Present' : 'Absent';
    return input.conclusions[URINE_MENU_ID_OF[id]] === expected;
  });
  return {
    vivaCorrect: input.vivaCorrect,
    vivaAnswered: input.vivaAnswered,
    allStationsRecorded,
    observationsMatch,
    verdictsCorrect,
  };
}

function urineReadinessFrom(input: UrineGradeInput): RackReadinessItem[] {
  return [
    {
      id: 'practice-urn-walk',
      label: 'Physical exam and all five tests recorded',
      passed: input.allStationsRecorded,
      detail: input.allStationsRecorded
        ? 'The physical examination and all five constituent tests are recorded.'
        : 'Record the physical examination and all five constituent tests.',
    },
    {
      id: 'practice-urn-observations',
      label: 'Observations match the bench',
      passed: input.observationsMatch,
      detail: input.observationsMatch
        ? 'Every logged observation matches the bench output.'
        : 'Log observations that match the bench output for each row.',
    },
    {
      id: 'practice-urn-identify',
      label: 'All five Present/Absent verdicts match',
      passed: input.verdictsCorrect,
      detail: input.verdictsCorrect
        ? 'All five Present/Absent verdicts match the bench.'
        : 'Mark every constituent Present or Absent correctly.',
    },
    {
      id: 'practice-urn-viva',
      label: 'Quick viva answered correctly',
      passed: input.vivaCorrect,
      detail: input.vivaCorrect
        ? 'Quick viva answered correctly.'
        : 'Answer the quick viva self-check.',
    },
  ];
}

const URINE_WIRING: RackLabWiring = {
  labId: 'zoo-02-urine-analysis',
  labSlug: 'urine',
  generateSpec: (seed, mode) => generateUrineSpec(seed, mode),
  pickViva: (seed, mode) => pickUrineViva(seed, mode),
  observationFor: (spec, stationId) => urineStationObservationFor(spec as UrineSpec, stationId),
  inferenceFor: (spec, stationId) => urineStationInferenceFor(spec as UrineSpec, stationId),
  grade: (input, spec) => {
    const result = gradeZoo02Attempt(urineGradeInputFrom(input, spec as UrineSpec));
    return { breakdown: result.breakdown, notes: [...result.notes, result.readinessLabel] };
  },
  buildReadiness: (input, spec) => urineReadinessFrom(urineGradeInputFrom(input, spec as UrineSpec)),
  conclusions: (preset) => ('conclusions' in preset ? preset.conclusions : []),
  formulaInput: null,
  stages: {
    order: ['physical', 'tests', 'report'],
    labels: { physical: 'Physical', tests: 'Tests', report: 'Report' },
    derive: ({ rows }) => {
      const logged = new Set(rows.map((row) => row.stationId));
      if (!logged.has('ttr-urn-stn-physical')) return 'physical';
      const allTests = URINE_TEST_STATION_IDS.every((stationId) => logged.has(stationId));
      return allTests ? 'report' : 'tests';
    },
  },
  computeStationUnlocked: (preset, _setupDone, rows) => computeLinearStationUnlocked(preset, rows),
  buildSubmitMeta: (input, spec, seed) => {
    const urineSpec = spec as UrineSpec;
    const trueConstituents = urineSpec.constituents.map((id) => URINE_CONSTITUENT_LABELS[id]);
    const selectedConstituents = URINE_CONSTITUENT_IDS.filter(
      (id) => input.conclusions[URINE_MENU_ID_OF[id]] === 'Present',
    ).map((id) => URINE_CONSTITUENT_LABELS[id]);
    return {
      trueConstituents: JSON.stringify(trueConstituents),
      selectedConstituents: JSON.stringify(selectedConstituents),
      attemptId: formatAttemptId(seed),
    };
  },
  reveal: (spec) => {
    const urineSpec = spec as UrineSpec;
    return {
      title: 'Reference Abnormal Constituents & Viva Explanation',
      ariaLabel: 'Reference abnormal constituents and viva explanation',
      lines: URINE_CONSTITUENT_IDS.map(
        (id) =>
          URINE_CONSTITUENT_LABELS[id] +
          ': ' +
          (urineSpec.constituents.includes(id) ? 'Present' : 'Absent'),
      ),
    };
  },
  vivaBadge: 'Practice self-check',
  vivaFootnote: ZOO_02_RUBRIC_NOTE,
  setupFeedback: {
    exam: 'Sample ready.',
    guided: 'Urine sample ready — note the physical examination, then run the five tests.',
  },
  isSubmitHighlighted: (input) =>
    URINE_CONSTITUENT_IDS.every((id) => Boolean(input.conclusions[URINE_MENU_ID_OF[id]])),
  givenBottleLabel: 'Given urine sample',
};

/* ------------------------------- Registry -------------------------------- */

const RACK_LAB_WIRINGS: Readonly<Record<TestTubeRackLabId, RackLabWiring>> = {
  'che-04-salt-analysis': SALT_WIRING,
  'che-05-organic-functional-groups': ORGANIC_WIRING,
  'zoo-01-biomolecule-tests': BIO_WIRING,
  'zoo-02-urine-analysis': URINE_WIRING,
};

/** Unknown lab ids fall back to the salt wiring and never crash. */
export function getRackLabWiring(labId: string): RackLabWiring {
  return RACK_LAB_WIRINGS[labId as TestTubeRackLabId] ?? SALT_WIRING;
}
