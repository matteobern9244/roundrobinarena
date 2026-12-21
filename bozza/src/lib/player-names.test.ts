import { describe, expect, it } from "vitest";
import { parsePlayerNames, shortenName } from "./player-names";
import { MAX_NAME_LENGTH } from "./tournament";

describe("parsePlayerNames", () => {
  it.each([
    ["uno per riga", "Anna\nBruno\nCarla"],
    ["righe di Windows", "Anna\r\nBruno\r\nCarla"],
    ["separati da virgola", "Anna, Bruno,Carla"],
    ["separati da punto e virgola", "Anna; Bruno; Carla"],
    ["celle di un foglio di calcolo", "Anna\tBruno\tCarla"],
    ["righe vuote e spazi in più", "\n  Anna \n\n Bruno\n\nCarla\n"],
    ["elenco numerato", "1. Anna\n2. Bruno\n3. Carla"],
    ["elenco numerato con parentesi", "1) Anna\n2) Bruno\n10) Carla"],
    ["elenco puntato", "- Anna\n• Bruno\n* Carla"],
  ])("legge i nomi: %s", (_caso, text) => {
    expect(parsePlayerNames(text)).toEqual(["Anna", "Bruno", "Carla"]);
  });

  it("non tocca spazi, trattini e numeri che fanno parte del nome", () => {
    expect(parsePlayerNames("Anna Maria\nJean-Luc\n3 Moschettieri\nLuca 2")).toEqual([
      "Anna Maria",
      "Jean-Luc",
      "3 Moschettieri",
      "Luca 2",
    ]);
  });

  it("un testo senza nomi dà un elenco vuoto", () => {
    expect(parsePlayerNames(" \n, ;\n")).toEqual([]);
  });
});

describe("shortenName", () => {
  it("lascia intatti i nomi entro la lunghezza massima", () => {
    expect(shortenName("Anna")).toBe("Anna");
  });

  it("taglia i nomi più lunghi", () => {
    expect(shortenName("Massimiliano Bartolomei")).toBe("Massimiliano Barto");
    expect(shortenName("Massimiliano Bartolomei")).toHaveLength(MAX_NAME_LENGTH);
  });
});
