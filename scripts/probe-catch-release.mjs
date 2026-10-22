// A grab that catches on the frame its grabber is launched: is the caught fighter let go at once, with the grab's damage?
//
// When a holder is launched, the fighter they hold, if not hit, is let go with the holder's slot-1 damage and the
// credit the holder's, and no freeze (OUTSTANDING.md 2e, "Transfer frames"; ftCo_800DCFD4). 20221226T152443 f4703: a
// Marth reaching for a grab (Catch, 212) was hit for 7.00, and a Dr. Mario beside him, never shown held, took 2.00 with
// no freeze, lastHitBy naming the Marth -- Marth's grab transfer is 2, unstaled (getHoldTransfer). Read as the grab
// catching and the release following on the same frame.
//
// This takes every hit with real damage and no fresh freeze where some other fighter was reaching for a grab (Catch,
// CatchPull, CatchDash, CatchDashPull) the frame before within 25 units and was hurt on this frame, and asks whether the
// damage is that grab's transfer, and whom the record names, and how an answers directory has it.
//
// Reads the frame cache. Usage: node scripts/probe-catch-release.mjs <answers dir> [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { characters } from "@slippi/slippi-js";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import { getHoldTransfer } from "../src/framedata.mjs";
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
const [answersDir, folder] = plain;
const ROOT = folder ?? "D:/Slippi/doubles";
const answers = new Map();
for (const d of (answersDir ?? "").split(",").filter(Boolean)) for (const f of fs.readdirSync(d)) for (const a of JSON.parse(fs.readFileSync(path.join(d, f), "utf8"))) answers.set(`${a[0]}:${a[1]}:${a[2]}`, a);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const REACHING = [212, 213, 214, 215];
const tally = new Map();
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.frames) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const nameOf = new Map(g.settings.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name]));
  const label = replayLabel(path.basename(file));
  const stamp = label.match(/\d{8}T\d{6}/)?.[0];
  for (const k of Object.keys(F).map(Number)) {
    if (!F[k - 1]) continue;
    for (const v of idxs) {
      const now = F[k].players[v]?.post, was = F[k - 1].players[v]?.post;
      if (!now || !was) continue;
      const d = hitDamage(now, was);
      if (!(d > 0.5)) continue;
      const fresh = (now.hitlagRemaining ?? 0) > 0 && !(was.hitlagRemaining > 0 && now.hitlagRemaining === was.hitlagRemaining - 1);
      if (fresh) continue;
      const grabbers = idxs.filter((g2) => {
        if (g2 === v) return false;
        const a = F[k].players[g2]?.post, b = F[k - 1].players[g2]?.post;
        return a && b && REACHING.includes(b.actionStateId) && hitDamage(a, b) > 0.001 && Math.hypot(b.positionX - was.positionX, b.positionY - was.positionY) <= 25;
      });
      if (!grabbers.length) continue;
      const g2 = grabbers[0];
      const transfer = getHoldTransfer(nameOf.get(g2), F[k - 1].players[g2].post.actionStateId);
      const fits = !!transfer && transfer.damages.some((t) => Math.abs(t - d) <= 0.011);
      const truth = attackerByInstance(F, k, v, idxs) ?? (now.lastHitBy != null && now.lastHitBy < 4 ? now.lastHitBy : null);
      const a = answers.get(`${stamp}:${k}:${v}`);
      const verdict = !a ? "unscored" : a[5] == null ? "open" : a[5] === a[4] ? "right" : "wrong";
      const who = truth === g2 ? "the grabber" : truth == null ? "nobody" : "another";
      const key = `damage ${fits ? "is" : "not"} the grab's transfer | record names ${who} | ${verdict}`;
      tally.set(key, (tally.get(key) ?? 0) + 1);
      if (LIST && (verdict !== "right" || !fits)) lines.push(`${verdict} ${label} f${k} P${v} +${d.toFixed(2)} hl${was.hitlagRemaining}->${now.hitlagRemaining}; grabber P${g2} (${nameOf.get(g2)}) st${F[k - 1].players[g2].post.actionStateId} transfer ${JSON.stringify(transfer?.damages)}; truth ${truth == null ? "-" : "P" + truth}${a?.[5] != null ? ` answer P${a[5]} by ${a[6]}` : ""}`);
    }
  }
}
console.log(`replays ${FROM}-${LIMIT === Infinity ? "end" : LIMIT}: damage with no fresh freeze beside a grabber reaching for a grab, launched on the frame`);
for (const [k, n] of [...tally].sort()) console.log(`  ${k.padEnd(80)} ${n}`);
for (const l of lines.slice(0, 50)) console.log("  " + l);
