import { describe, expect, it } from "vitest";
import {
  addNames,
  addRow,
  draftFrom,
  draftNames,
  removeRow,
  renameRow,
  replaceNames,
  rosterChange,
} from "./roster-draft";
import { MAX_NAME_LENGTH } from "./tournament";

const roster = ["Anna", "Bruno", "Carla"];

describe("rosterChange", () => {
  it("una bozza non toccata non cambia nulla", () => {
    expect(rosterChange(draftFrom(roster), roster)).toBe("none");
  });

  it("correggere un nome è una rinomina", () => {
    expect(rosterChange(renameRow(draftFrom(roster), 0, "Annalisa"), roster)).toBe("rename");
  });

  it("scambiare due nomi è una rinomina: i risultati seguono la riga", () => {
    const swapped = renameRow(renameRow(draftFrom(roster), 0, "Bruno"), 1, "Anna");
    expect(rosterChange(swapped, roster)).toBe("rename");
  });

  it("togliere un giocatore e aggiungerne un altro cambia la rosa, anche se il numero resta uguale", () => {
    const draft = addNames(removeRow(draftFrom(roster), 0), ["Dario"]).draft;
    expect(draftNames(draft)).toEqual(["Bruno", "Carla", "Dario"]);
    expect(rosterChange(draft, roster)).toBe("replace");
  });

  it("aggiungere un giocatore cambia la rosa", () => {
    expect(rosterChange(addNames(draftFrom(roster), ["Dario"]).draft, roster)).toBe("replace");
  });

  it("incollare di nuovo gli stessi nomi in altro ordine non cambia nulla", () => {
    const draft = replaceNames(draftFrom(roster), ["Carla", "Anna", "Bruno"]).draft;
    expect(rosterChange(draft, roster)).toBe("none");
  });

  it("gli spazi attorno al nome non contano", () => {
    expect(rosterChange(renameRow(draftFrom(roster), 1, " Bruno "), roster)).toBe("none");
  });
});

describe("righe della bozza", () => {
  it("ogni riga nuova ha un'identità mai usata, anche dopo una rimozione", () => {
    const draft = addRow(removeRow(addRow(draftFrom(roster)), 3));
    expect(draft.rows.map((row) => row.id)).toEqual([0, 1, 2, 4]);
  });

  it("non scende sotto il numero minimo di giocatori", () => {
    const two = draftFrom(["Anna", "Bruno"]);
    expect(removeRow(two, 0)).toBe(two);
  });
});

describe("addNames", () => {
  it("aggiunge in fondo e toglie le righe rimaste vuote", () => {
    const result = addNames(addRow(draftFrom(roster)), ["Dario", "Elena"]);
    expect(draftNames(result.draft)).toEqual(["Anna", "Bruno", "Carla", "Dario", "Elena"]);
    expect(result.added).toBe(2);
  });

  it("salta e segnala i nomi già presenti, senza distinguere maiuscole", () => {
    const result = addNames(draftFrom(roster), ["ANNA", "Dario", "dario"]);
    expect(draftNames(result.draft)).toEqual(["Anna", "Bruno", "Carla", "Dario"]);
    expect(result.duplicates).toEqual(["ANNA", "dario"]);
    expect(result.added).toBe(1);
  });

  it("accorcia e segnala i nomi troppo lunghi", () => {
    const result = addNames(draftFrom(roster), ["Massimiliano Bartolomei"]);
    expect(result.shortened).toEqual(["Massimiliano Barto"]);
    expect(result.shortened[0]).toHaveLength(MAX_NAME_LENGTH);
  });

  it("accetta centinaia di nomi", () => {
    const names = Array.from({ length: 500 }, (_, i) => `Giocatore ${i + 1}`);
    const result = replaceNames(draftFrom(roster), names);
    expect(result.added).toBe(500);
    expect(draftNames(result.draft)).toEqual(names);
  });
});
