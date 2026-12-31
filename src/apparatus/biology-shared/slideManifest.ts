/**
 * Biology slide manifest (MIT License) — one typed registry for all 35 verified open-licensed
 * images: microscopy photographs in `project/assets/micrographs/` and macroscopic specimen
 * photographs in `project/assets/specimens/` (16 botany rows plus the zoology histology slides,
 * animal spotters and the ecology / biotechnology spotters).
 *
 * Every entry lazy-loads its own .webp through a per-slide dynamic import so the 35 images
 * split into separate chunks and never bloat the main bundle or the initial microscope chunk.
 * The Timed Spotter (`app-timed-spotter`) and the Virtual Microscope (`app-virtual-microscope`)
 * consume the same manifest straight from here.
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
  /** File name under `assets/micrographs/` or `assets/specimens/`. */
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

  /* -------------------- Spotters (consumed by app-timed-spotter) -------------------- */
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

  /* ---------------- zoo-03: Animal spotters (specimen photographs) ---------------- */
  slide({
    id: 'specimen-cockroach',
    labId: 'zoo-03-specimen-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'specimen-cockroach.webp',
    title: 'Cockroach — Periplaneta americana (dorsal view)',
    species: 'Periplaneta americana',
    magnification: 'Macroscopic photograph',
    usage: 'Timed spotter card: pronotum, exoskeleton, jointed legs.',
    author: 'Insects Unlocked',
    license: 'CC0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Periplaneta_americana_-_American_cockroach_(25859665686)_(cropped).jpg',
    loadImage: () => import('../../../assets/specimens/specimen-cockroach.webp'),
  }),
  slide({
    id: 'specimen-sycon',
    labId: 'zoo-03-specimen-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'specimen-sycon.webp',
    title: 'Sycon — Living Calcareous Sponge',
    species: 'Sycon ciliatum',
    magnification: 'Macroscopic photograph',
    usage: 'Timed spotter card: cup-shaped body with osculum and canal system.',
    author: 'Julien Renoult',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Sycon_ciliatum_29886028.jpg',
    loadImage: () => import('../../../assets/specimens/specimen-sycon.webp'),
  }),
  slide({
    id: 'specimen-obelia',
    labId: 'zoo-03-specimen-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'specimen-obelia.webp',
    title: 'Obelia — Preserved Hydroid Colony',
    species: 'Obelia sp.',
    magnification: 'Preserved specimen photograph',
    usage: 'Timed spotter card: branching colony with hydranths and gonangia.',
    author: 'Eric A. Lazo-Wasem',
    license: 'CC0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Obelia_(YPM_IZ_028446).jpeg',
    loadImage: () => import('../../../assets/specimens/specimen-obelia.webp'),
  }),
  slide({
    id: 'specimen-taenia',
    labId: 'zoo-03-specimen-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'specimen-taenia.webp',
    title: 'Taenia saginata — Whole Adult Tapeworm',
    species: 'Taenia saginata',
    magnification: 'Museum specimen photograph',
    usage: 'Timed spotter card: scolex and ribbon of proglottids.',
    author: 'Syced',
    license: 'CC0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Exhibits_at_Meguro_Parasitological_Museum_14.jpg',
    loadImage: () => import('../../../assets/specimens/specimen-taenia.webp'),
  }),
  slide({
    id: 'specimen-fasciola',
    labId: 'zoo-03-specimen-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'specimen-fasciola.webp',
    title: 'Fasciola hepatica — Adult Liver Flukes',
    species: 'Fasciola hepatica',
    magnification: 'Macroscopic photograph',
    usage: 'Timed spotter card: leaf-shaped adults with cephalic cone.',
    author: 'Alan R Walker',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Fasciola-hepatica-adults.jpg',
    loadImage: () => import('../../../assets/specimens/specimen-fasciola.webp'),
  }),
  slide({
    id: 'specimen-prawn',
    labId: 'zoo-03-specimen-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'specimen-prawn.webp',
    title: 'Prawn — Palaemon serratus',
    species: 'Palaemon serratus',
    magnification: 'Preserved specimen photograph',
    usage: 'Timed spotter card: rostrum, cephalothorax, appendages, tail fan.',
    author: 'Marie Hennion',
    license: 'CC BY 4.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Palaemon_serratus_(MNHN-IU-2014-23501).jpeg',
    loadImage: () => import('../../../assets/specimens/specimen-prawn.webp'),
  }),
  slide({
    id: 'specimen-starfish',
    labId: 'zoo-03-specimen-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'specimen-starfish.webp',
    title: 'Starfish — Asterias amurensis',
    species: 'Asterias amurensis',
    magnification: 'Museum specimen photograph',
    usage: 'Timed spotter card: five-ray symmetry with central disc.',
    author: 'Benjamin Healley',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Asterias_amurensis_(F_77603).jpg',
    loadImage: () => import('../../../assets/specimens/specimen-starfish.webp'),
  }),
  slide({
    id: 'specimen-ascaris',
    labId: 'zoo-03-specimen-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'specimen-ascaris.webp',
    title: 'Ascaris — Adult Roundworms',
    species: 'Ascaris lumbricoides',
    magnification: 'Macroscopic specimen photograph',
    usage: 'Timed spotter card: cylindrical body tapering at both ends, smooth cuticle.',
    author: 'Nmitei',
    license: 'CC BY-SA 4.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Ascaris_Lumbricoides_that_had_caused_intestinal_obstruction.jpg',
    loadImage: () => import('../../../assets/specimens/specimen-ascaris.webp'),
  }),

  /* ---------------- zoo-04: Histology slides (stained animal tissues) ---------------- */
  slide({
    id: 'tissue-skeletal-muscle-ts',
    labId: 'zoo-04-histology-models',
    apparatusId: 'app-virtual-microscope',
    file: 'tissue-skeletal-muscle-ts.webp',
    title: 'Skeletal Muscle — T.S.',
    species: 'Mammalian skeletal (striated) muscle',
    magnification: 'Light microscope · 200×',
    usage: 'Focus target: muscle fascicles in perimysium; striated multinucleate fibres.',
    author: BCC,
    license: 'CC0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Skeletal_Muscle_Tissue.jpg',
    loadImage: () => import('../../../assets/micrographs/tissue-skeletal-muscle-ts.webp'),
  }),
  slide({
    id: 'tissue-squamous-epithelium',
    labId: 'zoo-04-histology-models',
    apparatusId: 'app-virtual-microscope',
    file: 'tissue-squamous-epithelium.webp',
    title: 'Squamous Epithelium — Buccal Smear',
    species: 'Human buccal epithelial cells',
    magnification: 'Light microscope',
    usage: 'Flat, tile-like nucleated cells scraped from the cheek lining.',
    author: 'Bondarev.gal',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Buccal_Epithelium_Cells.jpg',
    loadImage: () => import('../../../assets/micrographs/tissue-squamous-epithelium.webp'),
  }),
  slide({
    id: 'tissue-blood-smear',
    labId: 'zoo-04-histology-models',
    apparatusId: 'app-virtual-microscope',
    file: 'tissue-blood-smear.webp',
    title: 'Human Blood Smear',
    species: 'Human blood — RBCs, WBCs, platelets',
    magnification: 'Giemsa-stained thin smear',
    usage: 'Biconcave red cells with scattered stained white cells and platelets.',
    author: 'DocImages',
    license: 'CC0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Human_Blood_Smear.png',
    loadImage: () => import('../../../assets/micrographs/tissue-blood-smear.webp'),
  }),
  slide({
    id: 'tissue-cardiac-muscle',
    labId: 'zoo-04-histology-models',
    apparatusId: 'app-virtual-microscope',
    file: 'tissue-cardiac-muscle.webp',
    title: 'Cardiac Muscle — Human',
    species: 'Human cardiac (heart) muscle',
    magnification: 'Light microscope',
    usage: 'Branching striated fibres with intercalated discs.',
    author: 'Naz Amann',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Human_cardiac_muscle.jpg',
    loadImage: () => import('../../../assets/micrographs/tissue-cardiac-muscle.webp'),
  }),
  slide({
    id: 'tissue-nerve-motor-neuron',
    labId: 'zoo-04-histology-models',
    apparatusId: 'app-virtual-microscope',
    file: 'tissue-nerve-motor-neuron.webp',
    title: 'Nerve Tissue — Motor Neuron Smear',
    species: 'Mammalian motor neurons',
    magnification: 'Light microscope',
    usage: 'Neuron cell body with dendrites and axon.',
    author: 'Naz Amann',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Mammal_neuron_motor_nerves_cells.jpg',
    loadImage: () => import('../../../assets/micrographs/tissue-nerve-motor-neuron.webp'),
  }),
  slide({
    id: 'tissue-areolar',
    labId: 'zoo-04-histology-models',
    apparatusId: 'app-virtual-microscope',
    file: 'tissue-areolar.webp',
    title: 'Areolar (Loose Connective) Tissue',
    species: 'Mammalian areolar tissue',
    magnification: 'Light microscope (small source, native 539 px)',
    usage: 'Loose matrix with scattered fibres and cells.',
    author: 'Alaa',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Loose_areolar_tissue.jpg',
    loadImage: () => import('../../../assets/micrographs/tissue-areolar.webp'),
  }),

  /* ------------- bot-05: Ecology & biotechnology spotters (new cards) ------------- */
  slide({
    id: 'spotter-cuscuta',
    labId: 'bot-05-ecology-biotech-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'spotter-cuscuta.webp',
    title: 'Cuscuta — Total Stem Parasite on Host',
    species: 'Cuscuta sp. (dodder)',
    magnification: 'Field photograph',
    usage: 'Timed spotter card: leafless yellow twiner with haustoria.',
    author: 'Salil Kumar Mukherjee',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Cuscuta_on_creeper_plant.jpg',
    loadImage: () => import('../../../assets/micrographs/spotter-cuscuta.webp'),
  }),
  slide({
    id: 'spotter-loranthus',
    labId: 'bot-05-ecology-biotech-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'spotter-loranthus.webp',
    title: 'Loranthus — Partial Stem Parasite',
    species: 'Loranthus sp. (mistletoe)',
    magnification: 'Field photograph',
    usage: 'Timed spotter card: green mistletoe with haustoria on a host branch.',
    author: 'Sridhar Rao',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Loranthus_parasitic_plant.jpg',
    loadImage: () => import('../../../assets/micrographs/spotter-loranthus.webp'),
  }),
  slide({
    id: 'spotter-orchid-velamen-ts',
    labId: 'bot-05-ecology-biotech-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'spotter-orchid-velamen-ts.webp',
    title: 'Epiphyte Orchid — Aerial Root T.S. (Velamen)',
    species: 'Orchid aerial root — T.S. showing velamen',
    magnification: 'Anatomy photograph (macro T.S.)',
    usage: 'Timed spotter card: spongy velamen around an epiphytic orchid root.',
    author: 'Oleroux1983',
    license: 'CC BY-SA 4.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Orchid_aerial_root_anatomy_showing_the_velamen.jpg',
    loadImage: () => import('../../../assets/micrographs/spotter-orchid-velamen-ts.webp'),
  }),
  slide({
    id: 'spotter-bt-cotton',
    labId: 'bot-05-ecology-biotech-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'spotter-bt-cotton.webp',
    title: 'Bt Cotton — Field Crop',
    species: 'Bt cotton (Gossypium sp.)',
    magnification: 'Field photograph',
    usage: 'Timed spotter card: transgenic cotton field carrying cry genes.',
    author: 'Bhaskaranaidu',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Cotton_crop_in_the_field.JPG',
    loadImage: () => import('../../../assets/micrographs/spotter-bt-cotton.webp'),
  }),
  slide({
    id: 'spotter-bioreactor',
    labId: 'bot-05-ecology-biotech-spotters',
    apparatusId: 'app-timed-spotter',
    file: 'spotter-bioreactor.webp',
    title: 'Bioreactor — Stirred-Tank Schematic',
    species: 'Stirred-tank bioreactor (schematic)',
    magnification: 'Diagram (rasterised SVG)',
    usage: 'Timed spotter card: sterile vessel with agitator, sparger and sensors.',
    author: 'GYassineMrabet',
    license: 'CC BY-SA 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Bioreactor_principle.svg',
    loadImage: () => import('../../../assets/micrographs/spotter-bioreactor.webp'),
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
