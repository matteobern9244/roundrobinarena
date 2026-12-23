import { describe, expect, it } from "vitest";
import {
  followCurrentRound,
  hasCollapsibleRounds,
  onlyCurrentOpen,
  openRound,
  toggleRound,
  type OpenRounds,
} from "./open-rounds";

const opened = ({ open }: OpenRounds) => [...open].sort((a, b) => a - b);

describe("turni richiudibili", () => {
  it("fino a 12 giocatori no, da 13 sì", () => {
    expect(hasCollapsibleRounds(12)).toBe(false);
    expect(hasCollapsibleRounds(13)).toBe(true);
  });

  it("all'inizio è aperto solo il turno in corso", () => {
    expect(opened(onlyCurrentOpen(4))).toEqual([4]);
  });

  it("a torneo finito sono tutti chiusi", () => {
    expect(opened(onlyCurrentOpen(null))).toEqual([]);
  });
});

describe("followCurrentRound", () => {
  it("completato un turno apre il successivo e lascia aperto quello appena finito", () => {
    expect(opened(followCurrentRound(onlyCurrentOpen(1), 2))).toEqual([1, 2]);
  });

  it("se il turno in corso non cambia restituisce lo stesso oggetto", () => {
    const rounds = onlyCurrentOpen(1);
    expect(followCurrentRound(rounds, 1)).toBe(rounds);
  });

  it("non riapre il turno in corso chiuso a mano", () => {
    const closed = toggleRound(onlyCurrentOpen(1), 1);
    expect(opened(followCurrentRound(closed, 1))).toEqual([]);
  });

  it("finito il torneo non chiude nulla", () => {
    expect(opened(followCurrentRound(onlyCurrentOpen(13), null))).toEqual([13]);
  });

  it("se un turno torna incompleto lo riapre", () => {
    const allClosed = onlyCurrentOpen(null);
    expect(opened(followCurrentRound(allClosed, 7))).toEqual([7]);
  });
});

describe("apertura a mano", () => {
  it("toggleRound apre un turno chiuso senza toccare gli altri", () => {
    expect(opened(toggleRound(onlyCurrentOpen(1), 5))).toEqual([1, 5]);
  });

  it("toggleRound chiude un turno aperto senza modificare l'oggetto ricevuto", () => {
    const rounds = onlyCurrentOpen(1);
    expect(opened(toggleRound(rounds, 1))).toEqual([]);
    expect(opened(rounds)).toEqual([1]);
  });

  it("openRound apre un turno chiuso", () => {
    expect(opened(openRound(onlyCurrentOpen(1), 3))).toEqual([1, 3]);
  });

  it("openRound su un turno già aperto restituisce lo stesso oggetto", () => {
    const rounds = onlyCurrentOpen(1);
    expect(openRound(rounds, 1)).toBe(rounds);
  });
});
