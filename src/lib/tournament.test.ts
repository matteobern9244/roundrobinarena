import { describe, expect, it } from "vitest";
import {
  applyScoreUpdate,
  assignFirstServer,
  clearResults,
  colorsByPlayer,
  completedByRound,
  computeStandings,
  currentRound,
  currentServer,
  generateRound,
  generateRounds,
  MIN_PLAYERS,
  newTournament,
  PLAYER_COLORS,
  playerSchedule,
  rebuildLiveRounds,
  recordScore,
  renamePlayers,
  scheduleSize,
  shufflePlayers,
  validatePlayers,
  WIN_SCORE,
  type Match,
  type TournamentState,
} from "./tournament";

const names = (n: number) => Array.from({ length: n }, (_, i) => `P${i + 1}`);

const buildFreshMatches = (players: string[]) => generateRounds(players).flatMap((r) => r.matches);

function pairKey(m: Match): string {
  return [m.p1, m.p2].sort().join("|");
}

function played(match: Match, score1: number, score2: number): Match {
  const withFirst = applyScoreUpdate(match, "score1", String(score1));
  if (!withFirst) throw new Error("score1 rifiutato");
  const withBoth = applyScoreUpdate(withFirst, "score2", String(score2));
  if (!withBoth) throw new Error("score2 rifiutato");
  return withBoth;
}

describe("generateRounds", () => {
  it.each([4, 6, 8, 10, 12])(
    "con %i giocatori (pari) genera N-1 turni da N/2 partite senza riposi",
    (n) => {
      const rounds = generateRounds(names(n));
      expect(rounds).toHaveLength(n - 1);
      for (const round of rounds) {
        expect(round.matches).toHaveLength(n / 2);
        expect(round.resting).toBeNull();
      }
    },
  );

  it.each([3, 5, 7, 9, 11])(
    "con %i giocatori (dispari) genera N turni da (N-1)/2 partite e un riposo per turno",
    (n) => {
      const rounds = generateRounds(names(n));
      expect(rounds).toHaveLength(n);
      for (const round of rounds) {
        expect(round.matches).toHaveLength((n - 1) / 2);
        expect(round.resting).not.toBeNull();
      }
      const resting = rounds.map((r) => r.resting);
      expect(new Set(resting).size).toBe(n);
    },
  );

  it.each([2, 3, 4, 5, 6, 7, 8, 12, 13, 40, 101])(
    "con %i giocatori ogni coppia si affronta esattamente una volta",
    (n) => {
      const matches = buildFreshMatches(names(n));
      expect(matches).toHaveLength((n * (n - 1)) / 2);
      expect(new Set(matches.map(pairKey)).size).toBe(matches.length);
    },
  );

  it("in ogni turno nessun giocatore compare due volte", () => {
    for (const round of generateRounds(names(7))) {
      const inRound = round.matches.flatMap((m) => [m.p1, m.p2]);
      if (round.resting) inRound.push(round.resting);
      expect(new Set(inRound).size).toBe(inRound.length);
    }
  });

  it("e' deterministico: la stessa rosa da' sempre lo stesso calendario", () => {
    expect(generateRounds(names(6))).toEqual(generateRounds(names(6)));
  });

  it("gli ID dicono la posizione nel calendario e non dipendono dai nomi", () => {
    const ids = buildFreshMatches(["Anna", "Bruno", "Carla", "Dario"]).map((m) => m.id);
    expect(ids).toEqual(["r1-m1", "r1-m2", "r2-m1", "r2-m2", "r3-m1", "r3-m2"]);
    expect(buildFreshMatches(["W", "X", "Y", "Z"]).map((m) => m.id)).toEqual(ids);
  });

  it("nessun nome e' riservato: ogni coppia ha la sua partita con un ID suo", () => {
    const matches = buildFreshMatches(["__BYE__", "A", "A__B", "B__C", "C", "__proto__"]);
    expect(matches).toHaveLength(15);
    expect(new Set(matches.map((m) => m.id)).size).toBe(15);
  });

  it("un turno generato da solo coincide con quello del calendario intero", () => {
    const roster = names(9);
    expect(generateRound(roster, 4)).toEqual(generateRounds(roster)[3]);
  });

  it("con meno di due giocatori non genera turni", () => {
    expect(generateRounds([])).toEqual([]);
    expect(generateRounds(["Solo"])).toEqual([]);
  });

  it("non modifica la lista in ingresso", () => {
    const input = names(5);
    generateRounds(input);
    expect(input).toEqual(names(5));
  });
});

describe("scheduleSize", () => {
  it.each([
    [1, 0, 0, 0],
    [2, 1, 1, 1],
    [3, 3, 1, 3],
    [12, 11, 6, 66],
    [13, 13, 6, 78],
    [100, 99, 50, 4950],
  ])("%i giocatori: %i turni da %i partite, %i in tutto", (n, rounds, matchesPerRound, total) => {
    expect(scheduleSize(n)).toEqual({ rounds, matchesPerRound, totalMatches: total });
  });
});

describe("avanzamento dei turni", () => {
  const roster = names(4);
  const [r1a, r1b, r2a] = buildFreshMatches(roster);

  it("conta le partite concluse di ogni turno", () => {
    const matches = [played(r1a, 11, 3), played(r1b, 4, 11), played(r2a, 10, 8)];
    expect(completedByRound(matches)).toEqual(new Map([[1, 2]]));
  });

  it("il turno in corso e' il primo non completato, anche se si e' giocato piu' avanti", () => {
    expect(currentRound(4, new Map())).toBe(1);
    expect(currentRound(4, new Map([[1, 2], [3, 2]]))).toBe(2); // prettier-ignore
  });

  it("a torneo finito non c'e' un turno in corso", () => {
    expect(currentRound(4, new Map([[1, 2], [2, 2], [3, 2]]))).toBeNull(); // prettier-ignore
  });
});

describe("applyScoreUpdate", () => {
  const base = buildFreshMatches(["Anna", "Bruno", "Carla", "Dario"])[0];

  it(`assegna la vittoria a chi arriva a ${WIN_SCORE} con l'altro sotto`, () => {
    expect(played(base, WIN_SCORE, 7).winner).toBe(base.p1);
    expect(played(base, 9, WIN_SCORE).winner).toBe(base.p2);
  });

  it("non assegna vincitori se manca uno dei due punteggi o nessuno e' a 11", () => {
    expect(applyScoreUpdate(base, "score1", "11")?.winner).toBeNull();
    expect(played(base, 10, 8).winner).toBeNull();
  });

  it("toglie il vincitore quando il punteggio viene corretto", () => {
    const won = played(base, WIN_SCORE, 3);
    expect(applyScoreUpdate(won, "score1", "10")?.winner).toBeNull();
  });

  it("ripulisce l'input lasciando al massimo due cifre", () => {
    expect(applyScoreUpdate(base, "score1", "a7b")?.score1).toBe("7");
    expect(applyScoreUpdate(base, "score2", "")?.score2).toBe("");
  });

  it(`rifiuta punteggi oltre ${WIN_SCORE}`, () => {
    expect(applyScoreUpdate(base, "score1", "12")).toBeNull();
    expect(applyScoreUpdate(base, "score1", "999")).toBeNull();
  });
});

describe("computeStandings", () => {
  const players = ["Anna", "Bruno", "Carla"];

  it("conta vittorie, sconfitte, punti fatti e subiti solo per partite concluse", () => {
    const [m1, m2, m3] = buildFreshMatches(players);
    const results = [played(m1, 11, 5), played(m2, 11, 9), m3];
    const standings = computeStandings(players, results);
    const totalWins = standings.reduce((sum, s) => sum + s.wins, 0);
    const totalPlayed = standings.reduce((sum, s) => sum + s.played, 0);
    expect(totalWins).toBe(2);
    expect(totalPlayed).toBe(4);
    const pf = standings.reduce((sum, s) => sum + s.pf, 0);
    const pa = standings.reduce((sum, s) => sum + s.pa, 0);
    expect(pf).toBe(11 + 5 + 11 + 9);
    expect(pa).toBe(pf);
  });

  it("ordina per vittorie, poi differenza punti, poi punti fatti", () => {
    const mk = (p1: string, p2: string, s1: number, s2: number): Match =>
      played({ id: `${p1}-${p2}`, round: 1, p1, p2, score1: "", score2: "", winner: null }, s1, s2);
    const roster = ["A", "B", "C", "D"];
    const matches = [
      mk("A", "B", 11, 9), // A +2
      mk("C", "D", 11, 1), // C +10
      mk("B", "D", 11, 0), // B +11
    ];
    const order = computeStandings(roster, matches).map((s) => s.player);
    // A e C hanno 1 vittoria: C ha differenza migliore. B ha 1 vittoria e differenza +9.
    expect(order).toEqual(["C", "B", "A", "D"]);
  });

  it("a parita' di vittorie e differenza vince chi ha fatto piu' punti", () => {
    const mk = (p1: string, p2: string, s1: number, s2: number): Match =>
      played({ id: `${p1}-${p2}`, round: 1, p1, p2, score1: "", score2: "", winner: null }, s1, s2);
    const matches = [mk("A", "X", 11, 9), mk("B", "Y", 11, 9)];
    // stessa differenza (+2) e stessi punti: l'ordine stabile mantiene A prima di B
    expect(
      computeStandings(["A", "B", "X", "Y"], matches)
        .slice(0, 2)
        .map((s) => s.player),
    ).toEqual(["A", "B"]);
  });

  it("tiene in classifica anche nomi che sono parole speciali per il linguaggio", () => {
    const roster = ["__proto__", "constructor", "Anna"];
    const [first] = buildFreshMatches(roster);
    const standings = computeStandings(roster, [played(first, 11, 6)]);
    expect(standings.map((s) => s.player).sort()).toEqual(["Anna", "__proto__", "constructor"]);
    expect(standings[0]).toMatchObject({ player: first.p1, wins: 1, pf: 11, pa: 6 });
  });

  it("ignora partite con giocatori non in rosa", () => {
    const ghost: Match = {
      id: "g",
      round: 1,
      p1: "Anna",
      p2: "Zeno",
      score1: "11",
      score2: "0",
      winner: "Anna",
    };
    const standings = computeStandings(players, [ghost]);
    expect(standings.every((s) => s.played === 0)).toBe(true);
  });
});

describe("currentServer", () => {
  const base: Match = { id: "m", round: 1, p1: "A", p2: "B", score1: "", score2: "", winner: null };

  it("e' null finche' non si sa chi ha vinto la palla", () => {
    expect(currentServer(base)).toBeNull();
  });

  it("cambia servizio ogni 5 punti", () => {
    const at = (s1: string, s2: string) =>
      currentServer({ ...base, firstServer: "p1", score1: s1, score2: s2 });
    expect(at("", "")).toBe("p1");
    expect(at("2", "2")).toBe("p1");
    expect(at("3", "2")).toBe("p2");
    expect(at("5", "5")).toBe("p1");
  });

  it("e' null a partita conclusa", () => {
    expect(
      currentServer({ ...base, firstServer: "p1", score1: "11", score2: "2", winner: "A" }),
    ).toBeNull();
  });
});

describe("validatePlayers", () => {
  it("accetta una rosa valida", () => {
    expect(validatePlayers(names(MIN_PLAYERS))).toBeNull();
  });

  it("non pone un limite massimo ai giocatori", () => {
    expect(validatePlayers(names(500))).toBeNull();
  });

  it("rifiuta rose troppo corte", () => {
    expect(validatePlayers(names(MIN_PLAYERS - 1))).toMatch(/almeno 2/);
  });

  it("rifiuta nomi vuoti e duplicati senza distinguere maiuscole", () => {
    expect(validatePlayers(["Anna", " ", "Carla"])).toMatch(/vuoti/);
    expect(validatePlayers(["Anna", "anna ", "Carla"])).toMatch(/unici/);
  });

  it("dice quale nome e' ripetuto", () => {
    expect(validatePlayers(["Anna", "Bruno", "Carla", "bruno"])).toContain('"bruno"');
  });
});

describe("utilita'", () => {
  it("shufflePlayers restituisce una permutazione senza toccare l'originale", () => {
    const input = names(8);
    const shuffled = shufflePlayers(input);
    expect(input).toEqual(names(8));
    expect([...shuffled].sort()).toEqual([...input].sort());
  });

  it("i primi giocatori hanno i colori predefiniti, in ordine", () => {
    const roster = names(PLAYER_COLORS.length);
    expect([...colorsByPlayer(roster).values()]).toEqual(PLAYER_COLORS);
  });

  it("oltre i colori predefiniti ogni giocatore riceve un colore nuovo, sempre lo stesso", () => {
    const colors = [...colorsByPlayer(names(60)).values()];
    expect(new Set(colors).size).toBe(60);
    expect([...colorsByPlayer(names(60)).values()]).toEqual(colors);
  });

  it("rebuildLiveRounds riporta i punteggi salvati sullo scheletro dei turni", () => {
    const roster = names(4);
    const [first, ...rest] = buildFreshMatches(roster);
    const saved = [played(first, 11, 4), ...rest];
    const rounds = rebuildLiveRounds(roster, saved);
    const restored = rounds.flatMap((r) => r.matches).find((m) => m.id === first.id);
    expect(restored?.winner).toBe(first.p1);
    expect(rounds.flatMap((r) => r.matches)).toHaveLength(saved.length);
  });
});

describe("modifiche al torneo", () => {
  const roster = ["Anna", "Bruno", "Carla", "Dario"];
  const [annaDario, brunoCarla] = generateRound(roster, 1).matches; // Anna-Dario, Bruno-Carla

  const state: TournamentState = {
    players: roster,
    matches: [played(annaDario, 11, 7), { ...brunoCarla, firstServer: "p2" }],
  };

  it("un torneo nuovo ha la rosa mescolata e nessun risultato", () => {
    const reversed = newTournament(roster, (list) => [...list].reverse());
    expect(reversed).toEqual({ players: ["Dario", "Carla", "Bruno", "Anna"], matches: [] });
  });

  it("dopo una rinomina punteggi, vincitore e servizio restano al loro posto nel calendario", () => {
    const renamed = renamePlayers(state, ["Annalisa", "Bruno", "Carla", "Dario"]);

    const [first, second] = rebuildLiveRounds(renamed.players, renamed.matches)[0].matches;
    expect(first).toMatchObject({ p1: "Annalisa", score1: "11", score2: "7", winner: "Annalisa" });
    expect(second.firstServer).toBe("p2");
  });

  it("dopo una rinomina si possono ancora inserire i punteggi", () => {
    const renamed = renamePlayers(state, ["Annalisa", "Bruno", "Carla", "Dario"]);
    const second = generateRound(renamed.players, 2).matches[0];

    const updated = recordScore(renamed, second, "score1", "9");

    const live = rebuildLiveRounds(updated.players, updated.matches)[1].matches[0];
    expect(live).toMatchObject({ p1: "Annalisa", score1: "9" });
  });

  it("scambiare i nomi di due giocatori scambia i nomi, non i risultati", () => {
    const swapped = renamePlayers(state, ["Dario", "Bruno", "Carla", "Anna"]);
    expect(swapped.matches[0]).toMatchObject({ p1: "Dario", p2: "Anna", winner: "Dario" });
  });

  it("due punteggi scritti uno dopo l'altro si sommano nella stessa partita", () => {
    const start = { players: roster, matches: [] };
    const both = recordScore(
      recordScore(start, annaDario, "score1", "11"),
      annaDario,
      "score2",
      "4",
    );
    expect(both.matches).toHaveLength(1);
    expect(both.matches[0]).toMatchObject({ score1: "11", score2: "4", winner: "Anna" });
  });

  it("cancellare l'ultimo dato di una partita la toglie da quelle registrate", () => {
    const start = { players: roster, matches: [] };
    const cleared = recordScore(
      recordScore(start, annaDario, "score1", "7"),
      annaDario,
      "score1",
      "",
    );
    expect(cleared.matches).toEqual([]);
  });

  it.each([
    ["punteggio rifiutato", () => recordScore(state, annaDario, "score1", "12")],
    ["stesso punteggio di prima", () => recordScore(state, annaDario, "score1", "11")],
    ["palla a partita conclusa", () => assignFirstServer(state, annaDario, "p1")],
    ["palla gia' assegnata allo stesso", () => assignFirstServer(state, brunoCarla, "p2")],
    ["rinomina con un numero diverso di nomi", () => renamePlayers(state, ["Anna"])],
    ["rinomina con gli stessi nomi", () => renamePlayers(state, [...roster])],
  ])("%s: il torneo resta identico", (_caso, change) => {
    expect(change()).toBe(state);
  });

  it("la palla si assegna solo a 0-0", () => {
    const started = recordScore(state, brunoCarla, "score1", "1");
    expect(assignFirstServer(started, brunoCarla, "p1")).toBe(started);
    expect(assignFirstServer(state, brunoCarla, "p1").matches[1].firstServer).toBe("p1");
  });

  it("azzerare i risultati mantiene rosa e calendario", () => {
    expect(clearResults(state)).toEqual({ players: roster, matches: [] });
  });
});

describe("playerSchedule", () => {
  const pairs = (players: string[], seat: number) =>
    playerSchedule(players, seat).matches.map((m) => `${m.round}: ${m.p1}-${m.p2}`);

  it("dà le partite del posto indicato in ordine di turno", () => {
    expect(pairs(["A", "B", "C", "D", "E"], 2)).toEqual(["1: C-D", "2: B-C", "3: E-C", "4: A-C"]);
  });

  it("con una rosa dispari dice in quale turno riposa", () => {
    expect(playerSchedule(["A", "B", "C", "D", "E"], 2).restingRound).toBe(5);
    expect(playerSchedule(["A", "B", "C", "D", "E"], 0).restingRound).toBe(1);
  });

  it("con una rosa pari non riposa mai", () => {
    expect(playerSchedule(["A", "B", "C", "D"], 1).restingRound).toBeNull();
  });
});
