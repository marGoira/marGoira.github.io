import { readFileSync } from "node:fs";
import { defineConfig } from "vite";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));

// In local development, /api calls are proxied to the Azure Functions host (func start, port 7071).
export default defineConfig({
  // Relative paths: the same build works on GitHub Pages both at the root (xxx.github.io)
  // and in a subfolder (xxx.github.io/kantama/), on Static Web Apps and locally.
  base: "./",
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  server: {
    port: 5173,
    // CHANGELOG.md lives one folder up, in the repo root
    fs: { allow: [".."] },
    proxy: {
      "/api": "http://localhost:7071",
    },
  },
  build: {
    target: "es2022",
    outDir: "dist",
  },
});
