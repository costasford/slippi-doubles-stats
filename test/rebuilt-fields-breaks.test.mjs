// The rebuilt freeze's break fixes of 31 Dec 2026: the refinements of 2b33690's readings that survived the
// broken-runs workflow's verifiers, built in four lanes (.cache/debug/residue30/broken/L{hu,first,rehit,b2b}/). Each test
// fails with its own SDS_NO_REBUILD_* switch set and asserts 2b33690's value with it.
import assert from "node:assert/strict";
import test from "node:test";
import { rebuildHitlag } from "../src/rebuiltFields.mjs";

// Lane hu.
{
// Lane hu's three refinements of hurt-undamaged and hurt-clank (src/.rebuiltFields.Lhu.tmp.mjs; the broken-runs workflow's
// result, .cache/debug/residue30/broken/result.json), each a small made-up scene shaped as the runs named in its comment,
// graded against the count the game wrote and, with its switch off, against 2b33690's reading. scene(), run(),
// countdown(), checkScene() and at() as test/rebuilt-fields-residue.test.mjs writes them.

function scene(from, to, slots) {
  const bit = 0x20 * 2 ** 24;
  return () => {
    const frames = {};
    for (let k = from; k <= to; k++) {
      frames[k] = { frame: k, players: {} };
      for (const [i, s] of Object.entries(slots)) frames[k].players[i] = { post: { actionStateId: s.st(k), percent: s.pct(k), lastHitBy: s.by(k), internalCharacterId: s.id, stateFlags: (s.hl[k] > 0 ? bit : 0) + (s.hold?.(k) ? 0x04 * 2 ** 16 : 0), ...(s.crouch?.(k) ? { crouchedAtHit: true } : {}), ...(s.x ? { positionX: s.x(k), positionY: s.y ? s.y(k) : 0 } : {}), ...(s.cnt ? { actionStateCounter: s.cnt(k) } : {}), ...(s.inv ? { hurtboxCollisionState: s.inv(k) } : {}) } };
    }
    return frames;
  };
}
const run = (from, ...counts) => Object.fromEntries(counts.map((n, j) => [from + j, n]));
const countdown = (from, n) => run(from, ...Array.from({ length: n }, (_, j) => n - j));
function checkScene(build, slot, want, switches) {
  const read = rebuildHitlag(build());
  for (const k of Object.keys(read)) assert.equal(read[k].players[slot].post.hitlagRemaining, want[k] ?? 0, `slot ${slot} on ${k}`);
  for (const [name, k, old] of switches) {
    const names = name.split(",");
    for (const n of names) process.env[n] = "1";
    try { assert.equal(rebuildHitlag(build())[k].players[slot].post.hitlagRemaining, old, name); } finally { for (const n of names) delete process.env[n]; }
  }
}
const at = (pairs, dflt) => (k) => { let v = dflt; for (const [from, x] of pairs) if (k >= from) v = x; return v; };

test("hurt-undamaged-partner-stale: a shield partner one under his window's freeze gives the first segment its counts", () => {
  // Shaped as D:/Slippi/doubles 20221215T165535 p2 f7452 (a Fox's neutral aerial, window freeze 7, on a Fox's shield in
  // GuardSetOff, both frozen 6, then a Jigglypuff's hit), the characters and move made up: fighter 0, a Captain Falcon in his up tilt (56, its 13 out at
  // frames 17-21, a plain freeze of 7), lands on fighter 3's shield (GuardSetOff, 181), both frozen 6 -- his hit staled one
  // under the window's 7. Four frames on fighter 2 hits him for 9, frozen 6 afresh. His first segment is the shield's 6
  // counting down; refused, the window's 7 was written.
  const build = scene(8, 24, {
    0: { id: 2, st: () => 56, cnt: (k) => (k < 10 ? 8 + k : 18), pct: at([[0, 30], [14, 39]]), by: at([[0, 6], [14, 2]]), x: () => 0, inv: () => 0, hl: { ...run(10, 6, 5, 4, 3), ...countdown(14, 6) } },
    2: { id: 2, st: () => 65, cnt: () => 9, pct: () => 50, by: () => 6, x: () => -15, inv: () => 0, hl: countdown(14, 6) },
    3: { id: 2, st: () => 181, pct: () => 20, by: () => 0, x: () => 12, inv: () => 0, hl: countdown(10, 6) },
  });
  checkScene(build, "0", { ...run(10, 6, 5, 4, 3), ...countdown(14, 6) }, [["SDS_NO_REBUILD_HURT_UNDAMAGED_PARTNER_STALE", 10, 7]]);
});

test("hurt-undamaged-partner-counter: a Counter's catch frozen with him gives the first segment its counts", () => {
  // Shaped as D:/Slippi/doubles 20220614T170529 p0 f8510 and 20220817T203700 p3 f5953 (a Fox's jab and back aerial
  // caught by a Marth's Counter, both frozen 11), the move and figures made up: fighter 0's up tilt is caught by
  // fighter 3, a Marth in Counter's catch (370), both frozen alike at no freeze of his windows (5 here, made up), and
  // fighter 2 hits him as it runs out. His first segment is the Marth's counts; refused, the window's 7 was written.
  const build = scene(8, 24, {
    0: { id: 2, st: () => 56, cnt: (k) => (k < 10 ? 8 + k : 18), pct: at([[0, 30], [14, 39]]), by: at([[0, 6], [14, 2]]), x: () => 0, inv: () => 0, hl: { ...run(10, 5, 4, 3, 2), ...countdown(14, 6) } },
    2: { id: 2, st: () => 65, cnt: () => 9, pct: () => 50, by: () => 6, x: () => -15, inv: () => 0, hl: countdown(14, 6) },
    3: { id: 18, st: () => 370, pct: () => 20, by: () => 0, x: () => 12, inv: () => 0, hl: countdown(10, 5) },
  });
  checkScene(build, "0", { ...run(10, 5, 4, 3, 2), ...countdown(14, 6) }, [["SDS_NO_REBUILD_HURT_UNDAMAGED_PARTNER_COUNTER", 10, 7]]);
});

test("hurt-clank-above: a run no longer than the clanked hitbox's freeze is the clank's own, the hurt inside it unseen", () => {
  // Shaped as D:/Slippi/doubles 20260720T172259 p1 f1579 (a Fox in ReboundStop, his run of 5 recorded straight down), the
  // character and move made up: fighter 0's up tilt (56, its 13 out at frames 17-21, plain 7, on
  // the frame before the clank) clanks on frame 10 and he enters ReboundStop (237), frozen 7, nobody else frozen; a frame
  // on fighter 2 hits him for 9, frozen 6 -- exactly what is left, so the record counts 7 straight down. Hurt-clank read
  // the hurt as a restart, the clank's frame then run out on it, 6.
  const build = scene(8, 24, {
    0: { id: 2, st: at([[0, 56], [10, 237]]), cnt: (k) => (k < 10 ? 8 + k : 1), pct: at([[0, 30], [11, 39]]), by: at([[0, 6], [11, 2]]), x: () => 0, inv: () => 0, hl: countdown(10, 7) },
    2: { id: 2, st: () => 65, cnt: () => 9, pct: () => 50, by: () => 6, x: () => -15, inv: () => 0, hl: countdown(11, 6) },
  });
  checkScene(build, "0", countdown(10, 7), [["SDS_NO_REBUILD_HURT_CLANK_ABOVE", 10, 6]]);
});

}

// Lane first.
{
// Lane first's readings of the rebuilt freeze (src/.rebuiltFields.Lfirst.tmp.mjs, built by
// .cache/debug/residue30/broken/Lfirst/make-final.mjs from src/rebuiltFields.mjs at 2b33690): throw-box-run,
// throw-box-rise, needles-range and first-partner-tip, each a small scene graded against the count the game wrote and,
// with its switch off, against 2b33690's reading. Made-up cases shaped as the runs named in each reading's comment; the
// scene helpers are test/rebuilt-fields-residue.test.mjs's.

function scene(from, to, slots) {
  const bit = 0x20 * 2 ** 24;
  return () => {
    const frames = {};
    for (let k = from; k <= to; k++) {
      frames[k] = { frame: k, players: {} };
      for (const [i, s] of Object.entries(slots)) frames[k].players[i] = { post: { actionStateId: s.st(k), percent: s.pct(k), lastHitBy: s.by(k), internalCharacterId: s.id, stateFlags: (s.hl[k] > 0 ? bit : 0) + (s.hold?.(k) ? 0x04 * 2 ** 16 : 0), ...(s.crouch?.(k) ? { crouchedAtHit: true } : {}), ...(s.x ? { positionX: s.x(k), positionY: s.y ? s.y(k) : 0 } : {}), ...(s.cnt ? { actionStateCounter: s.cnt(k) } : {}), ...(s.inv ? { hurtboxCollisionState: s.inv(k) } : {}) } };
    }
    return frames;
  };
}
const run = (from, ...counts) => Object.fromEntries(counts.map((n, j) => [from + j, n]));
const countdown = (from, n) => run(from, ...Array.from({ length: n }, (_, j) => n - j));
function checkScene(build, slot, want, switches) {
  const read = rebuildHitlag(build());
  for (const k of Object.keys(read)) assert.equal(read[k].players[slot].post.hitlagRemaining, want[k] ?? 0, `slot ${slot} on ${k}`);
  for (const [name, k, old] of switches) {
    const names = name.split(",");
    for (const n of names) process.env[n] = "1";
    try { assert.equal(rebuildHitlag(build())[k].players[slot].post.hitlagRemaining, old, name); } finally { for (const n of names) delete process.env[n]; }
  }
}
const at = (pairs, dflt) => (k) => { let v = dflt; for (const [from, x] of pairs) if (k >= from) v = x; return v; };
const withItems = (build, ...fs) => () => { const F = build(); for (const f of Object.values(F)) f.items = fs.flatMap((g) => g(f.frame)); return F; };

test("throw-box-run: on a run with no restart the throw's box freeze must run out on the run's last frame", () => {
  // A Captain Falcon (2) in his forward throw (219), counter 12, its one window's 5 out (a plain 4), lets fighter 3 go
  // from Thrown (239) on 10 into DamageFly (88), her rise 9 (a plain 6, so throw-box-rise passes); her run is 3 frames
  // with nothing restarting it, so the box's 4 is no freeze of it (the box landed staled, as at 20220424T220930 f1912).
  // Her run is the look-ahead's 3, 2, 1, not throw-box's 4, 3, 2.
  const want = countdown(10, 3);
  checkScene(scene(7, 18, {
    2: { id: 2, st: at([[0, 14], [8, 219], [13, 14]]), cnt: () => 12, pct: () => 40, by: () => 6, x: () => 0, hl: countdown(10, 3) },
    3: { id: 22, st: at([[0, 239], [10, 88]]), pct: at([[0, 20], [10, 29]]), by: at([[0, 6], [10, 2]]), x: () => 10, hl: want },
  }), "3", want, [["SDS_NO_REBUILD_THROW_BOX_RUN", 10, 4]]);
});

test("throw-box-rise: a throw's box did not land on a thrown fighter whose rise freezes less than it", () => {
  // The same throw lets fighter 3 go on 10 with a rise of 2 (the release alone, a plain 3, under the box's 4); fighter
  // 0's 12 lands on her on 13 (7). Her run before 13 is the release's 3, 2, 1, not the box's 4, 3, 2.
  const want = { ...run(10, 3, 2, 1), ...countdown(13, 7) };
  checkScene(scene(7, 24, {
    0: { id: 9, st: () => 60, pct: () => 30, by: () => 6, x: () => 20, hl: countdown(13, 7) },
    2: { id: 2, st: at([[0, 14], [8, 219], [14, 14]]), cnt: () => 12, pct: () => 40, by: () => 6, x: () => 0, hl: countdown(10, 3) },
    3: { id: 22, st: at([[0, 239], [10, 88]]), pct: at([[0, 20], [10, 22], [13, 34]]), by: at([[0, 6], [10, 2], [13, 0]]), x: () => 10, hl: want },
  }), "3", want, [["SDS_NO_REBUILD_THROW_BOX_RISE", 10, 4]]);
});

test("needles-range: two needles gone beside her do not share a rise one needle holds", () => {
  // Two of a Sheik's (fighter 1, 7) needles fly within 40 of fighter 0's middle on 9 and are gone on 10, one landing on
  // him for 3 (a plain 4), the other at the floor 30 away (as at 20220327T012202 f631); fighter 2's 12 lands on him on 13
  // (7). A share of 1.5 is under any needle's 1.65, so his run before 13 is the one needle's 4, 3, 2, not plain(1.5)'s
  // 3, 2, 1.
  const needle = (id, x, y) => (k) => (k <= 9 ? [{ typeId: 79, spawnId: id, state: 0, owner: 1, positionX: x, positionY: y, damageTaken: 0 }] : []);
  const want = { ...run(10, 4, 3, 2), ...countdown(13, 7) };
  checkScene(withItems(scene(7, 24, {
    0: { id: 9, st: () => 14, pct: at([[0, 30], [10, 33], [13, 45]]), by: at([[0, 6], [10, 1], [13, 2]]), x: () => 0, hl: want },
    1: { id: 7, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} },
    2: { id: 2, st: () => 60, pct: () => 50, by: () => 6, x: () => 60, hl: countdown(13, 7) },
  }), needle(1, -4, 10), needle(2, 30, 0)), "0", want, [["SDS_NO_REBUILD_NEEDLES_RANGE", 10, 3]]);
});

test("first-partner-tip: a run begun by a tip takes no count off a shield nearby", () => {
  // Fighter 1 (a Sheik in Wait), unhurt, freezes afresh on 10 as her lastHitBy turns to fighter 0 -- a tip, its half's
  // freeze 3 -- and fighter 0's whole hit of 2 (a plain 3) lands on 11 (as at 20230107T203602 f8035). A shield 15 away
  // (fighter 2, GuardSetOff, 181) stands frozen, count 6 on 10. Her first frame is the tip's 3, not the shield's 6.
  const want = { 10: 3, ...countdown(11, 3) };
  checkScene(scene(7, 22, {
    0: { id: 2, st: () => 65, pct: () => 30, by: () => 6, x: () => 10, hl: countdown(11, 3) },
    1: { id: 7, st: () => 14, pct: at([[0, 20], [11, 22]]), by: at([[0, 6], [10, 0]]), x: () => 0, hl: want },
    2: { id: 22, st: () => 181, pct: () => 40, by: () => 6, x: () => -15, hl: countdown(8, 8) },
  }), "1", want, [["SDS_NO_REBUILD_FIRST_PARTNER_TIP", 10, 6]]);
});

}

// Lane rehit.
{
// The rehit lane's refinements of rehit-attacker (src/.rebuiltFields.Lrehit.tmp.mjs, markRestarts: rehit-nearest,
// rehit-clank; rehit-late measured and not built, no test), in the style of test/rebuilt-fields-residue.test.mjs: made-up cases shaped as the replays the
// workflow named, every frame of the attacker's slot checked, each switch giving 2b33690's reading back.

function scene(from, to, slots) {
  const bit = 0x20 * 2 ** 24;
  return () => {
    const frames = {};
    for (let k = from; k <= to; k++) {
      frames[k] = { frame: k, players: {} };
      for (const [i, s] of Object.entries(slots)) frames[k].players[i] = { post: { actionStateId: s.st(k), percent: s.pct(k), lastHitBy: s.by(k), internalCharacterId: s.id, stateFlags: (s.hl[k] > 0 ? bit : 0) + (s.hold?.(k) ? 0x04 * 2 ** 16 : 0), ...(s.crouch?.(k) ? { crouchedAtHit: true } : {}), ...(s.x ? { positionX: s.x(k), positionY: s.y ? s.y(k) : 0 } : {}), ...(s.cnt ? { actionStateCounter: s.cnt(k) } : {}), ...(s.inv ? { hurtboxCollisionState: s.inv(k) } : {}) } };
    }
    return frames;
  };
}
const run = (from, ...counts) => Object.fromEntries(counts.map((n, j) => [from + j, n]));
const countdown = (from, n) => run(from, ...Array.from({ length: n }, (_, j) => n - j));
function checkScene(build, slot, want, switches) {
  const read = rebuildHitlag(build());
  for (const k of Object.keys(read)) assert.equal(read[k].players[slot].post.hitlagRemaining, want[k] ?? 0, `slot ${slot} on ${k}`);
  for (const [name, k, old] of switches) {
    const names = name.split(",");
    for (const n of names) process.env[n] = "1";
    try { assert.equal(rebuildHitlag(build())[k].players[slot].post.hitlagRemaining, old, name); } finally { for (const n of names) delete process.env[n]; }
  }
}

test("a shield's fresh freeze beside a nearer attacker frozen with it is no second hit of a farther one", () => {
  // rehit-nearest (D:/Slippi/doubles 20230110T163113 f5688): fighter 0's aerial (66) frozen 7 alone from 10; two frames on
  // fighter 2's aerial lands on fighter 3's shield (Guard, 180, then GuardSetOff, 181), both frozen 5, ending with fighter
  // 0's run. Fighter 3 is 30 from fighter 0 and 10 from fighter 2: the shield hit is fighter 2's, and fighter 0's freeze
  // counts down unbroken. Without the refinement rehit-attacker restarts him there, the frames before run out.
  checkScene(scene(8, 20, {
    0: { id: 15, st: () => 66, pct: () => 40, by: () => 6, x: () => 0, hl: countdown(10, 7) },
    1: { id: 2, st: () => 14, pct: () => 20, by: () => 6, x: () => -100, hl: {} },
    2: { id: 2, st: () => 69, pct: () => 50, by: () => 6, x: () => 40, hl: countdown(12, 5) },
    3: { id: 19, st: (k) => (k >= 12 ? 181 : 180), pct: () => 60, by: () => 6, x: () => 30, hl: countdown(12, 5) },
  }), "0", countdown(10, 7), [["SDS_NO_REBUILD_REHIT_NEAREST", 10, 2], ["SDS_NO_REBUILD_REHIT_NEAREST", 12, 5]]);
});

test("a run begun in a clank's ReboundStop is not restarted by a shield's fresh freeze beside it", () => {
  // rehit-clank (D:/Slippi/doubles 20220517T201449 f1888): fighter 0 clanks into ReboundStop (237), frozen 9 from 10, his
  // clank partner, fighter 1, frozen 7; three frames on fighter 2's aerial lands on fighter 3's shield, both frozen 6,
  // ending with fighter 0's run, fighter 2 30 from the shield and fighter 0 20. Without the refinement rehit-attacker reads
  // it as fighter 0's second hit and writes the clank partner's 7 6 5 before it (rehit-attacker-first).
  checkScene(scene(8, 21, {
    0: { id: 2, st: (k) => (k >= 10 ? 237 : 50), pct: () => 40, by: () => 6, x: () => 0, hl: countdown(10, 9) },
    1: { id: 2, st: (k) => (k >= 10 ? 237 : 50), pct: () => 30, by: () => 6, x: () => -15, hl: countdown(10, 7) },
    2: { id: 15, st: () => 66, pct: () => 50, by: () => 6, x: () => 50, hl: countdown(13, 6) },
    3: { id: 19, st: (k) => (k >= 13 ? 181 : 180), pct: () => 60, by: () => 6, x: () => 20, hl: countdown(13, 6) },
  }), "0", countdown(10, 9), [["SDS_NO_REBUILD_REHIT_CLANK", 10, 7], ["SDS_NO_REBUILD_REHIT_CLANK", 13, 6]]);
});

}

// Lane b2b.
{
// The back-to-back lane's refinements (src/.rebuiltFields.Lb2b.tmp.mjs: b2b-yoshi-guard, gone-b2b, rehit-damaged,
// shared-end-hurt, rehit-item-b2b), in the style of test/rebuilt-fields-residue.test.mjs: made-up cases shaped as the
// replays the workflow named (.cache/debug/residue30/broken), every frame of the slot checked, each switch giving
// 2b33690's reading back.

function scene(from, to, slots, items) {
  const bit = 0x20 * 2 ** 24;
  return () => {
    const frames = {};
    for (let k = from; k <= to; k++) {
      frames[k] = { frame: k, players: {}, ...(items ? { items: items(k) } : {}) };
      for (const [i, s] of Object.entries(slots)) frames[k].players[i] = { post: { actionStateId: s.st(k), percent: s.pct(k), lastHitBy: s.by(k), internalCharacterId: s.id, stateFlags: (s.hl[k] > 0 ? bit : 0) + (s.hold?.(k) ? 0x04 * 2 ** 16 : 0), ...(s.crouch?.(k) ? { crouchedAtHit: true } : {}), ...(s.x ? { positionX: s.x(k), positionY: s.y ? s.y(k) : 0 } : {}), ...(s.cnt ? { actionStateCounter: s.cnt(k) } : {}), ...(s.inv ? { hurtboxCollisionState: s.inv(k) } : {}) } };
    }
    return frames;
  };
}
const run = (from, ...counts) => Object.fromEntries(counts.map((n, j) => [from + j, n]));
const countdown = (from, n) => run(from, ...Array.from({ length: n }, (_, j) => n - j));
function checkScene(build, slot, want, switches) {
  const read = rebuildHitlag(build());
  for (const k of Object.keys(read)) assert.equal(read[k].players[slot].post.hitlagRemaining, want[k] ?? 0, `slot ${slot} on ${k}`);
  for (const [name, k, old] of switches) {
    const names = name.split(",");
    for (const n of names) process.env[n] = "1";
    try { assert.equal(rebuildHitlag(build())[k].players[slot].post.hitlagRemaining, old, name); } finally { for (const n of names) delete process.env[n]; }
  }
}
const at = (pairs, dflt) => (k) => { let v = dflt; for (const [from, x] of pairs) if (k >= from) v = x; return v; };

test("a Yoshi's shield counter moving under his freeze ends no freeze", () => {
  // b2b-yoshi-guard (as at D:/Slippi/doubles 20220606T182656 f7686): fighter 0, a Yoshi (14), in his GuardDamage (344),
  // frozen 7 from 10; his counter moves from 4 to 5 on 12 with the bit standing. The record counts 7 down unbroken;
  // back-to-back split him there, 2 1 and then 5 down.
  checkScene(scene(8, 20, {
    0: { id: 14, st: () => 344, pct: () => 40, by: () => 6, x: () => 0, cnt: at([[0, 4], [12, 5]]), hl: countdown(10, 7) },
    1: { id: 15, st: () => 14, pct: () => 30, by: () => 6, x: () => 100, cnt: (k) => k, hl: {} },
  }), "0", countdown(10, 7), [["SDS_NO_REBUILD_B2B_YOSHI_GUARD", 10, 2]]);
});

// A shield frozen by a Sheik's needles, as test/rebuilt-fields.test.mjs's needle-gone scene: fighter 0 shields (181), a
// needle gone on it on 10 freezes him 4, a second gone on 13 freezes him 4 afresh.
const needles = (k) => [
  ...(k <= 9 ? [{ typeId: 79, spawnId: 1, state: 0, owner: 1, positionX: -6, positionY: 10 }] : []),
  ...(k <= 12 ? [{ typeId: 79, spawnId: 2, state: 0, owner: 1, positionX: -6, positionY: 10 }] : []),
];
const needleWant = { ...run(10, 4, 3, 2), ...countdown(13, 4) };

test("another fighter's back-to-back freeze is no freeze beside a needle gone on a shield", () => {
  // gone-b2b (as at D:/Slippi/doubles 20220510T004843 f2276): fighter 2, far off, in an aerial (66) frozen 2 from 11,
  // then back to back 5 more from 13, his counter moving there. Needle-gone's "nobody else begins a freeze" test took
  // his second freeze for one begun beside the second needle, and the chain lost its restart: 7 down.
  checkScene(scene(8, 20, {
    0: { id: 3, st: () => 181, pct: () => 30, by: () => 6, x: () => 0, hl: needleWant },
    1: { id: 19, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} },
    2: { id: 15, st: () => 66, pct: () => 50, by: () => 6, x: () => 200, cnt: at([[0, 3], [13, 4]]), hl: { ...countdown(11, 2), ...countdown(13, 5) } },
  }, needles), "0", needleWant, [["SDS_NO_REBUILD_GONE_B2B", 10, 7]]);
});

test("a back-to-back freeze beside a needle's restart of a shield is no second shield hit", () => {
  // rehit-item-b2b (as at D:/Slippi/doubles 20260804T210020 f7528): fighter 2 beside the shield (20 off), in an aerial
  // (66) frozen 2 from 11 and back to back 4 more from 13, ending with fighter 0's run. Shield-rehit read his second
  // freeze as a second shield hit on 13 and wrote the counts before it his, 3 2 1, where the needle chain's are 4 3 2.
  checkScene(scene(8, 20, {
    0: { id: 3, st: () => 181, pct: () => 30, by: () => 6, x: () => 0, hl: needleWant },
    1: { id: 19, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} },
    2: { id: 15, st: () => 66, pct: () => 50, by: () => 6, x: () => 20, cnt: at([[0, 3], [13, 4]]), hl: { ...countdown(11, 2), ...countdown(13, 4) } },
  }, needles), "0", needleWant, [["SDS_NO_REBUILD_REHIT_ITEM_B2B", 10, 3]]);
});

test("a damaged run's second shield hit restarts the attacker's freeze", () => {
  // rehit-damaged (as at D:/Slippi/doubles 20220823T201709 f5550): fighter 0, a Ganondorf, in his forward aerial (66),
  // unhurt, lands 25.63 on fighter 1 on 10 (frozen 11) and on fighter 2's shield (181) on 11, frozen 11 afresh and ending
  // with his run. His run takes fighter 1's damage, whose largest freeze (16) is longer than his 12 frames, so the
  // too-long test found nothing and rehit-attacker asked undamaged runs alone: 12 down.
  const p = 40, q = Math.fround(p + 25.63);
  checkScene(scene(8, 26, {
    0: { id: 25, st: () => 66, pct: () => 30, by: () => 6, x: () => 0, cnt: () => 9, hl: { ...run(10, 11), ...countdown(11, 11) } },
    1: { id: 15, st: (k) => (k >= 10 ? 88 : 14), pct: (k) => (k >= 10 ? q : p), by: (k) => (k >= 10 ? 0 : 6), x: () => 10, hl: countdown(10, 11) },
    2: { id: 2, st: () => 181, pct: () => 20, by: () => 6, x: () => -15, hl: countdown(11, 11) },
    3: { id: 1, st: () => 14, pct: () => 10, by: () => 6, x: () => 150, hl: {} },
  }), "0", { ...run(10, 11), ...countdown(11, 11) }, [["SDS_NO_REBUILD_REHIT_DAMAGED", 10, 12], ["SDS_NO_REBUILD_REHIT_ATTACKER", 10, 12]]);
});

test("a hurt whose freeze is the rest of a too-long run restarts it ahead of a later shared end", () => {
  // shared-end-hurt (as at D:/Slippi/doubles 20230107T210328 f353): fighter 0 hurt 5 on 10 (frozen 4) and 12 on 13,
  // frozen 7 afresh to the run's end, 19; fighter 2, far off, begins a freeze of 5 on 15 that ends with it. The run is
  // too long for its first damage, and the search, walking down from the end, took fighter 2's run ending with it at 15
  // before the hurt at 13: 6 5 and then 5 down.
  const p = 30;
  checkScene(scene(8, 22, {
    0: { id: 2, st: () => 88, pct: at([[0, p], [10, p + 5], [13, p + 17]]), by: at([[0, 6], [10, 1]]), x: () => 0, cnt: () => 1, hl: { ...run(10, 4, 3, 2), ...countdown(13, 7) } },
    1: { id: 2, st: () => 14, pct: () => 20, by: () => 6, x: () => -100, cnt: (k) => k, hl: {} },
    2: { id: 18, st: () => 66, pct: () => 50, by: () => 6, x: () => 200, cnt: at([[0, 3], [15, 4]]), hl: countdown(15, 5) },
  }), "0", { ...run(10, 4, 3, 2), ...countdown(13, 7) }, [["SDS_NO_REBUILD_SHARED_END_HURT", 13, 6]]);
});

}

