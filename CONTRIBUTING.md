# Contributing to Labhamilla

Thank you for helping keep Kerala Higher Secondary science practicals free for every student.

## Ways to Contribute

1. **Report Exam or Syllabus Errors:** Open an issue using the **"Spot an Exam Error"** link inside any lab (note the exact subject, lab ID, language, and SCERT/DHSE manual reference).
2. **Improve Malayalam Translations:** Submit natural, accurate Kerala SCERT-style Malayalam (`ml`) terminology improvements.
3. **Add Experiments or Apparatus Modules:** Experiments are data-driven inside `data/syllabus/{physics,chemistry,botany,zoology}/` and powered by reusable instruments under `src/apparatus/` (avoid hardcoded monolithic experiment pages).
4. **Verify Accessibility & Low-End Performance:** Test on small mobile viewports, dark/light modes, reduced-motion settings, and offline reloads.

## Scope Boundary

- Supported subjects: **Physics**, **Chemistry**, **Botany**, and **Zoology** aligned to Kerala SCERT / DHSE Higher Secondary practicals.
- **Mathematics is explicitly out of scope.**

## Dual Licensing & Mandatory License Firewall

By contributing, you agree that:
- Source code and build tooling are licensed under the **MIT License**.
- Educational syllabus data, procedures, viva banks, and original diagrams are licensed under **CC BY-SA 4.0**.

### Approved Third-Party Sources (must be logged in `ATTRIBUTION.md`)
- Libraries: Plotly.js (MIT), Matter.js (MIT), Ray Optics Simulation by `ricktu288` (Apache-2.0, for future optics modules).
- Visuals: Bioicons (CC0/MIT/CC-BY), Servier Medical Art / SMART (CC-BY 4.0), SciDraw (CC-BY 4.0), Reactome Icon Library (CC-BY 4.0), Openclipart (CC0), Wikimedia Commons (CC0 or CC-BY-SA 4.0 only — verify per file), Mint 3D Lab Glassware (CC0), Smithsonian Open Access (CC0), NIH 3D (verify per asset), Poly Haven (CC0), ambientCG (CC0).

### Strict Blacklist (Zero Tolerance)
Never copy code, math solvers, text, diagrams, or assets from:
- Indian Virtual Labs / Ministry of Education (`virtual-labs`, **AGPL-3.0**)
- PhET Interactive Simulations (**GPL**)
- CircuitJS1 (**GPL-2.0**) — all circuit solvers must be clean-room originals
- OpenStax figures (**CC-BY-NC-SA**)
- OLabs (**proprietary**)

Every pull request that introduces a library, font, SVG, micrograph, or 3D model **must** add a row to [ATTRIBUTION.md](./ATTRIBUTION.md) with source URL, author, and verified license.

## Quality Checklist

- TypeScript type-check, lint, and production build pass locally.
- Both English (`en`) and Malayalam (`ml`) strings are present with zero missing keys.
- Responsive layout works down to `360px` width without horizontal overflow.
- New physics/chemistry calculations enforce clean SI units, Kerala DHSE conventions (e.g., Normality `N1V1 = N2V2` and examiner-supplied standard solution in Chemistry titrations), and offline capability.
