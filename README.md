# Labhamilla

> **Free, open-source, offline-first virtual science laboratory for the Kerala DHSE Higher Secondary practical syllabus.**

*Labhamilla* is a playful Malayalam-English pun pairing **Lab** with **"labham illa"** (no profit / no use) — a nod to the project's forever-free, anti-paywall, student-first ethos. The name is written in Latin script everywhere in the app; see [Language](#language).

## What It Is

Labhamilla is an installable Progressive Web App (PWA) that runs entirely in the browser and works offline after the first load. It is built for budget Android smartphones and low-bandwidth classrooms: no account, no backend, no analytics, no paywall, and no network requests after install.

It covers the four Kerala DHSE Higher Secondary science practicals:

| Subject | Practical exam marks | Live interactive labs |
| --- | --- | --- |
| **Physics** | 40 (two experiments of 18 marks + 4-mark Record Book) | 4 |
| **Chemistry** | 40 (volumetric titration with examiner-supplied standard solution, salt analysis, organic functional groups, record book & viva) | 3 |
| **Botany** | 20 (microscope slide study, timed spotters, taxonomy, physiology) | 5 |
| **Zoology** | 20 (biochemical tests, spotters, histology & models) | 2 |

**Mathematics is explicitly excluded.**

### Live Labs

These fourteen labs currently ship with a working, interactive apparatus and bench workflow:

| Lab ID | Subject | Lab |
| --- | --- | --- |
| `phy-a-01-vernier-callipers` | Physics | Vernier Callipers — Sphere, Cylinder & Rectangular Block |
| `phy-a-13-screw-gauge` | Physics | Screw Gauge — Wire Diameter, Plate Thickness & Cross-Section |
| `phy-a-14-spherometer` | Physics | Spherometer — Plate Thickness & Radius of Curvature |
| `phy-b-01-ohms-law` | Physics | Ohm's Law — V–I Graph & Resistivity |
| `che-01-kmno4-oxalic-titration` | Chemistry | Permanganometry: Oxalic Acid vs Standard KMnO₄ |
| `che-02-acidimetry-titration` | Chemistry | Acidimetry: Strong Acid vs Standard NaOH |
| `che-03-alkalimetry-titration` | Chemistry | Alkalimetry: Standard HCl vs Given NaOH |
| `bot-01-mitosis-onion-root` | Botany | Mitosis in Onion Root Tip — Stages & Identification |
| `bot-02-dicot-monocot-anatomy` | Botany | T.S. Dicot & Monocot Stem and Root — Ground Plan & Enlarged Portion |
| `bot-03-cs-anther` | Botany | C.S. of Anther — Structure & Microsporangium |
| `bot-04-plant-spotters` | Botany | Plant Spotters: Algae, Fungi, Bryophytes, Pteridophytes & Gymnosperms |
| `bot-05-ecology-biotech-spotters` | Botany | Ecology & Biotechnology Spotters |
| `zoo-03-specimen-spotters` | Zoology | Animal Spotters: Invertebrates & Vertebrates |
| `zoo-04-histology-models` | Zoology | Histology & Models |

Every other practical listed in the subject catalog is an honest **preview**: its syllabus notes, procedure and record blueprint are readable, but it does not yet have a live apparatus. Nothing in the catalog claims to be interactive when it is not.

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
