# Piano — Giocatori senza limite, correzioni e audit

Stato al 2026-12-23. Branch di lavoro: `wip-giocatori-illimitati`, partito da `develop`. F1, F2 e F3 sono chiuse; ciò che
resta in `bozza/` è materiale delle fasi successive, da cancellare prima di unire a `develop`.

## Richiesta e decisioni di Matteo (2026-12-21)

Audit e controllo delle vulnerabilità, migliorie, nessun limite al numero di giocatori. Già deciso:

- **Turni richiudibili**: aperto solo il turno in corso, gli altri con un tocco. Fino a 12 giocatori
  resta tutto aperto come oggi.
- **Aggiunte scelte**: incolla elenco di nomi, pulsante «Azzera punteggi», minimo 2 giocatori.
- **Non scelto**: backup su file.

## Fasi (una per sessione)

| Fase | Contenuto                                                                                                                                                             | Stato                            |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| F1   | Logica, salvataggio e rosa: portare in `src/` le bozze di `lib`, hook, editor, incolla elenco, tab Giocatori; adattare setup e pagina torneo; via il limite, minimo 2 | ✅ 2026-12-22, vedi «F1 — Prove» |
| F2   | Turni richiudibili, filtro per giocatore e prestazioni con 12, 40, 100 e 200 giocatori                                                                                | ✅ 2026-12-23, vedi «F2 — Prove» |
| F3   | Dipendenze: chiudere i 6 avvisi di `npm audit`, Nitro 3.0.261211-rc, il resto all'ultima versione compatibile                                                         | ✅ 2026-12-23, vedi «F3 — Prove» |
| F4a  | Audit: verificare le relazioni in `bozza/audit/` (`sicurezza`, `molti-giocatori`) e completare le aree mancanti (`pwa-offline`, `interfaccia`), senza toccare codice  | ⏳ sicurezza, molti-giocatori    |
| F4b  | Correzioni dei rilievi confermati dalla F4a e dei punti UI/testi già raccolti, con verifica nel browser                                                               | ⬜                               |
| F5   | PWA (avviso di aggiornamento, offline) e header di sicurezza                                                                                                          | ⬜                               |

## Difetti trovati

Riprodotti (R) o letti nel codice e ancora da riprodurre (L). I primi sei sono **corretti nella F1**; del 10 restano
`DefaultErrorComponent` e `src/sw.ts` (F4).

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

**Formato di salvataggio, deciso il 2026-12-22** (rilievo 3 di `bozza/audit/molti-giocatori.md`, confermato
eseguendo la logica di oggi sui formati possibili, 12 giocatori e 3 partite giocate):

| Formato salvato                                    | Contatore | Punteggi visibili | Un punteggio nuovo resta |
| -------------------------------------------------- | --------- | ----------------- | ------------------------ |
| Bozza: id di posizione, solo partite con dati      | 3/3       | 0 su 3            | no                       |
| Id con i nomi, solo partite con dati               | 3/3       | 3 su 3            | no                       |
| Id con i nomi, tutte le partite (scelto fino a 12) | 3/66      | 3 su 3            | sì                       |

Il formato si corregge **solo in scrittura**: in memoria restano gli id di posizione e le sole partite con
dati. `encodeTournament` salva sempre l'id di oggi, `r{turno}-{a}__{b}` con i nomi aggiornati, e fino a 12
giocatori (il massimo creabile oggi) salva tutte le partite. Così, se si torna alla versione precedente su
Vercel, un torneo in corso si vede e si continua. La lettura va già per coppia di giocatori e non cambia.

Limite accettato: un torneo con più di 12 giocatori, aperto dalla versione precedente, mostra i punteggi già
inseriti ma un contatore sbagliato, e scarta quelli nuovi. I dati salvati non si perdono. Salvare tutte le
partite costerebbe circa 70 KiB a ogni cifra con 40 giocatori.

## F1 — Prove (2026-12-22)

- **Cancelli** sull'albero finale: lint 0 errori e 0 avvisi, typecheck pulito, 127 test verdi su 127, build riuscita
  con 13 voci nel precache.
- **Browser**, build di produzione a 390 px:
  - rinomina a torneo in corso: punteggi e palla restano, nessuna conferma, anche dopo la ricarica; nel salvataggio
    15 partite con gli id nel formato precedente e i nomi nuovi;
  - tolto un giocatore e aggiunto un altro: vale come cambio di rosa, con conferma (provati il no e il sì), e la bozza
    riparte dall'ordine nuovo;
  - 42 righe incollate: numerazione tolta, doppione saltato, nome lungo accorciato e segnalato; con 40 giocatori 39
    turni, 780 partite e 40 colori distinti, visibili anche dal 13° in su;
  - «Azzera Punteggi»: conferma, stesso calendario, disabilitato quando non c'è nulla da azzerare;
  - salvataggio fallito: avviso al posto di «Salvato», il punteggio resta; l'avviso sparisce al primo salvataggio
    riuscito o quando un'altra scheda aggiorna il torneo;
  - un torneo creato con la versione precedente si apre uguale; uno danneggiato dalla vecchia rinomina mostra tutti i
    punteggi e ne accetta di nuovi; dati illeggibili portano al setup;
  - 2 giocatori: una partita, 100% e banner Campione.
- **Service Worker**: `/sw.js` risponde 200 ed è identico a quello della build; attivo, nessuno in attesa; gli asset
  caricati sono quelli nuovi anche con un precache del 21 dicembre già presente. A server spento `/` e `/tournament`
  si aprono con il torneo.
- **Ritorno alla versione precedente**, provato con la sua logica: a 12 giocatori contatore 3/66, 3 punteggi visibili
  su 3, un punteggio nuovo resta, anche dopo una rinomina.

## F2 — Turni richiudibili: decisioni

Metodo: savvy flow, un worker per volta. Valgono solo **oltre 12 giocatori**; fino a 12 la tab Partite resta
identica a oggi.

Scelte di Matteo (2026-12-22):

- Completato un turno si apre il successivo, ma la pagina **non si sposta da sola**: un pulsante «Vai al turno
  in corso» porta lì.
- Il pulsante è **fisso in basso**, sospeso sopra la pagina, e si vede solo quando il turno in corso è fuori vista.
- **Filtro per giocatore** nella tab Partite, solo oltre 12 giocatori: mostra le sue partite in ordine di turno.
  Serve perché la ricerca del browser non vede i turni chiusi.

Scelte tecniche:

- Un turno aperto non si richiude da solo: digitando «1» per scrivere «10» la partita risulta conclusa
  per un attimo, e il turno non deve chiudersi sotto le dita. L'apertura è stato esplicito, mai ricavata da
  «turno completo».
- Nel DOM solo le righe dei turni aperti; righe memoizzate con azioni stabili (quelle di `useTournament` lo sono).
  `computeStandings` si calcola solo con la tab Classifica aperta.
- I turni aperti e il filtro stanno in `TournamentPage`, non in `MatchesView`: guardando la Classifica e
  tornando indietro non si perdono. Un cambio di rosa li azzera, una rinomina no: il filtro ricorda il posto in
  rosa, non il nome.
- Filtro: `<select>` nativo, «Tutti i giocatori» e poi i nomi in ordine alfabetico, 16 px su mobile. Con il filtro
  attivo l'elenco è piatto, ogni partita porta il numero del suo turno, e il pulsante in basso non c'è. Le righe
  restano in ordine di turno anche quando una partita si conclude, o si sposterebbero mentre si scrive.
- Il pulsante rispetta `safe-bottom` e non deve coprire né l'ultima riga né «Salvato». Lo scorrimento usa
  `scrollIntoView` con `scroll-margin-top` pari all'intestazione fissa, che cresce se c'è l'avviso di salvataggio
  fallito; con `prefers-reduced-motion` niente animazione.
- `bozza/src/components/tournament/MatchesView.tsx` è **incompleta**: mancano `ServeBall`, `PlayerName`,
  `ScoreInput` (dal `MatchRow` attuale), filtro, pulsante e gli stili `round-header.is-toggle`, `round-chevron`,
  `round-tag`. Il suo stato dei turni aperti va spostato come detto sopra. Portata in `src/`, si toglie da `bozza/`.
- Prestazioni da misurare con la build di produzione a 390 px, con 12, 40, 100 e 200 giocatori: elementi nel DOM e
  tempo per cifra, da confrontare con le misure di partenza qui sopra.

Precisazioni decise durante la fase:

- «Azzera punteggi» lascia aperto solo il turno 1 e tiene il filtro.
- «Salvato» sale sopra il pulsante quando ci sono tutti e due.
- Con il filtro e una rosa dispari si legge anche il turno di riposo.
- Le parti del `MatchRow` stanno in `MatchRow.tsx`; la logica pura in `src/lib/open-rounds.ts` e `src/lib/player-filter.ts`.
- `vitest.config.ts` è nuovo: con `vite.config.ts` il plugin di Nitro impedisce ai test di importare React.

## F2 — Prove (2026-12-23)

- **Cancelli** sull'albero finale: lint 0 errori e 0 avvisi, typecheck pulito, 162 test verdi su 162, build riuscita con
  15 voci nel precache. Le due in più sono file in cui la build ora divide il JavaScript (`rolldown-runtime`,
  `useNavigate`).
- **Service Worker**: partendo da Service Worker e cache della F1, su `/` e su `/tournament` lo stato finale è quello
  giusto: file nuovi, un solo Service Worker attivo, nessuno in attesa, precache di 15 voci su 15 senza residui, `/sw.js`
  200 e identico a quello della build. Il primissimo caricamento dopo il cambio non si è potuto osservare: alla prima
  lettura la pagina risultava già ricaricata, probabilmente da sola (difetto 7). A server spento `/` e `/tournament` si
  aprono con il torneo.
- **12 giocatori**: l'HTML di `main` è identico a quello della F1 e così le posizioni di intestazione, turni e righe;
  niente filtro né pulsante.
- **13 e 40 giocatori**, 390 px:
  - turni aperti e chiusi con il tocco e da tastiera; «1» e poi «10» nell'ultima partita: il turno resta aperto, il
    campo tiene il fuoco, si apre il successivo e la pagina non si sposta di un pixel (a 40 giocatori il «10» è
    arrivato al campo in un colpo solo);
  - pulsante assente dentro il turno in corso, anche a metà di un turno da 20 partite; il titolo arriva 8 px sotto
    l'intestazione, anche con l'avviso di salvataggio fallito; ultima riga libera di 12-13 px, «Salvato» 8 px più su
    del pulsante. Se l'ultimo turno è corto la pagina finisce prima, ma si vede tutto;
  - filtro: ordine di turno, punteggi e palla da lì, rinomina seguita, cambio di rosa che azzera tutto;
  - turni aperti e filtro restano dopo la Classifica; dopo la ricarica è aperto solo il turno in corso;
  - nessuno scorrimento orizzontale a 360, 390 e 430 px; nessun errore in console.
- **Non provato**: Safari e iOS (niente simulatore, per scelta); l'impostazione reale di riduzione del movimento, solo
  simulata; il tempo fino al disegno sullo schermo, perché il browser integrato rallentava i fotogrammi. Una volta, a 40
  giocatori e da tastiera, lo scorrimento del pulsante è partito in ritardo: due ripetizioni sono andate bene e la causa
  sembra lo stesso rallentamento, ma non è verificata.

Misure prima (F1) e dopo (F2): stesso script, stesso torneo giocato a metà, build di produzione, Mac, 390 px. Tempo
dall'inserimento della cifra alla fine del layout, mediana e massimo di 24 cifre.

| Giocatori | Elementi        | Per cifra (ms)          | Classifica → Partite (ms) | Con il filtro: elementi, ms per cifra |
| --------- | --------------- | ----------------------- | ------------------------- | ------------------------------------- |
| 12        | 939 → 941       | 1,4 / 2,2 → 1,2 / 1,4   | 7,2 → 7,3                 | –                                     |
| 40        | 9.997 → 700     | 6,6 / 7,5 → 1,3 / 1,5   | 50,6 → 5,7                | 637, 1,3                              |
| 100       | 62.407 → 1.660  | 35,8 / 55,7 → 2,6 / 3,1 | 298 → 10,6                | 1.507, 2,7                            |
| 200       | 249.757 → 3.260 | 161 / 189 → 6,8 / 10,6  | 1.160 → 18,0              | 2.957, 7,0                            |

A 12 giocatori i 2 elementi in più sono i `modulepreload` dei due file nuovi, nell'intestazione della pagina. I 64 ms per
cifra delle misure di partenza a 100 giocatori non si sono ripetuti: con questo metodo la F1 ne fa 36. Aprire un turno
costa 2,6 ms a 40 giocatori e 10,8 a 200.

## F3 — Dipendenze: decisioni

Metodo: savvy flow, un worker per volta. Controllo rifatto il 2026-12-23: gli avvisi di `npm audit` sono ancora 6, uno
critico (`cross-spawn`) e 5 moderati (`terser`, `minimatch`, `glob` e, di riflesso, `workbox-build` e `vite-plugin-pwa`).

Scelta di Matteo (2026-12-23): `nitro` passa da `3.0.261103-rc` a `3.0.261211-rc`, sempre a versione esatta. Non
chiude avvisi, ma porta 74 correzioni e cambia il motore del server (H3 2.1, srvx 1.0.10): servono prove in più, qui sotto.

Scelte tecniche:

- **Solo versioni con almeno 3 giorni**, da ricontrollare alla data della sessione. Per non prendere per sbaglio una
  transitiva appena uscita si può usare `npm install --before=<data>`. Mai `npm audit fix --force`: riporterebbe
  indietro `workbox-build` e `vite-plugin-pwa`.
- `cross-spawn` e `terser` si chiudono con `npm audit fix`, senza `overrides`: le versioni corrette rientrano già negli
  intervalli richiesti.
- `glob`: `workbox-build` 7.4.1, l'ultima, chiede `^11.0.1`. Serve un `overrides` limitato a `workbox-build` con
  `glob` `^14.0.9`. La 13.0.7 chiude l'avviso di `glob` ma chiede `minimatch` `^10.2.2`, che è nell'elenco dei vulnerabili;
  la 15 è un salto in più senza vantaggi. `workbox-build` usa solo `globSync` con `cwd`, `follow` e `ignore`.
- `minimatch`: serve almeno la 11.0.10, sia per ESLint sia sotto `glob`.
- TypeScript resta a `~6.0`: anche typescript-eslint 8.77.0 chiede `<6.1.0`.
- Le altre dipendenze salgono all'ultima versione compatibile, come dice `AGENTS.md`.

Versioni al 2026-12-23 con almeno 3 giorni (fra parentesi quella più recente, ancora troppo nuova):

| Pacchetto                      | Oggi           | Obiettivo                 |
| ------------------------------ | -------------- | ------------------------- |
| `nitro`                        | 3.0.261103-rc  | 3.0.261211-rc (261221-rc) |
| `vite`                         | 8.3.8          | 8.4.4 (8.4.5)             |
| `@vitejs/plugin-react`         | 6.3.0          | 6.3.1 (6.4.0)             |
| `@tanstack/react-router`       | 1.170.46       | 1.171.0                   |
| `@tanstack/react-start`        | 1.169.7        | 1.170.1                   |
| `typescript-eslint`            | 8.73.0         | 8.76.0 (8.77.0)           |
| `eslint`                       | 10.15.0        | 10.17.0                   |
| `eslint-config-prettier`       | 10.1.8         | 10.2.0                    |
| `prettier`                     | 3.10.1         | 3.10.3                    |
| `globals`                      | 17.14.0        | 17.15.0 (17.15.1)         |
| `vitest`                       | 5.1.1          | 5.1.2                     |
| `@types/node`, `@types/react`  | 26.6.6, 19.3.0 | 26.6.12, 19.3.4           |
| `lucide-react`                 | 1.76.0         | 1.94.0 (1.96.0)           |
| `tailwind-merge`               | 3.7.0          | 3.7.3                     |
| `tw-animate-css`               | 1.4.0          | 1.5.0                     |
| `cross-spawn` (transitiva)     | 7.0.6          | 7.1.2                     |
| `terser` (transitiva)          | 5.51.2         | 5.51.4                    |
| `glob` (sotto `workbox-build`) | 11.1.0         | 14.0.9                    |
| `minimatch` (transitiva)       | 11.0.9, 10.2.6 | 11.0.19 (11.0.22)         |

Ordine: prima gli avvisi di sicurezza, poi `nitro` da solo, poi il resto, con i cancelli dopo ogni passo. Così, se
qualcosa si rompe, si sa quale aggiornamento è stato.

Prove richieste:

- `npm audit` a 0 avvisi, oppure ognuno di quelli rimasti spiegato; `npm ls` senza errori;
- build con il preset predefinito e con `NITRO_PRESET=vercel`: `sw.js` nella cartella servita e precache completo in
  tutte e due (al 2026-12-23 sono 15 voci, 9 delle quali in `assets/`; il numero può cambiare con la divisione dei file);
- browser a 390 px sulla build di produzione: `/sw.js` 200, passaggio dal Service Worker della F2, reload offline di
  `/` e `/tournament`, un giro rapido delle tre tab con 12 e 40 giocatori, console senza errori;
- se `lucide-react` o `tw-animate-css` cambiano l'aspetto di qualcosa, si vede qui.

Come provare il passaggio dal Service Worker della F2: prima di toccare le dipendenze, rifare la build e copiare `.output`
fuori dal repository. Il browser integrato accetta i Service Worker solo dai server che avvia lui (`preview_start`,
`prod-local`): si mette in `.output` la copia della F2, si apre l'app, si ferma il server, si rimette la build nuova e si riparte.
`preview_start` apre `/` da solo: il primo caricamento va letto subito in quella scheda.

Da guardare già che ci si è: se con il nuovo Nitro i test importano React anche con `vite.config.ts`, `vitest.config.ts` non
serve più; e l'avviso su `inlineDynamicImports` durante la build.

## F3 — Prove (2026-12-23)

- **Versioni finali installate** (tutte pubblicate da almeno 3 giorni al 2026-12-23, verificate con `npm view <pacchetto> time` e installate con `--before=2026-12-20T10:00:00Z`):
  - `nitro` `3.0.261211-rc` (esatta; porta `h3@2.1.2` e `srvx@1.0.11`), `vite` `8.4.4`, `@vitejs/plugin-react` `6.3.1`, `@tanstack/react-router` `1.171.0`, `@tanstack/react-start` `1.170.1`, `typescript-eslint` `8.76.0`, `eslint` `10.17.0`, `eslint-config-prettier` `10.2.0`, `prettier` `3.10.3`, `globals` `17.15.0`, `vitest` `5.1.2`, `@types/node` `26.6.12`, `@types/react` `19.3.4`, `lucide-react` `1.94.0`, `tailwind-merge` `3.7.3`, `tw-animate-css` `1.5.0`; `typescript` resta a `6.0.3` (`~6.0.3`).
  - Sicurezza: `cross-spawn` `7.1.2`, `terser` `5.51.4`, `overrides` limitato a `workbox-build` con `glob` `^14.0.9` (installata `14.0.9`), `minimatch` `11.0.19` ovunque fosse nell'intervallo vulnerabile (`5.1.9` intatta sotto `filelist@1.0.6`).
- **Audit e dipendenze**: `npm audit` → **0 vulnerabilità** (exit 0); `npm ls` → exit 0, nessun errore.
- **`vitest.config.ts` e `inlineDynamicImports`**:
  - Con Nitro `3.0.261211-rc` e Vite `8.4.4`, tutti i 162 test in 8 file (incluso `MatchesView.test.tsx`) passano anche con `vite.config.ts`: rimosso `vitest.config.ts` e tolto da `tsconfig.json`.
  - L'avviso `inlineDynamicImports option is deprecated, please use codeSplitting: false instead` in build non dipende dalla nostra `vite.config.ts` (Nitro `3.0.261211-rc` lo converte già in `_build/rolldown.mjs`), ma da `vite-plugin-pwa@2.0.0` (`dist/vite-build-BGK4YAIU.js:109`) durante la compilazione di `src/sw.ts`: lasciato senza workaround.
- **Cancelli** sull'albero finale (verdi dopo ogni passo 1, 2, 3 e 4):
  - `npm run lint`: exit 0, 0 errori, 0 avvisi;
  - `npm run typecheck`: exit 0;
  - `npm test`: exit 0, 8 file su 8, 162 test verdi su 162;
  - `NITRO_PRESET=vercel npm run build`: exit 0, `.vercel/output/static/sw.js` presente (27.064 byte), precache completo di **13 voci** (7 in `assets/`, 0 mancanti);
  - `npm run build` (predefinita, eseguita per ultima): exit 0, `.output/public/sw.js` presente (27.064 byte), precache completo di **13 voci** (7 in `assets/`, 813,66 KiB, 0 mancanti). Rispetto alle 15 voci della F2, Vite `8.4.4` accorpa i due chunk `rolldown-runtime` e `useNavigate`.
- **Browser** a 390×844 sulla build di produzione (`node .output/server/index.mjs`, `http://localhost:3000`):
  - **Passaggio dal Service Worker F2**: partendo da sessione F2 con torneo salvato senza cancellare nulla, su `/tournament` e su `/` tutti gli asset nuovi della F3 (`styles-DSIl7t7l.css`, `index-fNiRqdzs.js`, `tournament-CNou-ZOx.js`, `routes-BKj0QRDV.js`, `useTournament-BuIy0vQd.js`, `virtual_pwa-register-DPgTaYJu.js`) sono comparsi già al **1° caricamento** (nessun file F2, nessun doppio reload); `/sw.js` risponde HTTP 200 (27.064 byte, identico a `.output/public/sw.js`) con tutti gli hash F3 e nessun hash F2.
  - **Offline a server spento**: con il server spento e torneo salvato, sia `/tournament` sia `/` si aprono offline (HTTP 200, `/` reindirizza client-side a `/tournament`) con torneo intatto e asset F3, 0 errori.
  - **12 giocatori**: tutti gli 11 turni aperti (66 partite nel DOM), nessun filtro per giocatore, nessun pulsante «Vai al turno in corso».
  - **40 giocatori**: solo turno 1 aperto all'avvio; apertura/chiusura manuale del turno 2; inseriti punteggi e digitati `"1"` poi `"0"` (`"10"`) nell'ultima partita del turno 1 (il turno resta aperto, il campo mantiene il fuoco, si apre il turno 2 senza spostare la pagina); filtro per giocatore con elenco piatto e tag di turno; pulsante «Vai al turno in corso» riapparso fuori vista e funzionante; rinomina `P01` → `P01-Mod` senza conferma e con punteggi intatti; passaggio a Classifica e ritorno a Partite con turni aperti preservati.
  - **Confronto visivo e console**: schermate F3 a 390 px identiche alla F2 nei due temi (scuro e chiaro), comprese le icone di `lucide-react`; **0 errori in console** in tutte le prove.
- **Non provato / limiti**:
  - il browser integrato (`webview_browser`) non espone `page.evaluate`, quindi lo stato interno di `navigator.serviceWorker.getRegistrations()` (conteggio `active`/`waiting`) e `caches.keys()` non è stato letto via JS — verificati indirettamente tramite `/sw.js` 200, asset F3 al 1° caricamento e apertura offline di `/` e `/tournament` a server spento;
  - nel Passo 0 la schermata F2 di `/` in tema chiaro era uscita a larghezza desktop (1309 px), quindi il confronto 1:1 a 390 px copre `/` in tema scuro e `/tournament` (Partite e Classifica) in entrambi i temi;
  - Safari e iOS (niente simulatore, per scelta).

## F4a / F4b — Audit: decisioni

Scelte di Matteo (2026-12-23):

- **Divisione in due sessioni**:
  - **F4a** (solo verifica e audit, senza modificare codice applicativo): verificare ogni rilievo delle relazioni già pronte in `bozza/audit/` e completare le due aree mancanti (`pwa-offline`, `interfaccia`), producendo l'elenco definitivo dei rilievi confermati per la F4b.
  - **F4b** (correzioni e verifica nel browser): correggere i rilievi confermati dalla F4a e i punti UI/testi già raccolti sotto, con cancelli verdi e prove nel browser (360, 390, 430 px nei due temi).
- **Cambio rosa a torneo iniziato** (domanda aperta in `bozza/audit/molti-giocatori.md`): **resta come oggi** — aggiungere o togliere un giocatore azzera il torneo dopo conferma (non si conservano i punteggi cambiando i numeri di turno).

Relazioni già pronte in `bozza/audit/` (**da verificare prima di correggere**):

- `bozza/audit/sicurezza.md`: nessun difetto nuovo segnalato; ricetta header statici e CSP resta assegnata alla F5. Da verificare in F4a solo il punto fuori area su `og:image` e `twitter:image` relativi in `src/routes/__root.tsx`.
- `bozza/audit/molti-giocatori.md`: 7 rilievi (3 di gravità alta). I rilievi 1, 3, 4, 5, 6 e 7 sono già stati affrontati in F1 e F2 e vanno solo confermati chiusi sul codice attuale; il rilievo 2 (contrasto nel tema chiaro) è confermato per la F4b (scelta di Matteo, 2026-12-22).

Aree senza relazione da analizzare in F4a:

- **`pwa-offline`**: ciclo di vita del Service Worker, strategie cache, prefetch shell SSR, fallback offline, `OfflineBadge`, `UpdatePrompt` (coordinando con quanto resta in F5).
- **`interfaccia`**: layout mobile (360–430 px), accessibilità, contrasto nei due temi, stati vuoti/errore, coerenza testi.

Punti già raccolti (da confermare in F4a e correggere in F4b):

- contrasto nel tema chiaro (rilievo 2 di `molti-giocatori.md`);
- testi del difetto 10: `DefaultErrorComponent` in inglese e il commento su Cloudflare in `src/sw.ts`;
- a 390 px i nomi si troncano quando c'è la palla da assegnare («Gioc…»: con molti nomi simili non si distinguono) e
  la terza tab esce dal bordo destro;
- a 360 px l'intestazione dei turni richiudibili va su due righe dal turno 10 in poi: si legge, ma le altezze sono diverse;
- oltre 12 giocatori, in fondo alla pagina e con il pulsante visibile, «Salvato» copre per un attimo i 16 px bassi dei
  campi dell'ultima riga; il tocco passa comunque;
- la classe `animate-fade-in` della pallina non esiste negli stili, quindi l'animazione non parte;
- `renamePlayers` con nomi identici restituisce uno stato nuovo, contro quanto dice il commento sopra le modifiche al
  torneo; oggi l'interfaccia non ci arriva.

## F5 — PWA e header: punti da verificare

- I documenti promettono l'avviso con pulsante «Aggiorna»: `registerType: "prompt"` e niente
  `skipWaiting()` in `install`. Rischio: mentre il nuovo Service Worker aspetta, `NetworkFirst` può mettere in
  cache HTML nuovo con il precache vecchio e rompere l'offline. Provare con due build consecutive e con il
  passaggio dal Service Worker oggi in produzione.
- L'avviso «Nuova versione» sta in basso, nello stesso punto del pulsante «Vai al turno in corso» e di «Salvato»: quando
  comincerà a comparire vanno impilati.
- Nella cache degli asset caricati (`assets-v3`) restano i file della versione precedente fino alla scadenza; il precache
  invece si pulisce.
- Header (`nosniff`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors`) in un punto valido sia in
  locale sia nell'output Vercel. CSP degli script solo se regge idratazione e pagina offline.
- Il README cita l'avviso «Nuova versione» e le preview Vercel, che `vercel.json` spegne: allinearlo qui.

## Prima di unire a `develop`

Cancellare `bozza/` e controllare che README, `AGENTS.md`, `docs/` e `CHANGELOG.md` descrivano il risultato finale.
