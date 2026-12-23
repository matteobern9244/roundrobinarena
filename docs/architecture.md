# Architettura

Panoramica tecnica di **Round Robin Arena**.

## Stack

| Layer | Tecnologia |
|-------|------------|
| Framework | TanStack Start v1 (React 19) |
| Build | Vite 8 + Nitro 3 (`nitro/vite`) |
| Lingua | TypeScript (strict) |
| Styling | Tailwind CSS v4 (via `@import` in `src/styles.css`) |
| Icone | lucide-react |
| Routing | TanStack Router (file-based) |
| Persistenza | `localStorage` (no backend) |
| Deploy target | Vercel (SSR come Vercel Function via preset Nitro `vercel`) |
| Runtime | Node.js 26 LTS (`.nvmrc`, `engines`) |
| Package manager | npm (`package-lock.json`) |
| Test | Vitest, accanto ai file: logica (`src/lib/*.test.ts`) e markup della tab Partite (`.test.tsx`), senza DOM |

Nessun backend, nessun database, nessuna autenticazione. Il rendering lato server serve solo a
produrre l'HTML iniziale: lo stato vive interamente nel browser.

## Routing

File-based routing in `src/routes/`:

- `__root.tsx` — root route: meta SEO, OG, manifest PWA, icone, viewport con safe-area. Usa `RootShell` (documento `<html>`), `RootComponent` (layout) e `NotFoundComponent` da `src/components/`; anche `DefaultErrorComponent` (usato in `src/router.tsx`) risiede in `src/components/`.
- `index.tsx` — `/` setup torneo (`SetupPage`). Se trova uno stato salvato in `localStorage`, fa redirect automatico a `/tournament`.
- `tournament.tsx` — `/tournament` torneo attivo (`TournamentPage`), con tab interne (Partite, Classifica, Giocatori).

I file di rotta esportano solo `Route`; i componenti delle pagine stanno in `src/components/`, così Fast Refresh funziona e il lint resta senza avvisi.

Il file `src/routeTree.gen.ts` è auto-generato dal plugin Vite — non modificare a mano.

Il router è inizializzato in `src/router.tsx`.

## Stato applicativo

Lo stato vive in uno **store unico** fuori da React (`src/lib/tournament-store.ts`), letto da tutte le
pagine con l'hook `useTournament` (`src/hooks/useTournament.ts`, basato su `useSyncExternalStore`).
Se il telefono rifiuta il salvataggio, il torneo resta comunque in memoria mentre si cambia pagina.

```
TournamentState = {
  players: string[]   // rosa nell'ordine sorteggiato: da sola determina il calendario
  matches: Match[]    // solo le partite con dati (punteggi o servizio)
}
```

Tutto il resto si ricava:

- Il **calendario** da `players`, un turno per volta con `generateRound`: in ogni partita la tab Partite mette i dati di
  `matches`, trovati per id. Il **totale partite** viene da `scheduleSize`.
- Il **turno in corso** (il primo non completato) via `completedByRound` e `currentRound`.
- La **classifica** via `computeStandings`, i **colori** via `colorsByPlayer`.

Digitando una cifra si ridisegna solo la partita toccata: righe e turni sono memoizzati, e i turni chiusi ricevono
sempre la stessa mappa vuota di risultati. La classifica si calcola solo con la tab Classifica aperta.

### API di `useTournament`

| Campo | Significato |
|-------|-------------|
| `loaded` | `false` sul server e durante l'idratazione. |
| `state` | Il torneo, o `null` se non ce n'è uno. |
| `saves` | Salvataggi riusciti da quando l'app è aperta. |
| `saveFailed` | `true` se l'ultima modifica non è stata salvata. |

| Azione | Effetto |
|--------|---------|
| `startTournament(players)` | Torneo nuovo: mescola la rosa e parte senza risultati. Serve anche al cambio di rosa. |
| `clearTournament()` | Cancella il torneo, anche dall'archivio. |
| `resetScores()` | Azzera i risultati mantenendo rosa e calendario. |
| `renamePlayers(names)` | Rinomina per posizione, mantenendo i risultati. |
| `changeScore(match, field, value)` | Aggiorna un punteggio e ricalcola il vincitore. |
| `assignServer(match, side)` | Assegna la palla, solo a 0–0. |

Le azioni non cambiano mai identità. Una modifica senza effetto non salva e non avvisa. Il feedback
"Salvato" è `useFlash(saves, 1400)`.

Il passaggio fra `/` e `/tournament` dipende solo dalla presenza dello stato, con `replace: true`: il
tasto indietro non rimbalza fra le due pagine.

La tab Giocatori lavora su una bozza (`src/lib/roster-draft.ts`) in cui ogni riga ha un id proprio: così
correggere un nome (rinomina, i punteggi restano) si distingue dal togliere un giocatore e aggiungerne
un altro (cambio di rosa, il torneo riparte dopo una conferma).

### Tab Partite oltre 12 giocatori

Fino a 12 giocatori (`ALL_ROUNDS_OPEN_UP_TO`) i turni sono tutti aperti e non c'è altro. Oltre:

- **Turni richiudibili.** Nel DOM ci sono solo le righe dei turni aperti. All'inizio è aperto il turno in corso;
  quando cambia si apre anche il nuovo, e nessuno si richiude da solo. L'apertura è uno stato esplicito
  (`src/lib/open-rounds.ts`, `useOpenRounds`), mai ricavata da «turno completo»: digitando un punteggio una
  partita può risultare conclusa per un attimo.
- **Filtro per giocatore** (`src/lib/player-filter.ts`): le partite di uno solo, sempre in ordine di turno
  (`playerSchedule`). Ricorda il posto in rosa, quindi una rinomina lo segue.
- **«Vai al turno in corso»** (`JumpToCurrentRound`): compare quando la sezione del turno in corso è fuori
  dall'area fra intestazione e pulsante. `useRoundOutOfView` la osserva con un `IntersectionObserver` e
  aggiorna `--sticky-header-height`, il margine di scorrimento, quando l'intestazione cambia altezza.
  Lo spazio del pulsante in basso è `--jump-strip`, in `src/styles.css`.

Turni aperti e filtro vivono nella pagina e non nella tab, che si smonta a ogni cambio. Un cambio di rosa li
azzera entrambi, «Azzera punteggi» solo i turni aperti, una rinomina nessuno dei due.

## Persistenza

Chiave `localStorage`: `pp-tournament-v1`, forma `{ players, matches }`. Il formato sta in
`src/lib/tournament-storage.ts`, l'accesso al browser in `src/lib/browser-storage.ts`. Sul server
l'archivio non viene mai letto: `useSyncExternalStore` usa uno stato vuoto fino all'idratazione.

**Scrittura.** Il formato salvato resta leggibile dalla versione precedente dell'app, perché dopo un
ritorno indietro su Vercel un torneo in corso deve potersi vedere e continuare. Per questo:

- ogni partita è salvata con l'id di quella versione, `r{turno}-{a}__{b}` con i nomi aggiornati, anche se
  in memoria l'id è di posizione;
- fino a 12 giocatori (il massimo di quella versione) si salvano tutte le partite del calendario; oltre,
  solo quelle con dati, altrimenti ogni cifra scriverebbe decine di KiB. In quel caso la versione
  precedente mostra i punteggi già inseriti, ma con un contatore sbagliato e senza accettarne di nuovi.

**Lettura tollerante.** Ogni partita si ricollega al calendario tramite la coppia di giocatori, non
tramite l'id: valgono i tornei salvati dalla versione precedente e quelli con id rimasti indietro dopo
una rinomina. Il vincitore si ricalcola dai punteggi. Una partita malformata si scarta; JSON illeggibile
o rosa non valida equivalgono a nessun torneo.

**Salvataggio fallito** (spazio esaurito, archiviazione bloccata). Il torneo continua in memoria e
`saveFailed` mostra un avviso nell'header, che sparisce al primo salvataggio riuscito.

**Più schede.** Lo store ascolta l'evento `storage`: una modifica fatta in un'altra scheda viene riletta
subito, e l'eventuale avviso di salvataggio fallito si toglie perché memoria e archivio coincidono.

## Tema

Store condiviso fuori da React (`src/lib/theme-store.ts`), letto tramite l'hook `useTheme` (`src/hooks/useTheme.ts`, basato su `useSyncExternalStore`):

- Stati: `system | dark | light`.
- Default iniziale: `system` → risolto via `matchMedia('(prefers-color-scheme: dark)')`.
- Persistenza in `localStorage` come `pp-theme`; le schede restano sincronizzate tramite l'evento `storage`.
- Sincronizzazione centralizzata: il componente foglia `<ThemeSync />` in `RootShell` (`src/components/RootLayout.tsx`, tramite `useThemeSync`) aggiorna la classe `dark` su `<html>` e il meta `theme-color` su tutte le rotte, incluse 404 (`NotFoundComponent`) ed errore (`DefaultErrorComponent`).
- Inizializzazione SSR-safe: sul server e durante l'idratazione `useTheme` restituisce sempre `system / dark` (coerente con `<html class="dark">` in `RootShell`), evitando hydration mismatch.

Non c'è uno script anti-FOUC: il markup SSR parte con `<html class="dark">` e il tema salvato si applica subito dopo l'idratazione, quindi con il tema chiaro c'è un breve passaggio dal tema scuro.

Toggle UI: `src/components/ThemeToggle.tsx`. Presente sia in `/` (setup) sia in `/tournament` (header).

## Design system

`src/styles.css`:

- Token `oklch` per colori semantici (`--background`, `--foreground`, `--primary`, `--muted`, ecc.).
- Token neon arcade (`--neon-cyan`, `--neon-gold`, `--neon-lime`, ecc.), scuriti in `:root` (insieme a `--primary`) per mantenere il contrasto `>= 4,5:1` nel tema chiaro senza toccare il tema scuro.
- Utility `@utility player-ink` (`color-mix` con `--ink-keep: 55%` in tema chiaro e `100%` in tema scuro) per garantire il contrasto `>= 4,5:1` su nomi e punteggi colorati per giocatore.
- Glow shadows e gradienti riutilizzabili (`--glow-cyan`, `.standings-row.is-top`) e disattivazione delle animazioni sotto `@media (prefers-reduced-motion: reduce)`.
- Utility safe-area (`safe-x`, `safe-top`, `safe-bottom`) per iPhone notch.

**Regola**: non usare classi colore Tailwind dirette nei componenti. Sempre token semantici.

## PWA & Offline

- `public/manifest.webmanifest` (referenziato in `__root.tsx`).
- Icone `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`, `apple-touch-icon.png`, `favicon.ico`.
- Meta `apple-mobile-web-app-capable`, `mobile-web-app-capable`, status bar translucent.
- Viewport con `viewport-fit=cover` per safe-area iPhone.

### Service Worker (vite-plugin-pwa + Workbox)

SW custom in `src/sw.ts` (strategia `injectManifest`), configurato in `vite.config.ts`:

| Risorsa | Strategia | Cache |
|---------|-----------|-------|
| Asset della build (JS, CSS, icone, manifest) | precache Workbox (`precacheAndRoute`) | `workbox-precache-*` |
| Navigazioni HTML (`/`, `/tournament`) | `NetworkFirst` (timeout 3 s) coerente col precache attivo + prefetch in `activate` | `html-pages-<build>` |
| Script / style / worker non in precache | `CacheFirst` (60 giorni, ruotata a ogni nuova build) | `assets-<build>` |
| Immagini / font | `CacheFirst` (60 giorni) | `images-fonts-v3` |

- L'app è SSR: non esiste un `/index.html` statico, quindi le shell HTML delle due rotte vengono
  scaricate e messe in cache dal SW solo in `activate` (mai in `install`), così un SW in attesa
  non sovrascrive l'HTML del SW ancora attivo. L'identificativo `<build>` e la verifica di coerenza
  tra HTML e precache attivo sono affidati agli helper puri in `src/lib/sw-cache.ts`: durante le
  navigazioni online, un HTML proveniente da una build più nuova (con asset assenti dal precache
  attivo) non viene salvato nella cache HTML corrente e avvia `registration.update()`, mantenendo
  la pagina coerente con la build attiva fino a quando l'utente clicca «Aggiorna».
- Manifest e icone stanno già nel precache Workbox (`self.__WB_MANIFEST`), senza route runtime
  `StaleWhileRevalidate` ridondanti. Le cache `html-pages-*` e `assets-*` delle build precedenti
  vengono eliminate automaticamente in `activate`.
- `registerType: "prompt"`, senza `self.skipWaiting()` in `install`: il nuovo SW resta in stato
  `waiting` e mostra il toast «Nuova versione disponibile» («Aggiorna» invia `SKIP_WAITING` e
  ricarica; «Dopo» rimanda senza interrompere la partita).
- `manifest: false` → si usa `public/manifest.webmanifest`.

#### Integrazione con Nitro (vincoli in `vite.config.ts`)

1. Nitro scrive la build client nella cartella pubblica del preset (`.vercel/output/static` su
   Vercel, `.output/public` in locale). Il plugin PWA riceve questa cartella tramite
   `integration.beforeBuildServiceWorker`, altrimenti scriverebbe `sw.js` in `dist/` con un
   precache vuoto.
2. Il plugin di build PWA è limitato all'ambiente `client`: `sw.js` viene generato una sola
   volta, prima che Nitro registri dimensioni ed etag degli asset pubblici (altrimenti il server
   Node lo serve troncato).
3. `environments.client.build.copyPublicDir: true` porta `public/` nella build client, così icone
   e manifest entrano nel precache.

Dopo ogni modifica a build, routing o SW verificare: `sw.js` presente nella cartella servita,
precache con 13 voci circa (asset + icone + manifest), `/sw.js` risponde 200, reload offline ok.

### Registrazione condizionale

`src/pwa-register.ts` (`initPWA`) registra il SW **solo se**:

- siamo in build di produzione;
- non siamo in un iframe;
- l'URL non contiene `?sw=off` (kill switch).

Il SW è attivo in produzione. Gli altri branch non pubblicano, quindi l'offline si verifica
prima del rilascio con la build locale. Nei contesti esclusi fa `unregister()` di eventuali SW residui.

### Componenti UI

- `src/components/OfflineBadge.tsx` — badge fisso "● OFFLINE" via eventi `online`/`offline`.
- `src/components/UpdatePrompt.tsx` — toast con «Aggiorna» (`updateSW(true)` → `SKIP_WAITING` + reload) e «Dopo» (chiude/rimanda), impilato sopra `.jump-button` e sotto `.saved-toast`.

Entrambi montati in `RootComponent` (`src/components/RootLayout.tsx`).

### Test

Il SW è **disabilitato** in `npm run dev`. Per verificare offline:

1. In locale: `npm run build` e `node .output/server/index.mjs` (porta 3000).
2. DevTools → Application → Service Workers (verifica registrazione) e Cache Storage.
3. DevTools → Network → "Offline" (o server spento in locale), ricarica `/` e `/tournament`.


## Header di sicurezza

Configurati in `vite.config.ts` tramite `nitro({ routeRules: { "/**": { headers } } })`:

- Sempre attivi: `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`,
  `permissions-policy: camera=(), microphone=(), geolocation=()`, `x-frame-options: DENY`,
  `cross-origin-opener-policy: same-origin`.
- Solo in build (`command === "build"`, per non interferire con `vite dev`):
  `content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`.

Nel preset `node-server` i middleware di `routeRules` girano prima dei file statici; nel preset
`vercel` Nitro genera una rotta `continue: true` prima di `{"handle": "filesystem"}` che si fonde
con `/assets/**`. Gli header coprono quindi sia le pagine SSR (`/`, `/tournament`) sia `/sw.js` e
gli asset statici.


## Build & deploy

```bash
nvm use
npm ci
npm run build                      # preset Nitro node-server → .output/
NITRO_PRESET=vercel npm run build  # riproduce l'output Vercel → .vercel/output/
```

Su Vercel il preset `vercel` viene scelto in automatico. Progetto Vercel collegato al repository
GitHub: ogni push su `main` va in produzione; gli altri branch non generano deploy
(`git.deploymentEnabled` in `vercel.json`).
