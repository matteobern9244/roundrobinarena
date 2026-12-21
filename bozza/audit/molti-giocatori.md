# Audit molti-giocatori (non verificato)

## 1. [alta] Ogni tasto ridisegna tutte le partite, e tutte stanno nel DOM: oltre circa 100 giocatori la digitazione va in ritardo

- File: `src/components/tournament/TournamentPage.tsx`:46
- Prova: Le righe 46-48 rifanno turni e classifica a ogni render, la riga 52 ricrea handleScoreChange, le righe 202-239 montano ogni MatchRow senza memo.
  Misura sul componente REALE (react-dom di produzione in Node, DOM minimo senza stile, layout e paint, Mac M4, metà partite giocate):
- N=12: 893 elementi, 0,4 ms per tasto
- N=40: 9.944 elementi, 4,5 ms
- N=60: 22.409 elementi, 12,3 ms
- N=100: 62.339 elementi, 38,9 ms
- N=150: 140.376 elementi, 84,5 ms
- N=200: 249.664 elementi, 169,8 ms
  Il timer di savedFlash provoca un secondo ridisegno completo 1,4 s dopo, con lo stesso costo (39,2 ms a N=100).
  Le funzioni di dominio pesano poco: 2,8 ms su 38,9 a N=100. Ottimizzare solo colorFor o rebuildLiveRounds non basta.
- Scenario: Torneo da 150 giocatori su un telefono medio. Con il fattore CPU 4-6 (stima, non misura) ogni cifra costa 340-510 ms di solo JavaScript, più un secondo blocco uguale 1,4 s dopo, mentre si scrive la partita successiva. Ogni ritorno alla scheda Partite rimonta tutto. A 40 giocatori il tasto regge, ma l'elenco è lungo circa 71 schermate.
- Correzione proposta: 1) Righe nel DOM solo per i turni aperti: RoundSection = React.memo con useMemo(() => open ? roundAt(players, round) : null, [open, players, round]).

2. MatchRow = React.memo, con i colori c1/c2 passati come stringhe al posto di players.
3. onScoreChange stabile: spostare handleScoreChange nell'hook con useCallback e setState funzionale.
4. Risultati in memoria per turno, Record<number, Record<string, Match>>, copiando solo il turno toccato.
5. computeStandings solo quando tab === "standings".
   Il prototipo con la MatchRow reale dà, a N=100, 1.047 elementi e 0,06 ms per tasto, con 1 sola riga ridisegnata; a N=1000, 10.497 elementi e 0,6 ms.
   roundAt e matchOfPair sono pronte e verificate in [percorso locale]

## 2. [alta] Tema chiaro: punteggio e nome del vincitore quasi invisibili, nomi in classifica poco leggibili

- File: `src/components/tournament/TournamentPage.tsx`:269
- Prova: inputStyle mette color: <colore giocatore> sul campo del vincitore, che ha sfondo --surface-2. Lo stesso colore è usato come testo alle righe 227, 312, 346, 372, 413, 469 e 489.
  Contrasto WCAG calcolato nel tema chiaro (minimo richiesto 4,5):
- cifre del vincitore: #00ffff 1,02; #7fff00 1,06; #39ff14 1,10; #ffd700 1,14; #85d8ff 1,29; #00d9ff 1,38; #ffb085 1,45; gli altri cinque fra 2,2 e 2,9
- nomi in classifica su scheda bianca: da 1,25 a 3,51, tutti e 12 sotto 4,5
  Nel tema scuro il minimo è 5,26. Il valore predefinito è "system", quindi riguarda ogni telefono in modalità chiara.
- Scenario: Telefono in tema chiaro, si chiude una partita 11-7 vinta dal giocatore con il colore #00ffff: l'11 e il nome del vincitore spariscono sullo sfondo, mentre il punteggio di chi ha perso resta leggibile. In Classifica i nomi gialli, verdi e ciano non si leggono.
- Correzione proposta: Nessun colore unico raggiunge 4,5 in entrambi i temi: serve luminanza <= 0,183 sul bianco e >= 0,193 sulla scheda scura. Si scurisce quindi solo l'inchiostro nel tema chiaro, senza toccare i 12 colori.
  In styles.css: :root { --ink-keep: 55%; } .dark { --ink-keep: 100%; } @utility player-ink { color: color-mix(in oklab, var(--player-color) var(--ink-keep), black); }
  Nei componenti: className con player-ink e style={{ "--player-color": color } as React.CSSProperties} al posto di style={{ color }}. Pallini, bordi e aloni tengono il colore pieno.
  Con 55% il minimo diventa 5,8 sulla scheda e 4,72 nel campo punteggio. color-mix è già usato in styles.css. Da guardare nel browser nei due temi.

## 3. [alta] Vincolo sul nuovo formato: se si salvano solo le partite con dati, la versione oggi in produzione scarta i punteggi nuovi

- File: `src/hooks/useTournament.ts`:106
- Prova: updateMatch fa prev.matches.map(...): sostituisce una partita presente, non aggiunge mai quella mancante. src è identico al riferimento locale origin/main.
  Ho aperto il componente di oggi con il formato ridotto (12 giocatori, 66 partite):
- 0 giocate: contatore 0/0 · 0%
- 3 giocate: 3/3 · 100% e banner Campione in Classifica
- 30 giocate: 30/30 · 100% e banner Campione
  In tutti i casi, digitando 7 in una partita nuova il campo resta vuoto, la palla non si assegna e compare lo stesso Salvato. Con le 66 partite scritte per intero: 3/66 · 5% e il 7 entra.
  Seconda prova: cambiando la forma dell'id (r1-0-5) la versione di oggi mostra 0 campi compilati su 68.
- Scenario: Si pubblica il nuovo formato, poi si torna indietro su Vercel. Chi ha un torneo in corso vede i risultati già inseriti e può correggerli, ma ogni punteggio nuovo sparisce mentre l'app dice Salvato. I dati salvati non vengono distrutti: tornano completi con la versione nuova.
- Correzione proposta: In scrittura: fino a 12 giocatori (il massimo creabile oggi) salvare tutte le partite come adesso, al massimo circa 9 KiB con nomi tipici; oltre 12 solo quelle con dati: score1 !== "" || score2 !== "" || !!firstServer.
  Mantenere nel salvataggio l'id r{turno}-{a}__{b} con i nomi aggiornati, anche se in memoria si usa un'altra chiave.
  In lettura un solo percorso: partita assente = da giocare. matches: [] è uno stato valido.

## 4. [media] Inserire molti giocatori: un campo alla volta, nessun incolla, e l'errore non dice quale nome è vuoto o doppio

- File: `src/components/PlayersEditor.tsx`:26
- Prova: add() aggiunge "" in fondo e non sposta il fuoco sul campo nuovo (righe 26-29; l'input alle 52-59 non ha ref né onKeyDown). Il campo è type="text" con maxLength 18: un elenco incollato finisce in un solo nome troncato.
  validatePlayers (tournament.ts:220-222) restituisce testi fissi, "I nomi non possono essere vuoti" e "I nomi devono essere unici", mostrati solo sotto l'elenco (righe 83-85).
- Scenario: Tolto il limite, si inseriscono 60 iscritti: per ognuno un tocco su Aggiungi e uno sul campo nuovo. Con due Marco compare "I nomi devono essere unici" sotto 60 righe, senza dire quali, e Inizia Torneo resta spento.
- Correzione proposta: 1) Un'area "Incolla elenco" (textarea): text.split(/[\n,;]+/), trim, filter(Boolean), taglio a 18 caratteri, aggiunta in blocco alla rosa.

2. Invio nel campo aggiunge un giocatore e mette il fuoco sul nuovo input: enterKeyHint="next", onKeyDown, ref.
3. validatePlayers restituisce anche gli indici in errore, per usare aria-invalid sulla riga e un messaggio come "Marco è ripetuto alle righe 12 e 47".

## 5. [media] SetupPage genera tutto il calendario a ogni tasto solo per contare turni e partite

- File: `src/components/setup/SetupPage.tsx`:26
- Prova: useMemo dipende da trimmed, che cambia a ogni lettera; di rounds si usano solo la lunghezza e la somma delle partite.
  Misura per tasto su M4: 0,01 ms a N=12, 0,5 a 100, 2,5 a 200, 26,7 a 500, 113,6 a 1000, dove crea e butta 499.500 oggetti.
  Le formule danno gli stessi numeri per ogni N da 0 a 400, con 0 differenze.
- Scenario: Con 1000 nomi in rosa, correggere una lettera blocca il telefono per circa 0,45-0,7 s a tasto (stima con fattore 4-6). Sotto i 200 giocatori non si nota.
- Correzione proposta: In tournament.ts: roundCount = (n) => n < 2 ? 0 : n % 2 === 0 ? n - 1 : n; matchCount = (n) => n < 2 ? 0 : (n * (n - 1)) / 2.
  In SetupPage: preview = error ? null : { rounds: roundCount(n), totalMatches: matchCount(n), isOdd: n % 2 === 1 }, senza useMemo e senza importare generateRounds.

## 6. [media] Tornando da Classifica a Partite si perde il punto in cui si era

- File: `src/components/tournament/TournamentPage.tsx`:78
- Prova: tab === "matches" && <MatchesView/> smonta l'elenco a ogni cambio scheda e nessun codice salva o ripristina lo scorrimento. La Classifica è una pagina molto più corta, quindi il browser riduce la posizione al suo massimo.
  Altezza dell'elenco calcolata dal CSS (73 px per riga): 6 schermate a 12 giocatori, 17 a 20, 71 a 40, 452 a 100.
  Dedotto dal codice e dalle altezze: non provato nel browser, vietato in questo incarico.
- Scenario: Torneo da 40 giocatori al turno 20: si guarda la classifica, si torna a Partite e ci si ritrova verso i primi turni, con decine di schermate da riscorrere. Succede dopo ogni sguardo alla classifica.
- Correzione proposta: Tenere openRounds: Set<number> in TournamentPage, non in MatchesView. Al ritorno e con un pulsante "Vai al turno in corso" chiamare scrollIntoView({ block: "start" }) sul primo turno incompleto. Aggiungere scroll-margin-top a .round-block pari all'altezza dell'intestazione sticky (riga 139), altrimenti il titolo del turno finisce coperto.

## 7. [bassa] Da 21 giocatori la barra può segnare 100% con partite ancora da giocare

- File: `src/components/tournament/TournamentPage.tsx`:50
- Prova: Math.round((done / total) * 100): a N=21, 209/210 dà 100. A N=40 segna 100% con fino a 3 partite mancanti su 780, a N=100 con fino a 24 su 4.950. Con il limite di 12 non poteva accadere (65/66 dà 98).
- Scenario: Torneo da 40: l'intestazione mostra 777/780 · 100% e la barra piena, ma il banner Campione non compare perché mancano 3 partite.
- Correzione proposta: const pct = total === 0 ? 0 : Math.floor((done / total) * 100). Vale 100 solo quando done === total.

## Risposte

COME HO MISURATO. Node 26 su Mac M4, con altri lavori in corso (carico 5-6), mediane. I componenti sono quelli reali, caricati in memoria, su react-dom di produzione e un DOM minimo. Mancano quindi stile, layout, paint e il tempo di localStorage.setItem: i valori sono un minimo. Per il telefono uso un fattore 4-6. Lighthouse consiglia 4 (intervallo 2-10) da un desktop di fascia alta a un telefono medio. È una stima, non una misura su telefono.
Script e bozza di codice: [percorso locale] (la bozza è proposta.ts).

a) CORRETTEZZA DI generateRounds: a posto.

- 0 anomalie per ogni N da 3 a 130 e per 200, 201, 500, 501, 1000, 1001: ogni coppia una volta, nessuno due volte nello stesso turno, un riposo esatto a testa con N dispari.
- Lati: il primo della rosa mescolata è sempre p1 (N-1 volte su N-1 se pari) e sempre nella prima riga del turno. Tutti gli altri sono bilanciati (49 volte su 99 a N=100), ma a blocchi: fino a N/2 turni di fila sullo stesso lato.
- Effetto reale: nessuno su servizio (assegnato a mano a 0-0), classifica e spareggi. Conta solo per chi legge il tabellone. Non lo cambierei. Se si volesse, basta invertire la prima coppia nei turni pari: l'id non cambia e il ricollegamento per coppia regge i lati invertiti.
- Su un tavolo solo, fra due gare della stessa persona ci sono almeno 4 partite a N=12 e 18 a N=40.

b) COSTO PER TASTO.
Funzioni di dominio in ms, a N = 100 / 200 / 500 / 1000:

- rebuildLiveRounds 1,3 / 5,9 / 50 / 365
- computeStandings 0,2 / 1,0 / 5,6 / 24
- colorFor due volte per riga 0,8 / 8,1 / 54 / 452
- updateMatch 0,04 / 0,2 / 1,3 / 5,9
- JSON.stringify 0,5 / 2,2 / 14 / 60
- totale 2,8 / 17 / 126 / 910
  A N=12 e 40 il totale è 0,04 e 0,46 ms.
  Tasto completo sul componente reale: 0,4 ms a N=12, 4,5 a 40, 12,3 a 60, 38,9 a 100, 84,5 a 150, 169,8 a 200. Il grosso è React che ridisegna tutte le righe. Il costo si ripete 1,4 s dopo.
  Elementi DOM:
- MatchRow: 13 da giocare, 12 conclusa, 12 in corso con servizio, 11 in corso senza.
- Scheda Partite: 893 a N=12, 9.944 a 40, 62.339 a 100, 249.664 a 200. A 1000 sarebbero circa 6,5 milioni (calcolo).
- Classifica: 29 per giocatore (2.912 a N=100, 29.012 a 1000), 2,6 ms a N=200 e 18 a 1000. Regge così com'è.
  Soglie: Lighthouse avvisa oltre circa 800 nodi e segnala errore oltre circa 1.400; la seconda si supera da circa 15 giocatori. INP è buono fino a 200 ms e scarso oltre 500.
  Conclusione:
- fino a circa 40 la digitazione regge
- da circa 60 il ritorno alla scheda Partite si sente
- da circa 95-115 ogni tasto supera 200 ms
- da circa 150-175 supera 500 ms: inaccettabile
- trovare una partita diventa scomodo molto prima, da circa 20 giocatori (17 schermate)

c) SETUPPAGE: confermato, riga 26. Turni = N-1 se pari, N se dispari. Partite = N(N-1)/2. Zero differenze da generateRounds per N da 0 a 400.

d) STRUTTURA CONSIGLIATA: turni richiudibili + React.memo + callback stabili.
Confronto a N=100 (elementi / ms montaggio / ms per tasto; i prototipi escludono intestazione e salvataggio):

- oggi: 62.339 / 46 / 38,9
- tutte le righe con memo, cioè il costo JS di content-visibility: 62.297 / 51 / 0,08
- turni richiudibili, uno aperto: 1.047 / 0,8 / 0,06
- un turno alla volta: 655 / 0,4 / 0,04
  A N=1000: richiudibili 10.497 / 44 / 0,6, con 3,7 ms per aprire un turno; un turno alla volta 6.505 / 3,3 / 0,17.
- content-visibility: auto risparmia solo layout e paint. DOM, montaggio e memoria restano, e su iPhone vale solo da iOS 18. Utile al massimo come aggiunta sui turni chiusi oltre 200 giocatori.
- Finestra virtuale: da scartare. Le altezze sono variabili, il campo attivo si smonta scorrendo e chiude la tastiera, e non dà vantaggi rispetto ai turni chiusi.
  Regole pratiche:

1. Fino a 12 giocatori tutti i turni aperti come oggi; oltre, solo il primo incompleto.
2. L'apertura deve essere stato esplicito, mai derivata da "turno completo". Con 11 già scritto, digitare "1" per arrivare a 10 assegna subito il vincitore (verificato): il turno si chiuderebbe fra le due cifre.
3. Lo scheletro va memorizzato per rosa o turno, altrimenti con il formato ridotto le righe da giocare sono oggetti nuovi a ogni render e memo non serve.
4. Ricerca per giocatore: matchOfPair(players, i, j) calcola le N-1 partite di una persona senza generare il calendario, 0,17 ms a N=1000. Ordinarle per turno, non "prima le da giocare", o la riga si sposta mentre si scrive. Serve anche perché la ricerca del browser non vede i turni chiusi.
5. Turno in corso: primo turno con partite mancanti, poi scrollIntoView e scroll-margin-top.
   roundAt crea un turno in 0,05 ms a N=1000, contro 98 ms e 103 MB dell'intero calendario. Lavorando a indici elimina anche il nome-sentinella **BYE**.

e) SALVATAGGIO: conviene salvare solo le partite con dati oltre i 12 giocatori, tutte fino a 12.
Formato di oggi: 7-9 KiB a N=12, 84-105 a 40, 545-680 a 100, 2.232-2.782 a 200. Non entra più in 5 Mi caratteri da N=301 (nessuna giocata) o 270 (tutte giocate); con nomi da 18 caratteri da 262.
Solo con dati: circa 147 caratteri per partita, quindi 35.657 partite giocate con nomi tipici e 27.297 con nomi da 18 caratteri. In pratica nessun limite.
Safari/iOS: WebKit conta i byte della stringa (StorageMap.cpp usa sizeInBytes, quota 5 MB). Basta un nome con un carattere fuori Latin-1 (emoji, cirillico, š) e ogni carattere vale 2: 17.787 e 13.594 partite, e il formato di oggi si ferma a 193-214 giocatori. Gli accenti italiani non contano.
Non serve ritardare la scrittura: JSON.stringify costa meno di 1 ms a N=100, e un ritardo rischierebbe l'ultimo punteggio.
Rollback: vedi il terzo rilievo.

f) COMPATIBILITÀ: il ricollegamento per coppia recupera tutto.
840 tornei da 3 a 12 giocatori, rosa mescolata, rinomine eseguite dal vero pulsante Salva Modifiche, 15.571 partite con dati:

- solo coppia: 15.571 giuste, 0 sbagliate
- per id, come oggi: 6.806 ritrovate
- prima id e poi coppia: 15.205 giuste e 574 SBAGLIATE. Con due scambi di nomi un id vecchio coincide con quello di un'altra coppia. Non usare l'id nemmeno come primo tentativo.
  Rosa in altro ordine e lati invertiti a caso, fino a 100 giocatori: 43.718 su 43.718.
  Dopo il ricollegamento gli id sono riscritti e anche la versione di oggi rivede i punteggi.
  Casi limite che lo fanno fallire:

1. Chiave testuale con separatore: "A__B"+"C" e "A"+"B__C" collidono. Usare gli indici in rosa.
2. Normalizzare i nomi (NFC, spazi, minuscole) solo in players e non nelle partite: 0 recuperate. Farlo su entrambi o su nessuno.
3. Lati invertiti: scambiare score1/score2 e firstServer.
4. Due partite salvate per la stessa coppia: resta l'ultima. Oggi non può succedere.
5. Nome non più in rosa: partita scartata. Oggi non può succedere.
6. Punteggi digitati dopo una rinomina in righe già scollegate: mai salvati, irrecuperabili.
   Forma dell'id, WIN_SCORE = 11 e divieto di nomi doppi non sono mai cambiati nella storia del progetto: basta un solo percorso di lettura.
   DA CHIEDERE ALL'UTENTE: con questo collegamento si può aggiungere o togliere un giocatore a torneo iniziato conservando i risultati (prova: 44 su 44 aggiungendone uno, 36 su 36 fra chi resta togliendone uno). Oggi si azzera tutto. I turni delle partite già giocate però cambiano numero.

g) COLORI OLTRE I 12: playerColor(index) in proposta.ts.
Primi 12 invariati, poi OKLCH con tinta 236 + k·137,508 gradi, luminosità 0,78 / 0,70 / 0,86 a rotazione, croma 0,17 ridotto finché entra in sRGB. I primi quattro generati: #58c4ff #f56a7f #70f096 #b4abfd.
Restituisce sempre #rrggbb, quindi ${color}55 (TournamentPage.tsx:270) e ${color}80 (PlayersEditor.tsx:46) restano validi. Con hsl() o oklch() la stringa concatenata non è un colore e l'alone sparirebbe senza errori.
Contrasto minimo su 1000 colori: 5,26 nel tema scuro. Nel tema chiaro 4,72, ma solo con l'inchiostro scurito del secondo rilievo.
Fino a 24 giocatori la distanza minima fra due colori è 0,039, come già oggi fra #7fff00 e #39ff14; a 40 scende a 0,019 e a 100 a 0,008. Oltre circa 25-30 il colore da solo non distingue più: il nome deve restare sempre accanto.

## Controllato e a posto

- generateRounds: 0 anomalie per ogni N da 3 a 130 e per 200, 201, 500, 501, 1000, 1001 (coppie, doppioni nel turno, riposi)
- Lati p1/p2: nessun effetto su servizio, classifica o spareggi; solo il primo della rosa sta sempre a sinistra
- Distanza fra due gare della stessa persona su un tavolo solo: almeno 4 partite a N=12, 18 a N=40, 48 a N=100
- PlayersEditor regge senza modifiche di struttura: 0,3 ms per tasto a N=100, 2,1 ms a N=1000 (5.004 elementi)
- validatePlayers: 0,02 ms a N=1000
- Classifica: 2,6 ms di render a N=200 e 18 ms a N=1000; computeStandings 24 ms a N=1000. Basta calcolarla solo quando la scheda è aperta
- Forma dell'id, WIN_SCORE = 11 e divieto di nomi doppi invariati dalla prima versione (7f6a4b7): nessun formato più vecchio da gestire
- src identico al riferimento locale origin/main: le prove di rollback valgono per il codice di produzione
- color-mix è già usato in styles.css, quindi la correzione del contrasto non alza i requisiti del browser
- Repository non modificato: git status vuoto a fine lavoro, script solo nella cartella scratch
