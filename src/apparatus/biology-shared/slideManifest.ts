/**
 * Biology slide manifest (MIT License) — one typed registry for all 16 verified open-licensed
 * micrographs in `project/assets/micrographs/`.
 *
 * Every entry lazy-loads its own .webp through a per-slide dynamic import so the 16 images
 * split into separate chunks and never bloat the main bundle or the initial microscope chunk.
 * `TASK-004B` (app-timed-spotter) consumes the same manifest straight from here.
 */
import { useEffect, useState } from 'react';

export type SlideLicense = 'CC BY-SA 3.0' | 'CC BY-SA 4.0' | 'CC BY 4.0' | 'CC0';

export type SlideApparatusId = 'app-virtual-microscope' | 'app-timed-spotter';

export interface SlideManifestEntry {
  /** Stable slug (matches the .webp file name without extension). */
  id: string;
  /** Owning catalog lab id, e.g. `bot-01-mitosis-onion-root`. */
  labId: string;
  /** Apparatus that renders this slide. */
  apparatusId: SlideApparatusId;
  /** File name under `assets/micrographs/`. */
  file: string;
  /** Human title shown in the slide picker and Slide Info popover (hidden in Exam Test). */
  title: string;
  /** Specimen / species name (hidden in Exam Test). */
  species: string;
  /** Magnification or scale note. */
  magnification: string;
  /** Short usage note for the bench picker. */
  usage: string;
  /** Photographer / institution credit. */
  author: string;
  /** Exact license short name. */
  license: SlideLicense;
  /** Clickable Creative Commons deed URL for the license. */
  licenseUrl: string;
  /** Clickable Wikimedia Commons file page URL. */
  sourceUrl: string;
  /** Decoded Wikimedia Commons file title extracted from `sourceUrl` (hidden in Exam Test). */
  wikimediaFile: string;
  /** Per-slide lazy import — never eagerly import the .webp files. */
  loadImage: () => Promise<{ default: string }>;
}

export const SLIDE_LICENSE_DEEDS: Readonly<Record<SlideLicense, string>> = {
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
};

type SlideSeed = Omit<SlideManifestEntry, 'licenseUrl' | 'wikimediaFile'>;

/** Extracts the decoded Wikimedia Commons file title from a `.../wiki/File:...` URL. */
export function decodeWikimediaFile(sourceUrl: string): string {
  const marker = '/File:';
  const index = sourceUrl.indexOf(marker);
  if (index < 0) return '';
  try {
    return decodeURIComponent(sourceUrl.slice(index + marker.length)).replace(/_/g, ' ');
  } catch {
    return sourceUrl.slice(index + marker.length).replace(/_/g, ' ');
  }
}

function slide(seed: SlideSeed): SlideManifestEntry {
  return {
    ...seed,
    licenseUrl: SLIDE_LICENSE_DEEDS[seed.license],
    wikimediaFile: decodeWikimediaFile(seed.sourceUrl),
  };
}

const BCC = 'Berkshire Community College Bioscience Image Library';
const REISCHIG = 'Doc. RNDr. Josef Reischig, CSc.';

export const SLIDE_MANIFEST: readonly SlideManifestEntry[] = [
  /* ------------------------- bot-01: Mitosis in onion root tip ------------------------- */
  slide({
    id: 'mitosis-onion-stages-overview',
    labId: 'bot-01-mitosis-onion-root',
    apparatusId: 'app-virtual-microscope',
    file: 'mitosis-onion-stages-overview.webp',
    title: 'Mitosis Stages Overview — Onion Root Tip',
    species: 'Allium cepa (onion)',
    magnification: 'Light microscope · 50 µm scale bar',
    usage: 'Hero slide: prophase, metaphase, anaphase and interphase cells together.',
    author: REISCHIG,
    license: 'CC BY-SA 3.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Mitosis_(261_13)_Pressed;_root_meristem_of_onion_(cells_in_prophase,_metaphase,_anaphase,_telophase).jpg',
    loadImage: () => import('../../../assets/micrographs/mitosis-onion-stages-overview.webp'),
  }),
  slide({
    id: 'mitosis-onion-metaphase',
    labId: 'bot-01-mitosis-onion-root',
    apparatusId: 'app-virtual-microscope',
    file: 'mitosis-onion-metaphase.webp',
    title: 'Metaphase Plate — Onion Root Tip',
    species: 'Allium cepa (onion)',
    magnification: 'High magnification',
    usage: 'Focus target: condensed chromosomes aligned along the equator.',
    author: REISCHIG,
    license: 'CC BY-SA 3.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Metaphase_(261_04)_Pressed;_meristem_of_root;_onion.jpg',
    loadImage: () => import('../../../assets/micrographs/mitosis-onion-metaphase.webp'),
  }),
  slide({
    id: 'mitosis-onion-root-tip-ls',
    labId: 'bot-01-mitosis-onion-root',
    apparatusId: 'app-virtual-microscope',
    file: 'mitosis-onion-root-tip-ls.webp',
    title: 'Onion Root Tip — Longitudinal Section',
    species: 'Allium cepa (onion)',
    magnification: 'Longitudinal section',
    usage: 'Meristematic zone just behind the root cap.',
    author: 'Norbert Nagel',
    license: 'CC BY-SA 4.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Mitosis_in_a_longitudinal_section_of_an_onion_root_tip_(Allium_cepa).jpg',
    loadImage: () => import('../../../assets/micrographs/mitosis-onion-root-tip-ls.webp'),
  }),
  slide({
    id: 'mitosis-onion-telophase',
    labId: 'bot-01-mitosis-onion-root',
    apparatusId: 'app-virtual-microscope',
    file: 'mitosis-onion-telophase.webp',
    title: 'Telophase & Cell Plate — Onion Root Tip',
    species: 'Allium cepa (onion)',
    magnification: '100× oil-immersion objective',
    usage: 'Close-up: daughter nuclei re-forming and cell plate forming.',
    author: 'Dr. phil.nat Thomas Geier',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Allium-Mitose10-DM100x_BL28.jpg',
    loadImage: () => import('../../../assets/micrographs/mitosis-onion-telophase.webp'),
  }),

  /* ------------------ bot-02: Dicot & monocot stem and root anatomy ------------------ */
  slide({
    id: 'dicot-stem-helianthus-ts',
    labId: 'bot-02-dicot-monocot-anatomy',
    apparatusId: 'app-virtual-microscope',
    file: 'dicot-stem-helianthus-ts.webp',
    title: 'Herbaceous Dicot Stem T.S. — Helianthus',
    species: 'Helianthus sp. (sunflower)',
    magnification: 'Low power ground plan',
    usage: 'Ground plan: open collateral vascular bundles in a ring with cambium.',
    author: BCC,
    license: 'CC0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Herbaceous_Dicot_Stem_Young_Helianthus_(34731656652).jpg',
    loadImage: () => import('../../../assets/micrographs/dicot-stem-helianthus-ts.webp'),
  }),
  slide({
    id: 'monocot-stem-zea-ts',
    labId: 'bot-02-dicot-monocot-anatomy',
    apparatusId: 'app-virtual-microscope',
    file: 'monocot-stem-zea-ts.webp',
    title: 'Monocot Stem T.S. — Zea mays',
    species: 'Zea mays (maize)',
    magnification: 'Low power ground plan',
    usage: 'Ground plan: closed vascular bundles scattered in ground tissue.',
    author: BCC,
    license: 'CC0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Monocot_Stem_Zea_(34877702935).jpg',
    loadImage: () => import('../../../assets/micrographs/monocot-stem-zea-ts.webp'),
  }),
  slide({
    id: 'monocot-stem-vascular-bundle',
    labId: 'bot-02-dicot-monocot-anatomy',
    apparatusId: 'app-virtual-microscope',
    file: 'monocot-stem-vascular-bundle.webp',
    title: 'Monocot Vascular Bundle — Enlarged Portion',
    species: 'Zea mays (maize)',
    magnification: 'Enlarged portion',
    usage: 'Enlarged view: a single closed monocot vascular bundle in detail.',
    author: BCC,
    license: 'CC0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Monocot_Stem_Vascular_Bundle_in_Zea_(35716061792).jpg',
    loadImage: () => import('../../../assets/micrographs/monocot-stem-vascular-bundle.webp'),
  }),
  slide({
    id: 'dicot-root-ranunculus-ts',
    labId: 'bot-02-dicot-monocot-anatomy',
    apparatusId: 'app-virtual-microscope',
    file: 'dicot-root-ranunculus-ts.webp',
    title: 'Dicot Root T.S. — Ranunculus',
    species: 'Ranunculus sp. (buttercup)',
    magnification: 'Mature root · radial vascular cylinder',
    usage: 'Radial, exarch xylem arches (usually tetrarch) with a small pith.',
    author: BCC,
    license: 'CC0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Herbaceous_Dicot_Root_Mature_Ranunculus_(35613584240).jpg',
    loadImage: () => import('../../../assets/micrographs/dicot-root-ranunculus-ts.webp'),
  }),
  slide({
    id: 'monocot-root-zea-ts',
    labId: 'bot-02-dicot-monocot-anatomy',
    apparatusId: 'app-virtual-microscope',
    file: 'monocot-root-zea-ts.webp',
    title: 'Monocot Root T.S. — Zea mays',
    species: 'Zea mays (maize)',
    magnification: 'Prop root · polyarch vascular cylinder',
    usage: 'Polyarch radial bundles with a large central pith.',
    author: BCC,
    license: 'CC0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Monocot_Root_Zea_Prop_Root_(36008663116).jpg',
    loadImage: () => import('../../../assets/micrographs/monocot-root-zea-ts.webp'),
  }),

  /* ----------------------------- bot-03: C.S. of anther ----------------------------- */
  slide({
    id: 'anther-cs-lilium-40x',
    labId: 'bot-03-cs-anther',
    apparatusId: 'app-virtual-microscope',
    file: 'anther-cs-lilium-40x.webp',
    title: 'C.S. of Young Anther — Lilium (40×)',
    species: 'Lilium sp. (lily)',
    magnification: '40× objective',
    usage: 'Bilobed, tetrasporangiate anther: wall layers and microsporangia.',
    author: 'John Alan Elson',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:LilliumAnthercs40x1.jpg',
    loadImage: () => import('../../../assets/micrographs/anther-cs-lilium-40x.webp'),
  }),

  /* -------------------- Spotters (consumed by TASK-004B app-timed-spotter) -------------------- */
  slide({
    id: 'spotter-oscillatoria',
    labId: 'bot-04-plant-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'spotter-oscillatoria.webp',
    title: 'Oscillatoria — Filament',
    species: 'Oscillatoria sp.',
    magnification: 'Light microscope',
    usage: 'Timed spotter card: unbranched filament with trichomes.',
    author: 'Nbnidhi',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Oscillatoria_under_a_microscope.jpg',
    loadImage: () => import('../../../assets/micrographs/spotter-oscillatoria.webp'),
  }),
  slide({
    id: 'spotter-rhizopus',
    labId: 'bot-04-plant-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'spotter-rhizopus.webp',
    title: 'Rhizopus — Sporangium & Sporangiophore',
    species: 'Rhizopus sp.',
    magnification: '400×',
    usage: 'Timed spotter card: sporangium on an aerial sporangiophore.',
    author: 'Arpitoon',
    license: 'CC0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Sporangium_and_sporangiophore_of_Rhizopus_%E2%80%93_400x.jpg',
    loadImage: () => import('../../../assets/micrographs/spotter-rhizopus.webp'),
  }),
  slide({
    id: 'spotter-spirogyra',
    labId: 'bot-04-plant-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'spotter-spirogyra.webp',
    title: 'Spirogyra — Spiral Chloroplast Filament',
    species: 'Spirogyra sp.',
    magnification: 'Light microscope',
    usage: 'Timed spotter card: filament with spiral ribbon-like chloroplast.',
    author: 'Wiedehopf20',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:The_freshwater_alga_Spirogyra.jpg',
    loadImage: () => import('../../../assets/micrographs/spotter-spirogyra.webp'),
  }),
  slide({
    id: 'spotter-agaricus',
    labId: 'bot-04-plant-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'spotter-agaricus.webp',
    title: 'Agaricus — Fruiting Body',
    species: 'Agaricus campestris',
    magnification: 'Macroscopic',
    usage: 'Timed spotter card: cap, gills, stipe and annulus.',
    author: 'Accuruss',
    license: 'CC BY-SA 4.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Agaricus_campestris_IMG_20200907_132426.jpg',
    loadImage: () => import('../../../assets/micrographs/spotter-agaricus.webp'),
  }),
  slide({
    id: 'spotter-lichen-parmelia',
    labId: 'bot-05-ecology-biotech-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'spotter-lichen-parmelia.webp',
    title: 'Foliose Lichen — Parmelia',
    species: 'Parmelia barrenoae',
    magnification: 'Macroscopic',
    usage: 'Timed spotter card: leaf-like thallus of a foliose lichen.',
    author: 'Jason Hollinger',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Parmelia_barrenoae_94062.jpg',
    loadImage: () => import('../../../assets/micrographs/spotter-lichen-parmelia.webp'),
  }),
  slide({
    id: 'spotter-pinus-cones',
    labId: 'bot-04-plant-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'spotter-pinus-cones.webp',
    title: 'Pinus — Male & Female Cones',
    species: 'Pinus sp.',
    magnification: 'Macroscopic',
    usage: 'Timed spotter card: male cone (microstrobilus) and female cone.',
    author: 'Menchi (talk · contribs)',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Pine_cones,_male_and_female.jpg',
    loadImage: () => import('../../../assets/micrographs/spotter-pinus-cones.webp'),
  }),
];

const SLIDES_BY_ID: ReadonlyMap<string, SlideManifestEntry> = new Map(
  SLIDE_MANIFEST.map((entry) => [entry.id, entry]),
);

/** Looks up one slide by its stable id (returns undefined for unknown ids). */
export function getSlideById(id: string | null | undefined): SlideManifestEntry | undefined {
  return id ? SLIDES_BY_ID.get(id) : undefined;
}

/** All slides belonging to one catalog lab, in manifest order. */
export function getSlidesForLab(labId: string): SlideManifestEntry[] {
  return SLIDE_MANIFEST.filter((entry) => entry.labId === labId);
}

/** All slides rendered by one apparatus (microscope or spotter), in manifest order. */
export function getSlidesForApparatus(apparatusId: SlideApparatusId): SlideManifestEntry[] {
  return SLIDE_MANIFEST.filter((entry) => entry.apparatusId === apparatusId);
}

export interface SlideImageState {
  /** Id of the slide the state describes. */
  id: string;
  /** Resolved bundled URL, or null while loading / on error. */
  url: string | null;
  /** True when the lazy import failed (e.g. offline chunk missing). */
  error: boolean;
}

/**
 * Cancellation-safe lazy image loader for one slide. Never imports a .webp eagerly and never
 * sets state synchronously inside the effect: only the async import resolution updates state.
 */
export function useSlideImage(entry: SlideManifestEntry | null | undefined): SlideImageState {
  const id = entry?.id ?? '';
  const [state, setState] = useState<SlideImageState>({ id: '', url: null, error: false });

  useEffect(() => {
    if (!entry) return;
    let cancelled = false;
    entry.loadImage().then(
      (mod) => {
        if (!cancelled) setState({ id: entry.id, url: mod.default, error: false });
      },
      () => {
        if (!cancelled) setState({ id: entry.id, url: null, error: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [entry]);

  if (state.id === id) return state;
  return { id, url: null, error: false };
}
