// Stands in for semver in the browser build, for slippi-js alone: it calls only semver.gte and semver.lte (its
// dist/browser/index.esm.js, @slippi/slippi-js 9.1.3), and SlpParser._handleFrameUpdate calls lte on every pre- and
// post-frame update, comparing the replay's version with "2.2.0" -- each call building two SemVer objects for an
// answer that never changes within a file. Profiled on five doubles games of the second set parsed from their bytes
// (.cache/debug/ko-speed/profile.mjs, 8 Nov 2026), semver's SemVer, compare and lte took 9-14% of computeDoublesStats.
// The answers are the real semver's, kept by their two strings; anything that is not two strings goes straight to it.
import gte from "semver/functions/gte.js";
import lte from "semver/functions/lte.js";

function remembered(compare) {
  const answers = new Map();
  return (a, b, options) => {
    if (typeof a !== "string" || typeof b !== "string" || options !== undefined) return compare(a, b, options);
    const key = `${a}\u0000${b}`;
    let answer = answers.get(key);
    if (answer === undefined) {
      answer = compare(a, b);
      answers.set(key, answer);
    }
    return answer;
  };
}

export default { gte: remembered(gte), lte: remembered(lte) };
