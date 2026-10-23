// The collection's replays and who plays in each, read once from each replay's Game Start and kept.
//
// A probe that wants only some characters' games used to open every replay's frame-cache entry to find out who was
// playing in it: the frame cache is 74 GB over 32,172 files (22 Oct 2026), and deserializing all of it to keep the 106
// games with an Ice Climbers player is most of what such a probe cost -- 10 to 15 minutes, single-threaded. A replay's
// settings come off its Game Start through slippi-js's getSettings in about 11 ms (measured over a 1-in-100 sample of
// the collection, 22 Oct 2026), so the index is built in about a minute, kept in .cache/replay-index.json, and on each
// load brought up to date with the folder: a replay new to it is read, one gone is dropped, the rest are taken as kept.
//
// A row: { i, file, label, slpVersion, isTeams, players: [{ playerIndex, characterId, character, teamId }] }, where i is
// the file's place in the walk order every harness uses -- its --from and --limit count in it -- and character the
// slippi-js name of the one picked. A Zelda can play as Sheik and back (charactersOnFrame, src/replayFlags.mjs), so a
// probe after either asks for both.
//
// Usage: const rows = replayIndex(root); for (const row of replaysWith(rows.slice(FROM, LIMIT), "Mewtwo")) ... row.file
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { characters } from "@slippi/slippi-js";
import { SlippiGame } from "@slippi/slippi-js/node";
import { replayLabel } from "./replay-label.mjs";

const INDEX_VERSION = 1;
const DEFAULT_FILE = fileURLToPath(new URL("../../.cache/replay-index.json", import.meta.url));

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.toLowerCase().endsWith(".slp") ? [path.join(dir, e.name)] : []));

function readRow(file, i) {
  let settings = null;
  try {
    settings = new SlippiGame(file).getSettings();
  } catch {
    settings = null;
  }
  return {
    i,
    file,
    label: replayLabel(path.basename(file)),
    slpVersion: settings?.slpVersion ?? null,
    isTeams: settings?.isTeams ?? null,
    players: (settings?.players ?? []).map((p) => ({ playerIndex: p.playerIndex, characterId: p.characterId, character: characters.getCharacterInfo(p.characterId)?.name ?? null, teamId: p.teamId ?? null })),
  };
}

/** Every replay under root, in walk order, with who plays in it; read from the kept index where it can be. */
export function replayIndex(root = "D:/Slippi/doubles", indexFile = DEFAULT_FILE) {
  const files = walk(root);
  let kept = new Map();
  try {
    const old = JSON.parse(fs.readFileSync(indexFile, "utf8"));
    if (old.version === INDEX_VERSION && old.root === root) kept = new Map(old.rows.map((row) => [row.file, row]));
  } catch {
    kept = new Map();
  }
  let changed = kept.size !== files.length;
  const rows = files.map((file, i) => {
    const had = kept.get(file);
    if (!had) {
      changed = true;
      return readRow(file, i);
    }
    if (had.i !== i) changed = true;
    return { ...had, i };
  });
  if (changed) {
    fs.mkdirSync(path.dirname(indexFile), { recursive: true });
    fs.writeFileSync(indexFile, JSON.stringify({ version: INDEX_VERSION, root, rows }), "utf8");
  }
  return rows;
}

/** The rows with any of these characters among their players (slippi-js names), in the order given. */
export function replaysWith(rows, ...names) {
  return rows.filter((row) => row.players.some((p) => names.includes(p.character)));
}
