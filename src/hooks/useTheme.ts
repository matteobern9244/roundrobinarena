import { useEffect, useSyncExternalStore } from "react";

import { useHydrated } from "@/hooks/useHydrated";
import {
  browserThemeStorage,
  createThemeStore,
  type Theme,
  type ThemeMode,
  type ThemeSnapshot,
} from "@/lib/theme-store";

export type { Theme, ThemeMode };

const META_THEME_COLOR_LIGHT = "#fafafa";
const META_THEME_COLOR_DARK = "#0a0a14";

const SERVER_SNAPSHOT: ThemeSnapshot = { mode: "system", theme: "dark" };
const themeStore = createThemeStore(browserThemeStorage);

function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
  // Aggiorna meta theme-color (status bar PWA / Chrome mobile)
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])');
  if (meta) {
    meta.content = theme === "dark" ? META_THEME_COLOR_DARK : META_THEME_COLOR_LIGHT;
  }
}

export type UseThemeResult = {
  /** Tema attualmente applicato (risolto). */
  theme: Theme;
  /** Preferenza utente: "light" | "dark" | "system". */
  mode: ThemeMode;
  /** Forza un tema specifico o torna a "system". */
  setMode: (m: ThemeMode) => void;
  /** Toggle binario light↔dark (forza, esce da system). */
  toggle: () => void;
};

/**
 * Legge lo store condiviso del tema. SSR-safe: durante il rendering lato server
 * e l'idratazione restituisce sempre "dark", coerente con `<html class="dark">`
 * in RootShell, per evitare hydration mismatch.
 */
export function useTheme(): UseThemeResult {
  const hydrated = useHydrated();
  const snapshot = useSyncExternalStore(
    themeStore.subscribe,
    themeStore.getSnapshot,
    () => SERVER_SNAPSHOT,
  );
  const current = hydrated ? snapshot : SERVER_SNAPSHOT;

  return {
    theme: current.theme,
    mode: current.mode,
    setMode: themeStore.setMode,
    toggle: themeStore.toggle,
  };
}

/**
 * Sincronizza classe `dark` su `<html>` e meta `theme-color` con lo store del
 * tema. Montato una sola volta in RootShell così anche 404 ed errori rispettano
 * la preferenza salvata o di sistema.
 */
export function useThemeSync(): void {
  const hydrated = useHydrated();
  const { theme } = useTheme();

  useEffect(() => {
    if (hydrated) applyTheme(theme);
  }, [hydrated, theme]);
}
