// Which items record their own hit, read off the frame cache.
//
// resolveViaItemSignature credits an item that changes state on the victim's hit frame within
// ITEM_SIGNATURE_RADIUS (20 units) of them, by a list of changes measured per item kind
// (ITEM_HIT_SIGNATURES; scripts/probe-item-hits.mjs measured it, parsing every replay). Of the
// residue ledger's item class (34 hits at 67b2fee), some are kinds the list does not hold and some are
// listed changes a little beyond the radius. This tallies, for every labelled hit on the scoreable
// replays where the victim froze fresh, each item within 40 units of the victim (on the hit frame or
// the one before) owned by somebody else: its kind, its state change across the hit frame, how far it
// was, and whether its owner is the attacker the attack-instance record names.
//
// Reads the frame cache. Usage: node scripts/probe-item-changes.mjs [--from N --limit N] [--kind K [--change C] [--list]] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance } from "../src/resolveAttacker.mjs";
import * as fc from "./lib/frame-cache.mjs";
import { replayLabel } from "./lib/replay-label.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 ? Number(args[i + 1]) : fallback;
};
const FROM = opt("--from", 1700);
const LIMIT = opt("--limit", 3000);
const KIND = opt("--kind", null);
const CHANGE = args.includes("--change") ? args[args.indexOf("--change") + 1] : null;
const LIST = args.includes("--list");
const lines = [];
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit", "--kind", "--change"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));
const fresh = (now, was) => (now?.hitlagRemaining ?? 0) > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;
const band = (d) => (d <= 20 ? "within 20" : d <= 25 ? "20-25" : d <= 30 ? "25-30" : "30-40");

const tally = new Map(); // "kind | change | band" -> { owner, other }
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  for (const k of Object.keys(F).map(Number)) {
    const prevItems = F[k - 1]?.items;
    const items = F[k]?.items;
    if (!items?.length && !prevItems?.length) continue;
    for (const v of idxs) {
      const now = F[k].players[v]?.post;
      const was = F[k - 1]?.players[v]?.post;
      if (!now || !was || !fresh(now, was) || !(hitDamage(now, was) > 0.001)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      const before = new Map((prevItems ?? []).map((it) => [it.spawnId, it]));
      const after = new Map((items ?? []).map((it) => [it.spawnId, it]));
      const ids = new Set([...before.keys(), ...after.keys()]);
      for (const id of ids) {
        const b = before.get(id);
        const a = after.get(id);
        const it = a ?? b;
        if (it.owner === v || !idxs.includes(it.owner) || (KIND != null && it.typeId !== KIND)) continue;
        const dA = a ? Math.hypot(a.positionX - now.positionX, a.positionY - now.positionY) : Infinity;
        const dB = b ? Math.hypot(b.positionX - was.positionX, b.positionY - was.positionY) : Infinity;
        const d = Math.min(dA, dB);
        if (d > 40) continue;
        const change = !b ? `new->${a.state}` : !a ? `${b.state}->gone` : b.state === a.state ? `${a.state}` : `${b.state}->${a.state}`;
        if (CHANGE != null && change !== CHANGE) continue;
        if (LIST) lines.push(`${replayLabel(path.basename(file))} f${k} P${v} +${hitDamage(now, was).toFixed(2)} hl ${now.hitlagRemaining}: kind ${it.typeId} ${change} at ${d.toFixed(1)}, owner P${it.owner}, record P${truth}${it.owner === truth ? "" : "  <-- not the owner"}`);
        const key = `${String(it.typeId).padStart(3)} | ${change.padEnd(8)} | ${band(d)}`;
        const row = tally.get(key) ?? { owner: 0, other: 0, damages: [] };
        if (it.owner === truth) {
          row.owner++;
          row.damages.push(hitDamage(now, was));
        } else row.other++;
        tally.set(key, row);
      }
    }
  }
}
console.log(`replays ${FROM}-${LIMIT}: items within 40 units of a fresh-frozen labelled victim, by kind, state change and distance; owner the record's attacker / somebody else`);
for (const line of lines) console.log("  " + line);
for (const [key, row] of [...tally].sort()) {
  const d = row.damages.sort((a, b) => a - b);
  const stats = d.length ? `  damage when the owner's: median ${d[Math.floor(d.length / 2)].toFixed(2)}, max ${d[d.length - 1].toFixed(2)}` : "";
  console.log(`  ${key.padEnd(34)} ${String(row.owner).padStart(6)} / ${String(row.other).padEnd(6)}${stats}`);
}
