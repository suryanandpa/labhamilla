/**
 * Vernier Callipers baby-steps coaching script (3-tier Roast Dial copy)
 * and 6-step Watch How Auto-Demo choreography.
 * English + Latin-script Manglish only — zero Malayalam Unicode.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { VernierSlotId } from './engine';

export const VERNIER_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'vc-zero-check',
    targetId: 'vernier-slot-zero-check',
    text: {
      classroom: 'Step 1: Select *Zero Check*, close the jaws fully, and record the signed *zero error*.',
      chayakada: 'First *Zero Check* eduthu jaws close cheyyu — signed *zero error* nokkiyaal paathi pani kazhinju!',
      unfiltered: 'Aadyam *Zero Check* cheyyu! Jaws adakkathe reading eduthaal ninte marks pooyi.',
    },
    clues: [
      {
        classroom: 'Tap Zero Check, then press Snap to Object to close the jaws to 0.00 cm.',
        chayakada: 'Zero Check thottittu *Snap to Object* adichu jaws close cheyyu.',
        unfiltered: 'Snap button adichal jaws adakkum — simple.',
      },
      {
        classroom: 'Vernier zero right of main zero is positive (+); left of zero is negative (−).',
        chayakada: 'Vernier 0 valathu = *+*, idathu = *−* (negative-il -(10−VC)×LC!).',
        unfiltered: 'Right = plus, left = minus. Sign marakkalle, aashane.',
      },
    ],
    mistakes: {
      zero_sign_flipped: {
        classroom: 'The sign of your zero error is flipped. Right is positive, left is negative.',
        chayakada: 'Aiyyo, zero error *sign maari*! Right = +, left = −.',
        unfiltered: 'Sign flip aayi bro! Plus-um minus-um maariyal Physics karayum.',
      },
      forgot_zero_check: {
        classroom: 'Close the jaws completely (Zero Check) before reading the zero error.',
        chayakada: 'Jaws thurannittu zero error nokkano? Aadyam close cheyyu!',
        unfiltered: 'Open jaws-il zero error nokkiyathu kollam! Close cheyyu first.',
      },
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'vc-pick-sphere',
    targetId: 'vernier-slot-sphere-d',
    text: {
      classroom: 'Step 2: Pick *Sphere d* from the tray and slide the orange handle gently onto the sphere.',
      chayakada: 'Ini *Sphere d* eduthu orange handle drag cheythu ball-il hold cheyyu!',
      unfiltered: '*Sphere d* thodu, handle drag cheyyu — ball thurannu pokalle.',
    },
    clue: {
      classroom: 'Tap Snap to Object if dragging on a small screen feels fiddly.',
      chayakada: 'Phone-il drag difficult aanenkil *Snap to Object* click cheyyu.',
      unfiltered: 'Viralu slip aayal Snap button undo — use cheyyu.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'vc-read-loupe',
    targetId: 'vernier-loupe',
    text: {
      classroom: 'Step 3: Check the *4× Zoom Loupe* — read *MSR* left of vernier 0 and the mango-gold matching tick *VC*.',
      chayakada: '*4× Loupe*-il nokku: vernier 0-nu *idathulla MSR* + mango-gold line *VC*!',
      unfiltered: 'Loupe-il nokki *MSR* left-il ninnum *VC* mango line-il ninnum edukku.',
    },
    mistakes: {
      msr_right: {
        classroom: 'Read MSR just to the LEFT of the vernier zero mark, not to the right.',
        chayakada: 'MSR vernier 0-nu *left*-il aanu, right-il alla!',
        unfiltered: 'Right side-il nokkiyathu thettu — left-ile line edukku!',
      },
      wrong_reading: {
        classroom: 'Double-check MSR (0.1 cm step) and the single coinciding VC tick (0–9).',
        chayakada: 'Alla! Loupe-ile *MSR*um *VC*um onnu koode nokku.',
        unfiltered: 'Thettu! Kannu thurannu loupe-il nokku, aashane.',
      },
    },
    completion: { type: 'manual' },
  },
  {
    id: 'vc-log-reading',
    targetId: 'vernier-log-btn',
    text: {
      classroom: 'Step 4: Enter *MSR* and *VC*, then press *Log Reading* to save the row.',
      chayakada: '*MSR*-um *VC*-um type cheythu *Log Reading* adichu table-il kayattu!',
      unfiltered: 'Chumma irikkanda, *MSR* + *VC* adichu *Log Reading* thallu.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'vc-all-slots',
    targetId: 'vernier-object-tray',
    text: {
      classroom: 'Step 5: Measure the *Cylinder* (d, h) and *Block* (l, b, t) so all 6 slots have a reading.',
      chayakada: 'Super! Ini *Cylinder*-um *Block*-um measure cheythu 6 slot-um green aakku!',
      unfiltered: 'Sphere mathiyo? *Cylinder* + *Block* ellaam adichu 6/6 aakku.',
    },
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'vc-calc-submit',
    targetId: 'vernier-volumes',
    text: {
      classroom: 'Step 6: Calculate the 3 volumes in *cm³ or m³* (watch sig figs!), answer the viva, and *Submit*.',
      chayakada: 'Last step: 3 volume *cm³ / m³*-il calculate cheythu *Submit* adikkam — full marks!',
      unfiltered: 'Volume calculate cheyyu, unit marakkalle, ennit *Submit* pottikku!',
    },
    clue: {
      classroom: 'Sphere: πd³/6 · Cylinder: πd²h/4 · Block: l × b × t. Keep 3–4 significant figures.',
      chayakada: 'V sphere = πd³/6, V cyl = πd²h/4, V block = l×b×t. Unit compulsory!',
      unfiltered: 'Unit ittilenkil mark pokum — cm³ allengi m³ idu.',
    },
    completion: { type: 'manual' },
  },
];

export interface VernierDemoFrame {
  slotId: VernierSlotId;
  jawGapCm: number;
  caption: string;
}

export const VERNIER_DEMO_FRAMES: readonly VernierDemoFrame[] = [
  {
    slotId: 'zero-check',
    jawGapCm: 0,
    caption: 'Close jaws fully (Zero Check) and check where vernier 0 meets main scale 0.',
  },
  {
    slotId: 'sphere-d',
    jawGapCm: 3.4,
    caption: 'Open the lower external jaws wider than the sphere before placing it.',
  },
  {
    slotId: 'sphere-d',
    jawGapCm: 2.14,
    caption: 'Slide the orange handle gently until the jaws touch the sphere without squeezing.',
  },
  {
    slotId: 'cylinder-d',
    jawGapCm: 1.86,
    caption: 'Grip the cylinder across its diameter and spot the mango-gold coinciding tick in the loupe.',
  },
  {
    slotId: 'cylinder-h',
    jawGapCm: 3.42,
    caption: 'Rotate the cylinder lengthwise to measure its height h = 3.42 cm.',
  },
  {
    slotId: 'block-l',
    jawGapCm: 4.28,
    caption: 'Repeat for block l, b and t, apply zero correction, and compute volumes in cm³.',
  },
];
