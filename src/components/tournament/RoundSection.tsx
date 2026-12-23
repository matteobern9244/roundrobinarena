import { memo, useMemo, type CSSProperties } from "react";

import { MatchRow } from "@/components/tournament/MatchRow";
import { roundSectionId } from "@/lib/round-section";
import {
  colorOf,
  generateRound,
  type Match,
  type MatchActions,
  type PlayerColors,
} from "@/lib/tournament";

type RoundBodyProps = MatchActions & {
  round: number;
  players: string[];
  colors: PlayerColors;
  /** Partite con dati, per id: le altre vengono dal calendario. */
  results: ReadonlyMap<string, Match>;
};

type RoundSectionProps = RoundBodyProps & { completed: number; total: number };

/** Turno sempre aperto: l'unico tipo di turno fino a 12 giocatori. */
export const RoundSection = memo(function RoundSection(props: RoundSectionProps) {
  const { completed, total, ...body } = props;
  const isDone = completed === total;

  return (
    <section className={blockClass(isDone)}>
      <div className="round-header">
        <RoundTitle round={body.round} completed={completed} total={total} />
        {isDone && (
          <span className="ml-auto text-[9px] font-bold uppercase tracking-widest text-neon-lime">
            ✓ Completato
          </span>
        )}
      </div>
      <RoundBody {...body} />
    </section>
  );
});

type CollapsibleRoundProps = RoundSectionProps & {
  isOpen: boolean;
  isCurrent: boolean;
  onToggle: (round: number) => void;
};

/** Turno richiudibile: da chiuso, nel DOM resta solo l'intestazione. */
export const CollapsibleRound = memo(function CollapsibleRound(props: CollapsibleRoundProps) {
  const { completed, total, isOpen, isCurrent, onToggle, ...body } = props;
  const isDone = completed === total;
  const sectionId = roundSectionId(body.round);
  const bodyId = `${sectionId}-partite`;

  return (
    <section id={sectionId} className={`is-collapsible ${blockClass(isDone)}`}>
      <h2>
        <button
          type="button"
          className="round-header is-toggle"
          aria-expanded={isOpen}
          aria-controls={bodyId}
          onClick={() => onToggle(body.round)}
        >
          <span className="round-title">
            <RoundTitle round={body.round} completed={completed} total={total} />
          </span>
          {isDone && <span className="round-tag text-neon-lime">✓ Completato</span>}
          {isCurrent && <span className="round-tag text-neon-gold">In corso</span>}
          <span aria-hidden className="round-chevron" />
        </button>
      </h2>
      <div id={bodyId} hidden={!isOpen}>
        {isOpen && <RoundBody {...body} />}
      </div>
    </section>
  );
});

function blockClass(isDone: boolean): string {
  return `round-block ${isDone ? "is-done" : ""}`;
}

type RoundTitleProps = { round: number; completed: number; total: number };

function RoundTitle({ round, completed, total }: RoundTitleProps) {
  return (
    <>
      <span className="round-badge">TURNO {round}</span>
      <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
        {completed}/{total} completate
      </span>
    </>
  );
}

function RoundBody(props: RoundBodyProps) {
  const { round, players, colors, results, onScoreChange, onAssignServer } = props;
  // Il calendario del turno non cambia digitando: le righe non toccate restano identiche.
  const { matches, resting } = useMemo(() => generateRound(players, round), [players, round]);

  return (
    <>
      {resting && (
        <div className="flex items-center gap-2 border-b border-border bg-surface-1 px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          <span aria-hidden>🛋️</span>
          <span>Riposa:</span>
          <span
            aria-hidden="true"
            className="player-dot"
            style={{ backgroundColor: colorOf(colors, resting) }}
          />
          <span
            className="player-ink"
            style={{ "--player-color": colorOf(colors, resting) } as CSSProperties}
          >
            {resting}
          </span>
        </div>
      )}
      {matches.map((match) => (
        <MatchRow
          key={match.id}
          match={results.get(match.id) ?? match}
          color1={colorOf(colors, match.p1)}
          color2={colorOf(colors, match.p2)}
          onScoreChange={onScoreChange}
          onAssignServer={onAssignServer}
        />
      ))}
    </>
  );
}
