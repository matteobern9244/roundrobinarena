import { useEffect, useState, type RefObject } from "react";

import { roundSectionId } from "@/lib/round-section";

/** Altezza dell'intestazione fissa: in `styles.css` è il margine di scorrimento dei turni. */
const HEADER_HEIGHT_VAR = "--sticky-header-height";
/** Striscia in basso occupata dal pulsante, area sicura compresa: la calcola `styles.css`. */
const JUMP_STRIP_VAR = "--jump-strip";

/**
 * `true` quando la sezione del turno è tutta fuori dall'area leggibile, cioè fra l'intestazione
 * fissa e il pulsante in basso. L'intestazione cresce quando c'è l'avviso di salvataggio fallito,
 * quindi a ogni sua variazione l'area si ricalcola.
 */
export function useRoundOutOfView(round: number, headerRef: RefObject<HTMLElement | null>) {
  const [isOutOfView, setIsOutOfView] = useState(false);

  useEffect(() => {
    const header = headerRef.current;
    const section = document.getElementById(roundSectionId(round));
    if (!header || !section) return;

    const root = document.documentElement;
    let viewObserver: IntersectionObserver | undefined;

    const headerObserver = new ResizeObserver(() => {
      const top = header.offsetHeight;
      const bottom = parseFloat(getComputedStyle(root).getPropertyValue(JUMP_STRIP_VAR)) || 0;
      root.style.setProperty(HEADER_HEIGHT_VAR, `${top}px`);

      viewObserver?.disconnect();
      viewObserver = new IntersectionObserver(
        (entries) => setIsOutOfView(!entries.at(-1)?.isIntersecting),
        { rootMargin: `-${top}px 0px -${bottom}px 0px` },
      );
      viewObserver.observe(section);
    });
    headerObserver.observe(header);

    return () => {
      headerObserver.disconnect();
      viewObserver?.disconnect();
      root.style.removeProperty(HEADER_HEIGHT_VAR);
    };
  }, [round, headerRef]);

  return isOutOfView;
}
