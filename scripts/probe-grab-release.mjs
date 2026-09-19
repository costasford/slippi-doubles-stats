// Does the held player's hitlag tell a grab release from a real hit?
//
// When a player holding someone takes knockback — or is grabbed themselves —
// Melee releases the held player by hitting them with a hitbox of the
// holder's own and credits the holder (ftCo_800DCFD4 in the decomp). That
// code launches the held player without ever setting their hitlag, so a
// release should leave them with none, while any real hitbox connecting with
// them freezes them for a few frames. At 1:47 into
// Game_20221121T212933.slp, Jigglypuff and Mario both froze for 6 frames when
// Mario's bair hit her; the Marth she was holding took 6% with no hitlag at
// all, and no further hit.
//
// If that holds in general, hitlag separates the two things the resolver has
// to tell apart when a held player takes damage: a release, which the game
// credits to the holder, and a hit that catches the held player directly,
// which it credits to whoever landed it. This tallies every hit on a player
// who was held the frame before, by whether the holder's grab ended that
// frame, the victim's hitlag on the damage frame, and who the game credits,
// and lists every exception.
//
// Over the first 400 replays (399 with hitlag recorded), all 96 releases
// where the held player took damage with no hitlag were credited to the
// holder, each at exactly the holder's release damage — 6% from Jigglypuff,
// Sheik, Peach and the Ice Climbers, 2% from Marth, Fox, Mario, Luigi,
// Captain Falcon, Falco and Pikachu — and none to anyone else, while all 208
// hits credited to a third party carried hitlag. The 10 exceptions are
// releases where the held player still had hitlag left from a pummel or from
// being pulled in; the release rule in src/resolveAttacker.mjs leaves those
// alone.
//
// Usage: node scripts/probe-grab-release.mjs <folder> [--limit N]

import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters, isDamaged, isGrabbed, isCommandGrabbed, calcDamageTaken } from "@slippi/slippi-js/node";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const li = process.argv.indexOf("--limit");
const LIMIT = li !== -1 ? Number(process.argv[li + 1]) : 400;
// Same ranges as src/resolveAttacker.mjs.
const HELD = [223, 232];
const GRABBING = [212, 222];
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

const cells = new Map(); // description -> { n, damages }
const releaseByHolder = new Map(); // holder character -> damage -> count
const exceptions = [];
let doublesFiles = 0;
let filesWithHitlag = 0;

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
  doublesFiles++;
  const idxs = settings.players.map((p) => p.playerIndex);
  const cbi = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const name = (i) => characters.getCharacterInfo(cbi.get(i))?.name ?? "?";
  const P = (t, i) => frames[t]?.players?.[i]?.post;
  const keys = Object.keys(frames)
    .map(Number)
    .sort((a, b) => a - b);
  if (keys.some((k) => P(k, idxs[0])?.hitlagRemaining != null)) filesWithHitlag++;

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
      if (!inRange(pp.actionStateId, HELD)) continue;

      // The holder: whoever was grabbing just before, nearest the victim.
      const dist = (t) => Math.hypot(P(k - 1, t).positionX - pp.positionX, P(k - 1, t).positionY - pp.positionY);
      // Somebody dead and waiting to respawn is nobody's holder.
      const holder = idxs.filter((t) => t !== v && P(k - 1, t) && inRange(P(k - 1, t).actionStateId, GRABBING)).sort((a, b) => dist(a) - dist(b))[0] ?? null;
      const truth = po.lastHitBy;
      const relation = truth != null && idxs.includes(truth) && truth !== v ? (truth === holder ? "holder" : "third party") : "no valid credit";
      const ended = holder !== null && !inRange(P(k, holder).actionStateId, GRABBING);
      const released = !inRange(po.actionStateId, HELD);
      const hl = po.hitlagRemaining;
      const hitlag = hl == null ? "no hitlag data" : hl > 0 ? "hitlag > 0" : "hitlag 0";

      const key = `${holder === null ? "no holder found" : ended ? "holder's grab ended" : "holder still grabbing"}, victim ${released ? "released" : "still held"}, ${hitlag}, credit ${relation}`;
      if (!cells.has(key)) cells.set(key, { n: 0, damages: new Map() });
      const cell = cells.get(key);
      cell.n++;
      const d = dmg.toFixed(2);
      cell.damages.set(d, (cell.damages.get(d) || 0) + 1);

      if (ended && released && hl === 0 && relation === "holder") {
        const h = name(holder);
        if (!releaseByHolder.has(h)) releaseByHolder.set(h, new Map());
        releaseByHolder.get(h).set(d, (releaseByHolder.get(h).get(d) || 0) + 1);
      }
      const exception = ended && released && hl != null && ((hl === 0 && relation !== "holder") || (hl > 0 && relation === "holder"));
      if (exception) {
        const others = idxs
          .filter((t) => t !== v)
          .map((t) => ({ t, d: calcDamageTaken(P(k, t), P(k - 1, t)), by: P(k, t).lastHitBy, hl: P(k, t).hitlagRemaining }))
          .filter((x) => x.d > 0)
          .map((x) => `P${x.t} +${x.d.toFixed(2)} credited ${x.by} hitlag ${x.hl}`);
        exceptions.push(
          `${path.basename(file)} f${k} (${playback(k)})  victim P${v} ${name(v)} ${pp.actionStateId} -> ${po.actionStateId} +${d} hitlag ${hl}  credit ${truth}  ` +
            `holder P${holder} ${name(holder)} ${P(k - 1, holder).actionStateId} -> ${P(k, holder).actionStateId}  also damaged: ${others.join("; ") || "nobody"}`,
        );
      }
    }
  }
}

console.log(`doubles replays read: ${doublesFiles}, with hitlag recorded: ${filesWithHitlag}\n`);
console.log("hits on a player held the frame before:");
for (const [key, cell] of [...cells].sort((a, b) => b[1].n - a[1].n)) {
  const top = [...cell.damages].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([d, n]) => `${d} x${n}`).join(", ");
  console.log(`  ${String(cell.n).padStart(5)}  ${key}\n         damage: ${top}`);
}
console.log("\nrelease damage by holder (grab ended, victim released with no hitlag, credited to the holder):");
for (const [h, m] of [...releaseByHolder].sort((a, b) => [...b[1].values()].reduce((x, y) => x + y) - [...a[1].values()].reduce((x, y) => x + y))) {
  console.log(`  ${h.padEnd(17)} ${[...m].sort((a, b) => b[1] - a[1]).map(([d, n]) => `${d} x${n}`).join(", ")}`);
}
console.log(`\nexceptions — grab ended and victim released, but hitlag and credit disagree (${exceptions.length}):`);
for (const e of exceptions) console.log(`  ${e}`);
