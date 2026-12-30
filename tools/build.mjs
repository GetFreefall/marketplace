#!/usr/bin/env node
// Makes what Freefall reads: list.json, a zip of every plugin and its picture. Usage: build.mjs <folder, empty or with the last one>
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import { fileURLToPath } from "node:url";

import { makeZip } from "./freefall/zip.mjs";
import { look, walk } from "./look.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const out = NodePath.resolve(process.argv[2] ?? "out");
NodeFS.mkdirSync(out, { recursive: true });
// Who read the last list a moment ago may still ask for its files, so those stay one round longer.
let last = [];
try {
  last = JSON.parse(NodeFS.readFileSync(NodePath.join(out, "list.json"), "utf8")).plugins.filter(({ id }) => NodeFS.existsSync(NodePath.join(ROOT, "plugins", id)));
} catch {
  // The first time.
}
const plugins = [];
for (const id of NodeFS.readdirSync(NodePath.join(ROOT, "plugins")).toSorted()) {
  if (id.startsWith(".")) continue;
  const folder = NodePath.join(ROOT, "plugins", id);
  const { problems, manifest, market, can } = look(folder);
  if (problems.length > 0) throw new Error(`${id}: ${problems.join("; ")}`);
  const git = (format) => execFileSync("git", ["log", "-1", `--format=${format}`, "--", `plugins/${id}`], { cwd: ROOT, encoding: "utf8" }).trim();
  const changed = Number(git("%ct")) || 0;
  // Only for the marketplace itself, so not in what people get.
  const files = walk(folder).filter(({ name }) => name !== "market.json" && name !== market.picture);
  // The same files and the same time make the same zip, byte for byte.
  const zip = Buffer.from(await makeZip(files.map(({ name, path }) => ({ name: `${id}/${name}`, mode: 0o644, data: NodeFS.readFileSync(path) })), new Date(Math.max(changed * 1000, Date.UTC(2026, 0, 1)))));
  const file = `${id}-${manifest.version}.zip`;
  const picture = `${id}-${manifest.version}${NodePath.extname(market.picture).toLowerCase()}`;
  NodeFS.writeFileSync(NodePath.join(out, file), zip);
  NodeFS.copyFileSync(NodePath.join(folder, market.picture), NodePath.join(out, picture));
  plugins.push({
    id, name: manifest.name, description: manifest.description, version: manifest.version, maker: market.maker,
    updated: git("%cs"), file, bytes: zip.length, sha256: createHash("sha256").update(zip).digest("hex"), picture, can,
  });
}
const blocked = JSON.parse(NodeFS.readFileSync(NodePath.join(ROOT, "blocked.json"), "utf8"));
if (!Array.isArray(blocked) || blocked.some(({ id, reason }) => !id || !reason)) throw new Error("blocked.json: every one needs an id and a reason");
NodeFS.writeFileSync(NodePath.join(out, "list.json"), `${JSON.stringify({ format: 1, plugins, blocked }, null, 1)}\n`);
const keep = new Set(["list.json", "README.md", ...[...plugins, ...last].flatMap(({ file, picture }) => [file, picture])]);
for (const name of NodeFS.readdirSync(out)) if (!name.startsWith(".") && !keep.has(name)) NodeFS.rmSync(NodePath.join(out, name));
console.log(plugins.map(({ id, version, bytes }) => `${id} ${version}, ${Math.ceil(bytes / 1000)} kB`).join("\n"));
