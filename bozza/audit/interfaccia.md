# Audit interfaccia (verificato il 2026-12-23)

Analisi di tutti i componenti in `src/components/`, `src/styles.css`, `src/routes/__root.tsx`, `src/hooks/useTheme.ts` e `src/lib/tournament.ts`, verificata con calcoli WCAG 2.1 e con misure reali nel browser integrato sulla build di produzione (`http://localhost:3000`) ai viewport **360×844**, **390×844** e **430×932** nei due temi (**scuro** e **chiaro**). **0 errori e 0 warning in console** durante tutta la verifica.

Tutti i 13 rilievi sotto sono confermati per la **F4b** (incluse le 3 scelte UX approvate da Matteo il 2026-12-23).

---

## Gravità ALTA

### 1. [alta] Contrasto gravemente insufficiente dei colori giocatore nel tema chiaro

- **File**: `src/styles.css`, `src/components/tournament/MatchRow.tsx:86,119`, `src/components/tournament/RoundSection.tsx:110`, `src/components/tournament/TournamentPage.tsx:254,287,346,365`
- **Prova**: conferma il rilievo 2 di `bozza/audit/molti-giocatori.md`. Nel tema chiaro i 12 `PLAYER_COLORS` hanno contrasto **1,02–2,86** su `--surface-2` (cifra vincitore) e **1,25–3,51** su `--card` (nomi in Classifica, vincitore, banner); i colori generati oltre 12 (`playerColor` in `src/lib/tournament.ts:346`, `oklch(0.8 0.16 hue)`) scendono fino a **1,39** su `--surface-2` e **1,70** su `--card`. Confermato visivamente nel browser a 390 px tema chiaro: punteggio `11` e nomi di `#00ffff`, `#7fff00`, `#ffd700`, `#39ff14`, `#85d8ff`, `#ffb085` risultano quasi illeggibili.
- **Correzione proposta**: in `src/styles.css` aggiungere `--ink-keep: 55%` in `:root`, `--ink-keep: 100%` in `.dark` e `@utility player-ink { color: color-mix(in oklab, var(--player-color) var(--ink-keep), black); }`; applicare `player-ink` ai 7 punti di testo (minimo risultante **4,72:1** su `--surface-2`, **5,80:1** su `--card` per i 12 colori; **5,93:1** / **7,28:1** oltre 12; tema scuro invariato).

### 2. [alta] Contrasto insufficiente dei token neon, `--primary` e footer nel tema chiaro

- **File**: `src/styles.css:72,91-96,657-663`, `src/components/setup/SetupPage.tsx:73,88`, `src/components/OfflineBadge.tsx:29`, `src/components/tournament/TournamentPage.tsx:295,307,350-352`, `src/components/tournament/RoundSection.tsx:31,66-67`
- **Prova (calcolo WCAG + browser 390 px tema chiaro)**:
  - `--neon-gold` (`oklch(0.72 0.17 90)`): **2,48** su `--card`, **2,02** su `--surface-2` (usato in tag `In corso` 9px, avviso dispari `SetupPage`, `OfflineBadge`).
  - `--neon-lime` (`oklch(0.68 0.22 130)`): **2,69** su `--card`, **2,19** su `--surface-2`, **2,30** in `.saved-toast` (usato in `✓ Completato` 9px, colonne `V` e `+/−` positivi, `MiniStat` «Vinte», `.saved-toast`).
  - `--neon-cyan` (`oklch(0.62 0.18 220)`): **3,19** su `--card`, **2,84** su `--surface-1`, **2,60** su `--surface-2` (usato in `.round-badge`, `.nav-tab.active`, titoli sezione, pulsanti principali, `.jump-button`, `MiniStat` «PF»).
  - `--primary` (`oklch(0.55 0.16 220)`) con `--primary-foreground` (`oklch(0.98 0.005 250)`): **4,10** (< 4,5 su pulsanti 14px di `NotFoundComponent` e `DefaultErrorComponent`).
  - Footer `SetupPage.tsx:88` (`text-muted-foreground/60`): **2,80** in tema chiaro e **2,63** in tema scuro.
- **Correzione proposta** (approvata da Matteo): scurire i token in `:root` (tema chiaro) mantenendo `.dark` intatto — valori verificati `>= 4,5:1`: `--neon-cyan: oklch(0.48 0.14 220)` (5,84/4,76), `--neon-lime: oklch(0.47 0.16 135)` (6,42/5,23), `--neon-gold: oklch(0.50 0.13 85)` (6,03/4,91), `--primary: oklch(0.50 0.15 220)` (5,01 vs `--primary-foreground`); rimuovere `/60` dal footer di `SetupPage.tsx:88` (usare `text-muted-foreground` pieno: 7,44 chiaro / 5,34 scuro).

### 3. [alta] A 360 e 390 px i nomi in `MatchRow` a 0–0 sono troncati in modo illeggibile («G…» / «Gio…»)

- **File**: `src/components/tournament/MatchRow.tsx:21-48`, `src/styles.css:400-414,499-560`
- **Prova (browser, 12 giocatori `Giocatore 01`..`Giocatore 12`, righe 0–0 con `.serve-assign-btn`)**:
  - Su una sola riga (`grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr)`), la zona punteggio (~120 px) e i due lati con `.player-dot` (9 px) + `.serve-assign-btn` (40 px) lasciano a `.player-name`:
    - **360×844**: `18,48–18,50 px` → troncato a **`G...`**;
    - **390×844**: `33,48–33,50 px` → troncato a **`Gio...`**;
    - **430×932**: `53,48–53,50 px`.
  - Con nomi simili non si distingue chi gioca contro chi.
- **Correzione proposta** (approvata da Matteo): sotto `640px` passare a un layout compatto a **2 righe** (riga superiore: i due giocatori con pallino, nome leggibile a tutta larghezza e coppa; riga inferiore: pulsanti palla ai lati e campi punteggio centrati); da `640px` in su mantenere la griglia a 3 colonne su 1 riga.

### 4. [alta] A 360 e 390 px la terza tab (`👥 Giocatori`) esce dal bordo destro del viewport

- **File**: `src/components/tournament/TournamentPage.tsx:206-219`, `src/styles.css:249-277`
- **Prova (browser)**: la 3ª tab arriva a `rect.right = 394,08 px` (Tab 1 `12..117,44`, Tab 2 `121,44..260,06`, Tab 3 `264,06..394,08`):
  - **360×844**: esce di **`+49,08 px`** oltre il container (`345 px`), tagliata a `👥 Gioca`;
  - **390×844**: esce di **`+19,08 px`** oltre il container (`375 px`), bordo destro tagliato;
  - **430×932**: rientra intera (`394,08 <= 415`).
  - La classe `.scrollbar-hidden` nasconde la scrollbar, quindi l'utente non ha alcun indizio visivo che la barra sia scorrevole.
- **Correzione proposta**: sotto `640px`, distribuire le 3 tab in modo uniforme (`grid grid-cols-3` o `flex-1`), con `padding: 0 6px` e `letter-spacing: 1px` (mantenendo `min-height: 44px`), così tutte e 3 le tab rientrano intere già a 360 px.

---

## Gravità MEDIA

### 5. [media] Meta viewport con `maximum-scale=1, user-scalable=no` blocca lo zoom accessibile (WCAG 1.4.4)

- **File**: `src/routes/__root.tsx:12-13`
- **Prova**: `content: "width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1, user-scalable=no"` impedisce il pinch-to-zoom. Non serve a evitare lo zoom iOS al focus perché `<input>`, `<textarea>` e `<select>` usano già `font-size: 16px` (`src/styles.css:203-210,383`).
- **Correzione proposta**: impostare `content: "width=device-width, initial-scale=1, viewport-fit=cover"`.

### 6. [media] Oltre 12 giocatori, in fondo alla pagina con `.jump-button` visibile, «✓ Salvato» copre i 16 px bassi dei campi dell'ultima riga

- **File**: `src/styles.css:395-397,650-671`
- **Prova (browser, 20 giocatori, turno 19 aperto in fondo con `.jump-button` visibile)**:
  - `.jump-room` lascia `padding-bottom: calc(var(--jump-strip) + 12px)` (`72 px`), sufficiente per `.jump-button` (`y=784..828`), ma `.saved-toast` si posiziona `8 px` sopra `.jump-button` (`y=743..776`, altezza `33 px`) sovrapponendosi verticalmente di **`16 px`** all'ultimo `.score-input` (`y=711..759`) e di **`28 px`** alla `.match-card` (`y=699..771`), sia a 360 px sia a 390 px.
- **Correzione proposta**: aumentare `.jump-room` `padding-bottom` a `calc(var(--jump-strip) + 48px)`.

### 7. [media] A 360 px l'intestazione dei turni richiudibili va su 2 righe dal turno 10 in poi con `✓ Completato`

- **File**: `src/styles.css:289-338`, `src/components/tournament/RoundSection.tsx:56-75`
- **Prova (browser, 20 giocatori)**:
  - A **360×844**: `TURNO 1` (`In corso`), `TURNO 9` e `TURNO 10` non completati hanno altezza `44 px` (`.round-title` `15 px`, 1 riga), mentre `TURNO 10` con `10/10 completate` e tag `✓ Completato` sale a **`57 px`** (`.round-title` **`32 px`**, 2 righe), rendendo disomogenee le altezze.
  - A **390×844** e **430×932**: resta `44 px` (1 riga).
- **Correzione proposta**: sotto `640px` (o `400px`), compattare padding orizzontale (`padding: 10px 12px`), `gap` (`8px`), `letter-spacing` di `.round-badge` (`2px`) e `gap` di `.round-title` (`2px 8px`), così anche `TURNO 99` + `99/99 completate` + `✓ Completato` + chevron resta su 1 riga a 360 px.

### 8. [media] `NotFoundComponent` e `DefaultErrorComponent` ignorano il tema chiaro salvato + meta `color-scheme` fisso a `"dark"`

- **File**: `src/components/RootLayout.tsx:21-29`, `src/hooks/useTheme.ts:75-106`, `src/routes/__root.tsx:22`
- **Prova (browser a 390 px su `/rotta-inesistente` dopo attivazione del tema chiaro + codice)**:
  - `useTheme()` è chiamato solo dentro `ThemeToggle` (`src/components/ThemeToggle.tsx:17`), non montato su 404 né sulla schermata d'errore; `<html class="dark">` resta quindi fisso in tema scuro ignorando `pp-theme = "light"` e `prefers-color-scheme: light`.
  - Inoltre `src/routes/__root.tsx:22` dichiara `{ name: "color-scheme", content: "dark" }` in contrasto con `:root { color-scheme: light dark; }` (`src/styles.css:54`).
- **Correzione proposta**: portare lo stato del tema in uno store condiviso (`useSyncExternalStore`) sincronizzato dal `RootComponent` (così tutte le rotte applicano il tema salvato/di sistema e `ThemeToggle` resta allineato) e aggiornare `meta[name="color-scheme"]` in `__root.tsx:22` a `"light dark"`.

### 9. [media] Testi in inglese in `DefaultErrorComponent` (difetto 10) e touch target `< 44 px` su 404/errore

- **File**: `src/components/DefaultErrorComponent.tsx:26-49`, `src/components/NotFoundComponent.tsx:16`
- **Prova**: `DefaultErrorComponent` mostra `Something went wrong`, `An unexpected error occurred. Please try again.`, `Try again`, `Go home` (unica pagina in inglese). I pulsanti `py-2` misurano `36 px` di altezza (confermato `158,03×36 px` su `NotFoundComponent` nel browser).
- **Correzione proposta**: tradurre `DefaultErrorComponent` in italiano coerente con `NotFoundComponent` (`Qualcosa è andato storto`, `Si è verificato un errore imprevisto. Riprova.`, `Riprova`, `Torna alla home`) e impostare `min-h-11` (`44 px`) sui pulsanti/link di entrambe le pagine.

### 10. [media] Tab di navigazione senza semantica ARIA `tablist`/`tab` e barra di progresso senza `role="progressbar"`

- **File**: `src/components/tournament/TournamentPage.tsx:194-219`, `src/styles.css:249-277`
- **Prova**: le 3 tab sono `<button>` generici senza `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`, `role="tabpanel"` né stile `:focus-visible`; `.progress-bar` è un `<div>` senza `role="progressbar"` e attributi `aria-valuenow`/`min`/`max`.
- **Correzione proposta**: aggiungere ruoli ARIA completi su tablist/tab/tabpanel (con `:focus-visible` su `.nav-tab`) e su `progressbar` (`aria-label="Avanzamento torneo"`).

---

## Gravità BASSA

### 11. [bassa] Classe `animate-fade-in` mancante negli stili CSS

- **File**: `src/components/tournament/MatchRow.tsx:79`, `src/styles.css`
- **Prova**: `MatchRow.tsx:79` usa `className="serve-ball animate-fade-in"`, ma nel CSS compilato (`.output/public/assets/styles-DSIl7t7l.css`) non esiste né `animate-fade-in` né `fade-in`: l'animazione non parte mai.
- **Correzione proposta**: definire `@keyframes fade-in` e `.animate-fade-in` (200 ms) in `src/styles.css`, disattivata con `@media (prefers-reduced-motion: reduce)`.

### 12. [bassa] `renamePlayers` con nomi identici restituisce uno stato nuovo

- **File**: `src/lib/tournament.ts:236-237,276-288`
- **Prova**: il commento a riga 236 richiede che ogni funzione di modifica restituisca lo stesso riferimento quando non c'è nulla da cambiare, ma `renamePlayers` controlla solo `names.length !== state.players.length`. Passando nomi identici restituisce un nuovo oggetto (anche se oggi `PlayersTab` disabilita il pulsante quando `rosterChange === "none"`).
- **Correzione proposta**: aggiungere `if (names.every((name, seat) => name === state.players[seat])) return state;` in `renamePlayers` e aggiungere il test corrispondente in `src/lib/tournament.test.ts`.

### 13. [bassa] Rifiniture accessibilità e coerenza testi

- **File e prove**:
  - `src/components/PlayersEditor.tsx:87-90,117,129`: `<p role="status">{outcome}</p>` è sempre montato anche quando `outcome === null` (lascia 12 px di `space-y-3` vuoto); l'errore di validazione (`⚠ {error}`) non ha `role="alert"`; gli input non espongono `aria-invalid`; il pulsante `✕` è `h-9 w-9` (`36×36 px`, portabile a `h-10 w-10` o `min-h-11 min-w-11`).
  - `src/components/PasteNames.tsx:66`: pulsante «Annulla» è `py-2` (~32 px → `min-h-11`).
  - `src/components/tournament/MatchRow.tsx:79`: `<span className="serve-ball ..." aria-label=...>` senza `role="img"` (gli screen reader possono ignorare `aria-label` su `<span>` generico).
  - `src/components/tournament/TournamentPage.tsx:365`: `"{winRate}% win rate"` mescola inglese in UI italiana → `"{winRate}% vittorie"`.
  - `src/styles.css:590,664`: le animazioni `champion-pulse` (infinita) e `toast-in` non hanno una regola `@media (prefers-reduced-motion: reduce)`.
  - `MatchRow.tsx:23,46`, `RoundSection.tsx:107`, `TournamentPage.tsx:286`: `.player-dot` senza `aria-hidden="true"`.

---

## Controllato e a posto

- **Zero overflow orizzontale** su `SetupPage`, pannello `PasteNames`, `PlayerFilter`, `PlayersTab` e pagina `404` a 360, 390 e 430 px nei due temi.
- **`ThemeToggle`**: `40×40 px`, ben distanziato dal logo e dal titolo `PING PONG` anche a 360 px.
- **Tabella Classifica**: rientra intera senza scroll orizzontale già a 360 px (`319 px` in contenitore `321 px`).
- **Console**: 0 errori e 0 warning JS in tutte le schermate provate (unico HTTP non-200 atteso: `404` su `/rotta-inesistente`).

## Non provato / limiti nel browser

- La sandbox del browser integrato non espone `page.evaluate` né `getComputedStyle`: i rapporti di contrasto sono stati calcolati via formule WCAG 2.1 in Node 26 e verificati visivamente nel browser; l'assenza di `animate-fade-in` è stata verificata direttamente sul CSS compilato in `.output/public/assets/styles-DSIl7t7l.css`.
- `DefaultErrorComponent` è stato verificato sul codice (nessun crash runtime forzato).
- `OfflineBadge` è stato verificato sul codice, con calcolo WCAG e analisi delle coordinate rispetto all'header (nessuna simulazione live di rete offline in questa sessione).
- Safari e iOS non provati (niente simulatore, come da regola).
