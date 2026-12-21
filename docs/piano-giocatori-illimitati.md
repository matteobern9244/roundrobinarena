# Piano — Giocatori senza limite, correzioni e audit

Stato al 2026-12-21. Branch di lavoro: `wip-giocatori-illimitati`, partito da `develop`. Il codice
in `src/` non è ancora stato toccato: le bozze sono in `bozza/`, cartella provvisoria da cancellare
prima di unire a `develop`.

## Richiesta e decisioni di Matteo (2026-12-21)

Audit e controllo delle vulnerabilità, migliorie, nessun limite al numero di giocatori. Già deciso:

- **Turni richiudibili**: aperto solo il turno in corso, gli altri con un tocco. Fino a 12 giocatori
  resta tutto aperto come oggi.
- **Aggiunte scelte**: incolla elenco di nomi, pulsante «Azzera punteggi», minimo 2 giocatori.
- **Non scelto**: backup su file.

## Fasi (una per sessione)

| Fase | Contenuto                                                                                                                                                             | Stato                         |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| F1   | Logica, salvataggio e rosa: portare in `src/` le bozze di `lib`, hook, editor, incolla elenco, tab Giocatori; adattare setup e pagina torneo; via il limite, minimo 2 | ⬜                            |
| F2   | Turni richiudibili e prestazioni con 12, 40, 100 e 200 giocatori                                                                                                      | ⬜                            |
| F3   | Dipendenze: chiudere i 6 avvisi di `npm audit`                                                                                                                        | ⬜                            |
| F4   | Audit: verificare le relazioni già pronte, completare le aree mancanti, correggere                                                                                    | ⏳ sicurezza, molti-giocatori |
| F5   | PWA (avviso di aggiornamento, offline) e header di sicurezza                                                                                                          | ⬜                            |

## Difetti trovati

Riprodotti (R) o letti nel codice e ancora da riprodurre (L):

1. **R** Rinomina a torneo in corso: gli id delle partite contengono i nomi (`tournament.ts:126`), la
   rinomina non li aggiorna. I punteggi spariscono dalla tab Partite, quelli nuovi vengono scartati e
   compare «Salvato». I dati restano nel dispositivo e si recuperano.
2. **R** Togliere un giocatore e aggiungerne un altro vale come rinomina (`TournamentPage.tsx:532`): i
   risultati passano ad altre persone.
3. **L** Dopo un cambio di rosa la bozza resta nell'ordine vecchio: un secondo «Salva» permuta i nomi.
4. **R** I nomi `__BYE__` e `__proto__` fanno sparire partite o righe di classifica; `__` nei nomi può
   dare id duplicati.
5. **L** `writeStorage` ignora gli errori e «Salvato» appare lo stesso. Il formato attuale supera i
   5 MiB intorno a 260 giocatori (misurato). Setup e torneo hanno stati separati: se il salvataggio
   fallisce si torna al setup.
6. **L** `readStorage` non controlla la forma dei dati: uno stato malformato blocca l'app a ogni avvio.
7. **R** Con `registerType: "autoUpdate"` il plugin non chiama mai `onNeedRefresh`: l'avviso «Nuova
   versione» non può comparire e la pagina si ricarica da sola.
8. **R** In produzione l'unico header di sicurezza è HSTS.
9. **R** `npm audit`: 1 critica (cross-spawn, solo Windows, solo sviluppo) e 5 moderate. Nessun segreto
   trovato nella storia git con la ricerca dei formati più comuni.
10. Testi: `DefaultErrorComponent` in inglese; il README promette «Reset partite» che non ha un
    pulsante; `docs/tournament-logic.md` dice 8 colori; `src/sw.ts` cita ancora Cloudflare.

Misure di partenza (build di produzione, Mac, 390 px): 40 giocatori 10.357 elementi e 10 ms per
cifra; 100 giocatori 64.806 elementi e 64 ms, con picchi di 158.

## F1 — Logica, salvataggio e rosa: decisioni

- Id delle partite per posizione (`r2-m1`), mai con i nomi. Il test che fissava il vecchio formato cambia
  per questo motivo. Turni, lati e riposi sono identici a quelli di oggi (confrontati da 0 a 121 giocatori).
- `matches` contiene solo le partite con dati (punteggi o servizio); il resto si ricava dal calendario.
  Chiave `pp-tournament-v1` e forma `{ players, matches }` invariate.
- La lettura ricollega le partite tramite la coppia di giocatori: recupera i tornei di oggi e quelli
  danneggiati dalla rinomina. Provata su due tornei creati con la build di produzione.
- Uno store unico letto con `useSyncExternalStore`: salvataggio fallito visibile, schede allineate.
- Ogni riga della rosa ha un id proprio: distingue la rinomina dal cambio di rosa.

Bozze pronte, con 119 test verdi: `bozza/src/lib/`. Scritte ma **mai provate nel browser**:
`bozza/src/hooks/`, `PlayersEditor`, `PasteNames`, `tournament/PlayersTab`.

Da fare: `SetupPage` con `draftFrom` e `scheduleSize`; `TournamentPage` con la nuova API dell'hook, avviso
`role="alert"` se `saveFailed`, `useFlash(saves, 1400)`, percentuale arrotondata per difetto,
`PlayersTab` con `key` legata alla rosa; redirect con `replace: true`; stili `roster-btn`, `roster-dot`,
`danger-btn` e textarea a 16 px su mobile.

**Da decidere prima di scrivere codice:** il rilievo 3 di `bozza/audit/molti-giocatori.md`. Se si tornasse alla
versione di oggi, questa non mostrerebbe bene i tornei salvati nel formato nuovo: valutare se correggere il
formato o accettarlo.

## F2 — Turni richiudibili: decisioni

- Un turno aperto non si richiude da solo: digitando «1» per scrivere «10» la partita risulta conclusa
  per un attimo, e il turno non deve chiudersi sotto le dita.
- Nel DOM solo le righe dei turni aperti; righe memoizzate con azioni stabili.
- `bozza/src/components/tournament/MatchesView.tsx` è **incompleta**: mancano `ServeBall`, `PlayerName`,
  `ScoreInput` (dal `MatchRow` attuale), lo scorrimento al turno in corso e gli stili
  `round-header.is-toggle`, `round-chevron`, `round-tag`.

## F3 — Dipendenze: decisioni

`npm audit fix` senza `--force`; `overrides` per `glob` dentro `workbox-build` (chiede `^11`, serve almeno la
14), poi controllare che il precache abbia ancora circa 13 voci. `nitro` resta alla versione esatta e
TypeScript a `~6.0` (typescript-eslint 8.77 chiede ancora `<6.1`). Solo versioni con almeno 3 giorni; al
2026-12-21: vite 8.4.4, typescript-eslint 8.76.0, minimatch 11.0.18, glob 14.0.9, cross-spawn 7.1.2,
terser 5.51.4, react-router 1.171.0, react-start 1.170.1.

## F4 — Audit

Relazioni consegnate: sicurezza, molti-giocatori, in `bozza/audit/`. **Non ancora verificate**: ogni rilievo va smentito o
confermato prima di correggerlo. Sicurezza: nessun difetto nuovo, con la
ricetta provata per gli header in `routeRules`. Molti giocatori: 7 rilievi, 3 di gravità alta. Aree senza relazione: pwa-offline, interfaccia.

## F5 — PWA e header: punti da verificare

- I documenti promettono l'avviso con pulsante «Aggiorna»: `registerType: "prompt"` e niente
  `skipWaiting()` in `install`. Rischio: mentre il nuovo Service Worker aspetta, `NetworkFirst` può mettere in
  cache HTML nuovo con il precache vecchio e rompere l'offline. Provare con due build consecutive e con il
  passaggio dal Service Worker oggi in produzione.
- Header (`nosniff`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors`) in un punto valido sia in
  locale sia nell'output Vercel. CSP degli script solo se regge idratazione e pagina offline.

## Prima di unire a `develop`

Cancellare `bozza/`; aggiornare README, `AGENTS.md` («da 3 a 12»), meta description in `__root.tsx`,
`docs/architecture.md`, `docs/tournament-logic.md` e `CHANGELOG.md`.
