/**
 * Timed Spotter pure engine (MIT License) — deterministic, DOM-free logic shared by
 * `TimedSpotter.tsx`, the baby-steps coach and the Vitest suite.
 *
 * - Deck: the 5 verified `bot-04-plant-spotters` cards from `biology-shared/slideManifest.ts`
 *   (`spotter-oscillatoria`, `spotter-rhizopus`, `spotter-spirogyra`, `spotter-agaricus`,
 *   `spotter-pinus-cones`). Card order AND answer-choice order shuffle deterministically via
 *   `mulberry32(seed)` only (never any unseeded RNG).
 * - Timer: optional 90 s practice station timer, strict 120 s per station in Exam Test.
 *   Timer chip phases: Palm Green → Mango → Alert Red `#D6302C` with white text; `sizzle-warn`
 *   fires exactly once when the clock drops under 20 s.
 * - Exam Test spoiler guard: `redactSlideForExam` strips species, slide titles, Wikimedia file names and source
 *   URLs while an Exam Test runs; author, license and CC deed stay visible at all times.
 * - Honest scoring: the Botany catalog has `marks: null` and an unverified internal split, so the
 *   attempt is graded on a 4-checkpoint PRACTICE READINESS rubric (1 pt each). Every number is
 *   finite: zero NaN %, zero 0/0, zero invented DHSE sub-marks.
 */
import { getSlidesForLab, type SlideManifestEntry } from '@/apparatus/biology-shared';
import type { ExamMode, ReadingValue } from '@/types';
import type { RubricBreakdown, RubricItemSpec } from '@/types/rubric';
import { gradeAttempt } from '@/utils/rubricGrader';
import { mulberry32 } from '@/utils/seededRandom';

/* ------------------------------- Constants ------------------------------- */

export const SPOTTER_LAB_ID = 'bot-04-plant-spotters';

/** Optional Guided Practice station timer. */
export const PRACTICE_STATION_SECONDS = 90;
/** Strict Exam Test station timer. */
export const EXAM_STATION_SECONDS = 120;
/** Remaining seconds at or below this show the Mango warning phase. */
export const TIMER_WARN_SECONDS = 45;
/** Under this many seconds the chip turns Alert Red and `sizzle-warn` plays once. */
export const TIMER_CRITICAL_SECONDS = 20;

/** Identifications needed for the practice readiness identification checkpoint. */
export const SPOTTER_ID_THRESHOLD = 3;
/** Stations with diagnostic characters / group needed for the notes checkpoints. */
export const SPOTTER_NOTES_THRESHOLD = 2;

/* -------------------------------- Timer ---------------------------------- */

export type TimerPhase = 'calm' | 'warn' | 'critical';

/** Practice runs 90 s per station (optional); Exam Test runs a strict 120 s per station. */
export function stationSecondsForMode(mode: ExamMode): number {
  return mode === 'exam' ? EXAM_STATION_SECONDS : PRACTICE_STATION_SECONDS;
}

/**
 * Timer chip phase: Palm Green above 45 s, Mango from 45 s down to 20 s, and Alert Red once
 * the clock drops under 20 s (0 s or junk input is critical).
 */
export function timerPhase(remainingSeconds: number): TimerPhase {
  const remaining = Number.isFinite(remainingSeconds) ? remainingSeconds : 0;
  if (remaining < TIMER_CRITICAL_SECONDS) return 'critical';
  if (remaining <= TIMER_WARN_SECONDS) return 'warn';
  return 'calm';
}

export const TIMER_PHASE_LABEL: Readonly<Record<TimerPhase, string>> = {
  calm: 'Plenty of time',
  warn: 'Time is running',
  critical: 'Under 20 seconds',
};

/** Tailwind classes for the chunky timer chip. Alert Red `#D6302C` always pairs with white text. */
export const TIMER_PHASE_CLASSES: Readonly<Record<TimerPhase, string>> = {
  calm: 'bg-palm text-[#1A1412]',
  warn: 'bg-mango text-[#1A1412]',
  critical: 'bg-[#D6302C] text-white',
};

/** Formats whole seconds as mm:ss, clamping junk input to 00:00. */
export function formatClock(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.round(totalSeconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

/**
 * True exactly once when the countdown crosses under 20 s (e.g. 20 → 19). Once `alreadyPlayed`
 * is true the `sizzle-warn` SFX never repeats for the same station.
 */
export function shouldPlaySizzleWarn(
  prevRemaining: number,
  nextRemaining: number,
  alreadyPlayed: boolean,
): boolean {
  if (alreadyPlayed) return false;
  const prev = Number.isFinite(prevRemaining) ? prevRemaining : TIMER_CRITICAL_SECONDS;
  const next = Number.isFinite(nextRemaining) ? nextRemaining : 0;
  return prev >= TIMER_CRITICAL_SECONDS && next < TIMER_CRITICAL_SECONDS;
}

/* --------------------------- Spotter card data --------------------------- */

export interface SpotterInfo {
  /** Slide manifest id. */
  slideId: string;
  /** Genus-only option label shown on the shuffled answer buttons. */
  optionLabel: string;
  /** Full species / specimen line revealed after locking or submitting. */
  species: string;
  /** Group / systematic position. */
  group: string;
  /** Short diagnostic characters revealed after locking or submitting. */
  characters: readonly string[];
  /** One-line model observation. */
  note: string;
}

export const SPOTTER_INFO: Readonly<Record<string, SpotterInfo>> = {
  'spotter-oscillatoria': {
    slideId: 'spotter-oscillatoria',
    optionLabel: 'Oscillatoria',
    species: 'Oscillatoria sp.',
    group: 'Cyanobacteria (blue-green algae)',
    characters: [
      'Unbranched filament of cells (trichome) inside a mucilaginous sheath',
      'No heterocysts; multiplies by hormogonia',
      'Slow oscillating movement of the filament',
    ],
    note: 'Oscillatoria: an unbranched filamentous cyanobacterium with trichomes and hormogonia.',
  },
  'spotter-rhizopus': {
    slideId: 'spotter-rhizopus',
    optionLabel: 'Rhizopus',
    species: 'Rhizopus sp.',
    group: 'Fungi — Zygomycota (Mucorales)',
    characters: [
      'Coenocytic (aseptate) hyphae with stolons and rhizoids',
      'Round sporangium borne on an aerial sporangiophore',
      'Sporangiospores inside the sporangium; zygospore in conjugation',
    ],
    note: 'Rhizopus: the black bread mould — sporangium on an aerial sporangiophore above coenocytic hyphae.',
  },
  'spotter-spirogyra': {
    slideId: 'spotter-spirogyra',
    optionLabel: 'Spirogyra',
    species: 'Spirogyra sp.',
    group: 'Algae — Chlorophyta (green algae)',
    characters: [
      'Unbranched filament of cylindrical cells',
      'Spiral, ribbon-like chloroplast with pyrenoids',
      'Scalariform conjugation produces a zygospore',
    ],
    note: 'Spirogyra: an unbranched green filament with a spiral ribbon-like chloroplast and pyrenoids.',
  },
  'spotter-agaricus': {
    slideId: 'spotter-agaricus',
    optionLabel: 'Agaricus',
    species: 'Agaricus campestris',
    group: 'Fungi — Basidiomycota (Basidiomycetes)',
    characters: [
      'Fruiting body (basidiocarp) with cap (pileus) and stipe',
      'Gills under the cap bear basidia and basidiospores',
      'Annulus (ring) on the stipe; dikaryotic mycelium',
    ],
    note: 'Agaricus: a basidiomycete mushroom with cap, gills, stipe and annulus.',
  },
  'spotter-pinus-cones': {
    slideId: 'spotter-pinus-cones',
    optionLabel: 'Pinus',
    species: 'Pinus sp.',
    group: 'Gymnospermae (Gymnosperms — Coniferales)',
    characters: [
      'Male cone (microstrobilus) in clusters with microsporophylls and microsporangia',
      'Woody female cone (megastrobilus) bearing ovuliferous scales',
      'Naked seeds sit on the scales; needle-like leaves',
    ],
    note: 'Pinus: male cones in clusters and a woody female cone carrying naked seeds on its scales.',
  },
};

export const SPOTTER_SLIDE_ORDER: readonly string[] = [
  'spotter-oscillatoria',
  'spotter-rhizopus',
  'spotter-spirogyra',
  'spotter-agaricus',
  'spotter-pinus-cones',
];

export function getSpotterInfo(slideId: string | null | undefined): SpotterInfo | null {
  if (!slideId) return null;
  return SPOTTER_INFO[slideId] ?? null;
}

/** Genus-only label used on shuffled answer buttons. */
export function optionLabelFor(slideId: string): string {
  return SPOTTER_INFO[slideId]?.optionLabel ?? slideId;
}

/** All bot-04 card ids in manifest order (falls back to bot-04 for unknown labs). */
export function getSpotterSlideIds(labId: string = SPOTTER_LAB_ID): string[] {
  const own = getSlidesForLab(labId)
    .filter((entry) => entry.apparatusId === 'app-timed-spotter' && Boolean(SPOTTER_INFO[entry.id]))
    .map((entry) => entry.id);
  if (own.length > 0) return own;
  return getSlidesForLab(SPOTTER_LAB_ID)
    .filter((entry) => Boolean(SPOTTER_INFO[entry.id]))
    .map((entry) => entry.id);
}

/* --------------------------- Deterministic deck --------------------------- */

const DECK_SEED_SALT = 0x73706f74; // 'spot'
const CHOICE_SEED_SALT = 0x63686f69; // 'choi'

function saltedRng(seed: number, salt: number): () => number {
  return mulberry32((((seed >>> 0) ^ salt) >>> 0) || 1);
}

/** Deterministic PRNG stream for the shuffled card deck of one seed. */
export function seededSpotterRng(seed: number): () => number {
  return saltedRng(Number.isFinite(seed) ? seed : 0, DECK_SEED_SALT);
}

/** Deterministic PRNG stream for the answer-choice order of one station. */
export function seededChoiceRng(seed: number, position: number): () => number {
  const safeSeed = Number.isFinite(seed) ? seed : 0;
  const safePosition = Number.isFinite(position) ? Math.max(0, Math.trunc(position)) : 0;
  const mixed = ((Number(safeSeed) >>> 0) ^ Math.imul(safePosition + 1, 0x85ebca6b)) >>> 0;
  return saltedRng(mixed, CHOICE_SEED_SALT);
}

/** Fisher–Yates shuffle driven purely by the supplied rng (never an unseeded generator). */
export function shuffleDeterministic<T>(items: readonly T[], rng: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const roll = rng();
    const bounded = Number.isFinite(roll) ? Math.min(0.999999999, Math.max(0, roll)) : 0;
    const j = Math.min(i, Math.floor(bounded * (i + 1)));
    const swap = result[i] as T;
    result[i] = result[j] as T;
    result[j] = swap;
  }
  return result;
}

export interface SpotterStation {
  /** Position in the shuffled deck (0-based). */
  position: number;
  /** Card shown at this station. */
  slideId: string;
  /** Every option id in deterministic shuffled order (all deck cards, identical set on every station). */
  optionIds: readonly string[];
  /** The correct option id (always equals the station's slideId). */
  correctOptionId: string;
}

/**
 * Builds the deterministic spotter deck for one seed: card order and each station's
 * answer-choice order are shuffled with mulberry32 only. Every station offers the same full
 * set of bot-04 options, so no option list leaks which card is showing during Exam Test.
 */
export function buildSpotterDeck(seed: number, labId: string = SPOTTER_LAB_ID): SpotterStation[] {
  const ids = getSpotterSlideIds(labId);
  const safeSeed = Number.isFinite(seed) ? seed : 0;
  const cardOrder = shuffleDeterministic(ids, seededSpotterRng(safeSeed));
  return cardOrder.map((slideId, position) => ({
    position,
    slideId,
    optionIds: shuffleDeterministic(ids, seededChoiceRng(safeSeed, position)),
    correctOptionId: slideId,
  }));
}

/* -------------------------- Exam Test redaction ------------------------- */

export interface SpotterCardMeta {
  /** Card label: neutral "Spotter N" while hidden, slide title once revealed. */
  label: string;
  /** Micrograph alt text: neutral while hidden, slide title once revealed. */
  alt: string;
  title: string | null;
  species: string | null;
  magnification: string | null;
  usage: string | null;
  wikimediaFile: string | null;
  sourceUrl: string | null;
  /** Attribution always stays visible (CC BY / CC BY-SA requirement). */
  author: string;
  license: SlideManifestEntry['license'];
  licenseUrl: string;
}

/**
 * Exam Test spoiler guard. When `hideSpecimen` is true (active Exam Test, or a Guided
 * Practice spotter the student has not locked yet) the micrograph is labelled neutrally and
 * species, slide title, magnification, usage hint, Wikimedia file name and source URL are all
 * stripped to null. Author, license and the clickable CC deed are never hidden.
 */
export function redactSlideForExam(
  entry: SlideManifestEntry,
  options: { hideSpecimen: boolean; position: number },
): SpotterCardMeta {
  const safePosition = Number.isFinite(options.position)
    ? Math.max(1, Math.trunc(options.position))
    : 1;
  const neutralLabel = 'Spotter ' + safePosition;
  if (options.hideSpecimen) {
    return {
      label: neutralLabel,
      alt: neutralLabel + ' micrograph',
      title: null,
      species: null,
      magnification: null,
      usage: null,
      wikimediaFile: null,
      sourceUrl: null,
      author: entry.author,
      license: entry.license,
      licenseUrl: entry.licenseUrl,
    };
  }
  return {
    label: entry.title,
    alt: entry.title + ' micrograph',
    title: entry.title,
    species: entry.species,
    magnification: entry.magnification,
    usage: entry.usage,
    wikimediaFile: entry.wikimediaFile,
    sourceUrl: entry.sourceUrl,
    author: entry.author,
    license: entry.license,
    licenseUrl: entry.licenseUrl,
  };
}

/* --------------------------- Station answers ------------------------------ */

export interface StationAnswer {
  selectedOptionId: string | null;
  /** Identification locked by Check answer, Next spotter, timeout or submission. */
  locked: boolean;
  /** True when the strict station timer hit zero before the student left. */
  timedOut: boolean;
}

export function emptyStationAnswer(): StationAnswer {
  return { selectedOptionId: null, locked: false, timedOut: false };
}

export type StationOutcome = 'correct' | 'wrong' | 'unanswered' | 'timed-out';

/** Result of one station. Only ever rendered after reveal (practice lock or Exam submission). */
export function stationOutcome(
  station: Pick<SpotterStation, 'correctOptionId'>,
  answer: Pick<StationAnswer, 'selectedOptionId' | 'timedOut'> | undefined,
): StationOutcome {
  const selected = answer?.selectedOptionId ?? null;
  if (selected === null) return answer?.timedOut === true ? 'timed-out' : 'unanswered';
  return selected === station.correctOptionId ? 'correct' : 'wrong';
}

export const STATION_OUTCOME_LABEL: Readonly<Record<StationOutcome, string>> = {
  correct: 'Correct',
  wrong: 'Not this one',
  unanswered: 'Not answered',
  'timed-out': 'Timed out',
};

/* ------------------------------ Lab config -------------------------------- */

export interface SpotterFieldSpec {
  /** Exact `botany/catalog.json` bot-04 observation keys: spotter, characters, group. */
  key: 'spotter' | 'characters' | 'group';
  label: string;
  placeholder: string;
  helper: string;
  required: boolean;
}

export interface SpotterLabConfig {
  labId: string;
  taskTitle: string;
  taskBrief: string;
  fields: readonly SpotterFieldSpec[];
  hints: readonly string[];
  /** Shown only after submission (or after a practice lock) as model observations. */
  referenceNotes: readonly string[];
}

export const SPOTTER_FIELDS: readonly SpotterFieldSpec[] = [
  {
    key: 'spotter',
    label: 'Spotter',
    placeholder: 'Pick the identification above',
    helper: 'Choose the organism that matches the micrograph.',
    required: true,
  },
  {
    key: 'characters',
    label: 'Identifying characters',
    placeholder: 'e.g. unbranched filament, spiral chloroplast',
    helper: 'Write two or three diagnostic characters you can actually see.',
    required: true,
  },
  {
    key: 'group',
    label: 'Group / systematic position',
    placeholder: 'e.g. Cyanobacteria, Algae, Fungi, Gymnospermae',
    helper: 'Give the group or systematic position of the organism.',
    required: true,
  },
];

export const SPOTTER_LAB_CONFIG: SpotterLabConfig = {
  labId: SPOTTER_LAB_ID,
  taskTitle: 'Identify plant spotters against the clock',
  taskBrief:
    'Study each spotter card, pick its identification, note the diagnostic characters and systematic position, then save the row in your observation table.',
  fields: SPOTTER_FIELDS,
  hints: [
    'Unbranched filament with no heterocysts? Think Oscillatoria.',
    'Round sporangium on an aerial stalk? That is Rhizopus.',
    'Spiral ribbon-like chloroplast in a green filament? Spirogyra.',
    'Cap, gills and an annulus? Agaricus, a basidiomycete.',
    'Clustered male cones and a woody female cone? Pinus.',
  ],
  referenceNotes: SPOTTER_SLIDE_ORDER.map((slideId) => SPOTTER_INFO[slideId].note),
};

export function getSpotterLab(labId: string): SpotterLabConfig {
  return labId === SPOTTER_LAB_ID ? SPOTTER_LAB_CONFIG : SPOTTER_LAB_CONFIG;
}

/* --------------------------- Observation checks --------------------------- */

export const SPOTTER_IDENTIFICATION_KEYWORDS: readonly string[] = [
  'oscillatoria',
  'rhizopus',
  'spirogyra',
  'agaricus',
  'pinus',
];

/** Generous union of diagnostic terms across all 5 bot-04 spotters (never tied to one card). */
export const SPOTTER_CHARACTER_KEYWORDS: readonly string[] = [
  'filament',
  'filamentous',
  'trichome',
  'trichomes',
  'unbranched',
  'sheath',
  'hormogonia',
  'hormogonium',
  'oscillat',
  'cyanobacteria',
  'blue-green',
  'blue green',
  'chloroplast',
  'chloroplasts',
  'spiral',
  'ribbon',
  'pyrenoid',
  'pyrenoids',
  'conjugation',
  'zygospore',
  'zygospores',
  'sporangium',
  'sporangia',
  'sporangiophore',
  'sporangiospore',
  'sporangiospores',
  'rhizoid',
  'rhizoids',
  'stolon',
  'stolons',
  'coenocytic',
  'hyphae',
  'hypha',
  'mycelium',
  'aseptate',
  'aerial',
  'spores',
  'cap',
  'pileus',
  'gill',
  'gills',
  'stipe',
  'annulus',
  'basidia',
  'basidiospore',
  'basidiospores',
  'basidiocarp',
  'mushroom',
  'fruiting',
  'cone',
  'cones',
  'strobilus',
  'microstrobilus',
  'megastrobilus',
  'microsporophyll',
  'megasporophyll',
  'sporophyll',
  'woody',
  'ovule',
  'ovules',
  'seed',
  'seeds',
  'naked',
  'scale',
  'scales',
  'needle',
  'needles',
  'cluster',
  'clusters',
];

/** Generous union of group / systematic-position terms across all 5 bot-04 spotters. */
export const SPOTTER_GROUP_KEYWORDS: readonly string[] = [
  'cyanobacteria',
  'cyanophyceae',
  'cyanophyta',
  'blue-green',
  'blue green',
  'myxophyceae',
  'monera',
  'algae',
  'alga',
  'algal',
  'chlorophyta',
  'chlorophyceae',
  'green algae',
  'thallophyta',
  'thallophyte',
  'plantae',
  'fungi',
  'fungus',
  'eumycota',
  'zygomycota',
  'zygomycetes',
  'zygomycotina',
  'mucorales',
  'mucoromycotina',
  'basidiomycota',
  'basidiomycetes',
  'basidiomycotina',
  'agaricales',
  'gymnosperm',
  'gymnosperms',
  'gymnospermae',
  'gymnospermophyta',
  'coniferales',
  'coniferae',
  'conifer',
  'conifers',
  'spermatophyta',
  'phanerogams',
  'phanerogama',
];

const GROUP_PATTERN = /(phyta|phyceae|mycota|mycetes|mycotina|gymnosperm|algae|fungi|cyanobacteri)/;

function asText(value: ReadingValue | undefined): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export function isValidSpotterText(value: string | undefined): boolean {
  const text = (value ?? '').trim().toLowerCase();
  if (!text) return false;
  return SPOTTER_IDENTIFICATION_KEYWORDS.some((keyword) => text.includes(keyword));
}

export function isValidCharactersText(value: string | undefined): boolean {
  const text = (value ?? '').trim();
  if (!text || wordCount(text) < 2) return false;
  const lower = text.toLowerCase();
  return SPOTTER_CHARACTER_KEYWORDS.some((keyword) => lower.includes(keyword));
}

export function isValidGroupText(value: string | undefined): boolean {
  const text = (value ?? '').trim();
  if (!text) return false;
  const lower = text.toLowerCase();
  return SPOTTER_GROUP_KEYWORDS.some((keyword) => lower.includes(keyword)) || GROUP_PATTERN.test(lower);
}

export interface ObservationEvaluation {
  ok: boolean;
  issues: Record<string, string>;
}

/** Validates one spotter observation row against the bot-04 catalog fields (never throws, never NaN). */
export function evaluateSpotterObservation(
  labId: string,
  values: Readonly<Record<string, ReadingValue>>,
): ObservationEvaluation {
  const lab = getSpotterLab(labId);
  const issues: Record<string, string> = {};

  for (const field of lab.fields) {
    const text = asText(values[field.key]);
    if (!text) {
      if (field.required) issues[field.key] = field.label + ' is required.';
      continue;
    }
    if (field.key === 'spotter' && !isValidSpotterText(text)) {
      issues[field.key] = 'Pick one of the spotter identifications.';
    } else if (field.key === 'characters' && !isValidCharactersText(text)) {
      issues[field.key] =
        wordCount(text) < 2
          ? 'Write at least two words so it is a real observation.'
          : 'Mention a recognised diagnostic character.';
    } else if (field.key === 'group' && !isValidGroupText(text)) {
      issues[field.key] = 'Name the group or systematic position.';
    }
  }

  return { ok: Object.keys(issues).length === 0, issues };
}

export function hasAnyObservationValue(values: Readonly<Record<string, ReadingValue>>): boolean {
  return Object.values(values).some((value) => asText(value).length > 0);
}

/* --------------------- Practice readiness rubric (marks: null) --------------------- */

/**
 * Botany catalog: every criterion has `marks: null` and `internalSplitStatus:
 * "pending_official_circular_verification"`. These 4 checkpoints are PRACTICE READINESS
 * indicators (1 point each), NOT DHSE exam marks and NOT an invented sub-mark split.
 */
export const SPOTTER_PRACTICE_RUBRIC: readonly RubricItemSpec[] = [
  {
    id: 'practice-spotter-identify',
    label: 'Practice: at least 3 of 5 identifications correct',
    maxMarks: 1,
    hint: 'Pick the matching organism for each spotter card before the station locks.',
  },
  {
    id: 'practice-spotter-characters',
    label: 'Practice: diagnostic characters noted for at least 2 spots',
    maxMarks: 1,
    hint: 'Write two or three identifying characters you can actually see on the card.',
  },
  {
    id: 'practice-spotter-group',
    label: 'Practice: group / systematic position recorded for at least 2 spots',
    maxMarks: 1,
    hint: 'Classify each spotter into its group or systematic position.',
  },
  {
    id: 'practice-spotter-time',
    label: 'Practice: stations finished inside the timer and attempt submitted',
    maxMarks: 1,
    hint: 'Lock one answer per station without letting the timer run out, then submit.',
  },
];

export const SPOTTER_PRACTICE_RUBRIC_NOTE =
  'Practice readiness (4 checkpoints, 1 pt each). Not DHSE marks: Botany spotter sub-marks remain pending official circular verification.';

export interface SpotterGradeInput {
  labId: string;
  /** Stations whose locked identification matches the card. */
  correctIdentifications: number;
  /** Stations with any identification selected. */
  answeredStations: number;
  /** Stations where the timer hit zero before the student moved on. */
  timedOutStations: number;
  /** Stations with valid diagnostic characters written. */
  characterNotes: number;
  /** Stations with a valid group / systematic position written. */
  groupNotes: number;
  /** Valid observation rows pushed into the Observations table. */
  savedObservations: number;
  /** True once the student presses Submit Attempt. */
  submitted?: boolean;
  /** Deck size (defaults to the 5 bot-04 cards). */
  totalStations?: number;
}

export interface SpotterGradeResult {
  breakdown: RubricBreakdown;
  notes: string[];
  /** Short readiness summary safe to show on the summary card. */
  readinessLabel: string;
}

function safeCount(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.trunc(value)));
}

/**
 * Grades one spotter attempt against the 4-checkpoint practice readiness rubric.
 * Total and NaN-free for every input: maxTotal is always 4 (never 0/0 or NaN%).
 */
export function gradeSpotterAttempt(input: SpotterGradeInput): SpotterGradeResult {
  const totalRaw = input.totalStations ?? SPOTTER_SLIDE_ORDER.length;
  const total = Number.isFinite(totalRaw) ? Math.max(1, Math.trunc(totalRaw)) : SPOTTER_SLIDE_ORDER.length;

  const correct = safeCount(input.correctIdentifications, total);
  const answered = safeCount(input.answeredStations, total);
  const timedOut = safeCount(input.timedOutStations, total);
  const characterNotes = safeCount(input.characterNotes, total);
  const groupNotes = safeCount(input.groupNotes, total);
  const saved = safeCount(input.savedObservations, total);

  const idThreshold = Math.min(SPOTTER_ID_THRESHOLD, total);
  const notesThreshold = Math.min(SPOTTER_NOTES_THRESHOLD, total);

  const identifyDone = correct >= idThreshold;
  const charactersDone = characterNotes >= notesThreshold;
  const groupDone = groupNotes >= notesThreshold;
  const timeDone = input.submitted === true && answered >= 1 && timedOut === 0;

  const earned: Record<string, number> = {
    'practice-spotter-identify': identifyDone ? 1 : 0,
    'practice-spotter-characters': charactersDone ? 1 : 0,
    'practice-spotter-group': groupDone ? 1 : 0,
    'practice-spotter-time': timeDone ? 1 : 0,
  };
  const feedback: Record<string, string> = {
    'practice-spotter-identify': identifyDone
      ? correct + ' of ' + total + ' identifications correct.'
      : correct + ' of ' + total + ' correct — ' + idThreshold + ' are needed for this checkpoint.',
    'practice-spotter-characters': charactersDone
      ? 'Diagnostic characters written for ' + characterNotes + ' spot' + (characterNotes === 1 ? '' : 's') + '.'
      : 'Write two or three diagnostic characters on at least ' + notesThreshold + ' spotter cards.',
    'practice-spotter-group': groupDone
      ? 'Group / systematic position recorded for ' + groupNotes + ' spot' + (groupNotes === 1 ? '' : 's') + '.'
      : 'Record the group or systematic position on at least ' + notesThreshold + ' spotter cards.',
    'practice-spotter-time':
      timeDone
        ? 'All stations cleared inside the timer and the attempt is submitted.'
        : timedOut > 0
          ? timedOut + ' station' + (timedOut === 1 ? '' : 's') + ' ran out of time. Lock an answer faster next round.'
          : input.submitted !== true
            ? 'Submit the attempt to complete this checkpoint.'
            : 'Lock at least one station answer before submitting.',
  };

  const breakdown = gradeAttempt({ rubric: SPOTTER_PRACTICE_RUBRIC, earned, feedback });
  const notes: string[] = [];
  if (!identifyDone) notes.push('identifications_below_threshold');
  if (!charactersDone) notes.push('characters_missing');
  if (!groupDone) notes.push('group_missing');
  if (!timeDone) notes.push(timedOut > 0 ? 'station_timed_out' : 'time_discipline_missing');
  if (saved === 0) notes.push('no_observation_saved');
  notes.push('practice_readiness_only');

  const doneCount = breakdown.earnedTotal;
  return {
    breakdown,
    notes,
    readinessLabel:
      doneCount >= 4
        ? 'Practice ready: all 4 spotter checkpoints complete.'
        : 'Practice readiness: ' + doneCount + ' of 4 spotter checkpoints complete.',
  };
}
