import { useSyncExternalStore } from "react";

import { browserTournamentStorage } from "@/lib/browser-storage";
import {
  assignFirstServer,
  clearResults,
  newTournament,
  recordScore,
  renamePlayers,
  type Match,
  type ScoreField,
  type ServerSide,
  type TournamentState,
} from "@/lib/tournament";
import { createTournamentStore, type TournamentSnapshot } from "@/lib/tournament-store";
import { useHydrated } from "@/hooks/useHydrated";

// Un solo store per tutte le pagine. Sul server non viene mai letto né modificato.
const store = createTournamentStore(browserTournamentStorage);

const SERVER_SNAPSHOT: TournamentSnapshot = { state: null, saves: 0, saveFailed: false };

/** Le azioni non cambiano mai identità: si possono passare a componenti memoizzati. */
const actions = {
  /** Avvia un torneo nuovo con questa rosa, al posto di quello eventualmente in corso. */
  startTournament: (players: string[]) => store.change(() => newTournament(players)),
  clearTournament: () => store.change(() => null),
  resetScores: () => store.change((state) => state && clearResults(state)),
  renamePlayers: (names: string[]) => store.change((state) => state && renamePlayers(state, names)),
  changeScore: (match: Match, field: ScoreField, value: string) =>
    store.change((state) => state && recordScore(state, match, field, value)),
  assignServer: (match: Match, server: ServerSide) =>
    store.change((state) => state && assignFirstServer(state, match, server)),
};

export type UseTournament = typeof actions & {
  /** `false` sul server e durante l'idratazione: lo stato salvato non è ancora stato letto. */
  loaded: boolean;
  state: TournamentState | null;
  /** Numero di salvataggi riusciti da quando l'app è aperta. */
  saves: number;
  saveFailed: boolean;
};

export function useTournament(): UseTournament {
  const loaded = useHydrated();
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, () => SERVER_SNAPSHOT);
  return { loaded, ...snapshot, ...actions };
}
