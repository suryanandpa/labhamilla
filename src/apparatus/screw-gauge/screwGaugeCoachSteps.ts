/**
 * Screw Gauge baby-steps coaching script (3-tier Roast Dial copy)
 * and 6-frame Watch How choreography.
 * English + Latin-script Manglish only — zero Malayalam Unicode.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { ScrewGaugeSlotId } from './engine';

export const SCREW_GAUGE_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'sg-zero-check',
    targetId: 'screw-slot-zero-check',
    text: {
      classroom: 'Select *Zero Check*, bring the faces into contact, and record the signed *zero error*.',
      chayakada: 'Aadyam *Zero Check* eduthu faces adakkuka — signed *zero error* nokkiyaal paathi pani kazhinju!',
      unfiltered: 'Aadyam *Zero Check*! Faces adakkathe reading eduthaal ninte marks pooyi.',
    },
    clues: [
      {
        classroom: 'Tap Zero Check, then press Snap to Specimen to close the faces to 0.00 mm.',
        chayakada: 'Zero Check thottittu *Snap to Specimen* adichu faces close cheyyu.',
        unfiltered: 'Snap button adichal faces adakkum — simple.',
      },
      {
        classroom: 'When faces are closed, a thimble zero below the sleeve reference line is positive (+); above it is negative (−).',
        chayakada: 'Thimble 0 reference line-nu *keel* aayal +, *meel* aayal − (negative-il −(50 − n) × LC!).',
        unfiltered: 'Keel = plus, meel = minus. Sign marakkalle, aashane.',
      },
    ],
    mistakes: {
      zero_sign_flipped: {
        classroom: 'The sign of your zero error is flipped. Below the reference line is positive, above it is negative.',
        chayakada: 'Aiyyo, zero error *sign maari*! Keel = +, meel = −.',
        unfiltered: 'Sign flip aayi bro! Plus-um minus-um maariyal Physics karayum.',
      },
      forgot_zero_check: {
        classroom: 'Close the faces completely (Zero Check) before reading the zero error.',
        chayakada: 'Faces thurannittu zero error nokkano? Aadyam close cheyyu!',
        unfiltered: 'Open faces-il zero error nokkiyathu kollam! Close cheyyu first.',
      },
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'sg-pick-wire',
    targetId: 'screw-specimen-tray',
    text: {
      classroom: 'Pick *Wire d (P1, 0°)* from the tray. Open the thimble wider than the wire, then advance the spindle with the ratchet until it gently stops.',
      chayakada: 'Ini *Wire d (P1, 0°)* select cheythu thimble open cheyyu — wire-nu mukalil aayittu, pinne ratchet kondu gently touch cheyyu!',
      unfiltered: '*Wire d (P1, 0°)* thodu, thimble open cheythu ratchet-il stop cheyyu — thimble kondu amarthalle.',
    },
    clue: {
      classroom: 'Tap Snap to Specimen if dragging the thimble on a small screen feels fiddly.',
      chayakada: 'Phone-il drag difficult aanenkil *Snap to Specimen* click cheyyu.',
      unfiltered: 'Viralu slip aayal Snap button undo — use cheyyu.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'sg-read-loupe',
    targetId: 'screw-loupe',
    text: {
      classroom: 'Check the *4× Magnifier* — read *PSR* from the last full sleeve mark left of the thimble edge and the mango-gold matching circular division *CSR*.',
      chayakada: 'Loupe-il PSR = thimble edge-nu munnil last full sleeve mark; pinje CSR = reference line-il keriyunna division!',
      unfiltered: 'Loupe-il nokki *PSR* left-ile last full sleeve mark, *CSR* reference line-ile mango tick.',
    },
    mistakes: {
      wrong_reading: {
        classroom: 'PSR is the last FULL sleeve mark left of the thimble edge; CSR is the circular division on the reference line.',
        chayakada: 'Alla! Loupe-ile *PSR*um *CSR*um onnu koode nokku.',
        unfiltered: 'Thettu! Kannu thurannu loupe-il nokku, aashane.',
      },
    },
    completion: { type: 'manual' },
  },
  {
    id: 'sg-log-reading',
    targetId: 'screw-log-btn',
    text: {
      classroom: 'Enter *PSR* and *CSR*, then press *Log Reading* to save the row.',
      chayakada: '*PSR*-um *CSR*-um type cheythu *Log Reading* adichu table-il kayattu!',
      unfiltered: 'Chumma irikkanda, *PSR* + *CSR* adichu *Log Reading* thallu.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'sg-all-slots',
    targetId: 'screw-specimen-tray',
    text: {
      classroom: 'Measure the wire at all four positions and both faces of the glass plate so all 6 slots have a reading.',
      chayakada: 'Super! Ini baakki wire slots ellam (90° thirinjum) + glass plate rendu faces-um measure cheythu 6 slot-um green aakku!',
      unfiltered: 'Oru reading mathiyo? Baakki 5 slots adichu 6/6 aakku.',
    },
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'sg-calc-submit',
    targetId: 'screw-results',
    text: {
      classroom: 'Calculate the *mean d*, the *area A = πd²/4* in mm² and the *mean plate thickness*, answer the viva, and *Submit*.',
      chayakada: 'Last step: mean d, area *A = πd²/4* (mm²) + mean t calculate cheythu *Submit* adikkam — full marks!',
      unfiltered: 'Area πd²/4 cheyyu, unit marakkalle, ennit *Submit* pottikku!',
    },
    clue: {
      classroom: 'd = 0.82 mm, so A = π × 0.82² / 4 = 0.5281 ≈ 0.53 mm². Keep the typed units (mm) on d and t.',
      chayakada: 'A = πd²/4 = π × 0.82² / 4 ≈ *0.53 mm²*. Unit ittal mark guaranteed!',
      unfiltered: 'd = 0.82 mm ittal A ≈ 0.53 mm². Unit marannal mark pokum.',
    },
    completion: { type: 'manual' },
  },
];

export interface ScrewGaugeDemoFrame {
  slotId: ScrewGaugeSlotId;
  valueMm: number;
  caption: string;
}

export const SCREW_GAUGE_DEMO_FRAMES: readonly ScrewGaugeDemoFrame[] = [
  {
    slotId: 'zero-check',
    valueMm: 0,
    caption: 'Close the faces (Zero Check) and see where the thimble zero sits on the sleeve reference line.',
  },
  {
    slotId: 'wire-1a',
    valueMm: 1.2,
    caption: 'Rotate the thimble anti-clockwise to open the faces wider than the wire.',
  },
  {
    slotId: 'wire-1a',
    valueMm: 0.82,
    caption: 'Advance the spindle with the ratchet until it gently stops on the wire.',
  },
  {
    slotId: 'wire-1b',
    valueMm: 0.81,
    caption: 'Turn the wire 90° and repeat the diameter at the same point.',
  },
  {
    slotId: 'plate-1',
    valueMm: 3.42,
    caption: 'Slide the glass plate between the faces and stop the spindle on its surface.',
  },
  {
    slotId: 'wire-2a',
    valueMm: 0.83,
    caption: 'Finish all six readings, apply the zero correction and compute the mean diameter.',
  },
];
