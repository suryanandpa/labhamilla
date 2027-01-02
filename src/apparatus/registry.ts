/**
 * Reusable lazy apparatus registry (MIT License).
 *
 * Every live simulator registers a dynamic loader here so it ships in its own lazy chunk
 * (main entry stays well under 500 kB). Unregistered catalog labs keep their Coming Soon Bench.
 */
import { lazy, type LazyExoticComponent } from 'react';
import type { ApparatusComponent, ApparatusLoader, ApparatusRegistration } from '@/types/apparatus';

/** Human-readable apparatus names for the catalog's apparatus IDs. */
export const APPARATUS_LABELS: Readonly<Record<string, string>> = {
  'app-vernier-callipers': 'Vernier Callipers',
  'app-screw-gauge': 'Screw Gauge',
  'app-spherometer': 'Spherometer',
  'app-titration-rig': 'Titration Rig',
  'app-virtual-microscope': 'Virtual Compound Microscope',
  'app-test-tube-rack': 'Test Tube Rack & Reagent Bench',
  'app-metre-bridge': 'Metre Bridge',
  'app-optical-bench': 'Optical Bench',
  'app-oscillation-rig': 'Oscillation Rig',
  'app-acoustic-rig': 'Acoustic Rig',
  'app-circuit-bench': 'Circuit Bench',
  'app-timed-spotter': 'Timed Spotter Stage',
  'app-balance-scale': 'Balance & Scale Bench',
  'app-thermal-fluid-rig': 'Thermal & Fluid Rig',
  'app-lab-table': 'Lab Table',
  'app-botany-bench': 'Botany Bench',
};

const registrations = new Map<string, ApparatusRegistration>();
const lazyCache = new Map<string, LazyExoticComponent<ApparatusComponent>>();

/**
 * Registered live apparatus loaders keyed by apparatus ID.
 * Each module ships in its own lazy chunk via dynamic import().
 */
export const REGISTERED_APPARATUS: ReadonlyMap<string, ApparatusRegistration> = registrations;

/** Registers one lazy apparatus module. The loader must resolve to a module with a default export. */
export function registerApparatus(registration: ApparatusRegistration): void {
  registrations.set(registration.id, registration);
  lazyCache.delete(registration.id);
}

/** Removes a registration (used by tests to restore the empty registry state). */
export function unregisterApparatus(id: string): void {
  registrations.delete(id);
  lazyCache.delete(id);
}

export function getApparatusRegistration(id: string | null | undefined): ApparatusRegistration | undefined {
  return id ? registrations.get(id) : undefined;
}

export function getApparatusLoader(id: string | null | undefined): ApparatusLoader | undefined {
  return id ? registrations.get(id)?.loader : undefined;
}

/**
 * Returns a cached React.lazy component for the apparatus, or undefined when unregistered.
 * The lazy component is created once per id so re-renders never recreate a new component type.
 */
export function getLazyApparatus(id: string | null | undefined): LazyExoticComponent<ApparatusComponent> | undefined {
  if (!id) return undefined;
  const cached = lazyCache.get(id);
  if (cached) return cached;
  const loader = registrations.get(id)?.loader;
  if (!loader) return undefined;
  const component = lazy(loader);
  lazyCache.set(id, component);
  return component;
}

export function hasApparatus(id: string | null | undefined): boolean {
  return Boolean(id && registrations.has(id));
}

export function listApparatusIds(): string[] {
  return [...registrations.keys()];
}

export function getApparatusLabel(id: string | null | undefined, fallback: string): string {
  if (!id) return fallback;
  return APPARATUS_LABELS[id] ?? id;
}

// Register live apparatus modules lazily so index-*.js stays well below 500 kB.
registerApparatus({
  id: 'app-vernier-callipers',
  name: 'Vernier Callipers',
  description:
    'Interactive 2D SVG vernier callipers with zero error, parallax angle, 4x zoom loupe, live readings and 18-mark DHSE grading.',
  loader: () => import('./vernier-callipers/VernierCallipers'),
});

registerApparatus({
  id: 'app-titration-rig',
  name: 'Titration Rig',
  description:
    'Interactive 2D SVG titration bench with upper-meniscus KMnO4 burette, pre-gate, concordant trials, Normality calculator and verified rubric grading.',
  loader: () => import('./titration-rig/TitrationRig'),
});

registerApparatus({
  id: 'app-virtual-microscope',
  name: 'Virtual Compound Microscope',
  description:
    'Interactive 2D SVG compound microscope with real open-licensed micrographs, 10x/40x/100x objectives, seeded focus drift and a 4-checkpoint Botany practice readiness rubric.',
  loader: () => import('./virtual-microscope/VirtualMicroscope'),
});

registerApparatus({
  id: 'app-timed-spotter',
  name: 'Timed Spotter Stage',
  description:
    'Timed plant spotter deck with real open-licensed micrographs, seeded card and option shuffles, 90s practice / 120s exam station timers and a 4-checkpoint Botany practice readiness rubric.',
  loader: () => import('./timed-spotter/TimedSpotter'),
});

registerApparatus({
  id: 'app-screw-gauge',
  name: 'Screw Gauge',
  description:
    'Interactive 2D SVG screw gauge with pitch and circular scales, signed zero error, parallax angle, thimble loupe, live readings and 18-mark DHSE grading.',
  loader: () => import('./screw-gauge/ScrewGauge'),
});

registerApparatus({
  id: 'app-spherometer',
  name: 'Spherometer',
  description:
    'Interactive 2D SVG spherometer with three legs, central screw, circular-scale loupe, plate thickness and radius of curvature with 18-mark DHSE grading.',
  loader: () => import('./spherometer/Spherometer'),
});

registerApparatus({
  id: 'app-circuit-bench',
  name: 'Circuit Bench',
  description:
    'Interactive 2D SVG DC circuit bench with battery, plug key, rheostat, series ammeter, parallel voltmeter and unknown resistance wire, with seeded trials, a V-I graph and 18-mark DHSE grading.',
  loader: () => import('./circuit-bench/CircuitBench'),
});

registerApparatus({
  id: 'app-metre-bridge',
  name: 'Metre Bridge',
  description:
    'Interactive 2D SVG wire-and-jockey bench with a centre-zero galvanometer, serving the metre bridge (Wheatstone balance, interchange check, resistivity) and the potentiometer (internal resistance of a cell), with seeded exams and 18-mark DHSE grading.',
  loader: () => import('./metre-bridge/MetreBridge'),
});

registerApparatus({
  id: 'app-optical-bench',
  name: 'Optical Bench',
  description:
    'Interactive 2D SVG optical bench with uprights, needles and an eye-level parallax hunt, serving the convex lens (u–v method), the concave mirror, the concave lens (contact method) and the liquid lens combination, plus a pin-and-protractor prism board for the i–d curve and refractive index at minimum deviation, with seeded exams, 1/u–1/v, u–v and i–d graphs and 18-mark DHSE grading.',
  loader: () => import('./optical-bench/OpticalBench'),
});

registerApparatus({
  id: 'app-test-tube-rack',
  name: 'Test Tube Rack & Reagent Bench',
  description:
    'Interactive 2D SVG wet-lab bench with a test tube rack, reagent bottles and a burner, serving the systematic water-soluble salt analysis — preliminary tests, the anion reagent series, cation group separation and confirmatory tests — plus the organic functional-group identification series, the biomolecule colour tests (starch, glucose, protein) and the urine abnormal-constituent analysis, with seeded unknowns and honest DHSE grading.',
  loader: () => import('./test-tube-rack/TestTubeRack'),
});

registerApparatus({
  id: 'app-balance-scale',
  name: 'Balance & Scale Bench',
  description:
    'Interactive 2D SVG mass-and-force bench — a common balance with a beam, hanging pointer, graduated scale and a standard weight box for the mass of a given solid by the oscillation method; a vertical force board with two smooth pulleys, a central ring and slotted weights for the parallelogram law of forces; and a metre-scale moment bar on a knife-edge for the principle of moments — with seeded exams and 18-mark DHSE grading.',
  loader: () => import('./balance-scale/BalanceScale'),
});

registerApparatus({
  id: 'app-oscillation-rig',
  name: 'Oscillation Rig',
  description:
    'Interactive 2D SVG oscillation bench with a helical spring, a simple pendulum and a gated 10-oscillation stopwatch, serving the load–extension and oscillation methods for the spring constant and the L–T² graph for the acceleration due to gravity, with seeded exams and 18-mark DHSE grading.',
  loader: () => import('./oscillation-rig/OscillationRig'),
});

registerApparatus({
  id: 'app-lab-table',
  name: 'Lab Table',
  description:
    'Fullscreen hands-on 2D SVG lab tabletop — reagent bottles on a shelf, the given sample, test tubes in a rack and a burner — where students pick, pour, scoop, heat and stir with honest consequences, serving the systematic water-soluble salt analysis first, with seeded unknowns and honest DHSE grading.',
  loader: () => import('./lab-table/LabTable'),
});

registerApparatus({
  id: 'app-botany-bench',
  name: 'Botany Bench',
  description:
    'Interactive 2D SVG botany taxonomy and physiology bench covering Solanaceae floral diagrams and formulae, ascending paper chromatography of plant pigments, Hydrilla oxygen evolution, yeast fermentation and stomatal distribution, with seeded unknowns and honest 4-checkpoint Botany practice readiness grading.',
  loader: () => import('./botany-bench/BotanyBench'),
});
