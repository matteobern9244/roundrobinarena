import type { RefObject } from "react";
import { flushSync } from "react-dom";

import { useRoundOutOfView } from "@/hooks/useRoundOutOfView";
import { roundSectionId } from "@/lib/round-section";

type Props = {
  /** Il turno in corso. */
  round: number;
  headerRef: RefObject<HTMLElement | null>;
  onOpenRound: (round: number) => void;
};

/** Pulsante sospeso in basso, visibile solo quando il turno in corso è fuori vista. */
export function JumpToCurrentRound({ round, headerRef, onOpenRound }: Props) {
  const isOutOfView = useRoundOutOfView(round, headerRef);
  if (!isOutOfView) return null;

  const jump = () => {
    // Il turno va aperto prima di scorrere: da chiuso, l'ultimo non arriverebbe in cima alla pagina.
    flushSync(() => onOpenRound(round));
    const section = document.getElementById(roundSectionId(round));
    const prefersStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section?.scrollIntoView({ block: "start", behavior: prefersStill ? "auto" : "smooth" });
    section?.querySelector<HTMLElement>("h2 > button")?.focus({ preventScroll: true });
  };

  return (
    <button type="button" onClick={jump} className="jump-button">
      Vai al turno in corso
    </button>
  );
}
