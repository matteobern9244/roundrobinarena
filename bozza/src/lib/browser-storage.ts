// Il torneo in localStorage. Gli errori del browser (spazio esaurito, archiviazione
// bloccata) diventano valori: chi chiama decide che cosa mostrare.

import { STORAGE_KEY } from "./tournament-storage";
import type { TournamentStorage } from "./tournament-store";

export const browserTournamentStorage: TournamentStorage = {
  read() {
    try {
      return window.localStorage.getItem(STORAGE_KEY);
    } catch {
      return null; // archiviazione bloccata: come se non ci fosse nulla di salvato
    }
  },

  write(raw) {
    try {
      window.localStorage.setItem(STORAGE_KEY, raw);
      return true;
    } catch {
      return false;
    }
  },

  remove() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Archiviazione bloccata: non c'è nulla di salvato da togliere.
    }
  },

  onExternalChange(listener) {
    // `key` è null quando un'altra scheda svuota tutto l'archivio del sito.
    const handle = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) listener();
    };
    window.addEventListener("storage", handle);
    return () => window.removeEventListener("storage", handle);
  },
};
