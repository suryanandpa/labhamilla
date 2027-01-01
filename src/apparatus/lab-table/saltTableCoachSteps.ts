/**
 * Lab Table coach steps and watching-partner quip pools (MIT License).
 *
 * Plain-string Chayakada copy only: 100% English + Latin-script Manglish, zero Malayalam
 * Unicode, zero tone tiers. The 8 coach steps use the closed completion vocabulary
 * (setup_complete / readings counts / manual) and the workspace CoachBar renders them.
 *
 * The quip pools are the rig's strings for the kernel's outcome-blind quip picker: they
 * react to the VISIBLE beat (verb + bench attitude) only, so the same beat draws the same
 * pool whether the chemistry is right, wrong or nothing at all.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { TableVerbId } from '@/apparatus/shared/lab-table/verbs';

/** 8 plain-string Chayakada coach steps for the che-04 salt-analysis table. */
export const SALT_TABLE_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'lt-coach-preliminary',
    targetId: 'lt-obj-given-salt',
    text: 'Aadyam *given salt* container edayku — colour + smell note cheyyu; *wash bottle* ninnu distilled water tube-ilekku pour cheyyu, oru pinch dissolve aakku. Clear solution aanu classic-il first step!',
    clue: 'Blue solid aanel oru cation wink aanu — still, systematic walk thanne final word.',
    completion: { type: 'action', event: 'setup_complete' },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-anion-hcl',
    targetId: 'lt-obj-bottle-dilute-hcl',
    text: '*Dilute HCl* bottle ezhunti, fresh pinch tube-ilekku pour — effervescence undO? Appol gas *lime water*-ilekku deliver cheyyu; illa engil anion branch thudarum.',
    clue: 'Colourless odourless gas + lime water milky = carbonate range.',
    completion: { type: 'readings', count: 2 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-anion-series',
    targetId: 'lt-obj-bottle-bacl2',
    text: 'Pinne *conc. H₂SO₄* (warm!), *BaCl₂*, *AgNO₃* — shelf-il ninnu one by one; observation + inference ellaam log cheyyu.',
    clue: 'BaCl₂ ppt dilute HCl-il maayunnundo? Appol carbonate; maayunnilla engil sulphate.',
    completion: { type: 'readings', count: 5 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-anion-confirm',
    targetId: 'lt-obj-bottle-feso4',
    text: 'Anion-ude *specific test* adichu confirm cheyyu — nitrate aanel fresh FeSO₄ + conc. H₂SO₄ layering, *brown ring* varum!',
    completion: { type: 'readings', count: 6 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-cation-zero',
    targetId: 'lt-obj-bottle-naoh',
    text: 'Ippo cation walk: aadyam *zero group* — NaOH iduvathinu sesham burner-il *warm* cheyyu; pungent gas undO nokku!',
    clue: 'Group reagents ammonium salts carry cheyyunnu — athondu zero group first, original solution-il.',
    completion: { type: 'readings', count: 7 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-cation-walk',
    targetId: 'lt-obj-bottle-h2s-acidic',
    text: 'Group reagents *I to VI* order-il one by one — precipitate vannaa aa group-il row log cheyyu, pinne next. Order muzhuvan important!',
    mistakes: {
      wrong_reading: 'Kaanunna effect mathram ezhuthu — observation menu-il ninnu select cheyyu.',
    },
    completion: { type: 'readings', count: 12 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-cation-confirm',
    targetId: 'lt-obj-bottle-nh4oh',
    text: 'Group kandu pidichu — *confirmatory test*: ppt-il *excess NH₄OH* idu, deep blue varuvengil copper family!',
    clue: 'Confirmatory pass aanel matram cation-ine pinneykkam.',
    completion: { type: 'readings', count: 13 },
    mood: 'coaching',
  },
  {
    id: 'lt-coach-conclude',
    targetId: 'lt-conclusion-formula',
    text: 'Anion select, cation select, *charge-balanced formula* type cheyyu — viva answer cheythu *Submit Attempt* adi!',
    clue: 'Charges balance cheyyu: total positive = total negative. Practice set: Cu²⁺ + SO₄²⁻ → CuSO₄.',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
];

/**
 * Union type of `TableVerbId` keys: every verb has a pool (an empty pool simply draws
 * no quip for that beat). Purely visible-beat strings — no chemistry, no identity.
 */
export const SALT_TABLE_QUIPS: Readonly<Record<TableVerbId, readonly string[]>> = {
  pick: ['Eda... that one is going in the record.', 'In hand now.', 'Picked it up, neat.'],
  place: ['Back on the bench.', 'Set down gently, alle?', 'Tidy bench, tidy mind.'],
  pour: [
    'Eda... that one is going in the record.',
    'Oho, steady hand. The bottle approves.',
    'Another pour? The bench is watching, not judging.',
    'That is one for the record, machane.',
  ],
  scoop: [
    'One pinch, noted.',
    'Careful with the pinch — the record remembers.',
    'Scoop, tap, done. Clean bench energy.',
  ],
  heat: ['Warming it up, are we?', 'The burner says hi.', 'Gentle heat, that is the way.'],
  stir: ['Stir it like you mean it.', 'Round and round, neat and tidy.'],
  swirl: ['A little swirl never hurt anybody.', 'Swirl and settle.'],
  dip: ['Rod in, just like that.', 'A quick dip and out.'],
  drain: ['Down the drain it goes.', 'Fresh start for that tube.'],
  cap: ['Capped and closed.', 'Yes, cap it — tidy bench.'],
};
