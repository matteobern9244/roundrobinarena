/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";
import { registerRoute, setCatchHandler } from "workbox-routing";
import { CacheFirst } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";
import { CacheableResponsePlugin } from "workbox-cacheable-response";

import { buildIdFromManifest, htmlMatchesManifest, manifestUrlSet } from "./lib/sw-cache";

declare const self: ServiceWorkerGlobalScope;

const MANIFEST = self.__WB_MANIFEST || [];
const BUILD_ID = buildIdFromManifest(MANIFEST);
const PRECACHED_URLS = manifestUrlSet(MANIFEST);

const HTML_CACHE = `html-pages-${BUILD_ID}`;
const ASSET_CACHE = `assets-${BUILD_ID}`;
const IMG_CACHE = "images-fonts-v3";

// Rotte dell'app: l'HTML è generato dal server (SSR con Nitro/Vercel),
// quindi non è nel precache manifest e va scaricato attivamente.
const APP_SHELLS = ["/", "/tournament"];
const NAV_TIMEOUT_MS = 3000;

// Precache di TUTTI gli asset client emessi dalla build (JS/CSS/icone/manifest).
// Workbox garantisce l'atomicità: se un asset manca, l'install fallisce e il
// vecchio SW resta attivo (nessuno stato a metà → nessuno schermo nero).
precacheAndRoute(MANIFEST);
cleanupOutdatedCaches();

/** Verifica che la risposta sia HTML coerente con gli asset nel precache di questa build. */
async function isCoherentHtml(res: Response): Promise<boolean> {
  if (!res.ok) return false;
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html")) return false;
  const html = await res.clone().text();
  return htmlMatchesManifest(html, PRECACHED_URLS);
}

/** Scarica e cachea la shell HTML di una rotta (solo se coerente con questa build).
 *  Chiamata solo in activate, mai in install, così un SW in attesa non tocca la cache
 *  del SW ancora attivo. */
async function precacheShellHtml(path: string): Promise<void> {
  try {
    const res = await fetch(path, { cache: "reload", credentials: "same-origin" });
    if (!(await isCoherentHtml(res))) return;
    const cache = await caches.open(HTML_CACHE);
    await cache.put(path, res.clone());
  } catch {
    /* offline: ignora */
  }
}

/** Cerca nella cache HTML della build attiva la rotta richiesta o una shell di fallback. */
async function matchCachedShell(pathname: string): Promise<Response | undefined> {
  const cache = await caches.open(HTML_CACHE);
  const direct = await cache.match(pathname);
  if (direct) return direct;
  for (const shell of APP_SHELLS) {
    const hit = await cache.match(shell);
    if (hit) return hit;
  }
  const keys = await cache.keys();
  for (const key of keys) {
    const res = await cache.match(key);
    if (res) return res;
  }
  return undefined;
}

async function fetchWithTimeout(request: Request, timeoutMs: number): Promise<Response> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const networkPromise = fetch(request);
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("navigation timeout")), timeoutMs);
  });
  try {
    return await Promise.race([networkPromise, timeoutPromise]);
  } finally {
    clearTimeout(timer);
    // Evita unhandled rejection se la rete fallisce dopo il timeout.
    void networkPromise.catch(() => undefined);
  }
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Pulisci le cache delle versioni precedenti (inclusi html-pages-* e assets-*),
      // lasciando intatte quelle di workbox-precaching e della build attiva.
      const keep = new Set([HTML_CACHE, ASSET_CACHE, IMG_CACHE]);
      const names = await caches.keys();
      await Promise.all(
        names.map((n) =>
          !keep.has(n) && !n.startsWith("workbox-") && !n.includes("precache")
            ? caches.delete(n)
            : Promise.resolve(),
        ),
      );
      // Prefetch delle shell HTML della build attiva prima di prendere il controllo.
      await Promise.all(APP_SHELLS.map(precacheShellHtml));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Navigazioni → NetworkFirst coerente con la build attiva.
// Se il server serve già una build più nuova (asset non presenti nel nostro precache),
// non sovrascriviamo HTML_CACHE, chiediamo al browser di controllare /sw.js e,
// se abbiamo già una shell in cache, restiamo sulla build attiva fino a "Aggiorna".
registerRoute(
  ({ request, url }) =>
    request.mode === "navigate" &&
    !url.pathname.startsWith("/api/") &&
    !url.pathname.startsWith("/~oauth"),
  async ({ request, url }) => {
    try {
      const res = await fetchWithTimeout(request, NAV_TIMEOUT_MS);
      if (res.status === 200) {
        const contentType = res.headers.get("content-type") ?? "";
        if (contentType.includes("text/html")) {
          const html = await res.clone().text();
          if (htmlMatchesManifest(html, PRECACHED_URLS)) {
            const cache = await caches.open(HTML_CACHE);
            await cache.put(url.pathname, res.clone());
            return res;
          }
          // Build più nuova sul server: attiva il controllo di /sw.js senza mescolare HTML e precache.
          void self.registration.update().catch(() => undefined);
          const cached = await caches.open(HTML_CACHE).then((c) => c.match(url.pathname));
          if (cached) return cached;
          return res;
        }
      }
      return res;
    } catch {
      const fallback = await matchCachedShell(url.pathname);
      if (fallback) return fallback;
      return Response.error();
    }
  },
);

// JS / CSS / Worker same-origin non precachati → CacheFirst (URL hashati; cache ruotata per build).
registerRoute(
  ({ request, url }) =>
    (request.destination === "script" ||
      request.destination === "style" ||
      request.destination === "worker") &&
    url.origin === self.location.origin,
  new CacheFirst({
    cacheName: ASSET_CACHE,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 60 }),
    ],
  }),
);

// Immagini / font → CacheFirst.
registerRoute(
  ({ request }) => request.destination === "image" || request.destination === "font",
  new CacheFirst({
    cacheName: IMG_CACHE,
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 60 }),
    ],
  }),
);

/**
 * Fallback offline: se la navigazione fallisce e la URL richiesta non è in
 * cache, serviamo qualunque shell HTML disponibile della build attiva. L'app è
 * una SPA: una qualsiasi shell basta a bootstrappare React, che poi gestisce il
 * routing client-side leggendo lo stato da localStorage.
 */
setCatchHandler(async ({ request }) => {
  if (request.mode === "navigate") {
    const pathname = new URL(request.url).pathname;
    const hit = await matchCachedShell(pathname);
    if (hit) return hit;
  }
  return Response.error();
});
