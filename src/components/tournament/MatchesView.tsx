import { memo, useMemo } from "react";

import { PlayerFilter } from "@/components/tournament/PlayerFilter";
import { PlayerMatches } from "@/components/tournament/PlayerMatches";
import { CollapsibleRound, RoundSection } from "@/components/tournament/RoundSection";
import { hasCollapsibleRounds } from "@/lib/open-rounds";
import { activeSeat } from "@/lib/player-filter";
import { colorsByPlayer, scheduleSize, type Match, type MatchActions } from "@/lib/tournament";

/** Passato ai turni chiusi: un riferimento stabile evita di ridisegnarli a ogni cifra digitata. */
const NO_RESULTS: ReadonlyMap<string, Match> = new Map();

type Props = MatchActions & {
  players: string[];
  matches: Match[];
  /** Partite concluse per ogni turno. */
  completed: ReadonlyMap<number, number>;
  /** Il turno in corso, o `null` a torneo finito. */
  current: number | null;
  openRounds: ReadonlySet<number>;
  onToggleRound: (round: number) => void;
  /** Posto in rosa scelto nel filtro, o `null` per tutti i giocatori. */
  filterSeat: number | null;
  onFilter: (seat: number | null) => void;
};

/**
 * Fino a 12 giocatori i turni sono tutti aperti e non c'è altro; oltre, il filtro e i turni
 * richiudibili. Turni aperti e filtro arrivano da fuori: questa vista si smonta a ogni cambio di tab.
 */
export const MatchesView = memo(function MatchesView(props: Props) {
  const { players, matches, completed, current, openRounds, onToggleRound } = props;
  const { filterSeat, onFilter, onScoreChange, onAssignServer } = props;

  const { rounds, matchesPerRound } = scheduleSize(players.length);
  const colors = useMemo(() => colorsByPlayer(players), [players]);
  const results = useMemo(() => new Map(matches.map((m) => [m.id, m])), [matches]);
  const seat = activeSeat(filterSeat, players.length);

  const shared = { players, colors, onScoreChange, onAssignServer };
  const roundProps = (round: number) => ({
    ...shared,
    round,
    completed: completed.get(round) ?? 0,
    total: matchesPerRound,
  });
  const roundNumbers = Array.from({ length: rounds }, (_, i) => i + 1);

  if (!hasCollapsibleRounds(players.length)) {
    return (
      <div className="flex flex-col gap-5">
        {roundNumbers.map((round) => (
          <RoundSection key={round} {...roundProps(round)} results={results} />
        ))}
      </div>
    );
  }

  return (
    <div className="jump-room flex flex-col gap-5">
      <PlayerFilter players={players} seat={seat} onChange={onFilter} />
      {seat !== null ? (
        <PlayerMatches {...shared} seat={seat} results={results} />
      ) : (
        roundNumbers.map((round) => {
          const isOpen = openRounds.has(round);
          return (
            <CollapsibleRound
              key={round}
              {...roundProps(round)}
              results={isOpen ? results : NO_RESULTS}
              isOpen={isOpen}
              isCurrent={round === current}
              onToggle={onToggleRound}
            />
          );
        })
      )}
    </div>
  );
});
