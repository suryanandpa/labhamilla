/**
 * Lab Table coach steps and watching-partner quip pools for the acidimetry / alkalimetry tables (MIT License).
 *
 * Plain-string Chayakada copy only: 100% English + Latin-script Manglish, zero Malayalam
 * Unicode, zero tone tiers. The seven coach steps per lab use the closed completion
 * vocabulary (action / readings / manual) and target the table DOM ids.
 *
 * The quip pools are the rig's strings for the kernel's outcome-blind quip picker: they
 * react to the VISIBLE beat (verb + bench attitude) only, so the same beat draws the same
 * pool whether the chemistry is right, wrong or nothing at all.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { TableVerbId } from '@/apparatus/shared/lab-table/verbs';
import type { TitrationTableLabId } from './titrationTableLab';

const CHE_02_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'lt-coach-gate',
    targetId: 'titration-pregate',
    text: 'Aadyam *Principle & Procedure gate* clear cheyyu — naalu check-um tick cheythu *Start Titration* adikku. Gate kazhiyathe burette thurakkilla!',
    clue: 'Standard NaOH examiner thanne thannu; given HCl mathram pipette cheyyu. Phenolphthalein, *lower meniscus*, N1V1 = N2V2 — ithu thanne naalu check.',
    mistakes: {
      gate_incomplete:
        'Gate complete aayittilla! Naalu check-um tick cheythu *Start Titration* adikku.',
    },
    completion: { type: 'action', event: 'principle_confirmed' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-setup',
    targetId: 'lt-obj-burette',
    text: 'Bench ready aakku: *Standard NaOH* bottle eduthu burette-ilekku pour cheyyu; pinne *pipette* kondu 20 mL HCl flask-ilekku, 1-2 drops phenolphthalein add cheyyu.',
    clue: 'Tip-ile air bubble titre volume kaalum kurakkum — pour cheyyumbol thanne bubble pokum. Ithu room temperature titration aanu — warm cheyyanda.',
    mistakes: {
      forgot_acid:
        'Phenolphthalein add cheythittilla! Indicator illathe endpoint colour kaanilla; 1-2 drops add cheyyu.',
    },
    completion: { type: 'action', event: 'setup_complete' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-titrate',
    targetId: 'lt-stopcock-pad',
    text: 'Ippo *burette* thurakku: Stream (+0.5 / +1.0 mL) adichu pathukke ozhukku, idaykku *Swirl Flask*. Endpoint aduthu drop (+0.05 / +0.10 mL) mathram — *permanent pale pink* vanna udane nirthu!',
    clue: 'NaOH colourless aanu — burette tap cheythu loupe-il *lower meniscus* thanne vayikkanam, KMnO4 pole upper alla!',
    mistakes: {
      forgot_acid:
        'Indicator illa! 1-2 drops phenolphthalein add cheythu swirl cheyyu.',
      overshot:
        'Overshoot aayi — endpoint pale pink aanu. Discard & Next Trial adichu repeat cheyyu.',
    },
    completion: { type: 'action', event: 'endpoint_reached' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-log',
    targetId: 'lt-log-btn',
    text: 'Endpoint aayi! *Log Trial* adichu row save cheyyu — FBR, V1 ellaam table-il kayarum. Reading *lower meniscus* aanu.',
    clue: 'V1 = FBR - IBR, NaOH volume aanu. Randu decimal vare idu, example 16.00 mL.',
    mistakes: {
      no_endpoint:
        'Endpoint aavathe log cheythal trial concordant aavilla. Pale pink vare poi log cheyyu.',
    },
    completion: { type: 'readings', count: 1 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-concordant',
    targetId: 'lt-trial-panel',
    text: 'Trial veendum repeat cheyyu — *Discard & Next Trial* adichu fresh 20 mL pipette cheyyu; kurachu *randu concordant trials* 0.10 mL-ukullil agree cheyyanam.',
    clue: 'Concordant ennu parayunnathu oro titre-um baakiyullathinte +/-0.10 mL-ukullil venam. Outliers mean-il edukkilla.',
    completion: { type: 'readings', count: 2 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-calc',
    targetId: 'lt-calc',
    text: 'Calculation time: *N2 = N1 x V1 / 20*, *mass/L = N2 x 36.5*. V1, N2, g/L type cheythu viva-ku answer adikku.',
    clue: 'HCl equivalent weight = 36.5 g/eq. V1-um V2-um mL-il thanne vekkuka.',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-submit',
    targetId: 'lt-submit-btn',
    text: 'Last step! *Practice Readiness Checklist* onnu nokku (athu practice feedback aanu, marks alla), ennit *Submit Attempt* adichu verified rubric score kaanu.',
    clue: 'Auto-grade cheyyunnathu verified lines mathram: pre-gate 3 + viva 2 = 5 marks. Record Book 4-um paper total 40-um context mathram aanu.',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
];

const CHE_03_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'lt-coach-gate',
    targetId: 'titration-pregate',
    text: 'Aadyam *Principle & Procedure gate* clear cheyyu — naalu check-um tick cheythu *Start Titration* adikku. Gate kazhiyathe burette thurakkilla!',
    clue: 'Standard HCl examiner thanne thannu; given NaOH mathram pipette cheyyu. Methyl orange, *lower meniscus*, N1V1 = N2V2 — ithu thanne naalu check.',
    mistakes: {
      gate_incomplete:
        'Gate complete aayittilla! Naalu check-um tick cheythu *Start Titration* adikku.',
    },
    completion: { type: 'action', event: 'principle_confirmed' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-setup',
    targetId: 'lt-obj-burette',
    text: 'Bench ready aakku: *Standard HCl* bottle eduthu burette-ilekku pour cheyyu; pinne *pipette* kondu 20 mL NaOH flask-ilekku, 1-2 drops methyl orange add cheyyu.',
    clue: 'Tip-ile air bubble titre volume kaalum kurakkum — pour cheyyumbol thanne bubble pokum. Ithu room temperature titration aanu — warm cheyyanda.',
    mistakes: {
      forgot_acid:
        'Methyl orange add cheythittilla! Indicator illathe yellow colour varilla; 1-2 drops add cheyyu.',
    },
    completion: { type: 'action', event: 'setup_complete' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-titrate',
    targetId: 'lt-stopcock-pad',
    text: 'Ippo *burette* thurakku: Stream (+0.5 / +1.0 mL) adichu pathukke ozhukku, idaykku *Swirl Flask*. Endpoint aduthu drop (+0.05 / +0.10 mL) mathram — *permanent orange* vanna udane nirthu!',
    clue: 'Flask yellow aanu; HCl drop idikkumbol orange aayi nirthanam — athu thanne endpoint. *Lower meniscus* thanne reading.',
    mistakes: {
      forgot_acid:
        'Indicator illa! 1-2 drops methyl orange add cheythu swirl cheyyu.',
      overshot:
        'Overshoot aayi — endpoint permanent orange aanu. Discard & Next Trial adichu repeat cheyyu.',
    },
    completion: { type: 'action', event: 'endpoint_reached' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-log',
    targetId: 'lt-log-btn',
    text: 'Endpoint aayi! *Log Trial* adichu row save cheyyu — FBR, V1 ellaam table-il kayarum. Reading *lower meniscus* aanu.',
    clue: 'V1 = FBR - IBR, HCl volume aanu. Randu decimal vare idu, example 16.00 mL.',
    mistakes: {
      no_endpoint:
        'Endpoint aavathe log cheythal trial concordant aavilla. Permanent orange vare poi log cheyyu.',
    },
    completion: { type: 'readings', count: 1 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-concordant',
    targetId: 'lt-trial-panel',
    text: 'Trial veendum repeat cheyyu — *Discard & Next Trial* adichu fresh 20 mL pipette cheyyu; kurachu *randu concordant trials* 0.10 mL-ukullil agree cheyyanam.',
    clue: 'Concordant ennu parayunnathu oro titre-um baakiyullathinte +/-0.10 mL-ukullil venam. Outliers mean-il edukkilla.',
    completion: { type: 'readings', count: 2 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-calc',
    targetId: 'lt-calc',
    text: 'Calculation time: *N2 = N1 x V1 / 20*, *mass/L = N2 x 40*. V1, N2, g/L type cheythu viva-ku answer adikku.',
    clue: 'NaOH equivalent weight = 40 g/eq. V1-um V2-um mL-il thanne vekkuka.',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-submit',
    targetId: 'lt-submit-btn',
    text: 'Last step! *Practice Readiness Checklist* onnu nokku (athu practice feedback aanu, marks alla), ennit *Submit Attempt* adichu verified rubric score kaanu.',
    clue: 'Auto-grade cheyyunnathu verified lines mathram: pre-gate 3 + viva 2 = 5 marks. Record Book 4-um paper total 40-um context mathram aanu.',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
];

/** Seven plain-string Chayakada coach steps per migrated lab. */
export const TITRATION_TABLE_COACH_STEPS: Readonly<
  Record<TitrationTableLabId, readonly CoachStep[]>
> = {
  'che-02-acidimetry-titration': CHE_02_COACH_STEPS,
  'che-03-alkalimetry-titration': CHE_03_COACH_STEPS,
};

/**
 * Outcome-blind watching-partner quips keyed by the kernel verb: purely visible-beat
 * strings — no chemistry, no identity, no endpoint colour. Shared across both labs.
 */
export const TITRATION_TABLE_QUIPS: Readonly<Record<TableVerbId, readonly string[]>> = {
  pick: ['In hand now.', 'Picked it up, neat.', 'Oho, that one is coming with me.'],
  place: ['Back on the bench.', 'Set down gently, alle?', 'Tidy bench, tidy mind.'],
  pour: [
    'Oho, steady hand — the bottle approves.',
    'Another pour? The bench is watching, not judging.',
    'That is one for the record, machane.',
    'Slow and steady, that is the way.',
  ],
  scoop: ['A pinch, noted.', 'Careful with the pinch.', 'Scoop, tap, done.'],
  heat: ['Warming it up, are we?', 'The burner says hi.', 'Gentle heat, that is the way.'],
  stir: ['Stir it like you mean it.', 'Round and round, neat and tidy.'],
  swirl: [
    'A little swirl never hurt anybody.',
    'Swirl and settle.',
    'Swirl it, machane — round and round.',
  ],
  dip: ['Pipette in, just like that.', 'A quick dip and out.'],
  drain: ['Down the drain it goes.', 'Fresh start for that glassware.'],
  cap: ['Capped and closed.', 'Yes, cap it — tidy bench.'],
};
