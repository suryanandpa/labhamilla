/**
 * che-05 organic functional groups preset for the Test Tube Rack rig (MIT License).
 *
 * Seven stations over five sample slots: the seeded assignment is a permutation of the
 * five groups (carboxylic acid, phenol, aniline, aldehyde, ketone). Every option menu is
 * a fixed-order union of the possible truths, so the option-set DOM is seed-independent.
 * Coach copy is plain-string Chayakada (zero Malayalam Unicode, zero tone tiers).
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import {
  LEARN_ORGANIC,
  ORGANIC_GROUP_IDS,
  ORGANIC_GROUP_LABELS,
  ORGANIC_SAMPLE_SLOT_IDS,
  ORGANIC_SAMPLE_SLOTS,
  ORGANIC_STATION_IDS,
  ORGANIC_STATION_LABELS,
  organicStationInferenceFor,
  organicStationObservationFor,
  type OrganicGroupId,
  type OrganicSampleSlot,
  type OrganicSpec,
  type OrganicStationId,
} from './engine';
import type { RackConclusionMenuSpec, RackDemoFrame, StationSpec } from './saltAnalysisPresets';

const NOT_IDENTIFIED_YET = 'Not identified yet';

export interface OrganicGroupsPreset {
  labId: 'che-05-organic-functional-groups';
  observationKeys: readonly string[];
  stations: readonly StationSpec[];
  conclusions: readonly RackConclusionMenuSpec[];
  sampleSlots: readonly { id: string; label: string }[];
  submitLabel: string;
  coachSteps: readonly CoachStep[];
  demoFrames: readonly RackDemoFrame[];
  vivaPoolId: 'organic';
  ui: {
    stageRailLabels: readonly string[];
    benchBadge?: string;
    solutionReadyLabel: string;
    bottleRows: { top: readonly string[]; bottom: readonly string[] };
  };
}

/** Every group as the sole member of every slot, so each station menu is the full union. */
const ALL_GROUP_SPECS: readonly OrganicSpec[] = ORGANIC_GROUP_IDS.map((group) => ({
  assignment: { '1': group, '2': group, '3': group, '4': group, '5': group },
}));

function organicMenu(kind: 'observation' | 'inference', stationId: OrganicStationId): string[] {
  const options: string[] = [];
  for (const spec of ALL_GROUP_SPECS) {
    const value =
      kind === 'observation'
        ? organicStationObservationFor(spec, stationId, '1')
        : organicStationInferenceFor(spec, stationId, '1');
    if (value && !options.includes(value)) options.push(value);
  }
  return options;
}

const ORGANIC_STATION_META: Readonly<Record<OrganicStationId, { reagent: string; hint: string }>> = {
  'ttr-org-stn-preliminary': {
    reagent: 'None — note colour and smell',
    hint: 'Note the colour and smell of each of the five samples; log one preliminary row per sample.',
  },
  'ttr-org-stn-litmus-nahco3': {
    reagent: 'Blue litmus + NaHCO₃',
    hint: 'Test the sample with blue litmus paper, then add a pinch of NaHCO₃ and watch for effervescence.',
  },
  'ttr-org-stn-fecl3': {
    reagent: 'Neutral FeCl₃',
    hint: 'Add neutral FeCl₃ solution to the sample and note any colour change.',
  },
  'ttr-org-stn-isocyanide': {
    reagent: 'CHCl₃ + alcoholic KOH',
    hint: 'Warm the sample with CHCl₃ and alcoholic KOH and note any offensive smell.',
  },
  'ttr-org-stn-dye': {
    reagent: 'Diazotised sulphanilic acid + β-naphthol',
    hint: 'Run the confirmatory dye test with diazotised sulphanilic acid and β-naphthol.',
  },
  'ttr-org-stn-dnp': {
    reagent: '2,4-DNP',
    hint: 'Add 2,4-DNP reagent to the sample and note any precipitate.',
  },
  'ttr-org-stn-fehling': {
    reagent: "Fehling's / Tollens' / Schiff's",
    hint: "Warm with Fehling's solution, then try Tollens' and Schiff's reagents to separate aldehyde from ketone.",
  },
};

const ORGANIC_STATIONS: readonly StationSpec[] = ORGANIC_STATION_IDS.map((stationId) => ({
  id: stationId,
  label: ORGANIC_STATION_LABELS[stationId],
  hint: ORGANIC_STATION_META[stationId].hint,
  reagent: ORGANIC_STATION_META[stationId].reagent,
  observationOptions: organicMenu('observation', stationId),
  inferenceOptions: organicMenu('inference', stationId),
  examNeutral: true,
}));

/** Five neutral fixed-order group menus (one per sample slot). */
export const ORGANIC_CONCLUSIONS: readonly RackConclusionMenuSpec[] = ORGANIC_SAMPLE_SLOT_IDS.map(
  (slot) => ({
    id: 'ttr-org-conclusion-' + slot,
    label: 'Sample ' + slot + ' functional group',
    options: [
      NOT_IDENTIFIED_YET,
      ...ORGANIC_GROUP_IDS.map((group: OrganicGroupId) => ORGANIC_GROUP_LABELS[group]),
    ],
  }),
);

/** 7 plain-string Chayakada coach steps (closed event vocabulary only). */
export const ORGANIC_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ttr-org-preliminary',
    targetId: 'ttr-org-perform-preliminary',
    text: 'Aadyam five samples-ude *colour and smell* ellam note cheyyu — preliminary row-il each sample log cheyyan marakkilla!',
    clue: 'Sharp acidic smell aanu acid family-ude wink; medicinal smell phenol range-il — still, chemical test thanne final word.',
    completion: { type: 'action', event: 'setup_complete' },
    mood: 'coaching',
  },
  {
    id: 'ttr-org-litmus',
    targetId: 'ttr-org-stn-litmus-nahco3',
    text: 'Blue litmus + NaHCO₃ idu — red turn + brisk effervescence undel *carboxylic acid* confirmed; remaining samples mati.',
    clue: 'Effervescence illa engil aa sample acid branch-il ninnu fully maari.',
    completion: { type: 'readings', count: 10 },
    mood: 'coaching',
  },
  {
    id: 'ttr-org-fecl3',
    targetId: 'ttr-org-stn-fecl3',
    text: 'Remaining samples-il *neutral FeCl₃* — violet colour varuvengil *phenol* aanu.',
    clue: 'Violet illa engil phenol allenkil — aniline check cheyyan ready aakku.',
    completion: { type: 'readings', count: 14 },
    mood: 'coaching',
  },
  {
    id: 'ttr-org-isocyanide',
    targetId: 'ttr-org-stn-isocyanide',
    text: 'CHCl₃ + alcoholic KOH-il warm cheyyu — offensive *isocyanide* smell aanu aniline-ude signature!',
    mistakes: {
      wrong_reading:
        'Observation menu-il ninnu kaanunna effect mathram select cheyyu.',
    },
    completion: { type: 'readings', count: 17 },
    mood: 'coaching',
  },
  {
    id: 'ttr-org-dye',
    targetId: 'ttr-org-stn-dye',
    text: 'Dye test — diazotised sulphanilic acid + β-naphthol — phenol and aniline confirm cheyyunna *confirmatory* step; orange vs orange-red dye kaanu.',
    completion: { type: 'readings', count: 19 },
    mood: 'coaching',
  },
  {
    id: 'ttr-org-dnp',
    targetId: 'ttr-org-stn-dnp',
    text: "Ippo *2,4-DNP* — orange-red precipitate varuvengil aldehyde or ketone branch; pinne Fehling's / Tollens' / Schiff's-il aldehyde confirm cheyyu.",
    clue: "DNP positive + Fehling's negative = ketone; Fehling's red-brown = aldehyde.",
    completion: { type: 'readings', count: 21 },
    mood: 'coaching',
  },
  {
    id: 'ttr-org-conclude',
    targetId: 'ttr-org-conclusion-1',
    text: 'Five conclusions select cheyyu — each sample-ude group; pinne viva answer cheythu *Submit Attempt* adi!',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
];

type OrganicDemoRow = {
  stationId: string;
  sampleId: string;
  observation: string;
  inference: string;
};

/** One logged demo row from the LEARN_ORGANIC benchmark story. */
function learnOrganicRow(
  stationId: OrganicStationId,
  slot: OrganicSampleSlot,
): OrganicDemoRow {
  return {
    stationId,
    sampleId: 'ttr-org-sample-' + slot,
    observation: organicStationObservationFor(LEARN_ORGANIC, stationId, slot),
    inference: organicStationInferenceFor(LEARN_ORGANIC, stationId, slot),
  };
}

/** 6-frame Watch How choreography: the LEARN_ORGANIC story. */
export const ORGANIC_DEMO_FRAMES: readonly RackDemoFrame[] = [
  {
    id: 'ttr-org-demo-preliminary',
    stationId: 'ttr-org-stn-preliminary',
    sampleId: 'ttr-org-sample-2',
    solutionReady: true,
    loggedRows: [learnOrganicRow('ttr-org-stn-preliminary', '2')],
    caption:
      "Note each sample's colour and smell: sample 2 already smells medicinal — but the tests decide, not the nose.",
  },
  {
    id: 'ttr-org-demo-litmus',
    stationId: 'ttr-org-stn-litmus-nahco3',
    sampleId: 'ttr-org-sample-1',
    solutionReady: true,
    loggedRows: [learnOrganicRow('ttr-org-stn-litmus-nahco3', '1')],
    caption:
      'Sample 1 turns blue litmus red and effervesces briskly with NaHCO₃ — carboxylic acid confirmed.',
  },
  {
    id: 'ttr-org-demo-fecl3',
    stationId: 'ttr-org-stn-fecl3',
    sampleId: 'ttr-org-sample-2',
    solutionReady: true,
    loggedRows: [learnOrganicRow('ttr-org-stn-fecl3', '2')],
    caption: 'Neutral FeCl₃ on the remaining samples: sample 2 gives the violet colour — phenol.',
  },
  {
    id: 'ttr-org-demo-isocyanide',
    stationId: 'ttr-org-stn-isocyanide',
    sampleId: 'ttr-org-sample-3',
    solutionReady: true,
    loggedRows: [
      learnOrganicRow('ttr-org-stn-isocyanide', '3'),
      learnOrganicRow('ttr-org-stn-dye', '2'),
      learnOrganicRow('ttr-org-stn-dye', '3'),
    ],
    caption:
      'Sample 3 warmed with CHCl₃ and alcoholic KOH releases the offensive isocyanide smell — aniline; the dye test confirms both 2 and 3.',
  },
  {
    id: 'ttr-org-demo-dnp',
    stationId: 'ttr-org-stn-dnp',
    sampleId: 'ttr-org-sample-4',
    solutionReady: true,
    loggedRows: [
      learnOrganicRow('ttr-org-stn-dnp', '4'),
      learnOrganicRow('ttr-org-stn-dnp', '5'),
    ],
    caption:
      '2,4-DNP drops an orange-red precipitate in samples 4 and 5 — an aldehyde and a ketone.',
  },
  {
    id: 'ttr-org-demo-fehling',
    stationId: 'ttr-org-stn-fehling',
    sampleId: 'ttr-org-sample-4',
    solutionReady: true,
    loggedRows: [
      learnOrganicRow('ttr-org-stn-fehling', '4'),
      learnOrganicRow('ttr-org-stn-fehling', '5'),
    ],
    caption:
      "Fehling's turns red-brown only in sample 4 — aldehyde; sample 5 shows no reaction — ketone. Set all five conclusions and submit.",
  },
];

export const ORGANIC_PRESET: OrganicGroupsPreset = {
  labId: 'che-05-organic-functional-groups',
  observationKeys: ['sample', 'test', 'reagent', 'observation', 'inference'],
  stations: ORGANIC_STATIONS,
  conclusions: ORGANIC_CONCLUSIONS,
  sampleSlots: ORGANIC_SAMPLE_SLOTS,
  submitLabel: 'Submit Attempt & Grade (2 Verified Marks)',
  coachSteps: ORGANIC_COACH_STEPS,
  demoFrames: ORGANIC_DEMO_FRAMES,
  vivaPoolId: 'organic',
  ui: {
    stageRailLabels: ['Samples', 'Screening', 'Report'],
    benchBadge: 'Organic functional groups',
    solutionReadyLabel: 'Five samples on the bench',
    bottleRows: {
      top: ['Blue litmus', 'NaHCO₃', 'Neutral FeCl₃', 'CHCl₃', 'Alc. KOH', '2,4-DNP'],
      bottom: ["Fehling's", "Tollens'", "Schiff's", 'Sulphanilic', 'β-Naphthol', 'Water bath'],
    },
  },
};
