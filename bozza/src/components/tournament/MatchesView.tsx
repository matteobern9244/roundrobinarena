import { memo, useCallback, useMemo, useState } from "react";

import {
  colorsByPlayer,
  completedByRound,
  currentRound,
  currentServer,
  generateRound,
  matchTotalPoints,
  scheduleSize,
  type Match,
  type ScoreField,
  type ServerSide,
} from "@/lib/tournament";

/** Fino a questo numero di giocatori i turni restano tutti aperti; oltre si apre solo quello in corso. */
const ALL_ROUNDS_OPEN_UP_TO = 12;
/** Passato ai turni chiusi: un riferimento stabile evita di ridisegnarli a ogni cifra digitata. */
const NO_RESULTS: ReadonlyMap<string, Match> = new Map();

type MatchActions = {
  onScoreChange: (match: Match, field: ScoreField, value: string) => void;
  onAssignServer: (match: Match, server: ServerSide) => void;
};

type Props = MatchActions & { players: string[]; matches: Match[] };

export function MatchesView({ players, matches, onScoreChange, onAssignServer }: Props) {
  const { rounds, matchesPerRound } = scheduleSize(players.length);
  const colors = useMemo(() => colorsByPlayer(players), [players]);
  const results = useMemo(() => new Map(matches.map((m) => [m.id, m])), [matches]);
  const completed = useMemo(() => completedByRound(matches), [matches]);

  const collapsible = players.length > ALL_ROUNDS_OPEN_UP_TO;
  const current = currentRound(players.length, completed);
  const { openRounds, toggleRound } = useOpenRounds(current);

  return (
    <div className="flex flex-col gap-5">
      {Array.from({ length: rounds }, (_, i) => {
        const round = i + 1;
        const isOpen = !collapsible || openRounds.has(round);
        return (
          <RoundSection
            key={round}
            round={round}
            completed={completed.get(round) ?? 0}
            total={matchesPerRound}
            isOpen={isOpen}
            isCurrent={collapsible && round === current}
            onToggle={collapsible ? toggleRound : undefined}
            players={players}
            colors={colors}
            results={isOpen ? results : NO_RESULTS}
            onScoreChange={onScoreChange}
            onAssignServer={onAssignServer}
          />
        );
      })}
    </div>
  );
}

/** Il turno in corso si apre da solo; nessun turno si richiude finché non lo chiede chi usa l'app. */
function useOpenRounds(current: number | null) {
  const [openRounds, setOpenRounds] = useState<ReadonlySet<number>>(
    () => new Set(current === null ? [] : [current]),
  );
  const [lastCurrent, setLastCurrent] = useState(current);
  if (current !== lastCurrent) {
    setLastCurrent(current);
    if (current !== null) setOpenRounds((open) => new Set(open).add(current));
  }

  const toggleRound = useCallback((round: number) => {
    setOpenRounds((open) => {
      const next = new Set(open);
      if (!next.delete(round)) next.add(round);
      return next;
    });
  }, []);

  return { openRounds, toggleRound };
}

type RoundSectionProps = MatchActions & {
  round: number;
  completed: number;
  total: number;
  isOpen: boolean;
  isCurrent: boolean;
  /** Assente quando i turni non sono richiudibili. */
  onToggle?: (round: number) => void;
  players: string[];
  colors: ReadonlyMap<string, string>;
  results: ReadonlyMap<string, Match>;
};

const RoundSection = memo(function RoundSection({
  round,
  completed,
  total,
  isOpen,
  isCurrent,
  onToggle,
  ...body
}: RoundSectionProps) {
  const isDone = completed === total;
  const bodyId = `turno-${round}`;
  const heading = (
    <>
      <span className="round-badge">TURNO {round}</span>
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
        {completed}/{total} completate
      </span>
      {isDone && <span className="round-tag text-neon-lime">✓ Completato</span>}
      {isCurrent && !isDone && <span className="round-tag text-neon-gold">In corso</span>}
    </>
  );

  return (
    <section className={`round-block ${isDone ? "is-done" : ""}`}>
      {onToggle ? (
        <h2>
          <button
            type="button"
            className="round-header is-toggle"
            aria-expanded={isOpen}
            aria-controls={bodyId}
            onClick={() => onToggle(round)}
          >
            {heading}
            <span aria-hidden className="round-chevron" />
          </button>
        </h2>
      ) : (
        <h2 className="round-header">{heading}</h2>
      )}
      <div id={bodyId} hidden={!isOpen}>
        {isOpen && <RoundBody round={round} {...body} />}
      </div>
    </section>
  );
});

type RoundBodyProps = MatchActions &
  Pick<RoundSectionProps, "round" | "players" | "colors" | "results">;

function RoundBody({
  round,
  players,
  colors,
  results,
  onScoreChange,
  onAssignServer,
}: RoundBodyProps) {
  // Il calendario del turno non cambia digitando: le righe non toccate restano identiche.
  const { matches, resting } = useMemo(() => generateRound(players, round), [players, round]);

  return (
    <>
      {resting && (
        <div className="flex items-center gap-2 border-b border-border bg-surface-1 px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          <span aria-hidden>🛋️</span>
          <span>Riposa:</span>
          <span className="player-dot" style={{ backgroundColor: colors.get(resting) }} />
          <span style={{ color: colors.get(resting) }}>{resting}</span>
        </div>
      )}
      {matches.map((match) => (
        <MatchRow
          key={match.id}
          match={results.get(match.id) ?? match}
          color1={colors.get(match.p1)}
          color2={colors.get(match.p2)}
          onScoreChange={onScoreChange}
          onAssignServer={onAssignServer}
        />
      ))}
    </>
  );
}

type MatchRowProps = MatchActions & { match: Match; color1?: string; color2?: string };

const MatchRow = memo(function MatchRow(props: MatchRowProps) {
  const { match, color1, color2, onScoreChange, onAssignServer } = props;
  const canAssign = !match.winner && matchTotalPoints(match) === 0;
  const server = currentServer(match);

  const ball = (side: ServerSide) => (
    <ServeBall
      player={match[side]}
      canAssign={canAssign}
      isServing={canAssign ? match.firstServer === side : server === side}
      onAssign={() => onAssignServer(match, side)}
    />
  );

  return (
    <div className={`match-card ${match.winner ? "is-done" : ""}`}>
      <div className="player-side">
        <span className="player-dot" style={{ backgroundColor: color1 }} />
        {ball("p1")}
        <PlayerName name={match.p1} color={color1} isWinner={match.winner === match.p1} />
        {match.winner === match.p1 && <span aria-hidden>🏆</span>}
      </div>

      <div className="score-zone">
        <ScoreInput
          match={match}
          field="score1"
          side="p1"
          color={color1}
          onChange={onScoreChange}
        />
        <span className="text-xl font-black text-muted-foreground">:</span>
        <ScoreInput
          match={match}
          field="score2"
          side="p2"
          color={color2}
          onChange={onScoreChange}
        />
      </div>

      <div className="player-side right">
        {match.winner === match.p2 && <span aria-hidden>🏆</span>}
        <PlayerName name={match.p2} color={color2} isWinner={match.winner === match.p2} />
        {ball("p2")}
        <span className="player-dot" style={{ backgroundColor: color2 }} />
      </div>
    </div>
  );
});
