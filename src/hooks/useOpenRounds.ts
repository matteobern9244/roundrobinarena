import { useCallback, useState } from "react";

import { followCurrentRound, onlyCurrentOpen, openRound, toggleRound } from "@/lib/open-rounds";

const FIRST_ROUND = 1;

/** Turni aperti: seguono da soli il turno in corso, e si chiudono solo su richiesta. */
export function useOpenRounds(current: number | null) {
  const [stored, setRounds] = useState(() => onlyCurrentOpen(current));
  // Stato adeguato durante il rendering: il turno nuovo è già aperto alla prima visualizzazione.
  const rounds = followCurrentRound(stored, current);
  if (rounds !== stored) setRounds(rounds);

  const toggle = useCallback((round: number) => setRounds((r) => toggleRound(r, round)), []);
  const open = useCallback((round: number) => setRounds((r) => openRound(r, round)), []);
  /** Per un torneo che riparte da zero: resta aperto solo il primo turno. */
  const restart = useCallback(() => setRounds(onlyCurrentOpen(FIRST_ROUND)), []);

  return { openRounds: rounds.open, toggleRound: toggle, openRound: open, restartRounds: restart };
}
