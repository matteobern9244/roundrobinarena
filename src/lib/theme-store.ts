// Stato del tema condiviso da tutte le pagine (incluse 404 ed errore).
// Vive fuori da React (si legge con useSyncExternalStore) e resta allineato
// tra schede tramite l'evento `storage` e `prefers-color-scheme`.

export type Theme = "light" | "dark";
/** "system" = nessuna preferenza salvata, segue prefers-color-scheme. */
export type ThemeMode = Theme | "system";

export const THEME_STORAGE_KEY = "pp-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

export type ThemeSnapshot = {
  /** Preferenza utente: "light" | "dark" | "system". */
  readonly mode: ThemeMode;
  /** Tema risolto e applicato. */
  readonly theme: Theme;
};

/** Accesso a preferenza salvata e tema di sistema. Nessun metodo lancia. */
export type ThemeStorage = {
  read: () => string | null;
  write: (mode: Theme) => void;
  remove: () => void;
  systemPrefersDark: () => boolean;
  onExternalChange: (listener: () => void) => () => void;
  onSystemChange: (listener: () => void) => () => void;
};

export type ThemeStore = {
  getSnapshot: () => ThemeSnapshot;
  subscribe: (listener: () => void) => () => void;
  setMode: (mode: ThemeMode) => void;
  toggle: () => void;
};

export function parseThemeMode(raw: string | null): ThemeMode {
  return raw === "light" || raw === "dark" ? raw : "system";
}

export function resolveTheme(mode: ThemeMode, systemDark: boolean): Theme {
  if (mode === "light" || mode === "dark") return mode;
  return systemDark ? "dark" : "light";
}

export function createThemeStore(storage: ThemeStorage): ThemeStore {
  const listeners = new Set<() => void>();
  let snapshot: ThemeSnapshot | null = null;

  const compute = (): ThemeSnapshot => {
    const mode = parseThemeMode(storage.read());
    const theme = resolveTheme(mode, storage.systemPrefersDark());
    return { mode, theme };
  };

  const getSnapshot = (): ThemeSnapshot => {
    snapshot ??= compute();
    return snapshot;
  };

  const publish = (next: ThemeSnapshot) => {
    if (snapshot && snapshot.mode === next.mode && snapshot.theme === next.theme) return;
    snapshot = next;
    listeners.forEach((notify) => notify());
  };

  const reload = () => publish(compute());

  let stopExternal: (() => void) | null = null;
  let stopSystem: (() => void) | null = null;

  const setMode = (mode: ThemeMode) => {
    if (mode === "system") storage.remove();
    else storage.write(mode);
    publish({ mode, theme: resolveTheme(mode, storage.systemPrefersDark()) });
  };

  return {
    getSnapshot,

    subscribe(listener) {
      listeners.add(listener);
      stopExternal ??= storage.onExternalChange(reload);
      stopSystem ??= storage.onSystemChange(reload);
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        stopExternal?.();
        stopExternal = null;
        stopSystem?.();
        stopSystem = null;
      };
    },

    setMode,

    toggle() {
      const current = getSnapshot();
      setMode(current.theme === "dark" ? "light" : "dark");
    },
  };
}

const isBrowser = typeof window !== "undefined";

export const browserThemeStorage: ThemeStorage = {
  read() {
    if (!isBrowser) return null;
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      return null;
    }
  },

  write(mode) {
    if (!isBrowser) return;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      /* ignore quota / privacy */
    }
  },

  remove() {
    if (!isBrowser) return;
    try {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  },

  systemPrefersDark() {
    if (!isBrowser || typeof window.matchMedia !== "function") return true;
    return window.matchMedia(DARK_QUERY).matches;
  },

  onExternalChange(listener) {
    if (!isBrowser) return () => {};
    const handle = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY || event.key === null) listener();
    };
    window.addEventListener("storage", handle);
    return () => window.removeEventListener("storage", handle);
  },

  onSystemChange(listener) {
    if (!isBrowser || typeof window.matchMedia !== "function") return () => {};
    const mql = window.matchMedia(DARK_QUERY);
    mql.addEventListener("change", listener);
    return () => mql.removeEventListener("change", listener);
  },
};
