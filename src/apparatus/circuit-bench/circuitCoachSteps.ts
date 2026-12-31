/**
 * Circuit Bench baby-steps coaching script (3-tier Roast Dial copy)
 * and 6-frame Watch How choreography.
 * English + Latin-script Manglish only — zero Malayalam Unicode.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';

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
