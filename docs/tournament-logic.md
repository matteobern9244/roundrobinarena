# Logica del torneo

Documenta le regole e gli algoritmi implementati in `src/lib/tournament.ts`.

## Costanti

| Costante | Valore | Significato |
|----------|--------|-------------|
| `WIN_SCORE` | `11` | Punteggio per vincere un match (set secco). |
| `MIN_PLAYERS` | `2` | Minimo giocatori per avviare un torneo. Non c'è un massimo. |
| `MAX_NAME_LENGTH` | `18` | Lunghezza massima di un nome. |
| `PLAYER_COLORS` | 12 colori HEX | Assegnati per posizione nella rosa. |

Dal tredicesimo giocatore `playerColor` genera il colore in `oklch(...)`, con tinte distanziate dall'angolo
aureo: sempre lo stesso per la stessa posizione. Non essendo esadecimale, per la trasparenza si usa
`color-mix`, mai un suffisso aggiunto al colore. Nel tema chiaro il testo colorato usa la utility
`player-ink` (`color-mix` con `--ink-keep: 55%`) per mantenere il contrasto `>= 4,5:1`.

## Generazione dei round (algoritmo di Berger)

`generateRounds(players): Round[]` — tutto il calendario; `generateRound(players, round)` ne genera un turno
solo, `scheduleSize(n)` ne dà le dimensioni senza generarlo. `playerSchedule(players, seat)` dà le partite di un
giocatore in ordine di turno e, con una rosa dispari, il turno in cui riposa.

Implementa il classico round-robin di Berger:

1. Se il numero di giocatori è dispari, si aggiunge un posto vuoto (`null`, quindi nessun nome può confondersi con lui).
2. Si fissa il primo giocatore e si fanno ruotare gli altri di una posizione per turno.
3. Per ogni turno si accoppiano `slots[i]` con `slots[n-1-i]`.
4. Se uno dei due posti è vuoto, l'altro giocatore **riposa** quel turno (campo `resting` del round).

### Risultato

| Caso | Numero turni | Match per turno | Riposo |
|------|--------------|------------------|--------|
| N pari | `N - 1` | `N / 2` | nessuno |
| N dispari | `N` | `(N - 1) / 2` | un giocatore per turno |

Il **totale partite** è sempre `N · (N-1) / 2`.

### ID dei match

In memoria l'ID è la **posizione** nel calendario, senza nomi: una rinomina non lo cambia.

```
r{turno}-m{partita}          // es. r2-m1
```

Nel formato salvato resta invece l'ID della versione precedente, con i nomi **ordinati alfabeticamente**:

```
r{turno}-{nomeA}__{nomeB}    // nomeA < nomeB lessicograficamente
```

Serve solo a poter tornare a quella versione: la lettura ricollega le partite tramite la coppia di
giocatori (vedi [`architecture.md`](./architecture.md), sezione *Persistenza*).

## Aggiornamento score

`applyScoreUpdate(match, "score1" | "score2", rawValue)`

- Pulisce l'input: solo cifre, max 2 caratteri.
- Rifiuta valori `> WIN_SCORE` (ritorna `null` → la UI ignora il tasto).
- Determina il vincitore:
  - `score1 === 11 && score2 < 11` → vince `p1`.
  - `score2 === 11 && score1 < 11` → vince `p2`.
  - Altrimenti `winner = null` (match non concluso).

Non sono ammessi ai punti pareggio o set lunghi: la regola è 11 secco.

## Classifica

`computeStandings(players, matches): Standing[]`

Aggrega solo i match con `winner !== null` e score numerici validi.

Per ogni giocatore calcola:

| Campo | Significato |
|-------|-------------|
| `wins` | partite vinte |
| `losses` | partite perse |
| `played` | totale partite giocate (con esito) |
| `pf` | **Punti Fatti** — somma dei punti segnati |
| `pa` | **Punti Subiti** — somma dei punti subiti |

### Ordinamento

1. Più vittorie.
2. A parità: maggiore differenza punti (`pf - pa`).
3. A ulteriore parità: più punti fatti.

## Validazione rosa

`validatePlayers(names)`:

- Almeno `MIN_PLAYERS`, nessun massimo.
- Nessun nome vuoto (dopo `trim`).
- Nessun duplicato (case-insensitive).

Ritorna `null` se valida, altrimenti il messaggio d'errore in italiano.

## Ricostruzione live dei round

`rebuildLiveRounds(players, matches)`:

Genera lo "scheletro" via `generateRounds(players)` e poi sovrascrive ogni match che ha dati con la versione registrata (con score e winner) presa da una mappa `id → match`. In memoria `matches` contiene solo le partite con punteggi o servizio: le altre vengono dal calendario.

La usa il salvataggio, che fino a 12 giocatori scrive tutte le partite. La pagina invece genera un turno per volta con `generateRound`, solo se è aperto, e fa lì lo stesso abbinamento per id.
