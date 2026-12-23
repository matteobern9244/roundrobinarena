import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MatchesView } from "@/components/tournament/MatchesView";
import {
  completedByRound,
  currentRound,
  generateRound,
  recordScore,
  renamePlayers,
  type TournamentState,
} from "@/lib/tournament";

const roster = (count: number) => Array.from({ length: count }, (_, i) => `P${i + 1}`);
const noop = () => {};

type ViewOptions = { openRounds?: number[]; filterSeat?: number | null };

function render(state: TournamentState, { openRounds = [], filterSeat = null }: ViewOptions = {}) {
  const completed = completedByRound(state.matches);
  return renderToStaticMarkup(
    <MatchesView
      players={state.players}
      matches={state.matches}
      completed={completed}
      current={currentRound(state.players.length, completed)}
      openRounds={new Set(openRounds)}
      onToggleRound={noop}
      filterSeat={filterSeat}
      onFilter={noop}
      onScoreChange={noop}
      onAssignServer={noop}
    />,
  );
}

const fresh = (count: number): TournamentState => ({ players: roster(count), matches: [] });

/** Il torneo con tutte le partite di un turno vinte 11–0. */
function withRoundDone(state: TournamentState, round: number): TournamentState {
  return generateRound(state.players, round).matches.reduce(
    (s, match) => recordScore(recordScore(s, match, "score1", "11"), match, "score2", "0"),
    state,
  );
}

const count = (html: string, text: string) => html.split(text).length - 1;
const all = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].map((m) => m[1]);

const ROW = 'class="match-card ';
const TOGGLE = "aria-expanded=";
const rowTurns = (html: string) => all(html, /class="match-round">TURNO (\d+)</g);

describe("MatchesView fino a 12 giocatori", () => {
  const html = render(fresh(12));

  it("mostra le righe di tutti i turni", () => {
    expect(count(html, ROW)).toBe(66);
  });

  it("non ha filtro né turni richiudibili", () => {
    expect(html).not.toContain("<select");
    expect(count(html, TOGGLE)).toBe(0);
    expect(html).not.toContain("jump-room");
  });

  it("ignora un filtro rimasto da una rosa più grande", () => {
    expect(render(fresh(12), { filterSeat: 3 })).toBe(html);
  });
});

describe("MatchesView oltre 12 giocatori", () => {
  it("ha l'intestazione di ogni turno ma solo le righe di quelli aperti", () => {
    const html = render(fresh(13), { openRounds: [1, 3] });
    expect(count(html, TOGGLE)).toBe(13);
    expect(count(html, 'aria-expanded="true"')).toBe(2);
    expect(count(html, ROW)).toBe(12);
  });

  it("ogni intestazione comanda le righe del suo turno", () => {
    const html = render(fresh(13), { openRounds: [1] });
    expect(html).toContain('aria-expanded="true" aria-controls="turno-1-partite"');
    expect(html).toContain('<div id="turno-1-partite">');
    expect(html).toContain('<div id="turno-2-partite" hidden="">');
  });

  it("segna completato il turno finito e in corso il successivo", () => {
    const html = render(withRoundDone(fresh(13), 1), { openRounds: [] });
    const tags = all(html, /class="round-tag [\w-]+">([^<]+)</g);
    expect(tags).toEqual(["✓ Completato", "In corso"]);
    expect(html.indexOf("✓ Completato")).toBeLessThan(html.indexOf("TURNO 2<"));
    expect(html.indexOf("In corso")).toBeGreaterThan(html.indexOf("TURNO 2<"));
  });

  it("un turno aperto oltre l'ultimo non mostra nulla in più", () => {
    expect(render(fresh(13), { openRounds: [99] })).toBe(render(fresh(13)));
  });
});

describe("filtro per giocatore", () => {
  const turnsOfFirstSeat = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13"];

  it("mostra solo le partite del giocatore, ognuna con il suo turno", () => {
    const html = render(fresh(13), { openRounds: [1], filterSeat: 0 });
    expect(rowTurns(html)).toEqual(turnsOfFirstSeat);
    expect(count(html, ROW)).toBe(12);
    expect(count(html, 'aria-label="Punteggio P1"')).toBe(12);
    expect(count(html, TOGGLE)).toBe(0);
  });

  it("riporta le partite concluse e il turno di riposo", () => {
    const html = render(withRoundDone(fresh(13), 5), { filterSeat: 0 });
    expect(html).toContain("1/12 completate");
    expect(html).toContain("Riposa al turno 1<");
  });

  it("una partita conclusa resta al suo posto", () => {
    const html = render(withRoundDone(fresh(13), 5), { filterSeat: 0 });
    expect(rowTurns(html)).toEqual(turnsOfFirstSeat);
  });

  it("con una rosa pari nessuno riposa", () => {
    const html = render(fresh(14), { filterSeat: 0 });
    expect(html).toContain("0/13 completate");
    expect(html).not.toContain("Riposa");
  });

  it("propone tutti i giocatori, poi i nomi in ordine alfabetico con il loro posto", () => {
    const players = ["Zoe", "bruno", "Anna", ...roster(10)];
    const html = render({ players, matches: [] });
    expect(html).toContain('<select aria-label="Filtra per giocatore">');
    expect(all(html, /<option[^>]*>([^<]+)</g)).toEqual([
      "Tutti i giocatori",
      "Anna",
      "bruno",
      ...roster(10),
      "Zoe",
    ]);
    expect(html).toContain('<option value="2">Anna</option>');
  });

  it("dopo una rinomina segue lo stesso posto con il nome nuovo", () => {
    const before = withRoundDone(fresh(13), 5);
    const renamed = renamePlayers(before, ["Zoe", ...before.players.slice(1)]);
    const html = render(renamed, { filterSeat: 0 });
    expect(html).toContain('<option value="0" selected="">Zoe</option>');
    expect(count(html, 'aria-label="Punteggio Zoe"')).toBe(12);
    expect(html).toContain("1/12 completate");
  });

  it("un posto fuori dalla rosa vale per tutti i giocatori", () => {
    const html = render(fresh(13), { openRounds: [1], filterSeat: 13 });
    expect(html).toBe(render(fresh(13), { openRounds: [1] }));
    expect(count(html, TOGGLE)).toBe(13);
  });
});
