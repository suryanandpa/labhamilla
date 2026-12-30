/**
 * Virtual Microscope baby-steps coaching script (3-tier Roast Dial copy) and the
 * 6-frame Watch How choreography. English + Latin-script Manglish only.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';

export const MICROSCOPE_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ms-pick-slide',
    targetId: 'microscope-slide-picker',
    text: {
      classroom: 'Step 1: Pick a *slide* from the tray so the micrograph loads into the eyepiece.',
      chayakada: 'Aadyam oru *slide* pick cheyyu — appo aanu eyepiece-il cells kaanunne!',
      unfiltered: 'Slide onnumillathe nokki irunnalum karyamilla. *Slide* pick cheyyu.',
    },
    clue: {
      classroom: 'Tap any slide card above the microscope. Start with the overview slide.',
      chayakada: 'Overview slide thottu thudanga — ellam clear aayirikkum.',
      unfiltered: 'First card thottal mathi, kore lokam kaanam.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ms-scan-10x',
    targetId: 'microscope-objective-ring',
    text: {
      classroom: 'Step 2: Keep *10×* selected and drag the *stage* to scan the slide at low power.',
      chayakada: 'Ippo *10×*-il thanne ninnu stage drag cheythu slide muzhuvan onnu *scan* cheyyu.',
      unfiltered: '*10×*-il scan cheyyathe 40×-ilekku chadikan nokkaruthe — aadyam muzhuvan kaanu.',
    },
    clue: {
      classroom: 'Use the orange stage handle or the arrow buttons to pan the slide around.',
      chayakada: 'Orange stage handle drag cheyyu, allengi arrow buttons use cheyyu.',
      unfiltered: 'Handle pidichu valichal mathi; phone-il arrow buttons um undu.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ms-high-dry',
    targetId: 'microscope-objective-ring',
    text: {
      classroom: 'Step 3: Rotate the nosepiece to *40×* (or 100×) and lock the image using the *focus* knobs.',
      chayakada: 'Ini nosepiece *40×*-ilekku thirichu focus knob vechu image *sharp* aakku!',
      unfiltered: 'Nosepiece *40×*-il aakku. Focus lock aayillel cells ellam blur aayirikkum.',
    },
    clues: [
      {
        classroom: 'Coarse focus brings the image close; fine focus locks it. Watch the focus meter turn green.',
        chayakada: 'Coarse vechu image aduthu kondu varu, fine vechu *lock* cheyyu. Meter green aayal athu locked!',
        unfiltered: 'Coarse = pedi, fine = labham. Meter green aayal focus locked.',
      },
    ],
    mistakes: {
      not_locked: {
        classroom: 'Not locked yet — nudge the fine focus until the focus meter reads 50 % or higher.',
        chayakada: 'Focus lock aayilla! Fine knob onnu koode thatti meter 50 %+ aakku.',
        unfiltered: 'Blur clear aayilla bro — fine knob vechu lock adikkuka.',
      },
    },
    completion: { type: 'action', event: 'focus_locked' },
  },
  {
    id: 'ms-stage-lamp',
    targetId: 'microscope-stage-lamp',
    text: {
      classroom: 'Step 4: Centre the structure with the *stage pan* and set the lamp *brightness* near 100 %.',
      chayakada: '*Stage pan* vechu structure centre-il kondu varu, lamp *brightness* 100 %-nu aduthu veyyu.',
      unfiltered: 'Stage centre-il alla, light-um koothara. Randum onnu adjust cheyyu.',
    },
    clue: {
      classroom: 'Brightness 65 % is dim and 135 % washes out the stain; 100 % is ideal.',
      chayakada: '65 % ittal dark, 135 % ittal wash out — 100 % aanu ideal.',
      unfiltered: 'Lamp 100 % veyyu; koodi koodiyal stain onnum kaanilla.',
    },
    completion: { type: 'manual' },
  },
  {
    id: 'ms-log-reading',
    targetId: 'microscope-reading-form',
    text: {
      classroom: 'Step 5: Fill the observation fields (stage/structure + features) and press *Save observation*.',
      chayakada: 'Observation fields fill cheythu (stage/structure + features) *Save observation* adichu kayattu!',
      unfiltered: 'Kandathu onnum ezhuthiyillel mark illa. Fields fill cheythu *Save* thallu.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'ms-sketch-submit',
    targetId: 'microscope-reading-form',
    text: {
      classroom: 'Step 6: Add your *sketch remark* (labels & magnification) and press *Submit Attempt*.',
      chayakada: 'Last step: *sketch remark* (labels + magnification) ezhuthi *Submit Attempt* adichu kazhikkuka!',
      unfiltered: '*Sketch note* ezhuthu, ennitt *Submit* adichu odu.',
    },
    clue: {
      classroom: 'Your summary card shows practice readiness (4 checkpoints). Botany sub-marks are pending official DHSE circular.',
      chayakada: 'Summary card-il 4 practice checkpoints kaanum — Botany sub-marks official circular varunnathu vare pending aanu.',
      unfiltered: '4 checkpoints mathre ullu; DHSE sub-marks ini official aayittu varum.',
    },
    completion: { type: 'manual' },
  },
];

export interface MicroscopeDemoFrame {
  stepIndex: number;
  objective: 10 | 40 | 100;
  coarse: number;
  fine: number;
  brightness: number;
  panX: number;
  panY: number;
  caption: string;
}

/** 6 controlled Watch How frames — the workspace's demoStepIndex is the single source of truth. */
export const MICROSCOPE_DEMO_FRAMES: readonly MicroscopeDemoFrame[] = [
  {
    stepIndex: 0,
    objective: 10,
    coarse: 50,
    fine: 0,
    brightness: 100,
    panX: 0,
    panY: 0,
    caption: 'Mount the slide, start at 10× and check the whole field at low power.',
  },
  {
    stepIndex: 1,
    objective: 10,
    coarse: 50,
    fine: 0,
    brightness: 100,
    panX: 22,
    panY: -12,
    caption: 'Drag the stage to scan the slide and locate the meristematic region.',
  },
  {
    stepIndex: 2,
    objective: 40,
    coarse: 43,
    fine: 2,
    brightness: 100,
    panX: 22,
    panY: -12,
    caption: 'Rotate the nosepiece to 40×. The field enlarges and the focus window tightens.',
  },
  {
    stepIndex: 3,
    objective: 40,
    coarse: 50,
    fine: 0,
    brightness: 100,
    panX: 22,
    panY: -12,
    caption: 'Turn the coarse knob to bring the image close, then fine-tune until the focus meter locks.',
  },
  {
    stepIndex: 4,
    objective: 40,
    coarse: 50,
    fine: 0,
    brightness: 100,
    panX: -8,
    panY: 6,
    caption: 'Centre the target cell with the stage pan and set lamp brightness near 100 %.',
  },
  {
    stepIndex: 5,
    objective: 100,
    coarse: 50,
    fine: 0.5,
    brightness: 100,
    panX: -8,
    panY: 6,
    caption: 'Switch to 100× for chromosome detail, log the stage and features, then submit.',
  },
];
