import { useEffect, useRef, useState } from "react";

import { initPWA } from "@/pwa-register";

const UPDATE_PROMPT_HEIGHT_VAR = "--update-prompt-height";

/**
 * Registra il Service Worker e mostra un toast quando una nuova versione
 * dell'app è pronta. Cliccando "Aggiorna" si applica subito e si ricarica;
 * cliccando "Dopo" lo si chiude senza interrompere la partita.
 */
export function UpdatePrompt() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);
  const updateRef = useRef<((reload?: boolean) => Promise<void>) | null>(null);
  const promptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void initPWA({
      onNeedRefresh: () => {
        if (!cancelled) {
          setNeedRefresh(true);
          setDismissed(false);
        }
      },
    }).then((updateSW) => {
      if (cancelled) return;
      updateRef.current = updateSW;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const visible = needRefresh && !dismissed;

  useEffect(() => {
    if (!visible) return;
    const el = promptRef.current;
    if (!el) return;

    const root = document.documentElement;
    const updateHeight = () => {
      root.style.setProperty(UPDATE_PROMPT_HEIGHT_VAR, `${el.offsetHeight}px`);
    };
    updateHeight();

    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);

    return () => {
      observer.disconnect();
      root.style.removeProperty(UPDATE_PROMPT_HEIGHT_VAR);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div ref={promptRef} role="alert" className="update-prompt">
      <span className="min-w-0 flex-1 text-[10px] font-bold leading-snug uppercase tracking-[0.12em] text-foreground">
        ⚡ Nuova versione disponibile
      </span>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          title="Rimanda aggiornamento"
          onClick={() => setDismissed(true)}
          className="min-h-11 min-w-11 rounded-md border border-border bg-surface-1/70 px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-foreground transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-cyan"
        >
          Dopo
        </button>
        <button
          type="button"
          disabled={updating}
          onClick={() => {
            setUpdating(true);
            void updateRef.current?.(true);
          }}
          className="min-h-11 rounded-md border border-neon-cyan bg-neon-cyan/10 px-3 text-[10px] font-black uppercase tracking-[0.12em] text-neon-cyan transition-colors hover:bg-neon-cyan/20 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-cyan"
        >
          Aggiorna
        </button>
      </div>
    </div>
  );
}
