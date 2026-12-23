import { useId, useState } from "react";

import { parsePlayerNames } from "@/lib/player-names";

type Props = {
  onAdd: (names: string[]) => void;
  onReplace: (names: string[]) => void;
};

/** Pannello per inserire molti nomi insieme, da un elenco copiato altrove. */
export function PasteNames({ onAdd, onReplace }: Props) {
  const fieldId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState("");
  const names = parsePlayerNames(text);

  const finish = (apply: (names: string[]) => void) => {
    apply(names);
    setText("");
    setIsOpen(false);
  };

  if (!isOpen) {
    return (
      <button type="button" onClick={() => setIsOpen(true)} className="roster-btn">
        📋 Incolla elenco
      </button>
    );
  }

  return (
    <div className="space-y-2 rounded-xl border border-neon-cyan/60 bg-card p-3">
      <label
        htmlFor={fieldId}
        className="block text-[11px] font-bold tracking-wide text-muted-foreground"
      >
        Un nome per riga, oppure separati da virgola
      </label>
      <textarea
        id={fieldId}
        autoFocus
        rows={6}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"Anna\nBruno\nCarla"}
        className="w-full resize-y rounded-lg border border-border bg-surface-2 p-3 text-base font-bold text-foreground placeholder:text-muted-foreground/50 sm:text-sm"
      />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => finish(onAdd)}
          disabled={names.length === 0}
          className="roster-btn"
        >
          Aggiungi {names.length || ""}
        </button>
        <button
          type="button"
          onClick={() => finish(onReplace)}
          disabled={names.length === 0}
          className="roster-btn"
        >
          Sostituisci tutti
        </button>
      </div>
      <button
        type="button"
        onClick={() => setIsOpen(false)}
        className="min-h-11 w-full py-2 text-[11px] font-bold text-muted-foreground hover:text-foreground"
      >
        Annulla
      </button>
    </div>
  );
}
