import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import { PlayersEditor } from "@/components/PlayersEditor";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useTournament } from "@/hooks/useTournament";
import { draftFrom, draftNames } from "@/lib/roster-draft";
import { DEFAULT_PLAYERS, scheduleSize, validatePlayers, WIN_SCORE } from "@/lib/tournament";

export function SetupPage() {
  const navigate = useNavigate();
  const { loaded, state, startTournament } = useTournament();
  const [draft, setDraft] = useState(() => draftFrom(DEFAULT_PLAYERS));

  // Unico passaggio al torneo, sia salvato sia appena avviato.
  useEffect(() => {
    if (loaded && state) {
      void navigate({ to: "/tournament", replace: true });
    }
  }, [loaded, state, navigate]);

  const names = draftNames(draft);
  const error = validatePlayers(names);
  const { rounds, totalMatches } = scheduleSize(names.length);

  const handleStart = () => {
    if (error) return;
    startTournament(names);
  };

  // Evita un flash della pagina setup se sta per fare redirect.
  if (loaded && state) {
    return null;
  }

  return (
    <main className="relative mx-auto flex min-h-screen max-w-xl flex-col gap-5 px-3 py-6 safe-x safe-bottom sm:gap-6 sm:px-4 sm:py-8">
      <div className="safe-top" />
      <div
        className="absolute right-3 top-3 sm:right-4 sm:top-4"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <ThemeToggle />
      </div>
      <header className="flex flex-col items-center gap-3 text-center">
        <span className="neon-logo text-5xl" aria-hidden>
          🏓
        </span>
        <h1 className="neon-title text-2xl font-black sm:text-3xl">PING PONG</h1>
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground">
          Nuovo Torneo · All vs All · Partita a {WIN_SCORE}
        </p>
      </header>

      <section className="rounded-2xl border border-border bg-card/60 p-4 sm:p-5">
        <h2 className="mb-3 text-[11px] font-black uppercase tracking-[0.25em] text-neon-cyan">
          ▸ Giocatori
        </h2>
        <PlayersEditor draft={draft} onChange={setDraft} />
      </section>

      {!error && (
        <section
          aria-live="polite"
          className="rounded-2xl border border-border bg-card/60 p-4 text-center"
        >
          <div className="grid grid-cols-3 gap-2">
            <Stat value={names.length} label="Giocatori" />
            <Stat value={rounds} label="Turni" />
            <Stat value={totalMatches} label="Partite" />
          </div>
          {names.length % 2 === 1 && (
            <p className="mt-3 text-[10px] font-bold uppercase tracking-widest text-neon-gold">
              🛋️ Numero dispari · Un giocatore riposerà ogni turno
            </p>
          )}
        </section>
      )}

      <button
        type="button"
        onClick={handleStart}
        disabled={!!error}
        className="w-full rounded-2xl border-2 border-neon-cyan bg-neon-cyan/10 py-4 text-sm font-black uppercase tracking-[0.3em] text-neon-cyan transition-all hover:bg-neon-cyan/20 disabled:cursor-not-allowed disabled:border-border disabled:bg-transparent disabled:text-muted-foreground"
        style={!error ? { boxShadow: "var(--glow-cyan)" } : undefined}
      >
        ⚡ Inizia Torneo
      </button>

      <footer className="text-center text-[10px] uppercase tracking-widest text-muted-foreground/60">
        I dati restano solo sul tuo dispositivo
      </footer>
    </main>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div className="text-2xl font-black text-foreground">{value}</div>
      <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
        {label}
      </div>
    </div>
  );
}
