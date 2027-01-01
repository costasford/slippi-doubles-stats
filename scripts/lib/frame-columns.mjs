// SPDX-License-Identifier: LGPL-3.0-or-later
// Original code for this project; see LICENSE.

// The frame cache's entry as columns (31 Dec 2026). An entry (scripts/lib/frame-cache.mjs) is a game's frames as
// objects -- some 10,000 frames, each with up to four posts and its items -- and v8.deserialize rebuilding that graph
// was most of a harness game's time: over walks 1744-1755 of D:/Slippi/doubles, 47 ms to read a 15.4 MB entry and 151
// ms to deserialize it, of 338 ms for the whole cached read, and a game about 0.5 s on one worker
// (.cache/debug/slimcache/). Here the same values are kept as one typed array a field, and `decode` builds the same
// objects again, field for field and key for key: `encode` decodes what it made and refuses (returns null) unless the
// result is deeply equal to the entry, key order included, so a column copy is never written that would read
// differently. Every kept value is a number but a post's selfInducedSpeeds, five numbers; a field a post or item does not
// carry is absent, kept as NaN, which no kept field holds (checked by encode's round trip); a speeds key there with no
// value, as an older replay gives them, is kept by a bit of its own.
const POST = ["actionStateCounter", "actionStateId", "currentComboCount", "frame", "hitlagRemaining", "instanceHitBy", "instanceId", "lastAttackLanded", "lastHitBy", "percent", "positionX", "positionY", "stocksRemaining", "facingDirection", "selfInducedSpeeds"];
const SPEEDS = ["airX", "y", "attackX", "attackY", "groundX"];
const ITEM = ["damage", "expirationTimer", "instanceId", "owner", "playerIndex", "positionX", "positionY", "spawnId", "state", "typeId", "velocityX", "velocityY", "victimIndex"];
export const COLUMNS_VERSION = 2;

/** A column of numbers as Float32Array where every value survives it, else Float64Array. */
function column(values) {
  const f32 = Float32Array.from(values);
  for (let i = 0; i < values.length; i++) if (!Object.is(f32[i], values[i]) && !(Number.isNaN(values[i]) && Number.isNaN(f32[i]))) return Float64Array.from(values);
  return f32;
}

function postColumns(rows) {
  const out = {};
  for (const field of POST) {
    if (field === "selfInducedSpeeds") {
      out.speedsHas = Uint8Array.from(rows, (p) => (p.selfInducedSpeeds ? 1 : 0));
      // A speeds object's own key order, kept once if every object shares it (they all come from one parser).
      const orders = new Set(rows.filter((p) => p.selfInducedSpeeds).map((p) => Object.keys(p.selfInducedSpeeds).join(",")));
      if (orders.size > 1) return null;
      out.speedsKeys = orders.size ? [...orders][0].split(",") : SPEEDS;
      for (const k of out.speedsKeys) out[`speeds.${k}`] = column(rows.map((p) => (p.selfInducedSpeeds && p.selfInducedSpeeds[k] !== undefined ? p.selfInducedSpeeds[k] : NaN)));
      // A replay too old to record the speeds gives the object every key, each undefined: a bit a key, set where the key
      // is there with no value, so that it decodes as there and not as absent.
      out.speedsUndefined = Uint8Array.from(rows, (p) => (p.selfInducedSpeeds ? out.speedsKeys.reduce((bits, k, b) => (k in p.selfInducedSpeeds && p.selfInducedSpeeds[k] === undefined ? bits | (1 << b) : bits), 0) : 0));
    } else out[field] = column(rows.map((p) => (p[field] === undefined ? NaN : p[field])));
  }
  return out;
}

/** The entry as columns, or null where they would not read back as it. */
export function encode(entry, isEqual) {
  const keys = Object.keys(entry.frames);
  const frameNo = [], playerMask = [], followerMask = [], itemCount = [];
  const posts = [], followers = [], items = [];
  for (const key of keys) {
    const f = entry.frames[key];
    if (Object.keys(f).join(",") !== "frame,players,followers,items") return null;
    frameNo.push(f.frame);
    let pm = 0, fm = 0;
    for (const i of Object.keys(f.players)) {
      if (Object.keys(f.players[i]).join(",") !== "post" || i > 7) return null;
      pm |= 1 << i;
      posts.push(f.players[i].post);
    }
    for (const i of Object.keys(f.followers)) {
      if (Object.keys(f.followers[i]).join(",") !== "post" || i > 7) return null;
      fm |= 1 << i;
      followers.push(f.followers[i].post);
    }
    playerMask.push(pm);
    followerMask.push(fm);
    itemCount.push(f.items.length);
    items.push(...f.items);
  }
  const postCols = postColumns(posts), followerCols = postColumns(followers);
  if (!postCols || !followerCols) return null;
  const cols = {
    columnsVersion: COLUMNS_VERSION,
    version: entry.version,
    settings: entry.settings,
    keys: Float64Array.from(keys, Number),
    frameNo: column(frameNo),
    playerMask: Uint8Array.from(playerMask),
    followerMask: Uint8Array.from(followerMask),
    itemCount: Uint16Array.from(itemCount),
    posts: postCols,
    followers: followerCols,
    items: Object.fromEntries(ITEM.map((field) => [field, column(items.map((it) => (it[field] === undefined ? NaN : it[field])))])),
  };
  if (Object.keys(entry).join(",") !== "version,settings,frames") return null;
  if (cols.itemCount.some((n, i) => n !== itemCount[i])) return null;
  return isEqual(decode(cols), entry) ? cols : null;
}

function readPost(c, r) {
  const post = {};
  for (const field of POST) {
    if (field === "selfInducedSpeeds") {
      if (!c.speedsHas[r]) continue;
      const s = {};
      const none = c.speedsUndefined[r];
      for (let b = 0; b < c.speedsKeys.length; b++) {
        const k = c.speedsKeys[b];
        if (none & (1 << b)) s[k] = undefined;
        else {
          const v = c[`speeds.${k}`][r];
          if (v === v) s[k] = v;
        }
      }
      post.selfInducedSpeeds = s;
    } else {
      const v = c[field][r];
      if (v === v) post[field] = v;
    }
  }
  return post;
}

/** The entry the columns were made from: the same objects, keys in the same order. */
export function decode(c) {
  const frames = {};
  let p = 0, q = 0, it = 0;
  const itemCols = ITEM.map((field) => [field, c.items[field]]);
  for (let n = 0; n < c.keys.length; n++) {
    const players = {}, followers = {};
    for (let i = 0, m = c.playerMask[n]; m; i++, m >>= 1) if (m & 1) players[i] = { post: readPost(c.posts, p++) };
    for (let i = 0, m = c.followerMask[n]; m; i++, m >>= 1) if (m & 1) followers[i] = { post: readPost(c.followers, q++) };
    const items = new Array(c.itemCount[n]);
    for (let k = 0; k < items.length; k++, it++) {
      const item = {};
      for (const [field, col] of itemCols) {
        const v = col[it];
        if (v === v) item[field] = v;
      }
      items[k] = item;
    }
    frames[c.keys[n]] = { frame: c.frameNo[n], players, followers, items };
  }
  return { version: c.version, settings: c.settings, frames };
}
