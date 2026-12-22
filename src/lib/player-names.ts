// Lettura di un elenco di nomi incollato: uno per riga, oppure separati da virgola,
// punto e virgola o tabulazione (le celle di un foglio di calcolo).

import { MAX_NAME_LENGTH } from "./tournament";

const SEPARATORS = /[\r\n,;\t]+/;
/** Numerazione e punti elenco delle liste copiate da chat e documenti: "1. ", "2) ", "- ", "• ". */
const LIST_MARKER = /^\s*(?:\d+\s*[.):-]|[-–—•*])\s*/;

export function parsePlayerNames(text: string): string[] {
  return text
    .split(SEPARATORS)
    .map((item) => item.replace(LIST_MARKER, "").trim())
    .filter((name) => name !== "");
}

/** Accorcia un nome alla lunghezza massima senza spezzare un'emoji a metà. */
export function shortenName(name: string): string {
  return Array.from(name).slice(0, MAX_NAME_LENGTH).join("").trim();
}
