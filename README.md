# 🏓 Round Robin Arena — Ping Pong Tournament

Web app per gestire un torneo di ping pong **all vs all** (round-robin) da 2 giocatori in su, senza limite, con classifica live, gestione automatica dei numeri dispari (turno di riposo) e tema arcade neon dark/light.

> Tutto gira nel browser. Nessun account, nessun backend: i dati restano in `localStorage` sul tuo dispositivo.

**Live**: https://roundrobinarena.vercel.app

---

## ✨ Features

- **Setup torneo** da 2 giocatori in su, senza massimo (default: 6 nomi precompilati, modificabili).
- **Incolla elenco**: molti nomi insieme, uno per riga oppure separati da virgola, punto e virgola o tabulazione; numerazione e punti elenco vengono tolti, i nomi già presenti saltati.
- **Generazione round-robin** automatica con algoritmo di Berger:
  - N pari → `N-1` turni, `N/2` partite per turno, nessuno riposa.
  - N dispari → `N` turni, `(N-1)/2` partite per turno, **un giocatore riposa** ogni turno.
  - Totale partite sempre `N·(N-1)/2`.
- **Partita a 11 punti secchi** (`WIN_SCORE = 11`): il vincitore viene determinato automaticamente quando uno dei due score raggiunge 11.
- **Classifica real-time**: aggiorna istantaneamente vittorie, sconfitte, punti fatti/subiti e differenza punti a ogni modifica di score.
- **Ordinamento classifica**: vittorie → differenza punti → punti fatti.
- **Champion banner** quando il torneo è completo.
- **Tornei grandi** (oltre 12 giocatori): turni richiudibili con aperto quello in corso, filtro per giocatore e pulsante «Vai al turno in corso».
- **3 viste a tab**: Partite · Classifica · Giocatori.
- **Rinomina giocatori a torneo in corso** mantenendo i punteggi.
- **Azzera punteggi** (stessa rosa, stesso calendario) o **Nuovo torneo** (torna al setup), nella tab Giocatori.
- **Persistenza automatica** in `localStorage` (`pp-tournament-v1`) con flash "Salvato"; se il salvataggio non riesce, un avviso resta visibile nell'header.
- **Tema dual**: dark arcade (neon) + light arcade ad alto contrasto (colori giocatore e token neon calibrati per leggibilità >= 4,5:1). Default = sistema operativo, applicato su tutte le rotte (incluse 404 ed errore). Toggle disponibile sia nel setup sia nell'header del torneo.
- **PWA offline-first**: dopo il primo caricamento online l'app funziona **completamente offline** grazie a un Service Worker (Workbox via `vite-plugin-pwa`). Manifest, icone, meta `apple-mobile-web-app`, viewport con safe-area per iPhone. Badge "OFFLINE" in header e toast "Nuova versione disponibile" con pulsanti «Aggiorna» (applica e ricarica) e «Dopo» (rimanda senza interrompere una partita). Il SW è attivo in produzione (in locale si verifica con la build di produzione); si disattiva con `?sw=off`.
- **Mobile-first**: layout pensato per 360–430px, scala fino a desktop senza modifiche.

---

## 🛠️ Stack tecnologico

- **TanStack Start v1** (React 19 + Vite 8) con file-based routing.
- **TypeScript strict** (6.0).
- **Tailwind CSS v4** via `@import` in `src/styles.css` con design tokens `oklch`.
- **Nitro 3** per la build server; deploy su **Vercel**.
- **Node.js 26 LTS** (`.nvmrc`) e **npm** come package manager.
- **Vitest** per i test (logica torneo, store, tema, cache SW e tab Partite).

Nessun backend richiesto: tutto avviene client-side, l'SSR produce solo l'HTML iniziale.

---

## 📂 Struttura del progetto

```
src/
├── routes/
│   ├── __root.tsx          # Root route: head meta, PWA, link
│   ├── index.tsx           # Route "/" → SetupPage
│   └── tournament.tsx      # Route "/tournament" → TournamentPage
├── components/
│   ├── RootLayout.tsx      # Shell HTML + layout comune (badge offline, prompt aggiornamento)
│   ├── NotFoundComponent.tsx # Pagina 404
│   ├── DefaultErrorComponent.tsx # Pagina d'errore del router
│   ├── setup/SetupPage.tsx # Setup torneo (selezione giocatori)
│   ├── tournament/TournamentPage.tsx # Pagina torneo: tab Partite / Classifica / Giocatori
│   ├── tournament/MatchesView.tsx # Tab Partite: filtro ed elenco dei turni
│   ├── tournament/RoundSection.tsx # Un turno, sempre aperto o richiudibile
│   ├── tournament/MatchRow.tsx # Riga di una partita: palla, nomi, punteggi
│   ├── tournament/PlayerFilter.tsx # Scelta del giocatore da filtrare
│   ├── tournament/PlayerMatches.tsx # Partite di un solo giocatore
│   ├── tournament/JumpToCurrentRound.tsx # Pulsante "Vai al turno in corso"
│   ├── tournament/PlayersTab.tsx # Tab Giocatori: modifica rosa, azzera punteggi, nuovo torneo
│   ├── PlayersEditor.tsx   # Editor rosa (da 2 giocatori in su, validazione)
│   ├── PasteNames.tsx      # Pannello "Incolla elenco"
│   ├── ThemeToggle.tsx     # Toggle tema sistema/dark/light
│   ├── OfflineBadge.tsx    # Badge "OFFLINE"
│   └── UpdatePrompt.tsx    # Toast "Nuova versione disponibile"
├── hooks/
│   ├── useTournament.ts    # Stato torneo e azioni per le pagine
│   ├── useOpenRounds.ts    # Turni aperti nella tab Partite
│   ├── useRoundOutOfView.ts # Turno in corso fuori vista
│   ├── useFlash.ts         # Messaggio a tempo ("Salvato")
│   ├── useTheme.ts         # Tema con preferenza OS, hydration-safe
│   └── useHydrated.ts      # true solo dopo l'idratazione
├── lib/
│   ├── tournament.ts       # Dominio: tipi, calendario, punteggi, classifica, colori
│   ├── tournament-store.ts # Stato unico del torneo + esito dei salvataggi
│   ├── tournament-storage.ts # Formato salvato: scrittura e lettura tollerante
│   ├── browser-storage.ts  # Accesso a localStorage
│   ├── open-rounds.ts      # Turni aperti: apertura, chiusura, turno in corso
│   ├── player-filter.ts    # Filtro per giocatore: ordine dei nomi, posto valido
│   ├── round-section.ts    # Id della sezione di un turno
│   ├── roster-draft.ts     # Bozza della rosa: rinomina o cambio di giocatori
│   ├── player-names.ts     # Lettura di un elenco di nomi incollato
│   ├── theme-store.ts      # Stato condiviso del tema (system/dark/light)
│   ├── sw-cache.ts         # Helper puri di coerenza cache per il Service Worker
│   └── *.test.ts           # Test Vitest accanto ai file (anche MatchesView.test.tsx)
├── sw.ts                   # Service Worker custom (Workbox)
├── pwa-register.ts         # Registrazione condizionale del SW
└── styles.css              # Tokens design system, neon arcade
```

---

## 🚀 Sviluppo locale

```bash
nvm use              # Node 26 da .nvmrc
npm ci
npm run dev          # http://localhost:5173
npm run build        # build di produzione (.output/)
npm run lint
npm run typecheck
npm test
npm run format
```

---

## 🎮 Come usare l'app

1. **Setup**: scegli i giocatori, almeno 2 (puoi rinominarli, aggiungerli, rimuoverli o incollare un elenco). Vedi anteprima turni/partite.
2. **Inizia torneo** → vai alla pagina `/tournament`.
3. **Tab Partite**: inserisci i punteggi (0–11) per ogni match. Il vincitore (e la classifica) si aggiorna istantaneamente. Oltre 12 giocatori è aperto solo il turno in corso: gli altri si aprono con un tocco, e il filtro mostra le partite di un giocatore solo.
4. **Tab Classifica**: tabella compatta + griglia 2-colonne con card colorate per giocatore, barra percentuale vittorie, medaglia per le prime tre posizioni.
5. **Tab Giocatori**: rinomina i partecipanti senza perdere i punteggi. Togliere o aggiungere qualcuno cambia la rosa e azzera il torneo, dopo una conferma.
6. **Azzera punteggi** (tab Giocatori): cancella i punteggi, rosa e calendario restano gli stessi.
7. **Nuovo torneo** (tab Giocatori): torna al setup e cancella lo stato salvato.

---

## 🎨 Sistema temi

Token `oklch` in `src/styles.css`. Stati gestiti:

- `system` (default): segue `prefers-color-scheme`.
- `dark`: dark arcade neon (default storico).
- `light`: light arcade — mantiene i colori vividi neon.

La preferenza è salvata in `localStorage` come `pp-theme`. Non c'è uno script anti-FOUC: il markup SSR parte con `<html class="dark">` e il tema salvato si applica subito dopo l'idratazione, quindi con il tema chiaro c'è un breve passaggio dal tema scuro.

---

## 📜 Documentazione aggiuntiva

- [`CHANGELOG.md`](./CHANGELOG.md) — storico delle modifiche.
- [`docs/architecture.md`](./docs/architecture.md) — panoramica tecnica (routing, stato, persistenza, temi).
- [`docs/tournament-logic.md`](./docs/tournament-logic.md) — algoritmo Berger e classifica.
- [`docs/piano-migrazione-vercel.md`](./docs/piano-migrazione-vercel.md) — migrazione da Lovable a Vercel e tech refresh.
- [`docs/piano-giocatori-illimitati.md`](./docs/piano-giocatori-illimitati.md) — piano, audit e prove del ramo giocatori senza limite.
- [`AGENTS.md`](./AGENTS.md) — regole di lavoro per gli agenti (importato da `CLAUDE.md` e `GEMINI.md`).

---

## 📄 Licenza

Progetto privato, nato con [Lovable](https://lovable.dev) e ora gestito direttamente su Vercel.
