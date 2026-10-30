// The disc image, read where it lies: its file table, any file on it, an HSD archive's data block, and the
// executable's memory addresses.
//
// Every disc reader in scripts/ carries a private copy of the first two (scripts/read-fighter-attributes.mjs,
// scripts/read-item-scripts.mjs, scripts/build-framedata-disc.mjs and the rest), and none exports it, so sharing theirs
// would have meant changing them. This one is for scripts/lib/geometry.mjs and any probe after it; the readers keep
// their own.
//
// What is read, and from where:
//   - The disc header gives the file table's offset at 0x424 and its size at 0x428, and the executable's offset at
//     0x420. The table is twelve-byte entries -- a directory flag byte, a 24-bit name offset, the file's offset and its
//     size -- then the names (the GameCube disc layout, as every reader here reads it).
//   - An HSD archive is a 0x20 header (file size, data size, relocation count, root count, reference count), the data
//     block, the relocation table (the data offsets of every pointer field), the root and reference entries (a data
//     offset and a name offset each), then the names. A pointer is stored as an offset from the data block's start, so
//     every accessor here takes and returns data offsets (scripts/extract-hitboxes.mjs reads the same layout).
//   - The executable is a DOL: seven text and eleven data sections, their file offsets at 0x00, their load addresses at
//     0x48 and their sizes at 0x90, so a memory address the decomp names (config/GALE01/symbols.txt) is read off the disc
//     by finding the section it falls in.
// The disc and DOL layouts are the formats' own, as the GameCube's homebrew and emulation community documents them
// publicly -- acknowledged as that in README.md, "Sources and acknowledgements" (30 Oct 2026), no one document named as
// their source. What bears them out is what they read: every file the readers ask for, found by name, and the 341 animations of the executable's common
// motion-state table matching the decomp's ftmotionstates.c one for one (.cache/debug/geo-states-check.mjs, 30 Oct 2026).
//
// The disc is the user's own dump (CLAUDE.md, "Data sources"); SDS_ISO names another.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const DEFAULT_DISC = process.env.SDS_ISO || path.join(os.homedir(), "Desktop", "super smash bros", "Super Smash Bros. Melee (v1.02).iso");

const DATA_BLOCK = 0x20;
const opened = new Map();

/** The disc at `file`, opened once: its files by name, and reads off it by offset. */
export function openDisc(file = DEFAULT_DISC) {
  const known = opened.get(file);
  if (known) return known;
  const handle = fs.openSync(file, "r");
  const read = (offset, length) => {
    const buffer = Buffer.alloc(length);
    fs.readSync(handle, buffer, 0, length, offset);
    return buffer;
  };
  const header = read(0, 0x440);
  const table = read(header.readUInt32BE(0x424), header.readUInt32BE(0x428));
  const entries = table.readUInt32BE(8);
  const namesAt = entries * 12;
  const files = new Map();
  for (let i = 1; i < entries; i++) {
    const at = i * 12;
    if (table[at] === 1) continue;
    let end = namesAt + (table.readUInt32BE(at) & 0xffffff);
    const start = end;
    while (end < table.length && table[end] !== 0) end++;
    files.set(table.subarray(start, end).toString("latin1"), { offset: table.readUInt32BE(at + 4), size: table.readUInt32BE(at + 8) });
  }
  let executable = null;
  const disc = {
    file,
    files,
    read,
    /** A file's whole contents. */
    readFile(name) {
      const entry = files.get(name);
      if (!entry) throw new Error(`no ${name} on ${file}`);
      return read(entry.offset, entry.size);
    },
    /** Part of a file: `length` bytes from `offset` within it. */
    readFileRange(name, offset, length) {
      const entry = files.get(name);
      if (!entry) throw new Error(`no ${name} on ${file}`);
      if (offset + length > entry.size) throw new Error(`${name}: ${offset}+${length} runs past its ${entry.size} bytes`);
      return read(entry.offset + offset, length);
    },
    /** The executable, read whole the first time it is asked for. */
    executable() {
      if (!executable) executable = dolImage(read, header.readUInt32BE(0x420));
      return executable;
    },
  };
  opened.set(file, disc);
  return disc;
}

function dolImage(read, offset) {
  const head = read(offset, 0x100);
  const sections = [];
  let end = 0;
  for (let i = 0; i < 18; i++) {
    const section = { offset: head.readUInt32BE(i * 4), address: head.readUInt32BE(0x48 + i * 4), size: head.readUInt32BE(0x90 + i * 4) };
    if (!section.size) continue;
    sections.push(section);
    end = Math.max(end, section.offset + section.size);
  }
  const image = read(offset, end);
  const at = (address) => {
    const section = sections.find((s) => address >= s.address && address < s.address + s.size);
    if (!section) throw new Error(`0x${address.toString(16)} is in no section of the executable`);
    return section.offset + address - section.address;
  };
  return {
    at,
    u32: (address) => image.readUInt32BE(at(address)),
    s32: (address) => image.readInt32BE(at(address)),
    f32: (address) => image.readFloatBE(at(address)),
  };
}

/** An HSD archive's data block, read by data offset, with its roots by name and the set of its pointer fields. */
export function hsdArchive(buffer) {
  const dataSize = buffer.readUInt32BE(0x04);
  const relocationCount = buffer.readUInt32BE(0x08);
  const rootCount = buffer.readUInt32BE(0x0c);
  const referenceCount = buffer.readUInt32BE(0x10);
  const relocationStart = DATA_BLOCK + dataSize;
  const rootStart = relocationStart + relocationCount * 4;
  const namesStart = rootStart + (rootCount + referenceCount) * 8;
  const nameAt = (offset) => {
    let end = namesStart + offset;
    while (end < buffer.length && buffer[end] !== 0) end++;
    return buffer.subarray(namesStart + offset, end).toString("latin1");
  };
  const roots = new Map();
  for (let i = 0; i < rootCount; i++) roots.set(nameAt(buffer.readUInt32BE(rootStart + i * 8 + 4)), buffer.readUInt32BE(rootStart + i * 8));
  let pointers = null;
  return {
    buffer,
    dataSize,
    roots,
    /** The first root whose name passes `test` (a name, or a predicate on one): its data offset and name. */
    root(test) {
      for (const [name, offset] of roots) if (typeof test === "string" ? name === test : test(name)) return { name, offset };
      return null;
    },
    /** Whether the word at this data offset is a pointer the relocation table lists. */
    isPointer(offset) {
      if (!pointers) {
        pointers = new Set();
        for (let i = 0; i < relocationCount; i++) pointers.add(buffer.readUInt32BE(relocationStart + i * 4));
      }
      return pointers.has(offset);
    },
    u8: (offset) => buffer[DATA_BLOCK + offset],
    s8: (offset) => buffer.readInt8(DATA_BLOCK + offset),
    u16: (offset) => buffer.readUInt16BE(DATA_BLOCK + offset),
    s16: (offset) => buffer.readInt16BE(DATA_BLOCK + offset),
    u32: (offset) => buffer.readUInt32BE(DATA_BLOCK + offset),
    s32: (offset) => buffer.readInt32BE(DATA_BLOCK + offset),
    f32: (offset) => buffer.readFloatBE(DATA_BLOCK + offset),
    vec3: (offset) => [buffer.readFloatBE(DATA_BLOCK + offset), buffer.readFloatBE(DATA_BLOCK + offset + 4), buffer.readFloatBE(DATA_BLOCK + offset + 8)],
    cString(offset) {
      let end = DATA_BLOCK + offset;
      while (end < buffer.length && buffer[end] !== 0) end++;
      return buffer.subarray(DATA_BLOCK + offset, end).toString("latin1");
    },
    bytes: (offset, length) => buffer.subarray(DATA_BLOCK + offset, DATA_BLOCK + offset + length),
  };
}
