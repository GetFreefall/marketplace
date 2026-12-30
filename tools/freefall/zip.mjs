// Reads and makes a .zip, for a plugin that somebody sends. No packages, so it runs as it is.
import * as NodeUtil from "node:util";
import * as NodeZlib from "node:zlib";

import { badName } from "./manifest.mjs";

const END = 0x06054b50;
const ENTRY = 0x02014b50;
const FILE = 0x04034b50;
export const MOST_FILES = 5_000;
const MOST_BYTES = 500_000_000;

/** Every file as { name, mode, data }. Throws on anything that is not a plain, sensible zip. */
export function readZip(bytes) {
  let end = bytes.length - 22;
  while (end >= 0 && bytes.readUInt32LE(end) !== END) end--;
  if (end < 0) throw new Error("This is not a plugin file");
  const count = bytes.readUInt16LE(end + 10);
  if (count > MOST_FILES) throw new Error("There are too many files in it");
  const files = [];
  let total = 0;
  let at = bytes.readUInt32LE(end + 16);
  for (let index = 0; index < count; index++) {
    if (bytes.readUInt32LE(at) !== ENTRY) throw new Error("The file is damaged");
    const method = bytes.readUInt16LE(at + 10);
    const packed = bytes.readUInt32LE(at + 20);
    const size = bytes.readUInt32LE(at + 24);
    const [nameLength, extraLength, noteLength] = [28, 30, 32].map((o) =>
      bytes.readUInt16LE(at + o),
    );
    const mode = bytes.readUInt32LE(at + 38) >>> 16;
    const start = bytes.readUInt32LE(at + 42);
    const name = bytes.toString("utf8", at + 46, at + 46 + nameLength).replaceAll("\\", "/");
    at += 46 + nameLength + extraLength + noteLength;
    if (name.endsWith("/") || name.startsWith("__MACOSX/") || name.endsWith(".DS_Store")) continue;
    // Bits of the file type: a link could point anywhere on this computer.
    if ((mode & 0o170000) === 0o120000) throw new Error(`"${name}" is a link, not a file`);
    if (name.startsWith("/") || /^[a-z]:/i.test(name) || name.split("/").includes("..")) {
      throw new Error(`"${name}" would end up outside the plugin's folder`);
    }
    // Refused everywhere, so what works for one works for all. With ":" Windows writes in another file.
    if (name.split("/").some(badName)) {
      throw new Error(`Windows cannot have a file called "${name}"`);
    }
    total += size;
    if (total > MOST_BYTES) throw new Error("It is too big when unpacked");
    const from = start + 30 + bytes.readUInt16LE(start + 26) + bytes.readUInt16LE(start + 28);
    const raw = bytes.subarray(from, from + packed);
    if (method !== 0 && method !== 8)
      throw new Error(`"${name}" is packed in a way we cannot read`);
    // The limit also holds for a file that says it is smaller than it is.
    const data = method === 0 ? raw : NodeZlib.inflateRawSync(raw, { maxOutputLength: size || 1 });
    if (data.length !== size) throw new Error("The file is damaged");
    files.push({ name, mode: mode & 0o777, data });
  }
  return files;
}

const deflate = NodeUtil.promisify(NodeZlib.deflateRaw);
/** Says that names are UTF-8. */
const UTF8 = 0x0800;
/** Made by a system with modes, so a program can still be started after unpacking. */
const FROM_UNIX = (3 << 8) | 20;

/** The other way around: files as { name, mode, data }, with "/" in their names. */
export async function makeZip(files, now = new Date()) {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [];
  const list = [];
  let at = 0;
  for (const { name, mode, data } of files) {
    const title = Buffer.from(name);
    const packed = await deflate(data);
    // The same 26 bytes stand before the file and in the list at the end.
    const about = Buffer.alloc(26);
    about.writeUInt16LE(20, 0);
    about.writeUInt16LE(UTF8, 2);
    about.writeUInt16LE(8, 4);
    about.writeUInt16LE(time, 6);
    about.writeUInt16LE(date, 8);
    about.writeUInt32LE(NodeZlib.crc32(data), 10);
    about.writeUInt32LE(packed.length, 14);
    about.writeUInt32LE(data.length, 18);
    about.writeUInt16LE(title.length, 22);
    const head = Buffer.alloc(4);
    head.writeUInt32LE(FILE, 0);
    const start = Buffer.alloc(6);
    start.writeUInt32LE(ENTRY, 0);
    start.writeUInt16LE(FROM_UNIX, 4);
    const end = Buffer.alloc(14);
    end.writeUInt32LE(((0o100000 | mode) << 16) >>> 0, 6);
    end.writeUInt32LE(at, 10);
    parts.push(head, about, title, packed);
    list.push(start, about, end, title);
    at += head.length + about.length + title.length + packed.length;
  }
  const listed = Buffer.concat(list);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(END, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(listed.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, listed, end]);
}
