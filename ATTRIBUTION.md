# Attribution & Third-Party Licenses

Labhamilla follows a dual-license model:
- **Source code (`src/` and tooling):** MIT License — see [LICENSE](./LICENSE)
- **Educational content (`data/syllabus/`, `docs/`, original diagrams, viva banks):** CC BY-SA 4.0 — see [LICENSE-CONTENT](./LICENSE-CONTENT)

Every external library, font, icon pack, SVG, micrograph, or 3D model bundled in or copied into `project/` is recorded below.

## Software Dependencies (Runtime — Shipped in App Bundle)

| Package | Version | License | Source | Usage | Verified Date |
| --- | --- | --- | --- | --- | --- |
| `react` | 19.3.1 | MIT | npm | UI library | 2026-12-29 |
| `react-dom` | 19.3.1 | MIT | npm | DOM renderer | 2026-12-29 |
| `react-router-dom` | 7.18.8 | MIT | npm | Client-side HashRouter | 2026-12-29 |
| `lucide-react` | 1.96.0 | ISC | npm | Stroke UI icon set | 2026-12-29 |
| `@vercel/analytics` | 2.0.1 | MIT | npm | First-party Vercel Web Analytics pageview tracking | 2027-01-02 |

*(Earlier foundation builds removed `i18next`, `react-i18next`, `@fontsource/inter`, `@fontsource/noto-sans-malayalam` and `@fontsource/ibm-plex-sans`; the app ships English + Latin-script Manglish only.)*

## Build & Development Tooling (Not Shipped in App Bundle)

| Package | Version | License | Usage | Verified Date |
| --- | --- | --- | --- | --- |
| `vite`, `@vitejs/plugin-react`, `vite-plugin-pwa` | 7.3.8 / 5.2.0 / 2.0.0 | MIT | Bundling & Workbox offline PWA | 2026-12-29 |
| `tailwindcss`, `@tailwindcss/vite` | 4.3.5 | MIT | Utility CSS styling | 2026-12-29 |
| `typescript` | 5.9.3 | Apache-2.0 | Type checking & compilation | 2026-12-29 |
| `eslint`, `@eslint/js`, `eslint-plugin-react-hooks`, `typescript-eslint`, `globals` | 10.17.0 / 10.0.1 / 7.1.1 / 8.79.0 / 17.15.1 | MIT | Static linting | 2026-12-29 |
| `vitest` | 5.1.2 | MIT | Unit testing (`npm run test`) | 2026-12-30 |
| `@types/node`, `@types/react`, `@types/react-dom` | 24.19.5 / 19.3.4 / 19.3.0 | MIT | Type definitions | 2026-12-29 |

*(Note: Build-time transitive packages include `lightningcss` under MPL-2.0, `caniuse-lite` under CC-BY-4.0, and `glob`/`minimatch` family tools under BlueOak-1.0.0. None are shipped in the production web bundle, and no GPL/AGPL/LGPL or non-commercial dependencies exist anywhere in `package-lock.json`.)*

## Fonts (Self-Hosted Offline via Fontsource)

| Font Family | Package | Version | License | Usage | Verified Date |
| --- | --- | --- | --- | --- | --- |
| Fredoka | `@fontsource/fredoka` | 6.0.0 | OFL-1.1 | Rounded comic display headings & buttons (`latin` 600, 700) | 2026-12-30 |
| Nunito | `@fontsource/nunito` | 6.0.1 | OFL-1.1 | Body & coach copy (`latin` 500–800) | 2026-12-30 |
| JetBrains Mono | `@fontsource/jetbrains-mono` | 6.0.1 | OFL-1.1 | Instrument scales, timers & tabular columns (`latin` 400, 500, 700) | 2026-12-30 |

## Visual & Audio Assets (Original & Verified Open-Licensed)

### Original Assets

| Asset Path | Title | Author / Source | License | Verified Date |
| --- | --- | --- | --- | --- |
| `public/favicon.svg`, `public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png`, `public/apple-touch-icon.png` | Labhamilla warm cartoon flask icons | Original mark generated locally | MIT | 2026-12-30 |
| `src/components/mascot/LabBuddy.tsx` | Lab Buddy inline SVG mascot | Original procedural 2D vector puppet | MIT / CC BY-SA 4.0 | 2026-12-30 |
| `src/utils/sfx.ts` | Procedural Web Audio comic SFX | Synthesized locally (0 KB downloaded audio) | MIT | 2026-12-30 |

### Micrographs (`assets/micrographs/`)

| Asset Path | Title | Author | License | License Deed | Source URL | Verified Date |
| --- | --- | --- | --- | --- | --- | --- |
| `assets/micrographs/mitosis-onion-stages-overview.webp` | Onion root tip mitosis stages | Doc. RNDr. Josef Reischig, CSc. | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0/ | https://commons.wikimedia.org/wiki/File:Mitosis_(261_13)_Pressed;_root_meristem_of_onion_(cells_in_prophase,_metaphase,_anaphase,_telophase).jpg | 2026-12-30 |
| `assets/micrographs/mitosis-onion-metaphase.webp` | Onion root tip metaphase | Doc. RNDr. Josef Reischig, CSc. | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0/ | https://commons.wikimedia.org/wiki/File:Metaphase_(261_04)_Pressed;_meristem_of_root;_onion.jpg | 2026-12-30 |
| `assets/micrographs/mitosis-onion-root-tip-ls.webp` | Onion root tip L.S. mitosis | Norbert Nagel | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0/ | https://commons.wikimedia.org/wiki/File:Mitosis_in_a_longitudinal_section_of_an_onion_root_tip_(Allium_cepa).jpg | 2026-12-30 |
| `assets/micrographs/mitosis-onion-telophase.webp` | Onion root tip telophase | Dr. phil.nat Thomas Geier | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0/ | https://commons.wikimedia.org/wiki/File:Allium-Mitose10-DM100x_BL28.jpg | 2026-12-30 |
| `assets/micrographs/dicot-stem-helianthus-ts.webp` | Young *Helianthus* dicot stem T.S. | Berkshire Community College Bioscience Image Library | CC0 | https://creativecommons.org/publicdomain/zero/1.0/ | https://commons.wikimedia.org/wiki/File:Herbaceous_Dicot_Stem_Young_Helianthus_(34731656652).jpg | 2026-12-30 |
| `assets/micrographs/monocot-stem-zea-ts.webp` | *Zea* monocot stem T.S. | Berkshire Community College Bioscience Image Library | CC0 | https://creativecommons.org/publicdomain/zero/1.0/ | https://commons.wikimedia.org/wiki/File:Monocot_Stem_Zea_(34877702935).jpg | 2026-12-30 |
| `assets/micrographs/monocot-stem-vascular-bundle.webp` | *Zea* monocot vascular bundle | Berkshire Community College Bioscience Image Library | CC0 | https://creativecommons.org/publicdomain/zero/1.0/ | https://commons.wikimedia.org/wiki/File:Monocot_Stem_Vascular_Bundle_in_Zea_(35716061792).jpg | 2026-12-30 |
| `assets/micrographs/dicot-root-ranunculus-ts.webp` | Mature *Ranunculus* dicot root T.S. | Berkshire Community College Bioscience Image Library | CC0 | https://creativecommons.org/publicdomain/zero/1.0/ | https://commons.wikimedia.org/wiki/File:Herbaceous_Dicot_Root_Mature_Ranunculus_(35613584240).jpg | 2026-12-30 |
| `assets/micrographs/monocot-root-zea-ts.webp` | *Zea* monocot prop root T.S. | Berkshire Community College Bioscience Image Library | CC0 | https://creativecommons.org/publicdomain/zero/1.0/ | https://commons.wikimedia.org/wiki/File:Monocot_Root_Zea_Prop_Root_(36008663116).jpg | 2026-12-30 |
| `assets/micrographs/anther-cs-lilium-40x.webp` | *Lilium* anther C.S. (40×) | John Alan Elson | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0/ | https://commons.wikimedia.org/wiki/File:LilliumAnthercs40x1.jpg | 2026-12-30 |
| `assets/micrographs/spotter-oscillatoria.webp` | *Oscillatoria* micrograph | Nbnidhi | CC BY 4.0 | https://creativecommons.org/licenses/by/4.0/ | https://commons.wikimedia.org/wiki/File:Oscillatoria_under_a_microscope.jpg | 2026-12-30 |
| `assets/micrographs/spotter-rhizopus.webp` | *Rhizopus* sporangium (400×) | Arpitoon | CC0 | https://creativecommons.org/publicdomain/zero/1.0/ | https://commons.wikimedia.org/wiki/File:Sporangium_and_sporangiophore_of_Rhizopus_%E2%80%93_400x.jpg | 2026-12-30 |
| `assets/micrographs/spotter-spirogyra.webp` | *Spirogyra* micrograph | Wiedehopf20 | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0/ | https://commons.wikimedia.org/wiki/File:The_freshwater_alga_Spirogyra.jpg | 2026-12-30 |
| `assets/micrographs/spotter-agaricus.webp` | *Agaricus campestris* | Accuruss | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0/ | https://commons.wikimedia.org/wiki/File:Agaricus_campestris_IMG_20200907_132426.jpg | 2026-12-30 |
| `assets/micrographs/spotter-lichen-parmelia.webp` | Foliose lichen (*Parmelia*) | Jason Hollinger | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0/ | https://commons.wikimedia.org/wiki/File:Parmelia_barrenoae_94062.jpg | 2026-12-30 |
| `assets/micrographs/spotter-pinus-cones.webp` | *Pinus* male & female cones | Menchi | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0/ | https://commons.wikimedia.org/wiki/File:Pine_cones,_male_and_female.jpg | 2026-12-30 |
| `assets/micrographs/tissue-skeletal-muscle-ts.webp` | Skeletal muscle T.S. (200×) | Berkshire Community College Bioscience Image Library | CC0 | https://creativecommons.org/publicdomain/zero/1.0/ | https://commons.wikimedia.org/wiki/File:Skeletal_Muscle_Tissue.jpg | 2026-12-31 |
| `assets/micrographs/tissue-squamous-epithelium.webp` | Squamous epithelium (buccal smear) | Bondarev.gal | CC BY 4.0 | https://creativecommons.org/licenses/by/4.0/ | https://commons.wikimedia.org/wiki/File:Buccal_Epithelium_Cells.jpg | 2026-12-31 |
| `assets/micrographs/tissue-blood-smear.webp` | Human blood smear (Giemsa) | DocImages | CC0 | https://creativecommons.org/publicdomain/zero/1.0/ | https://commons.wikimedia.org/wiki/File:Human_Blood_Smear.png | 2026-12-31 |
| `assets/micrographs/tissue-cardiac-muscle.webp` | Human cardiac muscle | Naz Amann | CC BY 4.0 | https://creativecommons.org/licenses/by/4.0/ | https://commons.wikimedia.org/wiki/File:Human_cardiac_muscle.jpg | 2026-12-31 |
| `assets/micrographs/tissue-nerve-motor-neuron.webp` | Mammalian motor neuron smear | Naz Amann | CC BY 4.0 | https://creativecommons.org/licenses/by/4.0/ | https://commons.wikimedia.org/wiki/File:Mammal_neuron_motor_nerves_cells.jpg | 2026-12-31 |
| `assets/micrographs/tissue-areolar.webp` | Loose areolar connective tissue | Alaa | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0/ | https://commons.wikimedia.org/wiki/File:Loose_areolar_tissue.jpg | 2026-12-31 |
| `assets/micrographs/spotter-cuscuta.webp` | *Cuscuta* on creeper host | Salil Kumar Mukherjee | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0/ | https://commons.wikimedia.org/wiki/File:Cuscuta_on_creeper_plant.jpg | 2026-12-31 |
| `assets/micrographs/spotter-loranthus.webp` | *Loranthus* partial stem parasite | Sridhar Rao | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0/ | https://commons.wikimedia.org/wiki/File:Loranthus_parasitic_plant.jpg | 2026-12-31 |
| `assets/micrographs/spotter-orchid-velamen-ts.webp` | Epiphyte orchid aerial root T.S. (velamen) | Oleroux1983 | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0/ | https://commons.wikimedia.org/wiki/File:Orchid_aerial_root_anatomy_showing_the_velamen.jpg | 2026-12-31 |
| `assets/micrographs/spotter-bt-cotton.webp` | Bt cotton field crop | Bhaskaranaidu | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0/ | https://commons.wikimedia.org/wiki/File:Cotton_crop_in_the_field.JPG | 2026-12-31 |
| `assets/micrographs/spotter-bioreactor.webp` | Stirred-tank bioreactor schematic | GYassineMrabet | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0/ | https://commons.wikimedia.org/wiki/File:Bioreactor_principle.svg | 2026-12-31 |

### Specimen Photographs (`assets/specimens/`)

| Asset Path | Title | Author | License | License Deed | Source URL | Verified Date |
| --- | --- | --- | --- | --- | --- | --- |
| `assets/specimens/specimen-cockroach.webp` | Cockroach (*Periplaneta americana*, dorsal view) | Insects Unlocked | CC0 | https://creativecommons.org/publicdomain/zero/1.0/ | https://commons.wikimedia.org/wiki/File:Periplaneta_americana_-_American_cockroach_(25859665686)_(cropped).jpg | 2026-12-31 |
| `assets/specimens/specimen-sycon.webp` | *Sycon* living calcareous sponge | Julien Renoult | CC BY 4.0 | https://creativecommons.org/licenses/by/4.0/ | https://commons.wikimedia.org/wiki/File:Sycon_ciliatum_29886028.jpg | 2026-12-31 |
| `assets/specimens/specimen-obelia.webp` | *Obelia* preserved hydroid colony | Eric A. Lazo-Wasem | CC0 | https://creativecommons.org/publicdomain/zero/1.0/ | https://commons.wikimedia.org/wiki/File:Obelia_(YPM_IZ_028446).jpeg | 2026-12-31 |
| `assets/specimens/specimen-taenia.webp` | *Taenia saginata* adult tapeworm | Syced | CC0 | https://creativecommons.org/publicdomain/zero/1.0/ | https://commons.wikimedia.org/wiki/File:Exhibits_at_Meguro_Parasitological_Museum_14.jpg | 2026-12-31 |
| `assets/specimens/specimen-fasciola.webp` | *Fasciola hepatica* adult liver flukes | Alan R Walker | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0/ | https://commons.wikimedia.org/wiki/File:Fasciola-hepatica-adults.jpg | 2026-12-31 |
| `assets/specimens/specimen-prawn.webp` | Prawn (*Palaemon serratus*) | Marie Hennion | CC BY 4.0 | https://creativecommons.org/licenses/by/4.0/ | https://commons.wikimedia.org/wiki/File:Palaemon_serratus_(MNHN-IU-2014-23501).jpeg | 2026-12-31 |
| `assets/specimens/specimen-starfish.webp` | Starfish (*Asterias amurensis*) | Benjamin Healley | CC BY 4.0 | https://creativecommons.org/licenses/by/4.0/ | https://commons.wikimedia.org/wiki/File:Asterias_amurensis_(F_77603).jpg | 2026-12-31 |
| `assets/specimens/specimen-ascaris.webp` | *Ascaris lumbricoides* adult roundworms | Nmitei | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0/ | https://commons.wikimedia.org/wiki/File:Ascaris_Lumbricoides_that_had_caused_intestinal_obstruction.jpg | 2026-12-31 |

> **Attribution in app:** Author, license deed link and source URL for each micrograph and specimen photograph are stored in `src/apparatus/biology-shared/slideManifest.ts` and shown in the Slide Info panel. Micrographs and specimen photographs are real stained slides and museum/field photography, and are the only assets that may naturally contain blue/violet dyes or true-to-life subject colours; all UI chrome, CSS and procedural SVGs remain warm and zero-blue.

## Architectural References (Code NOT Copied)

| Reference Project | Author | License | Notes |
| --- | --- | --- | --- |
| ScienceLab 3D | `rudra496` | MIT | High-level architectural inspiration only |
| Virtual Science Lab NEP 2020 | Community | MIT | High-level architectural inspiration only |
| Ray Optics Simulation | `ricktu288` | Apache-2.0 | Approved reference/library for future Optics labs |
