// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// process.env as a plain copy, imported first by the CLI, the accuracy harnesses and the stale probe. src/ reads its SDS_* switches at
// call time (632 reads, many on every frame), and Node's process.env is a getter into the environment, slow to read;
// the page's build has it a plain object already. Measured on 31 Dec 2026 (.cache/debug/speed/env/, HEAD 62d1fdf):
// measure.mjs over walks 1743-1843 at six workers took 38 s and 45 s as it was and 33 s and 32 s with the copy (ABBA),
// every one of the 17,716 answers the same; one game in Node took about 1.25 s and 0.8 s. A child a harness spawns gets
// the copy as its environment. Unlike Node's own, the copy's names are case-sensitive on Windows: nothing that imports
// it reads a variable but SDS_* and DEBUG, each in one spelling. The stale probe over the second set: 375 s before,
// 211 s after, its output line for line the same. scripts/count-rebuild.mjs left as it was: reading the second set's slim
// copies, it took 90 s and 89 s either way, its time the loading. SDS_NO_PLAIN_ENV=1 leaves Node's own, to time the two.
if (process.env.SDS_NO_PLAIN_ENV !== "1") process.env = { ...process.env };
