import { memo, type CSSProperties } from "react";

import {
  currentServer,
  matchTotalPoints,
  type Match,
  type MatchActions,
  type ScoreField,
  type ServerSide,
} from "@/lib/tournament";

type Props = MatchActions & { match: Match; color1: string; color2: string };

/** Memoizzata: digitando un punteggio si ridisegna solo la partita toccata. */
export const MatchRow = memo(function MatchRow(props: Props) {
  const { match, color1, color2, onScoreChange, onAssignServer } = props;
  const { p1, p2, winner } = match;

  return (
    <div className={`match-card ${winner ? "is-done" : ""}`}>
      <div className="player-side match-p1">
        <span aria-hidden="true" className="player-dot" style={{ backgroundColor: color1 }} />
        <PlayerName name={p1} color={color1} isWinner={winner === p1} />
        {winner === p1 && <span aria-hidden>🏆</span>}
      </div>

      <div className="match-serve-1">
        <ServeBall match={match} side="p1" onAssignServer={onAssignServer} />
      </div>

      <div className="score-zone">
        <ScoreInput
          match={match}
          side="p1"
          field="score1"
          color={color1}
          onScoreChange={onScoreChange}
        />
        <span className="text-xl font-black text-muted-foreground">:</span>
        <ScoreInput
          match={match}
          side="p2"
          field="score2"
          color={color2}
          onScoreChange={onScoreChange}
        />
      </div>

      <div className="match-serve-2">
        <ServeBall match={match} side="p2" onAssignServer={onAssignServer} />
      </div>

      <div className="player-side right match-p2">
        {winner === p2 && <span aria-hidden>🏆</span>}
        <PlayerName name={p2} color={color2} isWinner={winner === p2} />
        <span aria-hidden="true" className="player-dot" style={{ backgroundColor: color2 }} />
      </div>
    </div>
  );
});

type ServeBallProps = Pick<MatchActions, "onAssignServer"> & { match: Match; side: ServerSide };

/** A 0–0 è il pulsante che assegna la palla; poi segna chi è al servizio. */
function ServeBall({ match, side, onAssignServer }: ServeBallProps) {
  const player = match[side];

  if (!match.winner && matchTotalPoints(match) === 0) {
    const isAssigned = match.firstServer === side;
    return (
      <button
        type="button"
        onClick={() => onAssignServer(match, side)}
        className={`serve-assign-btn ${isAssigned ? "is-active" : ""}`}
        aria-label={`Assegna la palla a ${player}`}
        aria-pressed={isAssigned}
      >
        🏓
      </button>
    );
  }

  if (currentServer(match) !== side) return null;
  return (
    <span role="img" className="serve-ball animate-fade-in" aria-label={`Al servizio: ${player}`}>
      🏓
    </span>
  );
}

function PlayerName({ name, color, isWinner }: { name: string; color: string; isWinner: boolean }) {
  return (
    <span
      className={`player-name ${isWinner ? "player-ink" : ""}`}
      style={isWinner ? ({ "--player-color": color } as CSSProperties) : undefined}
    >
      {name}
    </span>
  );
}

type ScoreInputProps = Pick<MatchActions, "onScoreChange"> & {
  match: Match;
  side: ServerSide;
  field: ScoreField;
  color: string;
};

function ScoreInput({ match, side, field, color, onScoreChange }: ScoreInputProps) {
  const player = match[side];
  const isWinner = match.winner === player;
  const isLoser = !!match.winner && !isWinner;

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      aria-label={`Punteggio ${player}`}
      value={match[field]}
      onChange={(e) => onScoreChange(match, field, e.target.value)}
      className={`score-input ${isLoser ? "is-loser" : ""} ${isWinner ? "player-ink" : ""}`}
      style={
        isWinner
          ? ({
              "--player-color": color,
              borderColor: color,
              boxShadow: `0 0 12px color-mix(in oklab, ${color} 33%, transparent)`,
            } as CSSProperties)
          : undefined
      }
    />
  );
}
