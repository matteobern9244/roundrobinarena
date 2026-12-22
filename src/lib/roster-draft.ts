// Bozza della rosa mentre la si modifica. Ogni riga ha un'identità propria: è ciò che
// distingue "ho corretto il nome di Fabio" da "ho tolto Fabio e aggiunto un altro", due
// modifiche che guardando solo l'elenco dei nomi sarebbero indistinguibili.

import { shortenName } from "./player-names";
import { MIN_PLAYERS } from "./tournament";

export type RosterRow = { readonly id: number; readonly name: string };

export type RosterDraft = {
  /** Nelle righe della rosa di partenza l'id è la posizione; le righe nuove proseguono da lì. */
  readonly rows: readonly RosterRow[];
  readonly nextId: number;
};

/** Che cosa comporta salvare la bozza: niente, una rinomina, oppure una rosa diversa. */
export type RosterChange = "none" | "rename" | "replace";

export type AddedNames = {
  draft: RosterDraft;
  added: number;
  /** Nomi saltati perché già presenti. */
  duplicates: string[];
  /** Nomi accorciati alla lunghezza massima. */
  shortened: string[];
};

export function draftFrom(players: readonly string[]): RosterDraft {
  return { rows: players.map((name, id) => ({ id, name })), nextId: players.length };
}

export function draftNames(draft: RosterDraft): string[] {
  return draft.rows.map((row) => row.name.trim());
}

export function rosterChange(draft: RosterDraft, players: readonly string[]): RosterChange {
  const names = draftNames(draft);
  const samePeople =
    draft.rows.length === players.length && draft.rows.every((row, seat) => row.id === seat);
  if (samePeople) return names.every((name, seat) => name === players[seat]) ? "none" : "rename";

  const roster = new Set(players);
  const sameNames = names.length === players.length && names.every((name) => roster.has(name));
  return sameNames ? "none" : "replace";
}

export function renameRow(draft: RosterDraft, id: number, name: string): RosterDraft {
  return { ...draft, rows: draft.rows.map((row) => (row.id === id ? { id, name } : row)) };
}

export function removeRow(draft: RosterDraft, id: number): RosterDraft {
  if (draft.rows.length <= MIN_PLAYERS) return draft;
  return { ...draft, rows: draft.rows.filter((row) => row.id !== id) };
}

export function addRow(draft: RosterDraft): RosterDraft {
  return {
    rows: [...draft.rows, { id: draft.nextId, name: "" }],
    nextId: draft.nextId + 1,
  };
}

/** Aggiunge più nomi in fondo, saltando quelli già presenti e togliendo le righe rimaste vuote. */
export function addNames(draft: RosterDraft, names: readonly string[]): AddedNames {
  const rows = draft.rows.filter((row) => row.name.trim() !== "");
  const present = new Set(rows.map((row) => row.name.trim().toLowerCase()));
  const duplicates: string[] = [];
  const shortened: string[] = [];
  let nextId = draft.nextId;

  for (const original of names) {
    const name = shortenName(original);
    if (present.has(name.toLowerCase())) {
      duplicates.push(name);
      continue;
    }
    if (name !== original) shortened.push(name);
    present.add(name.toLowerCase());
    rows.push({ id: nextId++, name });
  }
  return { draft: { rows, nextId }, added: nextId - draft.nextId, duplicates, shortened };
}

/** Come `addNames`, ma partendo da una rosa vuota: i nomi di prima spariscono. */
export function replaceNames(draft: RosterDraft, names: readonly string[]): AddedNames {
  return addNames({ rows: [], nextId: draft.nextId }, names);
}
