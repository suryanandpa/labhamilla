/**
 * Test Tube Rack baby-steps coaching script (Chayakada single voice, plain-string copy)
 * and 6-frame Watch How choreography for the systematic salt analysis.
 * 100% English + Latin-script Manglish: zero Malayalam Unicode, zero tone tiers.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import {
  LEARN_SALT,
  stationInferenceFor,
  stationObservationFor,
  type SaltStationId,
  type StationLogRow,
} from './engine';

export interface SaltDemoFrame {
  /** Stable frame id for keys and tests. */
  id: string;
  /** Station shown on the bench in this frame. */
  stationId: SaltStationId;
  /** True once a clear aqueous solution is ready on the bench. */
  solutionReady: boolean;
  /** Rows already logged up to this frame (the guided CuSO4 story). */
  loggedRows: readonly StationLogRow[];
  /** Caption shown in AutoDemoBar (no "Step N:" prefix). */
  caption: string;
}

/** 7 plain-string Chayakada coach steps (closed event vocabulary only). */
export const SALT_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ttr-preliminary',
    targetId: 'ttr-solution-btn',
    text: 'Aadyam *preliminary tests* — salt-ude colour, smell, water-il solubility ellam note cheyyu; pinne oru *clear aqueous solution* ready aakku!',
    clue: 'White solid aanel cation hint onnum illa; blue aanel oru cation wink cheyyunnu — still, systematic walk thanne vennu.',
    completion: { type: 'action', event: 'setup_complete' },
    mood: 'coaching',
  },
  {
    id: 'ttr-anion-hcl',
    targetId: 'ttr-stn-dilute-hcl',
    text: 'Salt-ile oru pinch-ilekku *dilute HCl* idu — effervescence undO? Gas vannaa *lime water*-ilekku pass cheyyu; illengil anion branch thudarum.',
    clue: 'Colourless odourless gas + lime water milky aanel carbonate range-il aanu.',
    mistakes: {
      wrong_reading:
        'Observation menu-il ninnu correct option select cheyyu — kaanunna effect mathram ezhuthu.',
    },
    completion: { type: 'readings', count: 2 },
    mood: 'coaching',
  },
  {
    id: 'ttr-anion-series',
    targetId: 'ttr-stn-bacl2',
    text: 'Pinne *conc. H₂SO₄* (warm), *BaCl₂*, *AgNO₃* — reagent menu one by one; observation + inference ellaam row-il log cheyyu!',
    clue: 'BaCl₂ ppt dilute HCl-il maayunnundo? Appol carbonate; maayunnilla engil sulphate — athu thanne classic distinction.',
    completion: { type: 'readings', count: 4 },
    mood: 'coaching',
  },
  {
    id: 'ttr-anion-confirm',
    targetId: 'ttr-stn-anion-confirm',
    text: 'Anion-ude *specific confirmatory test* adichu confirm cheyyu — inference column-il correct indication select cheyyu.',
    completion: { type: 'readings', count: 5 },
    mood: 'coaching',
  },
  {
    id: 'ttr-cation-walk',
    targetId: 'ttr-stn-zero-group',
    text: 'Ippo cation walk: aadyam *zero group* (NaOH warm — smell nokku!), pinne group reagents *I to VI* order-il one by one. Precipitate vannaa aa group thalli mark cheyyu!',
    clue: 'Order important aanu — group reagents ammonium salts carry cheyyunnu, athondu zero group first-il original solution-il.',
    completion: { type: 'readings', count: 7 },
    mood: 'coaching',
  },
  {
    id: 'ttr-cation-confirm',
    targetId: 'ttr-stn-cation-confirm',
    text: 'Group kandu pidichu — ippo aa group-ude *confirmatory test*: practice set-il black ppt aanu, NH₄OH excess-il *deep blue* varum!',
    clue: 'Confirmatory pass aanel matram cation-ine pinneykkam — formula balanced aakkan ready.',
    completion: { type: 'readings', count: 8 },
    mood: 'coaching',
  },
  {
    id: 'ttr-conclude',
    targetId: 'ttr-conclusion-formula',
    text: 'Anion select, cation select, *charge-balanced formula* type cheyyu — pinne viva answer cheythu *Submit Attempt* adi!',
    clue: 'Charges balance cheyyu: total positive = total negative. Practice set: Cu²⁺ + SO₄²⁻ 1 : 1 → CuSO₄.',
    completion: { type: 'manual' },
    mood: 'coaching',
  },
];

function learnRow(stationId: SaltStationId): StationLogRow {
  return {
    stationId,
    observation: stationObservationFor(LEARN_SALT, stationId),
    inference: stationInferenceFor(LEARN_SALT, stationId),
  };
}

function cumulativeRows(stationIds: readonly SaltStationId[]): StationLogRow[] {
  return stationIds.map((stationId) => learnRow(stationId));
}

/** 6-frame Watch How choreography: the guided copper(II) sulphate story. */
export const SALT_DEMO_FRAMES: readonly SaltDemoFrame[] = [
  {
    id: 'ttr-demo-preliminary',
    stationId: 'ttr-stn-preliminary',
    solutionReady: true,
    loggedRows: cumulativeRows(['ttr-stn-preliminary']),
    caption:
      'Note the pale blue colour of the given salt and dissolve a little in distilled water — a clear solution is the first requirement.',
  },
  {
    id: 'ttr-demo-dilute-hcl',
    stationId: 'ttr-stn-dilute-hcl',
    solutionReady: true,
    loggedRows: cumulativeRows(['ttr-stn-preliminary', 'ttr-stn-dilute-hcl']),
    caption:
      'Add dilute HCl to a fresh pinch: no effervescence here, so the anion hunt continues with the other reagents.',
  },
  {
    id: 'ttr-demo-bacl2',
    stationId: 'ttr-stn-bacl2',
    solutionReady: true,
    loggedRows: cumulativeRows([
      'ttr-stn-preliminary',
      'ttr-stn-dilute-hcl',
      'ttr-stn-conc-h2so4',
      'ttr-stn-bacl2',
      'ttr-stn-anion-confirm',
    ]),
    caption:
      'BaCl₂ on the solution drops a white precipitate that does NOT dissolve in dilute HCl — sulphate confirmed.',
  },
  {
    id: 'ttr-demo-zero-group',
    stationId: 'ttr-stn-zero-group',
    solutionReady: true,
    loggedRows: cumulativeRows([
      'ttr-stn-preliminary',
      'ttr-stn-dilute-hcl',
      'ttr-stn-conc-h2so4',
      'ttr-stn-bacl2',
      'ttr-stn-anion-confirm',
      'ttr-stn-zero-group',
    ]),
    caption:
      'Warm the original solution with NaOH: a pale blue precipitate but no characteristic gas — no ammonium, on to the group reagents.',
  },
  {
    id: 'ttr-demo-group-2',
    stationId: 'ttr-stn-group-2',
    solutionReady: true,
    loggedRows: cumulativeRows([
      'ttr-stn-preliminary',
      'ttr-stn-dilute-hcl',
      'ttr-stn-conc-h2so4',
      'ttr-stn-bacl2',
      'ttr-stn-anion-confirm',
      'ttr-stn-zero-group',
      'ttr-stn-group-1',
      'ttr-stn-group-2',
    ]),
    caption:
      'Pass H₂S in acidic medium: a black precipitate settles — the cation belongs to Group II.',
  },
  {
    id: 'ttr-demo-confirm',
    stationId: 'ttr-stn-cation-confirm',
    solutionReady: true,
    loggedRows: cumulativeRows([
      'ttr-stn-preliminary',
      'ttr-stn-dilute-hcl',
      'ttr-stn-conc-h2so4',
      'ttr-stn-bacl2',
      'ttr-stn-anion-confirm',
      'ttr-stn-zero-group',
      'ttr-stn-group-1',
      'ttr-stn-group-2',
      'ttr-stn-cation-confirm',
    ]),
    caption:
      'Excess NH₄OH turns it deep blue — copper confirmed. Select sulphate and copper, write CuSO4, then submit.',
  },
];
