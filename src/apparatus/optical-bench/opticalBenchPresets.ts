/**
 * Typed optical-bench presets (MIT License).
 *
 * One shared 150 cm needle-parallax bench serves four DHSE Physics practicals:
 *   - phy-b-05-convex-lens    : convex lens u-v method (lens stand at 70.0 cm).
 *   - phy-b-06-concave-mirror : concave mirror u-v method (mirror stand at 140.0 cm facing left).
 *   - phy-b-07-concave-lens   : concave lens by contact with a given convex lens (f1 badge).
 *   - phy-b-10-liquid-lens    : liquid lens + plane mirror combination (f1 + R badges).
 *
 * Every copy string is 100% English + Latin-script Manglish (zero Malayalam Unicode) and
 * every hex colour is warm (zero blue dominance; audited via listOpticalBenchPresetHexes()).
 */
import type { CoachStep } from '@/components/mascot/coachEngine';
import {
  CONCAVE_COACH_STEPS,
  CONCAVE_DEMO_FRAMES,
  CONVEX_COACH_STEPS,
  CONVEX_DEMO_FRAMES,
  LIQUID_COACH_STEPS,
  LIQUID_DEMO_FRAMES,
  MIRROR_COACH_STEPS,
  MIRROR_DEMO_FRAMES,
  PRISM_COACH_STEPS,
  PRISM_DEMO_FRAMES,
  type OpticalBenchDemoFrame,
  type PrismDemoFrame,
} from './opticalBenchCoachSteps';
import {
  CCL_ARRANGEMENT_IDS,
  CL_ARRANGEMENT_IDS,
  LL_ARRANGEMENT_IDS,
  MIR_ARRANGEMENT_IDS,
  PR_ARRANGEMENT_IDS,
  listOpticalBenchHexes,
} from './engine';

export type OpticalBenchLabId =
  | 'phy-b-05-convex-lens'
  | 'phy-b-06-concave-mirror'
  | 'phy-b-07-concave-lens'
  | 'phy-b-10-liquid-lens'
  | 'phy-b-08-prism';

export type OpticalBenchVariant = 'lens' | 'mirror' | 'combination' | 'prism-board';

export type OpticalBenchElementGlyph = 'lens' | 'mirror' | 'lens-pair' | 'liquid-stack' | 'prism';

export interface OpticalBenchElementSpec {
  /** DOM wrapper id: ob-element-stand. */
  id: string;
  /** Glyph branch: lens | mirror | lens-pair | liquid-stack. */
  variant: OpticalBenchElementGlyph;
  /** Stand position on the rail (cm): 70.0 for lens variants, 140.0 for the mirror. */
  standCm: number;
  /** e.g. 'Convex lens' / 'Concave mirror' / 'Convex + concave in contact' / 'Convex lens + liquid film + plane mirror'. */
  label: string;
  /** Micro-label text with NO trailing unit ('cm' would uppercase to 'CM'). */
  subLabel: string;
}

export interface OpticalBenchZeroInputSpec {
  label: string;
  unit: 'cm' | 'degree';
  ariaLabel: string;
  placeholder: string;
  examPlaceholder: string;
}

export interface OpticalBenchLogFieldSpec {
  /** Exact catalog observationSchema key. */
  key: string;
  label: string;
  unit: string;
  ariaLabel: string;
  placeholder: string;
  examPlaceholder: string;
  inputMode: 'decimal' | 'numeric';
  /** Fixed in-cell unit label for cm⁻¹ columns (the area-mm² / V/cm precedent). */
  fixedLabel?: boolean;
}

export interface OpticalBenchResultFieldSpec {
  key: string;
  label: string;
  unit: string;
  /** Fixed unit box beside the input (cm⁻¹ / dimensionless style). */
  fixedLabel?: boolean;
  placeholder: string;
  examPlaceholder: string;
  ariaLabel: string;
}

export interface OpticalBenchGraphSpec {
  xKey: string;
  yKey: string;
  title: string;
  xLabel: string;
  yLabel: string;
  /** False for the u-v hyperbola (points only — no straight-line fit exists). */
  bestFit: boolean;
}

export interface OpticalBenchPreset {
  labId: OpticalBenchLabId;
  benchVariant: OpticalBenchVariant;
  /**
   * Examiner badge templates visible in ALL modes (f1 for 07/10; f1 + R for 10; none for 05/06).
   * `{f1}` and `{R}` are filled from the active spec via buildSupplyBadges() so exam seeds show
   * the real examiner-supplied values.
   */
  supplyBadges: readonly string[];
  element: OpticalBenchElementSpec;
  /** Both listed catalog imperfections render: eye-level control + index-correction input. */
  eyeLevelControl: boolean;
  /** Bench index correction, graded ±0.1 cm against the dormant-0 clean bench. */
  zeroInput: OpticalBenchZeroInputSpec;
  /** 5 marks per lab. */
  formulaOptions: readonly { key: string; label: string; marks: string }[];
  arrangementOptions: { ids: readonly string[]; correctId: string; captions: readonly string[] };
  /** Exact catalog observationSchema key order (parity-tested against catalog.json). */
  observationKeys: readonly string[];
  logFields: readonly OpticalBenchLogFieldSpec[];
  resultsConfig: readonly OpticalBenchResultFieldSpec[];
  /** GraphPanel wiring; null => no embedded graph (shell generic empty state). */
  graph: OpticalBenchGraphSpec | null;
  /** Plain-string Chayakada copy (single permanent voice) — see opticalBenchCoachSteps.ts. */
  coachSteps: readonly CoachStep[];
  demoFrames: readonly OpticalBenchDemoFrame[] | readonly PrismDemoFrame[];
  vivaPoolId: 'convex' | 'mirror' | 'concave' | 'liquid' | 'prism';
}

const INDEX_INPUT: OpticalBenchZeroInputSpec = {
  label: 'Bench index correction (cm)',
  unit: 'cm',
  ariaLabel: 'Bench index correction in centimetres',
  placeholder: 'e.g. 0.0 cm…',
  examPlaceholder: 'value in cm',
};

const ARRANGEMENT_CAPTIONS = ['Arrangement A', 'Arrangement B', 'Arrangement C'] as const;

const NO_PARALLAX_LABEL =
  'The image needle is slid until its parallax with the image vanishes — then it marks the image position';

/* ============================== CONVEX LENS ============================== */

export const CONVEX_PRESET: OpticalBenchPreset = {
  labId: 'phy-b-05-convex-lens',
  benchVariant: 'lens',
  supplyBadges: [],
  element: {
    id: 'ob-element-stand',
    variant: 'lens',
    standCm: 70,
    label: 'Convex lens',
    subLabel: 'Convex lens on the stand',
  },
  eyeLevelControl: true,
  zeroInput: INDEX_INPUT,
  formulaOptions: [
    { key: 'inverseLens', label: '1/f = 1/v − 1/u', marks: '1m' },
    { key: 'focalMagnitude', label: 'f = u v / (u + v)', marks: '1m' },
    { key: 'magnificationFormula', label: 'magnification m = v / u', marks: '1m' },
    {
      key: 'invGraphIntercept',
      label: '1/v against 1/u — the intercepts on both axes give 1/f',
      marks: '1m',
    },
    { key: 'noParallaxPrinciple', label: NO_PARALLAX_LABEL, marks: '1m' },
  ],
  arrangementOptions: {
    ids: CL_ARRANGEMENT_IDS,
    correctId: 'cl-correct',
    captions: ARRANGEMENT_CAPTIONS,
  },
  observationKeys: ['u', 'v', 'inv_u', 'inv_v'],
  logFields: [
    {
      key: 'u',
      label: 'Object distance u',
      unit: 'cm',
      ariaLabel: 'Object distance u in centimetres',
      placeholder: 'e.g. 28.0 cm…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'v',
      label: 'Image distance v',
      unit: 'cm',
      ariaLabel: 'Image distance v in centimetres',
      placeholder: 'e.g. 70.0 cm…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'inv_u',
      label: '1/u',
      unit: 'cm⁻¹',
      ariaLabel: 'Reciprocal of object distance 1 over u in inverse centimetres',
      placeholder: 'e.g. 0.0357…',
      examPlaceholder: 'value in cm⁻¹',
      inputMode: 'decimal',
      fixedLabel: true,
    },
    {
      key: 'inv_v',
      label: '1/v',
      unit: 'cm⁻¹',
      ariaLabel: 'Reciprocal of image distance 1 over v in inverse centimetres',
      placeholder: 'e.g. 0.0143…',
      examPlaceholder: 'value in cm⁻¹',
      inputMode: 'decimal',
      fixedLabel: true,
    },
  ],
  resultsConfig: [
    {
      key: 'meanF',
      label: 'Mean focal length f (mean of the trials)',
      unit: 'cm',
      placeholder: 'e.g. 20.00 cm…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Mean focal length f in centimetres',
    },
    {
      key: 'graphF',
      label: 'Focal length f from the 1/v-against-1/u graph intercept',
      unit: 'cm',
      placeholder: 'e.g. 20.4 cm…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Focal length from the graph intercept in centimetres',
    },
    {
      key: 'magnification',
      label: 'Magnification m = v/u (Trial 1)',
      unit: '',
      fixedLabel: true,
      placeholder: 'e.g. 2.50…',
      examPlaceholder: 'value',
      ariaLabel: 'Magnification for Trial 1',
    },
  ],
  graph: {
    xKey: 'inv_u',
    yKey: 'inv_v',
    title: '1/v against 1/u',
    xLabel: '1/u (cm⁻¹)',
    yLabel: '1/v (cm⁻¹)',
    bestFit: true,
  },
  coachSteps: CONVEX_COACH_STEPS,
  demoFrames: CONVEX_DEMO_FRAMES,
  vivaPoolId: 'convex',
};

/* ============================= CONCAVE MIRROR ============================ */

export const MIRROR_PRESET: OpticalBenchPreset = {
  labId: 'phy-b-06-concave-mirror',
  benchVariant: 'mirror',
  supplyBadges: [],
  element: {
    id: 'ob-element-stand',
    variant: 'mirror',
    standCm: 140,
    label: 'Concave mirror',
    subLabel: 'Concave mirror facing the needles',
  },
  eyeLevelControl: true,
  zeroInput: INDEX_INPUT,
  formulaOptions: [
    { key: 'mirrorFormula', label: '1/f = 1/u + 1/v', marks: '1m' },
    { key: 'focalMagnitude', label: 'f = u v / (u + v)', marks: '1m' },
    { key: 'distantObject', label: 'For a distant object: f ≈ distance of the sharp image', marks: '1m' },
    { key: 'crossing2f', label: 'u = v = 2f at the crossing of the u–v curve', marks: '1m' },
    { key: 'noParallaxPrinciple', label: NO_PARALLAX_LABEL, marks: '1m' },
  ],
  arrangementOptions: {
    ids: MIR_ARRANGEMENT_IDS,
    correctId: 'mir-correct',
    captions: ARRANGEMENT_CAPTIONS,
  },
  observationKeys: ['u', 'v', 'focal'],
  logFields: [
    {
      key: 'u',
      label: 'Object distance u',
      unit: 'cm',
      ariaLabel: 'Object distance u in centimetres',
      placeholder: 'e.g. 25.0 cm…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'v',
      label: 'Image distance v',
      unit: 'cm',
      ariaLabel: 'Image distance v in centimetres',
      placeholder: 'e.g. 37.5 cm…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'focal',
      label: 'Focal length f',
      unit: 'cm',
      ariaLabel: 'Focal length f in centimetres',
      placeholder: 'e.g. 15.0 cm…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
  ],
  resultsConfig: [
    {
      key: 'meanF',
      label: 'Mean focal length f (mean of the trials)',
      unit: 'cm',
      placeholder: 'e.g. 15.00 cm…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Mean focal length f in centimetres',
    },
    {
      key: 'graphF',
      label: 'Focal length f from the u–v curve crossing',
      unit: 'cm',
      placeholder: 'e.g. 15.0 cm…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Focal length from the u-v curve crossing in centimetres',
    },
  ],
  graph: {
    xKey: 'u',
    yKey: 'v',
    title: 'Image distance against object distance',
    xLabel: 'Object distance u (cm)',
    yLabel: 'Image distance v (cm)',
    bestFit: false,
  },
  coachSteps: MIRROR_COACH_STEPS,
  demoFrames: MIRROR_DEMO_FRAMES,
  vivaPoolId: 'mirror',
};

/* ============================= CONCAVE LENS ============================== */

export const CONCAVE_PRESET: OpticalBenchPreset = {
  labId: 'phy-b-07-concave-lens',
  benchVariant: 'combination',
  supplyBadges: ['Given convex lens f₁ = {f1} cm'],
  element: {
    id: 'ob-element-stand',
    variant: 'lens-pair',
    standCm: 70,
    label: 'Convex + concave in contact',
    subLabel: 'Convex + concave in contact',
  },
  eyeLevelControl: true,
  zeroInput: INDEX_INPUT,
  formulaOptions: [
    { key: 'contactPower', label: '1/F = 1/f₁ + 1/f₂', marks: '1m' },
    { key: 'f2Formula', label: 'f₂ = f₁ F / (f₁ − F)', marks: '1m' },
    {
      key: 'outOfContact',
      label: 'Out of contact (separation d): 1/F = 1/f₁ + 1/f₂ − d / (f₁ f₂)',
      marks: '1m',
    },
    {
      key: 'convexAid',
      label: 'A concave lens alone cannot form a real image — the convex lens aid is essential',
      marks: '1m',
    },
    { key: 'noParallaxPrinciple', label: NO_PARALLAX_LABEL, marks: '1m' },
  ],
  arrangementOptions: {
    ids: CCL_ARRANGEMENT_IDS,
    correctId: 'ccl-correct',
    captions: ARRANGEMENT_CAPTIONS,
  },
  observationKeys: ['f1', 'F', 'f2'],
  logFields: [
    {
      key: 'f1',
      label: 'Focal length of convex lens f₁',
      unit: 'cm',
      ariaLabel: 'Focal length of the convex lens f1 in centimetres',
      placeholder: 'e.g. 20.0 cm…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'F',
      label: 'Combined focal length F',
      unit: 'cm',
      ariaLabel: 'Combined focal length F in centimetres',
      placeholder: 'e.g. 30.0 cm…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'f2',
      label: 'Focal length of concave lens f₂',
      unit: 'cm',
      ariaLabel: 'Focal length of the concave lens f2 in centimetres, signed',
      placeholder: 'e.g. −60.0 cm…',
      examPlaceholder: 'signed value with unit',
      inputMode: 'decimal',
    },
  ],
  resultsConfig: [
    {
      key: 'meanF2',
      label: 'Mean focal length of the concave lens f₂ (signed, from the contact method)',
      unit: 'cm',
      placeholder: 'e.g. −60.0 cm…',
      examPlaceholder: 'signed value with unit',
      ariaLabel: 'Mean focal length of the concave lens f2 in centimetres, signed',
    },
    {
      key: 'meanF',
      label: 'Mean combined focal length F',
      unit: 'cm',
      placeholder: 'e.g. 30.00 cm…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Mean combined focal length F in centimetres',
    },
  ],
  graph: null,
  coachSteps: CONCAVE_COACH_STEPS,
  demoFrames: CONCAVE_DEMO_FRAMES,
  vivaPoolId: 'concave',
};

/* ============================== LIQUID LENS ============================== */

export const LIQUID_PRESET: OpticalBenchPreset = {
  labId: 'phy-b-10-liquid-lens',
  benchVariant: 'combination',
  supplyBadges: [
    'Given convex lens f₁ = {f1} cm',
    'Radius of curvature R = {R} cm (spherometer)',
  ],
  element: {
    id: 'ob-element-stand',
    variant: 'liquid-stack',
    standCm: 70,
    label: 'Convex lens + liquid film + plane mirror',
    subLabel: 'Lens + liquid film + plane mirror',
  },
  eyeLevelControl: true,
  zeroInput: INDEX_INPUT,
  formulaOptions: [
    { key: 'contactPower', label: '1/F = 1/f₁ + 1/f₂', marks: '1m' },
    { key: 'f2Formula', label: 'f₂ = f₁ F / (f₁ − F)', marks: '1m' },
    { key: 'refractiveIndex', label: 'n = 1 + R / f₂ (f₂ in magnitude)', marks: '1m' },
    {
      key: 'planoConcave',
      label: 'The spread drop forms a diverging plano-concave liquid lens — F exceeds f₁',
      marks: '1m',
    },
    {
      key: 'autoCollimation',
      label: 'Pin + plane mirror auto-collimation / no-parallax: parallel rays retrace beside the pin',
      marks: '1m',
    },
  ],
  arrangementOptions: {
    ids: LL_ARRANGEMENT_IDS,
    correctId: 'll-correct',
    captions: ARRANGEMENT_CAPTIONS,
  },
  observationKeys: ['f1', 'F', 'f2', 'n'],
  logFields: [
    {
      key: 'f1',
      label: 'Focal length of convex lens f₁',
      unit: 'cm',
      ariaLabel: 'Focal length of the convex lens f1 in centimetres',
      placeholder: 'e.g. 20.0 cm…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'F',
      label: 'Combined focal length F',
      unit: 'cm',
      ariaLabel: 'Combined focal length F in centimetres',
      placeholder: 'e.g. 30.0 cm…',
      examPlaceholder: 'value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'f2',
      label: 'Focal length of liquid lens f₂',
      unit: 'cm',
      ariaLabel: 'Focal length of the liquid lens f2 in centimetres, signed',
      placeholder: 'e.g. −60.0 cm…',
      examPlaceholder: 'signed value with unit',
      inputMode: 'decimal',
    },
    {
      key: 'n',
      label: 'Refractive index of liquid n',
      unit: '',
      ariaLabel: 'Refractive index of the liquid n, dimensionless',
      placeholder: 'e.g. 1.300…',
      examPlaceholder: 'value',
      inputMode: 'decimal',
    },
  ],
  resultsConfig: [
    {
      key: 'meanF',
      label: 'Mean combined focal length F',
      unit: 'cm',
      placeholder: 'e.g. 30.00 cm…',
      examPlaceholder: 'value with unit',
      ariaLabel: 'Mean combined focal length F in centimetres',
    },
    {
      key: 'meanF2',
      label: 'Mean focal length of the liquid lens f₂ (signed)',
      unit: 'cm',
      placeholder: 'e.g. −60.0 cm…',
      examPlaceholder: 'signed value with unit',
      ariaLabel: 'Mean focal length of the liquid lens f2 in centimetres, signed',
    },
    {
      key: 'n',
      label: 'Refractive index of the liquid n = 1 + R / |f₂|',
      unit: '',
      fixedLabel: true,
      placeholder: 'e.g. 1.300…',
      examPlaceholder: 'value',
      ariaLabel: 'Refractive index of the liquid, dimensionless',
    },
  ],
  graph: null,
  coachSteps: LIQUID_COACH_STEPS,
  demoFrames: LIQUID_DEMO_FRAMES,
  vivaPoolId: 'liquid',
};

/* ============================ PRISM PIN BOARD ============================ */

export const PRISM_ZERO_INPUT: OpticalBenchZeroInputSpec = {
  label: 'Protractor zero correction (degree)',
  unit: 'degree',
  ariaLabel: 'Protractor zero correction in degrees',
  placeholder: 'e.g. 0°…',
  examPlaceholder: 'value in degrees',
};

export const PRISM_PRESET: OpticalBenchPreset = {
  labId: 'phy-b-08-prism',
  benchVariant: 'prism-board',
  supplyBadges: ['Prism angle A = {A}°'],
  element: {
    id: 'ob-prism-board',
    variant: 'prism',
    standCm: 0,
    label: 'Glass prism on the drawing board',
    subLabel: 'Pin board · top view',
  },
  eyeLevelControl: true,
  zeroInput: PRISM_ZERO_INPUT,
  formulaOptions: [
    { key: 'angleSum', label: 'A = r₁ + r₂', marks: '1m' },
    { key: 'deviationSum', label: 'd = i₁ + i₂ − A', marks: '1m' },
    { key: 'refractiveIndex', label: 'n = sin((A + D) / 2) / sin(A / 2)', marks: '1m' },
    { key: 'minDeviationSymmetry', label: 'At minimum deviation: r₁ = r₂ = A / 2', marks: '1m' },
    {
      key: 'uCurvePrinciple',
      label: 'As i increases, d first decreases to a minimum and then increases — the i–d curve is U-shaped',
      marks: '1m',
    },
  ],
  arrangementOptions: {
    ids: PR_ARRANGEMENT_IDS,
    correctId: 'pr-correct',
    captions: ARRANGEMENT_CAPTIONS,
  },
  observationKeys: ['i', 'd'],
  logFields: [
    {
      key: 'i',
      label: 'Angle of incidence i',
      unit: 'degree',
      ariaLabel: 'Angle of incidence i in degrees',
      placeholder: 'e.g. 40°…',
      examPlaceholder: 'value in degrees',
      inputMode: 'decimal',
      fixedLabel: true,
    },
    {
      key: 'd',
      label: 'Angle of deviation d',
      unit: 'degree',
      ariaLabel: 'Angle of deviation d in degrees',
      placeholder: 'e.g. 38°…',
      examPlaceholder: 'value in degrees',
      inputMode: 'decimal',
      fixedLabel: true,
    },
  ],
  resultsConfig: [
    {
      key: 'dMin',
      label: 'Angle of minimum deviation D (from the lowest point of your i–d curve)',
      unit: 'degree',
      fixedLabel: true,
      placeholder: 'e.g. 37°…',
      examPlaceholder: 'value in degrees',
      ariaLabel: 'Angle of minimum deviation D in degrees',
    },
    {
      key: 'n',
      label: 'Refractive index n = sin((A + D)/2) / sin(A/2)',
      unit: '',
      fixedLabel: true,
      placeholder: 'e.g. 1.50…',
      examPlaceholder: 'value',
      ariaLabel: 'Refractive index of the prism material',
    },
  ],
  graph: {
    xKey: 'i',
    yKey: 'd',
    title: 'Angle of deviation against angle of incidence',
    xLabel: 'Angle of incidence i (°)',
    yLabel: 'Angle of deviation d (°)',
    bestFit: false,
  },
  coachSteps: PRISM_COACH_STEPS,
  demoFrames: PRISM_DEMO_FRAMES,
  vivaPoolId: 'prism',
};

/* --------------------------- Registry & helpers -------------------------- */

export const OPTICAL_BENCH_PRESETS: Readonly<Record<OpticalBenchLabId, OpticalBenchPreset>> = {
  'phy-b-05-convex-lens': CONVEX_PRESET,
  'phy-b-06-concave-mirror': MIRROR_PRESET,
  'phy-b-07-concave-lens': CONCAVE_PRESET,
  'phy-b-10-liquid-lens': LIQUID_PRESET,
  'phy-b-08-prism': PRISM_PRESET,
};

/** Unknown lab ids fall back to the convex preset (never throws). */
export function getOpticalBenchPreset(labId: string): OpticalBenchPreset {
  return (
    (OPTICAL_BENCH_PRESETS as Record<string, OpticalBenchPreset | undefined>)[labId] ??
    CONVEX_PRESET
  );
}

/** Fills the examiner badge templates with the active spec's examiner-supplied values. */
export function buildSupplyBadges(
  preset: OpticalBenchPreset,
  values: { f1Cm?: number; RCm?: number; aDeg?: number },
): string[] {
  const f1 = typeof values.f1Cm === 'number' && Number.isFinite(values.f1Cm) ? values.f1Cm.toFixed(1) : '0.0';
  const r = typeof values.RCm === 'number' && Number.isFinite(values.RCm) ? values.RCm.toFixed(1) : '0.0';
  const aDeg = typeof values.aDeg === 'number' && Number.isFinite(values.aDeg) ? values.aDeg.toFixed(0) : '0';
  return preset.supplyBadges.map((template) =>
    template.replace('{f1}', f1).replace('{R}', r).replace('{A}', aDeg),
  );
}

/**
 * Warm palette literals used by the optical-bench SVG (ink, cream faces, wooden rail,
 * champagne brass uprights, amber glass and mango badges).
 */
export const OB_PALETTE_HEXES: readonly string[] = [
  '#1A1412',
  '#FFF8F0',
  '#FFFFFF',
  '#F7EBD5',
  '#EFDCC0',
  '#E2C9A4',
  '#C9A97C',
  '#9C7B52',
  '#B97A45',
  '#C47A3D',
  '#8C5A2B',
  '#E09F1F',
  '#C27F0A',
  '#F3722C',
  '#FFA559',
  '#FFD83B',
  '#D9582A',
  '#FF884D',
  '#FFE89E',
];

/** Every hex literal owned by the optical-bench module and all four presets (zero-blue audit). */
export function listOpticalBenchPresetHexes(): string[] {
  const hexes = new Set<string>([...listOpticalBenchHexes(), ...OB_PALETTE_HEXES]);
  return [...hexes];
}
