// Filtro per giocatore della tab Partite. Ricorda il posto in rosa e non il nome: una rinomina lo segue.

import { hasCollapsibleRounds } from "./open-rounds";

export type PlayerOption = { seat: number; name: string };

/** I giocatori in ordine alfabetico, ognuno con il suo posto in rosa. */
export function playerOptions(players: readonly string[]): PlayerOption[] {
  return players
    .map((name, seat) => ({ seat, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "it", { numeric: true, sensitivity: "base" }));
}

/**
 * Il posto da filtrare davvero, o `null` per tutti i giocatori. La rosa può cambiare da un'altra
 * scheda: il posto scelto può non esistere più, o il torneo essere troppo piccolo per il filtro.
 */
export function activeSeat(seat: number | null, playerCount: number): number | null {
  if (seat === null || seat >= playerCount || !hasCollapsibleRounds(playerCount)) return null;
  return seat;
}
