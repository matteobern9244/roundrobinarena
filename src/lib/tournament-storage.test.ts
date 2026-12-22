import { describe, expect, it } from "vitest";
import {
  applyScoreUpdate,
  assignFirstServer,
  generateRounds,
  recordScore,
  renamePlayers,
  type Match,
  type TournamentState,
} from "./tournament";
import { decodeTournament, encodeTournament } from "./tournament-storage";

/** Una partita com'era salvata quando gli id contenevano i nomi in ordine alfabetico. */
function legacy(round: number, p1: string, p2: string, extra: Partial<Match> = {}): Match {
  const id = `r${round}-${[p1, p2].sort().join("__")}`;
  return { id, round, p1, p2, score1: "", score2: "", winner: null, ...extra };
}

const roster = ["Dora", "Carlo", "Mina", "Aldo"];
/** Calendario di `roster`: T1 Dora-Aldo, Carlo-Mina · T2 Dora-Mina, Aldo-Carlo · T3 Dora-Carlo, Mina-Aldo. */
const savedByOldVersion = () => ({
  players: roster,
  matches: [
    legacy(1, "Dora", "Aldo", { score1: "11", score2: "7", winner: "Dora" }),
    legacy(1, "Carlo", "Mina", { score1: "4", score2: "11", winner: "Mina" }),
    legacy(2, "Dora", "Mina", { score1: "6", score2: "" }),
    legacy(2, "Aldo", "Carlo", { firstServer: "p2" }),
    legacy(3, "Dora", "Carlo"),
    legacy(3, "Mina", "Aldo"),
  ],
});

const results = (state: TournamentState | null) =>
  state?.matches.map((m) => [m.p1, m.score1, m.score2, m.p2, m.winner, m.firstServer ?? null]);

describe("tornei salvati dalle versioni precedenti", () => {
  const expected = [
    ["Dora", "11", "7", "Aldo", "Dora", null],
    ["Carlo", "4", "11", "Mina", "Mina", null],
    ["Dora", "6", "", "Mina", null, null],
    ["Aldo", "", "", "Carlo", null, "p2"],
  ];

  it("conserva punteggi, vincitori e servizio di ogni partita", () => {
    expect(results(decodeTournament(JSON.stringify(savedByOldVersion())))).toEqual(expected);
  });

  it("recupera i punteggi rimasti invisibili dopo una rinomina", () => {
    // La vecchia rinomina cambiava p1, p2 e winner ma lasciava l'id con il nome precedente.
    const saved = savedByOldVersion();
    const rename = (name: string) => (name === "Dora" ? "Dorina" : name);
    const damaged = {
      players: saved.players.map(rename),
      matches: saved.matches.map((m) => ({
        ...m,
        p1: rename(m.p1),
        p2: rename(m.p2),
        winner: m.winner && rename(m.winner),
      })),
    };
    expect(damaged.matches[0].id).toBe("r1-Aldo__Dora");

    const recovered = decodeTournament(JSON.stringify(damaged));

    expect(results(recovered)).toEqual([
      ["Dorina", "11", "7", "Aldo", "Dorina", null],
      ["Carlo", "4", "11", "Mina", "Mina", null],
      ["Dorina", "6", "", "Mina", null, null],
      ["Aldo", "", "", "Carlo", null, "p2"],
    ]);
  });

  it("rimette i punteggi dal lato giusto se la coppia era salvata nell'ordine inverso", () => {
    const saved = {
      players: roster,
      matches: [
        legacy(1, "Aldo", "Dora", { score1: "7", score2: "11", winner: "Dora", firstServer: "p1" }),
      ],
    };
    expect(results(decodeTournament(JSON.stringify(saved)))).toEqual([
      ["Dora", "11", "7", "Aldo", "Dora", "p2"],
    ]);
  });
});

describe("salvataggio", () => {
  it("una partita salvata e riletta resta identica", () => {
    const [match] = generateRounds(roster)[1].matches;
    const played = applyScoreUpdate(match, "score1", "9") as Match;
    const state: TournamentState = { players: roster, matches: [{ ...played, firstServer: "p1" }] };
    expect(decodeTournament(encodeTournament(state))).toEqual(state);
  });
});

describe("salvataggio leggibile dalla versione precedente", () => {
  const names = (n: number) => Array.from({ length: n }, (_, i) => `P${i + 1}`);
  const savedMatches = (state: TournamentState): Match[] =>
    JSON.parse(encodeTournament(state)).matches;

  /** Primo turno in corso: la prima partita finita 11-5, la seconda iniziata, la terza con la palla. */
  function started(playerCount: number): TournamentState {
    const players = names(playerCount);
    const [first, second, third] = generateRounds(players)[0].matches;
    let state: TournamentState = { players, matches: [] };
    state = recordScore(state, first, "score1", "11");
    state = recordScore(state, first, "score2", "5");
    state = recordScore(state, second, "score1", "7");
    return assignFirstServer(state, third, "p2");
  }

  it("con 12 giocatori salva tutte le 66 partite, ognuna con l'id della versione precedente", () => {
    const saved = savedMatches(started(12));

    expect(saved).toHaveLength(66);
    expect(new Set(saved.map((m) => m.id)).size).toBe(66);
    expect(saved.map((m) => m.id)).toEqual(saved.map((m) => legacy(m.round, m.p1, m.p2).id));
    // I nomi seguono l'ordine dei caratteri, non quello dei numeri: P11 viene prima di P2.
    expect(saved.slice(0, 6).map((m) => m.id)).toEqual([
      "r1-P1__P12",
      "r1-P11__P2",
      "r1-P10__P3",
      "r1-P4__P9",
      "r1-P5__P8",
      "r1-P6__P7",
    ]);
  });

  it("con 12 giocatori le partite giocate portano i loro dati, le altre sono vuote", () => {
    const [first, second, third, ...rest] = savedMatches(started(12));

    expect(first).toMatchObject({ p1: "P1", p2: "P12", score1: "11", score2: "5", winner: "P1" });
    expect(second).toMatchObject({ p1: "P2", p2: "P11", score1: "7", score2: "", winner: null });
    expect(third).toMatchObject({ p1: "P3", p2: "P10", score1: "", firstServer: "p2" });
    expect(rest.filter((m) => m.score1 !== "" || m.score2 !== "" || m.winner !== null)).toEqual([]);
  });

  it("un torneo appena iniziato salva l'elenco completo e si rilegge senza risultati", () => {
    const fresh: TournamentState = { players: names(12), matches: [] };
    const saved = savedMatches(fresh);

    expect(saved).toHaveLength(66);
    expect(saved[0]).toEqual(legacy(1, "P1", "P12"));
    expect(decodeTournament(encodeTournament(fresh))).toEqual(fresh);
  });

  it("con 13 giocatori salva solo le partite con dati, con lo stesso tipo di id", () => {
    // Sono dispari: al primo turno P1 riposa.
    expect(savedMatches(started(13)).map((m) => m.id)).toEqual([
      "r1-P13__P2",
      "r1-P12__P3",
      "r1-P11__P4",
    ]);
  });

  it("dopo una rinomina gli id salvati contengono i nomi nuovi, riordinati", () => {
    const state = started(12);
    const renamed = renamePlayers(state, ["Zed", ...state.players.slice(1)]);
    const saved = savedMatches(renamed);

    expect(saved[0]).toMatchObject({ id: "r1-P12__Zed", p1: "Zed", p2: "P12", winner: "Zed" });
    expect(saved.filter((m) => m.id.includes("Zed"))).toHaveLength(11);
    expect(saved.filter((m) => /-P1__|__P1$/.test(m.id))).toEqual([]);
  });

  it.each([12, 13])("con %i giocatori salvare e rileggere restituisce lo stesso stato", (n) => {
    const state = started(n);
    expect(state.matches.map((m) => m.id)).toEqual(["r1-m1", "r1-m2", "r1-m3"]);
    expect(decodeTournament(encodeTournament(state))).toEqual(state);
  });
});

describe("dati illeggibili", () => {
  it.each([
    ["assente", null],
    ["JSON troncato", '{"players":["Dora"'],
    ["non un oggetto", '"ciao"'],
    ["null", "null"],
    ["players è un testo", '{"players":"Dora","matches":[]}'],
    ["players contiene un numero", '{"players":["Dora",7],"matches":[]}'],
    ["nomi ripetuti", '{"players":["Dora","dora"],"matches":[]}'],
    ["matches manca", '{"players":["Dora","Aldo"]}'],
  ])("%s: nessun torneo, senza errori", (_caso, raw) => {
    expect(decodeTournament(raw)).toBeNull();
  });

  it("scarta le singole partite malformate e tiene le altre", () => {
    const saved = savedByOldVersion();
    const matches = [
      null,
      42,
      { p1: "Dora", p2: "Sconosciuto", score1: "11", score2: "0" },
      { ...saved.matches[0], score1: 11 },
      { ...saved.matches[1], score2: "99" },
      saved.matches[2],
    ];
    const state = decodeTournament(JSON.stringify({ players: roster, matches }));
    expect(results(state)).toEqual([["Dora", "6", "", "Mina", null, null]]);
  });
});
