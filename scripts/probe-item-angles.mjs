// What angle does each projectile launch its victim at?
//
// The launch-angle channel (OUTSTANDING.md 2c) reads a hitbox's angle off
// src/data/framedata-disc.json and compares it with the direction the victim
// actually went. That table is the fighters' subaction hitboxes, and a
// projectile's hitbox is not in it -- a laser's angle is nowhere on a Fox's
// animation data, because the laser is an item with its own. So on 48 of the 92
// labelled errors the channel has no angle for one side, and that is its largest
// remaining blind spot -- squarely in the population (nobodyConnected, no freeze
// to read) where it would otherwise be worth most.
//
// The same trick that resolved the Sakurai angle applies. A labelled projectile
// hit is a ground-truth sample: lastHitBy names the owner, the item near the
// victim names the type, and post.selfInducedSpeeds gives the direction the
// victim actually flew. Aggregated per type id that IS the angle table, measured
// rather than transcribed -- and the figures can then be checked against the
// wiki's for the types it documents.
//
// The frame is the item's own direction of travel, not the owner's facing: a
// reflected laser flies back the other way while its owner stands still, and a
// bomb that has bounced is going wherever it is going. So the angle reported is
// atan2(attackY, attackX * sign(item velocityX)) -- degrees above or below the
// item's heading. An item with no horizontal speed has no heading, so those are
// reported separately as a magnitude.
//
// Usage: node scripts/probe-item-angles.mjs <folder> [--workers N] [--from N] [--limit N] [--json out.json]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const str = (name) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : null;
};
const isChild = process.argv.includes("--child");
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));

// Wide enough to hold the laser measurement behind ITEM_HIT_RADIUS (23 units,
// a laser covering 5.5 units a frame), and no wider: the point is a sample the
// item plausibly caused, not every item on the stage.
const NEAR = 25;
// A projectile gives its owner no hitlag. If the owner froze fresh on this
// frame their own body connected with something, and the damage this angle is
// being attributed to may be the body's. Kept as a dimension rather than a
// filter, because a few item types (Fox's Illusion, Bowser's Fire Breath) are
// the fighter's own attack carried by an item and always freeze.
const AERIAL_DAMAGE = [0x53, 0x5b];
// A launch vector's DIRECTION only means something if there is a launch. Fox's
// laser deals 0 knockback by design, so a victim it hits keeps whatever motion
// they already had, and the angle read off them is the residue of an earlier
// hit -- which is why the first run of this probe put 600 of Fox's laser hits at
// 90 degrees, the reading you get when attackX has decayed to nothing and
// attackY has not. Samples are split on the magnitude rather than dropped,
// because "this projectile does not launch anybody" is itself the answer for
// whether the angle channel can cover it.
const MIN_LAUNCH = Number(process.env.SDS_MIN_LAUNCH ?? 0.5);

if (isChild) {
  const { SlippiGame, characters } = await import("@slippi/slippi-js/node");
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));
  const out = { games: 0, hits: 0, byType: {} };
  const files = walk(root);
  for (let i = opt("--from", 0); i < Math.min(opt("--limit", Infinity), files.length); i++) {
    let game;
    try {
      game = fc.read(dir, files[i]) ?? fc.extract(new SlippiGame(files[i]));
    } catch {
      continue;
    }
    const s = game.settings;
    if (!s?.players || s.players.length < 3) continue;
    out.games++;
    const idxs = s.players.map((p) => p.playerIndex);
    const nameOf = new Map(s.players.map((p) => [p.playerIndex, characters.getCharacterInfo(p.characterId)?.name ?? "?"]));
    const F = game.frames;
    const P = (t, j) => F[t]?.players?.[j]?.post;
    // slippi-js reports the same item two or three times on a frame; dedupe by
    // spawnId or a single laser counts as two candidates.
    const itemsAt = (t) => [...new Map((F[t]?.items ?? []).map((it) => [it.spawnId, it])).values()];
    for (const k of Object.keys(F).map(Number)) {
      for (const v of idxs) {
        const now = P(k, v);
        const before = P(k - 1, v);
        if (!now || !before) continue;
        const dmg = now.percent - before.percent;
        if (!(dmg > 0.001)) continue;
        const a = now.lastHitBy;
        if (a == null || a === 6 || a === v || !idxs.includes(a)) continue;
        const sp = now.selfInducedSpeeds;
        if (!sp || (sp.attackX === 0 && sp.attackY === 0)) continue;
        // One victim only: two victims hurt together and this victim's launch
        // vector could belong to either hit.
        if (idxs.some((j) => j !== v && (P(k, j)?.percent ?? 0) - (P(k - 1, j)?.percent ?? 0) > 0.001)) continue;
        // Exactly one item near the victim, and it is the named attacker's. Two
        // near, or one belonging to somebody else, and the type is not pinned.
        const near = [...itemsAt(k), ...itemsAt(k - 1)];
        const seen = new Map();
        for (const it of near) {
          const d = Math.hypot((it.positionX ?? 0) - now.positionX, (it.positionY ?? 0) - now.positionY);
          if (d > NEAR) continue;
          if (!seen.has(it.spawnId)) seen.set(it.spawnId, it);
        }
        const candidates = [...seen.values()];
        if (candidates.length !== 1) continue;
        const item = candidates[0];
        if (item.owner !== a) continue;
        out.hits++;
        const at = P(k, a);
        const atBefore = P(k - 1, a);
        const froze = !!at && !!atBefore && (at.hitlagRemaining ?? 0) > 0 && (at.hitlagRemaining ?? 0) !== (atBefore.hitlagRemaining ?? 0) - 1;
        const vx = item.velocityX ?? 0;
        const heading = Math.abs(vx) > 0.01 ? Math.sign(vx) : 0;
        const deg = heading === 0 ? (Math.atan2(Math.abs(sp.attackY), Math.abs(sp.attackX)) * 180) / Math.PI : (Math.atan2(sp.attackY, sp.attackX * heading) * 180) / Math.PI;
        const bucket = String(Math.round(deg));
        const mag = Math.hypot(sp.attackX, sp.attackY);
        const row = (out.byType[String(item.typeId)] ??= { n: 0, froze: 0, noHeading: 0, weak: 0, owners: {}, angles: {}, anglesWeak: {}, anglesStill: {}, grounded: {}, aerial: {}, mags: {}, dmgMin: Infinity, dmgMax: -Infinity });
        row.n++;
        if (froze) row.froze++;
        row.owners[nameOf.get(a) ?? "?"] = (row.owners[nameOf.get(a) ?? "?"] ?? 0) + 1;
        const magBucket = mag < 0.1 ? "<0.1" : mag < 0.5 ? "0.1-0.5" : mag < 1 ? "0.5-1" : mag < 2 ? "1-2" : mag < 4 ? "2-4" : ">=4";
        row.mags[magBucket] = (row.mags[magBucket] ?? 0) + 1;
        if (mag < MIN_LAUNCH) {
          row.weak++;
          row.anglesWeak[bucket] = (row.anglesWeak[bucket] ?? 0) + 1;
        } else if (heading === 0) {
          row.noHeading++;
          row.anglesStill[bucket] = (row.anglesStill[bucket] ?? 0) + 1;
        } else {
          row.angles[bucket] = (row.angles[bucket] ?? 0) + 1;
          const aerial = now.actionStateId >= AERIAL_DAMAGE[0] && now.actionStateId <= AERIAL_DAMAGE[1];
          const into = aerial ? row.aerial : row.grounded;
          into[bucket] = (into[bucket] ?? 0) + 1;
        }
        row.dmgMin = Math.min(row.dmgMin, dmg);
        row.dmgMax = Math.max(row.dmgMax, dmg);
      }
    }
  }
  process.stdout.write(JSON.stringify(out));
  process.exit(0);
}

const files = walk(root);
const FROM = opt("--from", 0);
const END = Math.min(opt("--limit", Infinity), files.length);
const WORKERS = opt("--workers", Math.max(1, Math.min(6, os.cpus().length - 2)));
const span = Math.max(1, Math.ceil((END - FROM) / WORKERS));
const slices = [];
for (let s2 = FROM; s2 < END; s2 += span) slices.push([s2, Math.min(s2 + span, END)]);
console.log(`${END - FROM} replays, ${slices.length} workers`);

const merged = { games: 0, hits: 0, byType: {} };
const addAll = (into, from) => {
  for (const [k, n] of Object.entries(from)) into[k] = (into[k] ?? 0) + n;
};
await Promise.all(
  slices.map(
    ([f, t], i) =>
      new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), root, "--child", "--from", String(f), "--limit", String(t)], { stdio: ["ignore", "pipe", "pipe"] });
        let o = "";
        let e = "";
        child.stdout.on("data", (d) => (o += d));
        child.stderr.on("data", (d) => (e += d));
        child.on("close", (c) => {
          if (c !== 0) return reject(new Error(`worker ${i} exited ${c}: ${e.slice(-600)}`));
          const r = JSON.parse(o);
          merged.games += r.games;
          merged.hits += r.hits;
          for (const [type, row] of Object.entries(r.byType)) {
            const into = (merged.byType[type] ??= { n: 0, froze: 0, noHeading: 0, weak: 0, owners: {}, angles: {}, anglesWeak: {}, anglesStill: {}, grounded: {}, aerial: {}, mags: {}, dmgMin: Infinity, dmgMax: -Infinity });
            into.n += row.n;
            into.froze += row.froze;
            into.noHeading += row.noHeading;
            into.weak += row.weak;
            addAll(into.owners, row.owners);
            addAll(into.angles, row.angles);
            addAll(into.anglesWeak, row.anglesWeak);
            addAll(into.anglesStill, row.anglesStill);
            addAll(into.mags, row.mags);
            addAll(into.grounded, row.grounded);
            addAll(into.aerial, row.aerial);
            into.dmgMin = Math.min(into.dmgMin, row.dmgMin);
            into.dmgMax = Math.max(into.dmgMax, row.dmgMax);
          }
          resolve();
        });
      }),
  ),
);

console.log(`${merged.games} doubles games, ${merged.hits} labelled hits with exactly one of the named attacker's items within ${NEAR} units`);
console.log(`a launch magnitude under ${MIN_LAUNCH} is counted as "no launch": the angle read off it is residue, not this hit`);
console.log("");
const rows = Object.entries(merged.byType).sort((a, b) => b[1].n - a[1].n);
const top = (obj, count, howMany = 4) =>
  Object.entries(obj)
    .sort((a, b) => b[1] - a[1])
    .slice(0, howMany)
    .map(([deg, n]) => `${String(deg).padStart(4)}deg ${((100 * n) / count).toFixed(0).padStart(3)}%`)
    .join("  ");
console.log("type  n     owners                 no launch  froze   damage        angle above the item's heading");
console.log("-".repeat(122));
for (const [type, r] of rows) {
  if (r.n < 10) continue;
  const owners = Object.entries(r.owners)
    .sort((a, b) => b[1] - a[1])
    .map(([n2]) => n2)
    .join("/");
  const launched = r.n - r.weak;
  const moving = launched - r.noHeading;
  console.log(
    String(type).padStart(4) +
      String(r.n).padStart(6) +
      "  " +
      owners.slice(0, 21).padEnd(22) +
      ((100 * r.weak) / r.n).toFixed(0).padStart(7) +
      "%" +
      ((100 * r.froze) / r.n).toFixed(0).padStart(7) +
      "%  " +
      `${r.dmgMin.toFixed(2)}-${r.dmgMax.toFixed(2)}`.padEnd(13) +
      (moving ? top(r.angles, moving) : launched ? "(stationary) " + top(r.anglesStill, launched, 3) : "(never launches)"),
  );
}
console.log("");
console.log("launch magnitude, to show which of these projectiles launch anybody at all");
console.log("type    <0.1  0.1-0.5   0.5-1     1-2     2-4    >=4");
for (const [type, r] of rows) {
  if (r.n < 10) continue;
  const cells = ["<0.1", "0.1-0.5", "0.5-1", "1-2", "2-4", ">=4"].map((b) => `${((100 * (r.mags[b] ?? 0)) / r.n).toFixed(0)}%`.padStart(8));
  console.log(String(type).padStart(4) + cells.join(""));
}
console.log("");
console.log("the ground/air split, for the types with enough launches to see one:");
for (const [type, r] of rows) {
  const g = Object.values(r.grounded).reduce((x, y) => x + y, 0);
  const aa = Object.values(r.aerial).reduce((x, y) => x + y, 0);
  if (g + aa < 40) continue;
  console.log(`  ${String(type).padStart(4)}  grounded n=${String(g).padStart(5)}  ${g ? top(r.grounded, g, 3) : ""}`);
  console.log(`        aerial   n=${String(aa).padStart(5)}  ${aa ? top(r.aerial, aa, 3) : ""}`);
}
const json = str("--json");
if (json) {
  fs.writeFileSync(json, JSON.stringify({ games: merged.games, hits: merged.hits, near: NEAR, byType: merged.byType }, null, 1), "utf8");
  console.log(`\nwrote ${json}`);
}
console.log("\nA type whose angles cluster on one or two values has a readable hitbox angle, and");
console.log("the launch-angle test can cover projectile hits. One that is spread across the");
console.log("circle either has several hitboxes, or these samples are not really its hits.");
