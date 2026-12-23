import { Fragment, useMemo } from "react";

import { MatchRow } from "@/components/tournament/MatchRow";
import {
  colorOf,
  playerSchedule,
  type Match,
  type MatchActions,
  type PlayerColors,
} from "@/lib/tournament";

type Props = MatchActions & {
  players: string[];
  /** Posto in rosa del giocatore scelto. */
  seat: number;
  colors: PlayerColors;
  /** Partite con dati, per id: le altre vengono dal calendario. */
  results: ReadonlyMap<string, Match>;
};

/** Le partite di un giocatore, sempre in ordine di turno: le righe non si spostano mentre si scrive. */
export function PlayerMatches(props: Props) {
  const { players, seat, colors, results, onScoreChange, onAssignServer } = props;
  const schedule = useMemo(() => playerSchedule(players, seat), [players, seat]);
  const matches = schedule.matches.map((match) => results.get(match.id) ?? match);
  const completed = matches.filter((match) => match.winner).length;

  return (
    <section className="round-block" aria-label={`Partite di ${players[seat]}`}>
      <div className="round-header">
        <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
          {completed}/{matches.length} completate
        </span>
        {schedule.restingRound !== null && (
          <span className="ml-auto text-[10px] uppercase tracking-widest text-muted-foreground">
            Riposa al turno {schedule.restingRound}
          </span>
        )}
      </div>
      {matches.map((match) => (
        <Fragment key={match.id}>
          <div className="match-round">TURNO {match.round}</div>
          <MatchRow
            match={match}
            color1={colorOf(colors, match.p1)}
            color2={colorOf(colors, match.p2)}
            onScoreChange={onScoreChange}
            onAssignServer={onAssignServer}
          />
        </Fragment>
      ))}
    </section>
  );
}
