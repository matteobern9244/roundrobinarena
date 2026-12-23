# Audit sicurezza (verificato il 2026-12-23)

Verifica rieseguita sul codice e sulle dipendenze attuali dopo la F3 (`nitro@3.0.261211-rc`, `h3@2.1.2`, `srvx@1.0.11`, `@tanstack/react-start@1.170.1`, `@tanstack/react-router@1.171.0`, `npm audit` = 0 vulnerabilità).

**Esito sintetico**:
- Confermato **nessun difetto di sicurezza nuovo** sul codice e sulle versioni attuali.
- La ricetta `routeRules` per gli header statici e la CSP (assegnata alla F5) resta **invariata e valida** anche con Nitro `3.0.261211-rc` e H3 `2.1.2`, sia per `node-server` sia per `vercel`.
- Confermata la nota fuori area su `og:image` e `twitter:image` relativi in `src/routes/__root.tsx:40,42` (rilievo [bassa] promosso alla F4b).

---

## Come è stato verificato (2026-12-23)

1. Copia isolata di `.output/` (prodotta dalla build F3 con Nitro `3.0.261211-rc` + H3 `2.1.2` + srvx `1.0.11`) nella cartella temporanea di lavoro, rimuovendo `serve(...)` e interrogando in memoria `nitroApp.fetch(...)` senza aprire porte.
2. Ispezione diretta del bundle `.output/server/index.mjs`, del preset Vercel in `node_modules/nitro/dist/_presets.mjs` (`generateBuildConfig`), dei tipi `node_modules/nitro/dist/vite.d.mts`, e di `.vercel/output/config.json` generato in F3.
3. Ricerca statica su `src/` per sink XSS/esecuzione dinamica e controllo dell'assenza di sourcemap e percorsi locali in `.output/`.

---

## a) Che cosa espone il server (Nitro `3.0.261211-rc` / H3 `2.1.2`)

Tutte le prove in-memory confermano il comportamento atteso senza regressioni rispetto alla verifica precedente:

- **Rotte e metodi**:
  - `GET /` → `200` (`text/html; charset=utf-8`, 3 script inline, 8 attributi `style=`, unico header di risposta `content-type` — confermato difetto 8 in F5).
  - `GET /tournament` → `200` (`text/html; charset=utf-8`).
  - `POST`, `PUT`, `DELETE`, `OPTIONS` su `/` → `200` HTML; `HEAD /` → `200` corpo vuoto. Nessuno stato lato server mutabile.
  - `GET /sw.js` → `200` (`text/javascript; charset=utf-8`, 27.064 byte); `GET /manifest.webmanifest` → `200` (`application/manifest+json`).
- **Server function (`/_serverFn/*`)**:
  - `POST /_serverFn/abc` senza `Origin` o con `Sec-Fetch-Site: cross-site` → **`403 Forbidden`** (protezione CSRF predefinita attiva).
  - `POST /_serverFn/abc` con `Sec-Fetch-Site: same-origin` → **`500`** JSON con solo messaggio `"Server function info not found for abc"` (nessuno stack trace né percorso locale nella risposta).
  - `POST /_serverFn/__proto__` con `Sec-Fetch-Site: same-origin` → **`500`** JSON con `"serverFnInfo.importer is not a function"` (nessun prototype pollution).
- **Redirect, path traversal, errori e content negotiation**:
  - `GET //evil.example/x` → **`308`** verso `http://localhost:3000/evil.example/x` (nessun open redirect).
  - `GET /%c0%af` → **`400`** JSON (`{"error": true, "status": 400, "message": "Bad Request"}`).
  - `GET /..%2f..%2fserver/index.mjs` → **`404`** HTML (file pubblici da elenco chiuso `public_assets_data_default` in `.output/server/index.mjs:71-169`).
  - `GET /assets/nonexistent.js` e `GET /assets/index.js.map` → **`404`** JSON con `cache-control: no-store`.
  - `GET /assets/styles-DSIl7t7l.css` → **`200`** con `cache-control: public, max-age=31536000, immutable`.
  - `GET /` con `Accept: application/json` → **`406`** JSON (`{"error":"Only HTML requests are supported here"}`).
- **Riflessione, sourcemap e leak di percorsi**:
  - `GET /?q=</script><img+onerror=alert(1)>`: nessuna riflessione nell'HTML (`false`), nessun percorso `/Volumes/` nell'HTML (`false`).
  - `0` file `.map` in `.output/`; nessun `sourceMappingURL` né `/Volumes/` nei 7 asset client.
- **Sorgenti `src/`** (dopo F1/F2/F3): nessuna occorrenza di `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval(`, `new Function`, `window.open`, `postMessage`. Il listener `message` in `src/sw.ts:62-66` accetta solo `SKIP_WAITING`.

---

## b) Verifica ricetta `routeRules` per F5 con Nitro `3.0.261211-rc`

La ricetta proposta nella relazione iniziale resta **valida senza modifiche** su Nitro `3.0.261211-rc` e H3 `2.1.2`:

```ts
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
```

- **Tipi Vite (`node_modules/nitro/dist/vite.d.mts`)**: `nitro(pluginConfig?: NitroPluginConfig)` dove `NitroPluginConfig extends NitroConfig` accetta ancora `routeRules`.
- **Preset `node-server` (`.output/server/index.mjs:526-535`)**: in H3 `2.1.2`, `createH3App` registra `h3App["~middleware"].push(createRouteRulesMiddleware())` (riga 531) **prima** di `globalMiddleware` (riga 532, che contiene `static_default`, riga 442). Gli header in `routeRules["/**"]` continuano quindi a coprire sia le pagine SSR sia tutti i file statici (`/sw.js`, `/manifest.webmanifest`, `/assets/*`), fondendosi con la regola automatica `/assets/**` (`cache-control: public, max-age=31536000, immutable`, righe 393-402).
- **Preset `vercel` (`node_modules/nitro/dist/_presets.mjs`, `generateBuildConfig`)**: continua a generare in cima a `config.routes` le rotte con `headers` e `continue: true`, prima di `{"handle": "filesystem"}` (confermato anche da `.vercel/output/config.json` prodotto in F3, che apre con la rotta automatica `/assets/**` `continue: true` prima di `filesystem`).
- **Avvertenze confermate per F5**:
  - La CSP statica in `routeRules` (`default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`) resta la scelta consigliata rispetto a `src/start.ts` + nonce (da applicare solo con `command === "build"` per non interferire con `vite dev`).
  - Se mai si usasse `src/start.ts`, non duplicare la CSP in `routeRules` e reintrodurre esplicitamente `createCsrfMiddleware`.
  - In F5 verificare gli header reali su `/`, `/sw.js`, un file in `/assets/`, e la prima rotta di `.vercel/output/config.json`, più console senza violazioni CSP e reload offline.

---

## Rilievo fuori area verificato (assegnato alla F4b)

### 1. [bassa] `og:image` e `twitter:image` usano percorsi relativi

- **File**: `src/routes/__root.tsx:40,42`
- **Prova**:
  - Riga 40: `{ property: "og:image", content: "/icon-512.png" }`
  - Riga 42: `{ name: "twitter:image", content: "/icon-512.png" }`
  Molti crawler social (WhatsApp, Telegram, Facebook Open Graph, X/Twitter, Slack) richiedono URL assoluti `https://...` e scartano i percorsi relativi, mostrando anteprime senza immagine quando si condivide il link.
- **Correzione proposta (F4b)**: usare l'URL assoluto di produzione `https://roundrobinarena.vercel.app/icon-512.png` (dominio documentato in `README.md:7` e `docs/piano-migrazione-vercel.md:226`), tramite una costante `SITE_URL` in `src/routes/__root.tsx`.

---

## Controllato e a posto

- `npm audit`: 0 vulnerabilità (chiuso in F3); `npm ls`: 0 errori.
- Nessuno stack trace né percorso locale nelle risposte HTTP (provati 400, 403, 404, 406, 500).
- Nessuna sourcemap pubblica (`0` file `.map`, nessun `sourceMappingURL`).
- Nessun open redirect, path traversal o riflessione XSS da query/path.
- Nessun sink DOM/JS pericoloso in `src/`.
- CSRF predefinito attivo su `/_serverFn/*` (nessuna server function esposta).
- `.output` e `.vercel` in `.gitignore` e non tracciati.
