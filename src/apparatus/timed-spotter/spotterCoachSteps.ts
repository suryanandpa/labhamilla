/**
 * Timed Spotter baby-steps coaching script (3-tier Roast Dial copy) and the
 * 5-frame Watch How choreography. English + Latin-script Manglish only.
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
