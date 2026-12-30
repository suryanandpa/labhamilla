/**
 * Titration Rig baby-steps coaching script (3-tier Roast Dial copy)
 * and 7-frame Watch How Auto-Demo choreography.
 * English + Latin-script Manglish only: zero Malayalam Unicode.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import { WARM_TARGET_C, type FlaskState } from './engine';

export const TITRATION_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ti-principle',
    targetId: 'titration-pregate',
    text: {
      classroom:
        'Step 1: Clear the *5-minute Principle & Procedure gate*: tick all four checks, then press *Start Titration*. The burette stays locked until the gate is done.',
      chayakada:
        'Aadyam *Principle & Procedure gate* thaliyil clear cheyyu — naalu check-um tick cheythu *Start Titration* adikku. Gate kazhiyathe burette thurakkilla!',
      unfiltered:
        'Gate thurannittu mathi baaki pani. Naalu box tick cheyyathe *Stream* or *Drop* adicha control lock aayi irikkum.',
    },
    clues: [
      {
        classroom: 'The examiner supplies standard KMnO4 of known N1 — you never weigh a primary standard here.',
        chayakada: 'Standard KMnO4 examiner thanne thannu; thanne weigh cheythu standard prepare cheyyanda.',
        unfiltered: 'Weighing balance nokki time kalayanda — KMnO4 examiner thannirikkunnu.',
      },
      {
        classroom: 'Add ~10 mL dilute H2SO4, warm to 60-70 C, read the upper meniscus, and use N1V1 = N2V2.',
        chayakada: '~10 mL dilute H2SO4, 60-70 C warm, upper meniscus reading, N1V1 = N2V2 — ithu thanne gate.',
        unfiltered: 'Acid, choodu, upper meniscus, Normality formula — naalu check-um tick thallu.',
      },
    ],
    mistakes: {
      gate_incomplete: {
        classroom: 'Gate is not complete yet. Tick all four confirmations to unlock the stopcock, Stream and Drop.',
        chayakada: 'Gate complete aayittilla! Naalu check-um tick cheythu *Start Titration* adikku.',
        unfiltered: 'Gate thurannilla; stream/drop work cheyyilla. Naalu box tick cheyyu.',
      },
    },
    completion: { type: 'action', event: 'principle_confirmed' },
    mood: 'coaching',
  },
  {
    id: 'ti-setup',
    targetId: 'titration-setup',
    text: {
      classroom:
        'Step 2: Prep the bench: *Fill & Zero Burette* (remove the air bubble), *Pipette 20 mL* oxalic acid, add *10 mL dilute H2SO4*, then *Warm Flask* to 60-70 C.',
      chayakada:
        'Ini bench ready aakku: burette *fill & zero* (bubble pokanam!), *20 mL* oxalic pipette, *10 mL dilute H2SO4*, ennit flask *60-70 C* vare warm.',
      unfiltered:
        'Bubble marippichu burette zero aakku; 20 mL oxalic + 10 mL H2SO4 ittu flask choodaakku. Setup kazhinjittu mathi drop thallan.',
    },
    clues: [
      {
        classroom: 'Air bubble in the tip steals volume from your titre — always remove it before setting 0.00 mL.',
        chayakada: 'Tip-ile air bubble titre volume kaalum kurakkum; 0.00 mL set cheyyum munpe bubble pokkuka.',
        unfiltered: 'Bubble irunnu reading eduthaal titre thettum. Fill & Zero button adichu bubble pokku.',
      },
    ],
    mistakes: {
      forgot_acid: {
        classroom: 'No dilute H2SO4 yet! Without acid, KMnO4 forms muddy-brown MnO2 instead of Mn2+.',
        chayakada: 'H2SO4 add cheythittilla! Acid illathe KMnO4 ittaal muddy-brown MnO2 varum, endpoint kaanilla.',
        unfiltered: 'Acid illatha flask-ilekku KMnO4 ozhichal brown kuzhappam mathram. Add 10 mL dil. H2SO4 first!',
      },
      forgot_heat: {
        classroom: 'The flask is still cold. Warm gently to 60-70 C so the reaction is fast, but never above 80-90 C.',
        chayakada: 'Flask innum thanuppanu. 60-70 C vare gently warm cheyyu — 80-90 C kalayan paadilla.',
        unfiltered: 'Choodaakkathe drop ittal reaction valare slow, udane brown aakum. Warm Flask adikku.',
      },
    },
    completion: { type: 'action', event: 'setup_complete' },
    mood: 'coaching',
  },
  {
    id: 'ti-titrate',
    targetId: 'titration-controls',
    text: {
      classroom:
        'Step 3: Run KMnO4 slowly with constant swirling. Near the endpoint add drops one at a time and stop at the first *permanent pale pink* (upper meniscus reading).',
      chayakada:
        'Ippo KMnO4 pathukke ozhukku, idaykku flask swirl cheyyu. Endpoint aduthu drop by drop add cheythu, *permanent pale pink* vanna udane nirthu!',
      unfiltered:
        'Stream adichu ozhichu kalayanda — endpoint aduthu drop mathram. Pale pink vannal stop, allenkil deep magenta aayi marks poom.',
    },
    clues: [
      {
        classroom: 'Add ~1.5 mL quickly, then switch to drops. KMnO4 is dark and opaque, so read the UPPER meniscus in the loupe.',
        chayakada: 'Aadyam ~1.5 mL stream, ennit drop-ilekku maaru. KMnO4 dark aanu — loupe-ile *upper meniscus* thanne vayikkanam.',
        unfiltered: 'Stream + drop mix cheyyu. Upper meniscus marannal reading motham thettum.',
      },
      {
        classroom: 'A transient pink flash that vanishes on swirling is NOT the endpoint. Swirl and continue until the pale pink stays.',
        chayakada: 'Swirl cheythappo pink maayunnundo? Athu endpoint alla. Swirl cheythu veendum drop idu.',
        unfiltered: 'Maayunna pink flash endpoint alla. Swirl adichu nirthathe drop thudaru.',
      },
    ],
    mistakes: {
      forgot_acid: {
        classroom: 'Muddy brown MnO2! KMnO4 needs dilute H2SO4. Discard this trial and add acid before the next run.',
        chayakada: 'Muddy brown MnO2 aayi! Acid illatha KMnO4 angane thanne. Trial discard cheythu acid add cheyyu.',
        unfiltered: 'Brown kuzhappam — acid add cheyyan marannu. Discard & Next Trial adichu veendum thudangu.',
      },
      cold_flask: {
        classroom: 'Too cold! Running KMnO4 below 55 C gives a sluggish reaction and brown MnO2. Warm the flask first.',
        chayakada: 'Valare thanuppu! 55 C-ku thazhe KMnO4 ozhichal reaction slow, brown MnO2 varum. Warm cheyyu.',
        unfiltered: 'Cold flask-ilekku stream ozhichal brown aakum. Warm Flask adichittu mathi thudangan.',
      },
      overshot: {
        classroom: 'Overshot to deep magenta! The endpoint was the first permanent pale pink. Discard this trial and repeat.',
        chayakada: 'Overshoot aayi — deep magenta! Endpoint pale pink aanu. Discard & Next Trial adichu repeat cheyyu.',
        unfiltered: 'Pale pink vittu poyi deep magenta adichu. Aa trial kalayuka, veendum cheyyu.',
      },
      no_endpoint: {
        classroom: 'Not at the pale pink endpoint yet — keep swirling and adding KMnO4 dropwise.',
        chayakada: 'Iniyum pale pink aayittilla. Swirl cheythu drop thudaru.',
        unfiltered: 'Pale pink vannittilla. Innu log cheythaal row thettum.',
      },
    },
    completion: { type: 'action', event: 'endpoint_reached' },
    mood: 'coaching',
  },
  {
    id: 'ti-log-trial',
    targetId: 'titration-log-btn',
    text: {
      classroom:
        'Step 4: Read the final burette reading at the upper meniscus, then press *Log Trial (IBR / FBR / V1)* to save the row.',
      chayakada:
        'Reading kandu pidichu *Log Trial* adichu row save cheyyu — IBR, FBR, V1 ellaam table-il kayari.',
      unfiltered:
        'Table-il row veno? *Log Trial* thallu. Final reading upper meniscus aanu, marakkalle.',
    },
    clues: [
      {
        classroom: 'V1 = final burette reading - initial burette reading. Keep two decimal places, e.g. 16.00 mL.',
        chayakada: 'V1 = FBR - IBR. Randu decimal vare idu, example 16.00 mL.',
        unfiltered: 'FBR-il ninnu IBR kurachu V1 idu. Two decimals thanne.',
      },
      {
        classroom: 'Press Discard & Next Trial to reset the flask for the next run; the burette reading continues from where it stopped.',
        chayakada: 'Next trial-nu *Discard & Next Trial* adikku; burette reading avide ninnu thanne continue cheyyum.',
        unfiltered: 'Next trial adikkum munpe Log Trial marannal row pokum. Discard adichu veendum thudangu.',
      },
    ],
    mistakes: {
      no_endpoint: {
        classroom: 'Reached pale pink first! A trial logged before the endpoint cannot be concordant.',
        chayakada: 'Pale pink aavum munpe log cheythu! Endpoint ethaaathe trial concordant aavilla.',
        unfiltered: 'Endpoint aavathe log cheythal volume thettum. Pale pink vare poi log thallu.',
      },
    },
    completion: { type: 'readings', count: 1 },
    mood: 'coaching',
  },
  {
    id: 'ti-concordant',
    targetId: 'titration-trial-panel',
    text: {
      classroom:
        'Step 5: Discard & repeat the trial until at least *two concordant trials* agree within 0.10 mL. Outliers are rejected from the mean.',
      chayakada:
        'Trial veendum repeat cheyyu — kurachu *randu concordant trials* 0.10 mL-ukullil agree cheyyanam. Outliers mean-il edukkilla.',
      unfiltered:
        'Oru trial mathram mathiyalla! Randu ennam 0.10 mL-ukullil match aakunna vare discard & repeat thallu.',
    },
    clues: [
      {
        classroom: 'Concordant means each titre is within +/-0.10 mL of the others. A single odd titre is an outlier.',
        chayakada: 'Concordant ennu parayunnathu oro titre-um baakiyullathinte +/-0.10 mL-ukullil venam. Oru odd titre outlier aanu.',
        unfiltered: '0.10 mL-ukullil varatha reading outlier — athu mean-il cherkkanda.',
      },
      {
        classroom: 'Refill and re-zero the burette if it runs short; keep removing air bubbles every time.',
        chayakada: 'Burette empty aavukayanengil veendum fill & zero cheyyu; bubble marakkalle.',
        unfiltered: 'Burette empty aayal fill & zero veendum. Bubble ullil vittal titre thettum.',
      },
    ],
    mistakes: {
      not_concordant: {
        classroom: 'Those trials differ by more than 0.10 mL. Discard the odd run and repeat carefully.',
        chayakada: 'Aa randu trial-ukal 0.10 mL-il kooduthal vyathyasam undu. Odd run discard cheythu veendum cheyyu.',
        unfiltered: 'Randu reading thammil 0.10 mL-il kooduthal gap. Angane mean eduthal calculation thettum.',
      },
    },
    completion: { type: 'readings', count: 2 },
    mood: 'coaching',
  },
  {
    id: 'ti-calc',
    targetId: 'titration-calc',
    text: {
      classroom:
        'Step 6: Use Normality only: *N2 = N1 x V1 / 20* and *mass/L = N2 x 63*. Enter V1, N2 and g/L in the calculator, then answer the viva.',
      chayakada:
        'Calculation time: *N2 = N1 x V1 / 20*, *mass/L = N2 x 63*. V1, N2, g/L type cheythu viva-ku answer adikku.',
      unfiltered:
        'Normality thanne use cheyyu, Molarity alla! N2 = N1V1/20, mass = N2 x 63 g/L. Unit marannal mark poyi.',
    },
    clues: [
      {
        classroom: 'Equivalent weight of H2C2O4.2H2O is 126 / 2 = 63 g/eq. Keep V1 and V2 in mL so the units cancel.',
        chayakada: 'H2C2O4.2H2O equivalent weight = 126 / 2 = 63 g/eq. V1-um V2-um mL-il thanne vekkuka.',
        unfiltered: 'Eq wt 63 aanu, 126 alla. V1/V2 randum mL-il vekkanam.',
      },
      {
        classroom: 'Type units with your numbers: V1 in mL, N2 in N (e.g. 0.0800 N), mass/L in g/L.',
        chayakada: 'Number-odu unit koode type cheyyu: V1 mL, N2 N, mass/L g/L.',
        unfiltered: 'Unit illatha answer-ku mark kittilla. "0.08 N", "5.04 g/L" ennu thanne ezhuthu.',
      },
    ],
    mistakes: {
      wrong_math: {
        classroom: 'Recheck the arithmetic: N2 = N1 x V1 / 20, then mass/L = N2 x 63. Use the mean concordant V1 only.',
        chayakada: 'Onnu koode calculate cheyyu: N2 = N1 x V1 / 20, ennit N2 x 63. Concordant mean V1 mathram use cheyyu.',
        unfiltered: 'Arithmetic thettu! N1V1/20 kandupidichu, ennit 63 kondu multiply cheyyu. Outliers cheruthu venda.',
      },
      unit_missing: {
        classroom: 'Add the unit: Normality is written in N (e.g. 0.08 N) and mass per litre in g/L.',
        chayakada: 'Unit add cheyyu: N2-ku N, mass/L-ku g/L. Unit illathe answer angu vangilla.',
        unfiltered: 'Unit marannu! "0.08 N" allengi "5.04 g/L" ennu unit koode ezhuthu.',
      },
    },
    completion: { type: 'manual' },
    mood: 'coaching',
  },
  {
    id: 'ti-submit',
    targetId: 'titration-submit-btn',
    text: {
      classroom:
        'Step 7: Check the *Practice Readiness Checklist* (it is practice feedback, not invented marks), then press *Submit Attempt* to see your verified rubric score and explanations.',
      chayakada:
        'Last step! *Practice Readiness Checklist* onnu nokku (athu practice feedback aanu, marks alla), ennit *Submit Attempt* adichu verified rubric score kaanu.',
      unfiltered:
        'Ready aano? *Submit Attempt* thallu. True N1, V1, N2, g/L and viva explanation submit kazhinjittu mathram kaanum.',
    },
    clues: [
      {
        classroom: 'Only the verified Chemistry lines are auto-graded here: pre-gate (3) + viva (2) = 5 marks. Record Book (4) and paper total (40) are context only.',
        chayakada: 'Auto-grade cheyyunnathu verified lines mathram: pre-gate 3 + viva 2 = 5 marks. Record Book 4-um paper total 40-um context mathram aanu.',
        unfiltered: '5 verified marks mathram aanu auto-graded. Baaki checklist practice feedback aanu.',
      },
    ],
    completion: { type: 'manual' },
    mood: 'coaching',
  },
];

/* ------------------------------ Watch How frames ------------------------- */

export interface TitrationDemoFrame {
  /** Stable frame id for keys and tests. */
  id: string;
  /** Caption shown in AutoDemoBar / coach bar (no "Step N:" prefix). */
  caption: string;
  buretteFilled: boolean;
  bubbleRemoved: boolean;
  oxalicAdded: boolean;
  acidAdded: boolean;
  temperatureC: number;
  deliveredHundredths: number;
  swirled: boolean;
  /** Number of logged concordant trials shown in the Watch How observation strip. */
  loggedTrials: number;
  /** True on the final calculation reveal frame. */
  showResult: boolean;
  /** Optional explicit flask state; otherwise derived from the engine state machine. */
  flaskStateOverride?: FlaskState;
}

export const TITRATION_DEMO_FRAMES: readonly TitrationDemoFrame[] = [
  {
    id: 'demo-rinse-zero',
    caption:
      'Rinse the burette with standard KMnO4, fill it, remove the air bubble from the tip and set the upper meniscus at 0.00 mL.',
    buretteFilled: true,
    bubbleRemoved: true,
    oxalicAdded: false,
    acidAdded: false,
    temperatureC: 27,
    deliveredHundredths: 0,
    swirled: false,
    loggedTrials: 0,
    showResult: false,
  },
  {
    id: 'demo-pipette-oxalic',
    caption: 'Rinse the 20 mL pipette with the given oxalic acid and pipette exactly 20.0 mL into a clean conical flask.',
    buretteFilled: true,
    bubbleRemoved: true,
    oxalicAdded: true,
    acidAdded: false,
    temperatureC: 27,
    deliveredHundredths: 0,
    swirled: false,
    loggedTrials: 0,
    showResult: false,
  },
  {
    id: 'demo-add-acid',
    caption: 'Add about 10 mL of dilute H2SO4. The acidic medium keeps MnO2 from forming so the endpoint stays sharp.',
    buretteFilled: true,
    bubbleRemoved: true,
    oxalicAdded: true,
    acidAdded: true,
    temperatureC: 27,
    deliveredHundredths: 0,
    swirled: false,
    loggedTrials: 0,
    showResult: false,
  },
  {
    id: 'demo-warm-flask',
    caption: 'Warm the flask gently to 60-70 C (hot to touch, not boiling) and place it on the white tile under the burette.',
    buretteFilled: true,
    bubbleRemoved: true,
    oxalicAdded: true,
    acidAdded: true,
    temperatureC: WARM_TARGET_C,
    deliveredHundredths: 0,
    swirled: false,
    loggedTrials: 0,
    showResult: false,
  },
  {
    id: 'demo-transient-flash',
    caption:
      'Run KMnO4 slowly while swirling. Un-swirled drops flash transient pink a full 1.00 mL before the endpoint, then fade.',
    buretteFilled: true,
    bubbleRemoved: true,
    oxalicAdded: true,
    acidAdded: true,
    temperatureC: WARM_TARGET_C,
    deliveredHundredths: 1500,
    swirled: false,
    loggedTrials: 0,
    showResult: false,
  },
  {
    id: 'demo-pale-pink',
    caption:
      'At 16.00 mL the faint pale pink stays even after swirling: this is the permanent endpoint. Read the upper meniscus.',
    buretteFilled: true,
    bubbleRemoved: true,
    oxalicAdded: true,
    acidAdded: true,
    temperatureC: WARM_TARGET_C,
    deliveredHundredths: 1600,
    swirled: true,
    loggedTrials: 0,
    showResult: false,
  },
  {
    id: 'demo-log-calculate',
    caption:
      'Log two concordant trials (16.00 mL and 16.02 mL), take the mean V1 = 16.00 mL, then compute N2 = 0.08 N and mass = 5.04 g/L.',
    buretteFilled: true,
    bubbleRemoved: true,
    oxalicAdded: true,
    acidAdded: true,
    temperatureC: WARM_TARGET_C,
    deliveredHundredths: 1600,
    swirled: true,
    loggedTrials: 2,
    showResult: true,
  },
];
