export type ManifestEntry = string | { url: string; revision?: string | null };

const ASSET_PATH_RE = /(?:["'(])\/(assets\/[A-Za-z0-9._/-]+)/g;

/** Rimuove eventuali `/` iniziali per confrontare gli URL in modo uniforme. */
export function normalizeManifestUrl(url: string): string {
  return url.replace(/^\/+/, "");
}

/** Restituisce l'insieme degli URL normalizzati presenti nel precache manifest. */
export function manifestUrlSet(entries: readonly ManifestEntry[]): ReadonlySet<string> {
  const urls = new Set<string>();
  for (const entry of entries) {
    const raw = typeof entry === "string" ? entry : entry.url;
    urls.add(normalizeManifestUrl(raw));
  }
  return urls;
}

/**
 * Calcola un identificatore deterministico della build (8 cifre hex FNV-1a 32-bit)
 * a partire dagli URL e revisioni del precache manifest.
 */
export function buildIdFromManifest(entries: readonly ManifestEntry[]): string {
  const normalized = entries
    .map((entry) => {
      if (typeof entry === "string") {
        return `${normalizeManifestUrl(entry)}@`;
      }
      return `${normalizeManifestUrl(entry.url)}@${entry.revision ?? ""}`;
    })
    .sort();

  let hash = 0x811c9dc5;
  for (const item of normalized) {
    for (let i = 0; i < item.length; i += 1) {
      hash ^= item.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    hash ^= 0x0a;
    hash = Math.imul(hash, 0x01000193);
  }

  return (hash >>> 0).toString(16).padStart(8, "0");
}

/** Estrae tutti i percorsi `/assets/...` unici referenziati nell'HTML (senza `/` iniziale). */
export function extractAssetPaths(html: string): string[] {
  const seen = new Set<string>();
  for (const match of html.matchAll(ASSET_PATH_RE)) {
    const assetPath = match[1];
    if (assetPath) seen.add(assetPath);
  }
  return [...seen];
}

/**
 * Vero se l'HTML contiene almeno un asset `/assets/...` e tutti quelli referenziati
 * appartengono al precache manifest della build corrente.
 */
export function htmlMatchesManifest(html: string, precachedUrls: ReadonlySet<string>): boolean {
  const paths = extractAssetPaths(html);
  return paths.length > 0 && paths.every((p) => precachedUrls.has(p));
}
