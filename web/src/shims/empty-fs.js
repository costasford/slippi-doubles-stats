// Stands in for node:fs in the browser build. src/replayFlags.mjs calls fs only for a file path, and
// the page always hands it a replay's bytes, so nothing here is ever called.
export default {};
