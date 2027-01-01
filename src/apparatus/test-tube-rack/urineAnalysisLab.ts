/**
 * zoo-02 urine analysis preset for the Test Tube Rack rig (MIT License).
 *
 * One given urine sample seeded with a non-empty subset of the five abnormal constituents
 * (albumin, reducing sugar, ketone bodies, bile salts, blood) across six stations: the
 * physical examination plus the row's own five-test battery. Every option menu is a
 * fixed-order union of the possible truths (seed-independent DOM). Zoo grading mirrors
 * the live zoology siblings: a 4-checkpoint practice rubric, never invented DHSE marks.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import {
  LEARN_URINE,
  URINE_CONSTITUENT_IDS,
  URINE_CONSTITUENT_LABELS,
  URINE_STATION_IDS,
  urineStationInferenceFor,
  urineStationObservationFor,
  type UrineConstituentId,
  type UrineSpec,
  type UrineStationId,
} from './engine';
import type { RackConclusionMenuSpec, RackDemoFrame, StationSpec } from './saltAnalysisPresets';

const NOT_IDENTIFIED_YET = 'Not identified yet';

export interface UrineAnalysisPreset {
  labId: 'zoo-02-urine-analysis';
  observationKeys: readonly string[];
  stations: readonly StationSpec[];
  conclusions: readonly RackConclusionMenuSpec[];
  sampleSlots: readonly { id: string; label: string }[];
  submitLabel: string;
  coachSteps: readonly CoachStep[];
  demoFrames: readonly RackDemoFrame[];
  vivaPoolId: 'urine';
  ui: {
    stageRailLabels: readonly string[];
    benchBadge?: string;
    solutionReadyLabel: string;
    bottleRows: { top: readonly string[]; bottom: readonly string[] };
  };
}

const URINE_STATION_LABELS: Readonly<Record<UrineStationId, string>> = {
  'ttr-urn-stn-physical': 'Physical examination',
  'ttr-urn-stn-heat-coagulation': 'Heat coagulation test',
  'ttr-urn-stn-benedict': "Benedict's test",
  'ttr-urn-stn-rothera': "Rothera's test",
  'ttr-urn-stn-hay': "Hay's test",
  'ttr-urn-stn-benzidine': 'Benzidine test',
};

const URINE_STATION_META: Readonly<Record<UrineStationId, { reagent: string; hint: string }>> = {
  'ttr-urn-stn-physical': {
    reagent: 'None — colour, smell, appearance, pH',
    hint: 'Note the colour, smell and appearance (clear or turbid) and test the pH of the urine sample.',
  },
  'ttr-urn-stn-heat-coagulation': {
    reagent: 'Dilute acetic acid + heat',
    hint: 'Acidify 5 mL urine with a few drops of dilute acetic acid and heat only the upper part gently.',
  },
  'ttr-urn-stn-benedict': {
    reagent: "Benedict's reagent",
    hint: "Add 1 mL urine to 2 mL Benedict's reagent and boil in a water bath for 2 minutes.",
  },
  'ttr-urn-stn-rothera': {
    reagent: 'Ammonium sulphate + sodium nitroprusside + liquor ammonia',
    hint: 'Saturate 5 mL urine with ammonium sulphate, add sodium nitroprusside and layer liquor ammonia slowly along the side.',
  },
  'ttr-urn-stn-hay': {
    reagent: 'Sulphur powder',
    hint: 'Sprinkle a pinch of sulphur powder on the surface of the urine and see whether the particles sink.',
  },
  'ttr-urn-stn-benzidine': {
    reagent: 'Benzidine reagent + hydrogen peroxide',
    hint: 'Add benzidine reagent and hydrogen peroxide and note any blue colour.',
  },
};

/** Union menu over all 31 non-empty subsets (fixed canonical order, duplicate-free). */
function urineUnionFor(stationId: UrineStationId, kind: 'observation' | 'inference'): string[] {
  const options: string[] = [];
  // Every single-constituent subset plus the two-constituent pairing covers every truth.
  const probes: readonly UrineSpec[] = [
    ...URINE_CONSTITUENT_IDS.map((id): UrineSpec => ({ constituents: [id] })),
    { constituents: ['albumin', 'ketone-bodies'] },
  ];
  for (const spec of probes) {
    const value =
      kind === 'observation'
        ? urineStationObservationFor(spec, stationId)
        : urineStationInferenceFor(spec, stationId);
    if (value && !options.includes(value)) options.push(value);
  }
  return options;
}

const URINE_STATIONS: readonly StationSpec[] = URINE_STATION_IDS.map((stationId) => ({
  id: stationId,
  label: URINE_STATION_LABELS[stationId],
  hint: URINE_STATION_META[stationId].hint,
  reagent: URINE_STATION_META[stationId].reagent,
  observationOptions: urineUnionFor(stationId, 'observation'),
  inferenceOptions: urineUnionFor(stationId, 'inference'),
  examNeutral: true,
}));

/** Conclusion menu id per abnormal constituent. */
export const URINE_MENU_ID_OF: Readonly<Record<UrineConstituentId, string>> = {
  albumin: 'ttr-urn-conclusion-albumin',
  glucose: 'ttr-urn-conclusion-sugar',
  'ketone-bodies': 'ttr-urn-conclusion-ketone',
  'bile-salts': 'ttr-urn-conclusion-bile-salts',
  blood: 'ttr-urn-conclusion-blood',
};

/** The five tri-state Present/Absent menus (fixed option order, never seed-dependent). */
export const URN_CONCLUSIONS: readonly RackConclusionMenuSpec[] = URINE_CONSTITUENT_IDS.map(
  (id: UrineConstituentId) => ({
    id: URINE_MENU_ID_OF[id],
    label: URINE_CONSTITUENT_LABELS[id] + ' in the urine sample',
    options: [NOT_IDENTIFIED_YET, 'Present', 'Absent'],
  }),
);

/** 7 plain-string Chayakada coach steps (closed event vocabulary only). */
export const URN_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ttr-urn-physical',
    targetId: 'ttr-urn-perform-physical',
    text: 'Urine-ude *physical exam* — colour, smell, clear/turbid, pH litmus-il note cheyyu.',
    completion: { type: 'readings', count: 1 },
    mood: 'coaching',
  },
  {
    id: 'ttr-urn-heat',
    targetId: 'ttr-urn-stn-heat-coagulation',
    text: 'Dilute acetic acid iduvathinu sesham *upper part* matram heat cheyyu — white coagulum = albumin!',
    clue: 'Whole tube heat cheyyaruthu — phosphates cloud aayi confuses. Acetic acid avare solution-il vekkum.',
    completion: { type: 'readings', count: 2 },
    mood: 'coaching',
  },
  {
    id: 'ttr-urn-benedict',
    targetId: 'ttr-urn-stn-benedict',
    text: "Benedict's boil — brick-red precipitate = reducing sugar (glycosuria).",
    completion: { type: 'readings', count: 3 },
    mood: 'coaching',
  },
  {
    id: 'ttr-urn-rothera',
    targetId: 'ttr-urn-stn-rothera',
    text: "Rothera's — ammonium sulphate saturate, nitroprusside, pinne liquor ammonia *slowly along the side*; purple ring = ketone bodies.",
    completion: { type: 'readings', count: 4 },
    mood: 'coaching',
  },
  {
    id: 'ttr-urn-hay',
    targetId: 'ttr-urn-stn-hay',
    text: "Hay's test — sulphur powder sprinkling; particles *sink* aanel bile salts (surface tension kurayum).",
    completion: { type: 'readings', count: 5 },
    mood: 'coaching',
  },
  {
    id: 'ttr-urn-benzidine',
    targetId: 'ttr-urn-stn-benzidine',
    text: 'Benzidine + peroxide — blue colour varuvengil blood present.',
    completion: { type: 'readings', count: 6 },
    mood: 'coaching',
  },
  {
    id: 'ttr-urn-conclude',
    targetId: 'ttr-urn-conclusion-albumin',
    text: 'Ellaa constituent-um Present/Absent mark cheyyu — pinne viva + *Submit Attempt*!',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
];

type UrineDemoRow = {
  stationId: string;
  sampleId: string;
  observation: string;
  inference: string;
};

/** One logged demo row from the LEARN_URINE benchmark story (albumin only). */
function learnUrineRow(stationId: UrineStationId): UrineDemoRow {
  return {
    stationId,
    sampleId: 'ttr-urn-sample-given',
    observation: urineStationObservationFor(LEARN_URINE, stationId),
    inference: urineStationInferenceFor(LEARN_URINE, stationId),
  };
}

const URN_PHYSICAL_ROW = learnUrineRow('ttr-urn-stn-physical');
const URN_HEAT_ROW = learnUrineRow('ttr-urn-stn-heat-coagulation');
const URN_BENEDICT_ROW = learnUrineRow('ttr-urn-stn-benedict');
const URN_ROTHERA_ROW = learnUrineRow('ttr-urn-stn-rothera');
const URN_HAY_ROW = learnUrineRow('ttr-urn-stn-hay');
const URN_BENZIDINE_ROW = learnUrineRow('ttr-urn-stn-benzidine');

/** 6-frame Watch How choreography: the LEARN_URINE albumin story. */
export const URN_DEMO_FRAMES: readonly RackDemoFrame[] = [
  {
    id: 'ttr-urn-demo-physical',
    stationId: 'ttr-urn-stn-physical',
    sampleId: 'ttr-urn-sample-given',
    solutionReady: true,
    loggedRows: [URN_PHYSICAL_ROW],
    caption:
      'Physical examination: pale yellow urine, slightly turbid, no fruity smell; pH slightly acidic.',
  },
  {
    id: 'ttr-urn-demo-heat',
    stationId: 'ttr-urn-stn-heat-coagulation',
    sampleId: 'ttr-urn-sample-given',
    solutionReady: true,
    loggedRows: [URN_PHYSICAL_ROW, URN_HEAT_ROW],
    caption:
      'Acidified with dilute acetic acid and heated only at the top: a white coagulum forms in the heated zone — albumin present.',
  },
  {
    id: 'ttr-urn-demo-benedict',
    stationId: 'ttr-urn-stn-benedict',
    sampleId: 'ttr-urn-sample-given',
    solutionReady: true,
    loggedRows: [URN_HEAT_ROW, URN_BENEDICT_ROW],
    caption:
      "Benedict's boiled two minutes: the mixture stays clear blue — no reducing sugar.",
  },
  {
    id: 'ttr-urn-demo-rothera',
    stationId: 'ttr-urn-stn-rothera',
    sampleId: 'ttr-urn-sample-given',
    solutionReady: true,
    loggedRows: [URN_ROTHERA_ROW, URN_HAY_ROW],
    caption:
      "Rothera's shows no purple ring and the sulphur powder floats in Hay's test — no ketone bodies, no bile salts.",
  },
  {
    id: 'ttr-urn-demo-benzidine',
    stationId: 'ttr-urn-stn-benzidine',
    sampleId: 'ttr-urn-sample-given',
    solutionReady: true,
    loggedRows: [URN_BENZIDINE_ROW],
    caption: 'Benzidine with peroxide shows no blue colour — no blood.',
  },
  {
    id: 'ttr-urn-demo-conclude',
    stationId: 'ttr-urn-stn-benzidine',
    sampleId: 'ttr-urn-sample-given',
    solutionReady: true,
    loggedRows: [
      URN_PHYSICAL_ROW,
      URN_HEAT_ROW,
      URN_BENEDICT_ROW,
      URN_ROTHERA_ROW,
      URN_HAY_ROW,
      URN_BENZIDINE_ROW,
    ],
    caption: 'Mark albumin Present and the other four Absent, answer the viva and submit.',
  },
];

export const URINE_PRESET: UrineAnalysisPreset = {
  labId: 'zoo-02-urine-analysis',
  observationKeys: ['sample', 'test', 'reagent', 'observation', 'inference'],
  stations: URINE_STATIONS,
  conclusions: URN_CONCLUSIONS,
  sampleSlots: [{ id: 'ttr-urn-sample-given', label: 'Given urine sample' }],
  submitLabel: 'Submit Attempt',
  coachSteps: URN_COACH_STEPS,
  demoFrames: URN_DEMO_FRAMES,
  vivaPoolId: 'urine',
  ui: {
    stageRailLabels: ['Physical', 'Tests', 'Report'],
    benchBadge: 'Urine analysis',
    solutionReadyLabel: 'Urine sample on the bench',
    bottleRows: {
      top: ['Dil. acetic acid', "Benedict's", 'Na nitroprusside', 'Ammonium sulphate', 'Liquor ammonia', 'Sulphur powder'],
      bottom: ['Benzidine', 'Hydrogen peroxide', 'Distilled water', 'Urine sample', 'Water bath', 'Glass rod'],
    },
  },
};
