/**
 * Timed Spotter baby-steps coaching scripts (3-tier Roast Dial copy) and the
 * 5-frame Watch How choreography for all three spotter labs:
 * `bot-04-plant-spotters` (default), `zoo-03-specimen-spotters` and
 * `bot-05-ecology-biotech-spotters`. English + Latin-script Manglish only.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';

export const SPOTTER_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ts-scan-card',
    targetId: 'spotter-card',
    text: {
      classroom: 'Read the *micrograph* carefully — check the whole field before you name the organism.',
      chayakada: 'Micrograph onnu nannayi *nokku* — muzhuvan kandittu pinne peru parayu.',
      unfiltered: 'Chumma guess adikkalle. *Micrograph* muzhuvan nokki peru parayu.',
    },
    clue: {
      classroom: 'Look for filaments, sporangia, gills or cones — the big giveaway sits in the middle of the card.',
      chayakada: 'Filament, sporangium, gills, cone — ethu kandaalum athu thanne aanu clue.',
      unfiltered: 'Filament, sporangium, gills, cone. Ethu kaanunnu ennu nokku, appo peru kittum.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ts-pick-identification',
    targetId: 'spotter-options',
    text: {
      classroom: 'Pick the matching *identification* from the shuffled options.',
      chayakada: 'Shuffled options-il ninnu matching *identification* select cheyyu.',
      unfiltered: 'Options muzhuvan nokki sheri ulla peru *pick* cheyyu.',
    },
    clue: {
      classroom: 'Every station shows the same five options in a new order — matching characters beats guessing.',
      chayakada: 'Ellaa station-ilum same five options aanu, order mathram maarum. Characters match cheyyu.',
      unfiltered: 'Options ellam same set aanu; order nokki pattikkaruthe, characters nokku.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ts-note-characters',
    targetId: 'spotter-notebook',
    text: {
      classroom: 'Write two or three *diagnostic characters* you can actually see on the card.',
      chayakada: 'Card-il kandathu thanne vechu randu moonu *diagnostic characters* ezhuthu.',
      unfiltered: 'Kandathu ezhuthu — book-il ninnu copy adikkaruthe. *Characters* venam.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ts-note-group',
    targetId: 'spotter-notebook',
    text: {
      classroom: 'Record the *group / systematic position* — Cyanobacteria, Algae, Fungi, Gymnospermae and so on.',
      chayakada: '*Group / systematic position* ezhuthu — Cyanobacteria, Algae, Fungi, Gymnospermae.',
      unfiltered: 'Peru mathram alla, *group* um venam. Systematic position ezhuthu.',
    },
    clue: {
      classroom: 'Green filament with spiral chloroplast → Algae. Sporangium on a stalk → Fungi. Cones → Gymnospermae.',
      chayakada: 'Spiral chloroplast → Algae; sporangium → Fungi; cone → Gymnospermae.',
      unfiltered: 'Algae, Fungi, Gymnospermae — ethu group aanu ennu aadyam theerumanikku.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ts-save-observation',
    targetId: 'spotter-notebook',
    text: {
      classroom: 'Press *Save observation* to push spotter, characters and group into the Observations table.',
      chayakada: '*Save observation* adichu spotter, characters, group ellam table-il kayattuka.',
      unfiltered: '*Save* adikkathe submit cheythal observation table-il onnum varilla.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'ts-check-submit',
    targetId: 'spotter-notebook',
    text: {
      classroom: 'Lock your answer as the timer runs, finish all 5 spots and press *Submit Attempt*.',
      chayakada: 'Timer odunnu — answer *lock* cheythu, 5 spots kazhinjittu *Submit Attempt* adichu kazhikkuka.',
      unfiltered: 'Timer odunnu, bro. Answer lock cheyyu, 5 spots theerkku, pinne *Submit*.',
    },
    clue: {
      classroom: 'Practice timer is optional at 90 s; Exam Test runs a strict 120 s per station. Under 20 s the chip turns red.',
      chayakada: 'Practice-il 90 s timer optional; Exam Test-il strict 120 s per station. 20 s kazhinjal chip red aakum.',
      unfiltered: 'Practice 90 s optional, exam 120 s strict. 20 s thottu thaazhe chip red aakum — sizzle kettaam.',
    },
    completion: { type: 'manual' },
  },
];

/** zoo-03 specimen spotter coaching script — same 6 ids, targets and completions as bot-04. */
export const ZOO_03_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ts-scan-card',
    targetId: 'spotter-card',
    text: {
      classroom: 'Read the *specimen photograph* carefully — symmetry, segmentation and appendages tell you the phylum.',
      chayakada: 'Specimen photo onnu nannayi *nokku* — symmetry, segmentation, appendages nokku; phylum manassilaakum.',
      unfiltered: 'Chumma guess adikkaruthe. *Symmetry*, segments, legs — athokke nokku, pinne peru parayu.',
    },
    clue: {
      classroom: 'Five-ray symmetry means Echinodermata; jointed appendages mean Arthropoda; a flat ribbon body means Platyhelminthes.',
      chayakada: 'Five arms → Echinodermata; jointed legs → Arthropoda; flat ribbon → Platyhelminthes.',
      unfiltered: 'Arms five aanenkil starfish; legs jointed aanenkil arthropod; flat ribbon aanenkil worm.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ts-pick-identification',
    targetId: 'spotter-options',
    text: {
      classroom: 'Pick the matching *identification* from the eight shuffled options.',
      chayakada: 'Eight shuffled options-il ninnu matching *identification* select cheyyu.',
      unfiltered: 'Options muzhuvan nokki sheriyaana peru *pick* cheyyu.',
    },
    clue: {
      classroom: 'Every station shows the same eight options in a new order — match the characters, do not guess.',
      chayakada: 'Ellaa station-ilum same eight options, order mathram maarum — characters match cheyyu.',
      unfiltered: 'Option set same aanu; order maari maari. Blind guess adikkalle.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ts-note-characters',
    targetId: 'spotter-notebook',
    text: {
      classroom: 'Write two or three *diagnostic characters* you can actually see — exoskeleton, suckers, tube feet, proglottids.',
      chayakada: 'Card-il kandathu vechu randu moonu *diagnostic characters* ezhuthu — exoskeleton, sucker, tube feet.',
      unfiltered: 'Kandathu ezhuthu; book-il ninnu parayaruthe. Exoskeleton, sucker, tube feet — ethu aanu marker.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ts-note-group',
    targetId: 'spotter-notebook',
    text: {
      classroom: 'Record the *adaptation* and one *economic importance* — that is exactly what the examiner asks next.',
      chayakada: '*Adaptation* + *economic importance* ezhuthu — examiner adikkunna koottu question athaanu.',
      unfiltered: 'Adaptationum importanceum ezhuthathe vittal mark poakum. Athu koodu ezhuthu.',
    },
    clue: {
      classroom: 'Suckers point to parasitic worms; tube feet to the water vascular system; a smooth cylindrical cuticle to Ascaris.',
      chayakada: 'Sucker → parasite worm; tube feet → water vascular system; smooth cuticle → Ascaris.',
      unfiltered: 'Sucker kandal parasite worm; tube feet kandal echinoderm; smooth cylinder kandal Ascaris.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ts-save-observation',
    targetId: 'spotter-notebook',
    text: {
      classroom: 'Press *Save observation* to push the spotter, characters, adaptation and importance into the Observations table.',
      chayakada: '*Save observation* adichu spotter, characters, adaptation, importance ellam table-il kayattuka.',
      unfiltered: '*Save* adikkathe table-il onnum varilla. Adichu kayattu.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'ts-check-submit',
    targetId: 'spotter-notebook',
    text: {
      classroom: 'Lock your answer as the timer runs, finish all 8 spots and press *Submit Attempt*.',
      chayakada: 'Timer odunnu — answer *lock* cheythu, 8 spots theerthittu *Submit Attempt* adichu kazhikkuka.',
      unfiltered: 'Timer odunnu bro. 8 spots theerkku, answer lock cheyyu, pinne *Submit*.',
    },
    clue: {
      classroom: 'Practice timer is optional at 90 s; Exam Test runs a strict 120 s per station. Under 20 s the chip turns red.',
      chayakada: 'Practice-il 90 s optional; Exam Test-il strict 120 s per station. 20 s kazhinjal chip red aakum.',
      unfiltered: 'Practice 90 s, exam 120 s strict. 20 s thaazhe chip red aakum.',
    },
    completion: { type: 'manual' },
  },
];

/** bot-05 ecology & biotechnology spotter coaching script — same 6 ids, targets and completions. */
export const BOT_05_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ts-scan-card',
    targetId: 'spotter-card',
    text: {
      classroom: 'Read the spotter carefully — a lichen thallus, a parasitic twiner or a labelled field photo hides one keyword.',
      chayakada: 'Spotter onnu nannayi nokku — thallus, twiner, field photo… ethilum oru keyword odunnu.',
      unfiltered: 'Chumma nokkaruthe. Lichen, Cuscuta, cotton — ethu aanu ennu kandupidikku.',
    },
    clue: {
      classroom: 'Leafless yellow twiner → Cuscuta. Spongy root cover → orchid velamen. Tank with an agitator → bioreactor.',
      chayakada: 'Leafless twiner → Cuscuta; spongy root → velamen; tank → bioreactor.',
      unfiltered: 'Twiner kandal Cuscuta, spongy root kandal orchid, tank kandal bioreactor.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ts-pick-identification',
    targetId: 'spotter-options',
    text: {
      classroom: 'Pick the matching identification from the six shuffled options.',
      chayakada: 'Six shuffled options-il ninnu matching identification select cheyyu.',
      unfiltered: 'Options nokki sheriya peru pick cheyyu.',
    },
    clue: {
      classroom: 'Every station shows the same six options in a new order — match the characters, do not guess.',
      chayakada: 'Ellaa station-ilum same six options, order mathram maarum — characters match cheyyu.',
      unfiltered: 'Option set same aanu; order maari maari. Blind guess adikkalle.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ts-note-characters',
    targetId: 'spotter-notebook',
    text: {
      classroom: 'Write two or three diagnostic characters — haustoria, velamen, cry genes, sparger.',
      chayakada: 'Randu moonu characters ezhuthu — haustoria, velamen, cry gene, sparger.',
      unfiltered: 'Haustoria, velamen, cry, sparger — kandathu ezhuthu.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ts-note-group',
    targetId: 'spotter-notebook',
    text: {
      classroom: 'Record the *ecological or biotechnological significance* — pollution indicator, parasite, transgenic crop or culture vessel.',
      chayakada: '*Significance* ezhuthu — pollution indicator, parasite, transgenic crop, culture vessel.',
      unfiltered: 'Significance illathe mark varilla. Athu koodu ezhuthu.',
    },
    clue: {
      classroom: 'Lichen → SO2 indicator. Cuscuta → total parasite. Bt cotton → bollworm resistance. Bioreactor → large-scale culture.',
      chayakada: 'Lichen → SO2; Cuscuta → parasite; Bt cotton → bollworm resistance; bioreactor → culture.',
      unfiltered: 'Lichen pollution, Cuscuta parasite, Bt cotton bollworm, bioreactor culture.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ts-save-observation',
    targetId: 'spotter-notebook',
    text: {
      classroom: 'Press *Save observation* to push the spotter, characters and significance into the Observations table.',
      chayakada: '*Save observation* adichu spotter, characters, significance ellam table-il kayattuka.',
      unfiltered: '*Save* adikkathe table-il onnum varilla.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'ts-check-submit',
    targetId: 'spotter-notebook',
    text: {
      classroom: 'Lock your answer as the timer runs, finish all 6 spots and press *Submit Attempt*.',
      chayakada: 'Timer odunnu — answer *lock* cheythu, 6 spots theerthittu *Submit Attempt* adichu kazhikkuka.',
      unfiltered: 'Timer odunnu bro. 6 spots theerkku, answer lock cheyyu, pinne *Submit*.',
    },
    clue: {
      classroom: 'Practice timer is optional at 90 s; Exam Test runs a strict 120 s per station. Under 20 s the chip turns red.',
      chayakada: 'Practice-il 90 s optional; Exam Test-il strict 120 s per station. 20 s kazhinjal chip red aakum.',
      unfiltered: 'Practice 90 s, exam 120 s strict. 20 s thaazhe chip red aakum.',
    },
    completion: { type: 'manual' },
  },
];

export interface SpotterDemoFrame {
  stepIndex: number;
  /** Manifest card id shown at this Watch How frame (deterministic manifest order). */
  slideId: string;
  /** Remaining station clock shown on the timer chip for this frame. */
  remainingSeconds: number;
  /** Option id highlighted as the demonstrated answer. */
  selectedOptionId: string | null;
  caption: string;
}

/** 5 controlled Watch How frames — the workspace's `demoStepIndex` is the single source of truth. */
export const SPOTTER_DEMO_FRAMES: readonly SpotterDemoFrame[] = [
  {
    stepIndex: 0,
    slideId: 'spotter-oscillatoria',
    remainingSeconds: 90,
    selectedOptionId: 'spotter-oscillatoria',
    caption: 'Oscillatoria loads as Spotter 1. Scan the whole filament: unbranched trichomes in a row, no heterocysts — a cyanobacterium.',
  },
  {
    stepIndex: 1,
    slideId: 'spotter-rhizopus',
    remainingSeconds: 71,
    selectedOptionId: 'spotter-rhizopus',
    caption: 'Rhizopus: a round sporangium sits on an aerial sporangiophore above coenocytic hyphae and rhizoids.',
  },
  {
    stepIndex: 2,
    slideId: 'spotter-spirogyra',
    remainingSeconds: 42,
    selectedOptionId: 'spotter-spirogyra',
    caption: 'Spirogyra: an unbranched green filament with a spiral, ribbon-like chloroplast and pyrenoids. The timer chip turns Mango.',
  },
  {
    stepIndex: 3,
    slideId: 'spotter-agaricus',
    remainingSeconds: 24,
    selectedOptionId: 'spotter-agaricus',
    caption: 'Agaricus: cap, gills, stipe and annulus mark this basidiomycete fruiting body.',
  },
  {
    stepIndex: 4,
    slideId: 'spotter-pinus-cones',
    remainingSeconds: 19,
    selectedOptionId: 'spotter-pinus-cones',
    caption: 'Pinus: male cones cluster on the twig while the woody female cone carries naked seeds. Under 20 s the timer turns Alert Red.',
  },
];

/** zoo-03 Watch How frames — 5 deterministic specimen frames. */
export const ZOO_03_DEMO_FRAMES: readonly SpotterDemoFrame[] = [
  {
    stepIndex: 0,
    slideId: 'specimen-cockroach',
    remainingSeconds: 90,
    selectedOptionId: 'specimen-cockroach',
    caption: 'Cockroach loads as Spotter 1. Chitinous exoskeleton, three pairs of legs, two pairs of wings — an insect.',
  },
  {
    stepIndex: 1,
    slideId: 'specimen-obelia',
    remainingSeconds: 71,
    selectedOptionId: 'specimen-obelia',
    caption: 'Obelia: a branching hydroid colony — hydranths with tentacles and reproductive gonangia. The chip is Mango now.',
  },
  {
    stepIndex: 2,
    slideId: 'specimen-fasciola',
    remainingSeconds: 42,
    selectedOptionId: 'specimen-fasciola',
    caption: 'Fasciola: a leaf-shaped liver fluke with a cephalic cone and two suckers — a trematode platyhelminth.',
  },
  {
    stepIndex: 3,
    slideId: 'specimen-starfish',
    remainingSeconds: 24,
    selectedOptionId: 'specimen-starfish',
    caption: 'Asterias: five arms from a central disc with tube feet in ambulacral grooves — an asteroid echinoderm.',
  },
  {
    stepIndex: 4,
    slideId: 'specimen-ascaris',
    remainingSeconds: 19,
    selectedOptionId: 'specimen-ascaris',
    caption: 'Ascaris: a long cylindrical roundworm with a smooth cuticle, tapering at both ends — a nematode. Under 20 s the chip turns Alert Red.',
  },
];

/** bot-05 Watch How frames — 5 deterministic ecology & biotechnology frames. */
export const BOT_05_DEMO_FRAMES: readonly SpotterDemoFrame[] = [
  {
    stepIndex: 0,
    slideId: 'spotter-lichen-parmelia',
    remainingSeconds: 90,
    selectedOptionId: 'spotter-lichen-parmelia',
    caption: 'Parmelia: a foliose lichen — fungal hyphae sheltering algal cells in a leaf-like thallus.',
  },
  {
    stepIndex: 1,
    slideId: 'spotter-cuscuta',
    remainingSeconds: 71,
    selectedOptionId: 'spotter-cuscuta',
    caption: 'Cuscuta: a leafless yellow twiner living off the host through haustoria — a total stem parasite.',
  },
  {
    stepIndex: 2,
    slideId: 'spotter-loranthus',
    remainingSeconds: 42,
    selectedOptionId: 'spotter-loranthus',
    caption: 'Loranthus: a green mistletoe with leathery leaves tapping only the host xylem — a partial parasite.',
  },
  {
    stepIndex: 3,
    slideId: 'spotter-orchid-velamen-ts',
    remainingSeconds: 24,
    selectedOptionId: 'spotter-orchid-velamen-ts',
    caption: 'Orchid aerial root T.S.: spongy velamen around the cortex — the epiphyte adaptation.',
  },
  {
    stepIndex: 4,
    slideId: 'spotter-bioreactor',
    remainingSeconds: 19,
    selectedOptionId: 'spotter-bioreactor',
    caption: 'Bioreactor: sterile vessel, agitator, sparger and sensors — large-scale culture. Under 20 s the chip turns Alert Red.',
  },
];

const COACH_STEPS_BY_LAB: Readonly<Record<string, readonly CoachStep[]>> = {
  'bot-04-plant-spotters': SPOTTER_COACH_STEPS,
  'zoo-03-specimen-spotters': ZOO_03_COACH_STEPS,
  'bot-05-ecology-biotech-spotters': BOT_05_COACH_STEPS,
};

const DEMO_FRAMES_BY_LAB: Readonly<Record<string, readonly SpotterDemoFrame[]>> = {
  'bot-04-plant-spotters': SPOTTER_DEMO_FRAMES,
  'zoo-03-specimen-spotters': ZOO_03_DEMO_FRAMES,
  'bot-05-ecology-biotech-spotters': BOT_05_DEMO_FRAMES,
};

/** Coach script for one spotter lab; unknown lab ids fall back to the bot-04 script. */
export function coachStepsFor(labId: string): readonly CoachStep[] {
  return COACH_STEPS_BY_LAB[labId] ?? SPOTTER_COACH_STEPS;
}

/** Watch How frames for one spotter lab; unknown lab ids fall back to the bot-04 frames. */
export function demoFramesFor(labId: string): readonly SpotterDemoFrame[] {
  return DEMO_FRAMES_BY_LAB[labId] ?? SPOTTER_DEMO_FRAMES;
}
