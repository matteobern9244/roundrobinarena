import { describe, expect, it, vi } from "vitest";
import { clearResults, generateRound, recordScore, type TournamentState } from "./tournament";
import { encodeTournament } from "./tournament-storage";
import { createTournamentStore, type TournamentStorage } from "./tournament-store";

const roster = ["Dora", "Carlo", "Mina", "Aldo"];
const empty: TournamentState = { players: roster, matches: [] };
const [firstMatch] = generateRound(roster, 1).matches;

/** Un archivio in memoria che si comporta come localStorage, compreso il rifiuto a scrivere. */
function memoryStorage(initial: string | null = null) {
  const external = new Set<() => void>();
  const memory = {
    raw: initial,
    isFull: false,
    writes: 0,
    watchers: external,
    changeFromAnotherTab(raw: string | null) {
      memory.raw = raw;
      external.forEach((notify) => notify());
    },
  };
  const storage: TournamentStorage = {
    read: () => memory.raw,
    write(raw) {
      if (memory.isFull) return false;
      memory.raw = raw;
      memory.writes++;
      return true;
    },
    remove() {
      memory.raw = null;
    },
    onExternalChange(listener) {
      external.add(listener);
      return () => external.delete(listener);
    },
  };
  return { memory, storage };
}

describe("store del torneo", () => {
  it("parte dal torneo salvato", () => {
    const { storage } = memoryStorage(encodeTournament(empty));
    expect(createTournamentStore(storage).getSnapshot().state).toEqual(empty);
  });

  it("salva ogni modifica, la conta e avvisa chi ascolta", () => {
    const { memory, storage } = memoryStorage();
    const store = createTournamentStore(storage);
    const listener = vi.fn();
    store.subscribe(listener);

    store.change(() => empty);

    expect(store.getSnapshot()).toEqual({ state: empty, saves: 1, saveFailed: false });
    expect(memory.raw).toBe(encodeTournament(empty));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("una modifica senza effetto non salva e non avvisa", () => {
    const { memory, storage } = memoryStorage(encodeTournament(empty));
    const store = createTournamentStore(storage);
    const listener = vi.fn();
    store.subscribe(listener);

    store.change((state) => state && clearResults(state));

    expect(memory.writes).toBe(0);
    expect(store.getSnapshot().saves).toBe(0);
    expect(listener).not.toHaveBeenCalled();
  });

  it("se il salvataggio fallisce tiene il torneo in memoria e lo segnala", () => {
    const { memory, storage } = memoryStorage(encodeTournament(empty));
    const store = createTournamentStore(storage);
    memory.isFull = true;

    store.change((state) => state && recordScore(state, firstMatch, "score1", "7"));

    const { state, saves, saveFailed } = store.getSnapshot();
    expect(state?.matches[0].score1).toBe("7");
    expect(saves).toBe(0);
    expect(saveFailed).toBe(true);
    expect(memory.raw).toBe(encodeTournament(empty));
  });

  it("l'avviso di mancato salvataggio sparisce al primo salvataggio riuscito", () => {
    const { memory, storage } = memoryStorage(encodeTournament(empty));
    const store = createTournamentStore(storage);
    memory.isFull = true;
    store.change((state) => state && recordScore(state, firstMatch, "score1", "7"));
    memory.isFull = false;

    store.change((state) => state && recordScore(state, firstMatch, "score1", "8"));

    expect(store.getSnapshot()).toMatchObject({ saves: 1, saveFailed: false });
  });

  it("chiudere il torneo lo toglie anche dall'archivio", () => {
    const { memory, storage } = memoryStorage(encodeTournament(empty));
    const store = createTournamentStore(storage);

    store.change(() => null);

    expect(store.getSnapshot().state).toBeNull();
    expect(memory.raw).toBeNull();
  });

  it("riprende le modifiche fatte in un'altra scheda", () => {
    const { memory, storage } = memoryStorage(encodeTournament(empty));
    const store = createTournamentStore(storage);
    const listener = vi.fn();
    store.subscribe(listener);
    const changed = recordScore(empty, firstMatch, "score2", "11");

    memory.changeFromAnotherTab(encodeTournament(changed));

    expect(store.getSnapshot().state).toEqual(changed);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("rileggendo l'archivio dopo un'altra scheda l'avviso di mancato salvataggio sparisce", () => {
    const { memory, storage } = memoryStorage(encodeTournament(empty));
    const store = createTournamentStore(storage);
    store.subscribe(vi.fn());
    memory.isFull = true;
    store.change((state) => state && recordScore(state, firstMatch, "score1", "7"));
    expect(store.getSnapshot().saveFailed).toBe(true);
    const changed = recordScore(empty, firstMatch, "score2", "11");

    memory.changeFromAnotherTab(encodeTournament(changed));

    expect(store.getSnapshot()).toEqual({ state: changed, saves: 0, saveFailed: false });
  });

  it("smette di seguire le altre schede quando nessuno ascolta più", () => {
    const { memory, storage } = memoryStorage();
    const store = createTournamentStore(storage);
    const stopFirst = store.subscribe(vi.fn());
    const stopSecond = store.subscribe(vi.fn());
    expect(memory.watchers.size).toBe(1);

    stopFirst();
    expect(memory.watchers.size).toBe(1);
    stopSecond();
    expect(memory.watchers.size).toBe(0);
  });
});
