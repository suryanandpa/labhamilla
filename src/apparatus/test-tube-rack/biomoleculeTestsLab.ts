/**
 * zoo-01 biomolecule tests preset for the Test Tube Rack rig (MIT License).
 *
 * Four stations over samples A–D: A, B and C hold a permutation of starch, glucose and
 * protein; D is always the distilled-water control. Every option menu is a fixed-order
 * union of the possible truths (seed-independent DOM). Zoo grading mirrors the live
 * zoology siblings: a 4-checkpoint practice rubric, never invented DHSE marks.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import {
  BIO_ASSIGNMENTS,
  BIO_MOLECULE_LABELS,
  BIO_SAMPLE_SLOTS,
  BIO_SAMPLE_SLOT_IDS,
  BIO_STATION_IDS,
  LEARN_BIO,
  bioStationInferenceFor,
  bioStationObservationFor,
  type BioSampleSlot,
  type BioSpec,
  type BioStationId,
} from './engine';
import type { RackConclusionMenuSpec, RackDemoFrame, StationSpec } from './saltAnalysisPresets';

const NOT_IDENTIFIED_YET = 'Not identified yet';

export interface BiomoleculeTestsPreset {
  labId: 'zoo-01-biomolecule-tests';
  observationKeys: readonly string[];
  stations: readonly StationSpec[];
  conclusions: readonly RackConclusionMenuSpec[];
  sampleSlots: readonly { id: string; label: string }[];
  submitLabel: string;
  coachSteps: readonly CoachStep[];
  demoFrames: readonly RackDemoFrame[];
  vivaPoolId: 'bio';
  ui: {
    stageRailLabels: readonly string[];
    benchBadge?: string;
    solutionReadyLabel: string;
    bottleRows: { top: readonly string[]; bottom: readonly string[] };
  };
}

const BIO_STATION_LABELS: Readonly<Record<BioStationId, string>> = {
  'ttr-bio-stn-preliminary': 'Preliminary',
  'ttr-bio-stn-iodine': 'Iodine test',
  'ttr-bio-stn-benedict': "Benedict's test",
  'ttr-bio-stn-biuret': 'Biuret test',
};

const BIO_STATION_META: Readonly<
  Record<BioStationId, { reagent: string; hint: string }>
> = {
  'ttr-bio-stn-preliminary': {
    reagent: 'None — note the sample codes',
    hint: 'Set out samples A–D and note that D is the distilled-water control.',
  },
  'ttr-bio-stn-iodine': {
    reagent: 'Iodine solution',
    hint: 'Add 2–3 drops of iodine solution to the sample at room temperature and note the colour.',
  },
  'ttr-bio-stn-benedict': {
    reagent: "Benedict's reagent",
    hint: "Add 1 mL of sample to 2 mL Benedict's reagent and heat in a boiling water bath for 2–3 minutes.",
  },
  'ttr-bio-stn-biuret': {
    reagent: 'NaOH + 1% CuSO₄ (dropwise)',
    hint: 'Add 2 mL NaOH to 2 mL of sample, then 2–3 drops of 1% CuSO₄ dropwise and note the colour.',
  },
};

/**
 * Union menu over the 6 fixed assignments x the 4 sample slots: every (spec, sample)
 * truth appears, so each station menu is the complete fixed-order union.
 */
function bioUnionFor(stationId: BioStationId, kind: 'observation' | 'inference'): string[] {
  const options: string[] = [];
  for (const assignment of BIO_ASSIGNMENTS) {
    const spec: BioSpec = { assignment };
    for (const slot of BIO_SAMPLE_SLOT_IDS) {
      const value =
        kind === 'observation'
          ? bioStationObservationFor(spec, stationId, slot)
          : bioStationInferenceFor(spec, stationId, slot);
      if (value && !options.includes(value)) options.push(value);
    }
  }
  return options;
}

const BIO_STATIONS: readonly StationSpec[] = BIO_STATION_IDS.map((stationId) => ({
  id: stationId,
  label: BIO_STATION_LABELS[stationId],
  hint: BIO_STATION_META[stationId].hint,
  reagent: BIO_STATION_META[stationId].reagent,
  observationOptions: bioUnionFor(stationId, 'observation'),
  inferenceOptions: bioUnionFor(stationId, 'inference'),
  examNeutral: true,
}));

const BIO_CONCLUSION_OPTIONS: readonly string[] = [
  NOT_IDENTIFIED_YET,
  BIO_MOLECULE_LABELS.starch,
  BIO_MOLECULE_LABELS.glucose,
  BIO_MOLECULE_LABELS.protein,
];

/** Three neutral fixed-order biomolecule menus for samples A, B and C (D is the control). */
export const BIO_CONCLUSIONS: readonly RackConclusionMenuSpec[] = [
  { id: 'ttr-bio-conclusion-a', label: 'Sample A contains', options: BIO_CONCLUSION_OPTIONS },
  { id: 'ttr-bio-conclusion-b', label: 'Sample B contains', options: BIO_CONCLUSION_OPTIONS },
  { id: 'ttr-bio-conclusion-c', label: 'Sample C contains', options: BIO_CONCLUSION_OPTIONS },
];

/** 6 plain-string Chayakada coach steps (closed event vocabulary only). */
export const BIO_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ttr-bio-setup',
    targetId: 'ttr-bio-perform-preliminary',
    text: 'Aadyam sample tubes set cheyyu — A, B, C, D; *D thanne distilled water control* ennu manassil vekkuka.',
    completion: { type: 'action', event: 'setup_complete' },
    mood: 'coaching',
  },
  {
    id: 'ttr-bio-iodine',
    targetId: 'ttr-bio-stn-iodine',
    text: 'Iodine drops — *blue-black* colour varuvengil starch aanu; yellow-brown aanel negative.',
    clue: 'Room temperature-il thanne kaanam, heat onnum vennu.',
    completion: { type: 'readings', count: 5 },
    mood: 'coaching',
  },
  {
    id: 'ttr-bio-benedict',
    targetId: 'ttr-bio-stn-benedict',
    text: "Benedict's + boiling water bath 2–3 minute — *brick-red precipitate* = reducing sugar; clear blue aanel negative.",
    completion: { type: 'readings', count: 9 },
    mood: 'coaching',
  },
  {
    id: 'ttr-bio-biuret',
    targetId: 'ttr-bio-stn-biuret',
    text: 'Biuret: NaOH pinne dilute CuSO₄ *dropwise* — violet-purple varuvengil protein.',
    clue: 'CuSO₄ adhikam varuthu ennu blue colour varum — drops mathram!',
    completion: { type: 'readings', count: 13 },
    mood: 'coaching',
  },
  {
    id: 'ttr-bio-conclude',
    targetId: 'ttr-bio-conclusion-a',
    text: 'A, B, C conclusions select cheyyu — D control ennu already ariyam.',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
  {
    id: 'ttr-bio-submit',
    targetId: 'ttr-submit-btn',
    text: 'Viva nokku, pinne *Submit Attempt* — practice checkpoints 4/4 naalanu goal!',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
];

type BioDemoRow = {
  stationId: string;
  sampleId: string;
  observation: string;
  inference: string;
};

/** One logged demo row from the LEARN_BIO benchmark story. */
function learnBioRow(stationId: BioStationId, slot: BioSampleSlot): BioDemoRow {
  return {
    stationId,
    sampleId: 'ttr-bio-sample-' + slot.toLowerCase(),
    observation: bioStationObservationFor(LEARN_BIO, stationId, slot),
    inference: bioStationInferenceFor(LEARN_BIO, stationId, slot),
  };
}

const BIO_PRELIMINARY_ROWS: readonly BioDemoRow[] = [
  learnBioRow('ttr-bio-stn-preliminary', 'A'),
  learnBioRow('ttr-bio-stn-preliminary', 'B'),
  learnBioRow('ttr-bio-stn-preliminary', 'C'),
  learnBioRow('ttr-bio-stn-preliminary', 'D'),
];

/** 6-frame Watch How choreography: the LEARN_BIO story (A starch, B glucose, C protein). */
export const BIO_DEMO_FRAMES: readonly RackDemoFrame[] = [
  {
    id: 'ttr-bio-demo-setup',
    stationId: 'ttr-bio-stn-preliminary',
    sampleId: 'ttr-bio-sample-d',
    solutionReady: true,
    loggedRows: BIO_PRELIMINARY_ROWS,
    caption:
      'Set out samples A–D: all four look like clear colourless solutions and D is the distilled-water control — the chemical tests must tell them apart.',
  },
  {
    id: 'ttr-bio-demo-iodine',
    stationId: 'ttr-bio-stn-iodine',
    sampleId: 'ttr-bio-sample-a',
    solutionReady: true,
    loggedRows: [
      ...BIO_PRELIMINARY_ROWS,
      learnBioRow('ttr-bio-stn-iodine', 'A'),
      learnBioRow('ttr-bio-stn-iodine', 'D'),
    ],
    caption:
      'Iodine on each sample: A turns intense blue-black — starch; B, C and D stay yellow-brown.',
  },
  {
    id: 'ttr-bio-demo-benedict',
    stationId: 'ttr-bio-stn-benedict',
    sampleId: 'ttr-bio-sample-b',
    solutionReady: true,
    loggedRows: [
      learnBioRow('ttr-bio-stn-iodine', 'A'),
      learnBioRow('ttr-bio-stn-benedict', 'B'),
      learnBioRow('ttr-bio-stn-benedict', 'D'),
    ],
    caption:
      "Benedict's after 2–3 minutes in the boiling water bath: B drops a brick-red precipitate — reducing sugar; A, C and D stay clear blue.",
  },
  {
    id: 'ttr-bio-demo-biuret',
    stationId: 'ttr-bio-stn-biuret',
    sampleId: 'ttr-bio-sample-c',
    solutionReady: true,
    loggedRows: [
      learnBioRow('ttr-bio-stn-benedict', 'B'),
      learnBioRow('ttr-bio-stn-biuret', 'C'),
      learnBioRow('ttr-bio-stn-biuret', 'D'),
    ],
    caption:
      'NaOH then dilute CuSO₄ dropwise: C turns violet-purple — protein; the others stay pale blue.',
  },
  {
    id: 'ttr-bio-demo-conclude',
    stationId: 'ttr-bio-stn-biuret',
    sampleId: 'ttr-bio-sample-c',
    solutionReady: true,
    loggedRows: [
      learnBioRow('ttr-bio-stn-iodine', 'A'),
      learnBioRow('ttr-bio-stn-benedict', 'B'),
      learnBioRow('ttr-bio-stn-biuret', 'C'),
      learnBioRow('ttr-bio-stn-biuret', 'D'),
    ],
    caption:
      'Select starch for A, glucose for B and protein for C — D is the control, already known.',
  },
  {
    id: 'ttr-bio-demo-submit',
    stationId: 'ttr-bio-stn-biuret',
    sampleId: 'ttr-bio-sample-c',
    solutionReady: true,
    loggedRows: [
      learnBioRow('ttr-bio-stn-iodine', 'A'),
      learnBioRow('ttr-bio-stn-benedict', 'B'),
      learnBioRow('ttr-bio-stn-biuret', 'C'),
      learnBioRow('ttr-bio-stn-biuret', 'D'),
    ],
    caption:
      'Answer the quick viva, then Submit Attempt — the four practice checkpoints grade the record.',
  },
];

export const BIO_PRESET: BiomoleculeTestsPreset = {
  labId: 'zoo-01-biomolecule-tests',
  observationKeys: ['sample', 'test', 'reagent', 'observation', 'inference'],
  stations: BIO_STATIONS,
  conclusions: BIO_CONCLUSIONS,
  sampleSlots: BIO_SAMPLE_SLOTS,
  submitLabel: 'Submit Attempt',
  coachSteps: BIO_COACH_STEPS,
  demoFrames: BIO_DEMO_FRAMES,
  vivaPoolId: 'bio',
  ui: {
    stageRailLabels: ['Setup', 'Tests', 'Report'],
    benchBadge: 'Biomolecule tests',
    solutionReadyLabel: 'Samples A–D set up',
    bottleRows: {
      top: ['Iodine', "Benedict's", 'NaOH', 'CuSO₄ 1%', 'Sample A', 'Sample B'],
      bottom: ['Sample C', 'Sample D', 'Distilled water', 'Water bath', 'Dropper', 'Test tube'],
    },
  },
};
