import { memo } from "react";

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
      <div className="player-side">
        <span className="player-dot" style={{ backgroundColor: color1 }} />
        <ServeBall match={match} side="p1" onAssignServer={onAssignServer} />
        <PlayerName name={p1} color={color1} isWinner={winner === p1} />
        {winner === p1 && <span aria-hidden>🏆</span>}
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

      <div className="player-side right">
        {winner === p2 && <span aria-hidden>🏆</span>}
        <PlayerName name={p2} color={color2} isWinner={winner === p2} />
        <ServeBall match={match} side="p2" onAssignServer={onAssignServer} />
        <span className="player-dot" style={{ backgroundColor: color2 }} />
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
    <span className="serve-ball animate-fade-in" aria-label={`Al servizio: ${player}`}>
      🏓
    </span>
  );
}

function PlayerName({ name, color, isWinner }: { name: string; color: string; isWinner: boolean }) {
  return (
    <span className="player-name" style={{ color: isWinner ? color : undefined }}>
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
      className={`score-input ${isLoser ? "is-loser" : ""}`}
      style={
        isWinner
          ? {
              borderColor: color,
              color,
              boxShadow: `0 0 12px color-mix(in oklab, ${color} 33%, transparent)`,
            }
          : undefined
      }
    />
  );
}
