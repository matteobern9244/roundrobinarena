// Stato del torneo condiviso da tutte le pagine, con il salvataggio come effetto esplicito.
// Vive fuori da React (si legge con useSyncExternalStore): se il telefono rifiuta il
// salvataggio il torneo resta comunque in memoria mentre si cambia pagina.

import { decodeTournament, encodeTournament } from "./tournament-storage";
import type { TournamentState } from "./tournament";

/** Dove si conserva il torneo. Nessun metodo lancia: gli errori diventano valori. */
export type TournamentStorage = {
  read: () => string | null;
  /** `false` se il salvataggio non è riuscito (spazio esaurito, archiviazione bloccata). */
  write: (raw: string) => boolean;
  remove: () => void;
  /** Avvisa quando un'altra scheda cambia il torneo. Restituisce la funzione per smettere. */
  onExternalChange: (listener: () => void) => () => void;
};

export type TournamentSnapshot = {
  readonly state: TournamentState | null;
  /** Cresce a ogni salvataggio riuscito. */
  readonly saves: number;
  readonly saveFailed: boolean;
};

export type TournamentStore = {
  getSnapshot: () => TournamentSnapshot;
  subscribe: (listener: () => void) => () => void;
  /** Applica una modifica e la salva. Se la modifica non cambia nulla non salva e non avvisa. */
  change: (edit: (state: TournamentState | null) => TournamentState | null) => void;
};

export function createTournamentStore(storage: TournamentStorage): TournamentStore {
  const listeners = new Set<() => void>();
  let snapshot: TournamentSnapshot | null = null;

  const getSnapshot = () => {
    snapshot ??= { state: decodeTournament(storage.read()), saves: 0, saveFailed: false };
    return snapshot;
  };

  const publish = (next: TournamentSnapshot) => {
    snapshot = next;
    listeners.forEach((notify) => notify());
  };

  // Dopo la rilettura memoria e archivio coincidono: non resta nulla di non salvato.
  const reload = () => {
    const { saves } = getSnapshot();
    publish({ state: decodeTournament(storage.read()), saves, saveFailed: false });
  };

  let stopWatching: (() => void) | null = null;

  return {
    getSnapshot,

    subscribe(listener) {
      listeners.add(listener);
      stopWatching ??= storage.onExternalChange(reload);
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        stopWatching?.();
        stopWatching = null;
      };
    },

    change(edit) {
      const previous = getSnapshot();
      const state = edit(previous.state);
      if (state === previous.state) return;
      if (state === null) {
        storage.remove();
        publish({ ...previous, state, saveFailed: false });
        return;
      }
      const saved = storage.write(encodeTournament(state));
      publish({ state, saves: previous.saves + (saved ? 1 : 0), saveFailed: !saved });
    },
  };
}
