import { memo, useCallback, useState } from "react";
import type { ClipboardEvent, Dispatch, KeyboardEvent, SetStateAction } from "react";

import { PasteNames } from "@/components/PasteNames";
import { parsePlayerNames } from "@/lib/player-names";
import {
  addNames,
  addRow,
  draftNames,
  removeRow,
  renameRow,
  replaceNames,
  type AddedNames,
  type RosterDraft,
  type RosterRow,
} from "@/lib/roster-draft";
import { MAX_NAME_LENGTH, MIN_PLAYERS, playerColor, validatePlayers } from "@/lib/tournament";

type Props = {
  draft: RosterDraft;
  onChange: Dispatch<SetStateAction<RosterDraft>>;
};

export function PlayersEditor({ draft, onChange }: Props) {
  const names = draftNames(draft);
  const error = validatePlayers(names);
  const nameCounts = new Map<string, number>();
  for (const name of names) {
    const key = name.trim().toLowerCase();
    if (key) nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  const [outcome, setOutcome] = useState<string | null>(null);
  /** La riga appena aggiunta prende il cursore, così i nomi si scrivono uno dietro l'altro. */
  const [newRowId, setNewRowId] = useState<number | null>(null);

  const rename = useCallback(
    (id: number, name: string) => onChange((prev) => renameRow(prev, id, name)),
    [onChange],
  );
  const remove = useCallback((id: number) => onChange((prev) => removeRow(prev, id)), [onChange]);

  const add = () => {
    setNewRowId(draft.nextId);
    onChange(addRow(draft));
  };

  const insert = (combine: typeof addNames) => (names: string[]) => {
    const result = combine(draft, names);
    onChange(result.draft);
    setOutcome(describe(result));
  };

  // Invio passa al nome successivo; dall'ultimo ne aggiunge uno nuovo.
  const handleKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const field = event.target;
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    if (!(field instanceof HTMLInputElement) || field.value.trim() === "") return;
    event.preventDefault();
    const next = field.closest("li")?.nextElementSibling?.querySelector("input");
    if (next) next.focus();
    else add();
  };

  // Un elenco su più righe incollato in un campo diventerebbe un nome solo: lo aggiungiamo intero.
  const handlePaste = (event: ClipboardEvent<HTMLUListElement>) => {
    const text = event.clipboardData.getData("text");
    if (!/[\r\n]/.test(text.trim())) return;
    event.preventDefault();
    insert(addNames)(parsePlayerNames(text));
  };

  return (
    <div className="space-y-3">
      <ul className="space-y-2" onKeyDown={handleKeyDown} onPaste={handlePaste}>
        {draft.rows.map((row, index) => {
          const trimmed = row.name.trim();
          const isInvalid = trimmed === "" || (nameCounts.get(trimmed.toLowerCase()) ?? 0) > 1;
          return (
            <PlayerRow
              key={row.id}
              row={row}
              position={index + 1}
              color={playerColor(index)}
              hasFocus={row.id === newRowId}
              canRemove={draft.rows.length > MIN_PLAYERS}
              isInvalid={isInvalid}
              onRename={rename}
              onRemove={remove}
            />
          );
        })}
      </ul>

      <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2">
        <button type="button" onClick={add} className="roster-btn">
          + Aggiungi giocatore ({draft.rows.length})
        </button>
        <PasteNames onAdd={insert(addNames)} onReplace={insert(replaceNames)} />
      </div>

      {outcome && (
        <p role="status" className="text-xs font-bold tracking-wide text-muted-foreground">
          {outcome}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs font-bold tracking-wide text-destructive">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}

type PlayerRowProps = {
  row: RosterRow;
  position: number;
  color: string;
  hasFocus: boolean;
  canRemove: boolean;
  isInvalid: boolean;
  onRename: (id: number, name: string) => void;
  onRemove: (id: number) => void;
};

const PlayerRow = memo(function PlayerRow(props: PlayerRowProps) {
  const { row, position, color, hasFocus, canRemove, isInvalid, onRename, onRemove } = props;
  return (
    <li className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-1.5">
      <span aria-hidden className="roster-dot" style={{ color }} />
      <span className="min-w-6 text-xs font-bold tabular-nums text-muted-foreground">
        {String(position).padStart(2, "0")}
      </span>
      <input
        type="text"
        value={row.name}
        autoFocus={hasFocus}
        aria-label={`Nome del giocatore ${position}`}
        aria-invalid={isInvalid || undefined}
        placeholder={`Giocatore ${position}`}
        maxLength={MAX_NAME_LENGTH}
        enterKeyHint="next"
        autoComplete="off"
        onChange={(e) => onRename(row.id, e.target.value)}
        className="min-w-0 flex-1 bg-transparent font-mono text-base font-bold tracking-wide text-foreground placeholder:text-muted-foreground/50 sm:text-sm"
      />
      <button
        type="button"
        onClick={() => onRemove(row.id)}
        disabled={!canRemove}
        aria-label={`Rimuovi ${row.name || `giocatore ${position}`}`}
        className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-md border border-border text-sm text-muted-foreground transition-colors hover:border-destructive hover:text-destructive disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-border disabled:hover:text-muted-foreground"
      >
        ✕
      </button>
    </li>
  );
});

function describe({ added, duplicates, shortened }: AddedNames): string {
  const parts = [added === 1 ? "Aggiunto 1 nome" : `Aggiunti ${added} nomi`];
  if (duplicates.length > 0) parts.push(`già presenti, saltati: ${duplicates.join(", ")}`);
  if (shortened.length > 0)
    parts.push(`accorciati a ${MAX_NAME_LENGTH} caratteri: ${shortened.join(", ")}`);
  return parts.join(" · ");
}
