/** Visual themes. Warm Light is the default on first visit (DESIGN.md v3.0). */
export type Theme = 'light' | 'dark';

export interface AppConfig {
  name: string;
  version: string;
  /** PLACEHOLDER (DEC-018): swap for the live repository slug before public release. */
  githubRepoUrl: string;
  githubRepoIsPlaceholder: boolean;
  storageKeys: {
    theme: string;
    imperfections: string;
    /** sessionStorage flag for the one-shot stale-chunk reload guard (DEC-021). */
    chunkReloaded: string;
    /** Persisted global Web Audio mute toggle. */
    sfxMuted: string;
    /** Persisted 3-tier Roast Dial choice. */
    roastTier: string;
  };
  defaults: {
    theme: Theme;
  };
}

export const APP_CONFIG: AppConfig = {
  name: 'Labhamilla',
  version: '0.1.0',
  githubRepoUrl: 'https://github.com/labhamilla/labhamilla',
  githubRepoIsPlaceholder: true,
  storageKeys: {
    theme: 'labhamilla.theme',
    imperfections: 'labhamilla.imperfections',
    chunkReloaded: 'labhamilla.chunkReloaded',
    sfxMuted: 'labhamilla.sfxMuted',
    roastTier: 'labhamilla.roastTier',
  },
  defaults: {
    theme: 'light',
  },
};
