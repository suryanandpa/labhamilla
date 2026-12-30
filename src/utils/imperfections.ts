import type { ImperfectionFlags, ImperfectionKey } from '@/types';
import { IMPERFECTION_KEYS } from '@/types';

/** Every imperfection off: the clean, ideal apparatus used by default in Exam Test. */
export const NO_IMPERFECTIONS: ImperfectionFlags = {
  zeroError: false,
  parallaxOffset: false,
  reactionDelay: false,
  buretteOvershoot: false,
};

export function flagsFromKeys(keys: readonly ImperfectionKey[]): ImperfectionFlags {
  return {
    zeroError: keys.includes('zeroError'),
    parallaxOffset: keys.includes('parallaxOffset'),
    reactionDelay: keys.includes('reactionDelay'),
    buretteOvershoot: keys.includes('buretteOvershoot'),
  };
}

/** Type guard used when restoring the persisted master toggle from localStorage. */
export function isImperfectionFlags(value: unknown): value is ImperfectionFlags {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return IMPERFECTION_KEYS.every((key) => typeof record[key] === 'boolean');
}
