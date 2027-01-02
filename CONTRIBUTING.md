# Contributing to Labhamilla

Thank you for helping keep Kerala Higher Secondary science practicals free for every student. This project is volunteer-maintained; small, focused, well-verified pull requests are the fastest way to get a change merged.

## Ways to Contribute

1. **Report exam or syllabus errors:** Use the **"Spot an Exam Error"** button inside any lab to open a pre-filled issue with the subject, lab ID, mode and attempt details. You can also open issues and pull requests directly at [github.com/suryanandpa/labhamilla](https://github.com/suryanandpa/labhamilla).
2. **Build an apparatus or add a practical:** Experiments live in `data/syllabus/{physics,chemistry,botany,zoology}/` and are rendered by reusable instrument modules under `src/apparatus/`. Do not hardcode monolithic experiment pages.
3. **Improve copy and explanations:** Clearer English and natural Latin-script Manglish coaching lines, viva answers and step captions are always welcome.
4. **Verify accessibility and low-end performance:** Test on small mobile viewports, light and dark themes, reduced-motion settings, keyboard-only navigation and offline reloads.

## Scope Boundary

- Supported subjects: **Physics**, **Chemistry**, **Botany** and **Zoology**, aligned to the Kerala SCERT / DHSE Higher Secondary practical syllabus.
- **Mathematics is explicitly out of scope.**
- **Language:** English plus Latin-script Manglish only. Do not add Malayalam Unicode text, a language toggle, or any i18n library.

## Mode Vocabulary

Use these exact user-facing names in UI, copy, tests and docs — never legacy names like "Learn Mode", "Exam Mode" or "Simulator":

| Name | Meaning |
| --- | --- |
| **Guided Practice** | Step-by-step coached bench work with hints and instant feedback |
| **Watch How** | Controlled frame-by-frame apparatus walkthrough driven by a single step index |
| **Exam Test** | Timed mock practical with seeded attempt, rubric scoring and a clean-DOM guard |
| **What Went Wrong?** | Post-attempt review of scoring losses and bench mistakes; hidden while Exam Test is active |

### Exam Test DOM Guard

While an Exam Test is active (before submission) the page must not render hints, target endpoints, auto-computed readings, species names, Wikimedia file names or source URLs, viva answers, fault cards, or the lab's summary description. Reveal explanatory material only after submission. Keep the score card and rubric honest about what was attempted.

## Engineering Rules

### Warm, Zero-Blue Interface Palette

All UI chrome — CSS tokens, TSX classes, inline styles, icons and procedural SVGs — uses the warm palette only. No colour may be blue-dominant (`B > R && B > G`, neutral greyscale excluded): no blue, navy, cyan, teal, indigo, purple-blue or cool grey-blue strokes/hex values. Use the design tokens in `src/styles/tokens.css` (`--bg-canvas`, `--ink`, `--accent`, `--subject*`, `--alert`, etc.) and Tailwind utilities rather than ad-hoc hex colours. Floating SVG `<text>` on cards must use `fill="var(--text-primary)"` so it stays readable in dark mode.

**Micrograph & specimen exemption:** `assets/micrographs/*.webp` and `assets/specimens/*.webp` are real stained histological, botanical, and museum/field photographs and naturally contain blue/violet dyes or true-to-life subject colours. They are the only assets exempt from the zero-blue rule; do not add blue elsewhere to "match" them.

### Seeded Determinism

Exam unknowns, randomised readings, vendored glassware faults and UI shuffles must use the seeded PRNG (`mulberry32(seed)` in `src/utils/seededRandom.ts`) with the attempt seed, never `Math.random()`. The only permitted `Math.random()` call is the white-noise buffer in `src/utils/sfx.ts` for Web Audio sound effects. Every Exam Test attempt must be reproducible from its attempt ID, and unit tests must cover any new engine or scoring path.

### Honest Marks

Never invent DHSE sub-mark splits. If an official circular or manual does not verify a mark split, keep it flagged as awaiting verification and set `marks: null` where applicable. All scoring code must treat `marks: null` safely: no `NaN%`, no `0 / 0`, no silently invented denominators. Prefer omitting a number over guessing one.

### Watch How Sync

`Watch How` uses one source of truth: the apparatus reports its frame count, captions and step index (`demoStepIndex` + `onAutoDemoStateChange`), and the caption bar and bench read that same state. Never clamp steps against catalog metadata or keep a second independent step counter.

### Performance & Offline

- Precache the production bundle, fonts, icons and bundled micrographs via the Workbox config in `vite.config.ts`. Every precached URL must appear exactly once.
- Keep the main `index-*.js` chunk under 500 kB and avoid chunk-size build warnings (lazy-load apparatus modules and micrographs).
- No runtime network fetches for app features: no CDNs, external fonts or remote images. Self-host fonts via Fontsource. (Only first-party `@vercel/analytics` pageviews run when online on Vercel deploys, failing silently offline.)

## Dual Licensing & Asset Firewall

By contributing, you agree that:

- Source code and build tooling are licensed under the **MIT License** ([LICENSE](./LICENSE)).
- Educational content — syllabus data, procedures, viva banks, docs and original diagrams — is licensed under **CC BY-SA 4.0** ([LICENSE-CONTENT](./LICENSE-CONTENT)).

### Approved Licenses

- **Code/libraries/fonts:** MIT, ISC, Apache-2.0, MPL-2.0 (build-only), OFL-1.1 (fonts)
- **Visual assets (SVG, WebP, 3D):** **CC0**, **CC BY 4.0**, **CC BY-SA 3.0**, **CC BY-SA 4.0** only. Verify the license on the exact file page before adding it.

### Strict Blacklist (Zero Tolerance)

Never copy code, calculations, text, diagrams or assets from: Indian Virtual Labs / Ministry of Education (`virtual-labs`, AGPL-3.0), PhET (GPL), CircuitJS1 (GPL-2.0), OpenStax figures (CC-BY-NC-SA), OLabs (proprietary), or any other GPL/AGPL/LGPL/CC-BY-NC/proprietary source.

### Attribution Requirements

Every library, font, SVG, micrograph or model added **must** get a row in [ATTRIBUTION.md](./ATTRIBUTION.md) containing:

- the exact asset path (one file per row, with its folder prefix),
- title/description, author or institution,
- verified license short name and a clickable Creative Commons deed URL (for CC licenses),
- the exact source page URL (for Wikimedia Commons assets, the `File:` page URL),
- the date the license was verified.

CC BY and CC BY-SA assets must also keep their author, license deed link and source link visible in the app (for example in the microscope or spotter "Slide Info" panel). Do not hotlink external images; download, optimise and commit the file locally.

## Local Verification Gate

Run these from the repository project root before opening a pull request; all must pass:

```bash
npm run typecheck   # TypeScript, app + node configs
npm run lint        # ESLint, zero errors and zero warnings
npm run test        # Vitest suites
npm run build       # production build, no chunk-size warnings
```

Additional manual checks:

- Static scan: no blue-dominant hex/Tailwind colours in `src/` or built CSS/JS (micrograph `.webp` images exempt).
- No Malayalam Unicode anywhere in `src/`.
- No `Math.random(` outside `src/utils/sfx.ts`.
- No external `http(s)` image URLs.
- Responsive layout works down to `360px` width without horizontal overflow.
- Light and dark themes both readable; offline reload works on the production build (`npm run preview`).

## Pull Request Expectations

- Open pull requests against the `main` branch of [suryanandpa/labhamilla](https://github.com/suryanandpa/labhamilla).
- Keep each PR focused on one change; do not mix refactors with content additions.
- Include or update Vitest tests for every new engine, scoring, manifest or data path.
- Update `ATTRIBUTION.md` in the same PR when adding assets and note the result of the verification commands in the PR description.
- Do not edit generated files in `dist/` or `package-lock.json` by hand.
- Physics and Chemistry calculations must use clean SI units and Kerala DHSE conventions (for example, Normality `N1V1 = N2V2` and an examiner-supplied standard solution in Chemistry titrations).
