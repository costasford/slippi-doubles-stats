// A holder transfer on the frame the grab connects.
//
// The holder transfer (OUTSTANDING.md 2e, "The holder transfer" and "Transfer frames") puts the
// holder's slot-1 hitbox on the fighter they hold when the holder is launched, and the hit on the
// holder, halved, on the held fighter too; resolveViaTransferFrame credits the hit's striker. It asks
// for the victim held on the frame before. The residue ledger's 20260625T201158 f5220 is the same on
// the grab's own frame: a Captain Falcon's grab caught a Samus as a Jigglypuff down aerial hit him for
// 1.82, and she took half of it and the grab's 2, launched by the grab's slot-1 hitbox; the holder's
// lastAttackLanded moved to 1, the grab, as ftColl_8007891C books the transfer.
//
// This asks, of every labelled hit, whether a fighter beside the victim (30 units) was in a grab
// (Catch through CatchDashPull, 212-215) the frame before, was hit and knocked into a damage state on
// the frame, and moved their lastAttackLanded to 1 -- and if so whether the victim's damage is half the
// holder's plus the grab's slot-1 damage (getHoldTransfer), or half alone where that half is 6 or more,
// and whom the record names: the holder's striker (the record for the holder's own hit), the holder,
// or somebody else.
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash (scripts/lib/replay-label.mjs).
//
// Usage: node scripts/probe-grab-frame-transfer.mjs [--from N --limit N] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import { getHoldTransfer } from "../src/framedata.mjs";
import { charactersOnFrame } from "../src/replayFlags.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const { characters } = createRequire(import.meta.url)("@slippi/slippi-js/node");
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 1700);
const LIMIT = opt("--limit", 3000);
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const GRABBING = [212, 213, 214, 215];
const inDamage = (s) => s >= 0x4b && s <= 0x5b;
const TOLERANCE = 0.011;

const tally = new Map();
const bump = (key) => tally.set(key, (tally.get(key) ?? 0) + 1);
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const settingsChars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const nameOn = (frame, j) => characters.getCharacterInfo(charactersOnFrame(frame, settingsChars).get(j))?.name;
  for (const k of Object.keys(F).map(Number)) {
    for (const h of idxs) {
      const hn = F[k]?.players?.[h]?.post;
      const hw = F[k - 1]?.players?.[h]?.post;
      if (!hn || !hw || !GRABBING.includes(hw.actionStateId) || !inDamage(hn.actionStateId)) continue;
      const holderDamage = hitDamage(hn, hw);
      if (!(holderDamage > 0.001) || hn.lastAttackLanded !== 1) continue;
      const transfer = getHoldTransfer(nameOn(F[k - 1], h), hw.actionStateId);
      if (!transfer) continue;
      const striker = attackerByInstance(F, k, h, idxs);
      for (const v of idxs) {
        if (v === h) continue;
        const vn = F[k].players[v]?.post;
        const vw = F[k - 1].players[v]?.post;
        if (!vn || !vw || Math.hypot(vn.positionX - hn.positionX, vn.positionY - hn.positionY) > 30) continue;
        const damage = hitDamage(vn, vw);
        if (!(damage > 0.001)) continue;
        const truth = attackerByInstance(F, k, v, idxs);
        if (truth == null || truth === v) continue;
        const half = holderDamage * 0.5;
        const fits = half >= 6 ? Math.abs(damage - half) < TOLERANCE : transfer.damages.some((d) => Math.abs(damage - half - d) < TOLERANCE);
        const who = truth === striker ? "the holder's striker" : truth === h ? "the holder" : "somebody else";
        bump(`victim's damage ${fits ? "half + the grab's" : "something else"} | record names ${who}`);
        if (fits || who !== "the holder") lines.push(`${fits ? "fits" : "other"} ${replayLabel(path.basename(file))} f${k} P${v} +${damage.toFixed(2)}: holder P${h} ${nameOn(F[k - 1], h)} st${hw.actionStateId} took ${holderDamage.toFixed(2)} from P${striker}; record P${truth}`);
      }
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}; a holder hit on the frame their grab connected, and a victim beside them`);
for (const [key, n] of [...tally].sort()) console.log(`  ${key.padEnd(70)} ${String(n).padStart(5)}`);
for (const line of lines.slice(0, 40)) console.log("  " + line);
if (lines.length > 40) console.log(`  ... and ${lines.length - 40} more`);
