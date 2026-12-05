import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { SlippiGame } from "@slippi/slippi-js/node";
import { statsFromReplay, computeDoublesStats, readStateFlags, readItemCopies } from "../index.mjs";

// The one entry point the CLI and the page share (src/statsFromReplay.mjs): a path and the same file's bytes give the
// same stats, and those are computeDoublesStats's given both readings off the file.
test("statsFromReplay reads a path and its bytes alike, with the file's flags and item copies", () => {
  for (const file of ["slp/doubles.slp", "slp/sheik_vs_ics_yoshis.slp"]) {
    const byPath = statsFromReplay(file);
    const byBytes = statsFromReplay(new Uint8Array(fs.readFileSync(file)));
    assert.ok(byPath && byBytes, file);
    assert.deepEqual(byBytes.stats, byPath.stats, file);
    const direct = computeDoublesStats(new SlippiGame(file), { flags: readStateFlags(file), itemCopies: readItemCopies(file) });
    assert.deepEqual(byPath.stats, direct, file);
  }
});
