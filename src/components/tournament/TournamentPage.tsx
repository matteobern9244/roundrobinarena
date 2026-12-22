import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import { ThemeToggle } from "@/components/ThemeToggle";
import { PlayersTab } from "@/components/tournament/PlayersTab";
import { useFlash } from "@/hooks/useFlash";
import { useTournament } from "@/hooks/useTournament";
import {
  colorsByPlayer,
  computeStandings,
  currentServer,
  matchTotalPoints,
  MEDALS,
  rebuildLiveRounds,
  scheduleSize,
  WIN_SCORE,
  type Match,
  type ScoreField,
  type ServerSide,
} from "@/lib/tournament";

type Tab = "matches" | "standings" | "players";

const SAVED_FLASH_MS = 1400;

type PlayerColors = ReadonlyMap<string, string>;

/** Calendario e classifica contengono solo nomi della rosa: il ripiego serve al tipo della mappa. */
function colorOf(colors: PlayerColors, player: string): string {
  return colors.get(player) ?? "currentColor";
}

export function TournamentPage() {
  const navigate = useNavigate();
  const {
    loaded,
    state,
    saves,
    saveFailed,
    startTournament,
    clearTournament,
    resetScores,
    renamePlayers,
    changeScore,
    assignServer,
  } = useTournament();
  const justSaved = useFlash(saves, SAVED_FLASH_MS);
  const [tab, setTab] = useState<Tab>("matches");

  // Se non c'è un torneo salvato → torna al setup.
  useEffect(() => {
    if (loaded && !state) {
      void navigate({ to: "/", replace: true });
    }
  }, [loaded, state, navigate]);

  if (!loaded || !state) return null;

  const { players, matches } = state;
  const liveRounds = rebuildLiveRounds(players, matches);
  const standings = computeStandings(players, matches);
  const colors = colorsByPlayer(players);
  const done = matches.filter((m) => m.winner).length;
  const total = scheduleSize(players.length).totalMatches;
  const pct = total === 0 ? 0 : Math.floor((done * 100) / total);

  const handleResetScores = () => {
    if (window.confirm("Azzerare tutti i punteggi? La rosa e il calendario restano gli stessi."))
      resetScores();
  };

  const handleNewTournament = () => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Iniziare un nuovo torneo? Verrà cancellato quello attuale.")
    )
      return;
    clearTournament();
  };

  return (
    <div className="min-h-screen bg-background text-foreground safe-x">
      <Header
        playersCount={players.length}
        done={done}
        total={total}
        pct={pct}
        tab={tab}
        onTab={setTab}
        saveFailed={saveFailed}
      />

      <main className="mx-auto max-w-3xl px-3 py-5 sm:px-4 sm:py-6 safe-bottom">
        {tab === "matches" && (
          <MatchesView
            rounds={liveRounds}
            colors={colors}
            onScoreChange={changeScore}
            onAssignServer={assignServer}
          />
        )}

        {tab === "standings" && (
          <StandingsView
            standings={standings}
            colors={colors}
            allDone={done === total && total > 0}
          />
        )}

        {tab === "players" && (
          <PlayersTab
            key={JSON.stringify(players)}
            players={players}
            hasResults={matches.length > 0}
            onRename={renamePlayers}
            onReplace={startTournament}
            onResetScores={handleResetScores}
            onNewTournament={handleNewTournament}
          />
        )}
      </main>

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
  playersCount,
  done,
  total,
  pct,
  tab,
  onTab,
  saveFailed,
}: {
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
          <div className="progress-bar flex-1">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums">
            {done}/{total} · {pct}%
          </span>
        </div>

        {/* Riga 3: tab scrollabili orizzontalmente */}
        <div className="-mx-3 sm:-mx-4">
          <div className="scrollbar-hidden flex items-center gap-1 overflow-x-auto px-3 sm:px-4">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onTab(t.id)}
                className={`nav-tab ${tab === t.id ? "active" : ""}`}
              >
                {t.label}
              </button>
            ))}
          </div>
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

/* ─────────────────────────────  MATCHES  ──────────────────────────── */

function MatchesView({
  rounds,
  colors,
  onScoreChange,
  onAssignServer,
}: {
  rounds: ReturnType<typeof rebuildLiveRounds>;
  colors: PlayerColors;
  onScoreChange: (match: Match, field: ScoreField, value: string) => void;
  onAssignServer: (match: Match, server: ServerSide) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      {rounds.map(({ round, matches: ms, resting }) => {
        const completed = ms.filter((m) => m.winner).length;
        const allDone = completed === ms.length && ms.length > 0;
        return (
          <section key={round} className={`round-block ${allDone ? "is-done" : ""}`}>
            <div className="round-header">
              <span className="round-badge">TURNO {round}</span>
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
                {completed}/{ms.length} completate
              </span>
              {allDone && (
                <span className="ml-auto text-[9px] font-bold uppercase tracking-widest text-neon-lime">
                  ✓ Completato
                </span>
              )}
            </div>

            {resting && (
              <div className="flex items-center gap-2 border-b border-border bg-surface-1 px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                <span aria-hidden>🛋️</span>
                <span>Riposa:</span>
                <span
                  className="player-dot"
                  style={{ backgroundColor: colorOf(colors, resting) }}
                />
                <span style={{ color: colorOf(colors, resting) }}>{resting}</span>
              </div>
            )}

            {ms.map((m) => (
              <MatchRow
                key={m.id}
                match={m}
                colors={colors}
                onScoreChange={onScoreChange}
                onAssignServer={onAssignServer}
              />
            ))}
          </section>
        );
      })}
    </div>
  );
}

function MatchRow({
  match,
  colors,
  onScoreChange,
  onAssignServer,
}: {
  match: Match;
  colors: PlayerColors;
  onScoreChange: (match: Match, field: ScoreField, value: string) => void;
  onAssignServer: (match: Match, server: ServerSide) => void;
}) {
  const c1 = colorOf(colors, match.p1);
  const c2 = colorOf(colors, match.p2);
  const winner = match.winner;
  const total = matchTotalPoints(match);
  const server = currentServer(match);
  const canAssign = !winner && total === 0;

  const inputStyle = (isWinner: boolean, color: string) =>
    isWinner
      ? {
          borderColor: color,
          color,
          boxShadow: `0 0 12px color-mix(in oklab, ${color} 33%, transparent)`,
        }
      : undefined;

  const ballForP1 = canAssign ? (
    <button
      type="button"
      onClick={() => onAssignServer(match, "p1")}
      className={`serve-assign-btn ${match.firstServer === "p1" ? "is-active" : ""}`}
      aria-label={`Assegna la palla a ${match.p1}`}
      aria-pressed={match.firstServer === "p1"}
    >
      🏓
    </button>
  ) : server === "p1" ? (
    <span className="serve-ball animate-fade-in" aria-label={`Al servizio: ${match.p1}`}>
      🏓
    </span>
  ) : null;

  const ballForP2 = canAssign ? (
    <button
      type="button"
      onClick={() => onAssignServer(match, "p2")}
      className={`serve-assign-btn ${match.firstServer === "p2" ? "is-active" : ""}`}
      aria-label={`Assegna la palla a ${match.p2}`}
      aria-pressed={match.firstServer === "p2"}
    >
      🏓
    </button>
  ) : server === "p2" ? (
    <span className="serve-ball animate-fade-in" aria-label={`Al servizio: ${match.p2}`}>
      🏓
    </span>
  ) : null;

  return (
    <div className={`match-card ${winner ? "is-done" : ""}`}>
      {/* P1 */}
      <div className="player-side">
        <span className="player-dot" style={{ backgroundColor: c1 }} />
        {ballForP1}
        <span className="player-name" style={{ color: winner === match.p1 ? c1 : undefined }}>
          {match.p1}
        </span>
        {winner === match.p1 && <span aria-hidden>🏆</span>}
      </div>

      {/* Score */}
      <div className="score-zone">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          aria-label={`Punteggio ${match.p1}`}
          value={match.score1}
          onChange={(e) => onScoreChange(match, "score1", e.target.value)}
          className={`score-input ${winner === match.p2 ? "is-loser" : ""}`}
          style={inputStyle(winner === match.p1, c1)}
        />
        <span className="text-xl font-black text-muted-foreground">:</span>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          aria-label={`Punteggio ${match.p2}`}
          value={match.score2}
          onChange={(e) => onScoreChange(match, "score2", e.target.value)}
          className={`score-input ${winner === match.p1 ? "is-loser" : ""}`}
          style={inputStyle(winner === match.p2, c2)}
        />
      </div>

      {/* P2 */}
      <div className="player-side right">
        {winner === match.p2 && <span aria-hidden>🏆</span>}
        <span className="player-name" style={{ color: winner === match.p2 ? c2 : undefined }}>
          {match.p2}
        </span>
        {ballForP2}
        <span className="player-dot" style={{ backgroundColor: c2 }} />
      </div>
    </div>
  );
}

/* ───────────────────────────  STANDINGS  ──────────────────────────── */

function StandingsView({
  standings,
  colors,
  allDone,
}: {
  standings: ReturnType<typeof computeStandings>;
  colors: PlayerColors;
  allDone: boolean;
}) {
  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      {allDone && standings[0] && (
        <div className="champion-banner">
          🎉 Campione:{" "}
          <span style={{ color: colorOf(colors, standings[0].player) }}>{standings[0].player}</span>{" "}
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
                      <span className="player-dot" style={{ backgroundColor: color }} />
                      <span className="truncate text-xs font-bold sm:text-sm" style={{ color }}>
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
                className="mb-2 truncate text-center text-sm font-black sm:mb-3 sm:text-base"
                style={{ color }}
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
                className="text-center text-[9px] font-bold uppercase tracking-widest sm:text-[10px]"
                style={{ color }}
              >
                {winRate}% win rate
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
