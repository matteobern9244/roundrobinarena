import { describe, expect, it } from "vitest";
import { applyScoreUpdate, generateRounds, type Match, type TournamentState } from "./tournament";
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
