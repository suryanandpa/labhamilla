/**
 * Lab Table coach steps and watching-partner quip pools for the zoology biochemical tests (MIT License).
 *
 * Plain-string Chayakada copy only: 100% English + Latin-script Manglish, zero Malayalam
 * Unicode, zero tone tiers. The coach steps use the closed completion vocabulary
 * (action / readings / manual) and target the table DOM ids.
 *
 * The quip pools are the table's outcome-blind strings for the kernel's quip picker: they
 * react to the VISIBLE beat (verb + bench attitude) only, so the same beat draws the same
 * pool whatever the seeded sample turns out to be.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { TableVerbId } from '@/apparatus/shared/lab-table/verbs';

/** Six plain-string Chayakada coach steps for the biomolecule tests (zoo-01). */
export const ZOO_TABLE_BIO_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'lt-coach-bio-setup',
    targetId: 'lt-obj-sample-d',
    text: 'Aadyam samples set cheyyu — *Sample A*–*Sample D*; D thanne distilled water control ennu orkkuka. Sample tube tap cheythu clear colourless solutions note cheyyu.',
    clue: 'Ella tube-um clear colourless aanu — D control aanu; chemical tests thanne bakki samples-ine separate cheyyum.',
    completion: { type: 'action', event: 'setup_complete' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-bio-iodine',
    targetId: 'lt-obj-bottle-iodine',
    text: 'Iodine bottle eduthu sample tube-il pour cheyyu — *blue-black* colour varuvengil starch; yellow-brown aanel negative.',
    clue: 'Room temperature-il thanne kaanam, heat onnum vennu.',
    mistakes: {
      wrong_reading:
        'Bench-il kaanunna observation menu-il ninnu thanne select cheyyu.',
    },
    completion: { type: 'readings', count: 5 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-bio-benedict',
    targetId: 'lt-obj-bottle-benedict',
    text: "Benedict's tube-il pour cheythu *burner*-il heat cheyyu — *brick-red precipitate* = reducing sugar; clear blue aanel negative.",
    clue: '2–3 minute boiling water bath venam; cool cheythu white background-il nokku.',
    completion: { type: 'readings', count: 9 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-bio-biuret',
    targetId: 'lt-obj-bottle-cuso4',
    text: 'NaOH kazhinju 1% CuSO₄ *dropwise* — violet-purple varuvengil protein. CuSO₄ adhikam aanel blue colour mask aakum, drops mathram!',
    completion: { type: 'readings', count: 13 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-bio-conclude',
    targetId: 'lt-bio-conclusion-a',
    text: 'A, B, C conclusions select cheyyu — D control ennu already ariyam.',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-bio-submit',
    targetId: 'lt-submit-btn',
    text: 'Viva answer cheythu *Submit Attempt* adi — practice checkpoints 4/4 naalanu goal!',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
];

/** Seven plain-string Chayakada coach steps for the urine analysis (zoo-02). */
export const ZOO_TABLE_URINE_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'lt-coach-urn-physical',
    targetId: 'lt-obj-urine-sample',
    text: 'Urine-ude *physical exam* — colour, smell, clear/turbid, pH note cheyyan sample tube tap cheyyu.',
    clue: 'Pale yellow; clear/turbid; fruity smell undo ennu nokku — chemical tests thanne final word.',
    completion: { type: 'action', event: 'setup_complete' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-urn-heat',
    targetId: 'lt-obj-bottle-acetic-acid',
    text: 'Dilute acetic acid pour cheythu *burner*-il upper part matram heat cheyyu — white coagulum = albumin!',
    clue: 'Whole tube heat cheyyaruthu — phosphates cloud aayi confuse cheyyum.',
    completion: { type: 'readings', count: 2 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-urn-benedict',
    targetId: 'lt-obj-bottle-benedict',
    text: "Benedict's pour cheythu boil cheyyu — brick-red precipitate = reducing sugar (glycosuria).",
    completion: { type: 'readings', count: 3 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-urn-rothera',
    targetId: 'lt-obj-bottle-liquor-ammonia',
    text: "Rothera's — ammonium sulphate saturate, sodium nitroprusside, pinne liquor ammonia *slowly along the side*; purple ring = ketone bodies.",
    completion: { type: 'readings', count: 4 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-urn-hay',
    targetId: 'lt-obj-sulphur-powder',
    text: "Hay's test — sulphur powder sprinkle cheyyu; particles *sink* aanel bile salts.",
    completion: { type: 'readings', count: 5 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-urn-benzidine',
    targetId: 'lt-obj-bottle-hydrogen-peroxide',
    text: 'Benzidine + hydrogen peroxide — blue colour varuvengil blood present.',
    completion: { type: 'readings', count: 6 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-urn-conclude',
    targetId: 'lt-urn-conclusion-albumin',
    text: 'Ellaa constituent-um Present/Absent mark cheyyu — pinne viva + *Submit Attempt*!',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
];

/**
 * Outcome-blind watching-partner quips keyed by the kernel verb: purely visible-beat
 * strings — no numbers, no colours, no sample truth. One full pool for every verb.
 */
export const ZOO_TABLE_QUIPS: Readonly<Record<TableVerbId, readonly string[]>> = {
  pick: ['In hand now.', 'Picked it up, neat.', 'Oho, that one is coming with me.'],
  place: ['Back on the bench.', 'Set down gently, alle?', 'Tidy bench, tidy mind.'],
  pour: [
    'Oho, steady hand — the vessel approves.',
    'Another pour? The bench is watching, not judging.',
    'That is one for the record, machane.',
  ],
  scoop: ['A pinch, noted.', 'Careful with the pinch.', 'Scoop, tap, done.'],
  heat: ['Warming it up, are we?', 'Gentle heat, that is the way.', 'The bench approves of a slow warm-up.'],
  stir: ['Stir it like you mean it.', 'Round and round, neat and tidy.'],
  swirl: ['A little swirl never hurt anybody.', 'Swirl and settle.'],
  dip: ['A quick dip and out.', 'In and out, neat.'],
  drain: ['Down the drain it goes.', 'Fresh start for that glassware.'],
  cap: ['Capped and closed.', 'Yes, cap it — tidy bench.'],
};
