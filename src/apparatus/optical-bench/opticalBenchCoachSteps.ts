/**
 * Optical Bench coaching scripts (plain-string Chayakada voice — the single permanent voice)
 * and 6-frame Watch How choreography for all four needle-bench labs.
 * English + Latin-script Manglish only — zero Malayalam Unicode.
 */
import type { CoachStep } from '@/components/mascot/coachEngine';

/** One Watch How frame: chip + rail positions (cm) + eye level (deg) + caption. */
export interface OpticalBenchDemoFrame {
  /** Trial chip that is active on this frame. */
  chip: number;
  /** Object needle clamp position on the rail (cm). */
  objectCm: number;
  /** Image needle clamp position on the rail (cm). */
  imageCm: number;
  /** Eye-level angle in degrees (-20..+20). */
  eyeDeg: number;
  caption: string;
}

/* ============================== CONVEX LENS ============================== */

export const CONVEX_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ob-cl-rough-f',
    targetId: 'ob-distant-screen',
    text: 'Distant object-il lens focus cheyyu — screen-il sharp image undu engil aha distance *rough f* aanu! 20 cm-urappam practice set-il.',
    clue: 'Rough f kittiyal u chips-ethokke undu ennu predict cheyyam — object 2F-udeelayirikkatte.',
    completion: { type: 'manual' },
  },
  {
    id: 'ob-cl-verify',
    targetId: 'ob-bench-svg',
    text: 'Correct arrangement tap cheyyu — object needle *left*-il, lens stand *centre*-il, image needle *right*-il!',
    clue: 'Real image lens-ude *other side*-il maathram — image needle object-ude side-il venda.',
    mistakes: {
      wrong_arrangement: 'Object left, lens centre, image needle right — bench ready.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'ob-cl-eye-test',
    targetId: 'ob-eye-slider',
    text: 'Eye level *swing* cheyyu — image needle-um image-um *relative* move aayille? Appol parallax undu — alignment pauthi.',
    completion: { type: 'manual' },
  },
  {
    id: 'ob-cl-find-v',
    targetId: 'ob-image-slider',
    text: 'Image needle *slide* cheyyu — eye swing cheythappol relative shift *maari zero*-ilekku varunna idathu nirthu; aa v vayikku!',
    clue: 'No parallax aanel image needle EXACT image-il undu — 28.0 → 70.0 practice chip 1-il.',
    mistakes: {
      wrong_reading:
        'Parallax iniyum undu — eye swing cheythu nokku, needle inum thirichu slide cheyyu.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'ob-cl-log-rows',
    targetId: 'ob-log-btn',
    text: 'Mukku chips-um log cheyyu — u = 28, 30, 40; v = 70, 60, 40! 1/u-um 1/v-um compute cheythu ezhuthu.',
    clue: 'u-um v-um *swap* aakunna pairs nokku — 28 ↔ 70, 30 ↔ 60 — lens formula symmetry!',
    completion: { type: 'readings', count: 3 },
  },
  {
    id: 'ob-cl-all-rows',
    targetId: 'ob-log-btn',
    text: 'Aaru rows-um nirakku — ellaa rows-um *f = uv/(u+v)* = 20.0 cm tharum; graph-il 1/v against 1/u plot cheyyu.',
    clue: 'Graph line slope −1; intercepts randum 1/f = 0.0500 cm⁻¹.',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'ob-cl-calc-submit',
    targetId: 'ob-results',
    text: 'Mean f, graph-il ninnu f, Trial 1-ile m = v/u — ellam unit koode *Submit* adi!',
    clue: 'Mean f = 20.00 cm; graph f = 20.0 cm; m = 70.0/28.0 = 2.50.',
    completion: { type: 'manual' },
  },
];

export const CONVEX_DEMO_FRAMES: readonly OpticalBenchDemoFrame[] = [
  {
    chip: 1,
    objectCm: 42.0,
    imageCm: 100.0,
    eyeDeg: 0,
    caption:
      'Park the object needle at chip 1 — u = 28.0 cm from the lens stand, beyond the rough focus.',
  },
  {
    chip: 1,
    objectCm: 42.0,
    imageCm: 100.0,
    eyeDeg: -15,
    caption:
      'Swing the eye level — the image needle and the image drift apart: that is parallax.',
  },
  {
    chip: 1,
    objectCm: 42.0,
    imageCm: 100.0,
    eyeDeg: 15,
    caption:
      'From the other side the drift flips — the image needle is still shy of the image.',
  },
  {
    chip: 1,
    objectCm: 42.0,
    imageCm: 140.0,
    eyeDeg: -15,
    caption:
      'Slide to 140.0 on the rail — no drift from either side: no parallax, v = 70.0 cm. Log the row.',
  },
  {
    chip: 2,
    objectCm: 40.0,
    imageCm: 130.0,
    eyeDeg: 0,
    caption: 'Chip 2 parks the object at u = 30.0 — the image hunt moves to v = 60.0.',
  },
  {
    chip: 6,
    objectCm: 0.0,
    imageCm: 98.0,
    eyeDeg: 0,
    caption:
      'Six rows logged, every f = uv/(u+v) = 20.0 cm — plot 1/v against 1/u and read the intercepts.',
  },
];

/* ============================= CONCAVE MIRROR ============================ */

export const MIRROR_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ob-mir-rough-f',
    targetId: 'ob-distant-screen',
    text: 'Distant object focus cheyyu — mirror-il sharp image *screen*-il; aa distance rough f — 15 cm practice set-il.',
    completion: { type: 'manual' },
  },
  {
    id: 'ob-mir-verify',
    targetId: 'ob-bench-svg',
    text: 'Correct arrangement tap cheyyu — mirror *needles-ine nokkunna side*-il face cheyyanam, randu needles-um mirror-ude *mumpil*!',
    mistakes: {
      wrong_arrangement: 'Mirror facing the needles, both needles in front — mirror bench ready.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'ob-mir-eye-test',
    targetId: 'ob-eye-slider',
    text: 'Eye swing cheyyu — parallax kaanaan; image needle-ude reflection-um image-um relative move nokku.',
    completion: { type: 'manual' },
  },
  {
    id: 'ob-mir-find-v',
    targetId: 'ob-image-slider',
    text: 'Image needle hunt cheyyu — no-parallax idathu nirthu; u = 25.0-chip-il v = 37.5 cm!',
    clue: 'Mirror-il image-um object-um *same side*-il aanu — pole-il ninnu aanu randum measure cheyyunnathu.',
    mistakes: {
      wrong_reading:
        'Needle-ude position pole-il ninnu alle lens-il ninnu aayirikkum — mirror stand (140.0)-il ninnu measure cheyyu.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'ob-mir-log-rows',
    targetId: 'ob-log-btn',
    text: 'Mukku rows-um log cheyyu — f = uv/(u+v) column-um nirakku; ellam 15.0 cm aavanam!',
    completion: { type: 'readings', count: 3 },
  },
  {
    id: 'ob-mir-all-rows',
    targetId: 'ob-log-btn',
    text: 'Aaru rows-um — chip 2-il u = v = 30.0: *2f crossing*! Graph-il u against v plot cheyyu.',
    clue: 'Curve crossing-u 2f aanu — 30.0/2 = 15.0 cm f.',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'ob-mir-calc-submit',
    targetId: 'ob-results',
    text: 'Mean f *2 marks*-il aanu — shavamayi nokku; graph crossing-il ninnu f-um; unit-um koode submit!',
    completion: { type: 'manual' },
  },
];

export const MIRROR_DEMO_FRAMES: readonly OpticalBenchDemoFrame[] = [
  {
    chip: 1,
    objectCm: 115.0,
    imageCm: 110.0,
    eyeDeg: 0,
    caption: 'Park the object needle at u = 25.0 cm in front of the mirror stand at 140.0 cm.',
  },
  {
    chip: 1,
    objectCm: 115.0,
    imageCm: 110.0,
    eyeDeg: -15,
    caption: 'Swing the eye — the image needle and the inverted image drift: parallax.',
  },
  {
    chip: 1,
    objectCm: 115.0,
    imageCm: 102.5,
    eyeDeg: -15,
    caption: 'Slide the image needle closer to the mirror — the drift shrinks.',
  },
  {
    chip: 1,
    objectCm: 115.0,
    imageCm: 102.5,
    eyeDeg: 15,
    caption:
      'No drift from either side — no parallax at v = 37.5 cm. Log u = 25.0, v = 37.5, f = 15.0.',
  },
  {
    chip: 2,
    objectCm: 110.0,
    imageCm: 110.0,
    eyeDeg: 0,
    caption: 'Chip 2 sits exactly at the centre of curvature — u = v = 30.0, the 2f crossing.',
  },
  {
    chip: 6,
    objectCm: 80.0,
    imageCm: 120.0,
    eyeDeg: 0,
    caption:
      'Six rows, every f = uv/(u+v) = 15.0 cm — the u–v curve crosses at 2f = 30.0.',
  },
];

/* ============================= CONCAVE LENS ============================== */

export const CONCAVE_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ob-ccl-verify',
    targetId: 'ob-bench-svg',
    text: 'Correct arrangement tap cheyyu — concave lens convex-ude *puthakil full contact*-il, needles randu side-um!',
    mistakes: {
      wrong_arrangement: 'Lenses in full contact, needles either side — combination bench ready.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'ob-ccl-given-f1',
    targetId: 'ob-index-input',
    text: 'Given lens badge nokku — *f₁ = 20.0 cm*. F1 column-il ezhuthu; bench index correction-um (0.0 cm clean bench).',
    completion: { type: 'manual' },
  },
  {
    id: 'ob-ccl-find-v',
    targetId: 'ob-image-slider',
    text: 'Chip 1 — object u = 50.0; image needle hunt cheyyu, no-parallax v = 75.0 cm!',
    clue: 'Combination *convex-il weaker* aanu — F = 30.0 cm, f₁-yilekal valuthu.',
    mistakes: {
      wrong_reading: 'Hunt combination-ile image aanu — lens ilaanu pinne needle.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'ob-ccl-compute-F',
    targetId: 'ob-log-btn',
    text: 'Scale-il ninnu u-um v-um vayichu *F = uv/(u+v)* compute cheyyu — 50×75/125 = 30.0 cm; F column-il ezhuthu!',
    clue: 'Ellaa chips-um same F = 30.0 cm tharum — combination-ude thanne focal length.',
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'ob-ccl-f2',
    targetId: 'ob-log-btn',
    text: 'f₂ = f₁F/(f₁ − F) — 20×30/(20−30) = *−60.0 cm*! Minus sign-ude value — concave lens diverges.',
    clue: 'Minus sign maattalle — F > f₁ aanel f₂ negative aakanam thanne.',
    completion: { type: 'readings', count: 3 },
  },
  {
    id: 'ob-ccl-all-rows',
    targetId: 'ob-log-btn',
    text: 'Aaru rows-um — ellaa rows-um F = 30.0, f₂ = −60.0; consistent aano ennu nokku!',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'ob-ccl-calc-submit',
    targetId: 'ob-results',
    text: 'Mean f₂ *2 marks* — −60.0 cm; mean F-um; out-of-contact formula-ude concept-um viva-il varum — submit adi!',
    clue: 'Out of contact: 1/F = 1/f₁ + 1/f₂ − d/(f₁f₂) — separation d koodumbol combination power maari.',
    completion: { type: 'manual' },
  },
];

export const CONCAVE_DEMO_FRAMES: readonly OpticalBenchDemoFrame[] = [
  {
    chip: 1,
    objectCm: 20.0,
    imageCm: 100.0,
    eyeDeg: 0,
    caption: 'Chip 1 parks the object needle at u = 50.0 cm from the lens pair at 70.0 cm.',
  },
  {
    chip: 1,
    objectCm: 20.0,
    imageCm: 100.0,
    eyeDeg: -15,
    caption: 'Swing the eye — the image needle drifts against the image: parallax to remove.',
  },
  {
    chip: 1,
    objectCm: 20.0,
    imageCm: 145.0,
    eyeDeg: -15,
    caption: 'Slide out to 145.0 on the rail — v = 75.0 cm, no parallax.',
  },
  {
    chip: 1,
    objectCm: 20.0,
    imageCm: 145.0,
    eyeDeg: 15,
    caption:
      'No drift from either side — log f₁ = 20.0, F = 50×75/125 = 30.0, f₂ = −60.0.',
  },
  {
    chip: 5,
    objectCm: 10.0,
    imageCm: 130.0,
    eyeDeg: 0,
    caption: 'Chip 5 is the symmetric point — u = v = 60.0, still F = 30.0 cm.',
  },
  {
    chip: 6,
    objectCm: 0.0,
    imageCm: 122.5,
    eyeDeg: 0,
    caption:
      'Every row gives F = 30.0 and f₂ = −60.0 cm — the concave lens in contact weakens the convex.',
  },
];

/* ============================== LIQUID LENS ============================== */

export const LIQUID_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ob-ll-verify',
    targetId: 'ob-bench-svg',
    text: 'Correct arrangement tap cheyyu — plane mirror *flat*-il, liquid drop lens surface-um mirror-um *ittayil spread*, pin/needle path centre-il!',
    mistakes: {
      wrong_arrangement: 'Mirror flat, drop spread even, needle path centred — liquid lens bench ready.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'ob-ll-badges',
    targetId: 'ob-index-input',
    text: 'Randu badge nokku — *f₁ = 20.0 cm* plus spherometer-il ninnu *R = 18.0 cm*. F1 column-um ezhuthu.',
    completion: { type: 'manual' },
  },
  {
    id: 'ob-ll-diverging',
    targetId: 'ob-bench-svg',
    text: 'Drop-ude truth: lens surface-um mirror-um *ittayil* spread aaya drop *centre-il thin* — athu *plano-concave, diverging* liquid lens! Athukond F f₁-yilekal *valuthu* aavanam.',
    clue: 'F > f₁ aanel mathram liquid lens diverging — combination weaker.',
    completion: { type: 'manual' },
  },
  {
    id: 'ob-ll-find-v',
    targetId: 'ob-image-slider',
    text: 'Chip 1 hunt — u = 50.0, no-parallax v = 75.0; F = uv/(u+v) = 30.0 cm!',
    mistakes: {
      wrong_reading: 'Combination-ude image aanu hunt cheyyunnathu — mirror-il alle.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'ob-ll-f2',
    targetId: 'ob-log-btn',
    text: 'f₂ = f₁F/(f₁−F) = −60.0 cm — magnitude 60.0 aa value nammal n-formulayil use cheyyunnu.',
    clue: 'n = 1 + R/f₂ — f₂ *magnitude*-il aanu; signed −60.0 alle.',
    completion: { type: 'readings', count: 3 },
  },
  {
    id: 'ob-ll-n',
    targetId: 'ob-log-btn',
    text: 'n = 1 + R/|f₂| = 1 + 18/60 = *1.300* — n column-um nirakku, aaru rows-um!',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'ob-ll-calc-submit',
    targetId: 'ob-results',
    text: 'Mean F, mean f₂, n — moonayum unit-samadhanam koode submit adi!',
    clue: 'Practice liquid n = 1.300; water ≈ 1.33 ennu viva-il chodhyam varum — engine truth alle athu.',
    completion: { type: 'manual' },
  },
];

export const LIQUID_DEMO_FRAMES: readonly OpticalBenchDemoFrame[] = [
  {
    chip: 1,
    objectCm: 20.0,
    imageCm: 100.0,
    eyeDeg: 0,
    caption:
      'The drop spreads thin at the centre between the lens surface and the flat mirror — a plano-concave liquid lens.',
  },
  {
    chip: 1,
    objectCm: 20.0,
    imageCm: 100.0,
    eyeDeg: -15,
    caption:
      "Swing the eye — the image needle still drifts against the combination's image.",
  },
  {
    chip: 1,
    objectCm: 20.0,
    imageCm: 145.0,
    eyeDeg: -15,
    caption: 'Slide to 145.0 — v = 75.0 cm, no parallax through lens and liquid.',
  },
  {
    chip: 1,
    objectCm: 20.0,
    imageCm: 145.0,
    eyeDeg: 15,
    caption: 'No drift from either side — log f₁ = 20.0, F = 30.0, f₂ = −60.0.',
  },
  {
    chip: 3,
    objectCm: 16.0,
    imageCm: 137.5,
    eyeDeg: 0,
    caption: 'Chip 3: u = 54.0, v = 67.5 — the same F = 30.0 cm every time.',
  },
  {
    chip: 6,
    objectCm: 0.0,
    imageCm: 122.5,
    eyeDeg: 0,
    caption:
      "n = 1 + R/|f₂| = 1 + 18/60 = 1.300 — the liquid's refractive index from the combination.",
  },
];

/* =========================== PRISM PIN BOARD ============================= */

/** One Watch How frame for the prism pin board: chip + dials (deg) + caption. */
export interface PrismDemoFrame {
  /** Trial chip that is active on this frame. */
  chip: number;
  /** Incidence dial angle i in degrees (40..75). */
  incidenceDeg: number;
  /** P3 P4 pins park angle in degrees (25..75). */
  parkDeg: number;
  /** Sighting eye level in degrees (-20..+20). */
  eyeDeg: number;
  caption: string;
}

export const PRISM_COACH_STEPS: readonly CoachStep[] = [
  {
    id: 'ob-pr-zero-check',
    targetId: 'ob-index-input',
    text: 'Protractor zero nokku — arcs-il zero mark normal-ude koodae align aavanam. Zero correction ezhuthu! (Clean board-il 0°.)',
    clue: 'Protractor zero thettiyal ellaa angles-um shift aakum — aadyam adhu correct cheyyu.',
    completion: { type: 'manual' },
  },
  {
    id: 'ob-pr-verify',
    targetId: 'ob-prism-board',
    text: 'Correct arrangement tap cheyyu — pins P₁ P₂ *incident ray*-il face AB-ude mumpil, normal Q-il *perpendicular*, pinne P₃ P₄ prism-ude *other side*-il ninnu noakki in line-il!',
    clue: 'P₃ P₄ fixed cheyyunnathu prism-ude *through*-aane, same side-il alle.',
    mistakes: {
      wrong_arrangement: 'P₁ P₂ incident side-il, P₃ P₄ far side-il in line — pin board ready.',
    },
    completion: { type: 'action', event: 'setup_complete' },
  },
  {
    id: 'ob-pr-set-i',
    targetId: 'ob-prism-i-dial',
    text: 'Incidence dial *40°*-ilekku set cheyyu — chip 1. P₁ P₂ pins incident ray-il ninnu pokunnathu nokku.',
    completion: { type: 'manual' },
  },
  {
    id: 'ob-pr-sight',
    targetId: 'ob-prism-eye-slider',
    text: 'Eye level *swing* cheyyu — face AC-ude kundayil ninnu noakku. P₃ P₄ pair-um emergent ray-um *relative* move aayille? Appol alignment thappi.',
    clue: 'Randu pins-um ray-um *ondue direction*-il aanel relative shift onnumilla — athu thanne sighting.',
    completion: { type: 'manual' },
  },
  {
    id: 'ob-pr-align',
    targetId: 'ob-prism-pins-slider',
    text: 'P₃ P₄ pair *slide* cheyyu — eye swing cheythappol relative shift *maari zero*-ilekku varunna idathu nirthu. Pinne protractor arc-il ninnu *d vayikku* — row log cheyyu!',
    clue: 'Chip 1-il i = 40°, park ≈ 58°, d ≈ 38° — U-curve-ude first point.',
    mistakes: {
      wrong_reading:
        'Pins iniyum drift aanu — eye swing cheythu nokku, pair inum thirichu slide cheyyu; pinne arc-il ninnu d re-read cheyyu.',
    },
    completion: { type: 'readings', count: 1 },
  },
  {
    id: 'ob-pr-all-rows',
    targetId: 'ob-log-btn',
    text: 'Aaru chips-um — i = 40, 45, 50, 55, 60, 65; d = 38, 37, 37, 38, 39, 41. Table nirakku — d *kurayum pinne koodum*, U-shape!',
    clue: 'd kurayunnu pinne koodum — maari-pokunna idam i = 45–50-ude *mittayil* undu; athu thanne curve-ude dip.',
    completion: { type: 'readings', count: 6 },
  },
  {
    id: 'ob-pr-calc-submit',
    targetId: 'ob-results',
    text: 'Graph-il *lowest point* nokku — D ≈ 37°. Pinne *n = sin((A + D)/2)/sin(A/2)* — sin 48.5° / sin 30° ≈ 1.50. Unit-um koode *Submit* adi!',
    clue: 'A = 60° badge-il ninnu; n dimensionless aanu, D degree-yil.',
    completion: { type: 'manual' },
  },
];

export const PRISM_DEMO_FRAMES: readonly PrismDemoFrame[] = [
  {
    chip: 1,
    incidenceDeg: 40,
    parkDeg: 50,
    eyeDeg: 0,
    caption:
      'Set the incident ray at i = 40° — pins P₁ and P₂ stand on it before face AB, with the normal at Q.',
  },
  {
    chip: 1,
    incidenceDeg: 40,
    parkDeg: 50,
    eyeDeg: -15,
    caption:
      'Sweep the eye across face AC — the P₃ P₄ pair drifts against the emergent ray: not aligned yet.',
  },
  {
    chip: 1,
    incidenceDeg: 40,
    parkDeg: 55,
    eyeDeg: -15,
    caption:
      'Slide the P₃ P₄ pair — the drift shrinks as the pins approach the true emergent path.',
  },
  {
    chip: 1,
    incidenceDeg: 40,
    parkDeg: 58,
    eyeDeg: 15,
    caption:
      'No drift from either side at 58° — the pins mark the emergent ray. Read d = 38° from the arc and log the row.',
  },
  {
    chip: 3,
    incidenceDeg: 50,
    parkDeg: 47,
    eyeDeg: 0,
    caption: 'Chip 3 parks i = 50° — the deviation shrinks toward the dip of the U.',
  },
  {
    chip: 6,
    incidenceDeg: 65,
    parkDeg: 36,
    eyeDeg: 0,
    caption:
      'Six rows logged — your i–d points trace the U; its lowest point gives D for n = sin((A + D)/2)/sin(A/2).',
  },
];
