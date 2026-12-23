import { describe, expect, it } from "vitest";
import { activeSeat, playerOptions } from "./player-filter";

describe("playerOptions", () => {
  it("ordina i nomi come in italiano, ignorando maiuscole e accenti e contando i numeri", () => {
    const names = playerOptions(["Zoe", "Gruppo 10", "èlia", "Gruppo 2", "anna", "Bruno"]);
    expect(names.map((option) => option.name)).toEqual([
      "anna",
      "Bruno",
      "èlia",
      "Gruppo 2",
      "Gruppo 10",
      "Zoe",
    ]);
  });

  it("ogni nome conserva il suo posto in rosa", () => {
    expect(playerOptions(["Zoe", "Anna"])).toEqual([
      { seat: 1, name: "Anna" },
      { seat: 0, name: "Zoe" },
    ]);
  });
});

describe("activeSeat", () => {
  it("tiene il posto scelto, primo e ultimo compresi", () => {
    expect(activeSeat(0, 13)).toBe(0);
    expect(activeSeat(12, 13)).toBe(12);
  });

  it("senza scelta vale per tutti i giocatori", () => {
    expect(activeSeat(null, 13)).toBeNull();
  });

  it("un posto fuori dalla rosa vale per tutti i giocatori", () => {
    expect(activeSeat(13, 13)).toBeNull();
  });

  it("con una rosa scesa a 12 giocatori il filtro non c'è più", () => {
    expect(activeSeat(3, 12)).toBeNull();
  });
});
