/** Visual themes. Warm Light is the default on first visit (DESIGN.md v3.0). */
export type Theme = 'light' | 'dark';

export interface AppConfig {
  name: string;
  version: string;
  /** Public GitHub repository URL used for "Spot an Exam Error" links and attribution. */
  githubRepoUrl: string;
  githubRepoIsPlaceholder: boolean;
  storageKeys: {
    theme: string;
    imperfections: string;
    /** sessionStorage flag for the one-shot stale-chunk reload guard. */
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
  version: '1.0.0',
  githubRepoUrl: 'https://github.com/suryanandpa/labhamilla',
  githubRepoIsPlaceholder: false,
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
