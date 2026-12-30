# Attribution & Third-Party Licenses

Labhamilla follows a dual-license model:
- **Source code (`src/` and tooling):** MIT License
- **Educational content (`data/syllabus/`, `docs/`, original diagrams, viva banks):** CC BY-SA 4.0

Every external library, font, icon pack, SVG, micrograph, or 3D model bundled in or copied into `project/` is recorded below.

## Software Dependencies (Runtime — Shipped in App Bundle)

| Package | Version | License | Source | Usage | Verified Date |
| --- | --- | --- | --- | --- | --- |
| `react` | 19.3.1 | MIT | npm | UI library | 2026-12-29 |
| `react-dom` | 19.3.1 | MIT | npm | DOM renderer | 2026-12-29 |
| `react-router-dom` | 7.18.8 | MIT | npm | Client-side HashRouter | 2026-12-29 |
| `lucide-react` | 1.96.0 | ISC | npm | Stroke UI icon set | 2026-12-29 |

*(Removed in `TASK-001B` / `TASK-001C`: `i18next`, `react-i18next`, `@fontsource/inter`, `@fontsource/noto-sans-malayalam`, `@fontsource/ibm-plex-sans`.)*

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

| Asset Path | Title | Author / Source | License | Verified Date |
| --- | --- | --- | --- | --- |
| `public/favicon.svg`, `public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png`, `public/apple-touch-icon.png` | Labhamilla warm cartoon flask icons | Original mark generated locally | MIT | 2026-12-30 |
| `src/components/mascot/LabBuddy.tsx` | Lab Buddy inline SVG mascot | Original procedural 2D vector puppet | MIT / CC BY-SA 4.0 | 2026-12-30 |
| `src/utils/sfx.ts` | Procedural Web Audio comic SFX | Synthesized locally (0 KB downloaded audio) | MIT | 2026-12-30 |
| `assets/micrographs/mitosis-onion-stages-overview.webp` | Onion root tip mitosis stages | Doc. RNDr. Josef Reischig, CSc. (Wikimedia Commons) | CC BY-SA 3.0 | 2026-12-30 |
| `assets/micrographs/mitosis-onion-metaphase.webp` | Onion root tip metaphase | Doc. RNDr. Josef Reischig, CSc. (Wikimedia Commons) | CC BY-SA 3.0 | 2026-12-30 |
| `assets/micrographs/mitosis-onion-root-tip-ls.webp` | Onion root tip L.S. mitosis | Norbert Nagel (Wikimedia Commons) | CC BY-SA 4.0 | 2026-12-30 |
| `assets/micrographs/mitosis-onion-telophase.webp` | Onion root tip telophase | Dr. phil.nat Thomas Geier (Wikimedia Commons) | CC BY-SA 3.0 | 2026-12-30 |
| `assets/micrographs/dicot-stem-helianthus-ts.webp` | Young *Helianthus* dicot stem T.S. | Berkshire Community College Bioscience Image Library | CC0 | 2026-12-30 |
| `assets/micrographs/monocot-stem-zea-ts.webp` | *Zea* monocot stem T.S. | Berkshire Community College Bioscience Image Library | CC0 | 2026-12-30 |
| `assets/micrographs/monocot-stem-vascular-bundle.webp` | *Zea* monocot vascular bundle | Berkshire Community College Bioscience Image Library | CC0 | 2026-12-30 |
| `assets/micrographs/dicot-root-ranunculus-ts.webp` | Mature *Ranunculus* dicot root T.S. | Berkshire Community College Bioscience Image Library | CC0 | 2026-12-30 |
| `assets/micrographs/monocot-root-zea-ts.webp` | *Zea* monocot prop root T.S. | Berkshire Community College Bioscience Image Library | CC0 | 2026-12-30 |
| `assets/micrographs/anther-cs-lilium-40x.webp` | *Lilium* anther C.S. (40×) | John Alan Elson (Wikimedia Commons) | CC BY-SA 4.0 | 2026-12-30 |
| `assets/micrographs/spotter-oscillatoria.webp` | *Oscillatoria* micrograph | Nbnidhi (Wikimedia Commons) | CC BY 4.0 | 2026-12-30 |
| `assets/micrographs/spotter-rhizopus.webp` | *Rhizopus* sporangium (400×) | Arpitoon (Wikimedia Commons) | CC0 | 2026-12-30 |
| `assets/micrographs/spotter-spirogyra.webp` | *Spirogyra* micrograph | Wiedehopf20 (Wikimedia Commons) | CC BY-SA 4.0 | 2026-12-30 |
| `assets/micrographs/spotter-agaricus.webp` | *Agaricus campestris* | Accuruss (Wikimedia Commons) | CC BY-SA 4.0 | 2026-12-30 |
| `assets/micrographs/spotter-lichen-parmelia.webp` | Foliose lichen (*Parmelia*) | Jason Hollinger (Wikimedia Commons) | CC BY-SA 3.0 | 2026-12-30 |
| `assets/micrographs/spotter-pinus-cones.webp` | *Pinus* male & female cones | Menchi (Wikimedia Commons) | CC BY-SA 3.0 | 2026-12-30 |
| `assets/svgs/prop-conical-flask.svg`, `prop-reagent-bottle.svg`, `prop-pipette.svg`, `prop-microscope.svg` | Static lab glassware & microscope icons | DataBase Center for Life Science (DBCLS) (Wikimedia Commons) | CC BY 4.0 | 2026-12-30 |

## Architectural References (Code NOT Copied)

| Reference Project | Author | License | Notes |
| --- | --- | --- | --- |
| ScienceLab 3D | `rudra496` | MIT | High-level architectural inspiration only |
| Virtual Science Lab NEP 2020 | Community | MIT | High-level architectural inspiration only |
| Ray Optics Simulation | `ricktu288` | Apache-2.0 | Approved reference/library for future Optics labs |
