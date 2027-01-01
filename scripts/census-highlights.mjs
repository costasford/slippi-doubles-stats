// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.
//
// How the page's highlights (src/highlights.mjs) fall over a collection: whether any game throws, how often each kind
// is picked, how long the clips run, and whether every clip lies inside its game's frames and every key it names is the
// page's own. Promoted from the planning census, .cache/debug/highlights/census.mjs, on 1 Jan 2027.
//
// Each replay is read the way the page and the CLI read it, statsFromReplay then gameTimeline, off the replay itself
// rather than the frame cache, so what is measured is what ships. Prints replay labels (Slippi's timestamp, or a hash
// of a renamed file: scripts/lib/replay-label.mjs), never a player's name.
//
// Usage:
//   node scripts/census-highlights.mjs <root> [--every N] [--index <file>] [--shard k/n] --out <file.jsonl>
//       one JSON line per replay of <root>, in walk order (scripts/lib/replay-index.mjs), every Nth only with --every,
//       this shard's share only with --shard (replays whose place in the chosen list is k mod n)
//   node scripts/census-highlights.mjs --summary <file.jsonl>...
//       the figures: throws, counts per kind, clip lengths, clips out of bounds, keys not the page's
import fs from "node:fs";
import { SlippiGame } from "@slippi/slippi-js/node";
import { statsFromReplay } from "../src/statsFromReplay.mjs";
import { gameTimeline } from "../src/timeline.mjs";
import { gameHighlights, partsOf, KINDS, FIRST_FRAME } from "../src/highlights.mjs";
import { replayIndex } from "./lib/replay-index.mjs";

const args = process.argv.slice(2);
const opt = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : null;
};

function censusOne(row, set) {
  const out = { set, i: row.i, label: row.label, isTeams: row.isTeams, players: row.players.length };
  try {
    const read = statsFromReplay(row.file, SlippiGame);
    if (!read?.stats) return { ...out, skipped: "no settings or stats" };
    const { game, settings, stats } = read;
    const frames = game.getFrames();
    const t = gameTimeline(frames, settings, stats);
    const hs = gameHighlights(frames, settings, stats, t);
    const punishKeys = new Set(stats.conversions.map((c) => `${c.playerIndex}:${c.startFrame}`));
    const killKeys = new Set(stats.knockouts.map((k) => `${k.victimIndex}:${k.frame}`));
    const problems = [];
    for (const h of hs) {
      for (const [a, b] of h.clips) if (!(Number.isInteger(a) && Number.isInteger(b) && a >= FIRST_FRAME && b <= t.lastFrame && a < b)) problems.push(`clip ${a}-${b} of ${h.key}`);
      for (const p of partsOf(h)) {
        if (p.punish && !punishKeys.has(p.punish)) problems.push(`punish ${p.punish} of ${p.key}`);
        if (p.kill && !killKeys.has(p.kill)) problems.push(`kill ${p.kill} of ${p.key}`);
        for (const [a, b] of p.clips) if (!(Number.isInteger(a) && Number.isInteger(b) && a >= FIRST_FRAME && b <= t.lastFrame && a < b)) problems.push(`clip ${a}-${b} of part ${p.key}`);
      }
    }
    return {
      ...out,
      ending: stats.result.ending,
      twoTeamsOfTwo: stats.outnumbered != null,
      lastFrame: t.lastFrame,
      highlights: hs.map((h) => ({ kinds: h.kinds, clips: h.clips, parts: partsOf(h).map((p) => ({ kind: p.kinds[0], score: p.score, clips: p.clips })) })),
      problems,
    };
  } catch (e) {
    return { ...out, error: String(e?.stack ?? e) };
  }
}

const pct = (sorted, q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : null);
const lengths = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length ? `n ${s.length}, p50 ${pct(s, 0.5)}f, p90 ${pct(s, 0.9)}f, max ${s.at(-1)}f` : "n 0";
};

function summary(files) {
  const rows = files.flatMap((f) => fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)));
  const lines = [`census-highlights summary, ${new Date().toISOString().slice(0, 10)}, over ${files.length} file(s)`];
  for (const set of [...new Set(rows.map((r) => r.set))]) {
    const mine = rows.filter((r) => r.set === set);
    const read = mine.filter((r) => !r.error && !r.skipped);
    const errors = mine.filter((r) => r.error);
    const teams = read.filter((r) => r.twoTeamsOfTwo);
    lines.push("", `== ${set}: ${mine.length} replays, ${read.length} read, ${errors.length} threw, ${mine.filter((r) => r.skipped).length} skipped; ${teams.length} of two teams of two`);
    lines.push(`endings: ${JSON.stringify(Object.entries(read.reduce((m, r) => ((m[r.ending] = (m[r.ending] ?? 0) + 1), m), {})))}`);
    for (const kind of KINDS) {
      const games = read.filter((r) => r.highlights.some((h) => h.parts.some((p) => p.kind === kind)));
      const parts = read.flatMap((r) => r.highlights.flatMap((h) => h.parts.filter((p) => p.kind === kind)));
      lines.push(`  ${kind.padEnd(15)} in ${games.length} games (${teams.filter((r) => games.includes(r)).length} of the two-teams-of-two); its clips: ${lengths(parts.flatMap((p) => p.clips.map(([a, b]) => b - a)))}`);
    }
    const hs = read.flatMap((r) => r.highlights);
    lines.push(`highlights ${hs.length} (${(hs.length / Math.max(1, read.length)).toFixed(2)} a game); merged ${hs.filter((h) => h.kinds.length > 1).length}: ${JSON.stringify(Object.entries(hs.filter((h) => h.kinds.length > 1).reduce((m, h) => ((m[h.kinds.join("+")] = (m[h.kinds.join("+")] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]))}`);
    lines.push(`every clip: ${lengths(hs.flatMap((h) => h.clips.map(([a, b]) => b - a)))}`);
    lines.push(`a highlight's clips together: ${lengths(hs.map((h) => h.clips.reduce((s, [a, b]) => s + b - a, 0)))}`);
    lines.push(`games with no highlight: ${read.filter((r) => !r.highlights.length).length} (${teams.filter((r) => !r.highlights.length).length} of the two-teams-of-two)`);
    const problems = read.filter((r) => r.problems.length);
    lines.push(`clips out of bounds or keys not the page's: ${problems.reduce((s, r) => s + r.problems.length, 0)} in ${problems.length} games`);
    for (const r of problems.slice(0, 20)) lines.push(`  ${r.label}: ${r.problems.slice(0, 5).join("; ")}`);
    for (const r of errors.slice(0, 20)) lines.push(`  threw ${r.label}: ${r.error.split("\n").slice(0, 3).join(" | ")}`);
  }
  return lines.join("\n");
}

if (args[0] === "--summary") {
  console.log(summary(args.slice(1)));
} else {
  const root = args[0];
  const out = opt("--out");
  if (!root || !out) throw new Error("usage: census-highlights.mjs <root> [--every N] [--index <file>] [--shard k/n] --out <file.jsonl>");
  const every = Number(opt("--every") ?? 1);
  const [k, n] = (opt("--shard") ?? "0/1").split("/").map(Number);
  const rows = (opt("--index") ? replayIndex(root, opt("--index")) : replayIndex(root)).filter((r) => r.i % every === 0).filter((_, j) => j % n === k);
  fs.writeFileSync(out, "");
  const set = every > 1 ? `${root} every ${every}th` : root;
  const started = Date.now();
  for (const row of rows) fs.appendFileSync(out, JSON.stringify(censusOne(row, set)) + "\n");
  console.log(`${rows.length} replays of ${set} (shard ${k}/${n}) in ${Math.round((Date.now() - started) / 1000)} s -> ${out}`);
}
