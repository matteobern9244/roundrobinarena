# Audit molti-giocatori (verificato il 2026-12-23)

Verifica effettuata sul codice attuale del branch `wip-giocatori-illimitati` dopo la chiusura di F1, F2 e F3, con controllo puntuale dei file sorgenti, calcolo WCAG 2.1 in Node 26 sui 12 colori predefiniti e sui colori generati oltre 12 (`seat` 12..999), e verifica visiva nel browser integrato sulla build di produzione (390 px, tema chiaro).

**Esito sintetico**: 6 rilievi su 7 (1, 3, 4, 5, 6, 7) sono **chiusi** dopo F1/F2. Resta aperto il solo **rilievo 2** (contrasto nel tema chiaro), confermato per la F4b. La decisione sul cambio rosa a torneo iniziato è chiusa (2026-12-23): continua ad azzerare il torneo dopo conferma.

---

## 1. [alta] Ogni tasto ridisegna tutte le partite, e tutte stanno nel DOM — **CHIUSO (F1/F2)**

- **Verifica sul codice attuale**:
  - `src/components/tournament/MatchesView.tsx:11,31-79`: oltre 12 giocatori (`hasCollapsibleRounds`), usa `CollapsibleRound` passando ai turni chiusi il riferimento stabile `NO_RESULTS` (`const NO_RESULTS: ReadonlyMap<string, Match> = new Map()`).
  - `src/components/tournament/RoundSection.tsx:24,49,71,99`: `RoundSection` e `CollapsibleRound` sono avvolti in `React.memo`; quando `isOpen` è `false`, `RoundBody` non viene montato; `generateRound(players, round)` è memoizzato con `useMemo`.
  - `src/components/tournament/MatchRow.tsx:15`: `MatchRow` è `React.memo`, riceve `color1`/`color2` come stringhe e callback stabili da `src/hooks/useTournament.ts:24-34` (`actions` costante di modulo).
  - `src/components/tournament/TournamentPage.tsx:247`: `computeStandings` è eseguito solo dentro `StandingsView` (quando `tab === "standings"`).
- **Misure confermate (F2, build di produzione, 390 px)**:
  - 40 giocatori: `9.997 → 700` elementi DOM, `6,6 → 1,3 ms` per cifra.
  - 100 giocatori: `62.407 → 1.660` elementi DOM, `35,8 → 2,6 ms` per cifra.
  - 200 giocatori: `249.757 → 3.260` elementi DOM, `161 → 6,8 ms` per cifra.
- **Nota minore**: `playerSchedule` (`src/lib/tournament.ts:154-161`) usa `generateRounds(players)` (non `matchOfPair`), ma viene eseguito solo dentro `useMemo` in `src/components/tournament/PlayerMatches.tsx:24` quando il filtro per giocatore è attivo, mai a ogni tasto (a 200 giocatori con filtro: 7,0 ms per cifra). Nessun degrado operativo.

## 2. [alta] Tema chiaro: punteggio e nome del vincitore quasi invisibili, nomi in classifica poco leggibili — **CONFERMATO APERTO (F4b)**

- **File e righe attuali** (7 punti in cui il colore del giocatore è usato come colore del testo):
  - `src/components/tournament/MatchRow.tsx:86` (`PlayerName`: `style={{ color: isWinner ? color : undefined }}` su `.match-card.is-done`);
  - `src/components/tournament/MatchRow.tsx:119` (`ScoreInput` vincitore: `color` su `--surface-2`);
  - `src/components/tournament/RoundSection.tsx:110` (`RoundBody`: nome del giocatore che riposa su `--surface-1`);
  - `src/components/tournament/TournamentPage.tsx:254` (`champion-banner`: nome del campione su sfondo oro 10% su `--card`);
  - `src/components/tournament/TournamentPage.tsx:287` (tabella Classifica: nome su `--card`);
  - `src/components/tournament/TournamentPage.tsx:346` (card Classifica: nome su `--card`);
  - `src/components/tournament/TournamentPage.tsx:365` (card Classifica: `{winRate}% win rate` su `--card`).
- **Prova WCAG 2.1 (soglia AA testo normale 4,5:1)**:
  - **12 `PLAYER_COLORS` attuali** (`src/lib/tournament.ts:8-21`) nel tema chiaro:
    - su `--surface-2` (`oklch(0.93 0.01 250)`, cifra vincitore): da **1,02** (`#00ffff`) a **2,86** (`#ff2d87`), tutti e 12 sotto 4,5 (7 su 12 sotto 1,5: `#00ffff` 1,02; `#7fff00` 1,06; `#39ff14` 1,10; `#ffd700` 1,14; `#85d8ff` 1,29; `#00d9ff` 1,38; `#ffb085` 1,45);
    - su `--card` (`#ffffff`, nomi in classifica): da **1,25** (`#00ffff`) a **3,51** (`#ff2d87`), tutti e 12 sotto 4,5;
    - nel tema scuro: minimo **5,26** (`#ff2d87` su `--surface-2`), **5,53** su `--card`.
  - **Colori generati oltre i 12 giocatori** (`src/lib/tournament.ts:343-347`): nel codice attuale `playerColor(seat)` genera `oklch(0.8 0.16 ${hue})` (e non `#rrggbb` come nella bozza iniziale; è già compatibile con `color-mix` usato in `MatchRow.tsx:120` e `src/styles.css:449`). Su `seat` 12..999 nel tema chiaro: minimo **1,70** su `--card` e **1,39** su `--surface-2` (nel tema scuro minimo **8,91** su `--card` e **8,48** su `--surface-2`).
  - **Verifica matematica della correzione proposta** (`--ink-keep: 55%` in `:root`, `100%` in `.dark`, `@utility player-ink { color: color-mix(in oklab, var(--player-color) var(--ink-keep), black); }`):
    - 12 `PLAYER_COLORS`: minimo **5,80** su `--card`, **4,72** su `--surface-2`, **5,17** su `--surface-1` (riposo), **5,23** su `.match-card.is-done`, **5,35** su `.champion-banner`;
    - colori generati (`seat` 12..999): minimo **7,28** su `--card` e **5,93** su `--surface-2` (caso peggiore `seat=292, hue=192`);
    - tema scuro (`--ink-keep: 100%`): invariato (minimo **5,26**).
    - Tutti i colori raggiungono e superano **4,5:1** su tutte le superfici.
  - **Conferma nel browser (390 px, tema chiaro)**: nelle vittorie `11-7` di `#00ffff` e `#7fff00`, punteggio e nome vincitore sono quasi illeggibili; in Classifica i nomi `#00ffff`, `#7fff00`, `#ffd700`, `#39ff14`, `#85d8ff`, `#ffb085` e le etichette `% win rate` si leggono a fatica.
- **Correzione confermata per F4b**: introdurre `--ink-keep` e `@utility player-ink` in `src/styles.css` e applicarla ai 7 punti di testo elencati sopra, lasciando invariati pallini, bordi e glow. (Per i token neon del tema chiaro, vedi anche `bozza/audit/interfaccia.md`.)

## 3. [alta] Vincolo sul nuovo formato: rollback su versione precedente — **CHIUSO (F1)**

- **Verifica sul codice attuale**: `src/lib/tournament-storage.ts:24,28-72` imposta `PREVIOUS_VERSION_MAX_PLAYERS = 12`: fino a 12 giocatori `encodeTournament` salva tutte le partite con `rebuildLiveRounds` e `previousVersionId` (`r{round}-{first}__{second}`); oltre 12 salva solo le partite con dati. In lettura `decodeTournament` ricollega per coppia tramite `pairKey` (`JSON.stringify([a, b].sort())`) e gestisce i lati invertiti (`onSideOf`). Verificato in F1.

## 4. [media] Inserire molti giocatori: incolla elenco, Invio/focus ed errore duplicato — **CHIUSO (F1)**

- **Verifica sul codice attuale**:
  - Pannello «Incolla elenco» in `src/components/PasteNames.tsx` + `parsePlayerNames` (`src/lib/player-names.ts`); incolla multi-riga intercettato anche nei singoli campi (`src/components/PlayersEditor.tsx:58-63`).
  - Tasto `Enter` passa al campo successivo o aggiunge una riga e sposta il fuoco (`src/components/PlayersEditor.tsx:48-55,117`).
  - `validatePlayers` (`src/lib/tournament.ts:227-231`) segnala esplicitamente il nome duplicato (`I nomi devono essere unici: "${name}" è ripetuto`).
- **Nota minore**: l'aggiunta di `aria-invalid` sugli input in errore e `role="alert"` sul messaggio è tracciata come rifinitura a11y di bassa gravità in `bozza/audit/interfaccia.md`.

## 5. [media] `SetupPage` genera tutto il calendario a ogni tasto — **CHIUSO (F1)**

- **Verifica sul codice attuale**: `src/components/setup/SetupPage.tsx:24` chiama `scheduleSize(names.length)` (`src/lib/tournament.ts:108-115`), calcolo O(1) senza generare alcun turno.

## 6. [media] Tornando da Classifica a Partite si perde il punto — **CHIUSO (F2)**

- **Verifica sul codice attuale**: `openRounds` e `filterSeat` vivono in `ActiveTournament` (`src/components/tournament/TournamentPage.tsx:53-54`), quindi restano intatti cambiando tab. `JumpToCurrentRound` (`src/components/tournament/JumpToCurrentRound.tsx:19-25`) apre il turno in corso e scorre con `scrollIntoView({ block: "start" })` rispettando `scroll-margin-top: calc(var(--sticky-header-height, 0px) + 8px)` (`src/styles.css:300`).

## 7. [bassa] Da 21 giocatori la barra può segnare 100% con partite mancanti — **CHIUSO (F1/F2)**

- **Verifica sul codice attuale**: `src/components/tournament/TournamentPage.tsx:58` calcola `const pct = total === 0 ? 0 : Math.floor((done * 100) / total);`, quindi segna `100%` solo quando `done === total`.

---

## Decisioni chiuse e verifiche mantenute

- **Cambio rosa a torneo iniziato**: deciso da Matteo (2026-12-23) di mantenere il comportamento attuale (aggiungere o togliere un giocatore azzera il torneo dopo conferma). Nessuna domanda aperta residua.
- **Correttezza algoritmo Berger, salvataggio e ricollegamento**: confermati invariati dopo F1/F2/F3 (162 test verdi in 8 file).
