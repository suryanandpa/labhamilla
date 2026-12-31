/**
 * Circuit Bench baby-steps coaching script (3-tier Roast Dial copy)
 * and 6-frame Watch How choreography.
 * English + Latin-script Manglish only — zero Malayalam Unicode.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import { LEARN_DIODE, forwardCurrentMa, psuForForward } from './engine';

export const CIRCUIT_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'cb-zero-check',
    targetId: 'circuit-bench-meters',
    text: {
      classroom:
        "Keep the plug *key open* and the *rheostat at maximum*, then note the ammeter's resting *zero error* with its sign.",
      chayakada:
        'Key *open*-il rheostat *maximum*-il vechu ammeter-il zero error nokku — sign-um koodi ezhuthu!',
      unfiltered:
        'Key adakkathe zero error nokkaruthe! Rheostat full-il vechu aadyam zero adichu pidikku.',
    },
    clue: {
      classroom:
        'Closing the key with the rheostat low can drive the current past the meter range — maximum resistance first, always.',
      chayakada:
        'Rheostat maximum-il thanne key close cheyyu — illenkil meter-iye veenam.',
      unfiltered: 'Meter poakum bro. Rheostat max, pinne key.',
    },
    mistakes: {
      zero_error_sign_flipped: {
        classroom: 'Needle above zero is negative, below zero is positive — check your sign.',
        chayakada: 'Needle zero-nu *meel* aayal −, *keel* aayal +. Sign onnu nokku.',
        unfiltered: 'Sign flip aayi bro! Meel = minus, keel = plus.',
      },
      forgot_zero_check: {
        classroom: 'Note the ammeter zero with the key open before any trial.',
        chayakada: 'Key open-ilyirunnellam zero error ezhuthu — aadyam athu.',
        unfiltered: 'Zero note cheyyathe pokkaaruthe. Aadyam adichu pidikku.',
      },
    },
    completion: { type: 'manual' },
  },
  {
    id: 'cb-verify-circuit',
    targetId: 'circuit-bench-svg',
    text: {
      classroom:
        'Tap the circuit that matches this bench: *ammeter in series* with the wire and battery, *voltmeter in parallel* across the wire.',
      chayakada:
        'Correct circuit tap cheyyu — ammeter *series*-il, voltmeter wire-nu *parallel*-il!',
      unfiltered:
        'Ammeter line-il, voltmeter wire-nu thazhottu — sheriya circuit edikkathe pottikkalle.',
    },
    clue: {
      classroom:
        'The full line current passes through the ammeter; the voltmeter only compares the two ends of the wire.',
      chayakada:
        'Full current ammeter-il varum; voltmeter wire-nu randu thala mathram nokkum.',
      unfiltered: 'Series = current line. Parallel = across the wire. Athu thanne logic.',
    },
    mistakes: {
      wrong_circuit: {
        classroom: 'Series carries the current; parallel measures the drop across the wire.',
        chayakada: 'Series-il current odum; parallel-il wire-nu across ulla drop.',
        unfiltered: 'Ammeter line-il, voltmeter across-il. Innu thanne byheart cheyyu.',
      },
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'cb-close-key',
    targetId: 'circuit-bench-key',
    text: {
      classroom:
        'Close the *plug key* — the ammeter shows a small current and the voltmeter reads the drop across the wire.',
      chayakada:
        'Key *close* cheyyu — ammeter-il cheriya current, voltmeter-il wire-nu across ulla voltage.',
      unfiltered:
        'Key adichu. Meters-um ningalum onnu ellarum urangiyanenkil paddikkaruthe.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'cb-log-trial',
    targetId: 'circuit-log-btn',
    text: {
      classroom:
        'Read both meters at *eye level*, enter *I* (A) and *V* (V), work out *R = V/I* and press *Log Reading*.',
      chayakada:
        'Kannu *meter-nu thazhottu* vechu I-um V-um ezhuthu, *R = V/I* kanakku, pinne *Log Reading*!',
      unfiltered: 'Eye level-il nokkathe vaangi eduthaal mark varilla. *Log Reading* thallu.',
    },
    clue: {
      classroom:
        'The current column takes amperes — 34 mA is entered as 0.034 A or 34 mA; keep the unit on every entry.',
      chayakada:
        'Current column A-il aanu — 34 mA-ennu 0.034 A aakki ezhuthu; unit-um koodi.',
      unfiltered: 'mA-ntu A aakkan ariyilleno? 1000 maari ezhuthu, unit-itte.',
    },
    mistakes: {
      wrong_reading: {
        classroom: 'Check the scale: the ammeter dial reads milliamperes, the table takes amperes.',
        chayakada: 'Dial mA-il aanu, table A-il — 1000 maari ezhuthu.',
        unfiltered: 'Dial-um table-um randu vilakum. ×1000 marakkalle.',
      },
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'cb-all-trials',
    targetId: 'circuit-log-btn',
    text: {
      classroom:
        'Finish all *six trials*, tapping each chip so the rheostat lands on a new position — a wide spread makes the V–I line trustworthy.',
      chayakada:
        'Aaru trials-um cheyyu — oro chip-um thottu rheostat puthu idathu varanam; spreadWide aanel graph straight-line trust cheyyam.',
      unfiltered:
        'Ore idathu ninnu aaru reading eduthu graph enna cheyyu? Chips ellam thottu vaariyippikkum.',
    },
    clue: {
      classroom:
        'Each trial moves the current by at least 10 mA here, so the six points spread cleanly along the line.',
      chayakada:
        'Oro trial-um 10 mA-ntu kazhivu current maattum — points adakkam-illa.',
      unfiltered: 'Points onnu cherthu irangumo? Chips thottu thottu edukku.',
    },
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'cb-calc-submit',
    targetId: 'circuit-results',
    text: {
      classroom:
        'Take the *slope* of the V–I graph for R, then compute *A = πd²/4* and *ρ = RA/L* and *Submit*.',
      chayakada:
        'Graph-il *slope*-il R edukku, pinne *A = πd²/4*, *ρ = RA/L* — submit adi, full marks!',
      unfiltered:
        'Slope nokki R edukku, area-resistivity kanakku adichu *Submit* pottikku — unit marakkalle!',
    },
    clue: {
      classroom:
        'Practice wire: R = 10 Ω, so A = π × 0.34²/4 ≈ 0.0908 mm² and ρ = RA/L ≈ 1.13 × 10⁻⁶ Ω·m with L = 0.80 m, d = 0.34 mm.',
      chayakada:
        'Practice wire: R = 10 Ω, A ≈ 0.0908 mm², ρ ≈ 1.13 × 10⁻⁶ Ω·m — L = 0.80 m, d = 0.34 mm.',
      unfiltered:
        'Kanakku: R 10 Ω, A 0.09 mm², rho 1.13e-6 Ω·m. Unit-itte marannal mark poakum.',
    },
    completion: { type: 'manual' },
  },
];

export interface CircuitDemoFrame {
  keyClosed: boolean;
  rheostatOhms: number;
  /** Cumulative LEARN_WIRE trial points shown on the V–I graph at this frame. */
  graphPointCount: number;
  caption: string;
}

export const CIRCUIT_DEMO_FRAMES: readonly CircuitDemoFrame[] = [
  {
    keyClosed: false,
    rheostatOhms: 95,
    graphPointCount: 0,
    caption: 'Keep the plug key open and the rheostat at its maximum 95 Ω before anything else.',
  },
  {
    keyClosed: false,
    rheostatOhms: 95,
    graphPointCount: 1,
    caption:
      'With the key still open, note where the ammeter needle rests — that is the ammeter zero to correct.',
  },
  {
    keyClosed: true,
    rheostatOhms: 90,
    graphPointCount: 3,
    caption:
      'Close the plug key — a small 20 mA current flows and the voltmeter reads 0.20 V across the wire.',
  },
  {
    keyClosed: true,
    rheostatOhms: 40,
    graphPointCount: 6,
    caption:
      'Slide the rheostat down — both meters climb together, exactly as V = IR predicts.',
  },
  {
    keyClosed: true,
    rheostatOhms: 10,
    graphPointCount: 6,
    caption:
      'Take five or six trials across the whole rheostat range, logging I and V each time.',
  },
  {
    keyClosed: true,
    rheostatOhms: 23.3333,
    graphPointCount: 6,
    caption:
      'Plot V against I from your table — the best-fit line through the origin gives R, and ρ = RA/L finishes the record.',
  },
];

/* ========================================================================== */
/* Galvanometer bench — half-deflection method (plain-string Chayakada copy)  */
/* ========================================================================== */

export const GALVANOMETER_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'galv-zero-check',
    targetId: 'circuit-bench-meters',
    text: 'Key *open*-il galvanometer needle *zero*-il undu ennu nokku — resting zero sign-um koodi ezhuthu!',
    clue: 'Zero error note cheyyathe trial thudanganda — aadyam adichu pidikku.',
    completion: { type: 'manual' },
  },
  {
    id: 'galv-verify-circuit',
    targetId: 'circuit-bench-svg',
    text: 'Correct circuit tap cheyyu — cell, key, *high resistance R* ellaam *series*-il; shunt S galvanometer-nu *parallel*-il!',
    clue: 'R box current-ine limit cheyyum; shunt needle-nte koode current-I *bypass* cheyyum.',
    mistakes: {
      wrong_circuit: 'Series-il R, parallel-il shunt — athu thanne half-deflection circuit.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'galv-initial-deflection',
    targetId: 'circuit-bench-key',
    text: 'Key close cheyyu — needle oru *full deflection* kaanikkum; aa theta-zero dial-il ninnu vayikku.',
    completion: { type: 'manual' },
  },
  {
    id: 'galv-half-adjust',
    targetId: 'circuit-shunt-slider',
    text: 'Shunt key *K2* adichu S *pathukke* adjust cheyyu — needle theta-zero-ntu *exactly aara* (half) varunna idathu nirthu!',
    clue: 'Deflection half aayal shunt-ilum galvanometer-ilum *same current* — appol G = R·S/(R−S) ready!',
    mistakes: {
      wrong_reading: 'Needle iniyum full-il aanu — S kurakkathe half varan nirthu.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'galv-all-trials',
    targetId: 'circuit-log-btn',
    text: 'Aaru chips-um cheyyu — oro chip-um *puthu R* setting-il; G consistent aano ennu nokku!',
    clue: 'R box value koodumbol S-um koodum — pattern nokku.',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'galv-calc-submit',
    targetId: 'circuit-results',
    text: 'Mean G, figure of merit *k = Ig/theta*, pinne ammeter shunt *S = Ig·G/(I−Ig)* — compute cheythu *Submit* adi, full marks!',
    clue: 'Practice set: G = 100 Ω, k = 0.1 mA/div, range 3 A shunt ≈ 0.10 Ω.',
    completion: { type: 'manual' },
  },
];

export interface GalvanometerDemoFrame {
  keyClosed: boolean;
  shuntConnected: boolean;
  rBoxOhms: number;
  shuntOhms: number;
  caption: string;
}

export const GALVANOMETER_DEMO_FRAMES: readonly GalvanometerDemoFrame[] = [
  {
    keyClosed: false,
    shuntConnected: false,
    rBoxOhms: 900,
    shuntOhms: 90,
    caption: 'Keep the plug key open with the shunt key K2 off before anything else.',
  },
  {
    keyClosed: false,
    shuntConnected: false,
    rBoxOhms: 900,
    shuntOhms: 90,
    caption:
      'With the key still open, note where the galvanometer needle rests — that is the zero to confirm.',
  },
  {
    keyClosed: true,
    shuntConnected: false,
    rBoxOhms: 900,
    shuntOhms: 90,
    caption: 'Close K1 — the needle swings to a full 20-division deflection with R = 900 Ω.',
  },
  {
    keyClosed: true,
    shuntConnected: true,
    rBoxOhms: 900,
    shuntOhms: 90,
    caption:
      'Close the shunt key and bring S to 90.0 Ω — the deflection falls to exactly half, 10 divisions.',
  },
  {
    keyClosed: true,
    shuntConnected: true,
    rBoxOhms: 1150,
    shuntOhms: 92,
    caption:
      'A fresh R moves the full deflection; re-adjusting the shunt halves it again — G stays consistent.',
  },
  {
    keyClosed: true,
    shuntConnected: true,
    rBoxOhms: 1230,
    shuntOhms: 92.5,
    caption:
      'Take the mean G = 100 Ω, the figure of merit k = 0.1 mA/div, and the 3 A shunt ≈ 0.10 Ω to finish the record.',
  },
];

/* ========================================================================== */
/* Diode & Zener bench — forward/reverse characteristics (Chayakada copy)      */
/* ========================================================================== */

export const DIODE_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'dio-verify-circuit',
    targetId: 'circuit-bench-svg',
    text: 'Forward circuit tap cheyyu — *mA meter series*-il, voltmeter diode-nu *across*-il!',
    mistakes: {
      wrong_circuit: 'Series-il meter, across-il voltmeter — diode circuit-ilum athu thanne rule.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'dio-forward-low',
    targetId: 'circuit-log-btn',
    text: 'PSU *cheriya voltage*-il vechu aadyam edukku — knee-ntu thazhe diode current *almost zero* aanu!',
    clue: 'Zero reading-ukal thettalla — cut-in voltage kazhinjittu mathram current varum.',
    completion: { type: 'readings', count: 2 },
  },
  {
    id: 'dio-forward-knee',
    targetId: 'circuit-log-btn',
    text: 'Knee zone-il PSU *pathukke* noku — 0.6 V aduthu current *steep*-aayi maari! Knee voltage record cheyyu.',
    clue: 'Current 1 mA aakunna forward voltage aanu knee — Si diode-il 0.5 to 0.7 V.',
    completion: { type: 'readings', count: 4 },
  },
  {
    id: 'dio-reverse-si',
    targetId: 'circuit-bias-switch',
    text: 'Diode *reverse* cheyyu, microammeter idu — reverse current µA-il *saturation*, voltage koodthalum maariyilla!',
    clue: 'Microammeter range-ilekku maariyilla nammal — reverse rows-ku athu thanne meter.',
    completion: { type: 'readings', count: 5 },
  },
  {
    id: 'dio-zener-swap',
    targetId: 'circuit-component-switch',
    text: 'Zener diode *swap* cheyyu PSU kooduthu — *breakdown*-il voltage Vz-il adakkam, current mathram maari!',
    clue: 'PSU koodumbol current varunnu, voltage nilkunnu — athu thanne regulation.',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'dio-graph',
    targetId: 'diode-forward-graph',
    text: 'Forward + reverse curves nokku — *knee*, *saturation*, *breakdown* ellam graph-il mark cheyyu.',
    completion: { type: 'manual' },
  },
  {
    id: 'dio-calc-submit',
    targetId: 'circuit-results',
    text: 'Knee voltage, saturation current, Vz — ellam *unit koode* type cheythu Submit adi!',
    clue: 'Practice set: knee 0.6 V, saturation 6 µA, Vz 5.1 V — unit marakkalle!',
    completion: { type: 'manual' },
  },
];

export interface DiodeDemoFrame {
  bias: 'forward' | 'reverse';
  component: 'diode' | 'zener';
  psuV: number;
  /** Cumulative forward points plotted from the guided table. */
  forwardPointCount: number;
  /** Cumulative reverse points plotted from the guided table. */
  reversePointCount: number;
  caption: string;
}

const DEMO_DIODE_PAST_KNEE_PSU = psuForForward(0.65, forwardCurrentMa(0.65, LEARN_DIODE.kneeV));
const DEMO_DIODE_REVERSE_PSU = LEARN_DIODE.chips[4]?.psuV ?? 10;
const DEMO_DIODE_ZENER_PSU = LEARN_DIODE.chips[5]?.psuV ?? 8.1;

export const DIODE_DEMO_FRAMES: readonly DiodeDemoFrame[] = [
  {
    bias: 'forward',
    component: 'diode',
    psuV: 0.2,
    forwardPointCount: 1,
    reversePointCount: 0,
    caption: 'Set a small forward voltage — below the knee the milliammeter barely moves.',
  },
  {
    bias: 'forward',
    component: 'diode',
    psuV: 1.6,
    forwardPointCount: 2,
    reversePointCount: 0,
    caption:
      'At 0.60 V the current just reaches 1 mA — that is the knee (cut-in) voltage.',
  },
  {
    bias: 'forward',
    component: 'diode',
    psuV: DEMO_DIODE_PAST_KNEE_PSU,
    forwardPointCount: 3,
    reversePointCount: 0,
    caption: 'Past the knee the current climbs steeply — 0.65 V gives about 2.7 mA.',
  },
  {
    bias: 'forward',
    component: 'diode',
    psuV: DEMO_DIODE_PAST_KNEE_PSU,
    forwardPointCount: 4,
    reversePointCount: 0,
    caption: 'Plot V_f against I_f: flat below the knee, then the sharp rise.',
  },
  {
    bias: 'reverse',
    component: 'diode',
    psuV: DEMO_DIODE_REVERSE_PSU,
    forwardPointCount: 4,
    reversePointCount: 1,
    caption:
      'Reverse the diode and switch to the microammeter — a steady 6 µA saturation current, whatever the voltage.',
  },
  {
    bias: 'reverse',
    component: 'zener',
    psuV: DEMO_DIODE_ZENER_PSU,
    forwardPointCount: 4,
    reversePointCount: 2,
    caption:
      'Swap in the Zener and raise the supply — at 5.1 V it breaks down: the voltage pins while the current grows to 3 mA.',
  },
  {
    bias: 'reverse',
    component: 'zener',
    psuV: DEMO_DIODE_ZENER_PSU,
    forwardPointCount: 4,
    reversePointCount: 2,
    caption:
      'Mark the knee, the saturation level and the breakdown voltage on your two curves, then finish the record.',
  },
];
