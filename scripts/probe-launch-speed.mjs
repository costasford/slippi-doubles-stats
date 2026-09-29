// Does Melee's knockback formula predict the launch speed the replay recorded?
//
// src/knockback.mjs implements the formula, src/data/weights.json holds the
// victim weights it needs, and every hitbox on the disc already carries the
// knockbackGrowth, baseKnockback and weightSetKnockback beside its damage. If
// the three together predict post.selfInducedSpeeds on hits whose attacker the
// game names, then a candidate's move predicts a launch SPEED as well as an
// angle -- and the magnitude is a much finer signature than the angle, which
// clusters on a handful of values across the whole cast.
//
// It is also the decisive check on the whole chain. A close fit says the disc
// table, the weight table and the formula are all right and the field means what
// it is taken to mean. A poor fit says one of them is wrong, and which row it
// fails on says which.
//
// Restricted to moves whose hitboxes agree on the three knockback parameters, so
// there is one prediction to compare rather than a set -- the same restriction
// probe-knockback-angle.mjs makes on the angle. The looser question a rule would
// actually ask, whether ANY of the move's hitboxes fits, is reported beside it.
//
// Usage: node scripts/probe-launch-speed.mjs <folder> [--workers N] [--from N] [--limit N]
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
const isChild = process.argv.includes("--child");
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));

if (isChild) {
  const { SlippiGame, characters } = await import("@slippi/slippi-js/node");
  const { getMoveHitboxes } = await import("../src/framedata.mjs");
  const { launchSpeed, weightOf, TUMBLE_THRESHOLD, KNOCKBACK_TO_SPEED } = await import("../src/knockback.mjs");
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));
  const TUMBLE_SPEED = TUMBLE_THRESHOLD * KNOCKBACK_TO_SPEED;
  // Melee halves a hit on a grabbed or thrown player for everyone except their
  // holder (ftcoll.c), so the knockback the formula should be given is halved too.
  const inHeld = (st) => (st >= 0xdf && st <= 0xe8) || (st >= 0xed && st <= 0xf3);
  const out = { games: 0, single: 0, ratios: {}, byPredicted: {}, anyFits: 0, anyTested: 0, noWeight: 0, worst: [], best: [] };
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
    for (const k of Object.keys(F).map(Number)) {
      for (const v of idxs) {
        const now = P(k, v);
        const before = P(k - 1, v);
        if (!now || !before) continue;
        const dmg = now.percent - before.percent;
        if (!(dmg > 0.001)) continue;
        const a = now.lastHitBy;
        if (a == null || a === 6 || a === v || !idxs.includes(a)) continue;
        const at = P(k, a);
        if (!at) continue;
        const sp = now.selfInducedSpeeds;
        if (!sp) continue;
        // Two victims hurt together and this victim's launch could be either hit's.
        if (idxs.some((j) => j !== v && (P(k, j)?.percent ?? 0) - (P(k - 1, j)?.percent ?? 0) > 0.001)) continue;
        const weight = weightOf(nameOf.get(v));
        if (weight == null) {
          out.noWeight++;
          continue;
        }
        const nearItem = [...new Map((F[k]?.items ?? []).map((it) => [it.spawnId, it])).values()].some((it) => it.owner !== v && idxs.includes(it.owner) && Math.hypot((it.positionX ?? 0) - now.positionX, (it.positionY ?? 0) - now.positionY) <= 30);
        const boxes = getMoveHitboxes(nameOf.get(a), at.actionStateId);
        if (!boxes?.length) continue;
        const measured = Math.hypot(sp.attackX, sp.attackY);
        const predictions = boxes.map((b) => launchSpeed(b, b.damage ?? dmg, now.percent, weight)).filter((x) => x != null);
        if (!predictions.length) continue;
        // The loose question: does any of the move's hitboxes fit? Within 5%,
        // which is wide enough to absorb the float rounding in the record.
        out.anyTested++;
        if (predictions.some((p2) => Math.abs(p2 - measured) <= 0.05 * Math.max(p2, measured) + 0.01)) out.anyFits++;
        // The strict question needs a move with exactly one hitbox: then there is
        // no choosing which one landed, and the three candidate readings of the
        // formula's inputs can be compared against each other honestly.
        //
        // Which damage does the formula use, and which percent? The observed
        // damage is what the victim's percent actually moved by, which is the
        // STALED figure; the hitbox's own damage is the fresh one. The first run
        // of this probe answered it by accident: a Jigglypuff bair dealing 9.36
        // (a staled 12) predicted 4.898 and the replay recorded 5.819, and the
        // same hit predicted with the fresh 12 gives 5.84.
        if (boxes.length !== 1) continue;
        const box = boxes[0];
        const fresh = box.damage;
        const base = fresh == null ? null : launchSpeed(box, fresh, now.percent, weight);
        // Two mechanics the residue named. A crouching victim takes two thirds of
        // the knockback -- crouch cancelling, and 159 crouched hits fit at 17.61%
        // against 93.01% for the rest, with 0.67 and 0.66 the two commonest miss
        // ratios. And a launch speed sheds 0.051 a frame once the victim moves, so
        // a record written after one frame of that is short by a fixed amount,
        // which shows up as a ratio that gets worse the smaller the launch --
        // exactly the 0.93 to 0.98 band.
        const crouching = before.actionStateId >= 0x27 && before.actionStateId <= 0x29;
        const CROUCH_CANCEL = 2 / 3;
        const variants = {
          "staled d, actual p": launchSpeed(box, dmg, now.percent, weight),
          "fresh d, actual p": base,
          "fresh d, fresh p": fresh == null ? null : launchSpeed(box, fresh, before.percent + fresh, weight),
          "+ crouch cancel": base == null ? null : crouching ? base * CROUCH_CANCEL : base,
          "+ crouch, one frame of decay": base == null ? null : (crouching ? base * CROUCH_CANCEL : base),
        };
        // The decay variant is scored against a window rather than a point, so it
        // needs its own comparison; the table below understands the name.
        const decayAware = variants["+ crouch, one frame of decay"];
        const staled = fresh != null && dmg < fresh - 0.01;
        // Did a launching hitbox land on this victim AT ALL this frame? A hit
        // freezes both sides, so a victim with no hitlag was not hit by an
        // ordinary hitbox -- Fox's laser is flinchless and gives neither side
        // any, which is why 10,970 of its hits read as a 90-degree launch: the
        // victim was already tumbling from something else and the vector on
        // record is that hit's, mid-decay (attackX reaches zero before attackY,
        // leaving pure vertical). A throw is the other way round, launching its
        // victim with no hitlag at all, so it is counted apart.
        const victimFroze = (now.hitlagRemaining ?? 0) > 0;
        const thrown = at.actionStateId >= 0xdb && at.actionStateId <= 0xde;
        const gate = victimFroze ? "victim froze" : thrown ? "no freeze, a throw" : "no freeze, not a throw";
        // Why do the misses miss? The rule that uses this channel treats "your
        // move cannot have produced this launch" as "your move did not land", so
        // every systematic miss is a false veto waiting to happen. Each dimension
        // below is a mechanic that could scale the knockback the formula does not
        // know about.
        const grabbed = inHeld(before.actionStateId);
        const crouched = before.actionStateId >= 0x27 && before.actionStateId <= 0x29;
        const grounded = !(now.actionStateId >= 0x54 && now.actionStateId <= 0x5b);
        const alreadyFlying = before.actionStateId >= 0x4b && before.actionStateId <= 0x5b;
        const dims = {
          "victim was grabbed or held": grabbed,
          "victim was crouching": crouched,
          "victim ends grounded": grounded,
          "victim was already in a damage state": alreadyFlying,
          "damage under 3": dmg < 3,
          "percent over 120": now.percent > 120,
          "an item was near the victim": nearItem,
        };
        for (const [label, pred] of Object.entries(variants)) {
          if (pred == null || !(pred > 0)) continue;
          const r2 = measured / pred;
          let hit = r2 >= 0.98 && r2 <= 1.02;
          if (label === "+ crouch, one frame of decay" && !hit && decayAware > 0) {
            const shed = decayAware - 0.051;
            hit = shed > 0 && measured / shed >= 0.98 && measured / shed <= 1.02;
          }
          const vrow = (out.variants ??= {});
          const bucket = (vrow[label] ??= { n: 0, exact: 0, staleN: 0, staleExact: 0 });
          bucket.n++;
          if (hit) bucket.exact++;
          if (staled) {
            bucket.staleN++;
            if (hit) bucket.staleExact++;
          }
          if (label === "fresh d, actual p") {
            const grow = ((out.byGate ??= {})[gate] ??= { n: 0, exact: 0 });
            grow.n++;
            if (hit) grow.exact++;
            if (victimFroze) {
              // How big was the launch the formula predicted? One frame of decay
              // is a fixed 0.051, so on a small launch it is a large share and on
              // a big one it is noise -- if the fit rate climbs with size, the
              // channel should only be trusted above some size.
              const pb = pred < 0.25 ? "<0.25" : pred < 0.5 ? "0.25-0.5" : pred < 1 ? "0.5-1" : pred < 2 ? "1-2" : pred < 4 ? "2-4" : ">=4";
              const prow = ((out.byPredSize ??= {})[pb] ??= { n: 0, hit: 0, hitDecay: 0 });
              prow.n++;
              if (hit) prow.hit++;
              {
                const c2 = before.actionStateId >= 0x27 && before.actionStateId <= 0x29 ? pred * (2 / 3) : pred;
                const r4 = measured / c2;
                const shed = c2 - 0.051;
                if ((r4 >= 0.98 && r4 <= 1.02) || (shed > 0 && measured / shed >= 0.98 && measured / shed <= 1.02)) prow.hitDecay++;
              }
              for (const [dim, on] of Object.entries(dims)) {
                const drow = ((out.byDim ??= {})[dim] ??= { onN: 0, onHit: 0, offN: 0, offHit: 0 });
                if (on) {
                  drow.onN++;
                  if (hit) drow.onHit++;
                } else {
                  drow.offN++;
                  if (hit) drow.offHit++;
                }
              }
              // And what the ratio looks like when it misses, since a constant
              // ratio is a multiplier the formula is missing.
              if (!hit && pred > 0) {
                const r3 = (measured / pred).toFixed(2);
                out.missRatios ??= {};
                out.missRatios[r3] = (out.missRatios[r3] ?? 0) + 1;
              }
            }
          }
        }
        const predicted = variants["fresh d, actual p"] ?? variants["staled d, actual p"];
        if (predicted == null || !(predicted > 0)) continue;
        out.single++;
        const ratio = predicted > 0 ? measured / predicted : null;
        if (ratio == null) continue;
        const rb = ratio < 0.02 ? "~0 (no launch)" : ratio < 0.5 ? "<0.5" : ratio < 0.9 ? "0.5-0.9" : ratio < 0.98 ? "0.9-0.98" : ratio <= 1.02 ? "0.98-1.02" : ratio <= 1.1 ? "1.02-1.1" : ratio <= 2 ? "1.1-2" : ">2";
        out.ratios[rb] = (out.ratios[rb] ?? 0) + 1;
        // Split on whether the formula says the victim should have been launched
        // at all. Below the tumble threshold Melee writes no launch vector, so a
        // ratio of zero there is the formula being RIGHT, not wrong.
        const side = predicted < TUMBLE_SPEED ? "below tumble" : "above tumble";
        const row = (out.byPredicted[side] ??= { n: 0, exact: 0, zero: 0 });
        row.n++;
        if (rb === "0.98-1.02") row.exact++;
        if (rb === "~0 (no launch)") row.zero++;
        if (side === "above tumble" && rb !== "0.98-1.02" && out.worst.length < 30) {
          out.worst.push({ f: path.basename(files[i]), frame: k, ch: nameOf.get(a), st: at.actionStateId, vic: nameOf.get(v), dmg: Number(dmg.toFixed(2)), pct: Number(now.percent.toFixed(2)), pred: Number(predicted.toFixed(3)), got: Number(measured.toFixed(3)) });
        }
        if (side === "above tumble" && rb === "0.98-1.02" && out.best.length < 12) {
          out.best.push({ ch: nameOf.get(a), st: at.actionStateId, vic: nameOf.get(v), dmg: Number(dmg.toFixed(2)), pct: Number(now.percent.toFixed(2)), pred: Number(predicted.toFixed(3)), got: Number(measured.toFixed(3)) });
        }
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

const merged = { games: 0, single: 0, ratios: {}, byPredicted: {}, anyFits: 0, anyTested: 0, noWeight: 0, worst: [], best: [] };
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
          if (c !== 0) return reject(new Error(`worker ${i} exited ${c}: ${e.slice(-800)}`));
          const r = JSON.parse(o);
          merged.games += r.games;
          merged.single += r.single;
          merged.anyFits += r.anyFits;
          merged.anyTested += r.anyTested;
          merged.noWeight += r.noWeight;
          for (const [k, n] of Object.entries(r.ratios)) merged.ratios[k] = (merged.ratios[k] ?? 0) + n;
          for (const [k, n] of Object.entries(r.missRatios ?? {})) {
            merged.missRatios ??= {};
            merged.missRatios[k] = (merged.missRatios[k] ?? 0) + n;
          }
          for (const [k, row] of Object.entries(r.byPredSize ?? {})) {
            const into = ((merged.byPredSize ??= {})[k] ??= { n: 0, hit: 0, hitDecay: 0 });
            for (const f3 of ["n", "hit", "hitDecay"]) into[f3] += row[f3];
          }
          for (const [k, row] of Object.entries(r.byDim ?? {})) {
            const into = ((merged.byDim ??= {})[k] ??= { onN: 0, onHit: 0, offN: 0, offHit: 0 });
            for (const f2 of ["onN", "onHit", "offN", "offHit"]) into[f2] += row[f2];
          }
          for (const [k, row] of Object.entries(r.byGate ?? {})) {
            const into = ((merged.byGate ??= {})[k] ??= { n: 0, exact: 0 });
            into.n += row.n;
            into.exact += row.exact;
          }
          for (const [k, row] of Object.entries(r.variants ?? {})) {
            const into = ((merged.variants ??= {})[k] ??= { n: 0, exact: 0, staleN: 0, staleExact: 0 });
            into.n += row.n;
            into.exact += row.exact;
            into.staleN += row.staleN;
            into.staleExact += row.staleExact;
          }
          for (const [k, row] of Object.entries(r.byPredicted)) {
            const into = (merged.byPredicted[k] ??= { n: 0, exact: 0, zero: 0 });
            into.n += row.n;
            into.exact += row.exact;
            into.zero += row.zero;
          }
          merged.worst.push(...r.worst.slice(0, Math.max(0, 24 - merged.worst.length)));
          merged.best.push(...r.best.slice(0, Math.max(0, 10 - merged.best.length)));
          resolve();
        });
      }),
  ),
);

console.log(`${merged.games} doubles games`);
console.log(`${merged.single} labelled hits from a move whose hitboxes make ONE knockback prediction`);
if (merged.noWeight) console.log(`${merged.noWeight} skipped: no weight for the victim's character`);
console.log("");
console.log("which reading of the formula's inputs fits? (single-hitbox moves only)");
console.log("reading                    n      within 2%     of the staled hits");
for (const [label, r] of Object.entries(merged.variants ?? {})) {
  console.log("  " + label.padEnd(20) + String(r.n).padStart(8) + ((100 * r.exact) / r.n).toFixed(2).padStart(11) + "%" + (r.staleN ? ((100 * r.staleExact) / r.staleN).toFixed(2).padStart(15) + "%  (n=" + r.staleN + ")" : ""));
}
console.log("");
console.log("measured launch speed / predicted, taking the fresh damage and the actual percent");
const order = ["~0 (no launch)", "<0.5", "0.5-0.9", "0.9-0.98", "0.98-1.02", "1.02-1.1", "1.1-2", ">2"];
for (const b of order) {
  const n = merged.ratios[b] ?? 0;
  if (!n) continue;
  console.log(`  ${b.padEnd(16)}${String(n).padStart(9)}${((100 * n) / merged.single).toFixed(2).padStart(8)}%`);
}
console.log("");
console.log("split on whether a launching hitbox landed on this victim at all");
for (const [gate, r] of Object.entries(merged.byGate ?? {}).sort((a, b) => b[1].n - a[1].n)) {
  console.log("  " + gate.padEnd(24) + "n=" + String(r.n).padStart(8) + "   within 2%: " + ((100 * r.exact) / r.n).toFixed(2) + "%");
}
console.log("  A low rate on the no-freeze rows is the channel being SILENT, not wrong: no hitbox");
console.log("  launched this victim now, so the vector on record belongs to an earlier hit.");
console.log("");
console.log("fit rate against how big a launch the formula predicted (frozen victims only)");
console.log("predicted        n     plain   with crouch and a frame of decay");
for (const b of ["<0.25", "0.25-0.5", "0.5-1", "1-2", "2-4", ">=4"]) {
  const r = (merged.byPredSize ?? {})[b];
  if (!r) continue;
  console.log("  " + b.padEnd(10) + String(r.n).padStart(8) + ((100 * r.hit) / r.n).toFixed(2).padStart(9) + "%" + ((100 * r.hitDecay) / r.n).toFixed(2).padStart(14) + "%");
}
console.log("");
console.log("of the hits where the victim DID freeze, what marks out the misses");
console.log("condition                              with it        without it");
for (const [dim, r] of Object.entries(merged.byDim ?? {})) {
  const on = r.onN ? ((100 * r.onHit) / r.onN).toFixed(2) + "% of " + r.onN : "-";
  const off = r.offN ? ((100 * r.offHit) / r.offN).toFixed(2) + "% of " + r.offN : "-";
  console.log("  " + dim.padEnd(38) + on.padEnd(15) + off);
}
console.log("");
console.log("measured/predicted on the misses, most common first -- a repeated value is a");
console.log("multiplier the formula has not been told about:");
{
  const rows2 = Object.entries(merged.missRatios ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 14);
  const tot = Object.values(merged.missRatios ?? {}).reduce((x, y) => x + y, 0);
  for (const [r3, n] of rows2) console.log("  " + String(r3).padStart(6) + String(n).padStart(8) + ((100 * n) / tot).toFixed(1).padStart(7) + "%");
}
console.log("");
console.log("split on whether the formula says the victim should tumble at all");
for (const [side, r] of Object.entries(merged.byPredicted)) {
  console.log(`  ${side.padEnd(14)} n=${String(r.n).padStart(8)}   within 2%: ${((100 * r.exact) / r.n).toFixed(2)}%   no launch recorded: ${((100 * r.zero) / r.n).toFixed(2)}%`);
}
console.log("");
console.log(`any of the move's hitboxes fits within 5%: ${merged.anyFits} of ${merged.anyTested} (${((100 * merged.anyFits) / merged.anyTested).toFixed(2)}%)`);
console.log("  -- the looser test, over every move including the multi-parameter ones");
console.log("");
console.log("hits the formula gets right:");
for (const s2 of merged.best) console.log(`  ${s2.ch.padEnd(15)} state ${String(s2.st).padEnd(4)} on ${s2.vic.padEnd(15)} ${String(s2.dmg).padStart(6)} dmg at ${String(s2.pct).padStart(6)}%   predicted ${String(s2.pred).padStart(7)}  got ${s2.got}`);
console.log("");
console.log("hits it does not, where it said the victim should tumble:");
for (const s2 of merged.worst) console.log(`  ${s2.f} f${s2.frame}  ${s2.ch.padEnd(15)} state ${String(s2.st).padEnd(4)} on ${s2.vic.padEnd(15)} ${String(s2.dmg).padStart(6)} dmg at ${String(s2.pct).padStart(6)}%   predicted ${String(s2.pred).padStart(7)}  got ${s2.got}`);
console.log("");
console.log("A tight 0.98-1.02 spike above the tumble threshold means the launch MAGNITUDE is");
console.log("readable, which is a far finer signature than the angle. A wide spread means one");
console.log("of the three inputs -- the disc table, the weights, the formula -- is wrong.");
