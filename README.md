# Labhamilla

> **Free, open-source, offline-first virtual science laboratory for the Kerala DHSE Higher Secondary practical syllabus.**

*Labhamilla* is a playful Malayalam-English pun pairing **Lab** with **"labham illa"** (no profit / no use) — a nod to the project's forever-free, anti-paywall, student-first ethos. The name is written in Latin script everywhere in the app; see [Language](#language).

## What It Is

Labhamilla is an installable Progressive Web App (PWA) that runs entirely in the browser and works offline after the first load. It is built for budget Android smartphones and low-bandwidth classrooms: no account, no backend, no paywall, and no required network requests after install (only first-party Vercel Web Analytics pageview beacons when online on Vercel deployments).

It covers the four Kerala DHSE Higher Secondary science practicals:

| Subject | Practical exam marks | Live interactive labs |
| --- | --- | --- |
| **Physics** | 40 (two experiments of 18 marks + 4-mark Record Book) | 19 |
| **Chemistry** | 40 (volumetric titration with examiner-supplied standard solution, salt analysis, organic functional groups, record book & viva) | 5 |
| **Botany** | 20 (microscope slide study, timed spotters, taxonomy, physiology) | 10 |
| **Zoology** | 20 (biochemical tests, spotters, histology & models) | 4 |
| **Total** | — | **38** |

**Mathematics is explicitly excluded.**

### Live Labs

These **38** labs currently ship with a working, interactive apparatus and bench workflow (**19** Physics, **5** Chemistry, **10** Botany, **4** Zoology). Six of them run on the hands-on **Lab Table**: `phy-a-12-rate-of-cooling`, `che-02-acidimetry-titration`, `che-03-alkalimetry-titration`, `che-04-salt-analysis`, `zoo-01-biomolecule-tests`, and `zoo-02-urine-analysis`, and five Botany taxonomy/physiology labs run on the interactive **Botany Bench** (`bot-06..10`).

#### Physics (19)

| Lab ID | Lab |
| --- | --- |
| `phy-a-01-vernier-callipers` | Vernier Callipers — Sphere, Cylinder & Rectangular Block |
| `phy-a-02-common-balance` | Common Balance |
| `phy-a-03-parallelogram-law` | Parallelogram Law of Forces |
| `phy-a-04-moment-bar` | Moment Bar |
| `phy-a-05-helical-spring` | Helical Spring — Load–Extension & Oscillation |
| `phy-a-06-simple-pendulum` | Simple Pendulum — L–T² Graph for g |
| `phy-a-12-rate-of-cooling` | Rate of Cooling — Newton's Law of Cooling |
| `phy-a-13-screw-gauge` | Screw Gauge — Wire Diameter, Plate Thickness & Cross-Section |
| `phy-a-14-spherometer` | Spherometer — Plate Thickness & Radius of Curvature |
| `phy-b-01-ohms-law` | Ohm's Law — V–I Graph & Resistivity |
| `phy-b-02-metre-bridge` | Metre Bridge I & II — Resistance & Resistivity |
| `phy-b-03-potentiometer` | Potentiometer — Internal Resistance of a Cell |
| `phy-b-04-galvanometer` | Galvanometer — Half-Deflection & Ammeter Conversion |
| `phy-b-05-convex-lens` | Convex Lens — u–v Method for Focal Length |
| `phy-b-06-concave-mirror` | Concave Mirror — Focal Length by u–v Method |
| `phy-b-07-concave-lens` | Concave Lens — Contact & Out-of-Contact Method |
| `phy-b-08-prism` | Prism — i–d Curve & Refractive Index |
| `phy-b-10-liquid-lens` | Liquid Lens — Focal Length & Refractive Index |
| `phy-b-11-diode-zener` | Diode & Zener Diode Characteristics |

#### Chemistry (5)

| Lab ID | Lab |
| --- | --- |
| `che-01-kmno4-oxalic-titration` | Permanganometry: Oxalic Acid vs Standard KMnO₄ |
| `che-02-acidimetry-titration` | Acidimetry: Strong Acid vs Standard NaOH |
| `che-03-alkalimetry-titration` | Alkalimetry: Standard HCl vs Given NaOH |
| `che-04-salt-analysis` | Systematic Salt Analysis: Water-Soluble Anion & Cation |
| `che-05-organic-functional-groups` | Organic Functional Groups: Carboxylic Acid, Phenol, Aniline, Aldehyde & Ketone |

#### Botany (10)

| Lab ID | Lab |
| --- | --- |
| `bot-01-mitosis-onion-root` | Mitosis in Onion Root Tip — Stages & Identification |
| `bot-02-dicot-monocot-anatomy` | T.S. Dicot & Monocot Stem and Root — Ground Plan & Enlarged Portion |
| `bot-03-cs-anther` | C.S. of Anther — Structure & Microsporangium |
| `bot-04-plant-spotters` | Plant Spotters: Algae, Fungi, Bryophytes, Pteridophytes & Gymnosperms |
| `bot-05-ecology-biotech-spotters` | Ecology & Biotechnology Spotters: Lichen, Epiphytes, Parasites, Bt Cotton & Bioreactor |
| `bot-06-solanaceae-taxonomy` | Family Solanaceae — Floral Diagram & Floral Formula |
| `bot-07-pigment-chromatography` | Paper Chromatography of Plant Pigments |
| `bot-08-hydrilla-photosynthesis` | Hydrilla Photosynthesis — Oxygen Evolution & Light Intensity |
| `bot-09-yeast-fermentation` | Yeast Fermentation — CO₂ Evolution & Rate |
| `bot-10-stomata-distribution` | Stomata Distribution — Stomatal Index & Frequency |

#### Zoology (4)

| Lab ID | Lab |
| --- | --- |
| `zoo-01-biomolecule-tests` | Biomolecule Tests: Starch, Reducing Sugar & Protein |
| `zoo-02-urine-analysis` | Urine Analysis: Albumin & Abnormal Constituents |
| `zoo-03-specimen-spotters` | Animal Spotters: Invertebrates & Vertebrates — Identification, Adaptations & Economic Importance |
| `zoo-04-histology-models` | Histology & Models: Stained Tissue Slides, Interactive Labeling & Anatomy Models |

Physics lists a curated subset of the DHSE practical scheme (the remaining experiments are left out of this build). Chemistry, Botany, and Zoology are complete.

## Modes and Tools

- **Guided Practice** — step-by-step coaching with hints, worked calculations and instant feedback on the bench.
- **Watch How** — a controlled, frame-by-frame animated walkthrough of the apparatus; the bench and its caption bar share one step index.
- **Exam Test** — a timed mock practical with a seeded attempt ID, rubric-based scoring, and a strict clean-DOM guard: hints, target values, species names, fault cards and source file names never render in the page while the exam is active. They are revealed only after you submit. Every attempt starts on a clean, ideal bench.
- **What Went Wrong?** — a post-attempt review that explains each scoring loss and the bench mistake that caused it. It stays hidden during an active Exam Test.

## Language

Labhamilla ships in **English with Latin-script Manglish** humour and coaching lines (for example, *"Ayyo, parallax error!"*) in one fixed Chayakada voice. There is no Malayalam Unicode script in the app, no language or tone toggle, and no translation framework: one clear English/Manglish voice everywhere.

## Tech Stack

- **React 19** with **TypeScript**
- **Vite** build tooling and **vite-plugin-pwa** (Workbox service worker precaching)
- **Tailwind CSS v4** with CSS custom-property design tokens
- **HashRouter** from `react-router-dom` (works from any static subpath)
- **Vitest** for engine, scoring and manifest unit tests
- Zero runtime network dependencies: self-hosted Fontsource fonts (Fredoka, Nunito, JetBrains Mono), procedural SVG instruments and Web Audio sound effects

## Getting Started

Requires Node.js ≥ 20.19. Source code lives at [github.com/suryanandpa/labhamilla](https://github.com/suryanandpa/labhamilla).

```bash
git clone https://github.com/suryanandpa/labhamilla.git
cd labhamilla
npm install
npm run dev        # start the local dev server
npm run typecheck  # strict TypeScript check (app + node configs)
npm run lint       # ESLint
npm run test       # Vitest unit suites
npm run build      # production build into dist/
npm run preview    # serve the production build locally
```

### Offline & PWA Install

The production build precaches the app shell, fonts, icons and every bundled micrograph in a Workbox service worker. Deploy `dist/` to any static host (relative paths are used, so subpaths work). On Android Chrome use **Install app** / **Add to Home screen**; on desktop use the install icon in the address bar. After the first load, the app opens and runs with Airplane Mode on.

## Repository Layout

- `src/` — application source code, apparatus engines, UI components, syllabus data loaders — **MIT License**
- `data/syllabus/` — declarative syllabus definitions, procedures, viva banks — **CC BY-SA 4.0**
- `assets/micrographs/` — verified open-licensed specimen micrographs (`.webp`), each attributed in [ATTRIBUTION.md](./ATTRIBUTION.md)
- `assets/specimens/` — verified open-licensed zoology specimen photographs (`.webp`), each attributed in [ATTRIBUTION.md](./ATTRIBUTION.md)
- `public/` — PWA manifest assets and icons
- `docs/` — project documentation — **CC BY-SA 4.0**

## Licensing

Labhamilla uses a dual license:

- **Source code and build tooling (`src/`):** [MIT License](./LICENSE)
- **Educational content (`data/syllabus/`, `docs/`, original diagrams and viva banks):** [CC BY-SA 4.0](./LICENSE-CONTENT)
- **Third-party libraries, fonts and assets:** tracked individually in [ATTRIBUTION.md](./ATTRIBUTION.md)

### Asset Policy

Only pre-verified open assets are bundled: **CC0**, **CC BY 4.0**, **CC BY-SA 3.0**, or **CC BY-SA 4.0** (plus MIT/ISC/Apache-2.0/MPL-2.0/OFL-1.1 for code and fonts as listed). Every asset is recorded in [ATTRIBUTION.md](./ATTRIBUTION.md) with its author, license, clickable license deed URL and source URL, and CC BY / CC BY-SA assets keep that credit visible in-app. No external image URLs are fetched at runtime, and no GPL, AGPL, LGPL, CC-BY-NC or proprietary assets are accepted. Because Labhamilla's own content is CC BY-SA 4.0, ShareAlike micrographs (CC BY-SA 3.0/4.0) are compatible with the project; CC0 and CC BY 4.0 assets need no ShareAlike.

**Micrograph & specimen note:** the `assets/micrographs/*.webp` and `assets/specimens/*.webp` files are real histological, botanical, and museum/field photographs and naturally contain blue and violet dyes or true-to-life subject colours. They are the only intentional exceptions to the app's warm, zero-blue interface palette; all UI chrome, CSS, icons and procedural SVGs avoid blue entirely.

## Contributing

Read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request — it covers the mode vocabulary, palette rules, seeded determinism, the honest-marks policy, the asset license whitelist and the verification commands.
