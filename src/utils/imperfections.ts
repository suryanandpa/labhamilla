import type { ImperfectionFlags } from '@/types';

/** Every imperfection off: the clean, ideal apparatus permanently used across all modes. */
export const NO_IMPERFECTIONS: ImperfectionFlags = {
  zeroError: false,
  parallaxOffset: false,
  reactionDelay: false,
  buretteOvershoot: false,
};
