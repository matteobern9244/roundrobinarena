import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { useNavigate } from "@tanstack/react-router";

import { ThemeToggle } from "@/components/ThemeToggle";
import { JumpToCurrentRound } from "@/components/tournament/JumpToCurrentRound";
import { MatchesView } from "@/components/tournament/MatchesView";
import { PlayersTab } from "@/components/tournament/PlayersTab";
import { useFlash } from "@/hooks/useFlash";
import { useOpenRounds } from "@/hooks/useOpenRounds";
import { useTournament, type UseTournament } from "@/hooks/useTournament";
import { hasCollapsibleRounds } from "@/lib/open-rounds";
import { activeSeat } from "@/lib/player-filter";
import {
  colorOf,
  colorsByPlayer,
  completedByRound,
  computeStandings,
  currentRound,
  MEDALS,
  scheduleSize,
  WIN_SCORE,
  type Match,
  type TournamentState,
} from "@/lib/tournament";

type Tab = "matches" | "standings" | "players";

const SAVED_FLASH_MS = 1400;

export function TournamentPage() {
  const navigate = useNavigate();
  const { loaded, state, ...tournament } = useTournament();

  // Se non c'è un torneo salvato → torna al setup.
  useEffect(() => {
    if (loaded && !state) {
      void navigate({ to: "/", replace: true });
    }
  }, [loaded, state, navigate]);

  if (!loaded || !state) return null;
  return <ActiveTournament state={state} {...tournament} />;
}

type ActiveTournamentProps = Omit<UseTournament, "loaded" | "state"> & { state: TournamentState };

/** Resta montato cambiando tab: qui vivono i turni aperti e il filtro, che così non si perdono. */
function ActiveTournament(props: ActiveTournamentProps) {
  const { state, saves, saveFailed } = props;
  const { players, matches } = state;
  const justSaved = useFlash(saves, SAVED_FLASH_MS);
  const headerRef = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<Tab>("matches");

  const completed = useMemo(() => completedByRound(matches), [matches]);
  const current = currentRound(players.length, completed);
  const { openRounds, toggleRound, openRound, restartRounds } = useOpenRounds(current);
  const [filterSeat, setFilterSeat] = useState<number | null>(null);

  const done = matches.filter((m) => m.winner).length;
  const total = scheduleSize(players.length).totalMatches;
  const pct = total === 0 ? 0 : Math.floor((done * 100) / total);

  const canJump =
    tab === "matches" &&
    hasCollapsibleRounds(players.length) &&
    activeSeat(filterSeat, players.length) === null;

  // Turni aperti e filtro si azzerano qui, dove si sa se è un cambio di rosa o una rinomina.
  const handleReplaceRoster = (names: string[]) => {
    props.startTournament(names);
    restartRounds();
    setFilterSeat(null);
  };

  const handleResetScores = () => {
    if (!window.confirm("Azzerare tutti i punteggi? La rosa e il calendario restano gli stessi."))
      return;
    props.resetScores();
    restartRounds();
  };

  const handleNewTournament = () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Iniziare un nuovo torneo? Verrà cancellato quello attuale.")
    )
      return;
    props.clearTournament();
  };

  return (
    <div className="min-h-screen bg-background text-foreground safe-x">
      <Header
        headerRef={headerRef}
        playersCount={players.length}
        done={done}
        total={total}
        pct={pct}
        tab={tab}
        onTab={setTab}
        saveFailed={saveFailed}
      />

      <main className="mx-auto max-w-3xl px-3 py-5 sm:px-4 sm:py-6 safe-bottom">
        <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
          {tab === "matches" && (
            <MatchesView
              players={players}
              matches={matches}
              completed={completed}
              current={current}
              openRounds={openRounds}
              onToggleRound={toggleRound}
              filterSeat={filterSeat}
              onFilter={setFilterSeat}
              onScoreChange={props.changeScore}
              onAssignServer={props.assignServer}
            />
          )}

          {tab === "standings" && (
            <StandingsView
              players={players}
              matches={matches}
              allDone={done === total && total > 0}
            />
          )}

          {tab === "players" && (
            <PlayersTab
              key={JSON.stringify(players)}
              players={players}
              hasResults={matches.length > 0}
              onRename={props.renamePlayers}
              onReplace={handleReplaceRoster}
              onResetScores={handleResetScores}
              onNewTournament={handleNewTournament}
            />
          )}
        </div>
      </main>

      {/* Subito prima di «Salvato»: quando c'è, il CSS alza il messaggio sopra il pulsante. */}
      {canJump && current !== null && (
        <JumpToCurrentRound round={current} headerRef={headerRef} onOpenRound={openRound} />
      )}

      {justSaved && !saveFailed && (
        <div className="saved-toast" role="status" aria-live="polite">
          ✓ Salvato
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────  HEADER  ───────────────────────────── */

function Header({
  headerRef,
  playersCount,
  done,
  total,
  pct,
  tab,
  onTab,
  saveFailed,
}: {
  headerRef: RefObject<HTMLElement | null>;
  playersCount: number;
  done: number;
  total: number;
  pct: number;
  tab: Tab;
  onTab: (t: Tab) => void;
  saveFailed: boolean;
}) {
  const tabs: { id: Tab; label: string }[] = [
    { id: "matches", label: "⚡ Partite" },
    { id: "standings", label: "🏆 Classifica" },
    { id: "players", label: "👥 Giocatori" },
  ];

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 border-b border-border safe-top"
      style={{ background: "var(--gradient-header)" }}
    >
      <div className="mx-auto max-w-3xl px-3 pt-3 sm:px-4 sm:pt-4">
        {/* Riga 1: logo + titolo + theme toggle */}
        <div className="mb-2 flex items-center gap-3">
          <span className="neon-logo text-2xl sm:text-3xl" aria-hidden>
            🏓
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="neon-title text-base font-black leading-none sm:text-xl">PING PONG</h1>
            <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground sm:tracking-[0.25em]">
              {playersCount} Giocatori · A {WIN_SCORE}
            </p>
          </div>
          <ThemeToggle />
        </div>

        {/* Riga 2: barra di progresso a tutta larghezza */}
        <div className="mb-2 flex items-center gap-2">
          <div
            className="progress-bar flex-1"
            role="progressbar"
            aria-label="Avanzamento torneo"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuetext={`${done} di ${total} partite completate (${pct}%)`}
          >
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums">
            {done}/{total} · {pct}%
          </span>
        </div>

        {/* Riga 3: tab di navigazione */}
        <div role="tablist" aria-label="Sezioni del torneo" className="flex items-center sm:gap-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              onClick={() => onTab(t.id)}
              className={`nav-tab ${tab === t.id ? "active" : ""}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {saveFailed && (
        <p
          role="alert"
          className="border-t border-destructive/60 bg-destructive/10 px-3 py-2 text-center text-[11px] font-bold text-destructive"
        >
          ⚠ Salvataggio non riuscito · I punteggi restano solo finché l'app è aperta
        </p>
      )}
    </header>
  );
}

/* ───────────────────────────  STANDINGS  ──────────────────────────── */

function StandingsView({
  players,
  matches,
  allDone,
}: {
  players: string[];
  matches: Match[];
  allDone: boolean;
}) {
  // Si calcola qui e non nella pagina: serve solo con la tab Classifica aperta.
  const standings = useMemo(() => computeStandings(players, matches), [players, matches]);
  const colors = useMemo(() => colorsByPlayer(players), [players]);

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      {allDone && standings[0] && (
        <div className="champion-banner">
          🎉 Campione:{" "}
          <span
            className="player-ink"
            style={{ "--player-color": colorOf(colors, standings[0].player) } as CSSProperties}
          >
            {standings[0].player}
          </span>{" "}
          🎉
        </div>
      )}

      {/* ─── TABELLA RIASSUNTIVA — sempre visibile, anche su mobile ─── */}
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {["#", "Giocatore", "G", "V", "P", "PF", "PS", "+/−"].map((h, i) => (
                <th
                  key={h}
                  className={`border-b border-border py-2.5 text-[9px] font-bold uppercase tracking-widest text-muted-foreground sm:text-[10px] ${
                    i === 1 ? "px-2 text-left sm:px-3" : "px-1.5 text-center sm:px-3"
                  }`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {standings.map((s, i) => {
              const diff = s.pf - s.pa;
              const color = colorOf(colors, s.player);
              return (
                <tr
                  key={s.player}
                  className={`standings-row border-b border-border last:border-b-0 ${
                    i === 0 ? "is-top" : ""
                  }`}
                >
                  <td className="px-1.5 py-2.5 text-center text-sm font-black sm:px-3 sm:py-3 sm:text-base">
                    {MEDALS[i] ?? i + 1}
                  </td>
                  <td className="px-2 py-2.5 sm:px-3 sm:py-3">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <span
                        aria-hidden="true"
                        className="player-dot"
                        style={{ backgroundColor: color }}
                      />
                      <span
                        className="player-ink truncate text-xs font-bold sm:text-sm"
                        style={{ "--player-color": color } as CSSProperties}
                      >
                        {s.player}
                      </span>
                    </div>
                  </td>
                  <td className="px-1.5 py-2.5 text-center text-xs tabular-nums sm:px-3 sm:py-3 sm:text-sm">
                    {s.played}
                  </td>
                  <td className="px-1.5 py-2.5 text-center text-xs font-bold tabular-nums text-neon-lime sm:px-3 sm:py-3 sm:text-sm">
                    {s.wins}
                  </td>
                  <td className="px-1.5 py-2.5 text-center text-xs tabular-nums text-muted-foreground sm:px-3 sm:py-3 sm:text-sm">
                    {s.losses}
                  </td>
                  <td className="px-1.5 py-2.5 text-center text-xs tabular-nums sm:px-3 sm:py-3 sm:text-sm">
                    {s.pf}
                  </td>
                  <td className="px-1.5 py-2.5 text-center text-xs tabular-nums sm:px-3 sm:py-3 sm:text-sm">
                    {s.pa}
                  </td>
                  <td
                    className="px-1.5 py-2.5 text-center text-xs font-bold tabular-nums sm:px-3 sm:py-3 sm:text-sm"
                    style={{ color: diff >= 0 ? "var(--neon-lime)" : "var(--neon-red)" }}
                  >
                    {diff > 0 ? "+" : ""}
                    {diff}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ─── GRIGLIA CARD GIOCATORE — 2 colonne sempre ─── */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        {standings.map((s, i) => {
          const color = colorOf(colors, s.player);
          const winRate = s.played > 0 ? Math.round((s.wins / s.played) * 100) : 0;
          const isTop = i === 0;
          return (
            <div
              key={s.player}
              className="rounded-2xl border bg-card p-3 transition-transform hover:-translate-y-0.5 sm:p-4"
              style={{
                borderColor: isTop ? "var(--neon-gold)" : color,
                boxShadow: isTop
                  ? "0 0 14px color-mix(in oklab, var(--neon-gold) 25%, transparent)"
                  : undefined,
              }}
            >
              <div className="mb-1.5 text-center text-base font-black sm:mb-2 sm:text-lg">
                {MEDALS[i] ?? <span className="text-muted-foreground">#{i + 1}</span>}
              </div>
              <div
                className="player-ink mb-2 truncate text-center text-sm font-black sm:mb-3 sm:text-base"
                style={{ "--player-color": color } as CSSProperties}
              >
                {s.player}
              </div>
              <div className="mb-2 grid grid-cols-3 gap-1 text-center sm:mb-3 sm:gap-2">
                <MiniStat color="var(--neon-lime)" value={s.wins} label="Vinte" />
                <MiniStat color="var(--neon-red)" value={s.losses} label="Perse" />
                <MiniStat color="var(--neon-cyan)" value={s.pf} label="PF" />
              </div>
              <div className="mb-1 h-1 overflow-hidden rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${winRate}%`,
                    background: `linear-gradient(90deg, ${color}, var(--neon-lime))`,
                  }}
                />
              </div>
              <div
                className="player-ink text-center text-[9px] font-bold uppercase tracking-widest sm:text-[10px]"
                style={{ "--player-color": color } as CSSProperties}
              >
                {winRate}% vittorie
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MiniStat({ color, value, label }: { color: string; value: number; label: string }) {
  return (
    <div>
      <div className="text-sm font-black tabular-nums sm:text-base" style={{ color }}>
        {value}
      </div>
      <div className="text-[8px] font-bold uppercase tracking-widest text-muted-foreground sm:text-[9px]">
        {label}
      </div>
    </div>
  );
}
