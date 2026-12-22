// Formato salvato del torneo: { players, matches }, leggibile anche dalla versione precedente
// dell'app, che dopo un ritorno indietro deve poter mostrare e continuare lo stesso torneo.
// Per questo la scrittura usa i suoi id, con i nomi dei giocatori, e fino a 12 giocatori salva
// tutte le partite del calendario; oltre, solo quelle con dati.
// La lettura ricollega ogni partita al calendario tramite la COPPIA di giocatori, non
// tramite l'id: così valgono sia i tornei salvati quando gli id contenevano i nomi, sia
// quelli in cui una rinomina aveva lasciato id non più corrispondenti ai nomi.

import {
  generateRound,
  rebuildLiveRounds,
  scheduleSize,
  validatePlayers,
  WIN_SCORE,
  withWinner,
  type Match,
  type ServerSide,
  type TournamentState,
} from "./tournament";

export const STORAGE_KEY = "pp-tournament-v1";

/**
 * Quanti giocatori ammetteva la versione precedente. Non limita la rosa: fin qui un torneo può
 * essere nato lì, e lì l'elenco salvato deve essere completo perché un punteggio nuovo resti.
 */
const PREVIOUS_VERSION_MAX_PLAYERS = 12;

type SavedResult = Pick<Match, "p1" | "p2" | "score1" | "score2"> & { firstServer?: ServerSide };

export function encodeTournament(state: TournamentState): string {
  const { players, matches } = state;
  const saved =
    players.length <= PREVIOUS_VERSION_MAX_PLAYERS
      ? rebuildLiveRounds(players, matches).flatMap((r) => r.matches)
      : matches;
  return JSON.stringify({
    players,
    matches: saved.map((m) => ({ ...m, id: previousVersionId(m) })),
  });
}

/** L'id che la versione precedente ricava dal calendario: turno e nomi in ordine alfabetico. */
function previousVersionId({ round, p1, p2 }: Match): string {
  const [first, second] = [p1, p2].sort();
  return `r${round}-${first}__${second}`;
}

/** Legge un torneo salvato. `null` se manca, è illeggibile o non ha una rosa valida. */
export function decodeTournament(raw: string | null): TournamentState | null {
  if (raw === null) return null;
  const data = parseJson(raw);
  if (!isRecord(data) || !isNameList(data.players) || !Array.isArray(data.matches)) return null;
  if (validatePlayers(data.players) !== null) return null;
  return { players: data.players, matches: linkToSchedule(data.players, data.matches) };
}

function linkToSchedule(players: string[], saved: unknown[]): Match[] {
  const pending = new Map<string, SavedResult>();
  for (const entry of saved) {
    const result = readResult(entry);
    if (result) pending.set(pairKey(result.p1, result.p2), result);
  }

  const linked: Match[] = [];
  const { rounds } = scheduleSize(players.length);
  for (let round = 1; round <= rounds && pending.size > 0; round++) {
    for (const match of generateRound(players, round).matches) {
      const key = pairKey(match.p1, match.p2);
      const result = pending.get(key);
      if (!result) continue;
      pending.delete(key);
      linked.push(withWinner({ ...match, ...onSideOf(match, result) }));
    }
  }
  return linked;
}

/** Punteggi e servizio dal lato giusto, anche se la coppia era salvata nell'ordine inverso. */
function onSideOf(match: Match, saved: SavedResult) {
  const { score1, score2, firstServer } = saved;
  if (saved.p1 === match.p1) return { score1, score2, firstServer };
  const opposite = { p1: "p2", p2: "p1" } as const;
  return {
    score1: score2,
    score2: score1,
    firstServer: firstServer && opposite[firstServer],
  };
}

function readResult(entry: unknown): SavedResult | null {
  if (!isRecord(entry)) return null;
  const { p1, p2, score1, score2, firstServer } = entry;
  if (typeof p1 !== "string" || typeof p2 !== "string") return null;
  if (!isScore(score1) || !isScore(score2)) return null;
  const result = {
    p1,
    p2,
    score1,
    score2,
    firstServer: isServerSide(firstServer) ? firstServer : undefined,
  };
  return score1 !== "" || score2 !== "" || result.firstServer ? result : null;
}

/** Chiave della coppia, uguale nei due ordini e senza ambiguità qualunque carattere abbiano i nomi. */
function pairKey(a: string, b: string): string {
  return JSON.stringify([a, b].sort());
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null; // salvataggio troncato o illeggibile: equivale a nessun torneo
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNameList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((name) => typeof name === "string");
}

function isScore(value: unknown): value is string {
  return typeof value === "string" && /^\d{0,2}$/.test(value) && Number(value) <= WIN_SCORE;
}

function isServerSide(value: unknown): value is ServerSide {
  return value === "p1" || value === "p2";
}
