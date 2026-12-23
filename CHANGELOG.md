# Changelog

Tutte le modifiche significative di **Round Robin Arena** sono elencate in questo file.

Il formato segue [Keep a Changelog](https://keepachangelog.com/it/1.1.0/) e la versione adotta [Semantic Versioning](https://semver.org/lang/it/).

## [Unreleased]

### Changed
- **Nessun limite al numero di giocatori** e minimo di 2: prima erano da 3 a 12. Dal tredicesimo i colori sono generati.
- Stato del torneo in uno store unico (`src/lib/tournament-store.ts`) condiviso da tutte le pagine; più schede aperte restano allineate.
- Id delle partite di posizione (`r2-m1`) in memoria, e solo le partite con dati. Il formato salvato resta leggibile dalla versione precedente: un torneo in corso sopravvive a un ritorno indietro (con più di 12 giocatori si vede ma non si continua).
- Oltre 12 giocatori la tab Partite apre solo il turno in corso; gli altri si aprono e si chiudono toccando l'intestazione. Completato un turno si apre il successivo, senza spostare la pagina. Fino a 12 giocatori non cambia nulla.
- Inserire i punteggi è più rapido nei tornei grandi: si ridisegna solo la partita toccata, e la classifica si calcola solo quando la si guarda.
- Percentuale di avanzamento arrotondata per difetto: 100% solo a torneo finito.
- Il passaggio fra setup e torneo sostituisce la voce nella cronologia: il tasto indietro non rimbalza più fra le due pagine.
- Campi della rosa a 16 px su mobile, così iOS non ingrandisce la pagina al tocco.
- Deploy Vercel solo da `main`: `vercel.json` (`git.deploymentEnabled`) spegne i deploy di `develop` e degli altri branch.
- **Migrazione da Lovable/Cloudflare Workers a Vercel**: `vite.config.ts` esplicito (TanStack Start + Nitro 3 + React + Tailwind + PWA) al posto di `@lovable.dev/vite-tanstack-config`; rimossi `wrangler.jsonc` e `@cloudflare/vite-plugin`. Deploy via preset Nitro `vercel`.
- **Node.js 26 LTS** (`.nvmrc`, `engines: 26.x`) e **npm** come unico package manager (rimossi `bun.lockb` e `bunfig.toml`; `package-lock.json` rigenerato).
- **Tech refresh** di tutte le dipendenze: Vite 8.4, @vitejs/plugin-react 6.3, TanStack Start/Router ultime 1.x, Nitro 3.0.261211-rc (versione esatta, H3 2.1, srvx 1.0), Tailwind 4.3, vite-plugin-pwa 2 (+ `workbox-build`), React 19.3, lucide-react 1.94, ESLint 10.17, typescript-eslint 8.76, eslint-plugin-react-hooks 7, Vitest 5.1, TypeScript 6.0 (la 7 non è ancora supportata da typescript-eslint), @types/node 26.
- Chiusi tutti i 6 avvisi di `npm audit`: aggiornate `cross-spawn` (7.1.2), `terser` (5.51.4) e `minimatch` (11.0.19 dove vulnerabile), più `overrides` in `package.json` limitato a `workbox-build` (`glob` `^14.0.9`).
- Service Worker: generato una sola volta nella cartella servita dal preset Nitro, con precache completo (asset, icone, manifest).
- `pwa-register.ts`: rimosse le guardie sugli host Lovable; il SW è attivo in produzione; in locale si verifica con la build di produzione (kill switch `?sw=off` invariato).
- Hook `useTournament`, `useTheme` e `OfflineBadge` senza `setState` dentro gli effetti (regole di eslint-plugin-react-hooks 7): nuovo hook `useHydrated` basato su `useSyncExternalStore`.
- Componente d'errore del router adeguato al tipo `unknown` dell'errore in TanStack Router.
- **Contrasto tema chiaro (`>= 4,5:1`)**: colori giocatore adattati sul testo via `color-mix` (`--ink-keep: 55%`, utility `player-ink`), token neon (`--neon-cyan`, `--neon-lime`, `--neon-gold`) e `--primary` scuriti in `:root` (tema scuro invariato), footer del setup a piena leggibilità.
- **Layout mobile (`360–430px`)**: `MatchRow` su 2 righe sotto `640px` (nomi completi sopra, punteggi e servizio sotto; 1 riga da `640px` in su); barra delle 3 tab distribuita equamente sotto `640px` con altezza minima `44px`; intestazione turni richiudibili compattata su 1 riga a `360px` anche dal turno 10 in poi.
- **Store condiviso del tema** (`src/lib/theme-store.ts`) sincronizzato da `<ThemeSync />` in `RootShell`: il tema scelto o di sistema si applica su tutte le rotte, incluse 404 ed errore, e si sincronizza tra schede.
- **Aggiornamento PWA su richiesta (`registerType: "prompt"`)**: rimosso `self.skipWaiting()` in `install`, avviso `UpdatePrompt` con pulsanti «Aggiorna» e «Dopo» (`min-h-11`) impilato senza sovrapposizioni sopra `.jump-button` e sotto `.saved-toast`.
- **Coerenza offline del Service Worker** (`src/sw.ts`, `src/lib/sw-cache.ts`): prefetch delle shell HTML eseguito solo in `activate`, cache `html-pages-<build>` e `assets-<build>` isolate e ruotate per build, protezione `NetworkFirst` contro il mescolamento tra HTML nuovo e precache attivo, rimossa la route `StaleWhileRevalidate` ridondante su manifest e icone.
- Testi di `DefaultErrorComponent` in italiano; etichetta `% vittorie` in Classifica; pulsanti 404, errore e modali con target tattile `>= 44px`; `OfflineBadge` riposizionato senza coprire titolo/logo.
- Meta tag in `__root.tsx`: rimossi `maximum-scale=1` e `user-scalable=no` dal viewport, `color-scheme` impostato a `light dark`, `og:image` e `twitter:image` con URL assoluto; aggiunto `"id": "/"` in `public/manifest.webmanifest`.

### Added
- **Filtro per giocatore** nella tab Partite, oltre 12 giocatori: le sue partite in ordine di turno, con il turno di riposo se la rosa è dispari.
- Pulsante **Vai al turno in corso**, oltre 12 giocatori: compare in basso quando quel turno è fuori vista.
- **Incolla elenco**: aggiunge o sostituisce molti nomi insieme; funziona anche incollando un elenco su più righe dentro un campo nome.
- Pulsante **Azzera punteggi** nella tab Giocatori: stessa rosa, stesso calendario.
- Invio nel campo di un nome passa al successivo; dall'ultimo aggiunge un giocatore.
- Avviso nell'header quando il salvataggio non riesce, al posto di un «Salvato» non vero.
- Test Vitest accanto ai file di `src/lib` e script `test` e `typecheck`.
- `CLAUDE.md` con le regole di lavoro del progetto.
- **Header di sicurezza HTTP e CSP** configurati in `vite.config.ts` tramite `nitro({ routeRules })` su tutte le rotte (`x-content-type-options`, `referrer-policy`, `permissions-policy`, `x-frame-options`, `cross-origin-opener-policy` e `content-security-policy` statica solo in build), attivi sia su `node-server` sia su Vercel.
- Semantica ARIA su tab (`tablist`/`tab`/`tabpanel`, `aria-selected`, `aria-controls`), barra di progresso (`progressbar`), pallina al servizio (`role="img"`), pallini colore (`aria-hidden`) e messaggi di validazione rosa (`role="alert"`, `aria-invalid`, `role="status"`).
- Animazione `animate-fade-in` per la pallina al servizio e disattivazione animazioni con `prefers-reduced-motion: reduce`.

### Removed
- 48 componenti shadcn/ui inutilizzati (`src/components/ui/`), `src/hooks/use-mobile.tsx` e circa 40 dipendenze collegate (Radix UI, zod, recharts, react-hook-form, date-fns, ecc.).
- `vitest.config.ts`: non più necessario con Nitro 3.0.261211-rc e Vite 8.4 (i test girano direttamente con `vite.config.ts`).

### Fixed
- Rinominare un giocatore a torneo in corso faceva sparire i punteggi dalla tab Partite e scartava quelli nuovi. I tornei già danneggiati si recuperano all'apertura.
- Togliere un giocatore e aggiungerne un altro valeva come rinomina e passava i risultati a un'altra persona: ora è un cambio di rosa, con conferma.
- Dopo un cambio di rosa la bozza restava nell'ordine vecchio e un secondo «Salva» scambiava i nomi.
- Nomi come `__BYE__` o `__proto__` facevano sparire partite o righe di classifica.
- Un salvataggio illeggibile o malformato non blocca più l'app all'avvio.
- Rimosso da `__root.tsx` un secondo blocco di meta tag in inglese (description, og:description, twitter:description) che sovrascriveva le descrizioni italiane.
- Lint senza avvisi: i componenti delle pagine escono dai file di rotta (`src/components/RootLayout.tsx`, `NotFoundComponent.tsx`, `setup/SetupPage.tsx`, `tournament/TournamentPage.tsx`) e `DefaultErrorComponent` esce da `src/router.tsx`.
- Documentazione corretta: lo script anti-FOUC del tema citato in README e `docs/architecture.md` non esiste più nel codice.
- Con `registerType: "autoUpdate"` l'avviso «Nuova versione disponibile» non poteva comparire e la pagina si ricaricava da sola durante l'uso.
- Sovrapposizione di «✓ Salvato» sull'ultima riga dei punteggi quando il pulsante «Vai al turno in corso» è visibile.
- `renamePlayers` restituiva un nuovo stato anche con nomi identici: ora è idempotente.
- Rimossi commenti residui su Cloudflare in `src/sw.ts` e sulle preview Vercel in `src/pwa-register.ts`.

### Notes
- Il nuovo dominio è un'origine diversa: i tornei salvati su `roundrobinarena.lovable.app` non vengono trasferiti e la PWA installata dal vecchio indirizzo va reinstallata.

---

## [0.6.0] — 2026-05-09

### Added
- **Supporto offline completo (PWA)** tramite `vite-plugin-pwa` + Workbox.
  - Service Worker con `registerType: "autoUpdate"` che cachea HTML, JS, CSS, immagini, font e icone alla prima visita.
  - Strategie di caching: `NetworkFirst` per le navigazioni HTML (timeout 3s), `StaleWhileRevalidate` per script/style, `CacheFirst` per immagini e font.
  - SPA fallback (`navigateFallback: /index.html`) per far funzionare i deep link offline.
  - Registrazione condizionale in `src/pwa-register.ts`: il SW NON parte dentro l'editor Lovable (iframe / host `id-preview--*` / `lovableproject.com`) ed eventuali SW residui vengono disattivati per mantenere fresca la preview.
- **`OfflineBadge`** (`src/components/OfflineBadge.tsx`): badge neon "● OFFLINE" in alto al centro quando manca connessione, ascolta gli eventi `online` / `offline`.
- **`UpdatePrompt`** (`src/components/UpdatePrompt.tsx`): toast neon in basso "⚡ Nuova versione disponibile · Aggiorna" mostrato quando Workbox segnala un nuovo SW pronto; il click applica `updateSW(true)` e ricarica.
- `vite-plugin-pwa/client` aggiunto ai `types` di `tsconfig.json` per il modulo virtuale `virtual:pwa-register`.

### Notes
- Lo stato torneo era già 100% offline-capable (tutto in `localStorage` con chiave `pp-tournament-v1`): l'aggiornamento copre solo la disponibilità degli asset statici.
- Il comportamento offline è verificabile **solo sul published URL** (`https://roundrobinarena.lovable.app`) o tramite Share Preview: nell'editor il SW è disabilitato di proposito.

---

## [0.5.0] — 2026-04-27

### Added
- **Sistema temi dual** (dark/light arcade) in `src/hooks/useTheme.ts` e `src/components/ThemeToggle.tsx`.
  - Stati: `system` (default), `dark`, `light`.
  - Persistenza in `localStorage` con chiave `pp-theme`.
  - Tema light arcade che mantiene i colori vividi neon.
  - Toggle disponibile sia nella pagina di setup sia nell'header del torneo.
- **Anti-FOUC**: script blocking inline in `src/routes/__root.tsx` che applica la classe `dark` su `<html>` prima del primo paint.
- Memoria progetto `mem://design/theme-system` per documentare le scelte.

### Fixed
- **Hydration error** ("null is not an object (evaluating 'dispatcher.useContext')") che si verificava su mobile con tema "Sistema": l'hook `useTheme` ora inizializza con default SSR-safe (`system` / `dark`) e sincronizza `localStorage` / `matchMedia` solo dopo l'idratazione tramite `useEffect`.

---

## [0.4.0] — 2026-04-27

### Changed
- **Pagina Classifica** ridisegnata mobile-first per matchare il wireframe richiesto:
  - Tabella compatta sempre visibile (anche su mobile), con colonne `#`, Giocatore, G, V, P, PF, PS, +/−.
  - Font `text-[9px]` su mobile + `tabular-nums` per allineamento numeri.
  - Griglia card giocatore in **2 colonne fisse** su mobile e desktop.
  - Bordo card colorato per giocatore; gradiente oro + glow per il primo in classifica.
  - Mini-stat Vinte/Perse/PF + barra progress win rate centrata.
  - Padding compatti `p-3 sm:p-4` e safe-area per iPhone.
- Real-time confermato: la classifica si ricalcola via `computeStandings` ad ogni `updateMatch` senza caching intermedio.

---

## [0.3.0]

### Added
- **Tab "Giocatori"** nella pagina torneo: rinomina partecipanti mantenendo i punteggi tramite `renamePlayers` in `useTournament`.
- **Champion banner** mostrato in cima alla classifica quando tutti i match sono completati.
- **Flash "Salvato"** dopo ogni persistenza in `localStorage`.

### Changed
- Ordinamento classifica: vittorie → differenza punti (PF − PS) → punti fatti.

---

## [0.2.0]

### Added
- **Algoritmo round-robin di Berger** in `src/lib/tournament.ts` (`generateRounds`):
  - Numeri pari di giocatori → `N-1` turni senza riposo.
  - Numeri dispari → `N` turni con uno slot `BYE` che fa riposare un giocatore per turno.
  - ID match stabili e indipendenti dall'ordine (`r{round}-{playerA}__{playerB}` ordinati alfabeticamente).
- **Persistenza** dello stato torneo in `localStorage` (`pp-tournament-v1`).
- **Color palette** giocatori (8 colori predefiniti, assegnati per posizione nella rosa) + medaglie 🥇🥈🥉.

---

## [0.1.0] — Bootstrap

### Added
- Setup TanStack Start v1 + React 19 + Vite 7 + Tailwind v4.
- File-based routing con `src/routes/__root.tsx`, `index.tsx`, `tournament.tsx`.
- shadcn/ui + Radix primitives.
- PWA: `manifest.webmanifest`, icone 192/512, apple-touch-icon, meta `apple-mobile-web-app-*`.
- Meta SEO + Open Graph in `__root.tsx` (`Round Robin Arena manages tournament brackets...`).
- 404 personalizzato e shell HTML con safe-area per iPhone.
- Setup giocatori (3–8) con preview turni/partite e validazione.
- Pagina torneo con tab Partite + Classifica.
- Punteggio massimo `WIN_SCORE = 11`; calcolo vincitore automatico quando uno score raggiunge 11.
