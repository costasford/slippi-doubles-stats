// Does the Kills table have what it needs, and is L-Cancel really zero?
//
// Two gaps were written down as open: knockouts carried only {frame,
// victimIndex, killerIndex, selfDestruct}, with no kill move, direction or
// percent, and lCancelCount read {success: 0, fail: 0} on the fixture. Neither
// is a claim anything measured -- the fixture is eight seconds of one exchange,
// so a zero there says nothing about a real game. This measures both over real
// replays.
//
// Usage: node scripts/probe-kill-details.mjs <folder> [--from N] [--limit N] [--shard-json F]
import fs from "node:fs";
import path from "node:path";
import { SlippiGame, moves } from "@slippi/slippi-js/node";
import { computeDoublesStats } from "../src/computeDoublesStats.mjs";
import { isDyingState } from "../src/doublesKnockouts.mjs";

const root = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "D:/Slippi/doubles";
const opt = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? Number(process.argv[i + 1]) : fallback;
};
const str = (name) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : null;
};
// No frame cache here, deliberately. scripts/lib/frame-cache.mjs keeps the
// post-frame subset the resolver reads; computeDoublesStats also needs
// pre-frames for inputs and post.lCancelStatus for the count this probe is
// checking, neither of which the cache holds. A cached run would report zero
// L-Cancels for the same reason the fixture does, which is the thing under
// test. So this parses, and is slow.

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));

const t = {
  games: 0,
  kos: 0,
  credited: 0,
  withMove: 0,
  moveButNoKiller: 0,
  killerButNoMove: 0,
  noHitAtAll: 0,
  hitButUnnameable: 0,
  zeroPercentSelfDestructs: 0,
  zeroPercentCredited: 0,
  killMoveLagFrames: {},
  dyingStateAtDeath: 0,
  directions: {},
  moveNames: {},
  unknownMoveIds: {},
  percentMissing: 0,
  percentZero: 0,
  percentMax: 0,
  lcancelSuccess: 0,
  lcancelFail: 0,
  playersWithLcancel: 0,
  playersTotal: 0,
  aerialsLanded: 0,
  zeroLcancelDespiteAerials: 0,
};
const bump = (o, k) => (o[k] = (o[k] ?? 0) + 1);
const failures = [];

for (const file of walk(root).slice(opt("--from", 0), opt("--limit", Infinity))) {
  try {
    const game = new SlippiGame(file);
    const settings = game.getSettings();
    if (!settings || settings.players.length < 3) continue;
    const stats = computeDoublesStats(game);
    if (!stats) continue;
    t.games++;

    for (const ko of stats.knockouts) {
      t.kos++;
      if (ko.killerIndex !== null) t.credited++;
      if (isDyingState(ko.deathAnimation)) t.dyingStateAtDeath++;
      bump(t.directions, String(ko.direction));
      if (ko.percent == null) t.percentMissing++;
      else {
        if (ko.percent === 0) t.percentZero++;
        t.percentMax = Math.max(t.percentMax, ko.percent);
      }
      if (ko.moveId !== null) {
        t.withMove++;
        if (ko.killerIndex === null) t.moveButNoKiller++;
        const info = moves.getMoveInfo(ko.moveId);
        bump(t.moveNames, info.shortName);
        if (info.id === -1) bump(t.unknownMoveIds, String(ko.moveId));
        const lag = ko.frame - ko.killMoveFrame;
        bump(t.killMoveLagFrames, lag === 0 ? "0" : lag <= 10 ? "1-10" : lag <= 60 ? "11-60" : lag <= 150 ? "61-150" : lag <= 300 ? "151-300" : "over 300 (the stock's last hit, src/doublesKnockouts.mjs lastHitThisStock)");
      } else if (ko.killerIndex !== null) {
        t.killerButNoMove++;
        if (ko.killMoveFrame === null) t.noHitAtAll++;
        else t.hitButUnnameable++;
      }
      if (ko.percent === 0) ko.killerIndex === null ? t.zeroPercentSelfDestructs++ : t.zeroPercentCredited++;
    }

    for (const p of stats.actionCounts) {
      t.playersTotal++;
      t.lcancelSuccess += p.lCancelCount.success;
      t.lcancelFail += p.lCancelCount.fail;
      if (p.lCancelCount.success + p.lCancelCount.fail > 0) t.playersWithLcancel++;
      const aerials = ["nair", "fair", "bair", "uair", "dair"].reduce((a, k) => a + p.attackCount[k], 0);
      t.aerialsLanded += aerials;
      // A player with no L-Cancel count at all is only a bug if they threw
      // aerials. Someone who never left the ground has nothing to cancel.
      if (p.lCancelCount.success + p.lCancelCount.fail === 0 && aerials > 0) t.zeroLcancelDespiteAerials++;
    }
  } catch (e) {
    failures.push(`${path.basename(file)}: ${e.message}`);
  }
}

const shard = str("--shard-json");
if (shard) fs.writeFileSync(shard, JSON.stringify({ ...t, failures }), "utf8");
else {
  console.log(JSON.stringify(t, null, 2));
  if (failures.length) console.log(failures.length + " would not parse: " + failures.slice(0, 5).join(" | "));
}
