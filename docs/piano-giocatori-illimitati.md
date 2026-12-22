# Piano — Giocatori senza limite, correzioni e audit

Stato al 2026-12-22. Branch di lavoro: `wip-giocatori-illimitati`, partito da `develop`. La F1 è chiusa; ciò che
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
| F2   | Turni richiudibili, filtro per giocatore e prestazioni con 12, 40, 100 e 200 giocatori                                                                                | ⬜                               |
| F3   | Dipendenze: chiudere i 6 avvisi di `npm audit`                                                                                                                        | ⬜                               |
| F4   | Audit: verificare le relazioni già pronte, completare le aree mancanti, correggere                                                                                    | ⏳ sicurezza, molti-giocatori    |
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

Il contrasto nel tema chiaro (rilievo 2 di `molti-giocatori`) si verifica e si corregge qui, non nella F2 (scelta
di Matteo, 2026-12-22). Da guardare qui anche:

- testi del difetto 10: `DefaultErrorComponent` in inglese e il commento su Cloudflare in `src/sw.ts`;
- a 390 px i nomi si troncano quando c'è la palla da assegnare («Gioc…»: con molti nomi simili non si distinguono) e
  la terza tab esce dal bordo destro;
- la classe `animate-fade-in` della pallina non esiste negli stili, quindi l'animazione non parte;
- `renamePlayers` con nomi identici restituisce uno stato nuovo, contro quanto dice il commento sopra le modifiche al
  torneo; oggi l'interfaccia non ci arriva.

## F5 — PWA e header: punti da verificare

- I documenti promettono l'avviso con pulsante «Aggiorna»: `registerType: "prompt"` e niente
  `skipWaiting()` in `install`. Rischio: mentre il nuovo Service Worker aspetta, `NetworkFirst` può mettere in
  cache HTML nuovo con il precache vecchio e rompere l'offline. Provare con due build consecutive e con il
  passaggio dal Service Worker oggi in produzione.
- Header (`nosniff`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors`) in un punto valido sia in
  locale sia nell'output Vercel. CSP degli script solo se regge idratazione e pagina offline.
- Il README cita l'avviso «Nuova versione» e le preview Vercel, che `vercel.json` spegne: allinearlo qui.

## Prima di unire a `develop`

Cancellare `bozza/` e controllare che README, `AGENTS.md`, `docs/` e `CHANGELOG.md` descrivano il risultato finale.
