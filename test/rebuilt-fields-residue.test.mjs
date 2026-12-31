// The rebuilt freeze's readings of 30 Dec 2026 (src/rebuiltFields.mjs; OUTSTANDING.md 7a, "The rebuilt freeze's residue
// read by workflows: a back-to-back freeze, a hurt over his own contact and the run's first counts — built"), each a small
// scene graded against the count the game wrote and, with its switch off, against the old reading. One block a reading
// group, each with its own scene helpers.
import assert from "node:assert/strict";
import test from "node:test";
import { rebuildHitlag } from "../src/rebuiltFields.mjs";

// a counter moving under a standing bit, the back-to-back freeze
{
// The back-to-back readings of the rebuilt freeze (src/rebuiltFields.mjs): back-to-back, back-to-back-partner,
// back-to-back-shield and two-landers-cut. Made-up cases shaped as the replays named in each reading's comment recorded
// them; every frame of the slot checked, each switch giving its old reading back. scene(), run(), countdown(),
// checkScene() and at() as test/rebuilt-fields.test.mjs writes them.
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

test("a counter that moves under a standing bit ends one freeze and begins another", () => {
  // back-to-back: fighter 0's aerial (66) frozen 3, its counter standing at 5; on the frame its freeze runs out his Anim
  // runs (the counter 6) and a new freeze of 5 begins, the bit never clearing. The look-ahead read 8 down.
  checkScene(scene(8, 20, {
    0: { id: 2, st: () => 66, pct: () => 40, by: () => 6, x: () => 0, cnt: at([[0, 4], [10, 5], [13, 6]]), hl: { ...countdown(10, 3), ...countdown(13, 5) } },
    1: { id: 2, st: () => 14, pct: () => 30, by: () => 6, x: () => 80, cnt: (k) => k, hl: {} },
  }), "0", { ...countdown(10, 3), ...countdown(13, 5) }, [["SDS_NO_REBUILD_BACK_TO_BACK", 10, 8], ["SDS_NO_REBUILD_RESTART", 10, 8]]);
});

// As at D:/Slippi/2026-10 20261007T181701 f2266-2279: fighter 0 (a Marth) in his Dolphin Slash (368), frozen 5 alone,
// then back to back 5 more as it lands on fighter 1's shield again, and on fighter 2 for 7 four frames on, frozen 5
// afresh; fighter 1's shield frozen 7 by fighter 3's aerial two frames into fighter 0's first freeze, restarted at 5 with
// his second.
const dolphin = scene(8, 26, {
  0: { id: 18, st: () => 368, pct: () => 20, by: () => 6, x: () => -59, y: () => 0, cnt: at([[0, 5], [10, 6], [15, 7]]), hl: { ...countdown(10, 5), ...run(15, 5, 4, 3, 2), ...countdown(19, 5) } },
  1: { id: 1, st: () => 181, pct: () => 30, by: () => 3, x: () => -51, y: () => 23, cnt: () => 0, hl: { ...run(12, 7, 6, 5), ...countdown(15, 5) } },
  2: { id: 7, st: at([[0, 66], [19, 91]]), pct: at([[0, 50], [19, 57]]), by: at([[0, 6], [19, 0]]), x: () => -33, y: () => 17, cnt: at([[0, 5], [19, 1]]), hl: { ...countdown(12, 7), ...countdown(19, 5) } },
  3: { id: 22, st: () => 66, pct: () => 60, by: () => 6, x: () => -45, y: () => 20, cnt: at([[0, 1], [12, 3]]), hl: countdown(12, 7) },
});

test("a back-to-back freeze on a shield counts down as the shield's", () => {
  // first-partner: fighter 0's second freeze, the shield's 5, overwritten at 2 by his landing on fighter 2.
  checkScene(dolphin, "0", { ...countdown(10, 5), ...run(15, 5, 4, 3, 2), ...countdown(19, 5) }, [["SDS_NO_REBUILD_FIRST_PARTNER", 15, 4]]);
});

test("a lander hurt inside his own run caps nothing", () => {
  // two-landers-cut (as at D:/Slippi/2026-10 20261025T213906 f8370-8378): a Falco's 12 (fighter 1) and a Mario's 0.86
  // (fighter 3, his special 348) land on a Fox (fighter 0, 12.86, frozen 7); the Mario lands 0.86 on the Falco three
  // frames on, and on the Fox six, each frozen 3, his own freezes back to back.
  const p = 30, q = Math.fround(p + 12.86), r = Math.fround(q + 0.86);
  checkScene(scene(8, 22, {
    0: { id: 1, st: () => 90, pct: at([[0, p], [10, q], [16, r]]), by: at([[0, 6], [10, 3]]), x: () => -76, y: () => 3, cnt: () => 1, hl: { ...run(10, 7, 6, 5, 4, 3, 2), ...countdown(16, 3) } },
    1: { id: 22, st: at([[0, 69], [13, 90]]), pct: at([[0, 40], [13, 40.86]]), by: at([[0, 6], [13, 3]]), x: () => -63, y: () => 9, cnt: at([[0, 4], [10, 5], [13, 1]]), hl: { ...run(10, 7, 6, 5), ...countdown(13, 3) } },
    2: { id: 7, st: () => 14, pct: () => 10, by: () => 6, x: () => 76, y: () => 0, cnt: (k) => k, hl: {} },
    3: { id: 0, st: () => 348, pct: () => 20, by: () => 2, x: () => -79, y: () => 4, cnt: at([[0, 16], [10, 17], [13, 18], [16, 19]]), hl: { ...countdown(10, 3), ...countdown(13, 3), ...countdown(16, 3) } },
  }), "0", { ...run(10, 7, 6, 5, 4, 3, 2), ...countdown(16, 3) }, [["SDS_NO_REBUILD_TWO_LANDERS_CUT", 10, 6]]);
});
}

// a hurt overwriting an undamaged run's own contact freeze
{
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
    const names = name.split(","); // several switches at once, where a later reading reads the case too
    for (const n of names) process.env[n] = "1";
    try { assert.equal(rebuildHitlag(build())[k].players[slot].post.hitlagRemaining, old, name); } finally { for (const n of names) delete process.env[n]; }
  }
}
const at = (pairs, dflt) => (k) => { let v = dflt; for (const [from, x] of pairs) if (k >= from) v = x; return v; };

test("an attacker's own contact froze him alone, then a hurt overwrote it: the rest of his run is the hurt's own freeze", () => {
  // hurt-undamaged (as the census's H1 marks, D:/Slippi/2026-10): fighter 0, a Captain Falcon in his up tilt (56, its
  // 13 out at frames 17-21, a plain freeze of 7), meets fighter 1, invincible and 12 away, nobody hurt: frozen 7 alone.
  // Four frames on fighter 2 hits him for 9, frozen 6 afresh. His bit never clears, so his run of 10 -- no freeze his
  // windows give -- reads as one freeze counted down; read, it is his 7 down to 4, then the hurt's 6 down.
  const build = scene(8, 24, {
    0: { id: 2, st: () => 56, cnt: (k) => (k < 10 ? 8 + k : 18), pct: at([[0, 30], [14, 39]]), by: at([[0, 6], [14, 2]]), x: () => 0, inv: () => 0, hl: { ...run(10, 7, 6, 5, 4), ...countdown(14, 6) } },
    1: { id: 2, st: () => 14, pct: () => 0, by: () => 6, x: () => 12, inv: () => 1, hl: {} },
    2: { id: 2, st: () => 65, cnt: () => 9, pct: () => 50, by: () => 6, x: () => -15, inv: () => 0, hl: countdown(14, 6) },
  });
  checkScene(build, "0", { ...run(10, 7, 6, 5, 4), ...countdown(14, 6) }, [["SDS_NO_REBUILD_HURT_UNDAMAGED", 10, 10], ["SDS_NO_REBUILD_HURT_UNDAMAGED_FIRST", 10, 4]]);
});

test("a clank at a run's first frame, then a hurt: the rest of the run is the hurt's own freeze", () => {
  // hurt-clank (the census's H7 marks, D:/Slippi/2026-10): fighter 0's up tilt clanks on frame 10 and he enters
  // ReboundStop (237), frozen 3, nobody hurt; as it runs out fighter 2 hits him for 9, frozen 6 afresh. The run of 9 read
  // as one freeze counted down otherwise; the counts before the hurt run out on it.
  const build = scene(8, 24, {
    0: { id: 2, st: at([[0, 56], [10, 237]]), pct: at([[0, 30], [13, 39]]), by: at([[0, 6], [13, 2]]), hl: { ...countdown(10, 3), ...countdown(13, 6) } },
    2: { id: 2, st: () => 65, cnt: () => 9, pct: () => 50, by: () => 6, hl: countdown(13, 6) },
  });
  checkScene(build, "0", { ...countdown(10, 3), ...countdown(13, 6) }, [["SDS_NO_REBUILD_HURT_CLANK", 10, 9]]);
});

test("a partner of another length than his windows' freezes gives a hit-through run's first segment no counts", () => {
  // hurt-undamaged-partner: as the first scene, with fighter 3 frozen afresh and unhurt beside him on frame 10 for 5
  // frames, none of fighter 0's windows' freezes (his up tilt's 7): his own window's 7 counts down, not the partner's 5.
  const build = scene(8, 24, {
    0: { id: 2, st: () => 56, cnt: (k) => (k < 10 ? 8 + k : 18), pct: at([[0, 30], [14, 39]]), by: at([[0, 6], [14, 2]]), x: () => 0, inv: () => 0, hl: { ...run(10, 7, 6, 5, 4), ...countdown(14, 6) } },
    2: { id: 2, st: () => 65, cnt: () => 9, pct: () => 50, by: () => 6, x: () => -15, inv: () => 0, hl: countdown(14, 6) },
    3: { id: 2, st: () => 181, pct: () => 20, by: () => 0, x: () => 12, inv: () => 0, hl: countdown(10, 5) },
  });
  checkScene(build, "0", { ...run(10, 7, 6, 5, 4), ...countdown(14, 6) }, [["SDS_NO_REBUILD_HURT_UNDAMAGED_PARTNER", 10, 5]]);
});

test("an item restart inside the run leaves it to the item's chain", () => {
  // hurt-undamaged-item: as the first scene, with a Shy Guy beside fighter 0 struck out of its flight (1 into 3) on
  // frame 12: item-struck restarts the run there, and the hurt on frame 14 is not read as hurt-undamaged's restart.
  const build = scene(8, 24, {
    0: { id: 2, st: () => 56, cnt: (k) => (k < 10 ? 8 + k : 18), pct: at([[0, 30], [14, 39]]), by: at([[0, 6], [14, 2]]), x: () => 0, inv: () => 0, hl: countdown(10, 10) },
    1: { id: 2, st: () => 14, pct: () => 0, by: () => 6, x: () => 12, inv: () => 1, hl: {} },
    2: { id: 2, st: () => 65, cnt: () => 9, pct: () => 50, by: () => 6, x: () => -15, inv: () => 0, hl: countdown(14, 6) },
  });
  const withShyGuy = () => {
    const frames = build();
    for (const f of Object.values(frames)) f.items = [{ typeId: 210, spawnId: 4, state: f.frame >= 12 ? 3 : 1, owner: -1, positionX: 3, positionY: 7, damageTaken: 0 }];
    return frames;
  };
  const read = rebuildHitlag(withShyGuy());
  assert.equal(read[12].players[0].post.hitlagRemaining, 8, "item-struck's restart, the run's end its end");
  process.env.SDS_NO_REBUILD_HURT_UNDAMAGED_ITEM = "1";
  try { assert.equal(rebuildHitlag(withShyGuy())[12].players[0].post.hitlagRemaining, 2, "hurt-undamaged restarting at the hurt, the counts before it ran out on it"); } finally { delete process.env.SDS_NO_REBUILD_HURT_UNDAMAGED_ITEM; }
});
}

// a tip whose whole hit lands late, and the fit held to his own freeze
{
// Two readings (src/rebuiltFields.mjs, markRestarts: tip-late, fit-plain), in made-up
// scenes in the style of test/rebuilt-fields.test.mjs, their figures the game's formula; every frame checked, each
// switch giving its old reading back.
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

test("a tip whose whole hit lands later than a frame on, or whose tipper the record already named, restarts the freeze", () => {
  // tip-late, the late form: fighter 1's lastHitBy turns to fighter 0 with no damage on 10, frozen 4, the half's freeze
  // of the 10 that lands two frames on, on 12, freezing him 6 afresh (and fighter 0 6). His bit never clears, so his run
  // reads as one of 8 counted down.
  checkScene(scene(7, 20, {
    0: { id: 2, st: () => 65, pct: () => 40, by: () => 6, x: () => 0, hl: countdown(12, 6) },
    1: { id: 2, st: at([[0, 14], [12, 88]]), pct: at([[0, 30], [12, 40]]), by: at([[0, 6], [10, 0]]), x: () => 10, hl: { 10: 4, 11: 3, ...countdown(12, 6) } },
  }), "1", { 10: 4, 11: 3, ...countdown(12, 6) }, [["SDS_NO_REBUILD_TIP_LATE", 10, 8], ["SDS_NO_REBUILD_TIP_LATE", 11, 7]]);

  // tip-late, the standing form: fighter 1's lastHitBy already names fighter 0 before the tip on 10, frozen 4; the 10
  // lands a frame on, freezing him 6 afresh. tip-early asks the record to turn on the tip, so it reads nothing here.
  checkScene(scene(7, 20, {
    0: { id: 2, st: () => 65, pct: () => 40, by: () => 6, x: () => 0, hl: countdown(11, 6) },
    1: { id: 2, st: at([[0, 14], [11, 88]]), pct: at([[0, 30], [11, 40]]), by: () => 0, x: () => 10, hl: { 10: 4, ...countdown(11, 6) } },
  }), "1", { 10: 4, ...countdown(11, 6) }, [["SDS_NO_REBUILD_TIP_LATE", 10, 7]]);
});

test("a lander's run as long as his victim's electric freeze is searched for his later landing", () => {
  // fit-plain: fighter 0, a Pikachu (a shooter of electric shots, so mayShock allows the electric figure), lands 12 on
  // fighter 2 on 10, frozen 7 (her electric 10); four frames on, at 3 left, he lands 9 on fighter 3, frozen 6 afresh.
  // His run of 10 is the electric 7's length by chance: a lander's freeze is never electric, so the landing is read.
  checkScene(scene(7, 24, {
    0: { id: 12, st: () => 65, pct: () => 20, by: () => 6, x: () => 0, hl: { ...run(10, 7, 6, 5, 4), ...countdown(14, 6) } },
    1: { id: 2, st: () => 14, pct: () => 30, by: () => 6, x: () => -80, hl: {} },
    2: { id: 2, st: at([[0, 14], [10, 88]]), pct: at([[0, 50], [10, 62]]), by: at([[0, 6], [10, 0]]), x: () => 10, hl: countdown(10, 10) },
    3: { id: 2, st: at([[0, 14], [14, 88]]), pct: at([[0, 40], [14, 49]]), by: at([[0, 6], [14, 0]]), x: () => -10, hl: countdown(14, 6) },
  }), "0", { ...run(10, 7, 6, 5, 4), ...countdown(14, 6) }, [["SDS_NO_REBUILD_FIT_PLAIN", 10, 10]]);
});
}

// the attacker's own second shield hit, and a Young Link bomb's pulse past 10
{
// The shield-rehit readings of the rebuilt freeze (src/rebuiltFields.mjs, markRestarts: rehit-attacker,
// rehit-attacker-first, yl-pulse-wide), in the style of test/rebuilt-fields.test.mjs: made-up cases shaped as the
// replays the workflow census named, every frame checked, each switch giving its old reading back.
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

test("an attacker's second shield hit restarts his own freeze, the counts before it his first shield's", () => {
  // rehit-attacker (shield-rehit's mirror): fighter 0's aerial lands on fighter 1's shield, both frozen 6; three frames on,
  // at 4 left, it lands on fighter 2's shield, both frozen 6 afresh. Nobody is hurt, so his run begins undamaged; his bit
  // never clears, so his run reads as one freeze of 9 counted down. The counts before the restart are fighter 1's
  // (rehit-attacker-first); without it, run out at the restart.
  checkScene(scene(8, 22, {
    0: { id: 2, st: () => 66, pct: () => 40, by: () => 6, x: () => 0, hl: { ...run(10, 6, 5, 4), ...countdown(13, 6) } },
    1: { id: 2, st: () => 181, pct: () => 60, by: () => 6, x: () => 10, hl: countdown(10, 6) },
    2: { id: 2, st: (k) => (k >= 13 ? 181 : 179), pct: () => 70, by: () => 6, x: () => -10, hl: countdown(13, 6) },
  }), "0", { ...run(10, 6, 5, 4), ...countdown(13, 6) }, [["SDS_NO_REBUILD_REHIT_ATTACKER", 10, 9], ["SDS_NO_REBUILD_REHIT_ATTACKER", 13, 6], ["SDS_NO_REBUILD_REHIT_ATTACKER_FIRST", 10, 3]]);
});

test("a Young Link bomb's pulse on a shield past 10 of its body restarts its freeze", () => {
  // yl-pulse-wide: the yl-pulse scene of test/rebuilt-fields.test.mjs, the bomb 13 from the shield's body (x, y + 10).
  const pulses = scene(8, 22, {
    0: { id: 1, st: () => 181, pct: () => 30, by: () => 6, x: () => 0, hl: { ...countdown(11, 3), ...countdown(14, 3), ...countdown(17, 3) } },
    1: { id: 20, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} },
  });
  const withBomb = () => {
    const frames = pulses();
    for (const f of Object.values(frames)) f.items = f.frame >= 10 ? [{ typeId: 59, spawnId: 1, state: 5, owner: 1, expirationTimer: 90 - f.frame, positionX: 13, positionY: 10 }] : [];
    return frames;
  };
  checkScene(withBomb, "0", { ...countdown(11, 3), ...countdown(14, 3), ...countdown(17, 3) }, [["SDS_NO_REBUILD_YL_PULSE_WIDE", 11, 9]]);
});
}

// the counts before a run's first restart: a shield partner, an item, a throw's box, two needles, the replay's end
{
// The first-count readings (src/rebuiltFields.mjs, firstCounts: throw-box, needles-two, first-item, first-partner,
// run-end). Made-up cases, their figures the game's formula; each switch giving its old reading back. The scene helper
// is test/rebuilt-fields.test.mjs's.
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

test("throw-box: a throw's own hitbox landing with its release freezes the thrown fighter its own freeze", () => {
  // A Captain Falcon (2) in his forward throw (219), counter 12, its one window's 5 out (a plain 4), lets fighter 3 go
  // from Thrown (239) on 10 into DamageFly (88), her release and the hitbox together 9 (a plain 6); fighter 0's 12
  // lands on her on 13 (7). Her run before 13 is the hitbox's 4, not the release's merged look-ahead (9, 8, 7).
  const want = { ...run(10, 4, 3, 2), ...countdown(13, 7) };
  checkScene(scene(7, 24, {
    0: { id: 9, st: () => 60, pct: () => 30, by: () => 6, x: () => 20, hl: countdown(13, 7) },
    2: { id: 2, st: at([[0, 14], [8, 219], [14, 14]]), cnt: () => 12, pct: () => 40, by: () => 6, x: () => 0, hl: countdown(10, 4) },
    3: { id: 22, st: at([[0, 239], [10, 88]]), pct: at([[0, 20], [10, 29], [13, 41]]), by: at([[0, 6], [10, 2], [13, 0]]), x: () => 10, hl: want },
  }), "3", want, [["SDS_NO_REBUILD_THROW_BOX", 10, 9]]);
});

test("needles-two: two needles landing on one frame freeze their victim one needle's freeze", () => {
  // Two of a Sheik's (fighter 1, 7) needles, flying on 9, land on fighter 0 on 10 for 3 each (6, a plain 5; one 3, a
  // plain 4), and fighter 2's 12 lands on him on 13 (7). His run before 13 is one needle's 4, not the sum's 5.
  const needle = (id, x) => (k) => (k <= 9 ? [{ typeId: 79, spawnId: id, state: 0, owner: 1, positionX: x, positionY: 10, damageTaken: 0 }] : []);
  const want = { ...run(10, 4, 3, 2), ...countdown(13, 7) };
  checkScene(withItems(scene(7, 24, {
    0: { id: 9, st: () => 14, pct: at([[0, 30], [10, 36], [13, 48]]), by: at([[0, 6], [10, 1], [13, 2]]), x: () => 0, hl: want },
    1: { id: 7, st: () => 14, pct: () => 20, by: () => 6, x: () => -60, hl: {} },
    2: { id: 2, st: () => 60, pct: () => 50, by: () => 6, x: () => 60, hl: countdown(13, 7) },
  }), needle(1, -4), needle(2, 4)), "0", want, [["SDS_NO_REBUILD_NEEDLES_TWO", 10, 5]]);
});

test("first-item: an item struck on the run's first frame gives the first freeze", () => {
  // Fighter 1, unhurt in a forward smash (60), strikes an item for 12 on 10 (its damage taken rising, a plain 7) and lands
  // 9 on fighter 3 on 14 (a plain 6), her freeze ending with his. His first freeze is the item's 7, not one running out on
  // the landing (4, 3, 2, 1).
  const item = (k) => [{ typeId: 43, spawnId: 5, state: 0, owner: -1, positionX: 6, positionY: 10, damageTaken: k >= 10 ? 12 : 0 }];
  const want = { ...run(10, 7, 6, 5, 4), ...countdown(14, 6) };
  checkScene(withItems(scene(7, 24, {
    1: { id: 2, st: () => 60, pct: () => 20, by: () => 6, x: () => 0, hl: want },
    3: { id: 9, st: at([[0, 14], [14, 75]]), pct: at([[0, 30], [14, 39]]), by: at([[0, 6], [14, 1]]), x: () => 12, hl: countdown(14, 6) },
  }), item), "1", want, [["SDS_NO_REBUILD_FIRST_ITEM", 10, 4]]);
});

test("first-partner: an unhurt first freeze read off the shield frozen with it", () => {
  // Fighter 2 shields (GuardSetOff, 181), frozen from 9 to 15 with no restart; fighter 1, unhurt, freezes afresh on 10 and
  // fighter 3, hurt 9 on 13 naming him, freezes to his run's end (hurt-beside's restart, which writes no partner). His
  // first freeze is the shield's count there, 6, not one running out on the restart (3, 2, 1).
  const want = { ...run(10, 6, 5, 4), ...countdown(13, 6) };
  checkScene(scene(7, 24, {
    1: { id: 2, st: () => 60, pct: () => 20, by: () => 6, x: () => 0, hl: want },
    2: { id: 22, st: () => 181, pct: () => 40, by: () => 6, x: () => 15, hl: countdown(9, 7) },
    3: { id: 9, st: at([[0, 14], [13, 75]]), pct: at([[0, 30], [13, 39]]), by: at([[0, 6], [13, 1]]), x: () => 12, hl: countdown(13, 6) },
  }), "1", want, [["SDS_NO_REBUILD_FIRST_PARTNER", 10, 3]]);
});

test("run-end: a run still frozen on the replay's last frame reads its damage's freeze", () => {
  // Fighter 0, hurt 12 on 20 (a plain 7), is still frozen on the replay's last frame, 22: the look-ahead reads 3, 2, 1.
  const want = run(20, 7, 6, 5);
  checkScene(scene(15, 22, {
    0: { id: 9, st: () => 75, pct: at([[0, 30], [20, 42]]), by: at([[0, 6], [20, 2]]), x: () => 0, hl: countdown(20, 3) },
    2: { id: 2, st: () => 60, pct: () => 50, by: () => 6, x: () => 10, hl: {} },
  }), "0", want, [["SDS_NO_REBUILD_RUN_END", 20, 3]]);
});
}
