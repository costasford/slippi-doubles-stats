// What would a launch-speed rule cost?
//
// On the 92 labelled errors the predicted launch speed picks the truth 29 times
// against 2. That figure is measured over a list of hits already known to be
// wrong, and a probe over an error list finds what a change repairs while being
// structurally blind to what it costs: the 2 are the visible price, and the
// invisible one is hits currently answered RIGHT that a speed rule would break.
// This project has paid that bill before -- a good change was reverted because
// its cost only showed up in a full-corpus net.
//
// So this asks the same question the other way round. Over every labelled hit in
// the corpus, take the recorded launch vector and ask which players' current move
// could have produced it. lastHitBy names who really did, so:
//
//   - exactly one player fits, and it is the named one   the rule is right here
//   - exactly one fits, and it is somebody else          the rule is WRONG here
//   - several fit                                        no worse than today
//   - none fits                                          the channel is silent
//
// The second row is the cost the error list cannot see. It is not the whole cost
// of shipping -- that depends on where in the chain a rule sits and which method
// it would outrank -- but a rule cannot be worth wiring in if its unique answer
// is often the wrong player.
//
// Only hits where the victim froze are counted, which is where the channel can be
// read at all (scripts/probe-launch-speed.mjs: 91.07% against 0.00%).
//
// Usage: node scripts/probe-launch-discriminates.mjs <folder> [--workers N] [--from N] [--limit N] [--tol 0.03]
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
const TOL = opt("--tol", 0.03);
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));

if (isChild) {
  const { SlippiGame, characters } = await import("@slippi/slippi-js/node");
  const { getMoveHitboxes } = await import("../src/framedata.mjs");
  const { launchSpeed, weightOf, SILENT_BELOW_SPEED } = await import("../src/knockback.mjs");
  const fc = await import("./lib/frame-cache.mjs");
  const dir = fc.cacheDir(path.join(here, ".."));
  const out = { games: 0, readable: 0, counts: {}, soleRight: 0, soleWrong: 0, several: 0, severalIncludesTruth: 0, none: 0, truthHadNoMove: 0, wrongSamples: [], byCandidates: {}, split: {}, noItem: { right: 0, wrong: 0 }, itemNear: { right: 0, wrong: 0 } };
  // A projectile's knockback parameters are not on the disc -- the hitbox table is
  // the fighters' subaction scripts -- so where an item could be responsible the
  // truth has nothing to predict from and a teammate's coincidental fit wins by
  // default. Split on it, because that is a condition a rule can check.
  const ITEM_NEAR = 30;
  // The resolver's own staling bounds (src/resolveAttacker.mjs): a hitbox whose
  // fresh damage is D can be seen dealing between D * 0.55 and D * 1.15. Half the
  // coincidental fits in the first run are a hitbox that could never have dealt
  // the damage the victim took -- a Jigglypuff taking 1.82 credited to a Marth
  // move with no hitbox under 7 -- so the damage is a second constraint on the
  // same candidate, and cheap.
  const STALE_DAMAGE_FLOOR = 0.55;
  const MOVE_DAMAGE_CEILING = 1.15;
  const damageFits = (fresh, seen) => fresh == null || (seen >= fresh * STALE_DAMAGE_FLOOR - 0.01 && seen <= fresh * MOVE_DAMAGE_CEILING + 0.01);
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
        if (!(now.percent - before.percent > 0.001)) continue;
        const a = now.lastHitBy;
        if (a == null || a === 6 || a === v || !idxs.includes(a)) continue;
        // The channel is only readable when a hitbox actually froze this victim.
        if (!((now.hitlagRemaining ?? 0) > 0)) continue;
        const sp = now.selfInducedSpeeds;
        if (!sp) continue;
        const measured = Math.hypot(sp.attackX, sp.attackY);
        if (measured < SILENT_BELOW_SPEED) continue;
        const weight = weightOf(nameOf.get(v));
        if (weight == null) continue;
        out.readable++;
        const fits = [];
        const strict = [];
        let hadMove = 0;
        for (const j of idxs) {
          if (j === v) continue;
          const jn = P(k, j);
          const jw = P(k - 1, j);
          if (!jn || !jw) continue;
          // Their attack is their pre-hit state if they were knocked into hitstun
          // on this very frame, as resolveViaMoveHitFrame projects it.
          const st = jn.percent - jw.percent > 0.001 ? jw.actionStateId : jn.actionStateId;
          const boxes = getMoveHitboxes(nameOf.get(j), st);
          if (!boxes?.length) continue;
          const dealt = now.percent - before.percent;
          const scored = boxes
            .map((b) => ({ speed: launchSpeed(b, b.damage ?? 0, now.percent, weight), fresh: b.damage }))
            .filter((x) => x.speed != null && x.speed >= SILENT_BELOW_SPEED);
          if (!scored.length) continue;
          hadMove++;
          const close = (x) => Math.abs(x.speed - measured) <= TOL * Math.max(x.speed, measured) + 0.01;
          if (scored.some(close)) fits.push(j);
          if (scored.some((x) => close(x) && damageFits(x.fresh, dealt))) strict.push(j);
        }
        out.byCandidates[String(hadMove)] = (out.byCandidates[String(hadMove)] ?? 0) + 1;
        if (strict.length === 1) {
          const srow = (out.strictRow ??= { right: 0, wrong: 0 });
          if (strict[0] === a) srow.right++;
          else srow.wrong++;
        } else if (strict.length === 0) out.strictSilent = (out.strictSilent ?? 0) + 1;
        else out.strictSeveral = (out.strictSeveral ?? 0) + 1;
        const anyItemNear = [...new Map((F[k]?.items ?? []).map((it) => [it.spawnId, it])).values()].some((it) => it.owner !== v && idxs.includes(it.owner) && Math.hypot((it.positionX ?? 0) - now.positionX, (it.positionY ?? 0) - now.positionY) <= ITEM_NEAR);
        out.counts[String(fits.length)] = (out.counts[String(fits.length)] ?? 0) + 1;
        if (fits.length === 0) {
          out.none++;
          // A named attacker whose own state carries no hitbox is not the rule
          // being wrong -- there is nothing to predict from. Counted apart.
          const an = P(k, a);
          const aw = P(k - 1, a);
          const ast = an && aw && an.percent - aw.percent > 0.001 ? aw.actionStateId : an?.actionStateId;
          if (!getMoveHitboxes(nameOf.get(a), ast)?.length) out.truthHadNoMove++;
        } else if (fits.length === 1) {
          // Where a tie-breaker would actually act: how many candidates had a
          // hitbox to predict from at all. With one candidate the chain is rarely
          // in doubt; the ambiguity lives at two and three.
          const srow = (out.split[String(hadMove)] ??= { right: 0, wrong: 0 });
          const ibox = anyItemNear ? out.itemNear : out.noItem;
          if (fits[0] === a) {
            out.soleRight++;
            srow.right++;
            ibox.right++;
          } else {
            out.soleWrong++;
            srow.wrong++;
            ibox.wrong++;
            if (out.wrongSamples.length < 25) {
              const an = P(k, a);
              const wn = P(k, fits[0]);
              out.wrongSamples.push({
                f: path.basename(files[i]),
                frame: k,
                victim: nameOf.get(v),
                dmg: Number((now.percent - before.percent).toFixed(2)),
                pct: Number(now.percent.toFixed(2)),
                got: Number(measured.toFixed(3)),
                truth: `${nameOf.get(a)} st${an?.actionStateId}`,
                picked: `${nameOf.get(fits[0])} st${wn?.actionStateId}`,
                itemNear: anyItemNear,
              });
            }
          }
        } else {
          out.several++;
          if (fits.includes(a)) out.severalIncludesTruth++;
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
console.log(`${END - FROM} replays, ${slices.length} workers, tolerance ${(100 * TOL).toFixed(0)}%`);

const merged = { games: 0, readable: 0, counts: {}, soleRight: 0, soleWrong: 0, several: 0, severalIncludesTruth: 0, none: 0, truthHadNoMove: 0, wrongSamples: [], byCandidates: {}, split: {}, noItem: { right: 0, wrong: 0 }, itemNear: { right: 0, wrong: 0 } };
await Promise.all(
  slices.map(
    ([f, t], i) =>
      new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), root, "--child", "--from", String(f), "--limit", String(t), "--tol", String(TOL)], { stdio: ["ignore", "pipe", "pipe"] });
        let o = "";
        let e = "";
        child.stdout.on("data", (d) => (o += d));
        child.stderr.on("data", (d) => (e += d));
        child.on("close", (c) => {
          if (c !== 0) return reject(new Error(`worker ${i} exited ${c}: ${e.slice(-800)}`));
          const r = JSON.parse(o);
          for (const key of ["games", "readable", "soleRight", "soleWrong", "several", "severalIncludesTruth", "none", "truthHadNoMove"]) merged[key] += r[key];
          for (const [k, n] of Object.entries(r.counts)) merged.counts[k] = (merged.counts[k] ?? 0) + n;
          for (const [k, n] of Object.entries(r.byCandidates)) merged.byCandidates[k] = (merged.byCandidates[k] ?? 0) + n;
          for (const [k, row] of Object.entries(r.split ?? {})) {
            const into = (merged.split[k] ??= { right: 0, wrong: 0 });
            into.right += row.right;
            into.wrong += row.wrong;
          }
          for (const key of ["strictSilent", "strictSeveral"]) merged[key] = (merged[key] ?? 0) + (r[key] ?? 0);
          if (r.strictRow) {
            const into = (merged.strictRow ??= { right: 0, wrong: 0 });
            into.right += r.strictRow.right;
            into.wrong += r.strictRow.wrong;
          }
          for (const key of ["noItem", "itemNear"]) {
            merged[key].right += r[key].right;
            merged[key].wrong += r[key].wrong;
          }
          merged.wrongSamples.push(...r.wrongSamples.slice(0, Math.max(0, 20 - merged.wrongSamples.length)));
          resolve();
        });
      }),
  ),
);

const pct = (n) => ((100 * n) / merged.readable).toFixed(2).padStart(7) + "%";
console.log(`${merged.games} doubles games`);
console.log(`${merged.readable} labelled hits where the channel is readable: the victim froze and took a real launch`);
console.log("");
console.log("how many players' current move could have produced the recorded launch");
console.log(`  exactly one, and it IS the named attacker   ${String(merged.soleRight).padStart(8)}${pct(merged.soleRight)}   the rule is right here`);
console.log(`  exactly one, and it is SOMEBODY ELSE        ${String(merged.soleWrong).padStart(8)}${pct(merged.soleWrong)}   <== the cost the error list cannot see`);
console.log(`  several fit                                ${String(merged.several).padStart(8)}${pct(merged.several)}   of which the truth is among them ${merged.severalIncludesTruth}`);
console.log(`  none fits                                  ${String(merged.none).padStart(8)}${pct(merged.none)}   of which the named attacker had no hitbox at all ${merged.truthHadNoMove}`);
console.log("");
const decisive = merged.soleRight + merged.soleWrong;
console.log(`where the rule speaks decisively (exactly one fit): ${merged.soleRight} right, ${merged.soleWrong} wrong -- ${((100 * merged.soleRight) / decisive).toFixed(3)}% right of ${decisive}`);
console.log("");
if (merged.strictRow) {
  const r = merged.strictRow;
  const t = r.right + r.wrong;
  console.log("adding the damage as a second constraint on the same candidate:");
  console.log(`  exactly one fit    ${String(r.right).padStart(8)} right ${String(r.wrong).padStart(6)} wrong   ${((100 * r.right) / t).toFixed(3)}% right of ${t}`);
  console.log(`  none fits          ${String(merged.strictSilent ?? 0).padStart(8)}      several fit ${merged.strictSeveral ?? 0}`);
  console.log("");
}
console.log("the decisive row again, by how many candidates had a hitbox to predict from --");
console.log("a tie-breaker only acts where there is a tie, so the 2-and-3 rows are its bill:");
for (const [n, r] of Object.entries(merged.split).sort((a, b) => Number(a[0]) - Number(b[0]))) {
  const t = r.right + r.wrong;
  console.log(`  ${n} candidate(s) ${String(r.right).padStart(8)} right ${String(r.wrong).padStart(6)} wrong   ${((100 * r.right) / t).toFixed(3)}% right of ${t}`);
}
console.log("");
console.log("and by whether any player's item was within 30 units of the victim, since a");
console.log("projectile's knockback is not on the disc and so cannot be predicted for:");
for (const key of ["noItem", "itemNear"]) {
  const r = merged[key];
  const t = r.right + r.wrong;
  if (!t) continue;
  console.log(`  ${(key === "noItem" ? "no item near" : "an item near").padEnd(14)} ${String(r.right).padStart(8)} right ${String(r.wrong).padStart(6)} wrong   ${((100 * r.right) / t).toFixed(3)}% right of ${t}`);
}
console.log("");
console.log("candidates with a hitbox to predict from, per hit:");
for (const [n, c] of Object.entries(merged.byCandidates).sort((a, b) => Number(a[0]) - Number(b[0]))) console.log(`  ${n} ${String(c).padStart(9)}${pct(c)}`);
console.log("");
console.log("hits where the sole fit is the wrong player:");
for (const s2 of merged.wrongSamples) console.log(`  ${s2.f} f${s2.frame}  ${s2.victim} took ${s2.dmg} at ${s2.pct}%, launched ${s2.got}   truth ${s2.truth}   rule picks ${s2.picked}${s2.itemNear ? "   (an item was near)" : ""}`);
console.log("");
console.log("A high right-share on the decisive row is what makes this worth wiring in. The");
console.log("wrong ones are the real bill, and each is a mechanism to understand before a rule");
console.log("ships -- not a rounding error to accept.");
