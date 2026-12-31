/**
 * Spherometer baby-steps coaching script (3-tier Roast Dial copy)
 * and 6-frame Watch How choreography.
 * English + Latin-script Manglish only — zero Malayalam Unicode.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { SpherometerSlotId } from './engine';

export const SPHEROMETER_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'sp-plane-ref',
    targetId: 'sphe-slot-plane-ref',
    text: {
      classroom: 'Select *Plane Ref*, lower the central screw until the tip just touches the plane glass (the legs stop rocking), and record the signed *zero error*.',
      chayakada: 'Spherometer plane glass-il vechu screw lower cheyyu — tip just touch aayi rocking nirthunna stop!',
      unfiltered: 'Tip-um surface-um koodi ippo! Over-tight cheythaal h reading yanthram pooyi.',
    },
    clues: [
      {
        classroom: 'Tap Plane Ref, then press Snap to Specimen to bring the tip just onto the plane glass at 0.00 mm.',
        chayakada: 'Plane Ref thottittu *Snap to Specimen* adichu tip-ine plane glass-il ethikkuka.',
        unfiltered: 'Snap button adichal tip plane-il ethum — simple.',
      },
      {
        classroom: 'On the plane glass, a thimble zero below the reference line is positive (+); above it is negative (−).',
        chayakada: 'Plane glass-il thimble 0 reference line-nu *keel* aayal +, *meel* aayal − (negative-il −(100 − n) × LC!).',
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
        classroom: 'Let the tip just touch the plane glass before recording the zero error.',
        chayakada: 'Tip plane glass-il ninnu mukalil aanallo! Aadyam Snap to Specimen adichu touch cheyyu.',
        unfiltered: 'Tip surface-il illathe zero error nokkiyathu kollam! Lower cheyyu first.',
      },
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'sp-pick-bench',
    targetId: 'sphe-bench-tray',
    text: {
      classroom: 'Pick *Plate t (place 1)* from the bench tray. Raise the screw, slide the glass plate under the central tip, then lower the tip onto the plate.',
      chayakada: 'Ini *Plate t (place 1)* select cheyyu — screw raise cheythu plate slide cheyyu, pinne tip-ine plate-il gently lower cheyyu!',
      unfiltered: '*Plate t (place 1)* thodu, plate idu, screw lower cheyyu — over-tight venda.',
    },
    clue: {
      classroom: 'Tap Snap to Specimen if dragging the circular disc on a small screen feels fiddly.',
      chayakada: 'Phone-il drag difficult aanenkil *Snap to Specimen* click cheyyu.',
      unfiltered: 'Viralu slip aayal Snap button undo — use cheyyu.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'sp-read-loupe',
    targetId: 'sphe-loupe',
    text: {
      classroom: 'Check the *4× Magnifier* — read *PSR* from the pitch scale and the mango-gold matching circular division *CSR* under the index line.',
      chayakada: 'Loupe-il nokku: pitch scale-il ninnu *PSR* + index line-il keriyunna mango-gold *CSR*!',
      unfiltered: 'Loupe-il nokki *PSR* pitch scale-il ninnum *CSR* mango line-il ninnum edukku.',
    },
    mistakes: {
      wrong_reading: {
        classroom: 'PSR is the last full pitch scale mark at the disc edge; CSR is the circular division under the index line.',
        chayakada: 'Alla! Loupe-ile *PSR*um *CSR*um onnu koode nokku.',
        unfiltered: 'Thettu! Kannu thurannu loupe-il nokku, aashane.',
      },
    },
    completion: { type: 'manual' },
  },
  {
    id: 'sp-log-reading',
    targetId: 'sphe-log-btn',
    text: {
      classroom: 'Enter *PSR* and *CSR*, then press *Log Reading* to save the row.',
      chayakada: '*PSR*-um *CSR*-um type cheythu *Log Reading* adichu table-il kayattu!',
      unfiltered: 'Chumma irikkanda, *PSR* + *CSR* adichu *Log Reading* thallu.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'sp-all-slots',
    targetId: 'sphe-bench-tray',
    text: {
      classroom: 'Measure the plate at three places and the screw depression h on the curved surface three times so all 6 slots have a reading.',
      chayakada: 'Super! Ini plate-ine moonnu sthalathum, curved surface-il h moonnu thavana-um measure cheythu 6 slot-um green aakku!',
      unfiltered: 'Oru reading mathiyo? Plate 3 + curve 3 adichu 6/6 aakku.',
    },
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'sp-calc-submit',
    targetId: 'sphe-results',
    text: {
      classroom: 'Calculate the *mean t*, *mean h* and *R = l²/(6h) + h/2* in mm or cm, answer the viva, and *Submit*.',
      chayakada: 'Last step: mean t, mean h + *R = l²/(6h) + h/2* (mm or cm) calculate cheythu *Submit* adikkam!',
      unfiltered: 'R = l²/6h + h/2 cheyyu, unit marakkalle, ennit *Submit* pottikku!',
    },
    clue: {
      classroom: 'l = 42.0 mm and h = 3.24 mm give R = 1764 / 19.44 + 1.62 ≈ 92.36 mm (or 9.24 cm). Type the unit with your answer.',
      chayakada: 'R = l²/6h + h/2 = 42²/(6 × 3.24) + 3.24/2 ≈ *92.36 mm* (9.24 cm). Unit compulsory!',
      unfiltered: 'l = 42 mm, h = 3.24 mm ittal R ≈ 92.36 mm. Unit marannal mark pokum.',
    },
    completion: { type: 'manual' },
  },
];

export interface SpherometerDemoFrame {
  slotId: SpherometerSlotId;
  valueMm: number;
  caption: string;
}

export const SPHEROMETER_DEMO_FRAMES: readonly SpherometerDemoFrame[] = [
  {
    slotId: 'plane-ref',
    valueMm: 0,
    caption: 'Level the spherometer on the plane glass and lower the screw until the tip just touches.',
  },
  {
    slotId: 'plate-1',
    valueMm: 4.3,
    caption: 'Raise the screw, slide the plate under the central leg and lower the tip onto the plate.',
  },
  {
    slotId: 'plate-2',
    valueMm: 4.32,
    caption: 'Repeat the plate thickness at another place; the difference from the plane reading is the thickness.',
  },
  {
    slotId: 'curve-1',
    valueMm: 3.24,
    caption: 'Move onto the curved surface and lower the tip until it just touches — the screw is depressed by h.',
  },
  {
    slotId: 'curve-2',
    valueMm: 3.24,
    caption: 'Take repeated depression readings so the mean h is steady.',
  },
  {
    slotId: 'curve-3',
    valueMm: 3.24,
    caption: 'Compute R = l²/6h + h/2 with the supplied leg distance l.',
  },
];
