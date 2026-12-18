import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

/** GitHub Pages serves /docs as-is only when Jekyll is disabled. */
function nojekyll(): Plugin {
  return {
    name: "skylift-nojekyll",
    apply: "build",
    closeBundle() {
      const dir = resolve("docs");
      mkdirSync(dir, { recursive: true });
      writeFileSync(resolve(dir, ".nojekyll"), "");
    },
  };
}

export default defineConfig({
  base: "./",
  build: { outDir: "docs" },
  plugins: [nojekyll()],
  server: { host: "0.0.0.0", port: 5173 },
  preview: { host: "0.0.0.0", port: 4173 },
});
