// The page is built from this repository's own src/, which it imports as "@sds/...": no copy of the
// stats code lives here. Every setting below was tested in a scratch project before it was used
// (.cache/debug/web/browser-build/, 7 Nov 2026).
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..");

export default defineConfig({
  // Relative asset URLs, so that the built page works from any folder or host path.
  base: "./",
  plugins: [react()],
  // src/ reads its ablation switches off process.env (SDS_*), and a page always runs the defaults.
  // Vite's build replaces process.env with {} by itself; its dev server does not, and without this
  // the worker dies on its first read ("process is not defined", src/framedata.mjs).
  define: { "process.env": "{}" },
  resolve: {
    alias: [
      { find: "@sds", replacement: path.join(repo, "src") },
      // src/replayFlags.mjs reads a path through node:fs; the page passes bytes, so fs is never
      // called. The stub only stands in for the import.
      { find: "node:fs", replacement: path.join(here, "src/shims/empty-fs.js") },
      // slippi-js compares the replay's version string on every frame update; the shim keeps each
      // answer (src/shims/semver-memo.js). Matched exactly, so the shim's own semver/functions/*
      // imports reach the real package.
      { find: /^semver$/, replacement: path.join(here, "src/shims/semver-memo.js") },
    ],
    // One copy of slippi-js for the worker and src/ alike (a second costs about 560 kB).
    dedupe: ["@slippi/slippi-js"],
  },
  worker: { format: "es" },
  // The dev server serves src/ from outside this folder.
  server: { fs: { allow: [repo] } },
  build: { target: "es2022", sourcemap: true },
});
