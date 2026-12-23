// Turni aperti nella tab Partite. L'apertura è una scelta registrata, mai ricavata da «turno
// completo»: digitando un punteggio una partita può risultare conclusa per un attimo, e il turno
// non deve chiudersi sotto le dita.
// Ogni passaggio restituisce lo stesso oggetto quando non cambia nulla.

/** Fino a questo numero di giocatori i turni restano tutti aperti e la tab non ha filtro né pulsante. */
export const ALL_ROUNDS_OPEN_UP_TO = 12;

export function hasCollapsibleRounds(playerCount: number): boolean {
  return playerCount > ALL_ROUNDS_OPEN_UP_TO;
}

export type OpenRounds = {
  /** L'ultimo turno in corso visto, o `null` a torneo finito. */
  readonly current: number | null;
  readonly open: ReadonlySet<number>;
};

/** Aperto soltanto il turno in corso. */
export function onlyCurrentOpen(current: number | null): OpenRounds {
  return { current, open: new Set(current === null ? [] : [current]) };
}

/** Quando il turno in corso cambia si apre anche il nuovo; non se ne chiude nessuno. */
export function followCurrentRound(rounds: OpenRounds, current: number | null): OpenRounds {
  if (current === rounds.current) return rounds;
  const followed = { ...rounds, current };
  return current === null ? followed : openRound(followed, current);
}

export function openRound(rounds: OpenRounds, round: number): OpenRounds {
  return rounds.open.has(round) ? rounds : { ...rounds, open: new Set(rounds.open).add(round) };
}

export function toggleRound(rounds: OpenRounds, round: number): OpenRounds {
  const open = new Set(rounds.open);
  if (!open.delete(round)) open.add(round);
  return { ...rounds, open };
}
