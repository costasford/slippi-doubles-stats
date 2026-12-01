// The hits the instance harness's three kinds do not score, each scored in a kind of its own (7 Nov 2026;
// OUTSTANDING.md section 3, "Every hit scored"). scripts/validate-instance-truth.mjs gathers them, a shard at a time
// under scripts/measure.mjs, and this keeps their tallies, merges the shards' and prints them, so that the two scripts
// say the same thing in the same words. Nothing here is read by the three kinds the harness has always scored: their
// lines, their tables and their six files stay as they were, and these hits' errors, open hits and no-player answers go
// to a seventh file, instance-more.json.
//
// The kinds, and the truth each is scored against:
//   unmoved            a broken hit the record cannot move on -- the victim's instance unchanged, no fresh freeze, no
//                      freeze run out -- where that instance is carried, on the frame, by a live item of its one carrier
//                      or by the carrier's own post (liveCarrier). Scored against the record, attackerByInstance. The
//                      truth is an inference, not a reading: the damage is a hit (the glass, a fighter's own move and a
//                      breakout are counted apart before it), a hit writes its own instance onto its victim, and an
//                      instance that did not change was written again by the one thing carrying it live.
//   labelled-silent    a hit with a valid lastHitBy, not its victim, whose record names nobody; scored against lastHitBy,
//   flinchless-silent  which names the record's player on every hit where both name one (bothNamed, and
//                      instanceDisagreesWithLastHitBy beside it, 0 at c1c8796 on every set).
//   self               lastHitBy naming the victim; scored against the record where it names someone (never anybody but
//                      the victim at c1c8796, selfDisagrees 0 on every set), and lastHitBy where it names nobody.
//   labelled-past      past a grafted record's first difference (--records): the record there is another game's and is
//   flinchless-past    grafted as 0, and lastHitBy, the original's own field, is the truth, where it is valid.
//   self-past
import fs from "node:fs";

export function moreTallies() {
  return {
    kinds: {},
    errors: [],
    open: [],
    noPlayer: [],
    // labelled hits on which the record and a valid lastHitBy both name a player, after known-bad-truth.json
    bothNamed: 0,
    // how each unmoved hit's instance is carried on its frame, and the unrecorded hits nothing live carries
    unmovedHow: {},
    unrecordedUncarried: 0,
    // why the record names nobody on a silent hit: no instance at all, an instance nothing carries, or one carried by two
    silentWhy: {},
    // frames counted as no hit (the glass, a fighter's own move, a breakout) on which the record moved or a fresh freeze
    // began, which would say a hit landed after all; a few of each kept
    setAside: {},
    asideSamples: [],
    // past the first difference: frames counted as no hit, and the rest that have no valid lastHitBy and so no truth
    pastSetAside: {},
    pastUnscored: { broken: 0, flinchless: 0 },
  };
}

export const bump = (o, key, n = 1) => (o[key] = (o[key] ?? 0) + n);

export function kindOf(m, name) {
  return (m.kinds[name] ??= { hits: 0, unresolved: 0, noPlayer: 0, truthFrom: {}, byMethod: new Map() });
}

/** One shard's tallies, as JSON can carry them. */
export function serialize(m) {
  return { ...m, kinds: Object.fromEntries(Object.entries(m.kinds).map(([name, k]) => [name, { ...k, byMethod: [...k.byMethod] }])) };
}

/** Add one shard's serialized tallies into `into`. */
export function merge(into, s) {
  if (!s) return;
  for (const [name, k] of Object.entries(s.kinds)) {
    const t = kindOf(into, name);
    t.hits += k.hits;
    t.unresolved += k.unresolved;
    t.noPlayer += k.noPlayer;
    for (const [from, n] of Object.entries(k.truthFrom)) bump(t.truthFrom, from, n);
    for (const [method, e] of k.byMethod) {
      const row = t.byMethod.get(method) ?? { correct: 0, wrong: 0 };
      row.correct += e.correct;
      row.wrong += e.wrong;
      t.byMethod.set(method, row);
    }
  }
  into.errors.push(...s.errors);
  into.open.push(...s.open);
  into.noPlayer.push(...s.noPlayer);
  into.bothNamed += s.bothNamed;
  into.unrecordedUncarried += s.unrecordedUncarried;
  for (const key of ["unmovedHow", "silentWhy", "pastSetAside"]) for (const [k, n] of Object.entries(s[key])) bump(into[key], k, n);
  for (const [k, n] of Object.entries(s.pastUnscored)) bump(into.pastUnscored, k, n);
  for (const [name, a] of Object.entries(s.setAside)) {
    const t = (into.setAside[name] ??= { frames: 0, instanceMoved: 0, freshFreeze: 0 });
    for (const k of Object.keys(t)) t[k] += a[k];
  }
  into.asideSamples.push(...s.asideSamples);
}

const list = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ") || "none";

/** The block both scripts print, after the three kinds' tables. */
export function print(m, { records, disagreements }) {
  console.log(`\nthe hits the three kinds above do not score, each in a kind of its own (scripts/lib/more-kinds.mjs):`);
  console.log(`labelled hits on which the record and a valid lastHitBy both name a player: ${m.bothNamed}, the same player on ${m.bothNamed - disagreements}`);
  const unmoved = Object.values(m.unmovedHow).reduce((a, b) => a + b, 0);
  console.log(`unrecorded broken hits whose instance a live item of its carrier, or the carrier's own post, carries on the frame (the unmoved kind): ${unmoved} (${list(m.unmovedHow)}); carried by nothing live: ${m.unrecordedUncarried}`);
  console.log(`hits with a valid lastHitBy whose record names nobody, by why: ${list(m.silentWhy)}`);
  const aside = Object.entries(m.setAside).map(([k, a]) => `${k} ${a.frames} (record moved ${a.instanceMoved}, a fresh freeze ${a.freshFreeze})`).join(", ");
  console.log(`frames counted as no hit, against the record and the freeze: ${aside || "none"}`);
  if (records) console.log(`past the first difference: counted as no hit ${list(m.pastSetAside)}; no valid lastHitBy, so no truth: broken ${m.pastUnscored.broken}, flinchless ${m.pastUnscored.flinchless}`);
  for (const [name, kind] of Object.entries(m.kinds).sort((a, b) => a[0].localeCompare(b[0]))) {
    let correct = 0, wrong = 0;
    for (const e of kind.byMethod.values()) { correct += e.correct; wrong += e.wrong; }
    console.log(`\n${name} hits: ${kind.hits}, scored against ${list(kind.truthFrom)}`);
    console.log(`  rules answer ${correct + wrong} (${kind.hits ? ((100 * (correct + wrong)) / kind.hits).toFixed(1) : 0}%), leave ${kind.unresolved} open, name a cause but no player on ${kind.noPlayer}`);
    console.log(`  method            correct   wrong   precision`);
    for (const [method, e] of [...kind.byMethod].sort((a, b) => b[1].correct + b[1].wrong - (a[1].correct + a[1].wrong))) {
      console.log(`  ${method.padEnd(16)} ${String(e.correct).padStart(7)} ${String(e.wrong).padStart(7)}   ${((100 * e.correct) / (e.correct + e.wrong)).toFixed(2)}%`);
    }
    console.log(`  ${"ALL".padEnd(16)} ${String(correct).padStart(7)} ${String(wrong).padStart(7)}   ${correct + wrong ? ((100 * correct) / (correct + wrong)).toFixed(2) : "n/a"}%`);
  }
}

/** The seventh file: these kinds' errors, open hits and no-player answers, and the set-aside frames' samples. */
export function write(m) {
  fs.writeFileSync("instance-more.json", JSON.stringify({ errors: m.errors, open: m.open, noPlayer: m.noPlayer, asideSamples: m.asideSamples }, null, 2), "utf8");
  console.log(`${m.errors.length} errors, ${m.open.length} hits left open and ${m.noPlayer.length} answered with no player, of the kinds above, written to instance-more.json`);
}
