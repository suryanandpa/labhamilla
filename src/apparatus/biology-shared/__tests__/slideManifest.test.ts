import { describe, expect, it } from 'vitest';
import {
  SLIDE_LICENSE_DEEDS,
  SLIDE_MANIFEST,
  decodeWikimediaFile,
  getSlideById,
  getSlidesForApparatus,
  getSlidesForLab,
  type SlideLicense,
  type SlideManifestEntry,
} from '@/apparatus/biology-shared';

const MALAYALAM = /[\u0D00-\u0D7F]/;
const LICENSES: readonly SlideLicense[] = ['CC BY-SA 3.0', 'CC BY-SA 4.0', 'CC BY 4.0', 'CC0'];

/** Raw source of the biology-shared manifest module. */
const RAW = import.meta.glob('../slideManifest.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as unknown as Record<string, string>;
const MANIFEST_SOURCE = Object.values(RAW)[0] ?? '';

const ZOO_03_IDS = [
  'specimen-cockroach',
  'specimen-sycon',
  'specimen-obelia',
  'specimen-taenia',
  'specimen-fasciola',
  'specimen-prawn',
  'specimen-starfish',
  'specimen-ascaris',
];
const ZOO_04_IDS = [
  'tissue-skeletal-muscle-ts',
  'tissue-squamous-epithelium',
  'tissue-blood-smear',
  'tissue-cardiac-muscle',
  'tissue-nerve-motor-neuron',
  'tissue-areolar',
];
const BOT_05_NEW_IDS = [
  'spotter-cuscuta',
  'spotter-loranthus',
  'spotter-orchid-velamen-ts',
  'spotter-bt-cotton',
  'spotter-bioreactor',
];

/** Pre-task 16 rows: field-wise snapshot of the botany slides shipped before this task. */
const PRE_TASK_16 = [
  'mitosis-onion-stages-overview | bot-01-mitosis-onion-root | app-virtual-microscope | mitosis-onion-stages-overview.webp | Mitosis Stages Overview — Onion Root Tip | Allium cepa (onion) | Light microscope · 50 µm scale bar | Hero slide: prophase, metaphase, anaphase and interphase cells together. | Doc. RNDr. Josef Reischig, CSc. | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Mitosis_(261_13)_Pressed;_root_meristem_of_onion_(cells_in_prophase,_metaphase,_anaphase,_telophase).jpg',
  'mitosis-onion-metaphase | bot-01-mitosis-onion-root | app-virtual-microscope | mitosis-onion-metaphase.webp | Metaphase Plate — Onion Root Tip | Allium cepa (onion) | High magnification | Focus target: condensed chromosomes aligned along the equator. | Doc. RNDr. Josef Reischig, CSc. | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Metaphase_(261_04)_Pressed;_meristem_of_root;_onion.jpg',
  'mitosis-onion-root-tip-ls | bot-01-mitosis-onion-root | app-virtual-microscope | mitosis-onion-root-tip-ls.webp | Onion Root Tip — Longitudinal Section | Allium cepa (onion) | Longitudinal section | Meristematic zone just behind the root cap. | Norbert Nagel | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Mitosis_in_a_longitudinal_section_of_an_onion_root_tip_(Allium_cepa).jpg',
  'mitosis-onion-telophase | bot-01-mitosis-onion-root | app-virtual-microscope | mitosis-onion-telophase.webp | Telophase & Cell Plate — Onion Root Tip | Allium cepa (onion) | 100× oil-immersion objective | Close-up: daughter nuclei re-forming and cell plate forming. | Dr. phil.nat Thomas Geier | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Allium-Mitose10-DM100x_BL28.jpg',
  'dicot-stem-helianthus-ts | bot-02-dicot-monocot-anatomy | app-virtual-microscope | dicot-stem-helianthus-ts.webp | Herbaceous Dicot Stem T.S. — Helianthus | Helianthus sp. (sunflower) | Low power ground plan | Ground plan: open collateral vascular bundles in a ring with cambium. | Berkshire Community College Bioscience Image Library | CC0 | https://commons.wikimedia.org/wiki/File:Herbaceous_Dicot_Stem_Young_Helianthus_(34731656652).jpg',
  'monocot-stem-zea-ts | bot-02-dicot-monocot-anatomy | app-virtual-microscope | monocot-stem-zea-ts.webp | Monocot Stem T.S. — Zea mays | Zea mays (maize) | Low power ground plan | Ground plan: closed vascular bundles scattered in ground tissue. | Berkshire Community College Bioscience Image Library | CC0 | https://commons.wikimedia.org/wiki/File:Monocot_Stem_Zea_(34877702935).jpg',
  'monocot-stem-vascular-bundle | bot-02-dicot-monocot-anatomy | app-virtual-microscope | monocot-stem-vascular-bundle.webp | Monocot Vascular Bundle — Enlarged Portion | Zea mays (maize) | Enlarged portion | Enlarged view: a single closed monocot vascular bundle in detail. | Berkshire Community College Bioscience Image Library | CC0 | https://commons.wikimedia.org/wiki/File:Monocot_Stem_Vascular_Bundle_in_Zea_(35716061792).jpg',
  'dicot-root-ranunculus-ts | bot-02-dicot-monocot-anatomy | app-virtual-microscope | dicot-root-ranunculus-ts.webp | Dicot Root T.S. — Ranunculus | Ranunculus sp. (buttercup) | Mature root · radial vascular cylinder | Radial, exarch xylem arches (usually tetrarch) with a small pith. | Berkshire Community College Bioscience Image Library | CC0 | https://commons.wikimedia.org/wiki/File:Herbaceous_Dicot_Root_Mature_Ranunculus_(35613584240).jpg',
  'monocot-root-zea-ts | bot-02-dicot-monocot-anatomy | app-virtual-microscope | monocot-root-zea-ts.webp | Monocot Root T.S. — Zea mays | Zea mays (maize) | Prop root · polyarch vascular cylinder | Polyarch radial bundles with a large central pith. | Berkshire Community College Bioscience Image Library | CC0 | https://commons.wikimedia.org/wiki/File:Monocot_Root_Zea_Prop_Root_(36008663116).jpg',
  'anther-cs-lilium-40x | bot-03-cs-anther | app-virtual-microscope | anther-cs-lilium-40x.webp | C.S. of Young Anther — Lilium (40×) | Lilium sp. (lily) | 40× objective | Bilobed, tetrasporangiate anther: wall layers and microsporangia. | John Alan Elson | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:LilliumAnthercs40x1.jpg',
  'spotter-oscillatoria | bot-04-plant-spotters | app-timed-spotter | spotter-oscillatoria.webp | Oscillatoria — Filament | Oscillatoria sp. | Light microscope | Timed spotter card: unbranched filament with trichomes. | Nbnidhi | CC BY 4.0 | https://commons.wikimedia.org/wiki/File:Oscillatoria_under_a_microscope.jpg',
  'spotter-rhizopus | bot-04-plant-spotters | app-timed-spotter | spotter-rhizopus.webp | Rhizopus — Sporangium & Sporangiophore | Rhizopus sp. | 400× | Timed spotter card: sporangium on an aerial sporangiophore. | Arpitoon | CC0 | https://commons.wikimedia.org/wiki/File:Sporangium_and_sporangiophore_of_Rhizopus_%E2%80%93_400x.jpg',
  'spotter-spirogyra | bot-04-plant-spotters | app-timed-spotter | spotter-spirogyra.webp | Spirogyra — Spiral Chloroplast Filament | Spirogyra sp. | Light microscope | Timed spotter card: filament with spiral ribbon-like chloroplast. | Wiedehopf20 | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:The_freshwater_alga_Spirogyra.jpg',
  'spotter-agaricus | bot-04-plant-spotters | app-timed-spotter | spotter-agaricus.webp | Agaricus — Fruiting Body | Agaricus campestris | Macroscopic | Timed spotter card: cap, gills, stipe and annulus. | Accuruss | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Agaricus_campestris_IMG_20200907_132426.jpg',
  'spotter-lichen-parmelia | bot-05-ecology-biotech-spotters | app-timed-spotter | spotter-lichen-parmelia.webp | Foliose Lichen — Parmelia | Parmelia barrenoae | Macroscopic | Timed spotter card: leaf-like thallus of a foliose lichen. | Jason Hollinger | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Parmelia_barrenoae_94062.jpg',
  'spotter-pinus-cones | bot-04-plant-spotters | app-timed-spotter | spotter-pinus-cones.webp | Pinus — Male & Female Cones | Pinus sp. | Macroscopic | Timed spotter card: male cone (microstrobilus) and female cone. | Menchi (talk · contribs) | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Pine_cones,_male_and_female.jpg',
];

function signatureOf(entry: SlideManifestEntry): string {
  return [
    entry.id,
    entry.labId,
    entry.apparatusId,
    entry.file,
    entry.title,
    entry.species,
    entry.magnification,
    entry.usage,
    entry.author,
    entry.license,
    entry.sourceUrl,
  ].join(' | ');
}

describe('biology-shared slide manifest completeness (35 rows)', () => {
  it('scopes 35 unique rows across apparatus and labs', () => {
    expect(SLIDE_MANIFEST).toHaveLength(35);
    expect(new Set(SLIDE_MANIFEST.map((entry) => entry.id)).size).toBe(35);
    expect(new Set(SLIDE_MANIFEST.map((entry) => entry.file)).size).toBe(35);

    expect(getSlidesForApparatus('app-virtual-microscope')).toHaveLength(16);
    expect(getSlidesForApparatus('app-timed-spotter')).toHaveLength(19);

    expect(getSlidesForLab('bot-01-mitosis-onion-root')).toHaveLength(4);
    expect(getSlidesForLab('bot-02-dicot-monocot-anatomy')).toHaveLength(5);
    expect(getSlidesForLab('bot-03-cs-anther')).toHaveLength(1);
    expect(getSlidesForLab('bot-04-plant-spotters')).toHaveLength(5);
    expect(getSlidesForLab('zoo-03-specimen-spotters')).toHaveLength(8);
    expect(getSlidesForLab('zoo-04-histology-models')).toHaveLength(6);
    expect(getSlidesForLab('bot-05-ecology-biotech-spotters')).toHaveLength(6);
    expect(getSlidesForLab('no-such-lab')).toHaveLength(0);
  });

  it('gives every row complete, honest licence and source metadata', () => {
    for (const entry of SLIDE_MANIFEST) {
      expect(entry.id, entry.id).toMatch(/^[a-z0-9-]+$/);
      expect(entry.file, entry.id).toBe(entry.id + '.webp');
      expect(LICENSES, entry.id).toContain(entry.license);
      expect(entry.licenseUrl, entry.id).toBe(SLIDE_LICENSE_DEEDS[entry.license]);
      expect(entry.licenseUrl.startsWith('https://creativecommons.org/'), entry.id).toBe(true);
      expect(entry.sourceUrl.startsWith('https://commons.wikimedia.org/wiki/File:'), entry.id).toBe(
        true,
      );
      expect(entry.wikimediaFile.length, entry.id).toBeGreaterThan(3);
      expect(entry.wikimediaFile, entry.id).toBe(decodeWikimediaFile(entry.sourceUrl));
      expect(entry.author.trim().length, entry.id).toBeGreaterThan(2);
      expect(entry.author.toLowerCase(), entry.id).not.toContain('unknown');
      expect(entry.title.length, entry.id).toBeGreaterThan(3);
      expect(entry.species.length, entry.id).toBeGreaterThan(2);
      expect(entry.magnification.length, entry.id).toBeGreaterThan(3);
      expect(entry.usage.length, entry.id).toBeGreaterThan(10);
      expect(typeof entry.loadImage, entry.id).toBe('function');
      expect(
        entry.apparatusId === 'app-virtual-microscope' || entry.apparatusId === 'app-timed-spotter',
        entry.id,
      ).toBe(true);
      expect(getSlideById(entry.id)).toBe(entry);
    }
  });

  it('routes zoo-03 rows to assets/specimens and every other row to assets/micrographs', () => {
    expect(MANIFEST_SOURCE.length).toBeGreaterThan(1000);
    const lazyImports =
      MANIFEST_SOURCE.match(/loadImage:\s*\(\)\s*=>\s*import\('\.[^']+\.webp'\)/g) ?? [];
    expect(lazyImports).toHaveLength(35);
    expect(MANIFEST_SOURCE).not.toMatch(/^\s*import\s+[^;]*\.webp/m);
    expect(MANIFEST_SOURCE).not.toMatch(/import\s+\w+\s+from\s+'[^']*\.webp'/);

    for (const entry of SLIDE_MANIFEST) {
      const folder = entry.labId === 'zoo-03-specimen-spotters' ? 'specimens' : 'micrographs';
      expect(
        MANIFEST_SOURCE.includes(
          "import('../../../assets/" + folder + '/' + entry.file + "')",
        ),
        entry.id,
      ).toBe(true);
    }
    for (const id of ZOO_03_IDS) {
      const entry = getSlideById(id);
      expect(entry?.labId).toBe('zoo-03-specimen-spotters');
      expect(entry?.apparatusId).toBe('app-timed-spotter');
    }
    for (const id of ZOO_04_IDS) {
      const entry = getSlideById(id);
      expect(entry?.labId).toBe('zoo-04-histology-models');
      expect(entry?.apparatusId).toBe('app-virtual-microscope');
    }
    for (const id of BOT_05_NEW_IDS) {
      const entry = getSlideById(id);
      expect(entry?.labId).toBe('bot-05-ecology-biotech-spotters');
      expect(entry?.apparatusId).toBe('app-timed-spotter');
    }
  });

  it('keeps the existing 16 rows byte-identical, appends the 19 new rows and stays hygienic', () => {
    expect(SLIDE_MANIFEST.slice(0, 16).map(signatureOf)).toEqual(PRE_TASK_16);
    expect(SLIDE_MANIFEST.slice(16).map((entry) => entry.id)).toEqual([
      ...ZOO_03_IDS,
      ...ZOO_04_IDS,
      ...BOT_05_NEW_IDS,
    ]);

    expect(MALAYALAM.test(MANIFEST_SOURCE)).toBe(false);
    expect(MALAYALAM.test(JSON.stringify(SLIDE_MANIFEST))).toBe(false);
    expect(MANIFEST_SOURCE).not.toMatch(/<img[^>]+src=["']https?:/i);
    expect(MANIFEST_SOURCE).not.toMatch(/src=\{?["']https?:/i);
    expect(MANIFEST_SOURCE.includes('Math.' + 'random(')).toBe(false);
  });
});
