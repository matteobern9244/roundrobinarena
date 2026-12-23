# Audit pwa-offline (verificato il 2026-12-23)

Analisi del perimetro PWA e funzionamento offline sul codice attuale (`src/sw.ts`, `src/pwa-register.ts`, `src/components/OfflineBadge.tsx`, `src/components/UpdatePrompt.tsx`, `vite.config.ts`, `public/manifest.webmanifest`, `src/routes/__root.tsx`) e sul bundle prodotto dalla build F3 (`.output/public/sw.js`, `.output/public/assets/virtual_pwa-register-DPgTaYJu.js`, `.vercel/output/static/sw.js`).

I rilievi sono separati tra quelli da correggere nella **F4b** e quelli che appartengono alla **F5** (ciclo di aggiornamento con `registerType: "prompt"`, pulizia cache `assets-v3`, header di sicurezza).

---

## A. Rilievi confermati per la F4b

### 1. [media] `OfflineBadge`: contrasto insufficiente nel tema chiaro e sovrapposizione con l'header/logo

- **File**: `src/components/OfflineBadge.tsx:26-36`, `src/styles.css:93`, `src/components/RootLayout.tsx:25`, `src/components/tournament/TournamentPage.tsx:177`
- **Prova**:
  - Il badge usa `text-neon-gold` (`oklch(0.72 0.17 90)`) su `bg-card/90` (`#ffffff` al 90% in tema chiaro): contrasto WCAG calcolato **2,48:1**, ben sotto il minimo `4,5:1` richiesto per testo `10px`.
  - È posizionato `fixed left-1/2 z-50 -translate-x-1/2` con `top: calc(env(safe-area-inset-top, 0px) + 8px)`. Poiché in `RootComponent` (`src/components/RootLayout.tsx:24-25`) è montato dopo `<Outlet />` e condivide `z-50` con l'header sticky di `TournamentPage.tsx:177`, su mobile (360–430 px) si sovrappone centralmente alla prima riga dell'header (titolo `PING PONG` / logo `🏓`), e su `SetupPage` si sovrappone all'emoji `🏓` in testa alla pagina.
- **Correzione proposta (F4b)**:
  - Scurire `--neon-gold` in `:root` (tema chiaro, vedi anche `bozza/audit/interfaccia.md`) per portare il contrasto a `>= 4,5:1`.
  - Alzare lo z-index a `z-[60]` e posizionare il badge dove c'è spazio libero senza coprire il titolo (es. `right-14 sm:right-16` con `top: calc(env(safe-area-inset-top, 0px) + 18px)`, accanto a `ThemeToggle`, con sfondo `bg-card`), verificandolo a 360, 390 e 430 px su `/` e `/tournament`.

### 2. [bassa] Commento obsoleto su Cloudflare Workers in `src/sw.ts` (difetto 10)

- **File**: `src/sw.ts:14`
- **Prova**: `// Rotte dell'app: l'HTML è generato dal server (SSR su Cloudflare Workers),`. L'app gira su Vercel (Nitro) dalla migrazione.
- **Correzione proposta (F4b)**: aggiornare il commento a `SSR con Nitro/Vercel`.

### 3. [bassa] Commento fuorviante sulle preview Vercel in `src/pwa-register.ts`

- **File**: `src/pwa-register.ts:10-11`
- **Prova**: il commento afferma che il SW è attivo «nelle preview Vercel: le preview servono proprio a verificare l'offline prima del rilascio», ma `vercel.json:3-6` disattiva i deploy su tutti i branch diversi da `main` (`"**": false`), come già chiarito in `docs/architecture.md:208`.
- **Correzione proposta (F4b)**: allineare il commento al comportamento reale (SW attivo in produzione; in locale si verifica con la build di produzione).

### 4. [bassa] `public/manifest.webmanifest` privo del campo `"id"`

- **File**: `public/manifest.webmanifest:1-34`
- **Prova**: il manifest non dichiara `"id"`, consigliato dalla specifica Web App Manifest per mantenere un'identità stabile dell'app installata anche se `start_url` viene aperto con query string (es. `?sw=off`).
- **Correzione proposta (F4b)**: aggiungere `"id": "/"` (lasciando invariato `"orientation": "portrait"`).

---

## B. Rilievi e interazioni assegnati alla F5 (non modificare in F4b)

### 5. [alta — F5] `registerType: "autoUpdate"` + `self.skipWaiting()` in `install` rendono `UpdatePrompt` irraggiungibile (difetto 7)

- **File**: `vite.config.ts:52`, `src/sw.ts:38-41`, `src/components/UpdatePrompt.tsx:16-20`
- **Prova**:
  - `vite.config.ts:52` imposta `registerType: "autoUpdate"`.
  - Nel bundle generato `.output/public/assets/virtual_pwa-register-DPgTaYJu.js`, il flag compilato è `var t=!0`: il ramo `else` che registra l'evento `waiting` e invoca `onNeedRefresh` è codice morto irraggiungibile; al suo posto, su `activated`, viene chiamato `window.location.reload()`.
  - Inoltre `src/sw.ts:39` chiama `self.skipWaiting()` incondizionatamente durante `install`, impedendo comunque lo stato `waiting`.
- **Azione in F5**: passare a `registerType: "prompt"` in `vite.config.ts` e rimuovere `self.skipWaiting()` da `install` in `src/sw.ts` (mantenendo solo il listener `message` `SKIP_WAITING` alle righe 62-66).

### 6. [alta — F5, interazione critica scoperta] `precacheShellHtml` in `install` sovrascriverebbe `html-pages-v3` mentre il vecchio SW è ancora attivo

- **File**: `src/sw.ts:10,27-41,59`
- **Prova**: oggi `install` esegue `event.waitUntil(Promise.all(APP_SHELLS.map(precacheShellHtml)))` scrivendo nella cache condivisa `HTML_CACHE = "html-pages-v3"`. Quando in F5 il nuovo SW resterà in stato `waiting` (`registerType: "prompt"` senza `skipWaiting()` in `install`), l'esecuzione di `precacheShellHtml` in `install` sovrascriverà `/` e `/tournament` in `html-pages-v3` con l'HTML della **nuova** build (che punta ai nuovi hash JS/CSS) mentre il **vecchio** SW (col vecchio precache) controlla ancora la pagina. Se l'utente va offline prima di cliccare «Aggiorna», il vecchio SW servirebbe HTML nuovo con asset non presenti nel precache → schermata bianca/errore. Inoltre `src/sw.ts:59` richiama sempre `precacheShellHtml` in `activate`, duplicando i 2 fetch SSR a ogni aggiornamento.
- **Azione in F5**: rimuovere `precacheShellHtml` da `install` ed eseguirlo in `activate` (solo quando il nuovo SW ha preso il controllo), oppure versionare la cache HTML; gestire in parallelo il rischio analogo su `NetworkFirst` mentre il nuovo SW è in attesa.

### 7. [media — F5] `assets-v3` accumula file vecchi e route runtime ridondanti rispetto al precache

- **File**: `src/sw.ts:21,48-57,86-121`
- **Prova**: `precacheAndRoute(self.__WB_MANIFEST)` (riga 21) precacha già tutte le 13 voci della build (7 asset hashati in `assets/`, `manifest.webmanifest`, 5 icone/favicon, verificate in `.output/public/sw.js`). In `activate` (righe 48-57) `assets-v3` è mantenuta in `keep`, quindi eventuali asset vecchi salvati a runtime restano fino a 60 giorni. La route `StaleWhileRevalidate` (righe 112-121) su manifest e icone è ridondante per file già nel precache.
- **Azione in F5**: svuotare/ruotare `assets-v3` all'attivazione di una nuova versione SW e valutare la rimozione della route ridondante.

### 8. [media — F5] Impilamento e usabilità di `UpdatePrompt`

- **File**: `src/components/UpdatePrompt.tsx:31-49`, `src/styles.css:613-620,650-671`
- **Prova**: `UpdatePrompt` è posizionato `fixed ... z-50` a `bottom: calc(env(safe-area-inset-bottom, 0px) + 12px)`, sovrapponendosi a `.jump-button` (`bottom + 16px`, `z-40`) e interagendo con `.saved-toast` (`z-200`). Inoltre il pulsante «Aggiorna» (`py-1`, ~24 px di altezza) è sotto il touch target minimo di 44 px e manca un pulsante per chiudere/rimandare l'aggiornamento se compare durante una partita.
- **Azione in F5**: impilare correttamente `UpdatePrompt` con `.jump-button` e `.saved-toast`, portare «Aggiorna» a `min-h-11` (`44px`) e valutare un pulsante di chiusura («Dopo» / `✕`).

---

## C. Controllato e a posto

- **`vite.config.ts`**: tutti e 3 i vincoli Nitro + PWA (`captureClientOutDir`, `applyToEnvironment: client`, `copyPublicDir: true`) funzionano correttamente. Precache verificato completo di **13 voci** sia in `.output/public/sw.js` sia in `.vercel/output/static/sw.js` (27.064 byte identici).
- **`src/pwa-register.ts`**: guardie `typeof window`, `initialized`, `!import.meta.env.PROD`, `inIframe` (protetto da `try/catch` cross-origin), kill switch `?sw=off`, deregistrazione pulita con `unregisterAll()`.
- **`src/components/OfflineBadge.tsx`**: uso corretto di `useSyncExternalStore` con server snapshot `() => true` (SSR-safe, nessun hydration mismatch).
- **`src/sw.ts`**: `message` listener limitato a `SKIP_WAITING`; `setCatchHandler` (righe 130-146) copre navigazioni offline anche verso URL con query string o rotte non ancora visitate ripiegando su `/` o `/tournament`.
- **`public/manifest.webmanifest`**: JSON valido; icone `192`, `512` (`any`) e `512-maskable` (`maskable`) presenti in `public/` e incluse nel precache.

## Non provato / limiti dichiarati

- Non è stata emulata la disconnessione di rete live nel browser integrato per osservare `OfflineBadge` montato a runtime (contrasto calcolato via formule WCAG e sovrapposizione verificata sulle coordinate CSS/DOM di `RootLayout`, `SetupPage` e `TournamentPage`).
- Non è stato possibile osservare `UpdatePrompt` a runtime perché bloccato dal difetto 7 (`registerType: "autoUpdate"`), di competenza F5.
- Safari e iOS non provati (niente simulatore, come da regola).
