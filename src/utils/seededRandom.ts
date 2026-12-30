/**
 * Deterministic PRNG helpers (DEC-012).
 * Exam Mode unknowns are rolled ONCE per attempt from these helpers — never `Math.random()`
 * inside render bodies — so grading, replay and bug reports are reproducible from the seed.
 */

/** Mulberry32: small, fast, well-distributed 32-bit PRNG returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rolls a fresh non-zero 32-bit seed for a new Exam Mode attempt (call from event handlers). */
export function rollExamSeed(): number {
  try {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    const value = buf[0] ?? 0;
    return value === 0 ? 1 : value;
  } catch {
    const now = Date.now();
    const perf = typeof performance !== 'undefined' ? Math.floor(performance.now() * 1000) : 0;
    return ((now ^ perf) >>> 0) || 1;
  }
}

/** Stable, human-readable attempt ID shown in the Exam status strip (e.g. `LHM-3F9A2C1B`). */
export function formatAttemptId(seed: number): string {
  return `LHM-${(seed >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

/** Integer in [min, max] (inclusive) derived from an rng function. */
export function randomInt(rng: () => number, min: number, max: number): number {
  if (max <= min) return min;
  return min + Math.floor(rng() * (max - min + 1));
}

/** Picks an element from a non-empty list using the supplied rng. */
export function pickOne<T>(rng: () => number, items: readonly T[]): T {
  if (items.length === 0) throw new Error('pickOne requires at least one item');
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index] as T;
}
