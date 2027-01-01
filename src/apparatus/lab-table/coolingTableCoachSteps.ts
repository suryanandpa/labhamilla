/**
 * Lab Table coach steps and watching-partner quip pools for the rate-of-cooling table (MIT License).
 *
 * Plain-string Chayakada copy only: 100% English + Latin-script Manglish, zero Malayalam
 * Unicode, zero tone tiers. The seven coach steps use the closed completion vocabulary
 * (action / readings / manual) and target the table DOM ids.
 *
 * The quip pools are the rig's strings for the kernel's outcome-blind quip picker: they
 * react to the VISIBLE beat (verb + bench attitude) only, so the same beat draws the same
 * pool whatever the readings turn out to be.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { TableVerbId } from '@/apparatus/shared/lab-table/verbs';

/** Seven plain-string Chayakada coach steps for the rate-of-cooling table. */
export const COOLING_TABLE_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'lt-coach-cool-setup',
    targetId: 'lt-obj-room-thermometer',
    text: 'Bench setup: *Room thermometer* tap cheythu surroundings θ₀ note cheyyu; pinne *Hot water* bottle eduthu calorimeter-ilekku pour cheyyu.',
    clue: 'Practice: θ₀ = 27.0 °C. Two-thirds full aayal clock start aakum.',
    completion: { type: 'action', event: 'setup_complete' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-cool-first',
    targetId: 'lt-log-btn',
    text: 't = 0 reading: *Thermometer* tap cheythu θ vaayikku; time, temperature, excess = θ − θ₀ type cheythu *Log Reading* adi.',
    clue: 'Practice: t = 0.0 min, θ = 82.0 °C, excess = 55.0 °C.',
    mistakes: {
      wrong_reading:
        'Thermometer-il ninnu vaayikkunna θ mathram iduka; excess = θ − θ₀ nammude thanne arithmetic aanu.',
    },
    completion: { type: 'readings', count: 1 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-cool-step',
    targetId: 'lt-obj-stopclock',
    text: '*Stopclock* tap cheyyu — clock 1 minute munnottu pokum; thermometer vaayichu next row log cheyyu.',
    clue: 'Practice: t = 1.0 min-il θ = 78.3 °C → excess 51.3 °C.',
    mistakes: {
      wrong_reading:
        'Clock tap cheythu kazhinja reading mathram log cheyyu — kazhinja minute-ile reading thirichu kittilla.',
    },
    completion: { type: 'readings', count: 2 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-cool-rows',
    targetId: 'lt-obj-stopclock',
    text: 'Ithu thanne repeat cheyyu: clock tap → θ vaayikku → excess nirakku → *Log Reading*. t = 5 vare aaru readings venam!',
    clue: 'Excess curve *exponential*-aayi irangum — samayam pokumthorum cooling slow aakum.',
    completion: { type: 'readings', count: 4 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-cool-six',
    targetId: 'lt-log-btn',
    text: 'Last reading t = 5.0 min — aaru readings-um logged aayO? Ella excess-um θ − θ₀ thanne aano ennu onnu nokku.',
    clue: 'Practice: t = 5.0 min, θ = 65.9 °C, excess = 38.9 °C — still well above room.',
    completion: { type: 'readings', count: 6 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-cool-k',
    targetId: 'lt-calc',
    text: 'Ippo *log₁₀(excess)* against t plot cheyyu — straight line-ude *slope = −k*; k positive value aayi *min⁻¹*-il ezhuthu.',
    clue: 'Practice: log 55.0 = 1.74, log 38.9 = 1.59 → slope = (1.59 − 1.74) / 5 = −0.030 → k = 0.030 min⁻¹.',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-cool-submit',
    targetId: 'lt-submit-btn',
    text: 'Viva answer adichu *Submit Attempt* adi — *Practice Readiness Checklist* onnu nokki verified 18-mark score kaanu!',
    clue: 'Auto-grade cheyyunnathu verified lines mathraanu: 5 + 2 + 6 + 4 + 1 = 18 marks. Record Book 4 marks context mathram — auto-graded alla.',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
];

/**
 * Outcome-blind watching-partner quips keyed by the kernel verb: purely visible-beat
 * strings — no readings, no numbers, no truth. One full pool for every verb.
 */
export const COOLING_TABLE_QUIPS: Readonly<Record<TableVerbId, readonly string[]>> = {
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
