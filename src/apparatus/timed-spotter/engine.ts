/**
 * Timed Spotter pure engine (MIT License) — deterministic, DOM-free logic shared by
 * `TimedSpotter.tsx`, the baby-steps coach and the Vitest suite.
 *
 * - Lab-scoped decks resolved from `biology-shared/slideManifest.ts`:
 *   `bot-04-plant-spotters` (5 botany cards), `zoo-03-specimen-spotters` (8 animal specimen
 *   photographs) and `bot-05-ecology-biotech-spotters` (6 ecology & biotechnology spotters).
 *   Card order AND answer-choice order shuffle deterministically via `mulberry32(seed)` only
 *   (never any unseeded RNG), with a distinct seed salt per lab. Every station offers the full
 *   lab-scoped option set, so a zoo-03 station never shows plant names and vice versa.
 * - Timer: optional 90 s practice station timer, strict 120 s per station in Exam Test.
 *   Timer chip phases: Palm Green → Mango → Alert Red `#D6302C` with white text; `sizzle-warn`
 *   fires exactly once when the clock drops under 20 s.
 * - Exam Test spoiler guard: `redactSlideForExam` strips species, slide titles, Wikimedia file names and source
 *   URLs while an Exam Test runs; author, license and CC deed stay visible at all times.
 * - Honest scoring: the Botany and Zoology catalogs have `marks: null` and an unverified internal
 *   split, so the attempt is graded on a 4-checkpoint PRACTICE READINESS rubric (1 pt each).
 *   Every number is finite: zero NaN %, zero 0/0, zero invented DHSE sub-marks.
 */
import { getSlidesForLab, type SlideManifestEntry } from '@/apparatus/biology-shared';
import type { ExamMode, ReadingValue } from '@/types';
import type { RubricBreakdown, RubricItemSpec } from '@/types/rubric';
import { gradeAttempt } from '@/utils/rubricGrader';
import { mulberry32 } from '@/utils/seededRandom';

/* ------------------------------- Constants ------------------------------- */

export const SPOTTER_LAB_ID = 'bot-04-plant-spotters';
export const ZOO_03_LAB_ID = 'zoo-03-specimen-spotters';
export const BOT_05_LAB_ID = 'bot-05-ecology-biotech-spotters';

/** Optional Guided Practice station timer. */
export const PRACTICE_STATION_SECONDS = 90;
/** Strict Exam Test station timer. */
export const EXAM_STATION_SECONDS = 120;
/** Remaining seconds at or below this show the Mango warning phase. */
export const TIMER_WARN_SECONDS = 45;
/** Under this many seconds the chip turns Alert Red and `sizzle-warn` plays once. */
export const TIMER_CRITICAL_SECONDS = 20;

/** Identifications needed for the bot-04 practice readiness identification checkpoint. */
export const SPOTTER_ID_THRESHOLD = 3;
/** Stations with diagnostic characters / group needed for the bot-04 notes checkpoints. */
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
  /** zoo-03 only: one adaptation for the animal's mode of life. */
  adaptation?: string;
  /** zoo-03 only: one economic / ecological importance. */
  importance?: string;
  /** bot-05 only: ecological / biotechnological significance. */
  significance?: string;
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

  /* ------------------------ zoo-03: animal spotters ------------------------ */
  'specimen-cockroach': {
    slideId: 'specimen-cockroach',
    optionLabel: 'Periplaneta',
    species: 'Periplaneta americana (American cockroach)',
    group: 'Phylum Arthropoda · Class Insecta',
    characters: [
      'Chitinous exoskeleton with the body divided into head, thorax and abdomen',
      'Three pairs of jointed walking legs and two pairs of wings on the thorax',
      'Long antennae and compound eyes on the head',
    ],
    adaptation:
      'Dorsoventrally flattened body slips into narrow crevices; sensitive antennae and swift legs help it escape.',
    importance:
      'Household and storeroom pest — contaminates food and can carry disease germs on its legs and body.',
    note: 'Cockroach: a dorsoventrally flattened insect with a chitinous exoskeleton, jointed legs, wings and compound eyes.',
  },
  'specimen-sycon': {
    slideId: 'specimen-sycon',
    optionLabel: 'Sycon',
    species: 'Sycon ciliatum (calcareous sponge)',
    group: 'Phylum Porifera · Class Calcarea',
    characters: [
      'Vase- or cup-shaped body fixed at the base, opening at the top through the osculum',
      'Body wall perforated by many ostia — the canal system channels water through the sponge',
      'Skeleton of calcareous spicules; choanocytes (collar cells) line the canals',
    ],
    adaptation:
      'Flagellated choanocytes drive water through the canal system — filter feeding in a sessile animal.',
    importance:
      'Shows the simplest multicellular body plan; sponges in general give commercial bath sponges.',
    note: 'Sycon: a cup-shaped calcareous sponge with a canal system, ostia, osculum and spicules.',
  },
  'specimen-obelia': {
    slideId: 'specimen-obelia',
    optionLabel: 'Obelia',
    species: 'Obelia sp. (hydroid colony)',
    group: 'Phylum Coelenterata (Cnidaria) · Class Hydrozoa',
    characters: [
      'Branching sessile colony of feeding hydranths and reproductive gonangia (polymorphism)',
      'Hydranths carry tentacles armed with cnidoblasts (stinging cells)',
      'Life cycle alternates between the polyp colony and a free medusa (metagenesis)',
    ],
    adaptation:
      'Cnidoblasts stun prey on contact; the polymorphic colony splits feeding and reproduction between zooids.',
    importance:
      'Classic study example of polymorphism and alternation of generations in marine coelenterates.',
    note: 'Obelia: a branching hydroid colony with hydranths, gonangia, cnidoblasts and a polyp–medusa life cycle.',
  },
  'specimen-taenia': {
    slideId: 'specimen-taenia',
    optionLabel: 'Taenia',
    species: 'Taenia saginata (beef tapeworm)',
    group: 'Phylum Platyhelminthes · Class Cestoda',
    characters: [
      'Long, flat, ribbon-like body of many proglottids',
      'Anterior scolex bears four suckers (no hooks in Taenia saginata)',
      'Each mature proglottid is hermaphrodite; no digestive tract',
    ],
    adaptation:
      'Absorbs predigested food straight through the tegument — a gutless endoparasite of the human intestine.',
    importance:
      'Intestinal parasite of humans; infection comes from undercooked beef carrying larval cysticerci.',
    note: 'Taenia: a ribbon-like cestode with a sucker-bearing scolex and a chain of hermaphrodite proglottids.',
  },
  'specimen-fasciola': {
    slideId: 'specimen-fasciola',
    optionLabel: 'Fasciola',
    species: 'Fasciola hepatica (liver fluke)',
    group: 'Phylum Platyhelminthes · Class Trematoda',
    characters: [
      'Leaf-shaped body with a cephalic cone at the anterior end',
      'Oral and ventral suckers anchor the fluke inside the bile ducts',
      'Bifurcate intestine; hermaphrodite reproductive system',
    ],
    adaptation:
      'Suckers and a tough tegument keep it fixed and protected in the host\'s bile ducts.',
    importance:
      'Parasite of cattle and sheep — causes liver rot, a serious veterinary and economic loss.',
    note: 'Fasciola: a leaf-shaped digenetic trematode with a cephalic cone, two suckers and a bifurcate intestine.',
  },
  'specimen-prawn': {
    slideId: 'specimen-prawn',
    optionLabel: 'Palaemon',
    species: 'Palaemon serratus (prawn)',
    group: 'Phylum Arthropoda · Class Crustacea (Malacostraca)',
    characters: [
      'Cephalothorax covered by a carapace with a serrated rostrum in front',
      'Five pairs of walking legs plus swimmerets (pleopods) on the abdomen',
      'Compound eyes on stalks; uropods with a telson form the tail fan',
    ],
    adaptation:
      'Gills in the branchial chamber extract oxygen from water; flexing the abdomen gives a fast backward dart.',
    importance: 'Edible prawn — an important fishery and aquaculture food resource.',
    note: 'Prawn: a malacostracan crustacean with carapace, rostrum, jointed appendages and a uropod tail fan.',
  },
  'specimen-starfish': {
    slideId: 'specimen-starfish',
    optionLabel: 'Asterias',
    species: 'Asterias amurensis (starfish)',
    group: 'Phylum Echinodermata · Class Asteroidea',
    characters: [
      'Five radiating arms joined to a central disc — pentaradial symmetry',
      'Tube feet (podia) in ambulacral grooves on the undersides of the arms',
      'Water vascular system; spines and pedicellariae on the rough aboral surface',
    ],
    adaptation:
      'Tube feet worked by the water vascular system grip, creep and handle prey — the starfish can even evert its stomach.',
    importance:
      'Echinoderm study example; Asterias preys on oysters and mussels and can damage oyster beds.',
    note: 'Starfish: a five-armed asteroid echinoderm with tube feet, ambulacral grooves and a water vascular system.',
  },
  'specimen-ascaris': {
    slideId: 'specimen-ascaris',
    optionLabel: 'Ascaris',
    species: 'Ascaris lumbricoides (roundworm)',
    group: 'Phylum Nematoda · Class Chromadorea (Ascaridida)',
    characters: [
      'Long cylindrical body tapering at both ends with no segmentation',
      'Smooth protective cuticle; no suckers (contrast with Taenia and Fasciola)',
      'Female larger than male; posterior end straight in the female, curved in the male',
    ],
    adaptation:
      'Thick resistant cuticle and a muscular body resist the host\'s digestive action.',
    importance:
      'Intestinal parasite of humans — ascariasis spreads through contaminated food and water.',
    note: 'Ascaris: a cylindrical pseudocoelomate roundworm with a smooth cuticle, tapering at both ends.',
  },

  /* ------------------ bot-05: ecology & biotechnology spotters ------------------ */
  'spotter-lichen-parmelia': {
    slideId: 'spotter-lichen-parmelia',
    optionLabel: 'Lichen (Parmelia)',
    species: 'Parmelia barrenoae (foliose lichen)',
    group: 'Lichen — fungus (mycobiont) + alga/cyanobacterium (photobiont) symbiosis',
    characters: [
      'Leaf-like (foliose) thallus with spreading lobes',
      'Fungal hyphae and algal cells layered together in the thallus',
      'Rhizines on the lower surface fix the lichen to bark or rock',
    ],
    significance:
      'Sensitive air-pollution indicator — lichens vanish as SO₂ rises; pioneer coloniser of bare rock.',
    note: 'Lichen: a foliose thallus where a fungus shelters an alga — a pollution-indicating symbiosis.',
  },
  'spotter-cuscuta': {
    slideId: 'spotter-cuscuta',
    optionLabel: 'Cuscuta (dodder)',
    species: 'Cuscuta sp. (dodder)',
    group: 'Angiospermae · Convolvulaceae — total stem parasite',
    characters: [
      'Leafless, rootless yellow twining stem wrapped over the host',
      'Haustoria penetrate the host stem and draw its food',
      'No chlorophyll — fully dependent on the host',
    ],
    significance:
      'Total stem parasite and a serious crop pest — the textbook example of complete parasitism.',
    note: 'Cuscuta: a leafless yellow twiner that lives entirely off its host through haustoria.',
  },
  'spotter-loranthus': {
    slideId: 'spotter-loranthus',
    optionLabel: 'Loranthus (mistletoe)',
    species: 'Loranthus sp. (mistletoe)',
    group: 'Angiospermae · Loranthaceae — partial stem parasite',
    characters: [
      'Green leathery leaves — the parasite still photosynthesises',
      'Haustoria tap only the host xylem for water and minerals',
      'Bushy clump on tree branches; berries are bird-dispersed',
    ],
    significance:
      'Partial stem parasite of orchard and forest trees — weakens branches but makes some of its own food.',
    note: 'Loranthus: a green mistletoe that taps host xylem through haustoria but keeps its own leaves.',
  },
  'spotter-orchid-velamen-ts': {
    slideId: 'spotter-orchid-velamen-ts',
    optionLabel: 'Epiphyte orchid root',
    species: 'Orchid aerial root — T.S. showing velamen',
    group: 'Angiospermae · Orchidaceae — epiphyte',
    characters: [
      'Outer multilayered velamen of dead spongy cells',
      'Thick cortex with passage cells; vascular tissue at the centre',
      'Root hangs in the air, clinging to bark for support only',
    ],
    significance:
      'Velamen absorbs and holds atmospheric moisture — support from the host without parasitising it.',
    note: 'Epiphytic orchid root: spongy velamen outside, absorbing cortex within — an air-root adaptation.',
  },
  'spotter-bt-cotton': {
    slideId: 'spotter-bt-cotton',
    optionLabel: 'Bt cotton',
    species: 'Bt cotton (Gossypium sp. — transgenic crop)',
    group: 'Angiospermae · Malvaceae — transgenic crop',
    characters: [
      'Cotton carrying cry genes (cry1Ac / cry2Ab) from Bacillus thuringiensis',
      'Bolls and leaves make Bt protein toxic to bollworm caterpillars',
      'Looks like a normal cotton field — identification is by the gene, not the look',
    ],
    significance:
      'Transgenic insect-resistant crop — cuts bollworm damage and pesticide sprays.',
    note: 'Bt cotton: a transgenic cotton expressing Bt cry genes against bollworms.',
  },
  'spotter-bioreactor': {
    slideId: 'spotter-bioreactor',
    optionLabel: 'Bioreactor',
    species: 'Stirred-tank bioreactor (schematic)',
    group: 'Biotechnology — fermenter / bioreactor',
    characters: [
      'Sterile cylindrical vessel with a stirrer (agitator) for mixing',
      'Sparger bubbles sterile air in; sensor probes track temperature, pH and foam',
      'Thermal jacket controls temperature; feeding pump adds medium, effluent leaves at the top',
    ],
    significance:
      'Large-scale culture of microbes and cells for industrial products — antibiotics, enzymes, vaccines.',
    note: 'Bioreactor: a sterile stirred, aerated and sensor-monitored vessel for large-scale culture.',
  },
};

export const SPOTTER_SLIDE_ORDER: readonly string[] = [
  'spotter-oscillatoria',
  'spotter-rhizopus',
  'spotter-spirogyra',
  'spotter-agaricus',
  'spotter-pinus-cones',
];

/** zoo-03 specimen deck order (= manifest order). */
export const ZOO_03_SLIDE_ORDER: readonly string[] = [
  'specimen-cockroach',
  'specimen-sycon',
  'specimen-obelia',
  'specimen-taenia',
  'specimen-fasciola',
  'specimen-prawn',
  'specimen-starfish',
  'specimen-ascaris',
];

/** bot-05 ecology & biotechnology deck order (= manifest order, lichen first). */
export const BOT_05_SLIDE_ORDER: readonly string[] = [
  'spotter-lichen-parmelia',
  'spotter-cuscuta',
  'spotter-loranthus',
  'spotter-orchid-velamen-ts',
  'spotter-bt-cotton',
  'spotter-bioreactor',
];

export function getSpotterInfo(slideId: string | null | undefined): SpotterInfo | null {
  if (!slideId) return null;
  return SPOTTER_INFO[slideId] ?? null;
}

/** Genus-only label used on shuffled answer buttons. */
export function optionLabelFor(slideId: string): string {
  return SPOTTER_INFO[slideId]?.optionLabel ?? slideId;
}

/** All card ids for one lab in manifest order (falls back to bot-04 for unknown labs). */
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

/** Per-lab seed salts: a distinct deck stream and choice stream for every spotter lab. */
const DECK_SEED_SALTS: Readonly<Record<string, number>> = {
  'bot-04-plant-spotters': 0x73706f74, // 'spot'
  'zoo-03-specimen-spotters': 0x7a6f6f33, // 'zoo3'
  'bot-05-ecology-biotech-spotters': 0x626f7435, // 'bot5'
};

const CHOICE_SEED_SALTS: Readonly<Record<string, number>> = {
  'bot-04-plant-spotters': 0x63686f69, // 'choi'
  'zoo-03-specimen-spotters': 0x7a6f6333, // 'zoc3'
  'bot-05-ecology-biotech-spotters': 0x626f6335, // 'boc5'
};

function saltLabId(labId: string): string {
  return labId === ZOO_03_LAB_ID || labId === BOT_05_LAB_ID ? labId : SPOTTER_LAB_ID;
}

function saltedRng(seed: number, salt: number): () => number {
  return mulberry32((((seed >>> 0) ^ salt) >>> 0) || 1);
}

/** Deterministic PRNG stream for the shuffled card deck of one seed (per-lab salt). */
export function seededSpotterRng(seed: number, labId: string = SPOTTER_LAB_ID): () => number {
  const salt = DECK_SEED_SALTS[saltLabId(labId)] ?? DECK_SEED_SALTS[SPOTTER_LAB_ID];
  return saltedRng(Number.isFinite(seed) ? seed : 0, salt as number);
}

/** Deterministic PRNG stream for the answer-choice order of one station (per-lab salt). */
export function seededChoiceRng(
  seed: number,
  position: number,
  labId: string = SPOTTER_LAB_ID,
): () => number {
  const salt = CHOICE_SEED_SALTS[saltLabId(labId)] ?? CHOICE_SEED_SALTS[SPOTTER_LAB_ID];
  const safeSeed = Number.isFinite(seed) ? seed : 0;
  const safePosition = Number.isFinite(position) ? Math.max(0, Math.trunc(position)) : 0;
  const mixed = ((Number(safeSeed) >>> 0) ^ Math.imul(safePosition + 1, 0x85ebca6b)) >>> 0;
  return saltedRng(mixed, salt as number);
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
  /** Every lab option id in deterministic shuffled order (identical lab-scoped set on every station). */
  optionIds: readonly string[];
  /** The correct option id (always equals the station's slideId). */
  correctOptionId: string;
}

/**
 * Builds the deterministic spotter deck for one seed: card order and each station's
 * answer-choice order are shuffled with mulberry32 only (per-lab salts). Every station offers
 * the same full lab-scoped option set, so no option list leaks which card is showing during Exam Test.
 */
export function buildSpotterDeck(seed: number, labId: string = SPOTTER_LAB_ID): SpotterStation[] {
  const ids = getSpotterSlideIds(labId);
  const safeSeed = Number.isFinite(seed) ? seed : 0;
  const cardOrder = shuffleDeterministic(ids, seededSpotterRng(safeSeed, labId));
  return cardOrder.map((slideId, position) => ({
    position,
    slideId,
    optionIds: shuffleDeterministic(ids, seededChoiceRng(safeSeed, position, labId)),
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

export type SpotterFieldKey =
  | 'spotter'
  | 'characters'
  | 'group'
  | 'adaptation'
  | 'importance'
  | 'significance';

export type SpotterValidatorKey = 'identification' | 'characters' | 'secondary' | 'importance';

export interface SpotterFieldSpec {
  /** Exact catalog observation keys for the lab (bot-04: spotter, characters, group). */
  key: SpotterFieldKey;
  label: string;
  placeholder: string;
  helper: string;
  required: boolean;
  /** Which per-lab validator validates this field. */
  validatorKey: SpotterValidatorKey;
}

export interface SpotterLabConfig {
  labId: string;
  subject: 'botany' | 'zoology';
  taskTitle: string;
  taskBrief: string;
  /** Catalog key order with verbatim catalog labels. */
  fields: readonly SpotterFieldSpec[];
  hints: readonly string[];
  /** Shown only after submission (or after a practice lock) as model observations. */
  referenceNotes: readonly string[];
  /** Practice-readiness identifications threshold (scaled to deck size). */
  idThreshold: number;
  /** Practice-readiness notes threshold (scaled to deck size). */
  notesThreshold: number;
  /** 4-checkpoint practice readiness rubric (stable ids shared across all three labs). */
  rubric: readonly RubricItemSpec[];
  /** Subject-worded honesty note shown beside the rubric. */
  rubricNote: string;
  keywords: {
    identification: readonly string[];
    characters: readonly string[];
    /** Group / adaptation / significance terms. */
    secondary: readonly string[];
    /** zoo-03 economic / ecological importance terms. */
    importance: readonly string[];
  };
}

export const SPOTTER_FIELDS: readonly SpotterFieldSpec[] = [
  {
    key: 'spotter',
    label: 'Spotter',
    placeholder: 'Pick the identification above',
    helper: 'Choose the organism that matches the micrograph.',
    required: true,
    validatorKey: 'identification',
  },
  {
    key: 'characters',
    label: 'Identifying characters',
    placeholder: 'e.g. unbranched filament, spiral chloroplast',
    helper: 'Write two or three diagnostic characters you can actually see.',
    required: true,
    validatorKey: 'characters',
  },
  {
    key: 'group',
    label: 'Group / systematic position',
    placeholder: 'e.g. Cyanobacteria, Algae, Fungi, Gymnospermae',
    helper: 'Give the group or systematic position of the organism.',
    required: true,
    validatorKey: 'secondary',
  },
];

const ZOO_03_FIELDS: readonly SpotterFieldSpec[] = [
  {
    key: 'spotter',
    label: 'Spotter',
    placeholder: 'Pick the identification above',
    helper: 'Choose the animal that matches the specimen photograph.',
    required: true,
    validatorKey: 'identification',
  },
  {
    key: 'characters',
    label: 'Identifying characters',
    placeholder: 'e.g. jointed appendages, chitinous exoskeleton',
    helper: 'Write two or three diagnostic characters you can actually see.',
    required: true,
    validatorKey: 'characters',
  },
  {
    key: 'adaptation',
    label: 'Adaptation',
    placeholder: 'e.g. tube feet work with the water vascular system',
    helper: 'Write one adaptation for its mode of life.',
    required: true,
    validatorKey: 'secondary',
  },
  {
    key: 'importance',
    label: 'Economic / ecological importance',
    placeholder: 'e.g. edible prawn — a fishery resource',
    helper: 'Write one economic or ecological importance.',
    required: true,
    validatorKey: 'importance',
  },
];

const BOT_05_FIELDS: readonly SpotterFieldSpec[] = [
  {
    key: 'spotter',
    label: 'Spotter',
    placeholder: 'Pick the identification above',
    helper: 'Choose the organism that matches the spotter image.',
    required: true,
    validatorKey: 'identification',
  },
  {
    key: 'characters',
    label: 'Identifying characters',
    placeholder: 'e.g. haustoria, leafless yellow stem',
    helper: 'Write two or three diagnostic characters you can actually see.',
    required: true,
    validatorKey: 'characters',
  },
  {
    key: 'significance',
    label: 'Ecological / biotechnological significance',
    placeholder: 'e.g. pollution indicator — vanishes where SO2 rises',
    helper: 'Write one ecological or biotechnological significance.',
    required: true,
    validatorKey: 'secondary',
  },
];

/* --------------------------- Keyword sets --------------------------- */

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

/** zoo-03 animal identification terms (genera, common names). */
export const ZOO_03_IDENTIFICATION_KEYWORDS: readonly string[] = [
  'periplaneta',
  'cockroach',
  'sycon',
  'obelia',
  'taenia',
  'tapeworm',
  'fasciola',
  'fluke',
  'palaemon',
  'prawn',
  'asterias',
  'starfish',
  'ascaris',
  'roundworm',
  'nematode',
];

/** zoo-03 diagnostic character terms across the eight specimens. */
export const ZOO_03_CHARACTER_KEYWORDS: readonly string[] = [
  'exoskeleton',
  'chitinous',
  'chitin',
  'segment',
  'segments',
  'segmentation',
  'annuli',
  'metameric',
  'antennae',
  'antenna',
  'compound eyes',
  'wings',
  'jointed',
  'legs',
  'osculum',
  'ostia',
  'ostium',
  'canal',
  'spicules',
  'spicule',
  'choanocytes',
  'choanocyte',
  'collar cells',
  'hydranths',
  'hydranth',
  'gonangia',
  'gonangium',
  'polyp',
  'medusa',
  'cnidoblasts',
  'cnidoblast',
  'nematocysts',
  'nematocyst',
  'proglottids',
  'proglottid',
  'scolex',
  'suckers',
  'sucker',
  'hooks',
  'tegument',
  'cephalic',
  'cone',
  'bifurcate',
  'carapace',
  'rostrum',
  'appendages',
  'appendage',
  'swimmerets',
  'swimmeret',
  'pleopods',
  'pleopod',
  'uropods',
  'uropod',
  'telson',
  'stalked eyes',
  'arms',
  'central disc',
  'tube feet',
  'podia',
  'ambulacral',
  'water vascular',
  'pedicellariae',
  'spines',
  'pentaradial',
  'cuticle',
  'cylindrical',
  'tapering',
];

/** zoo-03 adaptation terms (mode of life). */
export const ZOO_03_ADAPTATION_KEYWORDS: readonly string[] = [
  'sucker',
  'suckers',
  'filter',
  'flagellat',
  'canal',
  'crevice',
  'flattened',
  'antennae',
  'escape',
  'stun',
  'paralys',
  'polymorph',
  'absorb',
  'tegument',
  'anchor',
  'anchoring',
  'gills',
  'branchial',
  'dart',
  'tube feet',
  'water vascular',
  'evert',
  'creep',
  'grip',
  'parasitic',
  'protect',
  'resist',
  'muscular',
  'cuticle',
];

/** zoo-03 economic / ecological importance terms. */
export const ZOO_03_IMPORTANCE_KEYWORDS: readonly string[] = [
  'food',
  'edible',
  'fishery',
  'pest',
  'disease',
  'vector',
  'contaminat',
  'parasite',
  'livestock',
  'cattle',
  'sheep',
  'veterinary',
  'oyster',
  'mussel',
  'medicine',
  'medicinal',
  'surgery',
  'commercial',
  'sponge',
  'example',
];

/** bot-05 identification terms (ecology & biotechnology spotters). */
export const BOT_05_IDENTIFICATION_KEYWORDS: readonly string[] = [
  'lichen',
  'parmelia',
  'cuscuta',
  'dodder',
  'loranthus',
  'mistletoe',
  'orchid',
  'velamen',
  'epiphyte',
  'cotton',
  'bt',
  'bioreactor',
  'fermenter',
];

/** bot-05 diagnostic character terms. */
export const BOT_05_CHARACTER_KEYWORDS: readonly string[] = [
  'thallus',
  'foliose',
  'lobes',
  'rhizines',
  'mycobiont',
  'photobiont',
  'symbio',
  'hyphae',
  'hypha',
  'haustoria',
  'haustorium',
  'leafless',
  'twining',
  'yellow',
  'chlorophyll',
  'parasit',
  'leathery',
  'xylem',
  'berries',
  'velamen',
  'spongy',
  'aerial',
  'cortex',
  'passage',
  'vascular',
  'cry',
  'gene',
  'genes',
  'transgenic',
  'boll',
  'bolls',
  'bacillus',
  'thuringiensis',
  'sterile',
  'vessel',
  'agitator',
  'stirrer',
  'sparger',
  'sensor',
  'sensors',
  'jacket',
  'pump',
  'effluent',
  'tank',
];

/** bot-05 ecological / biotechnological significance terms. */
export const BOT_05_SIGNIFICANCE_KEYWORDS: readonly string[] = [
  'pollution',
  'indicator',
  'so2',
  'sulphur',
  'sulfur',
  'pioneer',
  'colonis',
  'parasite',
  'crop',
  'pest',
  'orchard',
  'forest',
  'moisture',
  'support',
  'adaptation',
  'epiphyt',
  'resistant',
  'bollworm',
  'pesticide',
  'transgenic',
  'large-scale',
  'culture',
  'antibiotic',
  'enzyme',
  'vaccine',
  'industrial',
  'product',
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

/* ------------------------- bot-04 text validators ------------------------- */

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

/* --------------------------- Per-lab validators --------------------------- */

export interface SpotterValidators {
  identification: (value: string | undefined) => boolean;
  characters: (value: string | undefined) => boolean;
  secondary: (value: string | undefined) => boolean;
  importance: (value: string | undefined) => boolean;
}

/** Builds a keyword validator: needs at least `minWords` words and one keyword hit. */
function keywordValidator(
  keywords: readonly string[],
  minWords: number,
): (value: string | undefined) => boolean {
  return (value: string | undefined): boolean => {
    const text = (value ?? '').trim();
    if (!text) return false;
    if (wordCount(text) < minWords) return false;
    const lower = text.toLowerCase();
    return keywords.some((keyword) => lower.includes(keyword));
  };
}

const ALWAYS_FALSE = (): boolean => false;

const SPOTTER_VALIDATORS: Readonly<Record<string, SpotterValidators>> = {
  'bot-04-plant-spotters': {
    identification: isValidSpotterText,
    characters: isValidCharactersText,
    secondary: isValidGroupText,
    importance: ALWAYS_FALSE,
  },
  'zoo-03-specimen-spotters': {
    identification: keywordValidator(ZOO_03_IDENTIFICATION_KEYWORDS, 1),
    characters: keywordValidator(ZOO_03_CHARACTER_KEYWORDS, 2),
    secondary: keywordValidator(ZOO_03_ADAPTATION_KEYWORDS, 2),
    importance: keywordValidator(ZOO_03_IMPORTANCE_KEYWORDS, 2),
  },
  'bot-05-ecology-biotech-spotters': {
    identification: keywordValidator(BOT_05_IDENTIFICATION_KEYWORDS, 1),
    characters: keywordValidator(BOT_05_CHARACTER_KEYWORDS, 2),
    secondary: keywordValidator(BOT_05_SIGNIFICANCE_KEYWORDS, 2),
    importance: ALWAYS_FALSE,
  },
};

/** Per-lab validator closures keyed by `SpotterFieldSpec.validatorKey` (unknown labs → bot-04). */
export function validatorsFor(labId: string): SpotterValidators {
  return SPOTTER_VALIDATORS[labId] ?? (SPOTTER_VALIDATORS[SPOTTER_LAB_ID] as SpotterValidators);
}

export interface ObservationEvaluation {
  ok: boolean;
  issues: Record<string, string>;
}

function issueMessageFor(field: SpotterFieldSpec, text: string): string {
  if (field.validatorKey === 'identification') return 'Pick one of the spotter identifications.';
  const tooShort = 'Write at least two words so it is a real observation.';
  if (field.validatorKey === 'characters') {
    return wordCount(text) < 2 ? tooShort : 'Mention a recognised diagnostic character.';
  }
  if (field.validatorKey === 'importance') {
    return wordCount(text) < 2 ? tooShort : 'Mention a recognised economic or ecological importance.';
  }
  // secondary: bot-04 group, zoo-03 adaptation, bot-05 significance
  if (field.key === 'group') return 'Name the group or systematic position.';
  if (field.key === 'adaptation') {
    return wordCount(text) < 2 ? tooShort : 'Mention a recognised adaptation term.';
  }
  return wordCount(text) < 2 ? tooShort : 'Mention the ecological or biotechnological significance.';
}

/** Validates one spotter observation row against the lab catalog fields (never throws, never NaN). */
export function evaluateSpotterObservation(
  labId: string,
  values: Readonly<Record<string, ReadingValue>>,
): ObservationEvaluation {
  const lab = getSpotterLab(labId);
  const validators = validatorsFor(labId);
  const issues: Record<string, string> = {};

  for (const field of lab.fields) {
    const text = asText(values[field.key]);
    if (!text) {
      if (field.required) issues[field.key] = field.label + ' is required.';
      continue;
    }
    const validate = validators[field.validatorKey];
    if (!validate(text)) {
      issues[field.key] = issueMessageFor(field, text);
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

/**
 * Zoology catalog: total 20 marks, every sub-mark `null` and awaiting the official circular.
 * Same 4 stable checkpoint ids, scaled to the 8-card specimen deck.
 */
export const ZOO_03_PRACTICE_RUBRIC: readonly RubricItemSpec[] = [
  {
    id: 'practice-spotter-identify',
    label: 'Practice: at least 5 of 8 identifications correct',
    maxMarks: 1,
    hint: 'Pick the matching animal for each specimen photograph before the station locks.',
  },
  {
    id: 'practice-spotter-characters',
    label: 'Practice: diagnostic characters noted for at least 3 spots',
    maxMarks: 1,
    hint: 'Write two or three identifying characters you can actually see on the card.',
  },
  {
    id: 'practice-spotter-group',
    label: 'Practice: adaptation and economic importance recorded for at least 3 spots',
    maxMarks: 1,
    hint: 'Add one adaptation and one economic or ecological importance for each spotter.',
  },
  {
    id: 'practice-spotter-time',
    label: 'Practice: stations finished inside the timer and attempt submitted',
    maxMarks: 1,
    hint: 'Lock one answer per station without letting the timer run out, then submit.',
  },
];

export const ZOO_03_RUBRIC_NOTE =
  'Practice readiness (4 checkpoints, 1 pt each). Not DHSE marks: Zoology spotter sub-marks remain pending official circular verification.';

/** Botany ecology & biotechnology spotters: same honesty rule, scaled to the 6-card deck. */
export const BOT_05_PRACTICE_RUBRIC: readonly RubricItemSpec[] = [
  {
    id: 'practice-spotter-identify',
    label: 'Practice: at least 4 of 6 identifications correct',
    maxMarks: 1,
    hint: 'Pick the matching spotter for each card before the station locks.',
  },
  {
    id: 'practice-spotter-characters',
    label: 'Practice: diagnostic characters noted for at least 3 spots',
    maxMarks: 1,
    hint: 'Write two or three identifying characters you can actually see on the card.',
  },
  {
    id: 'practice-spotter-group',
    label: 'Practice: ecological / biotechnological significance recorded for at least 3 spots',
    maxMarks: 1,
    hint: 'State the ecological or biotechnological significance of each spotter.',
  },
  {
    id: 'practice-spotter-time',
    label: 'Practice: stations finished inside the timer and attempt submitted',
    maxMarks: 1,
    hint: 'Lock one answer per station without letting the timer run out, then submit.',
  },
];

export const BOT_05_RUBRIC_NOTE =
  'Practice readiness (4 checkpoints, 1 pt each). Not DHSE marks: Botany spotter sub-marks remain pending official circular verification.';

export const SPOTTER_LAB_CONFIG: SpotterLabConfig = {
  labId: SPOTTER_LAB_ID,
  subject: 'botany',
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
  idThreshold: SPOTTER_ID_THRESHOLD,
  notesThreshold: SPOTTER_NOTES_THRESHOLD,
  rubric: SPOTTER_PRACTICE_RUBRIC,
  rubricNote: SPOTTER_PRACTICE_RUBRIC_NOTE,
  keywords: {
    identification: SPOTTER_IDENTIFICATION_KEYWORDS,
    characters: SPOTTER_CHARACTER_KEYWORDS,
    secondary: SPOTTER_GROUP_KEYWORDS,
    importance: [],
  },
};

export const ZOO_03_LAB_CONFIG: SpotterLabConfig = {
  labId: ZOO_03_LAB_ID,
  subject: 'zoology',
  taskTitle: 'Identify animal spotters against the clock',
  taskBrief:
    'Study each specimen photograph, pick its identification, note the diagnostic characters with an adaptation and the economic importance, then save the row in your observation table.',
  fields: ZOO_03_FIELDS,
  hints: [
    'Chitinous exoskeleton, three pairs of legs, two pairs of wings? Cockroach (Periplaneta).',
    'Cup-shaped body with an osculum and a canal system? Sycon, a calcareous sponge.',
    'Branching colony with hydranths and gonangia? Obelia, a hydrozoan.',
    'Ribbon of proglottids with a sucker-bearing scolex? Taenia, the tapeworm.',
    'Leaf-shaped worm with a cephalic cone and two suckers? Fasciola, the liver fluke.',
    'Carapace with a rostrum, jointed appendages, tail fan? Prawn (Palaemon).',
    'Five arms radiating from a central disc with tube feet? Starfish (Asterias).',
    'Long cylindrical cream body, no segmentation, no suckers? Ascaris, the roundworm.',
  ],
  referenceNotes: ZOO_03_SLIDE_ORDER.map((slideId) => SPOTTER_INFO[slideId].note),
  idThreshold: 5,
  notesThreshold: 3,
  rubric: ZOO_03_PRACTICE_RUBRIC,
  rubricNote: ZOO_03_RUBRIC_NOTE,
  keywords: {
    identification: ZOO_03_IDENTIFICATION_KEYWORDS,
    characters: ZOO_03_CHARACTER_KEYWORDS,
    secondary: ZOO_03_ADAPTATION_KEYWORDS,
    importance: ZOO_03_IMPORTANCE_KEYWORDS,
  },
};

export const BOT_05_LAB_CONFIG: SpotterLabConfig = {
  labId: BOT_05_LAB_ID,
  subject: 'botany',
  taskTitle: 'Identify ecology & biotech spotters against the clock',
  taskBrief:
    'Study each spotter, pick its identification, note the diagnostic characters with the ecological or biotechnological significance, then save the row in your observation table.',
  fields: BOT_05_FIELDS,
  hints: [
    'Leaf-like lobed thallus on bark? A foliose lichen (Parmelia).',
    'Leafless yellow twiner with haustoria? Cuscuta, the total stem parasite.',
    'Bushy green plant on a branch tapping the host? Loranthus, the partial parasite.',
    'Spongy velamen around an aerial root? Epiphytic orchid.',
    'Cotton field carrying cry genes? Bt cotton.',
    'Sterile tank with agitator, sparger and sensors? A bioreactor.',
  ],
  referenceNotes: BOT_05_SLIDE_ORDER.map((slideId) => SPOTTER_INFO[slideId].note),
  idThreshold: 4,
  notesThreshold: 3,
  rubric: BOT_05_PRACTICE_RUBRIC,
  rubricNote: BOT_05_RUBRIC_NOTE,
  keywords: {
    identification: BOT_05_IDENTIFICATION_KEYWORDS,
    characters: BOT_05_CHARACTER_KEYWORDS,
    secondary: BOT_05_SIGNIFICANCE_KEYWORDS,
    importance: [],
  },
};

/** All three spotter lab configs keyed by catalog lab id. */
export const SPOTTER_LABS: Readonly<Record<string, SpotterLabConfig>> = {
  'bot-04-plant-spotters': SPOTTER_LAB_CONFIG,
  'zoo-03-specimen-spotters': ZOO_03_LAB_CONFIG,
  'bot-05-ecology-biotech-spotters': BOT_05_LAB_CONFIG,
};

/** Returns the lab config; unknown lab ids fall back to bot-04. */
export function getSpotterLab(labId: string): SpotterLabConfig {
  return SPOTTER_LABS[labId] ?? SPOTTER_LAB_CONFIG;
}

/** 4-checkpoint practice readiness rubric for one lab (bot-04 fallback). */
export function practiceRubricFor(labId: string): readonly RubricItemSpec[] {
  return getSpotterLab(labId).rubric;
}

/** Subject-worded practice readiness note for one lab (bot-04 fallback). */
export function practiceRubricNoteFor(labId: string): string {
  return getSpotterLab(labId).rubricNote;
}

/* ---------------------------- Attempt grading ---------------------------- */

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
  /** Stations with a valid group / adaptation / significance note written. */
  groupNotes: number;
  /** zoo-03 only: stations with a valid economic / ecological importance written. */
  importanceNotes?: number;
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

function notesCheckpointFeedback(
  lab: SpotterLabConfig,
  done: boolean,
  groupNotes: number,
  importanceNotes: number,
  threshold: number,
): string {
  if (lab.labId === ZOO_03_LAB_ID) {
    const both = Math.min(groupNotes, importanceNotes);
    return done
      ? 'Adaptation and economic importance recorded for ' + both + ' spot' + (both === 1 ? '' : 's') + '.'
      : 'Record the adaptation and the economic / ecological importance on at least ' +
          threshold +
          ' spotter cards.';
  }
  if (lab.labId === BOT_05_LAB_ID) {
    return done
      ? 'Ecological / biotechnological significance recorded for ' +
          groupNotes +
          ' spot' +
          (groupNotes === 1 ? '' : 's') +
          '.'
      : 'Record the ecological or biotechnological significance on at least ' +
          threshold +
          ' spotter cards.';
  }
  return done
    ? 'Group / systematic position recorded for ' + groupNotes + ' spot' + (groupNotes === 1 ? '' : 's') + '.'
    : 'Record the group or systematic position on at least ' + threshold + ' spotter cards.';
}

/**
 * Grades one spotter attempt against the lab's 4-checkpoint practice readiness rubric.
 * Total and NaN-free for every input: maxTotal is always 4 (never 0/0 or NaN%).
 * Thresholds scale with the deck: bot-04 3/5 + 2 notes, zoo-03 5/8 + 3 notes (adaptation and
 * importance each), bot-05 4/6 + 3 notes.
 */
export function gradeSpotterAttempt(input: SpotterGradeInput): SpotterGradeResult {
  const lab = getSpotterLab(input.labId);
  const totalRaw = input.totalStations ?? SPOTTER_SLIDE_ORDER.length;
  const total = Number.isFinite(totalRaw) ? Math.max(1, Math.trunc(totalRaw)) : SPOTTER_SLIDE_ORDER.length;

  const correct = safeCount(input.correctIdentifications, total);
  const answered = safeCount(input.answeredStations, total);
  const timedOut = safeCount(input.timedOutStations, total);
  const characterNotes = safeCount(input.characterNotes, total);
  const groupNotes = safeCount(input.groupNotes, total);
  const importanceNotes = safeCount(input.importanceNotes ?? 0, total);
  const saved = safeCount(input.savedObservations, total);

  const idThreshold = Math.min(lab.idThreshold, total);
  const notesThreshold = Math.min(lab.notesThreshold, total);
  const needsImportance = lab.fields.some((field) => field.validatorKey === 'importance');

  const identifyDone = correct >= idThreshold;
  const charactersDone = characterNotes >= notesThreshold;
  const groupDone = needsImportance
    ? groupNotes >= notesThreshold && importanceNotes >= notesThreshold
    : groupNotes >= notesThreshold;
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
    'practice-spotter-group': notesCheckpointFeedback(
      lab,
      groupDone,
      groupNotes,
      importanceNotes,
      notesThreshold,
    ),
    'practice-spotter-time':
      timeDone
        ? 'All stations cleared inside the timer and the attempt is submitted.'
        : timedOut > 0
          ? timedOut + ' station' + (timedOut === 1 ? '' : 's') + ' ran out of time. Lock an answer faster next round.'
          : input.submitted !== true
            ? 'Submit the attempt to complete this checkpoint.'
            : 'Lock at least one station answer before submitting.',
  };

  const breakdown = gradeAttempt({ rubric: lab.rubric, earned, feedback });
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
