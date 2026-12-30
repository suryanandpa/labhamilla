# Labhamilla 

> **100% free, open-source, zero-paywall virtual science laboratory for the Kerala SCERT / DHSE Higher Secondary practical syllabus.**

*Labhamilla* is a playful Malayalam double-pun pairing **Lab** with **"no profit / no use"** (`Labhamilla`) — celebrating our forever-free, anti-paywall, student-first open-source ethos.

## Scope

Labhamilla covers four Higher Secondary practical subjects (**Mathematics is explicitly excluded**):

- **Physics** (40 marks — Section A & Section B, 18 marks/experiment + 4-mark Record Book)
- **Chemistry** (40 marks — Normality-based Single Titration, Qualitative Salt Analysis, Organic Functional Groups, Record Book & Viva)
- **Botany** (20 marks — Microscopy & Slides, Timed Spotters, Taxonomy, Physiology)
- **Zoology** (20 marks — Biochemical Wet Labs, Spotters, Histology & Models)

## Core Principles

- **Zero paywalls, zero backend bills:** Static, client-side, offline-first PWA designed for budget Android smartphones (60 FPS target).
- **Bilingual from Day 1:** Full English (`en`) and Malayalam (`ml`) UI and practical content toggle.
- **Modular Apparatus Kit:** Reusable procedural 2D SVG/Canvas instruments driven by declarative experiment definitions under `data/syllabus/`.
- **Dual Exam Modes:** Guided *Learn Mode* (including automated step-by-step apparatus demo) and strict *DHSE Exam Mode* with randomized unknowns and rubric scoring.
- **No AI-generated lab videos:** Optional click-to-load embeds are reserved strictly for curated real-laboratory recordings.

## Repository Layout

- `src/` — Application source code (React, TypeScript, Vite, Tailwind CSS, i18next) — **MIT License**
- `data/syllabus/{physics,chemistry,botany,zoology}/` — Declarative syllabus definitions, procedures, viva banks — **CC BY-SA 4.0**
- `assets/{micrographs,svgs,models}/` — Approved open-licensed visual assets (see [ATTRIBUTION.md](./ATTRIBUTION.md))
- `docs/` — Contributor and syllabus documentation
- `public/` — Static PWA assets and icons

## Status

Foundation setup is in progress (**TASK-001**: App shell, design system, EN/ML toggle, PWA setup, and universal lab workspace layout).

## Licensing

- **Code & Tooling (`src/`, build configuration):** [MIT License](https://opensource.org/licenses/MIT)
- **Educational Content (`data/syllabus/`, `docs/`, original diagrams & viva banks):** [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- **Third-Party Libraries & Assets:** Tracked individually in [ATTRIBUTION.md](./ATTRIBUTION.md).

## Contributing

Read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request — especially the **License Firewall** section.
