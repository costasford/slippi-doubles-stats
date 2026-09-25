// What is in the declined pile?
//
// validate-precision masks a hit's lastHitBy and asks the rules to work the
// attacker out. Where they refuse, it counts a decline and moves on, so the
// number is known and its contents are not. This logs them with enough
// context to group: what the damage was, what the real attacker was doing,
// how far away they were, and whether anything about the frame explains why
// no rule would speak.
//
// Usage: node scripts/probe-declines.mjs <folder> [--from N] [--limit N]

import fs from "node:fs";
import path from "node:path";
const { SlippiGame, characters, calcDamageTaken, isDamaged, isGrabbed, isCommandGrabbed } = await import("@slippi/slippi-js/node");
const { resolveAttacker } = await import("../src/resolveAttacker.mjs");
const { isMagnifyingGlassTick } = await import("../src/magnifyingGlass.mjs");

const root = process.argv[2];
const opt = (f, d) => { const i = process.argv.indexOf(f); return i === -1 ? d : Number(process.argv[i + 1]); };
const FROM = opt("--from", 0), LIMIT = opt("--limit", Infinity);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".slp") ? [path.join(d, e.name)] : []));

const declines = [];
let labelled = 0, games = 0;
for (const file of walk(root).slice(FROM, LIMIT)) {
  let game, frames, settings;
  try { game = new SlippiGame(file); settings = game.getSettings(); frames = game.getFrames(); } catch { continue; }
  if (!settings?.players?.length) continue;
  games++;
  const idxs = settings.players.map((p) => p.playerIndex);
  const charBy = new Map(settings.players.map((p) => [p.playerIndex, p.characterId]));
  const name = (i) => characters.getCharacterName(charBy.get(i));
  for (const key of Object.keys(frames)) {
    const k = Number(key);
    const f = frames[k], prev = frames[k - 1];
    if (!f?.players || !prev?.players) continue;
    for (const v of idxs) {
      const post = f.players[v]?.post, was = prev.players[v]?.post;
      if (!post || !was) continue;
      if (!calcDamageTaken(post, was)) continue;
      const st = post.actionStateId;
      if (!(isDamaged(st) || isGrabbed(st) || isCommandGrabbed(st))) continue;
      const truth = post.lastHitBy;
      if (truth == null || !idxs.includes(truth) || truth === v) continue;
      labelled++;
      const original = post.lastHitBy;
      post.lastHitBy = 6;
      let guess = null;
      try { guess = resolveAttacker(f, v, idxs, charBy, frames, k); } finally { post.lastHitBy = original; }
      if (guess) continue;
      const tp = f.players[truth]?.post;
      const dist = tp ? Math.hypot(tp.positionX - post.positionX, tp.positionY - post.positionY) : null;
      declines.push({
        file: path.basename(file), frame: k, victim: v,
        dmg: Number(calcDamageTaken(post, was).toFixed(2)),
        victimSt: st, victimHitlag: post.hitlagRemaining ?? 0,
        truth, truthChar: name(truth), truthSt: tp?.actionStateId ?? null,
        truthDist: dist === null ? null : Number(dist.toFixed(1)),
        truthHitlag: tp?.hitlagRemaining ?? 0,
        glass: isMagnifyingGlassTick(post, was, { frames, frameNumber: k, playerIndex: v }),
        items: (f.items ?? []).filter((it) => it.owner === truth).length,
      });
    }
  }
}
fs.writeFileSync("declines.json", JSON.stringify(declines, null, 1), "utf8");
console.log(`${games} games, ${labelled} labelled hits, ${declines.length} declined (${((declines.length / labelled) * 100).toFixed(1)}%)`);
const by = (fn) => { const m = new Map(); for (const d of declines) m.set(fn(d), (m.get(fn(d)) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
console.log(`\n  the real attacker was frozen on the frame (their hitbox connected): ${declines.filter((d) => d.truthHitlag > 0).length}`);
console.log(`  the real attacker was in a damage state:   ${declines.filter((d) => d.truthSt >= 75 && d.truthSt <= 91).length}`);
console.log(`  the real attacker owned an item on screen: ${declines.filter((d) => d.items > 0).length}`);
console.log(`  detected as a magnifying-glass tick:       ${declines.filter((d) => d.glass).length}`);
console.log(`  victim took no hitlag:                     ${declines.filter((d) => d.victimHitlag === 0).length}`);
console.log(`\n  commonest damages: ${by((d) => d.dmg).slice(0, 8).map(([k, n]) => `${k} x${n}`).join(", ")}`);
console.log(`  commonest attacker states: ${by((d) => d.truthSt).slice(0, 8).map(([k, n]) => `${k} x${n}`).join(", ")}`);
console.log(`  distance to the real attacker: ${(() => { const ds = declines.map((d) => d.truthDist).filter((x) => x != null).sort((a, b) => a - b); return ds.length ? `median ${ds[Math.floor(ds.length / 2)]}, over 50 units on ${ds.filter((x) => x > 50).length}` : "n/a"; })()}`);
