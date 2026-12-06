// Copies replays with every player's identity replaced by a made-up one, for the page's sample games (the owner's word
// of 5 Dec 2026, "go with your pick and make it 3 sample replays"; OUTSTANDING.md 7a, "Three sample replays on the page
// — built"). A replay carries each player's display name, connect code, Slippi UID and nametag (the Game Start event)
// and their name and code again in its metadata, with the console's nickname: the Slippi wiki's SPEC.md at 3a85ce8,
// "Game Start" (0x161 nametag, 0x1A5 display name, 0x221 connect code, 0x249 Slippi UID) and "The metadata Element".
// Nothing else in a replay names a player (the frames, items and game end are numbers), and the check below asks it.
//
//   node scripts/anonymise-replay.mjs --out <dir> <replay.slp>...
//
// The same real player gets the same made-up identity across every replay given, in the order first met (port order,
// replays in the order given), so that a session pools them as it would the real ones: display name "Demo n", connect
// code "DEMO#n". The nametag and the UID are cleared. Every byte but those fields and the metadata's strings is copied
// as it was, so every stat is the same. Then each written file is searched for every original field's bytes, and
// everywhere but the frames' numeric events for every tag (the code before its #, case ignored: two letters fall by
// chance in a frame's floats, as a 2-letter tag did 8 times in one game, all in pre-frames, post-frames and items, and
// no tag of 3 or more did), and parsed back to check the made-up identities read: the script exits 1
// on any hit. It prints counts and the made-up identities only, never a real name or code.
import fs from "node:fs";
import path from "node:path";
import { SlippiGame } from "@slippi/slippi-js/node";

const args = process.argv.slice(2);
const outAt = args.indexOf("--out");
if (outAt < 0 || !args[outAt + 1]) {
  console.error("usage: node scripts/anonymise-replay.mjs --out <dir> <replay.slp>...");
  process.exit(2);
}
const outDir = args[outAt + 1];
const inputs = args.filter((_, i) => i !== outAt && i !== outAt + 1);
fs.mkdirSync(outDir, { recursive: true });

// Game Start fields, offsets from the event's command byte (SPEC.md, "Game Start").
const FIELDS = {
  nametag: { at: 0x161, stride: 0x10, size: 0x10 },
  name: { at: 0x1a5, stride: 0x1f, size: 0x1f },
  code: { at: 0x221, stride: 0xa, size: 0xa },
  uid: { at: 0x249, stride: 0x1d, size: 0x1d },
};
const FULLWIDTH_HASH = [0x81, 0x94];

/** The raw element's span: `{U\x03raw[$U#l` then a big-endian length (SPEC.md, "UBJSON"). */
function rawSpan(buf) {
  const head = Buffer.from("{U\x03raw[$U#l", "latin1");
  if (!buf.subarray(0, head.length).equals(head)) throw new Error("not a replay: no raw element at the start");
  const start = head.length + 4;
  return { start, end: start + buf.readUInt32BE(head.length) };
}

/** The Game Start event's offset: after the Event Payloads event (0x35), which gives every command's size. */
function gameStartAt(buf, { start }) {
  if (buf[start] !== 0x35) throw new Error("no Event Payloads event first");
  const at = start + 1 + buf[start + 1];
  if (buf[at] !== 0x36) throw new Error("no Game Start event second");
  return at;
}

const fieldBytes = (buf, gs, field, port) => {
  const f = FIELDS[field];
  const from = gs + f.at + f.stride * port;
  return buf.subarray(from, from + f.size);
};
const trimmed = (bytes) => {
  const nul = bytes.indexOf(0);
  return Buffer.from(nul < 0 ? bytes : bytes.subarray(0, nul));
};
const writeField = (buf, gs, field, port, content) => {
  const target = fieldBytes(buf, gs, field, port);
  if (content.length >= target.length) throw new Error(`${field} too long`);
  target.fill(0);
  Buffer.from(content).copy(target);
};

// The events that hold numbers only (SPEC.md's event table): pre-frame, post-frame, game end, frame start, item, frame
// bookend, and the three stage events. Everything else -- the head, the payload sizes, Game Start, the Gecko list and
// its message splitter, the metadata -- is where text could be, so a tag is searched there.
const NUMERIC_EVENTS = new Set([0x37, 0x38, 0x39, 0x3a, 0x3b, 0x3c, 0x3f, 0x40, 0x41]);
function textRegions(buf) {
  const span = rawSpan(buf);
  const sizes = {};
  for (let i = span.start + 2; i < span.start + 1 + buf[span.start + 1]; i += 3) sizes[buf[i]] = buf.readUInt16BE(i + 1);
  const parts = [buf.subarray(0, span.start)];
  for (let at = span.start; at < span.end; ) {
    const command = buf[at];
    const size = command === 0x35 ? 1 + buf[at + 1] : 1 + sizes[command];
    if (!(size > 0)) throw new Error(`unknown event 0x${command.toString(16)}`);
    if (!NUMERIC_EVENTS.has(command)) parts.push(buf.subarray(at, at + size));
    at += size;
  }
  parts.push(buf.subarray(span.end));
  return Buffer.concat(parts).toString("latin1");
}

// UBJSON values of the metadata, walked token by token and copied, the strings named below replaced: a decoder of the
// types the metadata uses (SPEC.md, "The metadata Element"; a type it does not know is an error, not a guess).
const INT_SIZE = { i: 1, U: 1, I: 2, l: 4, L: 8 };
function readLength(buf, at) {
  const t = String.fromCharCode(buf[at]);
  const n = INT_SIZE[t];
  if (!n) throw new Error(`metadata: length of type ${t}`);
  const value = n === 1 ? (t === "i" ? buf.readInt8(at + 1) : buf[at + 1]) : n === 2 ? buf.readInt16BE(at + 1) : n === 4 ? buf.readInt32BE(at + 1) : Number(buf.readBigInt64BE(at + 1));
  return { value, next: at + 1 + n };
}
function encodeString(s) {
  const bytes = Buffer.from(s, "utf8");
  if (bytes.length > 255) throw new Error("metadata string too long");
  return Buffer.concat([Buffer.from([0x53, 0x55, bytes.length]), bytes]);
}
/** Copies one value at `at`, its path `keys`; returns the bytes and the next offset. `replace(keys)` gives a string or undefined. */
function copyValue(buf, at, keys, replace, found) {
  const t = String.fromCharCode(buf[at]);
  if (t === "{") {
    const parts = [buf.subarray(at, at + 1)];
    let p = at + 1;
    while (buf[p] !== 0x7d) {
      const { value: len, next } = readLength(buf, p);
      const key = buf.subarray(next, next + len).toString("utf8");
      parts.push(buf.subarray(p, next + len));
      const v = copyValue(buf, next + len, [...keys, key], replace, found);
      parts.push(v.bytes);
      p = v.next;
    }
    parts.push(buf.subarray(p, p + 1));
    return { bytes: Buffer.concat(parts), next: p + 1 };
  }
  if (t === "S") {
    const { value: len, next } = readLength(buf, at + 1);
    const original = buf.subarray(next, next + len).toString("utf8");
    const to = replace(keys, original);
    if (to !== undefined) {
      found.push(original);
      return { bytes: encodeString(to), next: next + len };
    }
    return { bytes: buf.subarray(at, next + len), next: next + len };
  }
  if (INT_SIZE[t]) return { bytes: buf.subarray(at, at + 1 + INT_SIZE[t]), next: at + 1 + INT_SIZE[t] };
  if (t === "d") return { bytes: buf.subarray(at, at + 5), next: at + 5 };
  if (t === "D") return { bytes: buf.subarray(at, at + 9), next: at + 9 };
  if (t === "T" || t === "F" || t === "Z") return { bytes: buf.subarray(at, at + 1), next: at + 1 };
  throw new Error(`metadata: value of type ${t}`);
}

// The made-up identities, by the real code (or, for a player with none, the real display name).
const identities = new Map();
const identityOf = (key) => {
  if (!identities.has(key)) {
    const n = identities.size + 1;
    identities.set(key, { name: `Demo ${n}`, code: Buffer.from([...Buffer.from("DEMO", "latin1"), ...FULLWIDTH_HASH, ...Buffer.from(String(n), "latin1")]), codeText: `DEMO#${n}` });
  }
  return identities.get(key);
};

let failed = false;
for (const input of inputs) {
  const original = fs.readFileSync(input);
  const buf = Buffer.from(original);
  const span = rawSpan(buf);
  const gs = gameStartAt(buf, span);
  const secrets = []; // every original identity's bytes, to search the written file for
  const tags = [];
  const byPort = new Map();
  for (let port = 0; port < 4; port++) {
    const name = trimmed(fieldBytes(buf, gs, "name", port));
    const code = trimmed(fieldBytes(buf, gs, "code", port));
    const uid = trimmed(fieldBytes(buf, gs, "uid", port));
    const nametag = trimmed(fieldBytes(buf, gs, "nametag", port));
    for (const b of [name, code, uid, nametag]) if (b.length > 0) secrets.push(b);
    const hash = code.indexOf(Buffer.from(FULLWIDTH_HASH));
    if (hash > 0) tags.push(code.subarray(0, hash).toString("latin1"));
    if (name.length === 0 && code.length === 0 && uid.length === 0 && nametag.length === 0) continue;
    const who = identityOf(code.length ? `code:${code.toString("hex")}` : `name:${name.toString("hex")}`);
    byPort.set(port, who);
    writeField(buf, gs, "name", port, Buffer.from(who.name, "latin1"));
    writeField(buf, gs, "code", port, who.code);
    writeField(buf, gs, "uid", port, Buffer.alloc(0));
    writeField(buf, gs, "nametag", port, Buffer.alloc(0));
  }

  // The metadata: players.<port>.names.netplay and .code, and consoleNick.
  const metaFound = [];
  const replace = (keys, value) => {
    if (keys.length === 1 && keys[0] === "consoleNick") return "sample";
    if (keys.length === 4 && keys[0] === "players" && keys[2] === "names" && (keys[3] === "netplay" || keys[3] === "code")) {
      const who = byPort.get(Number(keys[1]));
      if (!who) return value === "" ? undefined : "";
      return keys[3] === "netplay" ? who.name : who.codeText;
    }
    return undefined;
  };
  const tail = buf.subarray(span.end);
  const metaKey = Buffer.from("U\x08metadata", "latin1");
  let written;
  if (tail.subarray(0, metaKey.length).equals(metaKey)) {
    const v = copyValue(tail, metaKey.length, [], replace, metaFound);
    const rest = tail.subarray(v.next);
    written = Buffer.concat([buf.subarray(0, span.end), metaKey, v.bytes, rest]);
  } else {
    written = buf; // no metadata (an unfinished replay): nothing to rewrite there
  }
  for (const s of metaFound) if (s.length > 0 && s !== "sample") secrets.push(Buffer.from(s, "utf8"));

  const out = path.join(outDir, path.basename(input));
  fs.writeFileSync(out, written);

  // The check: no original identity's bytes and no tag anywhere in the written file; the made-up ones read back.
  const leaks = [];
  for (const s of secrets) if (written.includes(s)) leaks.push(`a field of ${s.length} bytes`);
  const text = textRegions(written).toLowerCase();
  for (const tag of tags) if (tag.length >= 2 && text.includes(tag.toLowerCase())) leaks.push(`a tag of ${tag.length} characters`);
  const game = new SlippiGame(out);
  const settings = game.getSettings();
  const metadata = game.getMetadata();
  const readBack = settings.players.map((p) => `${p.displayName}/${p.connectCode}/${p.userId ? "uid" : "-"}/${p.nametag ? "tag" : "-"}`);
  const metaNames = Object.values(metadata?.players ?? {}).map((p) => `${p.names?.netplay}/${p.names?.code}`);
  const expected = settings.players.map((p) => byPort.get(p.port - 1)).filter(Boolean).map((w) => `${w.name}/${w.codeText}/-/-`);
  const readOk = readBack.join() === expected.join() && settings.players.every((p) => metaNames.includes(`${byPort.get(p.port - 1)?.name}/${byPort.get(p.port - 1)?.codeText}`));
  const ok = leaks.length === 0 && readOk && original.length - written.length < 1024;
  if (!ok) failed = true;
  console.log(`${path.basename(input)}: ${byPort.size} players replaced, ${secrets.length} original fields searched, ${tags.length} tags; ${leaks.length ? `FOUND ${leaks.join(", ")}` : "none found"}; reads back ${readOk ? "as" : "NOT as"} ${[...byPort.values()].map((w) => w.codeText).join(" ")}; ${written.length} bytes (${written.length - original.length} from the original)`);
}
process.exit(failed ? 1 : 0);
