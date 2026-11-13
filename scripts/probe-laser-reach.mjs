// How far behind its recorded position a laser hits: the beam, read off the disc.
//
// resolveViaItem credits a projectile that vanishes on the victim's hit frame within
// ITEM_HIT_RADIUS (23 units) of where the victim stood the frame before -- a radius raised from 15
// for Fox's lasers, whose hits land up to 22.5 units off (src/resolveAttacker.mjs). A laser is not a
// point. Its item script creates four hitboxes in a line along its model's z axis, behind its root:
// Fox's at z -0.78, -3.64 and -6.51 (and -14.06, ~~for its first frame only~~ made and cleared in the one script run
// that makes it, never placed: read off doldecomp 2f8eab8, 12 Nov 2026, src/staleMoves.mjs foxShotBehind), Falco's at
// -0.78, -3.64,
// -6.51 and -9.38 (scripts/read-reflection-data.mjs; it_802790C0 places them, itanimlist.c at
// 79b13a3). And the model's z axis is stretched as the laser flies: Item_UpdateRayAnimation
// (it/kinds/inlines.h) grows its scale by |speed| / 11.25 a frame from 0 up to FoxLaserAttr's
// scale, 3.0 for both lasers on the disc. So a laser's last hitbox trails its root by 6.51 x 3 =
// 19.5 units at full length for Fox's, and 9.38 x 3 = 28.1 for Falco's -- and Melee sweeps a
// hitbox from where it was to where it is, and the victim's hurtboxes reach past their position.
//
// This asks, of every hit where a laser vanished on the hit frame (the frame cache's item lists, as
// the rule reads them: a spawn id counted once, gone where no copy carries it; not expiring), where
// that laser was the frame before against the victim: inside 23 units; beyond, but within the beam
// -- behind the root by no more than its last hitbox's offset at its scale then, plus a margin for
// the hurtboxes, ahead of it by no more than that margin, and across it by no more than that margin
// either; or neither. And how often the laser's owner is the record's attacker in each.
//
// Measured over every scoreable replay (9 Oct 2026, 1,300 games), each laser that vanished on a
// victim's hit frame, its owner the record's attacker or not:
//
//   - within 23 units: Falco's 5,210 / 46 (99.12%), Fox's 6,619 / 10 (99.85%);
//   - beyond 23, in the beam with a margin across as well as along: at 10, Falco's 125 / 0 and Fox's
//     10 / 0; at 15, 226 / 1 and 31 / 0; at 20, 334 / 1 and 51 / 2. Beyond 23 and outside it, 83-85%
//     and 63-65% -- chance, near enough;
//   - with the body band across (--band: 10 below the victim's feet to 24 above, the margin 10
//     along): Falco's 355 / 1 (99.72%), Fox's 61 / 1 (98.39%); outside it, 48.65% and 41.46%. The
//     chain leaves six of the band's hits open today, the record's attacker's laser on every one;
//     two more are another fighter's laser, which exact damage answers right, both at the band's
//     top edge (23.5 and 23.8 above the feet).
//
//   - and the band has the right shape only for a laser flying sideways, where across its line is
//     up and down. With the body capsule (--capsule 14 10: the victim a segment from their feet 14
//     up, the laser's hitboxes a segment from its last to its root carried one frame on, within 10
//     -- the same in any direction): over 600 replays a body 12, 14 or 16 high within 12, 10 or 8
//     credits 131 to 135 Falco's laser hits and 23 Fox's, none wrongly; over every scoreable replay,
//     at 14 and 10, Falco's 351 / 1 (99.72%) and Fox's 61 / 0, and outside it 50.43% and 40.96%.
//     The chain leaves five of its hits open today, the record's attacker's laser on each; the one
//     other fighter's laser inside it is a hit exact damage answers right.
//
// Not in it: a laser that vanished in the final timeline but whose frame carries a rollback's
// earlier copy too, which the merged list reads as still there (20250425T153941 f3098); and a laser
// fired during a throw (item state 1), whose two hitboxes are far larger -- size 7.81 for Falco's,
// 6.64 for Fox's, against the shot's 1.17 -- and nearer its root (scripts/read-reflection-data.mjs):
// one up-throw laser passes 11.6 units beside its victim, outside a reach measured on the shot's
// (20250418T230259 f3134).
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash (scripts/lib/replay-label.mjs).
//
// Usage: SDS_DISABLE_METHODS=instance node scripts/probe-laser-reach.mjs [--from N --limit N]
//          [--margin M] [--band | --capsule H R] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hitDamage } from "../src/magnifyingGlass.mjs";
import { attackerByInstance, resolveAttacker } from "../src/resolveAttacker.mjs";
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
const MARGINS = args.includes("--margin") ? [opt("--margin", 10)] : [5, 10, 15, 20];
// The body band: across the laser's line, from this far below the victim's feet to this far above
// them -- measured, not read: far laser hits on the record's attacker's laser pass between about 10
// below a fighter's position (its feet) and 24 above it, its hurtboxes' reach (--band).
const BAND = args.includes("--band");
// The body capsule (--capsule H R): the victim's body a vertical segment from their feet up H,
// the laser's hitboxes a segment along its line from its last hitbox to its root swept one frame
// on, a hit their coming within R -- the band's shape in any direction.
const CAPSULE = args.includes("--capsule") ? [Number(args[args.indexOf("--capsule") + 1]), Number(args[args.indexOf("--capsule") + 2])] : null;
// The closest two segments come, (p1, q1) and (p2, q2), each a pair of [x, y].
function segmentDistance(p1, q1, p2, q2) {
  const d1 = [q1[0] - p1[0], q1[1] - p1[1]];
  const d2 = [q2[0] - p2[0], q2[1] - p2[1]];
  const r = [p1[0] - p2[0], p1[1] - p2[1]];
  const a = d1[0] * d1[0] + d1[1] * d1[1];
  const e = d2[0] * d2[0] + d2[1] * d2[1];
  const f = d2[0] * r[0] + d2[1] * r[1];
  let s0;
  let t0;
  if (a <= 1e-9 && e <= 1e-9) return Math.hypot(r[0], r[1]);
  if (a <= 1e-9) {
    s0 = 0;
    t0 = Math.min(1, Math.max(0, f / e));
  } else {
    const c = d1[0] * r[0] + d1[1] * r[1];
    if (e <= 1e-9) {
      t0 = 0;
      s0 = Math.min(1, Math.max(0, -c / a));
    } else {
      const b = d1[0] * d2[0] + d1[1] * d2[1];
      const denom = a * e - b * b;
      s0 = denom > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / denom)) : 0;
      t0 = (b * s0 + f) / e;
      if (t0 < 0) {
        t0 = 0;
        s0 = Math.min(1, Math.max(0, -c / a));
      } else if (t0 > 1) {
        t0 = 1;
        s0 = Math.min(1, Math.max(0, (b - c) / a));
      }
    }
  }
  return Math.hypot(p1[0] + d1[0] * s0 - (p2[0] + d2[0] * t0), p1[1] + d1[1] * s0 - (p2[1] + d2[1] * t0));
}
const BELOW = 10;
const ABOVE = 24;
const LIST = args.includes("--list");
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit", "--margin", "--capsule"].includes(args[i - 1]) && args[i - 2] !== "--capsule")[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));

const RADIUS = 23; // ITEM_HIT_RADIUS
const LAST_HITBOX = { 54: 6.51, 55: 9.38 }; // the farthest lasting hitbox behind the root, model units
const MAX_SCALE = 3; // FoxLaserAttr's scale, both lasers
const GROWTH = 11.25; // Item_UpdateRayAnimation's divisor
const NAME = { 54: "Fox's laser", 55: "Falco's laser" };

const tally = new Map(); // key -> { right, other }
const bump = (key, right) => {
  const t = tally.get(key) ?? { right: 0, other: 0 };
  t[right ? "right" : "other"]++;
  tally.set(key, t);
};
const lines = [];
let games = 0;
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g?.settings?.players || g.settings.players.length < 3) continue;
  games++;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const chars = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const firstSeen = new Map(); // spawn id -> the first frame it is in the list
  for (const k of Object.keys(F).map(Number)) {
    for (const it of F[k]?.items ?? []) if (!firstSeen.has(it.spawnId)) firstSeen.set(it.spawnId, k);
    const prevItems = [...new Map((F[k - 1]?.items ?? []).map((it) => [it.spawnId, it])).values()].filter((it) => LAST_HITBOX[it.typeId]);
    if (!prevItems.length) continue;
    const nowIds = new Set((F[k]?.items ?? []).map((it) => it.spawnId));
    const gone = prevItems.filter((it) => !nowIds.has(it.spawnId) && it.expirationTimer > 2);
    if (!gone.length) continue;
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was || !(hitDamage(now, was) > 0.001)) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) continue;
      for (const it of gone) {
        if (it.owner === v || !idxs.includes(it.owner)) continue;
        const dx = was.positionX - it.positionX;
        const dy = was.positionY - it.positionY;
        const dist = Math.hypot(dx, dy);
        const speed = Math.hypot(it.velocityX ?? 0, it.velocityY ?? 0);
        const age = k - 1 - (firstSeen.get(it.spawnId) ?? k - 1);
        const scale = Math.min(MAX_SCALE, ((age + 1) * speed) / GROWTH);
        const behind = LAST_HITBOX[it.typeId] * scale;
        const along = speed > 0.5 ? (dx * it.velocityX + dy * it.velocityY) / speed : 0;
        const across = speed > 0.5 ? Math.abs(-dx * it.velocityY + dy * it.velocityX) / speed : dist;
        // How far above the victim's feet the laser's line passes, "up" positive for a laser flying sideways.
        const nx = speed > 0.5 ? -it.velocityY / speed : 0;
        const ny = speed > 0.5 ? it.velocityX / speed : 1;
        const up = (ny < 0 ? 1 : -1) * (dx * nx + dy * ny);
        const inAcross = (m) => (BAND ? up >= -BELOW && up <= ABOVE : across <= m);
        const inCapsule = () => {
          if (!CAPSULE || !(speed > 0.5)) return false;
          const [H, R] = CAPSULE;
          const ux = it.velocityX / speed;
          const uy = it.velocityY / speed;
          const tail = [it.positionX - ux * behind, it.positionY - uy * behind];
          const head = [it.positionX + it.velocityX, it.positionY + it.velocityY];
          return segmentDistance(tail, head, [was.positionX, was.positionY], [was.positionX, was.positionY + H]) <= R;
        };
        const right = it.owner === truth;
        for (const m of MARGINS) {
          const inBeam = CAPSULE ? inCapsule() : speed > 0.5 && along >= -(behind + m) && along <= m && inAcross(m);
          const place = dist <= RADIUS ? "within 23 units" : inBeam ? "beyond 23, in the beam" : "beyond 23, outside it";
          bump(`margin ${String(m).padStart(2)} | ${NAME[it.typeId].padEnd(13)} | ${place}`, right);
          if (LIST && m === MARGINS[Math.min(1, MARGINS.length - 1)] && place === "beyond 23, in the beam") {
            const saved = [now.lastHitBy, now.instanceHitBy];
            now.lastHitBy = 6;
            now.instanceHitBy = 0;
            let today;
            try {
              today = resolveAttacker(F[k], v, idxs, chars, F, k);
            } finally {
              [now.lastHitBy, now.instanceHitBy] = saved;
            }
            const outcome = today?.index == null ? "open" : today.index === truth ? "right" : "wrong";
            if (outcome !== "right" || !right) lines.push(`${right ? "owner is the record's" : "owner NOT the record's"} | chain ${outcome.padEnd(5)} ${replayLabel(path.basename(file))} f${k} P${v} +${hitDamage(now, was).toFixed(2)}: ${NAME[it.typeId]} of P${it.owner} ${dist.toFixed(1)} off, ${(-along).toFixed(1)} behind its root (its beam ${behind.toFixed(1)}), ${across.toFixed(1)} across; record P${truth}; chain ${today ? `P${today.index} ${today.method}` : "open"}`);
          }
        }
      }
    }
  }
}
console.log(`${CAPSULE ? `[--capsule: body ${CAPSULE[0]} high, within ${CAPSULE[1]}] ` : ""}${BAND ? `[--band: ${BELOW} below the feet to ${ABOVE} above] ` : ""}${games} games, replays ${FROM}-${LIMIT}; a laser vanished on a victim's hit frame -- its owner the record's attacker / somebody else`);
for (const [key, t] of [...tally].sort()) console.log(`  ${key.padEnd(54)} ${String(t.right).padStart(6)} / ${String(t.other).padStart(4)}   ${((100 * t.right) / (t.right + t.other)).toFixed(2)}%`);
for (const line of lines) console.log("  " + line);
