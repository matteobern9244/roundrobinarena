import { describe, expect, it } from "vitest";

import {
  buildIdFromManifest,
  extractAssetPaths,
  htmlMatchesManifest,
  manifestUrlSet,
  normalizeManifestUrl,
  type ManifestEntry,
} from "./sw-cache";

describe("normalizeManifestUrl", () => {
  it("rimuove gli slash iniziali", () => {
    expect(normalizeManifestUrl("/assets/index-abc.js")).toBe("assets/index-abc.js");
    expect(normalizeManifestUrl("///manifest.webmanifest")).toBe("manifest.webmanifest");
    expect(normalizeManifestUrl("assets/styles-123.css")).toBe("assets/styles-123.css");
  });
});

describe("manifestUrlSet", () => {
  it("normalizza stringhe e oggetti con o senza slash iniziale", () => {
    const entries: ManifestEntry[] = [
      "/manifest.webmanifest",
      { url: "assets/index-abc.js", revision: null },
      { url: "/assets/styles-123.css", revision: "rev1" },
    ];
    const urls = manifestUrlSet(entries);
    expect(urls.has("manifest.webmanifest")).toBe(true);
    expect(urls.has("assets/index-abc.js")).toBe(true);
    expect(urls.has("assets/styles-123.css")).toBe(true);
    expect(urls.size).toBe(3);
  });
});

describe("buildIdFromManifest", () => {
  it("è deterministico indipendentemente dall'ordine delle voci", () => {
    const a: ManifestEntry[] = [
      { url: "assets/index-1.js", revision: null },
      { url: "manifest.webmanifest", revision: "aaa" },
      "assets/styles-1.css",
    ];
    const b: ManifestEntry[] = [
      "assets/styles-1.css",
      { url: "manifest.webmanifest", revision: "aaa" },
      { url: "assets/index-1.js", revision: null },
    ];
    const idA = buildIdFromManifest(a);
    const idB = buildIdFromManifest(b);
    expect(idA).toMatch(/^[0-9a-f]{8}$/);
    expect(idA).toBe(idB);
  });

  it("cambia quando varia un hash di asset o una revisione", () => {
    const base: ManifestEntry[] = [
      { url: "assets/index-aaa.js", revision: null },
      { url: "manifest.webmanifest", revision: "rev1" },
    ];
    const changedAsset: ManifestEntry[] = [
      { url: "assets/index-bbb.js", revision: null },
      { url: "manifest.webmanifest", revision: "rev1" },
    ];
    const changedRevision: ManifestEntry[] = [
      { url: "assets/index-aaa.js", revision: null },
      { url: "manifest.webmanifest", revision: "rev2" },
    ];
    expect(buildIdFromManifest(base)).not.toBe(buildIdFromManifest(changedAsset));
    expect(buildIdFromManifest(base)).not.toBe(buildIdFromManifest(changedRevision));
  });

  it("gestisce lista vuota senza errori", () => {
    expect(buildIdFromManifest([])).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe("extractAssetPaths", () => {
  it("estrae percorsi unici da link, script e import rimuovendo query string", () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <link rel="stylesheet" href="/assets/styles-BHh0uhed.css?v=1" />
          <link rel="modulepreload" href="/assets/index-CoS5egIX.js" />
        </head>
        <body>
          <script type="module" src="/assets/index-CoS5egIX.js"></script>
          <script>import('/assets/routes-C1SeRhmt.js');</script>
        </body>
      </html>
    `;
    expect(extractAssetPaths(html)).toEqual([
      "assets/styles-BHh0uhed.css",
      "assets/index-CoS5egIX.js",
      "assets/routes-C1SeRhmt.js",
    ]);
  });
});

describe("htmlMatchesManifest", () => {
  const precached = manifestUrlSet([
    { url: "assets/styles-AAA.css", revision: null },
    { url: "assets/index-AAA.js", revision: null },
  ]);

  it("restituisce true se tutti gli asset nell'HTML sono nel manifest", () => {
    const html =
      '<link rel="stylesheet" href="/assets/styles-AAA.css"><script src="/assets/index-AAA.js"></script>';
    expect(htmlMatchesManifest(html, precached)).toBe(true);
  });

  it("restituisce false se almeno un asset appartiene a una build diversa", () => {
    const html =
      '<link rel="stylesheet" href="/assets/styles-AAA.css"><script src="/assets/index-BBB.js"></script>';
    expect(htmlMatchesManifest(html, precached)).toBe(false);
  });

  it("restituisce false se l'HTML non contiene alcun asset", () => {
    expect(htmlMatchesManifest("<html><body>vuoto</body></html>", precached)).toBe(false);
  });
});
