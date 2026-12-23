// Dominio del torneo: tipi, costanti, calendario round-robin, punteggi e classifica.

export const WIN_SCORE = 11;
export const MIN_PLAYERS = 2;
export const MAX_NAME_LENGTH = 18;

// 12 colori predefiniti, assegnati per posizione nella rosa. Oltre il dodicesimo
// giocatore i colori si generano (vedi `playerColor`).
export const PLAYER_COLORS = [
  "#ff6b35", // arancio
  "#00d9ff", // ciano
  "#7fff00", // verde lime
  "#ff2d87", // magenta
  "#ffd700", // oro
  "#bf7fff", // viola
  "#ffb085", // rosa pesca
  "#85d8ff", // azzurro ghiaccio
  "#ff4d4d", // rosso vivo
  "#39ff14", // verde neon
  "#ff00ff", // fucsia
  "#00ffff", // ciano brillante
];

export const MEDALS = ["🥇", "🥈", "🥉"];

export const DEFAULT_PLAYERS = ["Fabio", "Matteo", "Christian", "Cristina", "Daniele", "Adriano"];

export type ServerSide = "p1" | "p2";
export type ScoreField = "score1" | "score2";

export type Match = {
  /** Posizione nel calendario ("r2-m1"): non contiene i nomi, quindi una rinomina non la cambia. */
  id: string;
  round: number;
  p1: string;
  p2: string;
  score1: string;
  score2: string;
  winner: string | null;
  /** Chi ha vinto il punto fittizio iniziale "per la palla". Modificabile solo a 0–0. */
  firstServer?: ServerSide | null;
};

/** Ciò che si può fare su una partita dalla tab Partite. */
export type MatchActions = {
  onScoreChange: (match: Match, field: ScoreField, value: string) => void;
  onAssignServer: (match: Match, server: ServerSide) => void;
};

export const SERVE_SWITCH_EVERY = 5;

/** Punti totali "veri" giocati nel match (esclude il punto fittizio per la palla). */
export function matchTotalPoints(match: Match): number {
  const s1 = parseInt(match.score1, 10);
  const s2 = parseInt(match.score2, 10);
  return (Number.isNaN(s1) ? 0 : s1) + (Number.isNaN(s2) ? 0 : s2);
}

/** Restituisce chi è al servizio in questo momento, o null se nessuno. */
export function currentServer(match: Match): ServerSide | null {
  if (match.winner) return null;
  if (!match.firstServer) return null;
  const total = matchTotalPoints(match);
  const switches = Math.floor(total / SERVE_SWITCH_EVERY);
  const flipped: ServerSide = match.firstServer === "p1" ? "p2" : "p1";
  return switches % 2 === 0 ? match.firstServer : flipped;
}

export type Round = {
  round: number;
  matches: Match[];
  resting: string | null;
};

export type TournamentState = {
  /** Rosa nell'ordine sorteggiato: da sola determina tutto il calendario. */
  players: string[];
  /**
   * Solo le partite con dati inseriti (punteggi o servizio). Le altre si ricavano dal calendario.
   * Vale in memoria: il formato salvato può contenerle tutte (vedi `encodeTournament`).
   */
  matches: Match[];
};

export type Standing = {
  player: string;
  wins: number;
  losses: number;
  pf: number;
  pa: number;
  played: number;
};

/** Fisher-Yates shuffle — crea una copia mescolata casualmente. */
export function shufflePlayers<T>(arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ─────────────────────────────  CALENDARIO  ───────────────────────── */

export type ScheduleSize = { rounds: number; matchesPerRound: number; totalMatches: number };

/** Dimensioni del calendario senza generarlo: basta il numero di giocatori. */
export function scheduleSize(playerCount: number): ScheduleSize {
  if (playerCount < 2) return { rounds: 0, matchesPerRound: 0, totalMatches: 0 };
  return {
    rounds: playerCount % 2 === 0 ? playerCount - 1 : playerCount,
    matchesPerRound: Math.floor(playerCount / 2),
    totalMatches: (playerCount * (playerCount - 1)) / 2,
  };
}

/** Un posto al tavolo; `null` è il posto vuoto che fa riposare un giocatore quando sono dispari. */
type Seat = string | null;

/**
 * Un turno (da 1 in poi) del round-robin di Berger, DETERMINISTICO: dipende
 * solo dall'ordine dei giocatori. Per avere accoppiamenti casuali si mescola la
 * rosa una volta sola, all'avvio, e si salva l'ordine mescolato.
 */
export function generateRound(players: readonly string[], round: number): Round {
  const seats: Seat[] = players.length % 2 === 0 ? [...players] : [...players, null];
  const rotating = seats.length - 1;
  // Il primo posto è fisso, gli altri scorrono di uno a ogni turno.
  const seatAt = (slot: number): Seat =>
    slot === 0 ? seats[0] : seats[1 + ((slot - round + rotating) % rotating)];

  const matches: Match[] = [];
  let resting: string | null = null;
  for (let slot = 0; slot < seats.length / 2; slot++) {
    const p1 = seatAt(slot);
    const p2 = seatAt(seats.length - 1 - slot);
    if (p1 === null) resting = p2;
    else if (p2 === null) resting = p1;
    else {
      const id = `r${round}-m${matches.length + 1}`;
      matches.push({ id, round, p1, p2, score1: "", score2: "", winner: null });
    }
  }
  return { round, matches, resting };
}

/** Tutto il calendario. Con molti giocatori conviene `generateRound`, un turno per volta. */
export function generateRounds(players: readonly string[]): Round[] {
  const { rounds } = scheduleSize(players.length);
  return Array.from({ length: rounds }, (_, i) => generateRound(players, i + 1));
}

export type PlayerSchedule = {
  /** Le partite del giocatore, in ordine di turno. */
  matches: Match[];
  /** Il turno in cui riposa, o `null` se la rosa è pari. */
  restingRound: number | null;
};

/** Il calendario di un solo giocatore, indicato dal suo posto in rosa (da 0). */
export function playerSchedule(players: readonly string[], seat: number): PlayerSchedule {
  const player = players[seat];
  const rounds = generateRounds(players);
  return {
    matches: rounds.flatMap((r) => r.matches.filter((m) => m.p1 === player || m.p2 === player)),
    restingRound: rounds.find((r) => r.resting === player)?.round ?? null,
  };
}

/** Turni con i risultati già inseriti al loro posto. */
export function rebuildLiveRounds(players: readonly string[], matches: readonly Match[]): Round[] {
  const byId = new Map(matches.map((m) => [m.id, m]));
  return generateRounds(players).map((r) => ({
    ...r,
    matches: r.matches.map((m) => byId.get(m.id) ?? m),
  }));
}

/** Partite concluse per ogni turno; i turni senza partite concluse non compaiono. */
export function completedByRound(matches: readonly Match[]): Map<number, number> {
  const completed = new Map<number, number>();
  for (const { winner, round } of matches) {
    if (winner) completed.set(round, (completed.get(round) ?? 0) + 1);
  }
  return completed;
}

/** Il primo turno non ancora completato, o null a torneo finito. */
export function currentRound(playerCount: number, completed: ReadonlyMap<number, number>) {
  const { rounds, matchesPerRound } = scheduleSize(playerCount);
  for (let round = 1; round <= rounds; round++) {
    if ((completed.get(round) ?? 0) < matchesPerRound) return round;
  }
  return null;
}

/* ─────────────────────────────  PUNTEGGI  ─────────────────────────── */

/** La partita con il vincitore ricalcolato dai punteggi: chi arriva a 11 con l'altro sotto. */
export function withWinner(match: Match): Match {
  const s1 = parseInt(match.score1, 10);
  const s2 = parseInt(match.score2, 10);
  let winner: string | null = null;
  if (s1 === WIN_SCORE && s2 < WIN_SCORE) winner = match.p1;
  else if (s2 === WIN_SCORE && s1 < WIN_SCORE) winner = match.p2;
  return { ...match, winner };
}

/** Aggiorna un singolo match con un nuovo score e ricalcola il vincitore. */
export function applyScoreUpdate(match: Match, field: ScoreField, rawValue: string): Match | null {
  const cleaned = rawValue.replace(/\D/g, "").slice(0, 2);
  if (cleaned !== "" && parseInt(cleaned, 10) > WIN_SCORE) return null;
  return withWinner({ ...match, [field]: cleaned });
}

/** Vero se la partita contiene qualcosa che il calendario da solo non può ricostruire. */
export function hasResult(match: Match): boolean {
  return match.score1 !== "" || match.score2 !== "" || !!match.firstServer;
}

export function validatePlayers(names: readonly string[]): string | null {
  const trimmed = names.map((n) => n.trim());
  if (trimmed.length < MIN_PLAYERS) return `Servono almeno ${MIN_PLAYERS} giocatori`;
  if (trimmed.some((n) => n === "")) return "I nomi non possono essere vuoti";
  const seen = new Set<string>();
  for (const name of trimmed) {
    const key = name.toLowerCase();
    if (seen.has(key)) return `I nomi devono essere unici: "${name}" è ripetuto`;
    seen.add(key);
  }
  return null;
}

/* ─────────────────────────  MODIFICHE AL TORNEO  ──────────────────── */
// Ogni funzione restituisce lo stesso oggetto ricevuto quando non c'è nulla da cambiare:
// chi salva capisce così che non serve salvare.

/** Un torneo nuovo: rosa mescolata, nessun risultato. */
export function newTournament(
  players: readonly string[],
  shuffle: (names: readonly string[]) => string[] = shufflePlayers,
): TournamentState {
  return { players: shuffle(players), matches: [] };
}

/** Azzera i risultati mantenendo rosa e calendario. */
export function clearResults(state: TournamentState): TournamentState {
  return state.matches.length === 0 ? state : { ...state, matches: [] };
}

export function recordScore(
  state: TournamentState,
  match: Match,
  field: ScoreField,
  rawValue: string,
): TournamentState {
  const current = recorded(state, match);
  const next = applyScoreUpdate(current, field, rawValue);
  return !next || next[field] === current[field] ? state : withMatch(state, next);
}

/** Assegna la palla. Consentito solo a 0–0 e a partita non conclusa. */
export function assignFirstServer(
  state: TournamentState,
  match: Match,
  server: ServerSide,
): TournamentState {
  const current = recorded(state, match);
  const isAllowed = !current.winner && matchTotalPoints(current) === 0;
  if (!isAllowed || current.firstServer === server) return state;
  return withMatch(state, { ...current, firstServer: server });
}

/** Cambia i nomi mantenendo i risultati: `names[i]` è il nuovo nome del giocatore in posizione `i`. */
export function renamePlayers(state: TournamentState, names: readonly string[]): TournamentState {
  if (names.length !== state.players.length) return state;
  if (names.every((name, seat) => name === state.players[seat])) return state;
  const renamed = new Map(state.players.map((old, seat) => [old, names[seat]]));
  const nameOf = (old: string) => renamed.get(old) ?? old;
  return {
    players: [...names],
    matches: state.matches.map((m) => ({
      ...m,
      p1: nameOf(m.p1),
      p2: nameOf(m.p2),
      winner: m.winner && nameOf(m.winner),
    })),
  };
}

/** La versione registrata della partita o, se non ha ancora dati, quella del calendario. */
function recorded(state: TournamentState, match: Match): Match {
  return state.matches.find((m) => m.id === match.id) ?? match;
}

function withMatch(state: TournamentState, next: Match): TournamentState {
  const others = state.matches.filter((m) => m.id !== next.id);
  return { ...state, matches: hasResult(next) ? [...others, next] : others };
}

/* ───────────────────────  CLASSIFICA E COLORI  ────────────────────── */

export function computeStandings(
  players: readonly string[],
  matches: readonly Match[],
): Standing[] {
  const table = new Map<string, Standing>(
    players.map((player) => [player, { player, wins: 0, losses: 0, pf: 0, pa: 0, played: 0 }]),
  );

  for (const match of matches) {
    const s1 = table.get(match.p1);
    const s2 = table.get(match.p2);
    const points1 = parseInt(match.score1, 10);
    const points2 = parseInt(match.score2, 10);
    if (!match.winner || !s1 || !s2 || Number.isNaN(points1) || Number.isNaN(points2)) continue;

    const [winner, loser] = match.winner === match.p1 ? [s1, s2] : [s2, s1];
    winner.wins++;
    loser.losses++;
    s1.played++;
    s2.played++;
    s1.pf += points1;
    s1.pa += points2;
    s2.pf += points2;
    s2.pa += points1;
  }

  return [...table.values()].sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    const da = a.pf - a.pa;
    const db = b.pf - b.pa;
    if (db !== da) return db - da;
    return b.pf - a.pf;
  });
}

/** Con l'angolo aureo ogni nuova tinta cade lontano da quelle già assegnate, a qualunque numero. */
const GOLDEN_ANGLE = 137.508;

/** Colore del posto `seat` (da 0): i 12 predefiniti, poi tinte generate sempre uguali. */
export function playerColor(seat: number): string {
  if (seat < PLAYER_COLORS.length) return PLAYER_COLORS[seat];
  const hue = Math.round((seat * GOLDEN_ANGLE) % 360);
  return `oklch(0.8 0.16 ${hue})`;
}

export type PlayerColors = ReadonlyMap<string, string>;

export function colorsByPlayer(players: readonly string[]): Map<string, string> {
  return new Map(players.map((player, seat) => [player, playerColor(seat)]));
}

/** Calendario e classifica contengono solo nomi della rosa: il ripiego serve al tipo della mappa. */
export function colorOf(colors: PlayerColors, player: string): string {
  return colors.get(player) ?? "currentColor";
}
