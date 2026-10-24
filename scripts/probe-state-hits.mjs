// Where inside a state do its hits land, read off the frame cache?
//
// scripts/probe-hit-counters.mjs answers this by parsing every replay, and keys a hit to the state its attacker is in
// on the hit's frame -- which misses a trade, where the attacker is hurt on the frame their own hit lands and is in a
// damage state by then (20260804T171447 f4257: a Luigi in the flight of his Green Missile, state 351, hit by a thrown
// Captain Falcon's body for 6.00 as his missile hit the Falcon). This reads the frame cache, takes the game's own
// lastHitBy as the attacker, and keys a hit to the attacker's state and counter on the hit's frame, or on the frame
// before where the attacker was hurt on the hit's frame. A hit is a rise in the victim's percent, as there.
//
// Usage: node scripts/probe-state-hits.mjs <character> <state>[,<state>...] [--from N --limit N] [--list] [--out file] [folder]
// --out writes every hit counted, one JSON array a line: [replay, frame, victim, attacker, state, counter, damage, traded].
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { characters } from "@slippi/slippi-js";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";
import { replayIndex, replaysWith } from "./lib/replay-index.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const LIST = args.includes("--list");
const OUT = args.includes("--out") ? args[args.indexOf("--out") + 1] : null;
const plain = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit", "--out"].includes(args[i - 1]));
const [character, stateList, folder] = plain;
if (!character || !stateList) {
  console.error("usage: node scripts/probe-state-hits.mjs <character> <state>[,<state>...] [--from N --limit N] [--list] [folder]");
  process.exit(1);
}
const STATES = stateList.split(",").map(Number);
const ROOT = folder ?? "D:/Slippi/doubles";
const dir = fc.cacheDir(path.join(here, ".."));

const counts = new Map(STATES.map((s) => [s, new Map()]));
const lines = [];
const out = [];
let games = 0;
// Only the games with this character, asked of the replay index (scripts/lib/replay-index.mjs), in walk order.
for (const file of replaysWith(replayIndex(ROOT).slice(FROM, LIMIT), character).map((row) => row.file)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players) continue;
  const mine = g.settings.players.filter((p) => characters.getCharacterInfo(p.characterId)?.name === character).map((p) => p.playerIndex);
  if (!mine.length) continue;
  games++;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    if (!F[k - 1]) continue;
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1].players[v]?.post;
      if (!now || !was || !(now.percent > was.percent)) continue;
      const a = now.lastHitBy;
      if (!mine.includes(a) || a === v) continue;
      const an = F[k].players[a]?.post;
      const ab = F[k - 1].players[a]?.post;
      if (!an || !ab) continue;
      const hurt = hitDamage(an, ab) > 0.001;
      const at = hurt ? ab : an;
      if (!counts.has(at.actionStateId)) continue;
      const bucket = counts.get(at.actionStateId);
      const counter = Math.round(at.actionStateCounter);
      const damage = Number((now.percent - was.percent).toFixed(2));
      if (!bucket.has(counter)) bucket.set(counter, { hits: 0, traded: 0, damages: new Map() });
      const row = bucket.get(counter);
      row.hits++;
      if (hurt) row.traded++;
      row.damages.set(damage, (row.damages.get(damage) ?? 0) + 1);
      if (OUT) out.push(JSON.stringify([replayLabel(path.basename(file)), k, v, a, at.actionStateId, at.actionStateCounter, damage, hurt]));
      if (LIST) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${damage.toFixed(2)} by P${a} st${at.actionStateId}:${at.actionStateCounter.toFixed(1)}${hurt ? " (traded)" : ""}`);
    }
  }
}
console.log(`${games} games with a ${character}, replays ${FROM}-${LIMIT === Infinity ? "end" : LIMIT}\n`);
for (const s of STATES) {
  const bucket = counts.get(s);
  const total = [...bucket.values()].reduce((n, r) => n + r.hits, 0);
  console.log(`${character} state ${s}: ${total} hits`);
  for (const [counter, row] of [...bucket].sort((x, y) => x[0] - y[0])) {
    const top = [...row.damages].sort((x, y) => y[1] - x[1]).slice(0, 6);
    console.log(`   counter ${String(counter).padStart(3)}: ${String(row.hits).padStart(4)} hits${row.traded ? ` (${row.traded} traded)` : ""}   ${top.map(([d, n]) => `${d}x${n}`).join(" ")}`);
  }
  console.log("");
}
for (const line of lines.slice(0, 60)) console.log("  " + line);
if (OUT) fs.writeFileSync(OUT, out.join("\n") + "\n");
