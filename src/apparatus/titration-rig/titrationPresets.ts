/**
 * Typed zero-new-rig titration presets (MIT License).
 *
 * One shared Titration Rig serves three DHSE volumetric practicals:
 *   - che-01 Permanganometry : standard KMnO4 (burette) vs given oxalic acid (flask),
 *     self-indicator, UPPER meniscus, 60-70 C warming, equivalent mass 63.
 *   - che-02 Acidimetry      : standard NaOH (burette) vs given HCl (flask),
 *     phenolphthalein (colourless -> permanent pale pink), LOWER meniscus, equivalent mass 36.5.
 *   - che-03 Alkalimetry     : standard HCl (burette) vs given NaOH (flask),
 *     methyl orange (yellow -> permanent orange), LOWER meniscus, equivalent mass 40.
 *
 * Every copy string is 100% English + Latin-script Manglish (zero Malayalam Unicode) and
 * every hex colour is warm (zero blue dominance; audited by listPresetHexes()).
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import type { FlaskState, PreGateItemSpec, TitrationVivaPrompt } from './engine';
import type { TitrationDemoFrame } from './titrationCoachSteps';

export type TitrationLabId =
  | 'che-01-kmno4-oxalic-titration'
  | 'che-02-acidimetry-titration'
  | 'che-03-alkalimetry-titration';

export type MeniscusRead = 'upper' | 'lower';
export type IndicatorKind = 'self' | 'phenolphthalein' | 'methyl-orange';

/** UI copy strings kept explicit so che-01 stays byte-for-byte identical while che-02/03 read naturally. */
export interface TitrationPresetUi {
  /** Reagent name used mid-sentence, e.g. "pipette 20 mL oxalic acid". */
  sentenceName: string;
  pipetteFeedback: string;
  mediumFeedback: string;
  swirlEmptyFeedback: string;
  slowSwirlFeedback: string;
  /** Setup checklist label for the indicator drops (che-02/03 only). */
  indicatorChecklist: string;
  calcN2Label: string;
  calcMassLabel: string;
  calcMassPlaceholder: string;
  /** Short endpoint colour phrase, e.g. "pale pink" or "permanent orange". */
  endpointShort: string;
  /** Short transient colour phrase, e.g. "Pink flash" or "Orange tinge". */
  flashTitle: string;
  /** Lowercase transient colour word, e.g. "pink" or "orange". */
  flashWord: string;
}

export interface TitrationPreset {
  labId: TitrationLabId;
  titrant: {
    name: string;
    buretteLabel: string;
    liquidHex: string;
    deepHex: string;
    meniscusRimHex: string;
    meniscusRead: MeniscusRead;
    meniscusLabel: string;
  };
  titrand: {
    name: string;
    flaskLabel: string;
    pipetteButtonLabel: string;
    observationVolumeKey: string;
  };
  indicator: {
    name: string;
    kind: IndicatorKind;
    dropsButtonLabel: string | null;
    endpointLabel: string;
    overshootLabel: string;
  };
  /** che-01 true (60-70 C warm bath); che-02/03 false (room-temperature titration). */
  requiresWarmth: boolean;
  /** Equivalent mass in g/eq of the flask solute. */
  equivalentMass: { solute: string; value: number };
  /** Guided Practice / Watch How benchmark: 0.10 N and 16.00 mL for every preset. */
  guided: { n1: number; vTrueHundredths: number };
  flaskLabels: Record<FlaskState, string>;
  flaskFills: Record<FlaskState, string>;
  /** Exact chemistry catalog observation column order. */
  observationKeys: readonly string[];
  preGateItems: readonly PreGateItemSpec[];
  vivaBank: readonly TitrationVivaPrompt[];
  coachSteps: readonly CoachStep[];
  demoFrames: readonly TitrationDemoFrame[];
  ui: TitrationPresetUi;
}

/** Complete-neutralisation equivalent masses (g/eq) used in viva and principle text. */
export const EQUIVALENT_MASSES = {
  HCl: 36.5,
  NaOH: 40,
  H2SO4: 49,
  Na2CO3: 53,
} as const;

/* ----------------------------- Shared hexes ------------------------------ */

const WARM_MUDDY_BROWN = '#7A4B2A';
const COLOURLESS_TITRANT_LIQUID = '#F7ECD4';
const COLOURLESS_TITRANT_DEEP = '#E3C27E';
const COLOURLESS_TITRANT_RIM = '#C9973F';
const CLEAR_LIQUID = '#FFF4E6';

/* ============================== CHE-01 =================================== */

export const CHE_01_PRESET: TitrationPreset = {
  labId: 'che-01-kmno4-oxalic-titration',
  titrant: {
    name: 'KMnO4',
    buretteLabel: 'Standard KMnO4',
    liquidHex: '#9E1B52',
    deepHex: '#B51D5C',
    meniscusRimHex: '#E85D8F',
    meniscusRead: 'upper',
    meniscusLabel: 'Upper meniscus',
  },
  titrand: {
    name: 'Oxalic acid',
    flaskLabel: 'Oxalic acid',
    pipetteButtonLabel: 'Pipette 20 mL Oxalic Acid',
    observationVolumeKey: 'oxalic_volume',
  },
  indicator: {
    name: 'Self-indicator (KMnO4)',
    kind: 'self',
    dropsButtonLabel: null,
    endpointLabel: 'Permanent pale pink',
    overshootLabel: 'Deep magenta',
  },
  requiresWarmth: true,
  equivalentMass: { solute: 'H2C2O4.2H2O', value: 63 },
  guided: { n1: 0.1, vTrueHundredths: 1600 },
  flaskLabels: {
    colourless: 'Colourless',
    'transient-pink': 'Transient pink flash',
    'pale-pink': 'Permanent pale pink',
    'overshoot-magenta': 'Deep magenta (overshot)',
    'muddy-brown': 'Muddy brown MnO2',
  },
  flaskFills: {
    colourless: CLEAR_LIQUID,
    'transient-pink': '#F2A7BD',
    'pale-pink': '#F7C6D4',
    'overshoot-magenta': '#C2255C',
    'muddy-brown': WARM_MUDDY_BROWN,
  },
  observationKeys: ['trial', 'oxalic_volume', 'burette_initial', 'burette_final', 'kmno4_volume'],
  preGateItems: [
    {
      key: 'examinerSupplied',
      label: 'Examiner-supplied standard KMnO4 (no primary weighing)',
      detail: 'The examiner gives standard KMnO4 of known Normality N1. Do not weigh any primary standard.',
    },
    {
      key: 'acidAndHeat',
      label: 'Add ~10 mL dilute H2SO4 and warm to 60-70 C',
      detail: 'Dilute H2SO4 keeps the medium acidic so MnO2 does not form; warming speeds up the slow reaction.',
    },
    {
      key: 'selfIndicatorUpperMeniscus',
      label: 'KMnO4 is its own indicator; read the upper meniscus',
      detail: 'The first permanent pale pink marks the endpoint, and dark KMnO4 is always read at the upper meniscus.',
    },
    {
      key: 'normalityFormula',
      label: 'Use Normality only: N1V1 = N2V2',
      detail: 'N2 = N1 x V1 / 20.0 mL and mass per litre = N2 x 63 g/L for H2C2O4.2H2O.',
    },
  ],
  vivaBank: [
    {
      id: 'che-01-v1',
      question: 'Why is no external indicator added in a KMnO4 titration?',
      options: [
        'KMnO4 acts as its own indicator: the first permanent pale pink marks the endpoint.',
        'Oxalic acid changes colour only in strongly basic medium.',
        'Dilute H2SO4 is the external indicator.',
        'The white tile turns pink at the endpoint.',
      ],
      correctIndex: 0,
      explanation:
        'KMnO4 is intensely coloured and acts as its own (self) indicator. In acidic medium it is reduced to almost colourless Mn2+, so the first permanent pale pink colour shows the endpoint.',
    },
    {
      id: 'che-01-v2',
      question: 'Why is dilute sulphuric acid added instead of dilute HCl or HNO3?',
      options: [
        'Dilute H2SO4 supplies H+ and is not oxidised by KMnO4; HCl would be oxidised to Cl2 and HNO3 is itself an oxidising agent.',
        'Dilute H2SO4 is a primary standard that fixes the endpoint colour.',
        'HCl and HNO3 make the oxalic acid decompose instantly at room temperature.',
        'Dilute H2SO4 prevents KMnO4 from acting as its own indicator.',
      ],
      correctIndex: 0,
      explanation:
        'Dilute H2SO4 supplies H+ and is not oxidised by KMnO4. HCl would be oxidised to Cl2 and HNO3 is itself an oxidising agent, so both would give a false, larger titre.',
    },
    {
      id: 'che-01-v3',
      question: 'Why is the oxalic acid-KMnO4 mixture warmed to 60-70 C before titration?',
      options: [
        'The reaction is slow at room temperature; warming to 60-70 C speeds it up without decomposing oxalic acid.',
        'Warming to 60-70 C makes the oxalic acid crystallise out as a primary standard.',
        'Warming turns MnO2 into a pale pink indicator.',
        'Warming replaces the need for dilute H2SO4.',
      ],
      correctIndex: 0,
      explanation:
        'The reaction is slow at room temperature. Warming to 60-70 C speeds it up without decomposing the oxalic acid. Above about 80-90 C oxalic acid begins to decompose, and KMnO4 may decompose too.',
    },
    {
      id: 'che-01-v4',
      question: '20 mL of oxalic acid requires 16.0 mL of 0.1 N KMnO4. Find the Normality of the oxalic acid and the mass of H2C2O4.2H2O per litre.',
      options: [
        '0.08 N and 5.04 g/L',
        '0.10 N and 6.30 g/L',
        '0.40 N and 25.20 g/L',
        '0.08 N and 10.08 g/L',
      ],
      correctIndex: 0,
      explanation:
        'N2 = N1V1 / V2 = (0.1 x 16.0) / 20 = 0.08 N. Mass per litre = N2 x 63 = 0.08 x 63 = 5.04 g/L.',
    },
  ],
  coachSteps: [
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
  ],
  demoFrames: [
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
      temperatureC: 65,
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
      temperatureC: 65,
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
      temperatureC: 65,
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
      temperatureC: 65,
      deliveredHundredths: 1600,
      swirled: true,
      loggedTrials: 2,
      showResult: true,
    },
  ],
  ui: {
    sentenceName: 'oxalic acid',
    pipetteFeedback: '20.0 mL of oxalic acid pipetted into the clean flask.',
    mediumFeedback: '~10 mL dilute H2SO4 added — acidic medium ready.',
    swirlEmptyFeedback: 'Nothing to swirl yet — pipette 20 mL oxalic acid first.',
    slowSwirlFeedback: 'Reaction is slow in a lukewarm flask — swirl again (warm to 60-70 C).',
    indicatorChecklist: '',
    calcN2Label: 'Normality of oxalic acid N2 (N)',
    calcMassLabel: 'Mass of H2C2O4.2H2O per litre (g/L)',
    calcMassPlaceholder: 'e.g. 5.04 g/L',
    endpointShort: 'pale pink',
    flashTitle: 'Pink flash',
    flashWord: 'pink',
  },
};

/* ============================== CHE-02 =================================== */

export const CHE_02_PRESET: TitrationPreset = {
  labId: 'che-02-acidimetry-titration',
  titrant: {
    name: 'NaOH',
    buretteLabel: 'Standard NaOH',
    liquidHex: COLOURLESS_TITRANT_LIQUID,
    deepHex: COLOURLESS_TITRANT_DEEP,
    meniscusRimHex: COLOURLESS_TITRANT_RIM,
    meniscusRead: 'lower',
    meniscusLabel: 'Lower meniscus',
  },
  titrand: {
    name: 'HCl',
    flaskLabel: 'HCl',
    pipetteButtonLabel: 'Pipette 20 mL HCl',
    observationVolumeKey: 'acid_volume',
  },
  indicator: {
    name: 'Phenolphthalein',
    kind: 'phenolphthalein',
    dropsButtonLabel: 'Add 1–2 Drops Phenolphthalein',
    endpointLabel: 'Permanent pale pink',
    overshootLabel: 'Deep magenta',
  },
  requiresWarmth: false,
  equivalentMass: { solute: 'HCl', value: 36.5 },
  guided: { n1: 0.1, vTrueHundredths: 1600 },
  flaskLabels: {
    colourless: 'Colourless (HCl)',
    'transient-pink': 'Transient pink flash',
    'pale-pink': 'Permanent pale pink',
    'overshoot-magenta': 'Deep magenta (overshot)',
    'muddy-brown': 'Muddy brown MnO2',
  },
  flaskFills: {
    colourless: CLEAR_LIQUID,
    'transient-pink': '#F2A7BD',
    'pale-pink': '#F7C6D4',
    'overshoot-magenta': '#C2255C',
    'muddy-brown': WARM_MUDDY_BROWN,
  },
  observationKeys: ['trial', 'acid_volume', 'burette_initial', 'burette_final', 'naoh_volume'],
  preGateItems: [
    {
      key: 'examinerSupplied',
      label: 'Examiner-supplied standard NaOH (no primary weighing)',
      detail: 'The examiner gives standard NaOH of known Normality N1. Do not weigh any primary standard; the given acid is pipetted into the flask.',
    },
    {
      key: 'indicatorAdded',
      label: 'Add 1–2 drops of phenolphthalein indicator',
      detail: 'Phenolphthalein is colourless in acidic medium and turns pale pink in alkaline medium, so the first permanent pale pink marks the endpoint.',
    },
    {
      key: 'lowerMeniscusRead',
      label: 'Zero and read the burette at the lower meniscus',
      detail: 'NaOH and the acid are colourless and transparent, so read the bottom of the curved meniscus, not the top.',
    },
    {
      key: 'normalityFormula',
      label: 'Use Normality only: N1V1 = N2V2',
      detail: 'N_acid = N_NaOH x V_NaOH / 20.0 mL and mass per litre = N_acid x 36.5 g/L for HCl.',
    },
  ],
  vivaBank: [
    {
      id: 'che-02-v1',
      question: 'Which solution is taken in the burette in this acidimetry titration, and why?',
      options: [
        'Standard NaOH is taken in the burette because it is the examiner-supplied standard of known Normality; the given acid is pipetted into the conical flask.',
        'The given HCl is taken in the burette because acids must always be run from a burette.',
        'Both the acid and NaOH are mixed in the burette before starting the titration.',
        'Standard NaOH is pipetted into the flask because an alkali is never placed in a burette.',
      ],
      correctIndex: 0,
      explanation:
        'Acidimetry is the titration of an acid against a standard alkali. The examiner supplies standard NaOH of known Normality in the burette, and the given acid is pipetted into the conical flask.',
    },
    {
      id: 'che-02-v2',
      question: 'Why is phenolphthalein a suitable indicator here?',
      options: [
        'Phenolphthalein is colourless in acidic medium and turns pale pink in alkaline medium, so the first permanent pale pink marks the endpoint.',
        'Phenolphthalein is yellow in acidic medium and turns red in alkaline medium.',
        'Phenolphthalein is pink in acidic medium and turns colourless only at the endpoint.',
        'Phenolphthalein is a self-indicator, so no external drops are needed.',
      ],
      correctIndex: 0,
      explanation:
        'Both the acid and NaOH are colourless. Phenolphthalein is colourless in acidic medium and turns pale pink in alkaline medium, so the first permanent pale pink marks the endpoint.',
    },
    {
      id: 'che-02-v3',
      question: 'Why is the burette read at the lower meniscus in this titration?',
      options: [
        'Both solutions are colourless and transparent, so the bottom of the meniscus is seen sharply against the graduation.',
        'NaOH is dark and opaque, so the top of the meniscus must be read instead.',
        'The lower meniscus is read only because the burette graduations run upward.',
        'The upper meniscus always gives the concordant value for colourless solutions.',
      ],
      correctIndex: 0,
      explanation:
        'Both solutions are colourless and transparent, so the bottom of the meniscus is seen sharply against the graduation; dark, opaque solutions like KMnO4 are read at the upper meniscus.',
    },
    {
      id: 'che-02-v4',
      question: '20.0 mL of the given acid requires 16.0 mL of 0.1 N NaOH. Find the Normality of the acid and the mass of HCl per litre.',
      options: [
        '0.08 N and 2.92 g/L',
        '0.10 N and 3.65 g/L',
        '0.40 N and 14.60 g/L',
        '0.08 N and 5.04 g/L',
      ],
      correctIndex: 0,
      explanation:
        'N_acid = (0.1 x 16.0) / 20 = 0.08 N; mass per litre = 0.08 x 36.5 = 2.92 g/L.',
    },
  ],
  coachSteps: [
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
          classroom: 'The examiner supplies standard NaOH of known N1 — you never weigh a primary standard here; the given acid goes in the flask.',
          chayakada: 'Standard NaOH examiner thanne thannu; thanne weigh cheythu standard prepare cheyyanda. Given acid flask-il pipette cheyyum.',
          unfiltered: 'Weighing balance nokki time kalayanda — NaOH examiner thannirikkunnu, acid mathram pipette cheyyu.',
        },
        {
          classroom: 'Add 1–2 drops of phenolphthalein, read the lower meniscus, and use N1V1 = N2V2.',
          chayakada: '1–2 drops phenolphthalein, *lower meniscus* reading, N1V1 = N2V2 — ithu thanne gate.',
          unfiltered: 'Indicator, lower meniscus, Normality formula — naalu check-um tick thallu. KMnO4 pole upper meniscus alla!',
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
          'Step 2: Prep the bench: *Fill & Zero Burette* (remove the air bubble), *Pipette 20 mL HCl*, then *Add 1–2 Drops Phenolphthalein* and swirl.',
        chayakada:
          'Ini bench ready aakku: burette *fill & zero* (bubble pokanam!), *20 mL HCl* pipette, ennit *phenolphthalein* 1–2 drops add cheythu swirl.',
        unfiltered:
          'Bubble marippichu burette zero aakku; 20 mL HCl pipette cheythu phenolphthalein drops idu. Room temperature mathi — choodaakkan venda.',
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
          classroom: 'No phenolphthalein yet! Without the indicator the acid stays colourless and no endpoint colour appears.',
          chayakada: 'Phenolphthalein add cheythittilla! Indicator illathe endpoint colour kaanilla; 1–2 drops add cheyyu.',
          unfiltered: 'Indicator add cheyyan marannal motham colourless thanne. 1–2 drops phenolphthalein first!',
        },
        forgot_heat: {
          classroom: 'This acidimetry titration runs at room temperature — no heating is needed. Just add the indicator and swirl.',
          chayakada: 'Ithu room temperature titration aanu — warm cheyyenda. Indicator add cheythu swirl mathi.',
          unfiltered: 'Warm cheythu time kalayanda, ivide choodu aavashyamilla. Drops add cheythu thudangu.',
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
          'Step 3: Run NaOH slowly with constant swirling. Near the endpoint add drops one at a time and stop at the first *permanent pale pink* (lower meniscus reading).',
        chayakada:
          'Ippo NaOH pathukke ozhukku, idaykku flask swirl cheyyu. Endpoint aduthu drop by drop add cheythu, *permanent pale pink* vanna udane nirthu! Lower meniscus reading marakkanda.',
        unfiltered:
          'Stream adichu ozhichu kalayanda — endpoint aduthu drop mathram. Pale pink vannal stop; deep magenta aayal marks poom.',
      },
      clues: [
        {
          classroom: 'Add ~1.5 mL quickly, then switch to drops. NaOH is colourless, so read the LOWER meniscus in the loupe — never like KMnO4.',
          chayakada: 'Aadyam ~1.5 mL stream, ennit drop-ilekku maaru. NaOH colourless aanu — *lower meniscus* thanne reading, KMnO4 pole upper alla!',
          unfiltered: 'Stream + drop mix cheyyu. Lower meniscus marannal reading motham thettum.',
        },
        {
          classroom: 'A transient pink flash that vanishes on swirling is NOT the endpoint. Swirl and continue until the pale pink stays.',
          chayakada: 'Swirl cheythappo pink maayunnundo? Athu endpoint alla. Swirl cheythu veendum drop idu.',
          unfiltered: 'Maayunna pink flash endpoint alla. Swirl adichu nirthathe drop thudaru.',
        },
      ],
      mistakes: {
        forgot_acid: {
          classroom: 'Indicator missing! Without phenolphthalein the solution stays colourless — add 1–2 drops and swirl.',
          chayakada: 'Indicator illa! Phenolphthalein illathe colourless thanne; 1–2 drops add cheythu swirl cheyyu.',
          unfiltered: 'Phenolphthalein marannu poyi. Drops add cheythu veendum thudangu.',
        },
        cold_flask: {
          classroom: 'Room temperature is ideal for acidimetry — no warming is needed; just keep swirling and adding NaOH dropwise.',
          chayakada: 'Acidimetry room temperature-il thanne aanu — warm cheyyenda. Swirl cheythu drop by drop NaOH add cheyyu.',
          unfiltered: 'Choodu aavashyamilla. Swirl cheythu drop thudaru, athu mathi.',
        },
        overshot: {
          classroom: 'Overshot to deep magenta! The endpoint was the first permanent pale pink. Discard this trial and repeat.',
          chayakada: 'Overshoot aayi — deep magenta! Endpoint pale pink aanu. Discard & Next Trial adichu repeat cheyyu.',
          unfiltered: 'Pale pink vittu poyi deep magenta adichu. Aa trial kalayuka, veendum cheyyu.',
        },
        no_endpoint: {
          classroom: 'Not at the pale pink endpoint yet — keep swirling and adding NaOH dropwise.',
          chayakada: 'Iniyum pale pink aayittilla. Swirl cheythu drop by drop NaOH thudaru.',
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
          'Step 4: Read the final burette reading at the lower meniscus, then press *Log Trial (IBR / FBR / V1)* to save the row.',
        chayakada:
          'Reading kandu pidichu *Log Trial* adichu row save cheyyu — IBR, FBR, V1 ellaam table-il kayari. Reading lower meniscus aanu!',
        unfiltered:
          'Table-il row veno? *Log Trial* thallu. Final reading lower meniscus aanu, marakkalle.',
      },
      clues: [
        {
          classroom: 'V1 = final burette reading - initial burette reading (volume of NaOH). Keep two decimal places, e.g. 16.00 mL.',
          chayakada: 'V1 = FBR - IBR, NaOH volume aanu. Randu decimal vare idu, example 16.00 mL.',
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
          'Step 6: Use Normality only: *N2 = N1 x V1 / 20* and *mass/L = N2 x 36.5*. Enter V1, N2 and g/L in the calculator, then answer the viva.',
        chayakada:
          'Calculation time: *N2 = N1 x V1 / 20*, *mass/L = N2 x 36.5*. V1, N2, g/L type cheythu viva-ku answer adikku.',
        unfiltered:
          'Normality thanne use cheyyu, Molarity alla! N2 = N1V1/20, mass = N2 x 36.5 g/L. Unit marannal mark poyi.',
      },
      clues: [
        {
          classroom: 'Equivalent weight of HCl is 36.5 g/eq. Keep V1 and V2 in mL so the units cancel.',
          chayakada: 'HCl equivalent weight = 36.5 g/eq. V1-um V2-um mL-il thanne vekkuka.',
          unfiltered: 'Eq wt 36.5 aanu, 63 alla! V1/V2 randum mL-il vekkanam.',
        },
        {
          classroom: 'Type units with your numbers: V1 in mL, N2 in N (e.g. 0.0800 N), mass/L in g/L.',
          chayakada: 'Number-odu unit koode type cheyyu: V1 mL, N2 N, mass/L g/L.',
          unfiltered: 'Unit illatha answer-ku mark kittilla. "0.08 N", "2.92 g/L" ennu thanne ezhuthu.',
        },
      ],
      mistakes: {
        wrong_math: {
          classroom: 'Recheck the arithmetic: N2 = N1 x V1 / 20, then mass/L = N2 x 36.5. Use the mean concordant V1 only.',
          chayakada: 'Onnu koode calculate cheyyu: N2 = N1 x V1 / 20, ennit N2 x 36.5. Concordant mean V1 mathram use cheyyu.',
          unfiltered: 'Arithmetic thettu! N1V1/20 kandupidichu, ennit 36.5 kondu multiply cheyyu. Outliers cheruthu venda.',
        },
        unit_missing: {
          classroom: 'Add the unit: Normality is written in N (e.g. 0.08 N) and mass per litre in g/L.',
          chayakada: 'Unit add cheyyu: N2-ku N, mass/L-ku g/L. Unit illathe answer angu vangilla.',
          unfiltered: 'Unit marannu! "0.08 N" allengi "2.92 g/L" ennu unit koode ezhuthu.',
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
  ],
  demoFrames: [
    {
      id: 'demo-rinse-zero',
      caption:
        'Rinse the burette with standard NaOH, fill it, remove the air bubble from the tip and set the lower meniscus at 0.00 mL.',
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
      caption: 'Rinse the 20 mL pipette with the given HCl and pipette exactly 20.0 mL into a clean conical flask.',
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
      caption: 'Add 1–2 drops of phenolphthalein to the HCl in the flask; the solution stays colourless before the titration.',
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
      caption: 'Place the flask on the white tile beneath the burette; this acidimetry titration runs at room temperature (27 °C).',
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
      id: 'demo-transient-flash',
      caption:
        'Run NaOH slowly while swirling. Un-swirled drops flash transient pink a full 1.00 mL before the endpoint, then fade.',
      buretteFilled: true,
      bubbleRemoved: true,
      oxalicAdded: true,
      acidAdded: true,
      temperatureC: 27,
      deliveredHundredths: 1500,
      swirled: false,
      loggedTrials: 0,
      showResult: false,
    },
    {
      id: 'demo-pale-pink',
      caption:
        'At 16.00 mL the faint pale pink stays even after swirling: this is the permanent endpoint. Read the lower meniscus.',
      buretteFilled: true,
      bubbleRemoved: true,
      oxalicAdded: true,
      acidAdded: true,
      temperatureC: 27,
      deliveredHundredths: 1600,
      swirled: true,
      loggedTrials: 0,
      showResult: false,
    },
    {
      id: 'demo-log-calculate',
      caption:
        'Log two concordant trials (16.00 mL and 16.02 mL), take the mean V1 = 16.00 mL, then compute N2 = 0.08 N and mass = 2.92 g/L.',
      buretteFilled: true,
      bubbleRemoved: true,
      oxalicAdded: true,
      acidAdded: true,
      temperatureC: 27,
      deliveredHundredths: 1600,
      swirled: true,
      loggedTrials: 2,
      showResult: true,
    },
  ],
  ui: {
    sentenceName: 'HCl',
    pipetteFeedback: '20.0 mL of HCl pipetted into the clean flask.',
    mediumFeedback: '1–2 drops of phenolphthalein added — swirl to mix.',
    swirlEmptyFeedback: 'Nothing to swirl yet — pipette 20 mL HCl first.',
    slowSwirlFeedback: 'Indicator is still mixing — swirl again.',
    indicatorChecklist: '1–2 drops phenolphthalein',
    calcN2Label: 'Normality of the given HCl (N2)',
    calcMassLabel: 'Mass of HCl per litre (g/L)',
    calcMassPlaceholder: 'e.g. 2.92 g/L',
    endpointShort: 'pale pink',
    flashTitle: 'Pink flash',
    flashWord: 'pink',
  },
};

/* ============================== CHE-03 =================================== */

export const CHE_03_PRESET: TitrationPreset = {
  labId: 'che-03-alkalimetry-titration',
  titrant: {
    name: 'HCl',
    buretteLabel: 'Standard HCl',
    liquidHex: COLOURLESS_TITRANT_LIQUID,
    deepHex: COLOURLESS_TITRANT_DEEP,
    meniscusRimHex: COLOURLESS_TITRANT_RIM,
    meniscusRead: 'lower',
    meniscusLabel: 'Lower meniscus',
  },
  titrand: {
    name: 'NaOH',
    flaskLabel: 'NaOH',
    pipetteButtonLabel: 'Pipette 20 mL NaOH',
    observationVolumeKey: 'base_volume',
  },
  indicator: {
    name: 'Methyl orange',
    kind: 'methyl-orange',
    dropsButtonLabel: 'Add 1–2 Drops Methyl Orange',
    endpointLabel: 'Permanent orange',
    overshootLabel: 'Pink-red',
  },
  requiresWarmth: false,
  equivalentMass: { solute: 'NaOH', value: 40 },
  guided: { n1: 0.1, vTrueHundredths: 1600 },
  flaskLabels: {
    colourless: 'Yellow (methyl orange in NaOH)',
    'transient-pink': 'Orange tinge fading',
    'pale-pink': 'Permanent orange',
    'overshoot-magenta': 'Pink-red (overshot)',
    'muddy-brown': 'Muddy brown MnO2',
  },
  flaskFills: {
    colourless: '#F2C544',
    'transient-pink': '#F4B23A',
    'pale-pink': '#E08A2E',
    'overshoot-magenta': '#C0392B',
    'muddy-brown': WARM_MUDDY_BROWN,
  },
  observationKeys: ['trial', 'base_volume', 'burette_initial', 'burette_final', 'hcl_volume'],
  preGateItems: [
    {
      key: 'examinerSupplied',
      label: 'Examiner-supplied standard HCl (no primary weighing)',
      detail: 'The examiner gives standard HCl of known Normality N1. Do not weigh any primary standard; the given NaOH is pipetted into the flask.',
    },
    {
      key: 'indicatorAdded',
      label: 'Add 1–2 drops of methyl orange indicator',
      detail: 'Methyl orange is yellow in alkaline medium and turns orange in acidic medium; the first permanent orange marks the endpoint.',
    },
    {
      key: 'lowerMeniscusRead',
      label: 'Zero and read the burette at the lower meniscus',
      detail: 'HCl and NaOH are colourless and transparent, so read the bottom of the curved meniscus, not the top.',
    },
    {
      key: 'normalityFormula',
      label: 'Use Normality only: N1V1 = N2V2',
      detail: 'N_NaOH = N_HCl x V_HCl / 20.0 mL and mass per litre = N_NaOH x 40 g/L for NaOH.',
    },
  ],
  vivaBank: [
    {
      id: 'che-03-v1',
      question: 'What is alkalimetry?',
      options: [
        'The titration of a base solution against a standard acid solution; here standard HCl is run from the burette and the given NaOH is pipetted into the conical flask.',
        'The titration of an acid solution against a standard alkali solution.',
        'The titration of oxalic acid against standard KMnO4 in acidic medium.',
        'The precipitation of a salt from two solutions without any burette.',
      ],
      correctIndex: 0,
      explanation:
        'Alkalimetry is the titration of a base solution against a standard acid solution; here standard HCl is run from the burette and the given NaOH is pipetted into the conical flask.',
    },
    {
      id: 'che-03-v2',
      question: 'Why is methyl orange a suitable indicator for this titration?',
      options: [
        'Methyl orange is yellow in alkaline medium and changes to orange in acidic medium; the first permanent orange marks the endpoint.',
        'Methyl orange is colourless in alkaline medium and turns pale pink in acidic medium.',
        'Methyl orange is a self-indicator and needs no drops in the flask.',
        'Methyl orange is yellow only in strongly acidic medium and turns blue in alkali.',
      ],
      correctIndex: 0,
      explanation:
        'Methyl orange is yellow in alkaline medium and changes to orange in acidic medium; the sharp yellow to orange change lies within the pH jump of the HCl-NaOH titration, so the first permanent orange marks the endpoint. (Phenolphthalein is also acceptable: pink to colourless.)',
    },
    {
      id: 'che-03-v3',
      question: 'The burette contains standard HCl and the flask contains NaOH with methyl orange. What colour change marks the endpoint?',
      options: [
        'The yellow colour turns permanent orange at the endpoint; further excess acid turns it pink-red.',
        'The orange solution turns permanent pale pink at the endpoint.',
        'The colourless solution turns permanent yellow at the endpoint.',
        'The pink colour disappears completely at the endpoint.',
      ],
      correctIndex: 0,
      explanation:
        'The yellow colour of methyl orange in the alkaline flask turns permanent orange at the endpoint; further excess acid turns it pink-red, showing an overshoot.',
    },
    {
      id: 'che-03-v4',
      question: '20.0 mL of the given NaOH requires 16.0 mL of 0.1 N HCl. Find the Normality of the NaOH and its mass per litre.',
      options: [
        '0.08 N and 3.20 g/L',
        '0.08 N and 2.92 g/L',
        '0.10 N and 4.00 g/L',
        '0.40 N and 16.00 g/L',
      ],
      correctIndex: 0,
      explanation:
        'N_NaOH = (0.1 x 16.0) / 20 = 0.08 N; mass per litre = 0.08 x 40 = 3.20 g/L.',
    },
  ],
  coachSteps: [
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
          classroom: 'The examiner supplies standard HCl of known N1 — you never weigh a primary standard here; the given NaOH goes in the flask.',
          chayakada: 'Standard HCl examiner thanne thannu; thanne weigh cheythu standard prepare cheyyanda. Given NaOH flask-il pipette cheyyum.',
          unfiltered: 'Weighing balance nokki time kalayanda — HCl examiner thannirikkunnu, NaOH mathram pipette cheyyu.',
        },
        {
          classroom: 'Add 1–2 drops of methyl orange, read the lower meniscus, and use N1V1 = N2V2.',
          chayakada: '1–2 drops methyl orange, *lower meniscus* reading, N1V1 = N2V2 — ithu thanne gate.',
          unfiltered: 'Indicator, lower meniscus, Normality formula — naalu check-um tick thallu. KMnO4 pole upper meniscus alla!',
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
          'Step 2: Prep the bench: *Fill & Zero Burette* (remove the air bubble), *Pipette 20 mL NaOH*, then *Add 1–2 Drops Methyl Orange* and swirl.',
        chayakada:
          'Ini bench ready aakku: burette *fill & zero* (bubble pokanam!), *20 mL NaOH* pipette, ennit *methyl orange* 1–2 drops add cheythu swirl.',
        unfiltered:
          'Bubble marippichu burette zero aakku; 20 mL NaOH pipette cheythu methyl orange drops idu. Room temperature mathi — choodaakkan venda.',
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
          classroom: 'No methyl orange yet! Without the indicator the NaOH stays colourless and no yellow endpoint colour appears.',
          chayakada: 'Methyl orange add cheythittilla! Indicator illathe yellow colour varilla; 1–2 drops add cheyyu.',
          unfiltered: 'Indicator add cheyyan marannal colourless thanne. 1–2 drops methyl orange first!',
        },
        forgot_heat: {
          classroom: 'This alkalimetry titration runs at room temperature — no heating is needed. Just add the indicator and swirl.',
          chayakada: 'Ithu room temperature titration aanu — warm cheyyenda. Indicator add cheythu swirl mathi.',
          unfiltered: 'Warm cheythu time kalayanda, ivide choodu aavashyamilla. Drops add cheythu thudangu.',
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
          'Step 3: Run HCl slowly with constant swirling. Near the endpoint add drops one at a time and stop at the first *permanent orange* (lower meniscus reading).',
        chayakada:
          'Flask-il methyl orange *yellow* aanu; HCl drop idikkumbol *orange* aayi maari nirthanam — athu thanne endpoint! Lower meniscus reading marakkanda.',
        unfiltered:
          'Stream adichu ozhichu kalayanda — endpoint aduthu drop mathram. Permanent orange vannal stop; pink-red aayal overshoot, marks poom.',
      },
      clues: [
        {
          classroom: 'Add ~1.5 mL quickly, then switch to drops. HCl is colourless, so read the LOWER meniscus in the loupe — never like KMnO4.',
          chayakada: 'Aadyam ~1.5 mL stream, ennit drop-ilekku maaru. HCl colourless aanu — *lower meniscus* thanne reading, KMnO4 pole upper alla!',
          unfiltered: 'Stream + drop mix cheyyu. Lower meniscus marannal reading motham thettum.',
        },
        {
          classroom: 'An orange tinge that fades on swirling is NOT the endpoint. Swirl and continue until the permanent orange stays.',
          chayakada: 'Swirl cheythappo orange maayunnundo? Athu endpoint alla. Swirl cheythu veendum drop idu.',
          unfiltered: 'Maayunna orange tinge endpoint alla. Swirl adichu nirthathe drop thudaru.',
        },
      ],
      mistakes: {
        forgot_acid: {
          classroom: 'Indicator missing! Without methyl orange the flask stays colourless — add 1–2 drops and swirl.',
          chayakada: 'Indicator illa! Methyl orange illathe yellow colour varilla; 1–2 drops add cheythu swirl cheyyu.',
          unfiltered: 'Methyl orange marannu poyi. Drops add cheythu veendum thudangu.',
        },
        cold_flask: {
          classroom: 'Room temperature is ideal for alkalimetry — no warming is needed; just keep swirling and adding HCl dropwise.',
          chayakada: 'Alkalimetry room temperature-il thanne aanu — warm cheyyenda. Swirl cheythu drop by drop HCl add cheyyu.',
          unfiltered: 'Choodu aavashyamilla. Swirl cheythu drop thudaru, athu mathi.',
        },
        overshot: {
          classroom: 'Overshot to pink-red! The endpoint was the first permanent orange. Discard this trial and repeat.',
          chayakada: 'Overshoot aayi — pink-red! Endpoint permanent orange aanu. Discard & Next Trial adichu repeat cheyyu.',
          unfiltered: 'Orange vittu poyi pink-red adichu. Aa trial kalayuka, veendum cheyyu.',
        },
        no_endpoint: {
          classroom: 'Not at the permanent orange endpoint yet — keep swirling and adding HCl dropwise.',
          chayakada: 'Iniyum permanent orange aayittilla. Swirl cheythu drop by drop HCl thudaru.',
          unfiltered: 'Orange vannittilla. Innu log cheythaal row thettum.',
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
          'Step 4: Read the final burette reading at the lower meniscus, then press *Log Trial (IBR / FBR / V1)* to save the row.',
        chayakada:
          'Reading kandu pidichu *Log Trial* adichu row save cheyyu — IBR, FBR, V1 ellaam table-il kayari. Reading lower meniscus aanu!',
        unfiltered:
          'Table-il row veno? *Log Trial* thallu. Final reading lower meniscus aanu, marakkalle.',
      },
      clues: [
        {
          classroom: 'V1 = final burette reading - initial burette reading (volume of HCl). Keep two decimal places, e.g. 16.00 mL.',
          chayakada: 'V1 = FBR - IBR, HCl volume aanu. Randu decimal vare idu, example 16.00 mL.',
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
          classroom: 'Reached permanent orange first! A trial logged before the endpoint cannot be concordant.',
          chayakada: 'Permanent orange aavum munpe log cheythu! Endpoint ethaaathe trial concordant aavilla.',
          unfiltered: 'Endpoint aavathe log cheythal volume thettum. Permanent orange vare poi log thallu.',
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
          'Step 6: Use Normality only: *N2 = N1 x V1 / 20* and *mass/L = N2 x 40*. Enter V1, N2 and g/L in the calculator, then answer the viva.',
        chayakada:
          'Calculation time: *N2 = N1 x V1 / 20*, *mass/L = N2 x 40*. V1, N2, g/L type cheythu viva-ku answer adikku.',
        unfiltered:
          'Normality thanne use cheyyu, Molarity alla! N2 = N1V1/20, mass = N2 x 40 g/L. Unit marannal mark poyi.',
      },
      clues: [
        {
          classroom: 'Equivalent weight of NaOH is 40 g/eq. Keep V1 and V2 in mL so the units cancel.',
          chayakada: 'NaOH equivalent weight = 40 g/eq. V1-um V2-um mL-il thanne vekkuka.',
          unfiltered: 'Eq wt 40 aanu, 36.5 alla! V1/V2 randum mL-il vekkanam.',
        },
        {
          classroom: 'Type units with your numbers: V1 in mL, N2 in N (e.g. 0.0800 N), mass/L in g/L.',
          chayakada: 'Number-odu unit koode type cheyyu: V1 mL, N2 N, mass/L g/L.',
          unfiltered: 'Unit illatha answer-ku mark kittilla. "0.08 N", "3.20 g/L" ennu thanne ezhuthu.',
        },
      ],
      mistakes: {
        wrong_math: {
          classroom: 'Recheck the arithmetic: N2 = N1 x V1 / 20, then mass/L = N2 x 40. Use the mean concordant V1 only.',
          chayakada: 'Onnu koode calculate cheyyu: N2 = N1 x V1 / 20, ennit N2 x 40. Concordant mean V1 mathram use cheyyu.',
          unfiltered: 'Arithmetic thettu! N1V1/20 kandupidichu, ennit 40 kondu multiply cheyyu. Outliers cheruthu venda.',
        },
        unit_missing: {
          classroom: 'Add the unit: Normality is written in N (e.g. 0.08 N) and mass per litre in g/L.',
          chayakada: 'Unit add cheyyu: N2-ku N, mass/L-ku g/L. Unit illathe answer angu vangilla.',
          unfiltered: 'Unit marannu! "0.08 N" allengi "3.20 g/L" ennu unit koode ezhuthu.',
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
  ],
  demoFrames: [
    {
      id: 'demo-rinse-zero',
      caption:
        'Rinse the burette with standard HCl, fill it, remove the air bubble from the tip and set the lower meniscus at 0.00 mL.',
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
      caption: 'Rinse the 20 mL pipette with the given NaOH and pipette exactly 20.0 mL into a clean conical flask.',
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
      caption: 'Add 1–2 drops of methyl orange to the NaOH in the flask; the solution turns yellow before the titration.',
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
      caption: 'Place the flask on the white tile beneath the burette; this alkalimetry titration runs at room temperature (27 °C).',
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
      id: 'demo-transient-flash',
      caption:
        'Run HCl slowly while swirling. Near the endpoint an orange tinge flashes a full 1.00 mL before the endpoint, then fades.',
      buretteFilled: true,
      bubbleRemoved: true,
      oxalicAdded: true,
      acidAdded: true,
      temperatureC: 27,
      deliveredHundredths: 1500,
      swirled: false,
      loggedTrials: 0,
      showResult: false,
    },
    {
      id: 'demo-pale-pink',
      caption:
        'At 16.00 mL the yellow turns a permanent orange that stays after swirling: this is the endpoint. Read the lower meniscus.',
      buretteFilled: true,
      bubbleRemoved: true,
      oxalicAdded: true,
      acidAdded: true,
      temperatureC: 27,
      deliveredHundredths: 1600,
      swirled: true,
      loggedTrials: 0,
      showResult: false,
    },
    {
      id: 'demo-log-calculate',
      caption:
        'Log two concordant trials (16.00 mL and 16.02 mL), take the mean V1 = 16.00 mL, then compute N2 = 0.08 N and mass = 3.20 g/L.',
      buretteFilled: true,
      bubbleRemoved: true,
      oxalicAdded: true,
      acidAdded: true,
      temperatureC: 27,
      deliveredHundredths: 1600,
      swirled: true,
      loggedTrials: 2,
      showResult: true,
    },
  ],
  ui: {
    sentenceName: 'NaOH',
    pipetteFeedback: '20.0 mL of NaOH pipetted into the clean flask.',
    mediumFeedback: '1–2 drops of methyl orange added — swirl to mix.',
    swirlEmptyFeedback: 'Nothing to swirl yet — pipette 20 mL NaOH first.',
    slowSwirlFeedback: 'Indicator is still mixing — swirl again.',
    indicatorChecklist: '1–2 drops methyl orange',
    calcN2Label: 'Normality of the given NaOH (N2)',
    calcMassLabel: 'Mass of NaOH per litre (g/L)',
    calcMassPlaceholder: 'e.g. 3.20 g/L',
    endpointShort: 'permanent orange',
    flashTitle: 'Orange tinge',
    flashWord: 'orange',
  },
};

/* --------------------------- Registry & helpers -------------------------- */

export const TITRATION_PRESETS: Readonly<Record<TitrationLabId, TitrationPreset>> = {
  'che-01-kmno4-oxalic-titration': CHE_01_PRESET,
  'che-02-acidimetry-titration': CHE_02_PRESET,
  'che-03-alkalimetry-titration': CHE_03_PRESET,
};

/** Unknown lab ids fall back to the che-01 permanganometry preset (never throws). */
export function getTitrationPreset(labId: string): TitrationPreset {
  return (TITRATION_PRESETS as Record<string, TitrationPreset | undefined>)[labId] ?? CHE_01_PRESET;
}

/** Every hex literal owned by all three presets, for the zero-blue audit test. */
export function listPresetHexes(): string[] {
  const hexes = new Set<string>();
  for (const preset of Object.values(TITRATION_PRESETS)) {
    hexes.add(preset.titrant.liquidHex);
    hexes.add(preset.titrant.deepHex);
    hexes.add(preset.titrant.meniscusRimHex);
    for (const fill of Object.values(preset.flaskFills)) hexes.add(fill);
  }
  return [...hexes];
}
