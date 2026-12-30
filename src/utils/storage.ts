/**
 * Safe typed localStorage wrapper.
 * Private browsing / locked-down mobile WebViews can throw on ANY localStorage access,
 * so every call is guarded and falls back to an in-memory map for the current session.
 */

const memoryFallback = new Map<string, string>();

let probed: boolean | null = null;

function backend(): Storage | null {
  if (typeof window === 'undefined') return null;
  if (probed === false) return null;
  try {
    const storage = window.localStorage;
    const probeKey = '__labhamilla_probe__';
    storage.setItem(probeKey, '1');
    storage.removeItem(probeKey);
    probed = true;
    return storage;
  } catch {
    probed = false;
    return null;
  }
}

export const safeStorage = {
  getString(key: string, fallback: string): string {
    const store = backend();
    if (store) {
      try {
        const value = store.getItem(key);
        if (value !== null) return value;
      } catch {
        /* fall through to memory */
      }
    }
    return memoryFallback.get(key) ?? fallback;
  },

  setString(key: string, value: string): void {
    memoryFallback.set(key, value);
    const store = backend();
    if (!store) return;
    try {
      store.setItem(key, value);
    } catch {
      /* quota or privacy error — memory fallback already holds the value */
    }
  },

  remove(key: string): void {
    memoryFallback.delete(key);
    const store = backend();
    if (!store) return;
    try {
      store.removeItem(key);
    } catch {
      /* ignore */
    }
  },

  /** Reads JSON and validates it with `isValid`; returns `fallback` on any failure. */
  getJson<T>(key: string, fallback: T, isValid: (value: unknown) => value is T): T {
    const raw = this.getString(key, '');
    if (!raw) return fallback;
    try {
      const parsed: unknown = JSON.parse(raw);
      return isValid(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  },

  setJson(key: string, value: unknown): void {
    try {
      this.setString(key, JSON.stringify(value));
    } catch {
      /* value was not serialisable — ignore rather than crash the UI */
    }
  },
};

/** Type guard helper for one of a fixed set of string literals. */
export function isOneOf<T extends string>(allowed: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}
