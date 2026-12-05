// The page is built from this repository's own src/, which it imports as "@sds/...": no copy of the
// stats code lives here. Every setting below was tested in a scratch project before it was used
// (.cache/debug/web/browser-build/, 7 Nov 2026).
import { defineConfig, type Plugin } from "vite";
import fs from "node:fs";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..");

// The commit the page is built from, shown in its footer so that a report can name the build: GitHub's own on a
// workflow run, else the checkout's; empty where neither is there (a copy of the files with no .git).
function buildCommit(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execSync("git rev-parse HEAD", { cwd: repo, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
}

// The bundled packages' licences, written beside the page as plain text (third-party-licenses.txt, which the footer
// links): minifying strips their notices from the bundles. Vite's own build.license covers the page's bundle but not the
// worker's, which is built apart and holds slippi-js and its dependencies, so one set gathers both: the worker is built
// while the page's modules are transformed, before the page's bundle is written, where the file is emitted. Kept by
// package folder, so two versions of one package would each be listed. The set lives as long as the process: under
// `vite build --watch` a package dropped from a bundle stays listed until a restart (Vite keeps an unchanged worker's
// bundle between rebuilds, so the set cannot simply be cleared), which over-lists and never under-lists.
const bundledPackages = new Set<string>();
function gatherPackages(modules: Iterable<string>) {
  for (const raw of modules) {
    const id = raw.replace(/\\/g, "/").replace(/^\0/, "");
    const at = id.lastIndexOf("/node_modules/");
    if (at < 0) continue;
    const parts = id.slice(at + "/node_modules/".length).split("/");
    const name = parts[0].startsWith("@") ? `${parts[0]}/${parts[1]}` : parts[0];
    bundledPackages.add(`${id.slice(0, at)}/node_modules/${name}`);
  }
}
function licenceText(dir: string) {
  const file = fs.readdirSync(dir).find((f) => /^(licen[cs]e|copying)([.-]|$)/i.test(f));
  return file ? fs.readFileSync(path.join(dir, file), "utf8").trim() : null;
}
function thirdPartyLicences(emit: boolean): Plugin {
  return {
    name: "third-party-licences",
    apply: "build",
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) if (chunk.type === "chunk") gatherPackages(Object.keys(chunk.modules));
      if (!emit) return;
      const parts = [
        "Third-party licences",
        "",
        "This page is slippi-doubles-stats (LGPL-3.0-or-later; its source and licence texts at the repository the page's",
        "footer links). Its bundles include the packages below, each under its own licence, given here as each ships it.",
        "Frame data in it comes in part from SmashWiki (CC BY-SA 4.0) and libmelee (LGPL-3.0): README.md, License.",
      ];
      const listed = [...bundledPackages].map((dir) => ({ dir, pkg: JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")) }));
      listed.sort((a, b) => a.pkg.name.localeCompare(b.pkg.name) || String(a.pkg.version).localeCompare(String(b.pkg.version)));
      for (const { dir, pkg } of listed) {
        // An old package.json may give the licence as an object, { type, url }.
        const licence = typeof pkg.license === "string" ? pkg.license : (pkg.license?.type ?? "licence not stated");
        const text = licenceText(dir);
        parts.push("", "=".repeat(78), `${pkg.name} ${pkg.version} (${licence})`, "=".repeat(78), "");
        parts.push(text ?? `The package ships no licence file; its package.json states ${licence}.`);
      }
      this.emitFile({ type: "asset", fileName: "third-party-licenses.txt", source: `${parts.join("\n")}\n` });
    },
  };
}

export default defineConfig({
  // Relative asset URLs, so that the built page works from any folder or host path.
  base: "./",
  plugins: [react(), thirdPartyLicences(true)],
  // src/ reads its ablation switches off process.env (SDS_*), and a page always runs the defaults.
  // Vite's build replaces process.env with {} by itself; its dev server does not, and without this
  // the worker dies on its first read ("process is not defined", src/framedata.mjs).
  define: {
    "process.env": "{}",
    __BUILD_COMMIT__: JSON.stringify(buildCommit()),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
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
  worker: { format: "es", plugins: () => [thirdPartyLicences(false)] },
  // The dev server serves src/ from outside this folder.
  server: { fs: { allow: [repo] } },
  build: { target: "es2022", sourcemap: true },
});
