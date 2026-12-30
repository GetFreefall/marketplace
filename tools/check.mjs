#!/usr/bin/env node
// Looks at a pull request and writes report.md. It reads the new files out of Git and never runs them.
//   check.mjs --pr <number>        on GitHub (needs GH_TOKEN, GITHUB_REPOSITORY, AUTHOR)
//   check.mjs <a plugin's folder>  on your own computer, before you send it
import { execFileSync } from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import { fileURLToPath } from "node:url";

import { look, readMarket } from "./look.mjs";
import { readManifest } from "./freefall/manifest.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const git = (...args) => execFileSync("git", args, { cwd: ROOT, maxBuffer: 200_000_000 });
/** What a plugin says about itself goes in a comment: no mentions, no links, no pictures. */
const quote = (text) => `\`${String(text).replaceAll("`", "'").replaceAll(/\s+/g, " ").slice(0, 700)}\``;

export const newer = (version, than) => {
  const [left, right] = [version, than].map((entry) => entry.split(".").map(Number));
  const at = left.findIndex((number, index) => number !== right[index]);
  return at !== -1 && left[at] > right[at];
};

export function report(found, { isNew = true, extra = [] } = {}) {
  const { manifest, can, closer } = found;
  const problems = [...extra, ...found.problems];
  const out = [problems.length === 0 ? "## Ready for a person to look at" : "## Not yet: fix this first", ""];
  for (const problem of problems.slice(0, 40)) out.push(`- ${problem}`);
  if (problems.length > 0) out.push("");
  if (manifest) {
    out.push(`**${isNew ? "New plugin" : "Update"}:** ${quote(manifest.name)} ${quote(manifest.version)}`, "", quote(manifest.description), "");
    out.push("| What it can do | |", "| --- | --- |");
    out.push(`| Runs its own program on the computer | ${can.program ? `**Yes:** ${manifest.services.map(({ name, command }) => `${quote(name)} (${quote(command.join(" ")).replaceAll("|", "/")})`).join(", ")}` : "No"} |`);
    out.push(`| Tells every agent something, unseen by the user | ${can.agents ? `**Yes:** ${quote(manifest.agents).replaceAll("|", "/")}` : "No"} |`);
    out.push(`| Uses the internet | ${can.internet ? `**Yes**${can.addresses.length > 0 ? `: ${can.addresses.slice(0, 20).map(quote).join(", ")}` : ", address unknown"}` : "Not found"} |`, "");
    if (closer.length > 0) {
      out.push("<details><summary>Lines to read closely</summary>", "", ...closer.slice(0, 60).map((line) => `- ${line}`), "", "</details>", "");
    }
  }
  out.push("This was found by searching the text, and code can hide what it does. **Read the changes, or let an agent read them (see `REVIEW.md`), before you merge.**");
  return { text: `${out.join("\n")}\n`, good: problems.length === 0 };
}

/** Takes the files of one folder out of a commit. Links stay behind, and are named. */
function takeOut(commit, folder, to) {
  const links = [];
  const list = git("ls-tree", "-r", "-z", "--full-tree", commit, "--", `${folder}/`).toString("utf8").split("\0").filter(Boolean);
  for (const line of list) {
    const [info, name] = line.split("\t");
    const [mode, , hash] = info.split(" ");
    // The name comes in a comment and on every kind of computer, so only names that are fine everywhere.
    if (name.split("/").includes("..") || !/^[\w .@()+/-]+$/.test(name)) {
      links.push(`${quote(name)} has signs in its name that do not work everywhere`);
      continue;
    }
    if (!mode.startsWith("100")) {
      links.push(`\`${name}\` is a link, not a file`);
      continue;
    }
    const file = NodePath.join(to, name);
    NodeFS.mkdirSync(NodePath.dirname(file), { recursive: true });
    NodeFS.writeFileSync(file, git("cat-file", "blob", hash));
  }
  return { count: list.length, links };
}

/** Whether somebody may change this repository anyway. */
function isOurs(repository, author) {
  if (!/^[A-Za-z0-9-]{1,39}$/.test(author)) return false;
  try {
    const may = execFileSync("gh", ["api", `repos/${repository}/collaborators/${author}/permission`, "--jq", ".permission"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return may === "admin" || may === "write";
  } catch {
    return false; // Not known here: a visitor.
  }
}

function checkPullRequest(number) {
  const { GITHUB_REPOSITORY: repository, AUTHOR: author = "" } = process.env;
  const ours = isOurs(repository, author);
  git("fetch", "-q", "--depth=1", "origin", `pull/${Number(number)}/head`);
  const head = git("rev-parse", "FETCH_HEAD").toString().trim();
  const changed = execFileSync("gh", ["api", "--paginate", `repos/${repository}/pulls/${Number(number)}/files`, "--jq", ".[] | .filename, (.previous_filename // empty)"], { encoding: "utf8" }).split("\n").filter(Boolean);
  const folders = new Set(changed.map((name) => /^plugins\/([a-z0-9][a-z0-9-]{0,63})\/./.exec(name)?.[1] ?? null));
  if (folders.has(null)) {
    if (ours) return { text: "Changes more than a plugin. The team may, and looks at it by hand.\n", good: true };
    return { text: "## Not yet: fix this first\n\n- Change only the files in the folder of your own plugin: `plugins/<its id>/`\n", good: false };
  }
  if (folders.size !== 1) return { text: "## Not yet: fix this first\n\n- One plugin in each pull request\n", good: false };
  const [id] = folders;
  const folder = `plugins/${id}`;
  const before = NodePath.join(ROOT, folder);
  const known = NodeFS.existsSync(NodePath.join(before, "plugin.json"));
  const same = (left, right) => left.toLowerCase() === right.toLowerCase();
  const extra = [];
  if (known && !ours && !same(readMarket(before).maker, author)) {
    extra.push("Somebody else made this plugin. Only they can change it or take it off. For one of your own, choose another id");
  }
  const temporary = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "plugin-"));
  try {
    const { count, links } = takeOut(head, folder, temporary);
    if (count === 0) {
      return extra.length > 0
        ? { text: `## Not yet: fix this first\n\n- ${extra.join("\n- ")}\n`, good: false }
        : { text: "This takes the plugin off the marketplace. Who has it keeps it.\n", good: true };
    }
    extra.push(...links);
    const found = look(NodePath.join(temporary, folder));
    if (found.market && !ours && !same(found.market.maker, author)) extra.push("`maker` in `market.json` has to be your own name on GitHub");
    if (known && found.manifest && !newer(found.manifest.version, readManifest(before).version)) {
      extra.push(`The version has to be higher than ${readManifest(before).version}, or nobody gets the update`);
    }
    for (const other of NodeFS.readdirSync(NodePath.join(ROOT, "plugins"))) {
      if (other === id || !found.manifest || other.startsWith(".")) continue;
      if (same(readManifest(NodePath.join(ROOT, "plugins", other)).name, found.manifest.name)) extra.push(`There is already a plugin with this name: \`${other}\``);
    }
    return report(found, { isNew: !known, extra });
  } finally {
    NodeFS.rmSync(temporary, { recursive: true, force: true });
  }
}

if (process.argv[1] && NodeFS.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [first, number] = process.argv.slice(2);
  if (!first) throw new Error("Usage: check.mjs <the plugin's folder>");
  const { text, good } = first === "--pr" ? checkPullRequest(number) : report(look(NodePath.resolve(first)));
  if (first === "--pr") NodeFS.writeFileSync("report.md", text);
  console.log(text);
  process.exitCode = good ? 0 : 1;
}
