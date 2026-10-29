// Two more ways a throw hits people, both credited by the game to the thrower.
//
// scripts/probe-throw-errors.mjs found 640 labelled hits over the first 400
// replays that the game credits to a player mid-throw although the victim
// wasn't being thrown right then, nearly all left unresolved. Looking at them
// frame by frame turned up two mechanisms:
//   - A thrown fighter is itself a hitbox. Melee gives every fighter a
//     "thrown hitbox" (x1064_thrownHitbox in the decomp): enabled when they're
//     thrown, owned by the thrower, and switched off once their knockback
//     slows below a common-data speed (ftCo_Damage.c). Whoever the flying
//     fighter runs into is hit — 6% in the cases looked at — and the hit is
//     credited to the thrower (ftcoll.c). The thrown fighter freezes in
//     hitlag on that frame without taking damage.
//     (Superseded in part, 29 Oct 2026, read off the disc and ftCo_Thrown.c,
//     ftCo_Damage.c and fighter.c at 79b13a3: the box is not enabled by the
//     throw itself. The throw and its release give it an owner, and only a
//     script that makes it carries it -- the DamageFly states', and six
//     throwers' ThrownB -- so a forward, back or up throw let go short of
//     tumble leaves a fighter with no body at all; OUTSTANDING.md 2e, "A throw
//     let go short of tumble lands no body".)
//   - Fox's and Falco's throws fire lasers of their own, item types 74 and 75
//     in the replay (types libmelee's projectile list skips), which sit at
//     the thrower's position rather than flying toward the victim — so the
//     item and projectile rules, which look for a projectile beside the
//     victim, never match them.
// This checks both signatures against every labelled hit: for the first, a
// player thrown within the last THROWN_LOOKBACK frames and in a damage
// animation ever since, within reach of the victim, freezing on the damage
// frame without taking damage; for the second, a type 74 or 75 item on the
// damage frame or the one before. It reports how often the game's credit is
// the thrower each signature points to, and lists every mismatch.
//
// Usage: node scripts/probe-thrown-hits.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 400;
const THROWN = [239, 242];
const DAMAGE = [75, 91];
// Thrown state -> the thrower's matching throw state.
const THROWER_STATE = { 239: 219, 240: 220, 241: 221, 242: 222 };
const THROWN_LOOKBACK = 60;
const REACH = 30;
const THROW_LASER_TYPES = [74, 75];
const inRange = (v, [lo, hi]) => v >= lo && v <= hi;

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.toLowerCase().endsWith(".slp")) out.push(full);
  }
  return out;
}

const playback = (k) => {
  const s = (k + 123) / 60;
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
};
const bump = (map, key, n = 1) => map.set(key, (map.get(key) || 0) + n);
const top = (map, n = 12) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, c]) => `${k} x${c}`).join(", ");

const collision = { outcome: new Map(), damage: new Map(), byThrown: new Map(), since: new Map(), mismatches: [] };
const lasers = { outcome: new Map(), damage: new Map(), ownerState: new Map(), mismatches: [] };
let labelled = 0;

for (const file of walk(root).slice(0, LIMIT)) {
  let settings, frames;
  try {
    const game = new SlippiGame(file);
    settings = game.getSettings();
    if (!settings?.players || settings.players.length < 3) continue;
    frames = game.getFrames();
  } catch {
    continue;
  }
  const idxs = settings.players.map((p) => p.playerIndex);
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const name = (i) => characters.getCharacterInfo(cbi.get(i))?.name ?? "?";
  const P = (t, i) => frames[t]?.players?.[i]?.post;
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);

  for (const k of keys) {
    const f = frames[k];
    const prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    // Each victim on their own frames: an all-ports rule here would throw
    // away every hit landed while anybody was waiting to respawn, which is
    // what it used to do — see scripts/validate-instance-truth.mjs.
    for (const v of idxs) {
      const po = P(k, v);
      const pp = P(k - 1, v);
      if (!po || !pp) continue;
      const dmg = calcDamageTaken(po, pp);
      if (!dmg) continue;
      if (!(isDamaged(po.actionStateId) || isGrabbed(po.actionStateId) || isCommandGrabbed(po.actionStateId))) continue;
      const truth = po.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      labelled++;
      const d = dmg.toFixed(2);

      // A thrown fighter flying into the victim.
      const flying = [];
      for (const t of idxs) {
        if (t === v) continue;
        const now = P(k, t);
        const before = P(k - 1, t);
        if (!now || !before) continue; // dead and waiting to respawn
        if (now.percent > before.percent || !(now.hitlagRemaining > 0)) continue;
        const dist = Math.hypot(now.positionX - po.positionX, now.positionY - po.positionY);
        if (dist > REACH) continue;
        let released = null;
        for (let j = k - 1; j >= k - THROWN_LOOKBACK; j--) {
          const s = P(j, t)?.actionStateId;
          if (s == null) break;
          if (inRange(s, THROWN)) {
            released = j;
            break;
          }
          if (!inRange(s, DAMAGE)) break;
        }
        if (released === null) continue;
        const throwState = THROWER_STATE[P(released, t).actionStateId];
        const throwers = idxs.filter((i) => i !== t && P(released, i)?.actionStateId === throwState);
        flying.push({ t, thrower: throwers.length === 1 ? throwers[0] : null, since: k - released, dist });
      }
      if (flying.length) {
        const c = flying[0];
        const outcome = flying.length > 1 ? "several thrown fighters in reach" : c.thrower === null ? "thrower unclear" : c.thrower === truth ? "game credits that thrower" : "game credits someone else";
        bump(collision.outcome, outcome);
        if (flying.length === 1) {
          bump(collision.damage, d);
          bump(collision.byThrown, `${name(c.t)} ${d}`);
          bump(collision.since, String(c.since));
        }
        if (outcome !== "game credits that thrower") {
          collision.mismatches.push(
            `${path.basename(file)} f${k} (${playback(k)})  victim P${v} ${name(v)} +${d} hitlag ${po.hitlagRemaining}  credit P${truth} ${name(truth)}  ` +
              flying.map((x) => `thrown P${x.t} ${name(x.t)} ${x.since}f after release, ${x.dist.toFixed(1)} away, thrower ${x.thrower === null ? "?" : `P${x.thrower} ${name(x.thrower)}`}`).join("; "),
          );
        }
      }

      // A throw laser on the damage frame or the one before.
      const items = [...(f.items ?? []), ...(prev.items ?? [])].filter((it) => THROW_LASER_TYPES.includes(it.typeId));
      if (items.length) {
        const owners = [...new Set(items.map((it) => it.owner))];
        const outcome = owners.length > 1 ? "several owners" : owners[0] === truth ? "game credits the laser's owner" : "game credits someone else";
        bump(lasers.outcome, outcome);
        bump(lasers.damage, d);
        if (owners.length === 1 && idxs.includes(owners[0])) bump(lasers.ownerState, `${name(owners[0])} state ${P(k, owners[0]).actionStateId}`);
        if (outcome !== "game credits the laser's owner" && lasers.mismatches.length < 60) {
          lasers.mismatches.push(
            `${path.basename(file)} f${k} (${playback(k)})  victim P${v} ${name(v)} +${d} hitlag ${po.hitlagRemaining}  credit P${truth} ${name(truth)} (state ${P(k, truth).actionStateId})  ` +
              `items ${items.map((it) => `type ${it.typeId} owner ${it.owner}`).join(", ")}`,
          );
        }
      }
    }
  }
}

console.log(`labelled hits: ${labelled}\n`);
console.log("A THROWN FIGHTER IN REACH, FROZEN WITHOUT DAMAGE:");
console.log(`  ${top(collision.outcome)}`);
console.log(`  damage: ${top(collision.damage)}`);
console.log(`  thrown fighter and damage: ${top(collision.byThrown, 20)}`);
console.log(`  frames since the release: ${top(collision.since, 20)}`);
console.log(`  every mismatch (${collision.mismatches.length}):`);
for (const m of collision.mismatches) console.log(`    ${m}`);
console.log("\nA THROW LASER (ITEM TYPE 74 OR 75) ON THE FRAME OR THE ONE BEFORE:");
console.log(`  ${top(lasers.outcome)}`);
console.log(`  damage: ${top(lasers.damage, 16)}`);
console.log(`  laser owner and state: ${top(lasers.ownerState, 16)}`);
console.log(`  mismatches (first ${lasers.mismatches.length}):`);
for (const m of lasers.mismatches) console.log(`    ${m}`);
