// Re-run the magnifying-glass REACH sweep, offline, from one recorded pass.
//
// The comment at REACH in src/magnifyingGlass.mjs calls it the weakest-justified
// number in that file and the first thing to re-run against a third sample. Two
// things made that expensive: a full-corpus run per candidate value, and the
// fact that the original sweep moved one constant that is really two questions
// -- how close a fighter has to be before their presence argues against the
// glass, and how close an item has to be.
//
// Those are not the same question. The real evidence that no hitbox connected is
// that the victim has no hitlag at all (ftCommon_CalcHitlag gives every connect
// some), so both distances are only a second opinion; and an item lying on the
// stage is much weaker evidence of an attacker than a fighter standing there,
// because most items on screen at any moment belong to nobody's current swing.
//
// scripts/validate-instance-truth.mjs records, for every flinchless candidate,
// the intermediate state of the glass decision (glassTickDiagnostics) and what
// the rules then made of it. From that one file every radius, and every pair of
// radii, can be scored exactly:
//
//   glass at (rf, ri)  <=>  tickShape AND (farFromStage OR partnerTick
//                             OR (others > 0 AND nearFighter > rf AND nearItem > ri))
//
// A hit that becomes glass leaves the flinchless population. That is a GAIN when
// the rules had left it open -- damage nobody could explain, now explained by the
// rule that really caused it -- and a LOSS when the rules had answered it
// correctly, because a real hit has been called an act of the camera. Those two
// columns are the whole sweep.
//
// Usage: node scripts/sweep-glass-reach.mjs [diag.json] [--radii 0,10,18,22,30] [--explain rf/ri]
import fs from "node:fs";

const file = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "instance-flinchless-diag.json";
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : fallback;
};
const RADII = arg("--radii", "0,10,14,18,20,21,22,24,26,30").split(",").map(Number);
const rows = JSON.parse(fs.readFileSync(file, "utf8"));

// Only a candidate with the tick's shape can ever be glass, and of those only
// the ones that are neither off camera nor half of a pair are decided by
// distance. Everything else is fixed whatever the radii are, so it is counted
// once and set aside.
const shaped = rows.filter((r) => r.tickShape);
const fixedGlass = shaped.filter((r) => r.farFromStage || r.partnerTick);
const contested = shaped.filter((r) => !r.farFromStage && !r.partnerTick);

console.log(`${rows.length} flinchless candidates recorded`);
console.log(`  ${rows.length - shaped.length} have not got the tick's shape (1 point, no hitlag, nobody holding them) -- never glass at any radius`);
console.log(`  ${fixedGlass.length} are off camera or one of a pair 60 frames apart -- always glass, radius irrelevant`);
console.log(`  ${contested.length} are what the distance test actually decides\n`);

const outcomeOf = (r) => r.outcome ?? "glass-before-scoring";
const counts = {};
for (const r of contested) counts[outcomeOf(r)] = (counts[outcomeOf(r)] ?? 0) + 1;
console.log("what the rules made of the contested ones, at the committed radius:");
for (const [k, n] of Object.entries(counts).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(5)}  ${k}`);
console.log("");

const isGlassAt = (r, rf, ri) => r.others > 0 && (r.nearFighter === null || r.nearFighter > rf) && (r.nearItem === null || r.nearItem > ri);

const score = (rf, ri) => {
  const s = { glass: 0, gained: 0, lost: 0, wrongIn: 0, openLeft: 0, correctLeft: 0 };
  for (const r of contested) {
    const o = outcomeOf(r);
    if (isGlassAt(r, rf, ri)) {
      s.glass++;
      if (o === "open") s.gained++;
      else if (o === "correct") s.lost++;
      else if (o === "wrong") s.wrongIn++;
    } else {
      if (o === "open") s.openLeft++;
      else if (o === "correct") s.correctLeft++;
    }
  }
  return s;
};

const header = () => {
  console.log("radius (fighter/item)    glass   gained     lost   wrong-in   open-left   right-left");
  console.log("-".repeat(89));
};
const row = (label, s) =>
  console.log(
    label.padEnd(22) +
      String(s.glass).padStart(8) +
      String(s.gained).padStart(9) +
      String(s.lost).padStart(9) +
      String(s.wrongIn).padStart(11) +
      String(s.openLeft).padStart(12) +
      String(s.correctLeft).padStart(13),
  );

console.log("=== one radius for both, as the committed rule does it ===");
header();
for (const r of RADII) row(`${r} / ${r}${r === 22 ? "   (committed)" : ""}`, score(r, r));

console.log("\n=== fighters held at 22, item radius swept ===");
header();
for (const r of RADII) row(`22 / ${r}`, score(22, r));

console.log("\n=== items held at 22, fighter radius swept ===");
header();
for (const r of RADII) row(`${r} / 22`, score(r, 22));

console.log("\nA row is worth taking only when `lost` is 0 and `gained` beats the");
console.log("committed row. `wrong-in` is damage the rules were getting wrong anyway, so");
console.log("moving it to the glass costs no accuracy -- but it does stop a wrong answer");
console.log("being reported, so it is shown apart rather than folded into either column.");

// The two radii were only ever moved together, so the pair that is best while
// still costing nothing has never been looked for. This walks the grid and
// reports every free pair (lost === 0), best first.
if (process.argv.includes("--grid")) {
  const STEPS = [0, 4, 8, 10, 12, 14, 16, 18, 19, 20, 21, 22, 24, 26, 30];
  const free = [];
  for (const rf of STEPS) {
    for (const ri of STEPS) {
      const s2 = score(rf, ri);
      if (s2.lost === 0) free.push({ rf, ri, ...s2 });
    }
  }
  free.sort((a, b) => b.gained - a.gained || b.rf - a.rf || b.ri - a.ri);
  console.log("");
  console.log("=== every (fighter, item) pair that costs nothing, best first ===");
  header();
  for (const f of free.slice(0, 14)) row(`${f.rf} / ${f.ri}`, f);
  const best = free[0];
  console.log("");
  console.log(`best free pair: fighter ${best.rf}, item ${best.ri} -- explains ${best.gained} hits the rules leave open, loses none`);
  console.log(`committed 22/22 explains 0 of those 31 and loses none either, so the gain is ${best.gained} of 31.`);
}

const show = arg("--explain", null);
if (show) {
  const [rf, ri] = show.split("/").map(Number);
  console.log(`\n=== hits that change between 22/22 and ${rf}/${ri} ===`);
  let n = 0;
  for (const r of contested) {
    const was = isGlassAt(r, 22, 22);
    const now = isGlassAt(r, rf, ri);
    if (was === now) continue;
    n++;
    console.log(`  ${(now ? "NEWLY GLASS" : "no longer glass").padEnd(16)} ${r.file} f${r.frame} P${r.victim} ${outcomeOf(r)} nearFighter=${r.nearFighter} nearItem=${r.nearItem} items=${r.items} y=${r.y}`);
  }
  if (!n) console.log("  none");
}
