import { describe, expect, it, vi } from "vitest";

import { createThemeStore, parseThemeMode, resolveTheme, type ThemeStorage } from "./theme-store";

function createFakeStorage(initial: string | null = null, initialSystemDark = true) {
  let stored: string | null = initial;
  let systemDark = initialSystemDark;
  let externalListener: (() => void) | null = null;
  let systemListener: (() => void) | null = null;
  const stopExternal = vi.fn(() => {
    externalListener = null;
  });
  const stopSystem = vi.fn(() => {
    systemListener = null;
  });

  const storage: ThemeStorage = {
    read: () => stored,
    write: (mode) => {
      stored = mode;
    },
    remove: () => {
      stored = null;
    },
    systemPrefersDark: () => systemDark,
    onExternalChange: (listener) => {
      externalListener = listener;
      return stopExternal;
    },
    onSystemChange: (listener) => {
      systemListener = listener;
      return stopSystem;
    },
  };

  return {
    storage,
    getStored: () => stored,
    setStoredExternally(next: string | null) {
      stored = next;
      externalListener?.();
    },
    setSystemDark(next: boolean) {
      systemDark = next;
      systemListener?.();
    },
    stopExternal,
    stopSystem,
  };
}

describe("parseThemeMode e resolveTheme", () => {
  it("interpreta light/dark e ripiega su system per valori mancanti o invalidi", () => {
    expect(parseThemeMode("light")).toBe("light");
    expect(parseThemeMode("dark")).toBe("dark");
    expect(parseThemeMode(null)).toBe("system");
    expect(parseThemeMode("auto")).toBe("system");
  });

  it("risolve il tema esplicito o segue il sistema", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
});

describe("createThemeStore", () => {
  it("legge system quando lo storage è vuoto o invalido e segue prefers-color-scheme", () => {
    const fake = createFakeStorage("bogus", false);
    const store = createThemeStore(fake.storage);
    expect(store.getSnapshot()).toEqual({ mode: "system", theme: "light" });
  });

  it("legge il tema salvato ignorando prefers-color-scheme", () => {
    const fake = createFakeStorage("light", true);
    const store = createThemeStore(fake.storage);
    expect(store.getSnapshot()).toEqual({ mode: "light", theme: "light" });
  });

  it("setMode salva o rimuove la chiave e notifica solo se cambia", () => {
    const fake = createFakeStorage(null, true);
    const store = createThemeStore(fake.storage);
    const notify = vi.fn();
    store.subscribe(notify);

    const initial = store.getSnapshot();
    store.setMode("light");
    expect(fake.getStored()).toBe("light");
    expect(store.getSnapshot()).toEqual({ mode: "light", theme: "light" });
    expect(notify).toHaveBeenCalledTimes(1);

    const afterLight = store.getSnapshot();
    store.setMode("light");
    expect(store.getSnapshot()).toBe(afterLight);
    expect(notify).toHaveBeenCalledTimes(1);

    store.setMode("system");
    expect(fake.getStored()).toBeNull();
    expect(store.getSnapshot()).toEqual({ mode: "system", theme: "dark" });
    expect(store.getSnapshot()).not.toBe(initial);
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it("toggle alterna light e dark e persiste la scelta", () => {
    const fake = createFakeStorage(null, true);
    const store = createThemeStore(fake.storage);
    store.toggle();
    expect(fake.getStored()).toBe("light");
    expect(store.getSnapshot()).toEqual({ mode: "light", theme: "light" });
    store.toggle();
    expect(fake.getStored()).toBe("dark");
    expect(store.getSnapshot()).toEqual({ mode: "dark", theme: "dark" });
  });

  it("segue le variazioni di prefers-color-scheme solo quando mode è system", () => {
    const fake = createFakeStorage(null, true);
    const store = createThemeStore(fake.storage);
    const notify = vi.fn();
    store.subscribe(notify);

    fake.setSystemDark(false);
    expect(store.getSnapshot()).toEqual({ mode: "system", theme: "light" });
    expect(notify).toHaveBeenCalledTimes(1);

    store.setMode("dark");
    notify.mockClear();

    const snap = store.getSnapshot();
    fake.setSystemDark(true);
    fake.setSystemDark(false);
    expect(store.getSnapshot()).toBe(snap);
    expect(notify).not.toHaveBeenCalled();
  });

  it("si riallinea su evento storage esterno e mantiene il riferimento se invariato", () => {
    const fake = createFakeStorage("dark", true);
    const store = createThemeStore(fake.storage);
    const notify = vi.fn();
    store.subscribe(notify);

    const before = store.getSnapshot();
    fake.setStoredExternally("dark");
    expect(store.getSnapshot()).toBe(before);
    expect(notify).not.toHaveBeenCalled();

    fake.setStoredExternally("light");
    expect(store.getSnapshot()).toEqual({ mode: "light", theme: "light" });
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it("rilascia i listener esterni quando l'ultimo subscriber si disiscrive", () => {
    const fake = createFakeStorage(null, true);
    const store = createThemeStore(fake.storage);
    const unsub1 = store.subscribe(() => {});
    const unsub2 = store.subscribe(() => {});

    unsub1();
    expect(fake.stopExternal).not.toHaveBeenCalled();
    expect(fake.stopSystem).not.toHaveBeenCalled();

    unsub2();
    expect(fake.stopExternal).toHaveBeenCalledTimes(1);
    expect(fake.stopSystem).toHaveBeenCalledTimes(1);
  });
});
