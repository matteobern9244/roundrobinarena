import { useMemo } from "react";

import { playerOptions } from "@/lib/player-filter";

type Props = {
  players: string[];
  /** Posto in rosa del giocatore scelto, o `null` per tutti. */
  seat: number | null;
  onChange: (seat: number | null) => void;
};

const ALL_PLAYERS = "";

export function PlayerFilter({ players, seat, onChange }: Props) {
  const options = useMemo(() => playerOptions(players), [players]);

  return (
    <div className="player-filter">
      <select
        aria-label="Filtra per giocatore"
        value={seat ?? ALL_PLAYERS}
        onChange={({ target }) =>
          onChange(target.value === ALL_PLAYERS ? null : Number(target.value))
        }
      >
        <option value={ALL_PLAYERS}>Tutti i giocatori</option>
        {options.map((option) => (
          <option key={option.seat} value={option.seat}>
            {option.name}
          </option>
        ))}
      </select>
    </div>
  );
}
