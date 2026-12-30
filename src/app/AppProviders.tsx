import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { APP_CONFIG, type Theme } from '@/app/config';
import {
  DEFAULT_ROAST_TIER,
  ROAST_COPY,
  ROAST_TIERS,
  type RoastLines,
  type RoastTier,
} from '@/data/roastCopy';
import { playSfx, setSfxMuted, type SfxName } from '@/utils/sfx';
import { isOneOf, safeStorage } from '@/utils/storage';

const THEMES = ['light', 'dark'] as const satisfies readonly Theme[];

/* ---------------------------------- Theme --------------------------------- */

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveInitialTheme(): Theme {
  const saved = safeStorage.getString(APP_CONFIG.storageKeys.theme, '');
  return isOneOf(THEMES, saved) ? saved : APP_CONFIG.defaults.theme;
}

/* ----------------------------------- SFX ---------------------------------- */

interface SfxContextValue {
  muted: boolean;
  setMuted: (muted: boolean) => void;
  toggleMuted: () => void;
  play: (name: SfxName) => void;
}

const SfxContext = createContext<SfxContextValue | null>(null);

function resolveInitialMuted(): boolean {
  return safeStorage.getString(APP_CONFIG.storageKeys.sfxMuted, '0') === '1';
}

/* ------------------------------- Roast Dial ------------------------------- */

interface RoastContextValue {
  tier: RoastTier;
  setTier: (tier: RoastTier) => void;
  roast: RoastLines;
}

const RoastContext = createContext<RoastContextValue | null>(null);

function resolveInitialRoast(): RoastTier {
  const saved = safeStorage.getString(APP_CONFIG.storageKeys.roastTier, '');
  return isOneOf(ROAST_TIERS, saved) ? saved : DEFAULT_ROAST_TIER;
}

/* -------------------------------- Provider -------------------------------- */

export function AppProviders({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(resolveInitialTheme);
  const [muted, setMutedState] = useState<boolean>(resolveInitialMuted);
  const [tier, setTierState] = useState<RoastTier>(resolveInitialRoast);

  // Theme: keep <html data-theme> and localStorage in sync with React state.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    safeStorage.setString(APP_CONFIG.storageKeys.theme, theme);
  }, [theme]);

  // SFX mirror: the audio module reads a module-level flag so playSfx stays a plain function.
  useEffect(() => {
    setSfxMuted(muted);
    safeStorage.setString(APP_CONFIG.storageKeys.sfxMuted, muted ? '1' : '0');
  }, [muted]);

  // Roast Dial: persisted, validated against the three allowed tiers.
  useEffect(() => {
    safeStorage.setString(APP_CONFIG.storageKeys.roastTier, tier);
  }, [tier]);

  // Reaching a mounted app means the chunk graph loaded cleanly, so re-arm the
  // one-shot stale-chunk reload guard for the next deploy (DEC-021).
  useEffect(() => {
    try {
      window.sessionStorage.removeItem(APP_CONFIG.storageKeys.chunkReloaded);
    } catch {
      /* private mode or blocked storage: nothing to clear */
    }
  }, []);

  const setTheme = useCallback((next: Theme) => setThemeState(next), []);
  const toggleTheme = useCallback(
    () => setThemeState((previous) => (previous === 'dark' ? 'light' : 'dark')),
    [],
  );

  const setMuted = useCallback((next: boolean) => setMutedState(next), []);
  const toggleMuted = useCallback(() => setMutedState((previous) => !previous), []);
  const play = useCallback((name: SfxName) => playSfx(name), []);

  const setTier = useCallback((next: RoastTier) => setTierState(next), []);

  const themeValue = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  );

  const sfxValue = useMemo<SfxContextValue>(
    () => ({ muted, setMuted, toggleMuted, play }),
    [muted, setMuted, toggleMuted, play],
  );

  const roastValue = useMemo<RoastContextValue>(
    () => ({ tier, setTier, roast: ROAST_COPY[tier] }),
    [tier, setTier],
  );

  return (
    <ThemeContext.Provider value={themeValue}>
      <SfxContext.Provider value={sfxValue}>
        <RoastContext.Provider value={roastValue}>{children}</RoastContext.Provider>
      </SfxContext.Provider>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside <AppProviders>');
  return context;
}

export function useSfx(): SfxContextValue {
  const context = useContext(SfxContext);
  if (!context) throw new Error('useSfx must be used inside <AppProviders>');
  return context;
}

export function useRoast(): RoastContextValue {
  const context = useContext(RoastContext);
  if (!context) throw new Error('useRoast must be used inside <AppProviders>');
  return context;
}
