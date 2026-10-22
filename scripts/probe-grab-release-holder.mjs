// A held fighter let go as the holder is hit: is the holder the nearest fighter in a grab state, or the one the game says
// is holding somebody?
//
// resolveViaGrabRelease takes the nearest fighter in a grab state (Catch to ThrowLw) the frame before as the holder, and
// answers only if they have left it. A fighter reaching for a grab (Catch, CatchDash) holds nobody, and can be nearer:
// 20220409T000443 f5296, a Pikachu held by a Fox took the Fox's grab figure, 2.00, with no freeze as the Fox was hit,
// lastHitBy naming the Fox; a Jigglypuff reaching for a grab 7 units off was nearer than the Fox at 13, and the rule,
// finding her still reaching, declined. The game's own word that a fighter is holding somebody is the post-frame's third
// flag byte, 0x04 (holdingSomebody, src/resolveAttacker.mjs; x221B_b5, src/replayFlags.mjs).
//
// This takes every hit with real damage on a fighter held the frame before and not now, with no fresh freeze, and counts
// how the rule's holder and the holder by the bit compare with the record.
//
// Reads the frame cache. Usage: node scripts/probe-grab-release-holder.mjs [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import { flagByte } from "../src/replayFlags.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 0);
const LIMIT = opt("--limit", Infinity);
const LIST = args.includes("--list");
const plain = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]));
const ROOT = plain[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const HELD = [0xdf, 0xe8];
const GRABBING = [0xd4, 0xde];
const inRange = (s, [lo, hi]) => s >= lo && s <= hi;
const holding = (post) => post?.stateFlags != null && (flagByte(post.stateFlags, 3) & 0x04) !== 0;
const fresh = (now, was) => (now.hitlagRemaining ?? 0) > 0 && !(was.hitlagRemaining > 0 && now.hitlagRemaining === was.hitlagRemaining - 1);
const tally = new Map();
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.frames) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const label = replayLabel(path.basename(file));
  for (const k of Object.keys(F).map(Number)) {
    const prev = F[k - 1];
    if (!prev) continue;
    for (const v of idxs) {
      const now = F[k].players[v]?.post, before = prev.players[v]?.post;
      if (!now || !before || !inRange(before.actionStateId, HELD) || inRange(now.actionStateId, HELD) || fresh(now, before) || !(hitDamage(now, before) > 0.001)) continue;
      const grabbing = idxs.filter((o) => o !== v && inRange(prev.players[o]?.post?.actionStateId ?? -1, GRABBING));
      if (!grabbing.length) continue;
      const dist = (o) => Math.hypot(prev.players[o].post.positionX - before.positionX, prev.players[o].post.positionY - before.positionY);
      const nearest = [...grabbing].sort((a, b) => dist(a) - dist(b))[0];
      const letGo = (o) => o != null && !inRange(F[k].players[o]?.post?.actionStateId ?? -1, GRABBING);
      const rule = letGo(nearest) ? nearest : null;
      const carried = grabbing.some((o) => prev.players[o].post.stateFlags != null);
      const byBit = grabbing.filter((o) => holding(prev.players[o].post));
      const bitHolder = byBit.length === 1 ? byBit[0] : null;
      const bit = letGo(bitHolder) ? bitHolder : null;
      const truth = attackerByInstance(F, k, v, idxs) ?? (now.lastHitBy != null && now.lastHitBy < 4 ? now.lastHitBy : null);
      const say = (x) => (x == null ? "none" : truth == null ? "unscored" : x === truth ? "the record's" : "another");
      const key = `${carried ? "bit carried" : "no bit"} | the rule's holder: ${say(rule)} | the bit's: ${say(bit)}`;
      tally.set(key, (tally.get(key) ?? 0) + 1);
      if (LIST && rule !== bit) lines.push(`${key} | ${label} f${k} P${v} +${hitDamage(now, before).toFixed(2)}; nearest P${nearest} st${prev.players[nearest].post.actionStateId} ${dist(nearest).toFixed(0)} off; by the bit ${byBit.map((o) => `P${o} st${prev.players[o].post.actionStateId} ${dist(o).toFixed(0)} off`).join(", ") || "-"}; truth ${truth == null ? "-" : "P" + truth}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT === Infinity ? "end" : LIMIT}: a held fighter let go with damage and no fresh freeze`);
for (const [k, n] of [...tally].sort()) console.log(`  ${k.padEnd(90)} ${n}`);
for (const l of lines) console.log("  " + l);
