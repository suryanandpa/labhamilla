/**
 * Metre Bridge & Potentiometer coaching scripts (plain-string Chayakada voice —
 * single permanent voice to be exact) and 6-frame Watch How choreography.
 * English + Latin-script Manglish only — zero Malayalam Unicode.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { BridgeGapOrder } from './engine';

export const BRIDGE_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'mb-zero-check',
    targetId: 'mb-bench-meters',
    text: 'Plug key *open*-il galvanometer needle *zero*-il undu ennu nokku — resting zero ezhuthu!',
    clue: 'Aadyam zero adichu pidikku — pinne jockey hunt cheyyam.',
    completion: { type: 'manual' },
  },
  {
    id: 'mb-verify-circuit',
    targetId: 'mb-bench-svg',
    text: 'Correct circuit tap cheyyu — battery wire-nu *across*-il, R box *left gap*-il, given wire *right gap*-il, galvanometer jockey-il ninnu *middle strip*-ilekku!',
    clue: 'Gaps-il thanne R-um S-um; galvanometer path jockey-to-middle — athu thanne Wheatstone wiring.',
    mistakes: {
      wrong_circuit:
        'Battery wire-nu across, gaps-il R-um S-um, galvanometer jockey-to-middle — metre bridge circuit ready.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'mb-end-taps',
    targetId: 'mb-jockey-slider',
    text: 'Jockey *left end*-ilum *right end*-ilum thallu — needle *opposite directions*-il deflect aavanam; appol null-endukku *mittayil* undu!',
    clue: 'Deflection flip aayille circuit-il leak undu ennu ariyyam — pinne hunt thudangu.',
    completion: { type: 'manual' },
  },
  {
    id: 'mb-find-null',
    targetId: 'mb-jockey-slider',
    text: 'Jockey *sliding* cheyyu — needle oru side-il ninnu *maari zero*-ilekku varunna idathu nirthu; aa l vayikku!',
    clue: 'Needle sign *flip* aaya idathu null undu — 0.1 cm steps-il fine-tune cheyyu.',
    mistakes: {
      wrong_reading:
        'Needle iniyum deflect aanu — exact null-pakaram nokku, 0.1 cm steps-il.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'mb-all-normal',
    targetId: 'mb-log-btn',
    text: 'Mukku chips-um normal order-il log cheyyu — R = 10, 15, 25; l = 40, 50, 62.5 pattern nokku!',
    clue: 'R box value maari balance maari — R koodumbol l *koodum* ennu nokku.',
    completion: { type: 'readings', count: 3 },
  },
  {
    id: 'mb-interchange',
    targetId: 'mb-gap-switch',
    text: 'Gap switch *flip* cheyyu — same R values-il balance *100 − l*-lekku maari! Aaru rows-um nirakku — interchange check complete.',
    clue: '40 ↔ 60, 62.5 ↔ 37.5 — sums ellam 100; aayille end-resistance doubt cheyyu.',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'mb-calc-submit',
    targetId: 'mb-results',
    text: 'Mean S, pinne *A = πd²/4*, *ρ = Sπd²/4L* — compute cheythu *Submit* adi, full marks!',
    clue: 'Practice wire: S = 15 Ω, d = 0.34 mm, L = 0.80 m — A ≈ 0.0908 mm², ρ ≈ 1.70 × 10⁻⁶ Ω·m.',
    completion: { type: 'manual' },
  },
];

export interface BridgeDemoFrame {
  keyClosed: boolean;
  gapOrder: BridgeGapOrder;
  rBoxOhms: number;
  jockeyCm: number;
  caption: string;
}

export const BRIDGE_DEMO_FRAMES: readonly BridgeDemoFrame[] = [
  {
    keyClosed: false,
    gapOrder: 'normal',
    rBoxOhms: 10.0,
    jockeyCm: 0,
    caption:
      'Keep the plug key open and the jockey parked at the zero end before anything else.',
  },
  {
    keyClosed: false,
    gapOrder: 'normal',
    rBoxOhms: 10.0,
    jockeyCm: 0,
    caption:
      'With the key still open, note where the galvanometer needle rests — that is the zero to confirm.',
  },
  {
    keyClosed: true,
    gapOrder: 'normal',
    rBoxOhms: 10.0,
    jockeyCm: 15,
    caption:
      'Tap the jockey at the left end and then the right end — the needle swings to opposite sides, so the null lies between them.',
  },
  {
    keyClosed: true,
    gapOrder: 'normal',
    rBoxOhms: 10.0,
    jockeyCm: 40,
    caption:
      'Slide to 40.0 cm with R = 10.0 Ω — the needle settles at zero: the first balance point.',
  },
  {
    keyClosed: true,
    gapOrder: 'interchanged',
    rBoxOhms: 25.0,
    jockeyCm: 37.5,
    caption:
      'Flip the gap switch and reset R — the balance now sits at 100 − l, proving the contacts are clean.',
  },
  {
    keyClosed: true,
    gapOrder: 'interchanged',
    rBoxOhms: 10.0,
    jockeyCm: 60,
    caption:
      'All six rows logged — mean S = 15.00 Ω, then A = πd²/4 and ρ = Sπd²/4L finish the record.',
  },
];

export const POT_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'pot-zero-check',
    targetId: 'mb-bench-meters',
    text: 'Driver key *open*-il galvanometer resting zero nokku — pinne primary circuit check cheyyu!',
    completion: { type: 'manual' },
  },
  {
    id: 'pot-verify-circuit',
    targetId: 'mb-bench-svg',
    text: 'Correct circuit tap cheyyu — *driver cell* wire-nu across (primary), *given cell* galvanometer-vaya jockey-il (secondary), R box + key K cell-nu *across*-il!',
    mistakes: {
      wrong_circuit:
        'Primary-il driver, secondary-il given cell — randum mix aayal balance kittilla.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'pot-find-l0',
    targetId: 'mb-jockey-slider',
    text: 'Shunt key *K open*-il jockey move cheyyu — open-circuit balance *l₀* kitti (60.0 cm practice set-il).',
    clue: 'K open aanel cell full EMF balance aakum — athu thanne l₀.',
    completion: { type: 'manual' },
  },
  {
    id: 'pot-close-shunt',
    targetId: 'pot-shunt-key',
    text: 'K adichu R = 5 Ω set cheyyu — needle maari! Null *maari* — athu thanne terminal voltage balance.',
    completion: { type: 'manual' },
  },
  {
    id: 'pot-find-l',
    targetId: 'mb-jockey-slider',
    text: 'Jockey *left*-ilekku slid cheyyu — new null (30.0 cm) kittiyittu row *log* cheyyu!',
    clue: 'l₀-yil ninnu l cherthanu — V = εR/(R+r) balance; r = R(l₀ − l)/l ready.',
    mistakes: {
      wrong_reading:
        'K open aanel null l₀-yilekku maati pokum — K adichu pinne hunt cheyyu.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'pot-all-trials',
    targetId: 'mb-log-btn',
    text: 'Aaru R values-um — 5, 10, 15, 20, 25, 35; l *koodumbol* l₀-ilekku varum; r consistent aano ennu nokku!',
    clue: 'R koodumbol terminal voltage koodum — null right-ilekku maari.',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'pot-calc-submit',
    targetId: 'mb-results',
    text: 'Mean r = 5.00 Ω, gradient *k = 0.0200 V/cm*, cell EMF *ε = k·l₀ = 1.20 V* — ellam unit koode submit adi!',
    clue: 'Unit marakkalle — r Ω-yilum, k V/cm-yilum, ε V-yilum.',
    completion: { type: 'manual' },
  },
];

export interface PotDemoFrame {
  keyClosed: boolean;
  shuntClosed: boolean;
  rBoxOhms: number;
  jockeyCm: number;
  caption: string;
}

export const POT_DEMO_FRAMES: readonly PotDemoFrame[] = [
  {
    keyClosed: false,
    shuntClosed: false,
    rBoxOhms: 5,
    jockeyCm: 0,
    caption:
      'Keep the driver key open and the jockey at the zero end before anything else.',
  },
  {
    keyClosed: false,
    shuntClosed: false,
    rBoxOhms: 5,
    jockeyCm: 0,
    caption:
      'With the key still open, note where the galvanometer needle rests — that is the zero to confirm.',
  },
  {
    keyClosed: true,
    shuntClosed: false,
    rBoxOhms: 5,
    jockeyCm: 60,
    caption:
      'Close the driver key and slide the jockey — the open-circuit balance sits at l₀ = 60.0 cm.',
  },
  {
    keyClosed: true,
    shuntClosed: true,
    rBoxOhms: 5,
    jockeyCm: 30,
    caption:
      'Close K across R = 5 Ω — the null slides left to 30.0 cm, the terminal-voltage balance.',
  },
  {
    keyClosed: true,
    shuntClosed: true,
    rBoxOhms: 20,
    jockeyCm: 48,
    caption:
      "Raise R chip by chip — the null climbs back toward l₀ as the shunted cell's terminal voltage rises.",
  },
  {
    keyClosed: true,
    shuntClosed: true,
    rBoxOhms: 35,
    jockeyCm: 52.5,
    caption:
      'Every row gives r = R(l₀ − l)/l = 5.00 Ω — mean it, then k = 0.0200 V/cm and ε = k l₀ finish the record.',
  },
];
