// The flinchless hits whose true attacker is a long way away.
//
// Two of the remaining flinchless errors and four of the hits nobody is credited
// for share one shape: the record names a player 61 to 133 units from the victim,
// which no body-to-body rule will ever reach, and the damage is a couple of
// percent with no hitlag. That is a projectile. The question is what the replay
// still holds about it on the frame the damage lands -- because some of these have
// no item on screen at all, and a rule cannot credit an owner for a projectile
// that has already despawned.
//
// For each one this prints the characters, the damage, every item on screen with
// its owner and distance, and then walks backwards looking for an item of the
// named attacker's that was near the victim and has since gone. If a despawned
// projectile is there to be found, it will show up here; if it is not, the record
// is naming somebody who did not hit them and these belong with the magnifying
// glass rather than with a missing rule.
//
// Usage: node scripts/probe-far-flinchless.mjs [--root D:/Slippi/doubles] [--back 12]
import fs from "node:fs";
import path from "node:path";
import { SlippiGame, characters } from "@slippi/slippi-js/node";
import { getMoveHitboxDamages } from "../src/framedata.mjs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : fallback;
};
const root = arg("--root", "D:/Slippi/doubles");
const BACK = Number(arg("--back", 12));

// The six, with where they came from.
const HITS = [
  { file: "Game_20260714T204059.slp", frame: 5168, victim: 0, truth: 2, from: "error, guess was p1 at 6.8 via projectile" },
  { file: "Game_20260809T190934.slp", frame: 4209, victim: 1, truth: 0, from: "error, guess was p3 at 20.5 via move-timing" },
  { file: "Game_20250413T173315.slp", frame: 48, victim: 0, truth: 1, from: "open, truth 73.1 away" },
  { file: "Game_20250415T211030.slp", frame: 358, victim: 0, truth: 2, from: "open, truth 118 away, no items on screen" },
  { file: "Game_20250415T211030.slp", frame: 7091, victim: 1, truth: 2, from: "open, truth 133.2 away" },
  { file: "Game_20260627T135941.slp", frame: 592, victim: 1, truth: 2, from: "open, truth 61.1 away, no items on screen" },
];

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));
const wanted = new Set(HITS.map((h) => h.file));
const found = new Map();
for (const f of walk(root)) if (wanted.has(path.basename(f))) found.set(path.basename(f), f);

const games = new Map();
for (const h of HITS) {
  if (!games.has(h.file)) {
    const full = found.get(h.file);
    games.set(h.file, full ? new SlippiGame(full) : null);
  }
  const game = games.get(h.file);
  if (!game) {
    console.log(`${h.file}: NOT FOUND\n`);
    continue;
  }
  const s = game.getSettings();
  const F = game.getFrames();
  const nm = (i) => characters.getCharacterInfo(s.players.find((p) => p.playerIndex === i)?.characterId)?.name ?? "?";
  const P = (t, j) => F[t]?.players?.[j]?.post;
  const victim = P(h.frame, h.victim);
  const victimWas = P(h.frame - 1, h.victim);
  const truth = P(h.frame, h.truth);
  if (!victim || !victimWas || !truth) {
    console.log(`${h.file} f${h.frame}: frames missing\n`);
    continue;
  }
  const dmg = victim.percent - victimWas.percent;
  const dist = Math.hypot(truth.positionX - victim.positionX, truth.positionY - victim.positionY);
  console.log(`=== ${h.file} f${h.frame} — ${h.from} ===`);
  console.log(`  victim   p${h.victim} ${nm(h.victim)}  state ${victim.actionStateId}  ${victimWas.percent.toFixed(2)} -> ${victim.percent.toFixed(2)} = ${dmg.toFixed(2)}  hitlag ${victim.hitlagRemaining}  at (${victim.positionX.toFixed(0)}, ${victim.positionY.toFixed(0)})`);
  console.log(`  record names p${h.truth} ${nm(h.truth)}  state ${truth.actionStateId} ctr ${Math.round(truth.actionStateCounter ?? -1)}  hitlag ${truth.hitlagRemaining}  ${dist.toFixed(1)} units away, at (${truth.positionX.toFixed(0)}, ${truth.positionY.toFixed(0)})`);
  console.log(`  that state's hitbox damages: ${JSON.stringify(getMoveHitboxDamages(nm(h.truth), truth.actionStateId))}`);
  console.log(`  victim's instanceHitBy ${victimWas.instanceHitBy} -> ${victim.instanceHitBy}, lastHitBy ${victim.lastHitBy}; the named player's instanceId is ${truth.instanceId}`);

  const items = F[h.frame]?.items ?? [];
  console.log(`  items on screen this frame: ${items.length}`);
  for (const it of items) {
    const d = Math.hypot(it.positionX - victim.positionX, it.positionY - victim.positionY);
    console.log(`     type ${it.typeId} owner p${it.owner} spawn ${it.spawnId} state ${it.state} ${d.toFixed(1)} units from the victim, expires in ${it.expirationTimer}`);
  }

  // Anything of the named attacker's that was near the victim and has since gone.
  console.log(`  walking back ${BACK} frames for an item of p${h.truth}'s near the victim:`);
  const nowIds = new Set(items.filter((it) => it.owner === h.truth).map((it) => it.spawnId));
  let anything = false;
  for (let t = h.frame; t >= h.frame - BACK; t--) {
    const v = P(t, h.victim);
    for (const it of F[t]?.items ?? []) {
      if (it.owner !== h.truth || !v) continue;
      const d = Math.hypot(it.positionX - v.positionX, it.positionY - v.positionY);
      if (d > 40) continue;
      anything = true;
      console.log(`     f${t}: type ${it.typeId} spawn ${it.spawnId} at ${d.toFixed(1)} units${nowIds.has(it.spawnId) ? "" : "   <- GONE by the damage frame"}`);
    }
  }
  if (!anything) console.log(`     nothing of theirs came within 40 units in those ${BACK} frames`);
  console.log("");
}
