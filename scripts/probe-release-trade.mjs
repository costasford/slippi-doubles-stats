// A throw's release whose flying body lands on somebody mid-attack: whose is the thrown fighter's damage?
//
// The throw rule (resolveViaThrowRelease in src/resolveAttacker.mjs) credits the thrower with a
// release that froze nobody; a thrown fighter who froze on the release frame is credited only
// through releaseDamageOnly -- no more damage than the release, and their body seen to land
// on a shield or a bystander. That turns the release down when a bystander in reach was hit
// on the frame mid-attack, "as possibly having traded with the flyer": a guard added after
// four real errors, each a thrown fighter hit by somebody else's attack for less than a big
// release. The residue ledger's throw class (scripts/census-residue.mjs) now has a shape it
// turns away: a Peach's forward or back throw, the thrown fighter taking exactly the release,
// 8.00 or 9.00, and freezing 5 as their body hits a bystander -- caught mid-aerial -- for 6.00.
//
// The population: every hit on a fighter thrown the frame before, by the one fighter in the
// matching throw state, who froze fresh, took no more than the release, and had a bystander
// within the guard's reach hit on the frame mid-attack. Whom the attack-instance record names,
// and what tells the two apart: whether the damage is exactly the release at the thrower's
// staling for that throw (src/staleMoves.mjs, as exact damage reads it), whether the flyer
// froze as long as the bystander, and what the chain answers on each today -- masked as
// scripts/validate-instance-truth.mjs masks a scored hit. Run it blinded, with
// SDS_DISABLE_METHODS=instance.
//
// Reads the frame cache. Names replays by Slippi's timestamp or a hash
// (scripts/lib/replay-label.mjs).
//
// Usage: SDS_DISABLE_METHODS=instance node scripts/probe-release-trade.mjs
//          [--from N --limit N] [--list] [folder]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { getThrowReleaseDamage } from "../src/framedata.mjs";
import { attackerByInstance, resolveAttacker } from "../src/resolveAttacker.mjs";
import { createStaleMoves } from "../src/staleMoves.mjs";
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
const LIST = args.includes("--list");
const ROOT = args.filter((a, i) => !a.startsWith("--") && !["--from", "--limit"].includes(args[i - 1]))[0] ?? "D:/Slippi/doubles";
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(d, e.name)] : []));
const dir = fc.cacheDir(path.join(here, ".."));

const THROW_FOR = { 0xef: 0xdb, 0xf0: 0xdc, 0xf1: 0xdd, 0xf2: 0xde };
const THROW_MOVE = { 0xdb: 53, 0xdc: 54, 0xdd: 55, 0xde: 56 };
const RELEASE_ATTACKER_RADIUS = 45;
const GRAB_ONLY_STATES = [0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xda];
const isAttackState = (s) => s >= 341 || [187, 195, 256, 257].includes(s) || (s >= 44 && s <= 74) || (s >= 212 && s <= 222);
const fresh = (now, was) => now?.hitlagRemaining != null && now.hitlagRemaining > 0 && now.hitlagRemaining !== (was?.hitlagRemaining ?? 0) - 1;
const dist = (a, b) => Math.hypot(a.positionX - b.positionX, a.positionY - b.positionY);
const staleMoves = createStaleMoves(resolveAttacker);

const tally = { n: 0, thrower: 0, bystander: 0, other: 0, noRecord: 0 };
const shapes = new Map();
const lines = [];
for (const file of walk(ROOT).slice(FROM, LIMIT)) {
  const g = fc.read(dir, file);
  if (!g || g.settings.players.length < 3) continue;
  const F = g.frames;
  const idxs = g.settings.players.map((p) => p.playerIndex);
  const charByIdx = new Map(g.settings.players.map((p) => [p.playerIndex, p.characterId]));
  const name = (j) => characters.getCharacterInfo(charByIdx.get(j))?.name;
  for (const k of Object.keys(F).map(Number)) {
    for (const v of idxs) {
      const now = F[k]?.players?.[v]?.post;
      const was = F[k - 1]?.players?.[v]?.post;
      if (!now || !was || !(now.percent - was.percent > 0.001) || !fresh(now, was)) continue;
      const throwState = THROW_FOR[was.actionStateId];
      if (throwState === undefined) continue;
      const throwers = idxs.filter((j) => j !== v && F[k - 1].players[j]?.post?.actionStateId === throwState);
      if (throwers.length !== 1) continue;
      const [T] = throwers;
      const release = getThrowReleaseDamage(name(T), throwState);
      const damage = now.percent - was.percent;
      if (release == null || damage > release + 0.01) continue;
      // The guard's case: somebody in reach hit on the frame mid-attack.
      const traders = idxs.filter((j) => {
        if (j === v || j === T) return false;
        const o = F[k].players[j]?.post;
        const ow = F[k - 1].players[j]?.post;
        return o && ow && dist(o, now) <= RELEASE_ATTACKER_RADIUS && o.percent > ow.percent && isAttackState(ow.actionStateId) && !GRAB_ONLY_STATES.includes(ow.actionStateId);
      });
      if (!traders.length) continue;
      const truth = attackerByInstance(F, k, v, idxs);
      if (truth == null || truth === v) {
        tally.noRecord++;
        continue;
      }
      tally.n++;
      const verdict = truth === T ? "thrower" : traders.includes(truth) ? "bystander" : "other";
      tally[verdict]++;
      const factor = staleMoves.factor(F, k, idxs, charByIdx, T, THROW_MOVE[throwState]);
      const factorBefore = staleMoves.factor(F, k, idxs, charByIdx, T, THROW_MOVE[throwState], { beforeOwnAttack: true, stateFrame: k - 1 });
      const exact = [factor, factorBefore].some((f) => Math.abs(damage - release * f) < 0.011);
      const B = traders[0];
      const bNow = F[k].players[B].post;
      const sameFreeze = bNow.hitlagRemaining === now.hitlagRemaining;
      const saved = [now.lastHitBy, now.instanceHitBy];
      now.lastHitBy = 6;
      now.instanceHitBy = 0;
      let today;
      try {
        today = resolveAttacker(F[k], v, idxs, charByIdx, F, k);
      } finally {
        [now.lastHitBy, now.instanceHitBy] = saved;
      }
      const outcome = today?.index == null ? "open" : today.index === truth ? "right" : "wrong";
      const key = `record: ${verdict.padEnd(9)} exact release ${exact ? "yes" : "no "} same freeze ${sameFreeze ? "yes" : "no "} chain ${outcome}`;
      shapes.set(key, (shapes.get(key) ?? 0) + 1);
      if (LIST) lines.push(`${verdict.padEnd(9)} ${outcome.padEnd(5)} ${replayLabel(path.basename(file))} f${k} P${v} ${name(v)} dmg ${damage.toFixed(2)} froze ${now.hitlagRemaining}; thrower P${T} ${name(T)} release ${release} x ${factor.toFixed(2)}/${factorBefore.toFixed(2)}; bystander P${B} ${name(B)} st${F[k - 1].players[B].post.actionStateId} +${(bNow.percent - F[k - 1].players[B].post.percent).toFixed(2)} froze ${bNow.hitlagRemaining}; record P${truth}; chain ${today ? `P${today.index} ${today.method}` : "open"}`);
    }
  }
}
console.log(`${tally.n} release-frame hits the trade guard reaches, the record naming an attacker (${tally.noRecord} without)`);
console.log(`  the record names the thrower ${tally.thrower}, the bystander caught mid-attack ${tally.bystander}, somebody else ${tally.other}\n`);
for (const [key, n] of [...shapes].sort()) console.log(`  ${key.padEnd(72)} ${n}`);
if (LIST) {
  console.log("");
  for (const l of lines) console.log(l);
}
