import { useState } from "react";

import { PlayersEditor } from "@/components/PlayersEditor";
import { draftFrom, draftNames, rosterChange, type RosterChange } from "@/lib/roster-draft";
import { validatePlayers } from "@/lib/tournament";

type Props = {
  players: string[];
  /** Falso se non c'è alcun punteggio o servizio da azzerare. */
  hasResults: boolean;
  onRename: (names: string[]) => void;
  onReplace: (names: string[]) => void;
  onResetScores: () => void;
  onNewTournament: () => void;
};

const CHANGE_NOTICE: Record<RosterChange, string | null> = {
  none: null,
  rename: "✓ Solo rinomina · I punteggi saranno mantenuti",
  replace: "⚠ Cambio rosa · Il torneo verrà azzerato",
};

/**
 * La bozza parte dalla rosa ricevuta al montaggio: chi usa questo componente gli
 * assegna una `key` legata alla rosa, così quando la rosa cambia la bozza riparte da lì.
 */
export function PlayersTab(props: Props) {
  const { players, hasResults, onRename, onReplace, onResetScores, onNewTournament } = props;
  const [draft, setDraft] = useState(() => draftFrom(players));

  const names = draftNames(draft);
  const isValid = validatePlayers(names) === null;
  const change = rosterChange(draft, players);

  const save = () => {
    if (change === "rename") onRename(names);
    else if (
      window.confirm(
        "Cambiare la rosa azzererà il torneo (i punteggi attuali andranno persi). Continuare?",
      )
    )
      onReplace(names);
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-2xl border border-border bg-card/60 p-4 sm:p-5">
        <h2 className="mb-3 text-[11px] font-black uppercase tracking-[0.25em] text-neon-cyan">
          ▸ Modifica Rosa
        </h2>
        <PlayersEditor draft={draft} onChange={setDraft} />

        <div className="mt-4 space-y-2">
          {isValid && CHANGE_NOTICE[change] && (
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {CHANGE_NOTICE[change]}
            </p>
          )}
          <button
            type="button"
            onClick={save}
            disabled={!isValid || change === "none"}
            className="w-full rounded-xl border-2 border-neon-cyan bg-neon-cyan/10 py-3 text-[11px] font-black uppercase tracking-[0.3em] text-neon-cyan transition-all hover:bg-neon-cyan/20 disabled:cursor-not-allowed disabled:border-border disabled:bg-transparent disabled:text-muted-foreground"
          >
            💾 Salva Modifiche
          </button>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-card/40 p-4 sm:p-5">
        <h2 className="text-[11px] font-black uppercase tracking-[0.25em] text-destructive">
          ▸ Zona Pericolo
        </h2>
        <button type="button" onClick={onResetScores} disabled={!hasResults} className="danger-btn">
          ↺ Azzera Punteggi (stessa rosa)
        </button>
        <button type="button" onClick={onNewTournament} className="danger-btn">
          🗑 Nuovo Torneo (cancella tutto)
        </button>
      </section>
    </div>
  );
}
