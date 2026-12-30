/**
 * Virtual Compound Microscope pure engine (MIT License) — deterministic, DOM-free logic shared by
 * the UI, the baby-steps coach and the Vitest suite.
 *
 * - Objectives 10× / 40× / 100× with progressively tighter focus tolerance and heavier coarse/fine weights.
 * - Coarse (0–100), fine (−10..+10) and brightness (65–135 %) with seeded Real Lab Mess-Ups (DEC-020).
 * - Stage pan clamped to ±PAN_LIMIT.
 * - Honest Botany scoring (DEC-011): the catalog has `marks: null` and an unverified internal split,
 *   so the attempt is graded only against a 4-checkpoint PRACTICE READINESS rubric (1 pt each).
 *   Every output number is finite: no NaN%, no 0/0, and no invented DHSE sub-marks.
 */
import type { ReadingValue } from '@/types';
import type { RubricBreakdown, RubricItemSpec } from '@/types/rubric';
import { gradeAttempt } from '@/utils/rubricGrader';
import { mulberry32, randomInt } from '@/utils/seededRandom';

/* ------------------------------ Objectives ------------------------------ */

export const MICROSCOPE_OBJECTIVES = [10, 40, 100] as const;
export type ObjectiveMagnification = (typeof MICROSCOPE_OBJECTIVES)[number];

export interface ObjectiveSpec {
  magnification: ObjectiveMagnification;
  label: string;
  /** Focus deviation at or below this counts as locked for that objective. */
  focusTolerance: number;
  /** Weight applied to each coarse-knob unit away from ideal. */
  coarseWeight: number;
  /** Weight applied to each fine-knob unit away from ideal. */
  fineWeight: number;
  /** Visual zoom of the slide inside the eyepiece field (relative to 10×). */
  fieldScale: number;
  /** Relative image size in the eyepiece (CSS scale). */
  blurb: string;
}

export const OBJECTIVE_SPECS: Readonly<Record<ObjectiveMagnification, ObjectiveSpec>> = {
  10: {
    magnification: 10,
    label: '10×',
    focusTolerance: 8,
    coarseWeight: 0.5,
    fineWeight: 0.6,
    fieldScale: 1,
    blurb: 'Low power: scan the whole slide and find the region of interest.',
  },
  40: {
    magnification: 40,
    label: '40×',
    focusTolerance: 4.5,
    coarseWeight: 0.6,
    fineWeight: 1.1,
    fieldScale: 1.9,
    blurb: 'High power: the working objective for identifying cells and tissues.',
  },
  100: {
    magnification: 100,
    label: '100×',
    focusTolerance: 2.4,
    coarseWeight: 0.7,
    fineWeight: 1.6,
    fieldScale: 3.2,
    blurb: 'Oil immersion: fine detail only, and a very narrow focus window.',
  },
};

/* ------------------------------- Ranges -------------------------------- */

export const COARSE_MIN = 0;
export const COARSE_MAX = 100;
export const COARSE_IDEAL = 50;
export const FINE_MIN = -10;
export const FINE_MAX = 10;
export const FINE_IDEAL = 0;
export const BRIGHTNESS_MIN = 65;
export const BRIGHTNESS_MAX = 135;
export const BRIGHTNESS_IDEAL = 100;
export const BRIGHTNESS_WEIGHT = 0.05;
export const PAN_LIMIT = 48;
export const PAN_NUDGE = 6;

/** Normalises any number to one of the three real objectives (nearest valid stop). */
export function normalizeObjective(value: number): ObjectiveMagnification {
  if (!Number.isFinite(value)) return 10;
  if (value >= 70) return 100;
  if (value >= 25) return 40;
  return 10;
}

export function clampCoarse(value: number): number {
  if (!Number.isFinite(value)) return COARSE_IDEAL;
  return Math.min(COARSE_MAX, Math.max(COARSE_MIN, Math.round(value)));
}

export function clampFine(value: number): number {
  if (!Number.isFinite(value)) return FINE_IDEAL;
  const half = Math.round(value * 2) / 2;
  return Math.min(FINE_MAX, Math.max(FINE_MIN, half));
}

export function clampBrightness(value: number): number {
  if (!Number.isFinite(value)) return BRIGHTNESS_IDEAL;
  return Math.min(BRIGHTNESS_MAX, Math.max(BRIGHTNESS_MIN, Math.round(value)));
}

/** Clamps stage pan to the mechanical travel limit (±PAN_LIMIT on each axis). */
export function clampPan(x: number, y: number): { x: number; y: number } {
  const safeX = Number.isFinite(x) ? Math.round(x) : 0;
  const safeY = Number.isFinite(y) ? Math.round(y) : 0;
  return {
    x: Math.min(PAN_LIMIT, Math.max(-PAN_LIMIT, safeX)),
    y: Math.min(PAN_LIMIT, Math.max(-PAN_LIMIT, safeY)),
  };
}

export interface MicroscopeState {
  objective: ObjectiveMagnification;
  coarse: number;
  fine: number;
  brightness: number;
  panX: number;
  panY: number;
}

export type OpticalState = Pick<MicroscopeState, 'objective' | 'coarse' | 'fine'>;

/* ------------------------------ Focus model ------------------------------ */

/** Weighted absolute focus deviation from the ideal coarse-50 / fine-0 position. */
export function focusDeviation(state: OpticalState): number {
  const spec = OBJECTIVE_SPECS[normalizeObjective(state.objective)];
  const coarseDelta = clampCoarse(state.coarse) - COARSE_IDEAL;
  const fineDelta = clampFine(state.fine) - FINE_IDEAL;
  return Math.abs(coarseDelta * spec.coarseWeight + fineDelta * spec.fineWeight);
}

/** 0–100 focus quality: 100 at the ideal position, 50 at the tolerance edge, 0 at twice tolerance. */
export function focusScore(state: OpticalState): number {
  const spec = OBJECTIVE_SPECS[normalizeObjective(state.objective)];
  const ratio = 1 - focusDeviation(state) / (2 * spec.focusTolerance);
  return Math.round(100 * Math.max(0, Math.min(1, ratio)));
}

/** True when the image is inside the objective's focus tolerance. */
export function isFocusLocked(state: OpticalState): boolean {
  const spec = OBJECTIVE_SPECS[normalizeObjective(state.objective)];
  return focusDeviation(state) <= spec.focusTolerance + 1e-9;
}

/** How far the lamp brightness sits from the ideal 100 %. */
export function brightnessDeviation(state: Pick<MicroscopeState, 'brightness'>): number {
  return Math.abs(clampBrightness(state.brightness) - BRIGHTNESS_IDEAL);
}

/** 0–100 brightness quality (100 at ideal, 0 at the ±35 % extremes). */
export function brightnessScore(state: Pick<MicroscopeState, 'brightness'>): number {
  const ratio = 1 - brightnessDeviation(state) * BRIGHTNESS_WEIGHT;
  return Math.round(100 * Math.max(0, Math.min(1, ratio)));
}

/** Combined optical quality used for the practice summary (85 % focus + 15 % brightness). */
export function opticalQualityScore(state: MicroscopeState): number {
  return Math.round(0.85 * focusScore(state) + 0.15 * brightnessScore(state));
}

/* --------------------------- Seeded imperfections --------------------------- */

/** Procedural coverslip air bubble (offset in field coordinates from the field centre). */
export interface BubbleSpec {
  x: number;
  y: number;
  radius: number;
}

export interface MicroscopeInitialState extends MicroscopeState {
  bubble: BubbleSpec | null;
}

const MICROSCOPE_SEED_SALT = 0x6d696372;
const BUBBLE_SEED_SALT = 0x62756262;

function saltedRng(seed: number, salt: number): () => number {
  return mulberry32((((seed >>> 0) ^ salt) >>> 0) || 1);
}

/** Deterministic PRNG stream for this seed (used for imperfections and bubble placement). */
export function seededMicroscopeRng(seed: number): () => number {
  return saltedRng(seed, MICROSCOPE_SEED_SALT);
}

/** Deterministic air-bubble position/size for a seed (can be drawn even if the flag is off). */
export function bubbleSpec(seed: number): BubbleSpec {
  const rng = saltedRng(seed, BUBBLE_SEED_SALT);
  return {
    x: randomInt(rng, -54, 54),
    y: randomInt(rng, -40, 40),
    radius: randomInt(rng, 14, 24),
  };
}

/**
 * Starting bench state. Clean (ideal focus + brightness 100 %) unless Real Lab Mess-Ups is ON,
 * in which case coarse/fine focus, brightness and stage pan start drifted and a coverslip air
 * bubble sits in the field (DEC-020). Purely seed-deterministic via mulberry32 only.
 */
export function initialMicroscopeState(
  seed: number,
  imperfectionsOn: boolean,
): MicroscopeInitialState {
  const clean: MicroscopeInitialState = {
    objective: 10,
    coarse: COARSE_IDEAL,
    fine: FINE_IDEAL,
    brightness: BRIGHTNESS_IDEAL,
    panX: 0,
    panY: 0,
    bubble: null,
  };
  if (!imperfectionsOn) return clean;

  const rng = seededMicroscopeRng(seed);
  const coarseDelta = randomInt(rng, -22, 22) || 13;
  const fineDelta = randomInt(rng, -6, 6) || -3;
  const brightnessDelta = randomInt(rng, -20, 20) || 12;
  const rawPanX = randomInt(rng, -18, 18);
  const rawPanY = randomInt(rng, -18, 18);
  const pan = clampPan(rawPanX, rawPanY);

  return {
    objective: 10,
    coarse: clampCoarse(COARSE_IDEAL + coarseDelta),
    fine: clampFine(fineDelta),
    brightness: clampBrightness(BRIGHTNESS_IDEAL + brightnessDelta),
    panX: pan.x,
    panY: pan.y,
    bubble: bubbleSpec(seed),
  };
}

/* ------------------------------ Lab configs ------------------------------ */

export interface FieldSpec {
  key: string;
  label: string;
  kind: 'text' | 'integer';
  placeholder: string;
  helper?: string;
  required: boolean;
  /** At least one keyword must appear in a text answer for a "correct" observation. */
  keywords?: readonly string[];
  /** Minimum word count for a descriptive text answer. */
  minWords?: number;
  min?: number;
  max?: number;
}

export interface MicroscopeHotspot {
  id: string;
  label: string;
  /** Badge centre in SVG viewBox units (760×560). */
  x: number;
  y: number;
  /** Guided Practice convenience: tapping the tag pre-fills one observation field. */
  fill?: { field: string; value: string };
}

export interface MicroscopeLabConfig {
  labId: string;
  /** Slide ids from the shared manifest (in bench picker order). */
  slides: readonly string[];
  defaultSlideId: string;
  /** Objective the coach expects for identification work. */
  workingObjective: ObjectiveMagnification;
  taskTitle: string;
  taskBrief: string;
  fields: readonly FieldSpec[];
  hotspots: readonly MicroscopeHotspot[];
  hints: readonly string[];
  /** Shown after submission (Exam Test & Guided Practice) as model observation notes. */
  referenceNotes: readonly string[];
}

const BOT_01_FIELDS: readonly FieldSpec[] = [
  {
    key: 'stage',
    label: 'Stage observed',
    kind: 'text',
    placeholder: 'e.g. Metaphase',
    helper: 'Name one stage: prophase, metaphase, anaphase, telophase (or interphase).',
    required: true,
    keywords: ['prophase', 'metaphase', 'anaphase', 'telophase', 'interphase'],
    minWords: 1,
  },
  {
    key: 'features',
    label: 'Identifying features',
    kind: 'text',
    placeholder: 'e.g. chromosomes lined up along the equator',
    helper: 'Describe what you actually see, not just the stage name.',
    required: true,
    minWords: 2,
  },
  {
    key: 'cell_count',
    label: 'Number of cells scored',
    kind: 'integer',
    placeholder: 'e.g. 12',
    helper: 'Score the cells you counted in this field (whole number).',
    required: true,
    min: 1,
    max: 500,
  },
  {
    key: 'sketch_note',
    label: 'Sketch / remarks',
    kind: 'text',
    placeholder: 'e.g. drew 4 cells, labelled chromosomes and cell wall',
    helper: 'Optional: note the sketch you drew or the magnification used.',
    required: false,
  },
];

const BOT_02_FIELDS: readonly FieldSpec[] = [
  {
    key: 'specimen',
    label: 'Slide / specimen',
    kind: 'text',
    placeholder: 'e.g. Dicot stem (Helianthus)',
    helper: 'Name the organ and plant type: dicot/monocot stem or root.',
    required: true,
    keywords: ['dicot', 'monocot', 'stem', 'root', 'helianthus', 'zea', 'ranunculus', 'sunflower', 'maize'],
    minWords: 1,
  },
  {
    key: 'ground_plan',
    label: 'Ground plan features',
    kind: 'text',
    placeholder: 'e.g. vascular bundles in a ring with cambium',
    helper: 'Describe the low-power outline: tissue zones and vascular arrangement.',
    required: true,
    keywords: [
      'ring',
      'scattered',
      'vascular',
      'bundle',
      'bundles',
      'cortex',
      'pith',
      'epidermis',
      'xylem',
      'phloem',
      'cambium',
      'endodermis',
      'stele',
      'polyarch',
      'tetrarch',
      'radial',
    ],
    minWords: 2,
  },
  {
    key: 'enlarged_part',
    label: 'Enlarged portion features',
    kind: 'text',
    placeholder: 'e.g. single vascular bundle with xylem vessels and phloem',
    helper: 'Describe the cellular detail in the sector you enlarged.',
    required: true,
    keywords: [
      'xylem',
      'phloem',
      'cambium',
      'vessel',
      'vessels',
      'bundle',
      'endodermis',
      'pericycle',
      'pith',
      'cortex',
      'cells',
    ],
    minWords: 2,
  },
  {
    key: 'sketch_note',
    label: 'Sketch / remarks',
    kind: 'text',
    placeholder: 'e.g. ground plan + enlarged sector labelled',
    helper: 'Optional: note the diagrams you drew and any labels.',
    required: false,
  },
];

const BOT_03_FIELDS: readonly FieldSpec[] = [
  {
    key: 'structure',
    label: 'Part / layer observed',
    kind: 'text',
    placeholder: 'e.g. Tapetum',
    helper: 'Name a part: epidermis, endothecium, middle layers, tapetum or sporogenous tissue.',
    required: true,
    keywords: [
      'epidermis',
      'endothecium',
      'middle',
      'tapetum',
      'sporogenous',
      'microspore',
      'pollen',
      'anther',
      'wall',
      'layer',
      'layers',
      'locule',
      'microsporangium',
    ],
    minWords: 1,
  },
  {
    key: 'features',
    label: 'Structure and function',
    kind: 'text',
    placeholder: 'e.g. nourishes developing pollen grains',
    helper: 'Describe how it looks and what it does.',
    required: true,
    minWords: 2,
  },
  {
    key: 'sketch_note',
    label: 'Sketch / remarks',
    kind: 'text',
    placeholder: 'e.g. labelled bilobed T.S. with four pollen sacs',
    helper: 'Optional: note the diagram you drew and its labels.',
    required: false,
  },
];

export const MICROSCOPE_LABS: Readonly<Record<string, MicroscopeLabConfig>> = {
  'bot-01-mitosis-onion-root': {
    labId: 'bot-01-mitosis-onion-root',
    slides: [
      'mitosis-onion-stages-overview',
      'mitosis-onion-metaphase',
      'mitosis-onion-root-tip-ls',
      'mitosis-onion-telophase',
    ],
    defaultSlideId: 'mitosis-onion-stages-overview',
    workingObjective: 40,
    taskTitle: 'Identify mitotic stages in onion root tip',
    taskBrief:
      'Pick a slide, scan at 10×, switch to 40× or 100×, lock focus, then study one labelled target and log what you see.',
    fields: BOT_01_FIELDS,
    hotspots: [
      { id: 'prophase', label: 'Prophase', x: 104, y: 76, fill: { field: 'stage', value: 'Prophase' } },
      { id: 'metaphase', label: 'Metaphase', x: 178, y: 62, fill: { field: 'stage', value: 'Metaphase' } },
      { id: 'anaphase', label: 'Anaphase', x: 252, y: 76, fill: { field: 'stage', value: 'Anaphase' } },
      { id: 'telophase', label: 'Telophase', x: 96, y: 268, fill: { field: 'stage', value: 'Telophase' } },
      { id: 'interphase', label: 'Interphase', x: 258, y: 268, fill: { field: 'stage', value: 'Interphase' } },
    ],
    hints: [
      'Metaphase: chromosomes line up single-file along the equator.',
      'Anaphase: sister chromatids are pulled to opposite poles.',
      'Telophase: two daughter nuclei re-form and a cell plate appears.',
    ],
    referenceNotes: [
      'Prophase: chromosomes condense and the nuclear envelope breaks down.',
      'Metaphase: condensed chromosomes align at the equator, attached to spindle fibres.',
      'Anaphase: sister chromatids separate and move to opposite poles.',
      'Telophase: daughter nuclei re-form; cytokinesis follows by cell plate formation.',
      'Mitotic index = (cells in mitosis ÷ total cells scored) × 100.',
    ],
  },
  'bot-02-dicot-monocot-anatomy': {
    labId: 'bot-02-dicot-monocot-anatomy',
    slides: [
      'dicot-stem-helianthus-ts',
      'monocot-stem-zea-ts',
      'monocot-stem-vascular-bundle',
      'dicot-root-ranunculus-ts',
      'monocot-root-zea-ts',
    ],
    defaultSlideId: 'dicot-stem-helianthus-ts',
    workingObjective: 40,
    taskTitle: 'Study dicot & monocot stem and root T.S.',
    taskBrief:
      'Focus a permanent slide at 10× for the ground plan, then switch to 40× for cellular detail. Tap a target to tag the specimen.',
    fields: BOT_02_FIELDS,
    hotspots: [
      { id: 'dicot-stem', label: 'Dicot stem', x: 104, y: 76, fill: { field: 'specimen', value: 'Dicot stem (Helianthus)' } },
      { id: 'monocot-stem', label: 'Monocot stem', x: 252, y: 76, fill: { field: 'specimen', value: 'Monocot stem (Zea mays)' } },
      { id: 'bundle', label: 'Vascular bundle', x: 178, y: 64, fill: { field: 'enlarged_part', value: 'Single closed vascular bundle with xylem vessels and phloem' } },
      { id: 'dicot-root', label: 'Dicot root', x: 104, y: 268, fill: { field: 'specimen', value: 'Dicot root (Ranunculus)' } },
      { id: 'monocot-root', label: 'Monocot root', x: 252, y: 268, fill: { field: 'specimen', value: 'Monocot root (Zea mays)' } },
    ],
    hints: [
      'Dicot stem: vascular bundles in a ring, each with cambium (open).',
      'Monocot stem: closed vascular bundles scattered in ground tissue.',
      'Dicot root: radial, exarch xylem; usually tetrarch with a small pith.',
      'Monocot root: radial, exarch, polyarch xylem with a large pith.',
    ],
    referenceNotes: [
      'Dicot stem (Helianthus): conjoint, collateral, open bundles in a ring; endarch xylem; pith at centre.',
      'Monocot stem (Zea): closed bundles scattered in ground tissue; no cambium.',
      'Dicot root (Ranunculus): radial, exarch bundles, usually tetrarch; narrow pith.',
      'Monocot root (Zea): radial, exarch, polyarch bundles with a large pith.',
      'Ground plan = low-power tissue map; enlarged portion = cellular detail of one sector.',
    ],
  },
  'bot-03-cs-anther': {
    labId: 'bot-03-cs-anther',
    slides: ['anther-cs-lilium-40x'],
    defaultSlideId: 'anther-cs-lilium-40x',
    workingObjective: 40,
    taskTitle: 'Study a young anther T.S.',
    taskBrief:
      'Focus the anther T.S. at 10× to see the four-lobed outline, then switch to 40× and tap a layer to study it.',
    fields: BOT_03_FIELDS,
    hotspots: [
      { id: 'epidermis', label: 'Epidermis', x: 104, y: 76, fill: { field: 'structure', value: 'Epidermis' } },
      { id: 'endothecium', label: 'Endothecium', x: 178, y: 62, fill: { field: 'structure', value: 'Endothecium' } },
      { id: 'middle-layers', label: 'Middle layers', x: 252, y: 76, fill: { field: 'structure', value: 'Middle layers' } },
      { id: 'tapetum', label: 'Tapetum', x: 104, y: 268, fill: { field: 'structure', value: 'Tapetum' } },
      { id: 'sporogenous', label: 'Sporogenous tissue', x: 252, y: 268, fill: { field: 'structure', value: 'Sporogenous tissue' } },
    ],
    hints: [
      'Anther wall from outside in: epidermis → endothecium → middle layers → tapetum.',
      'Tapetum nourishes developing pollen and supplies sporopollenin and pollenkitt.',
      'Sporogenous cells become microspore mother cells, which undergo meiosis to form tetrads.',
    ],
    referenceNotes: [
      'Anther is bilobed, dithecous and tetrasporangiate (four pollen sacs).',
      'Wall layers outside → inside: epidermis, endothecium, 1–3 middle layers, tapetum.',
      'Tapetum: nourishes developing pollen; provides sporopollenin and pollenkitt.',
      'Sporogenous tissue → microspore mother cells (2n) → meiosis → microspore tetrads (n).',
    ],
  },
};

export function getMicroscopeLab(labId: string): MicroscopeLabConfig {
  return MICROSCOPE_LABS[labId] ?? (MICROSCOPE_LABS['bot-01-mitosis-onion-root'] as MicroscopeLabConfig);
}

/* --------------------------- Observation checks --------------------------- */

export interface ObservationEvaluation {
  /** True when every required field is answered and passes its keyword/length/range check. */
  ok: boolean;
  /** Field key → short student-facing issue message. */
  issues: Record<string, string>;
}

function asText(value: ReadingValue | undefined): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function fieldIssue(spec: FieldSpec, raw: ReadingValue | undefined): string | null {
  const text = asText(raw);
  if (!text) {
    return spec.required ? spec.label + ' is required.' : null;
  }
  if (spec.kind === 'integer') {
    const num = Number(text);
    if (!Number.isFinite(num) || !Number.isInteger(num)) {
      return 'Enter a whole number (no text or decimals).';
    }
    if (typeof spec.min === 'number' && num < spec.min) return 'Value must be at least ' + spec.min + '.';
    if (typeof spec.max === 'number' && num > spec.max) return 'Value must be ' + spec.max + ' or less.';
    return null;
  }
  if (typeof spec.minWords === 'number' && wordCount(text) < spec.minWords) {
    return spec.minWords === 1
      ? 'Write at least one word here.'
      : 'Write at least ' + spec.minWords + ' words so it is a real observation.';
  }
  if (spec.keywords && spec.keywords.length > 0) {
    const lower = text.toLowerCase();
    const hit = spec.keywords.some((keyword) => lower.includes(keyword));
    if (!hit) return 'Mention a recognised term for this field.';
  }
  return null;
}

/** Validates one observation row against the lab's field specs (never throws, never NaN). */
export function evaluateObservation(
  labId: string,
  values: Readonly<Record<string, ReadingValue>>,
): ObservationEvaluation {
  const lab = getMicroscopeLab(labId);
  const issues: Record<string, string> = {};
  for (const spec of lab.fields) {
    const issue = fieldIssue(spec, values[spec.key]);
    if (issue) issues[spec.key] = issue;
  }
  return { ok: Object.keys(issues).length === 0, issues };
}

/** True when a row has any non-empty value (used to decide whether a log row is worth keeping). */
export function hasAnyObservationValue(values: Readonly<Record<string, ReadingValue>>): boolean {
  return Object.values(values).some((value) => asText(value).length > 0);
}

/* --------------------- Practice readiness rubric (DEC-011) --------------------- */

/**
 * Botany catalog has `marks: null` on every criterion and `internalSplitStatus:
 * "pending_official_circular_verification"`. These 4 checkpoints are PRACTICE READINESS
 * indicators (1 point each), NOT DHSE exam marks and NOT an invented sub-mark split.
 */
export const BOTANY_PRACTICE_RUBRIC: readonly RubricItemSpec[] = [
  {
    id: 'practice-slide-focus',
    label: 'Practice: slide viewed at 40× or higher with focus locked',
    maxMarks: 1,
    hint: 'Working objective selected and the image is inside that objective\'s focus tolerance.',
  },
  {
    id: 'practice-stage-scan',
    label: 'Practice: scanned at 10× and moved the stage or lamp',
    maxMarks: 1,
    hint: 'Scan at low power, then adjust the stage pan or brightness like a real bench.',
  },
  {
    id: 'practice-observation',
    label: 'Practice: valid observation logged',
    maxMarks: 1,
    hint: 'At least one saved observation names a real structure/stage with its features.',
  },
  {
    id: 'practice-diagram-notes',
    label: 'Practice: labelled sketch note and submission',
    maxMarks: 1,
    hint: 'Add a sketch remark describing your labelled diagram, then submit.',
  },
];

export const PRACTICE_RUBRIC_NOTE =
  'Practice readiness (4 checkpoints, 1 pt each). Not DHSE marks: Botany sub-marks remain pending official circular verification.';

export interface MicroscopeGradeInput {
  labId: string;
  /** True when the student reached the working objective (≥40×) with focus locked at any point. */
  focusLockedAtWorkingObjective: boolean;
  /** True when the student viewed the slide at 10× (scan step). */
  scannedAtLowPower: boolean;
  /** True when the student moved the stage pan or adjusted lamp brightness. */
  movedStageOrLamp: boolean;
  /** Valid observation rows (already filtered to rows that passed evaluateObservation). */
  validObservationCount: number;
  /** True when at least one logged observation row carries a non-empty sketch_note. */
  hasSketchNote: boolean;
  /** True once the student presses Submit Attempt. */
  submitted?: boolean;
}

export interface MicroscopeGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  /** Short readiness summary safe to show on the summary card. */
  readinessLabel: string;
}

/**
 * Grades one microscope attempt against the 4-checkpoint practice readiness rubric.
 * Total and NaN-free for every input: maxTotal is always 4 (never 0/0 or NaN%).
 */
export function gradeMicroscopeAttempt(input: MicroscopeGradeInput): MicroscopeGradeResult {
  const validCount = Number.isFinite(input.validObservationCount)
    ? Math.max(0, Math.trunc(input.validObservationCount))
    : 0;
  const focusDone = input.focusLockedAtWorkingObjective === true;
  const scanDone = input.scannedAtLowPower === true && input.movedStageOrLamp === true;
  const observationDone = validCount >= 1;
  const sketchDone = input.hasSketchNote === true && input.submitted !== false;

  const earned: Record<string, number> = {
    'practice-slide-focus': focusDone ? 1 : 0,
    'practice-stage-scan': scanDone ? 1 : 0,
    'practice-observation': observationDone ? 1 : 0,
    'practice-diagram-notes': sketchDone ? 1 : 0,
  };
  const feedback: Record<string, string> = {
    'practice-slide-focus': focusDone
      ? 'Focus locked at 40× or higher.'
      : 'Switch to 40× or 100× and bring the image inside the focus window.',
    'practice-stage-scan': scanDone
      ? 'Low-power scan and stage/light adjustment done.'
      : input.scannedAtLowPower && !input.movedStageOrLamp
        ? 'Now pan the stage or adjust the lamp brightness.'
        : 'View the slide at 10× first, then pan the stage or adjust the lamp.',
    'practice-observation': observationDone
      ? validCount + ' valid observation' + (validCount === 1 ? '' : 's') + ' logged.'
      : 'Log at least one observation that names a stage/structure and its features.',
    'practice-diagram-notes': sketchDone
      ? 'Sketch remark saved with your submission.'
      : input.hasSketchNote
        ? 'Sketch note saved — submit the attempt to complete this checkpoint.'
        : 'Add a sketch / remarks note describing your labelled diagram.',
  };

  const breakdown = gradeAttempt({ rubric: BOTANY_PRACTICE_RUBRIC, earned, feedback });
  const notes: string[] = [];
  if (!focusDone) notes.push('focus_not_locked');
  if (!scanDone) notes.push('scan_or_adjust_missing');
  if (!observationDone) notes.push('no_valid_observation');
  if (!sketchDone) notes.push('sketch_note_missing');
  notes.push('practice_readiness_only');

  const doneCount = breakdown.earnedTotal;
  return {
    breakdown,
    notes,
    readinessLabel:
      doneCount >= 4
        ? 'Practice ready: all 4 checkpoints complete.'
        : 'Practice readiness: ' + doneCount + ' of 4 checkpoints complete.',
  };
}

