import { afterEach, describe, expect, it } from 'vitest';
import type { ApparatusComponent, ApparatusContract } from '@/types/apparatus';
import {
  REGISTERED_APPARATUS,
  getApparatusLabel,
  getApparatusLoader,
  getApparatusRegistration,
  getLazyApparatus,
  hasApparatus,
  listApparatusIds,
  registerApparatus,
  unregisterApparatus,
} from '@/apparatus/registry';

const MOCK_ID = 'mock-test-apparatus';

const MockApparatus: ApparatusComponent = (_props: ApparatusContract) => null;

afterEach(() => {
  unregisterApparatus(MOCK_ID);
});

describe('apparatus registry and ApparatusContract', () => {
  it('registers live apparatus lazily and returns undefined for unregistered IDs', () => {
    expect(REGISTERED_APPARATUS.size).toBe(14);
    expect(listApparatusIds()).toEqual([
      'app-vernier-callipers',
      'app-titration-rig',
      'app-virtual-microscope',
      'app-timed-spotter',
      'app-screw-gauge',
      'app-spherometer',
      'app-circuit-bench',
      'app-metre-bridge',
      'app-optical-bench',
      'app-test-tube-rack',
      'app-balance-scale',
      'app-oscillation-rig',
      'app-lab-table',
      'app-botany-bench',
    ]);
    expect(hasApparatus('app-vernier-callipers')).toBe(true);
    expect(getApparatusRegistration('app-vernier-callipers')?.name).toBe('Vernier Callipers');
    expect(getApparatusLoader('app-vernier-callipers')).toBeTypeOf('function');
    expect(getLazyApparatus('app-vernier-callipers')).toBeDefined();
    expect(hasApparatus('app-titration-rig')).toBe(true);
    expect(getApparatusRegistration('app-titration-rig')?.name).toBe('Titration Rig');
    expect(getApparatusLoader('app-titration-rig')).toBeTypeOf('function');
    expect(getLazyApparatus('app-titration-rig')).toBeDefined();
    expect(hasApparatus('app-virtual-microscope')).toBe(true);
    expect(getApparatusRegistration('app-virtual-microscope')?.name).toBe('Virtual Compound Microscope');
    expect(getApparatusLoader('app-virtual-microscope')).toBeTypeOf('function');
    expect(getLazyApparatus('app-virtual-microscope')).toBeDefined();
    expect(hasApparatus('app-timed-spotter')).toBe(true);
    expect(getApparatusRegistration('app-timed-spotter')?.name).toBe('Timed Spotter Stage');
    expect(getApparatusLoader('app-timed-spotter')).toBeTypeOf('function');
    expect(getLazyApparatus('app-timed-spotter')).toBeDefined();
    expect(hasApparatus('app-screw-gauge')).toBe(true);
    expect(getApparatusRegistration('app-screw-gauge')?.name).toBe('Screw Gauge');
    expect(getApparatusLoader('app-screw-gauge')).toBeTypeOf('function');
    expect(getLazyApparatus('app-screw-gauge')).toBeDefined();
    expect(hasApparatus('app-spherometer')).toBe(true);
    expect(getApparatusRegistration('app-spherometer')?.name).toBe('Spherometer');
    expect(getApparatusLoader('app-spherometer')).toBeTypeOf('function');
    expect(getLazyApparatus('app-spherometer')).toBeDefined();
    expect(hasApparatus('app-circuit-bench')).toBe(true);
    expect(getApparatusRegistration('app-circuit-bench')?.name).toBe('Circuit Bench');
    expect(getApparatusLoader('app-circuit-bench')).toBeTypeOf('function');
    expect(getLazyApparatus('app-circuit-bench')).toBeDefined();
    expect(hasApparatus('app-metre-bridge')).toBe(true);
    expect(getApparatusRegistration('app-metre-bridge')?.name).toBe('Metre Bridge');
    expect(getApparatusLoader('app-metre-bridge')).toBeTypeOf('function');
    expect(getLazyApparatus('app-metre-bridge')).toBeDefined();
    expect(hasApparatus('app-optical-bench')).toBe(true);
    expect(getApparatusRegistration('app-optical-bench')?.name).toBe('Optical Bench');
    expect(getApparatusLoader('app-optical-bench')).toBeTypeOf('function');
    expect(getLazyApparatus('app-optical-bench')).toBeDefined();
    expect(hasApparatus('app-test-tube-rack')).toBe(true);
    expect(getApparatusRegistration('app-test-tube-rack')?.name).toBe('Test Tube Rack & Reagent Bench');
    expect(getApparatusLoader('app-test-tube-rack')).toBeTypeOf('function');
    expect(getLazyApparatus('app-test-tube-rack')).toBeDefined();
    expect(hasApparatus('app-balance-scale')).toBe(true);
    expect(getApparatusRegistration('app-balance-scale')?.name).toBe('Balance & Scale Bench');
    expect(getApparatusLoader('app-balance-scale')).toBeTypeOf('function');
    expect(getLazyApparatus('app-balance-scale')).toBeDefined();
    expect(hasApparatus('app-oscillation-rig')).toBe(true);
    expect(getApparatusRegistration('app-oscillation-rig')?.name).toBe('Oscillation Rig');
    expect(getApparatusLoader('app-oscillation-rig')).toBeTypeOf('function');
    expect(getLazyApparatus('app-oscillation-rig')).toBeDefined();
    expect(hasApparatus('app-lab-table')).toBe(true);
    expect(getApparatusRegistration('app-lab-table')?.name).toBe('Lab Table');
    expect(getApparatusLoader('app-lab-table')).toBeTypeOf('function');
    expect(getLazyApparatus('app-lab-table')).toBeDefined();
    expect(hasApparatus('app-botany-bench')).toBe(true);
    expect(getApparatusRegistration('app-botany-bench')?.name).toBe('Botany Bench');
    expect(getApparatusLoader('app-botany-bench')).toBeTypeOf('function');
    expect(getLazyApparatus('app-botany-bench')).toBeDefined();
    expect(hasApparatus('app-unknown')).toBe(false);
    expect(getLazyApparatus(null)).toBeUndefined();
  });

  it('registers a lazy mock apparatus, caches React.lazy identity, and unregisters cleanly', async () => {
    const loader = async () => ({ default: MockApparatus });

    registerApparatus({
      id: MOCK_ID,
      name: 'Mock Bench',
      description: 'Minimal contract test apparatus.',
      loader,
    });

    expect(hasApparatus(MOCK_ID)).toBe(true);
    expect(listApparatusIds()).toContain(MOCK_ID);
    expect(getApparatusRegistration(MOCK_ID)?.name).toBe('Mock Bench');
    expect(getApparatusLoader(MOCK_ID)).toBe(loader);

    const firstLazy = getLazyApparatus(MOCK_ID);
    const secondLazy = getLazyApparatus(MOCK_ID);
    expect(firstLazy).toBeDefined();
    expect(firstLazy).toBe(secondLazy);

    const loaded = await loader();
    expect(loaded.default).toBe(MockApparatus);

    // Re-registering invalidates the cached lazy wrapper cleanly.
    registerApparatus({
      id: MOCK_ID,
      name: 'Mock Bench v2',
      description: 'Updated mock loader.',
      loader: async () => ({ default: MockApparatus }),
    });
    const replacedLazy = getLazyApparatus(MOCK_ID);
    expect(replacedLazy).toBeDefined();
    expect(replacedLazy).not.toBe(firstLazy);

    unregisterApparatus(MOCK_ID);
    expect(hasApparatus(MOCK_ID)).toBe(false);
    expect(getLazyApparatus(MOCK_ID)).toBeUndefined();
  });

  it('resolves known labels and falls back cleanly', () => {
    expect(getApparatusLabel('app-vernier-callipers', 'Fallback')).toBe('Vernier Callipers');
    expect(getApparatusLabel('app-screw-gauge', 'Fallback')).toBe('Screw Gauge');
    expect(getApparatusLabel('app-spherometer', 'Fallback')).toBe('Spherometer');
    expect(getApparatusLabel('app-circuit-bench', 'Fallback')).toBe('Circuit Bench');
    expect(getApparatusLabel('app-metre-bridge', 'Fallback')).toBe('Metre Bridge');
    expect(getApparatusLabel('app-optical-bench', 'Fallback')).toBe('Optical Bench');
    expect(getApparatusLabel('app-test-tube-rack', 'Fallback')).toBe('Test Tube Rack & Reagent Bench');
    expect(getApparatusLabel('app-balance-scale', 'Fallback')).toBe('Balance & Scale Bench');
    expect(getApparatusLabel('app-oscillation-rig', 'Fallback')).toBe('Oscillation Rig');
    expect(getApparatusLabel('app-lab-table', 'Fallback')).toBe('Lab Table');
    expect(getApparatusLabel('app-botany-bench', 'Fallback')).toBe('Botany Bench');
    expect(getApparatusLabel('custom-id', 'Fallback')).toBe('custom-id');
    expect(getApparatusLabel(null, 'Fallback')).toBe('Fallback');
  });
});
