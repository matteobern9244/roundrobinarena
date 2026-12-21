# Audit sicurezza (non verificato)

## Risposte

COME HO PROVATO
La build di novembre in .output usa le stesse versioni installate oggi (nitro 3.0.261103-rc, h3 2.0.8, react-start 1.169.7, start-server-core 1.169.45, router-core 1.171.39). L'ho copiata nello scratchpad, ho tolto solo la chiamata serve() e ho interrogato in memoria il fetch di Nitro, senza aprire porte. NON ho provato nulla in un browser, con una build nuova o sulla produzione Vercel. Script: [percorso locale] ricetta.mjs e vercel-config.mjs nella stessa cartella. Il repository è rimasto pulito.
Nessun rilievo nuovo: non ho trovato difetti con un guasto reale per chi usa l'app. Le trappole qui sotto riguardano le modifiche da fare, non il codice attuale.

a) CHE COSA ESPONE IL SERVER

- Rotte: i file pubblici da un elenco chiuso (.output/server/index.mjs:91-190), poi una sola rotta /** che fa l'SSR (index.mjs:310-327).
- Metodi: POST, PUT, DELETE e OPTIONS su / rispondono 200 con l'HTML completo, come GET. HEAD risponde senza corpo. Su Vercel dovrebbe valere lo stesso, perché la rotta finale "/(.*)" -> "/__server" non filtra i metodi. Non c'è stato da modificare, quindi nessun danno.
- Server function: /_serverFn/* esiste anche se non ne usiamo (l'elenco è vuoto: manifest = {}).
  - Senza Origin o cross-site: 403 Forbidden.
  - Con Sec-Fetch-Site: same-origin: 500 con il solo messaggio, per esempio "Server function info not found for abc". Con "constructor" o "**proto**": "serverFnInfo.importer is not a function". Niente stack né percorsi, e nessun inquinamento del prototipo (l'errore scatta prima dell'assegnazione).
- Errori SSR: ho fatto lanciare a SetupPage un errore con un percorso nel messaggio. Risposta 200 HTML, messaggio e percorso assenti dal corpo, visibili solo nel log del server.
- Accept: application/json -> 406. Percento malformato -> 400 JSON. Asset inesistente -> 404 JSON con no-store.
- Sourcemap: nessun file .map, nessun sourceMappingURL, la richiesta di un .map dà 404.
- Solo in locale: senza HOST il server Node non fissa un'interfaccia (index.mjs:506), quindi è raggiungibile dalla rete locale.

b) DOVE METTERE GLI HEADER STATICI
In routeRules, dentro il plugin nitro() di vite.config.ts:85 (tipo: NitroPluginConfig extends NitroConfig, nitro/dist/vite.d.mts):

nitro({
routeRules: {
"/**": {
headers: {
"x-content-type-options": "nosniff",
"referrer-policy": "strict-origin-when-cross-origin",
"permissions-policy": "camera=(), microphone=(), geolocation=()",
"x-frame-options": "DENY",
"cross-origin-opener-policy": "same-origin",
},
},
},
})

- Preset node-server: valgono anche per i file statici, perché il middleware delle regole gira prima di quello statico (index.mjs:418-420). Provato con regole compilate dal vero h3/rules/compiler: presenti su /, /sw.js, /manifest.webmanifest, /assets/*.js, 404 e 308. Unica eccezione: il 400 su percento malformato esce senza.
- La regola cache-control di /assets/** che Nitro aggiunge da sé si fonde e resta intatta (provato).
- Preset vercel: ho eseguito la vera generateBuildConfig (nitro/dist/_presets.mjs:1884) con alcuni helper sostituiti. In config.json la regola diventa la prima rotta, {"src":"^(?:\\/(?<_0>(?:[\\s\\S]_[^/])?\\/_?))??\\/?$","headers":{...},"continue":true}, prima di {"handle":"filesystem"}: copre asset e funzione. Anche il runtime Nitro nella funzione applica le stesse regole; secondo la documentazione Vercel gli header della funzione prevalgono su quelli di rotta, quindi non mi aspetto doppioni (https://vercel.com/docs/caching/cdn-cache).
- "headers" di vercel.json: valgono anche con la Build Output API. Nella CLI Vercel 50.3.3, packages/cli/src/commands/build/index.ts, righe 542 e 955-1024, le rotte di vercel.json e quelle del config.json esistente passano insieme da mergeRoutes. Però non coprono node-server, quindi routeRules è la scelta giusta.
- Da controllare dopo la build: header su /, /sw.js e un file di /assets con il server Node; poi NITRO_PRESET=vercel e la prima rotta di .vercel/output/config.json.

c) CSP SENZA 'unsafe-inline' PER GLI SCRIPT
Verdetto: lato server è fattibile e l'ho provato; il comportamento nel browser e offline NON è provato. Per questa app il beneficio è piccolo: io metterei prima la CSP statica in fondo a questa sezione.

Script in /: ripristino dello scroll (613 caratteri, fisso), avvio e stato dell'idratazione (828, variabile), barriera (56, fisso), più l'entry esterna. Gli hash non bastano: lo script di idratazione contiene un timestamp (u:1797888281927) e cambia a ogni richiesta.

Ricetta provata con createStart, createMiddleware e createCsrfMiddleware veri: 4 script su 4 con lo stesso nonce dell'header.

// src/start.ts
import { createCsrfMiddleware, createMiddleware, createStart } from "@tanstack/react-start";
const csrf = createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" });
const csp = createMiddleware().server(async ({ next }) => {
const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
const result = await next({ context: { nonce } });
result.response.headers.set("Content-Security-Policy", `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`);
return result;
});
export const startInstance = createStart(() => ({ requestMiddleware: [csrf, csp] }));

// src/router.tsx, dentro createRouter
ssr: { nonce: getGlobalStartContext()?.nonce } // import da "@tanstack/react-start"

Nel test ho letto direttamente lo stesso contesto (contextAfterGlobalMiddlewares) invece di chiamare getGlobalStartContext, che viene compilata dal plugin; sul client restituisce undefined.

- Script senza nonce: nessuno. Lo mettono hydrationScripts.ts:99,119,128,453, bodyScripts.ts:26,36 e ScriptOnce.tsx:15; renderRouterToStream.tsx:45 e :95 lo passano a React.
- Client: hydrate() rilegge il nonce da <meta property="csp-nonce"> (router-core/src/load-client.ts:2225-2230).

Trappole:

1. PROVATA. Se la CSP sta anche in routeRules "/**", la regola vince e quella col nonce sparisce: l'header è diventato solo "frame-ancestors 'none'". La CSP va in un posto solo.
2. PROVATA. Appena esiste src/start.ts, TanStack non aggiunge più il CSRF predefinito (createStartHandler.ts:702-708). Un POST cross-site a /_serverFn/abc dà 403 oggi, 500 con start.ts senza csrf (il controllo è saltato), di nuovo 403 riaggiungendolo.
3. Ragionata. Uno script inline aggiunto in futuro alle rotte verrebbe eseguito due volte: Asset.tsx:196-208 confronta getAttribute("nonce"), che il browser svuota quando c'è una CSP.
4. Ragionata. Il Service Worker salva la Response intera (sw.ts:29-32 e 70-84), quindi header e HTML restano coerenti offline, ma il nonce viene riusato finché una navigazione online non rinnova la copia.

Direttive minime:

- style-src con 'unsafe-inline' è necessario: l'HTML SSR di / ha 8 attributi style="".
- default-src 'self' copre già font, immagini, manifest, worker e connect: nel CSS e JS costruiti non ci sono url(), data:, blob: né risorse da altri host.
- connect-src 'self' conta anche per i fetch del Service Worker, se la CSP finisce su /sw.js.
- form-action 'none' va bene: in src non ci sono <form>.

Alternativa che consiglio, statica e senza src/start.ts, da aggiungere agli header di routeRules:
"content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
Non ferma uno script inline iniettato, ma blocca script e invii di dati verso altri host e l'incorporamento in iframe. Non l'ho provata nel dev server: per non toccarlo, aggiungerla solo con command === "build" in defineConfig. Prima del rilascio serve la prova nel browser con la build di produzione: console senza violazioni e reload offline di / e /tournament.

d) RISCHIO REALE

- XSS: basso, oggi non vedo un punto di iniezione. In src non ci sono dangerouslySetInnerHTML, innerHTML, eval o window.open; i nomi passano da React come testo; l'unico parametro letto dall'URL è sw, confrontato con "off". Un payload </script><img onerror> in percorso e query non compare nell'HTML. Va rivalutato se si aggiunge un import o una condivisione di tornei. Una CSP, anche col nonce, non ferma un pacchetto npm compromesso: finisce nel bundle 'self'.
- Clickjacking: basso. Un iframe su un altro sito riceve un localStorage separato in Chrome dalla 115 e Firefox dalla 103, con protezioni simili in Safari, quindi vede un torneo vuoto (https://developer.chrome.com/docs/privacy-security/storage-partitioning, https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/State_Partitioning). Restano i browser vecchi e le pagine dello stesso sito.
- Effetto concreto dell'incorporamento: in un iframe pwa-register.ts:48 toglie il Service Worker. Dove lo storage non è separato, una pagina esterna potrebbe far perdere l'offline fino alla visita successiva. X-Frame-Options: DENY lo chiude.
- Lo stesso effetto si ottiene con un link a /?sw=off, ma è un interruttore voluto e documentato (docs/piano-migrazione-vercel.md:110).
  Conclusione: gli header statici sono igiene a basso costo, non un'urgenza.

FUORI AREA, NON VERIFICATO
og:image e twitter:image sono percorsi relativi (src/routes/__root.tsx:40 e 42). Molti crawler vogliono URL assoluti: l'anteprima di un link condiviso può uscire senza immagine.

## Controllato e a posto

- Nessuno stack trace né percorso locale nelle risposte: provati crash SSR, errori delle server function, 400, 404, 406 e 500
- Nessuna sourcemap pubblica: zero file .map in .output, nessun sourceMappingURL, richiesta di un .map -> 404
- I percorsi assoluti del Mac stanno solo nel bundle server (_tanstack-start-manifest): non compaiono nell'HTML né nei file client
- Nessun open redirect: //evil.example/x e /\evil.example danno 308 verso la stessa origine
- Nessun path traversal: i file statici vengono da un elenco chiuso; /..%2f..%2fserver/index.mjs -> 404
- Nessuna riflessione dell'URL nell'HTML: payload con </script> e onerror in percorso e query assente dal corpo
- Nessun punto pericoloso in src: niente dangerouslySetInnerHTML, innerHTML, eval, new Function, window.open o postMessage
- Il listener message di sw.ts accetta solo SKIP_WAITING
- CSRF predefinito attivo su /_serverFn/*: 403 senza origine o cross-site; nessuna server function registrata
- DefaultErrorComponent: il blocco che mostra il messaggio d'errore in DEV è eliminato dalla build di produzione
- Asset con hash serviti come immutable, asset mancanti con no-store: un 404 non resta in cache
- Nessuna risorsa da host esterni nei bundle client: solo namespace W3C e link di documentazione nelle stringhe
- Le API del browser usate (serviceWorker, onLine) non sono toccate dalla Permissions-Policy proposta
- package-lock.json: tutti i resolved puntano a registry.npmjs.org; l'unico script di installazione è fsevents (solo macOS)
- I 6 pacchetti senza integrity sono inclusi nel tarball di @tailwindcss/oxide-wasm32-wasi (inBundle)
- .output e .vercel sono in .gitignore e non tracciati
