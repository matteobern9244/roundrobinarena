import { defineConfig } from "vitest/config";

// Senza questo file Vitest userebbe `vite.config.ts`, dove il plugin di Nitro impedisce ai test di
// importare React («Cannot find module»). Ai test basta l'alias `@/*`.
export default defineConfig({
  resolve: { tsconfigPaths: true },
});
