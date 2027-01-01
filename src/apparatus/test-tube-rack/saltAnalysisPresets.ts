/**
 * Typed preset layer for the Test Tube Rack rig (MIT License).
 *
 * One shared rig serves the systematic water-soluble salt analysis
 * (che-04-salt-analysis). Every station menu is the seed-independent UNION of the
 * possible observations/inferences across the 29-pair water-soluble space, in a
 * fixed order: the option-set DOM is byte-identical across exam seeds, and every
 * seeded salt's true observation and inference is always selectable.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import {
  ANION_IDS,
  ANION_LABELS,
  ANION_STATION_IDS,
  CATION_IDS,
  CATION_LABELS,
  CATION_STATION_IDS,
  SALT_PALETTE,
  SOLUBLE_SALT_PAIRS,
  listTestTubeRackHexes,
  preliminaryAppearanceFor,
  saltFormula,
  saltName,
  stationInferenceFor,
  stationLabel,
  stationObservationFor,
  type AnionId,
  type CationId,
  type SaltSpec,
  type SaltStationId,
} from './engine';
import { SALT_COACH_STEPS, SALT_DEMO_FRAMES, type SaltDemoFrame } from './saltAnalysisCoachSteps';
import type { OrganicGroupsPreset } from './organicGroupsLab';
import type { BiomoleculeTestsPreset } from './biomoleculeTestsLab';
import type { UrineAnalysisPreset } from './urineAnalysisLab';
import { ORGANIC_PRESET } from './organicGroupsLab';
import { BIO_PRESET } from './biomoleculeTestsLab';
import { URINE_PRESET } from './urineAnalysisLab';

export type TestTubeRackLabId =
  | 'che-04-salt-analysis'
  | 'che-05-organic-functional-groups'
  | 'zoo-01-biomolecule-tests'
  | 'zoo-02-urine-analysis';

export interface StationSpec {
  /** DOM id of the station option-set wrapper, e.g. ttr-stn-dilute-hcl. */
  id: string;
  /** Catalog-verbatim reagent/test name, e.g. 'Dilute HCl'. */
  label: string;
  /** One-line how-to (all modes; zero species names). */
  hint: string;
  /** Seed-independent neutral observation menu (union across the 29-pair space). */
  observationOptions: readonly string[];
  /** Seed-independent neutral inference menu. */
  inferenceOptions: readonly string[];
  /** Every station copy is exam-neutral by construction. */
  examNeutral: boolean;
  /** Catalog-verbatim reagent name for the reagent column (five-column presets only). */
  reagent?: string;
}

export interface SaltConclusionMenu {
  id: string;
  label: string;
  /** All candidates + 'Not identified yet' in fixed order — never truth-marked. */
  options: readonly string[];
}

export interface SaltFormulaInputCopy {
  label: string;
  placeholder: string;
  examPlaceholder: string;
  ariaLabel: string;
}

export interface SaltAnalysisPreset {
  labId: TestTubeRackLabId;
  /** Catalog observation column keys, exact order (parity-tested against the catalog). */
  observationKeys: readonly string[];
  stations: readonly StationSpec[];
  conclusionAnion: SaltConclusionMenu;
  conclusionCation: SaltConclusionMenu;
  formulaInput: SaltFormulaInputCopy;
  submitLabel: string;
  coachSteps: readonly CoachStep[];
  demoFrames: readonly SaltDemoFrame[];
  vivaPoolId: 'salt';
  ui: {
    saltBottleLabel: string;
    solutionReadyLabel: string;
    stageRailLabels: readonly string[];
    benchBadge?: string;
    bottleRows?: { top: readonly string[]; bottom: readonly string[] };
  };
}

/** Generic neutral conclusion menu used by the three preset labs. */
export interface RackConclusionMenuSpec {
  id: string;
  label: string;
  /** All candidates + 'Not identified yet' in fixed order — never truth-marked. */
  options: readonly string[];
}

/** Generic Watch How demo frame for the three preset labs (structurally extends SaltDemoFrame). */
export interface RackDemoFrame {
  id: string;
  stationId: string;
  /** Sample slot focused on the bench in this frame (when the lab has sample slots). */
  sampleId?: string;
  solutionReady: boolean;
  loggedRows: readonly {
    stationId: string;
    sampleId?: string;
    observation: string;
    inference: string;
  }[];
  caption: string;
}

/** Any of the four lab presets served by the shared Test Tube Rack rig. */
export type RackLabPreset =
  | SaltAnalysisPreset
  | OrganicGroupsPreset
  | BiomoleculeTestsPreset
  | UrineAnalysisPreset;

/** The 15 stations in bench order: preliminary + 5 anion reagents + confirm + zero + I..VI + confirm. */
const STATIONS_IN_ORDER: readonly SaltStationId[] = [
  'ttr-stn-preliminary',
  ...ANION_STATION_IDS,
  ...CATION_STATION_IDS,
];

const STATION_HINTS: Readonly<Record<SaltStationId, string>> = {
  'ttr-stn-preliminary': 'Note the colour and smell of the given salt; dissolve a little in distilled water.',
  'ttr-stn-dilute-hcl': 'Add dilute HCl to a pinch of the salt and warm gently; pass any gas through lime water.',
  'ttr-stn-conc-h2so4': 'Warm a pinch of the salt with conc. H₂SO₄ and note any smell or fumes.',
  'ttr-stn-bacl2': 'Add BaCl₂ solution to the salt solution, then test the precipitate with dilute HCl.',
  'ttr-stn-agno3': 'Add AgNO₃ solution to the salt solution, then test the precipitate with NH₄OH.',
  'ttr-stn-lime-water': 'Pass the gas from the dilute HCl tube into fresh lime water.',
  'ttr-stn-anion-confirm': 'Run the specific confirmatory test for the anion your observations indicate.',
  'ttr-stn-zero-group': 'Warm the original solution with NaOH and check for a gas with a characteristic smell.',
  'ttr-stn-group-1': 'Add dilute HCl to the original solution.',
  'ttr-stn-group-2': 'Pass H₂S gas through the solution acidified with dilute HCl.',
  'ttr-stn-group-3': 'Add NH₄Cl and then NH₄OH to the solution.',
  'ttr-stn-group-4': 'Pass H₂S gas through the solution made alkaline with NH₄OH.',
  'ttr-stn-group-5': 'Add (NH₄)₂CO₃ with NH₄Cl and NH₄OH to the solution.',
  'ttr-stn-group-6': 'Add (NH₄)₂HPO₄ and NH₄OH to the solution and warm.',
  'ttr-stn-cation-confirm': 'Run the specific confirmatory test for the cation your group analysis indicates.',
};

/** Every soluble pair as a full spec, so station menus are the complete union. */
const ALL_PAIR_SPECS: readonly SaltSpec[] = SOLUBLE_SALT_PAIRS.map(({ anion, cation }) => ({
  anion,
  cation,
  formula: saltFormula(anion, cation),
  name: saltName(anion, cation),
  appearance: preliminaryAppearanceFor({ anion, cation }),
}));

function uniqueMenuValues(pick: (spec: SaltSpec) => string): string[] {
  const options: string[] = [];
  for (const spec of ALL_PAIR_SPECS) {
    const value = pick(spec);
    if (value && !options.includes(value)) options.push(value);
  }
  return options;
}

function buildStation(stationId: SaltStationId): StationSpec {
  return {
    id: stationId,
    label: stationLabel(stationId),
    hint: STATION_HINTS[stationId],
    observationOptions: uniqueMenuValues((spec) => stationObservationFor(spec, stationId)),
    inferenceOptions: uniqueMenuValues((spec) => stationInferenceFor(spec, stationId)),
    examNeutral: true,
  };
}

const STATIONS: readonly StationSpec[] = STATIONS_IN_ORDER.map((stationId) => buildStation(stationId));

export const NOT_IDENTIFIED_YET = 'Not identified yet';

/** Every hex literal in the warm bench palette (engine palette union), for the zero-blue audit. */
export const TTR_PALETTE_HEXES: readonly string[] = listTestTubeRackHexes();

/** Convenience alias for the warm bench palette used by the SVG bench. */
export const TTR_PALETTE = SALT_PALETTE;

export const SALT_PRESET: SaltAnalysisPreset = {
  labId: 'che-04-salt-analysis',
  observationKeys: ['test', 'observation', 'inference'],
  stations: STATIONS,
  conclusionAnion: {
    id: 'ttr-conclusion-anion',
    label: 'Anion in the salt',
    options: [NOT_IDENTIFIED_YET, ...ANION_IDS.map((anion: AnionId) => ANION_LABELS[anion])],
  },
  conclusionCation: {
    id: 'ttr-conclusion-cation',
    label: 'Cation in the salt',
    options: [NOT_IDENTIFIED_YET, ...CATION_IDS.map((cation: CationId) => CATION_LABELS[cation])],
  },
  formulaInput: {
    label: 'Chemical formula of the salt',
    placeholder: 'e.g. ZnSO4',
    examPlaceholder: 'Formula for your selected ions',
    ariaLabel: 'Chemical formula of the salt',
  },
  submitLabel: 'Submit Attempt & Grade (2 Verified Marks)',
  coachSteps: SALT_COACH_STEPS,
  demoFrames: SALT_DEMO_FRAMES,
  vivaPoolId: 'salt',
  ui: {
    saltBottleLabel: 'Given salt',
    solutionReadyLabel: 'Clear aqueous solution ready',
    stageRailLabels: ['Salt', 'Anion', 'Cation', 'Report'],
  },
};

export const TEST_TUBE_RACK_PRESETS: Readonly<Record<TestTubeRackLabId, RackLabPreset>> = {
  'che-04-salt-analysis': SALT_PRESET,
  'che-05-organic-functional-groups': ORGANIC_PRESET,
  'zoo-01-biomolecule-tests': BIO_PRESET,
  'zoo-02-urine-analysis': URINE_PRESET,
};

/** Unknown lab ids fall back to SALT_PRESET and never crash. */
export function getTestTubeRackPreset(labId: 'che-04-salt-analysis'): SaltAnalysisPreset;
export function getTestTubeRackPreset(
  labId: 'che-05-organic-functional-groups',
): OrganicGroupsPreset;
export function getTestTubeRackPreset(labId: 'zoo-01-biomolecule-tests'): BiomoleculeTestsPreset;
export function getTestTubeRackPreset(labId: 'zoo-02-urine-analysis'): UrineAnalysisPreset;
export function getTestTubeRackPreset(labId: string): RackLabPreset;
export function getTestTubeRackPreset(labId: string): RackLabPreset {
  return TEST_TUBE_RACK_PRESETS[labId as TestTubeRackLabId] ?? SALT_PRESET;
}
