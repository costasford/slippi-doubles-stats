// A Link's or Young Link's bomb exploding beside a hit: which frame of the explosion it lands on, and whom the record
// names.
//
// Both bombs play one state table (it_803F6888, itlinkbomb.c; both kinds' entries in it/it_3F2F.c, at 79b13a3), whose
// state 5, the explosion, plays the article's description 2. Off the disc (article 0 of PlLk.dat and PlCl.dat, its
// description 2's script command by command): Link's explosion makes one hitbox of 4 at its first frame and shrinks it;
// Young Link's loops three times over clearing its hitboxes, waiting 2 frames, making a hitbox of 2 and waiting 1 -- a
// fresh hitbox each pass, so it can hit a fighter three times, at the explosion's frames 2, 5 and 8 (the script walk's
// frames; after the explosion's 1st, 4th and 7th Anims in fact, its lifetimer at 79, 76 and 73 -- read 8 Nov 2026,
// OUTSTANDING.md 2e, "A Link's and Young Link's bomb's explosion window, read off its clock -- checked, not built").
// 20230102T173136 f213, f216 and f219: a Peach took 2.00 three times, three frames apart, beside a Young Link's bomb in
// state 5, lastHitBy naming the Young Link -- answered by the projectile rule for a Sheik whose needle was beside her.
//
// This takes every hit with real damage where a bomb (item kinds 58 and 59, Link_Bomb and CLink_Bomb in it/forward.h)
// is in state 5 within 25 units of the victim on the frame or the one before, and counts by the bomb's kind, the hit's
// damage, how many frames the bomb had been exploding, whether the victim froze afresh, whether the record names the
// bomb's owner, and how an answers directory has it.
//
// Reads the frame cache. Usage: node scripts/probe-bomb-explosion.mjs <answers dirs, comma-separated> [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayIndex, replaysWith } from "./lib/replay-index.mjs";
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
const [answersDir, folder] = plain;
const ROOT = folder ?? "D:/Slippi/doubles";
const answers = new Map();
for (const d of (answersDir ?? "").split(",").filter(Boolean)) for (const f of fs.readdirSync(d)) for (const a of JSON.parse(fs.readFileSync(path.join(d, f), "utf8"))) answers.set(`${a[0]}:${a[1]}:${a[2]}`, a);
const dir = fc.cacheDir(path.join(here, ".."));
const BOMBS = { 58: "Link's", 59: "Young Link's" };
const EXPLODING = 5;
const RADIUS = 25;
const tally = new Map();
const lines = [];
// Only the replays with a Link or a Young Link in them, from the index (scripts/lib/replay-index.mjs), in walk order.
for (const { file } of replaysWith(replayIndex(ROOT).slice(FROM, LIMIT), "Link", "Young Link")) {
  const g = fc.read(dir, file);
  if (!g?.frames) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const label = replayLabel(path.basename(file));
  const stamp = label.match(/\d{8}T\d{6}/)?.[0];
  const frames = Object.keys(F).map(Number).sort((a, b) => a - b);
  // The first frame each bomb is seen exploding, by its spawn id.
  const explodedAt = new Map();
  for (const k of frames) for (const it of F[k].items ?? []) if (BOMBS[it.typeId] && it.state === EXPLODING && !explodedAt.has(it.spawnId)) explodedAt.set(it.spawnId, k);
  if (!explodedAt.size) continue;
  for (const k of frames) {
    if (!F[k - 1]) continue;
    const bombs = [...(F[k].items ?? []), ...(F[k - 1].items ?? [])].filter((it) => BOMBS[it.typeId] && it.state === EXPLODING);
    if (!bombs.length) continue;
    for (const v of idxs) {
      const now = F[k].players[v]?.post, was = F[k - 1].players[v]?.post;
      if (!now || !was) continue;
      const d = hitDamage(now, was);
      if (!(d > 0.5)) continue;
      const near = bombs.filter((it) => Math.hypot(it.positionX - was.positionX, it.positionY - was.positionY) <= RADIUS);
      if (!near.length) continue;
      const bomb = near[0];
      const fresh = (now.hitlagRemaining ?? 0) > 0 && !(was.hitlagRemaining > 0 && now.hitlagRemaining === was.hitlagRemaining - 1);
      const truth = attackerByInstance(F, k, v, idxs) ?? (now.lastHitBy != null && now.lastHitBy < 4 ? now.lastHitBy : null);
      const a = answers.get(`${stamp}:${k}:${v}`);
      const verdict = !a ? "unscored" : a[5] == null ? "open" : a[5] === a[4] ? "right" : "wrong";
      const who = truth === bomb.owner ? "the owner" : truth == null ? "nobody" : "another";
      const owners = new Set(near.map((it) => it.owner));
      const key = `${BOMBS[bomb.typeId]} | ${d.toFixed(2)} | exploding ${k - explodedAt.get(bomb.spawnId)} | ${fresh ? "froze" : "no freeze"}${owners.size > 1 ? " | two owners" : ""} | record names ${who} | ${verdict}`;
      tally.set(key, (tally.get(key) ?? 0) + 1);
      if (LIST) lines.push(`${verdict} ${label} f${k} P${v} +${d.toFixed(2)} hl${was.hitlagRemaining}->${now.hitlagRemaining}; ${BOMBS[bomb.typeId]} bomb of P${bomb.owner}, exploding ${k - explodedAt.get(bomb.spawnId)}, ${Math.hypot(bomb.positionX - was.positionX, bomb.positionY - was.positionY).toFixed(1)} off; truth ${truth == null ? "-" : "P" + truth}${a?.[5] != null ? ` answer P${a[5]} by ${a[6]}` : ""}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT === Infinity ? "end" : LIMIT}: hits beside a bomb exploding, within ${RADIUS} units`);
for (const [k, n] of [...tally].sort()) console.log(`  ${k.padEnd(100)} ${n}`);
for (const l of lines) console.log("  " + l);
