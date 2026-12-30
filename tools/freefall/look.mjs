// Reads a plugin's folder and says what is wrong with it, what it can do, and what a person should look at.
// It only reads: nothing of a plugin ever runs here. The marketplace has a copy and looks with the same eyes.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { checkPlugin, readManifest } from "./manifest.mjs";
import { lookAtShare } from "./share.mjs";

const VERSION = /^\d+\.\d+\.\d+$/;
const MOST_FILES = 200;
const MOST_BYTES = 5_000_000;
const MOST_PICTURE = 1_000_000;
const LONGEST_LINE = 1_000;
const CODE = /\.(?:[cm]?[jt]sx?|html?|css|py|sh)$/i;
const TEXT = /\.(?:[cm]?[jt]sx?|html?|css|py|sh|json|md|txt|svg|ya?ml|toml)$/i;
/** Pictures, sounds, films and letters. Everything else has to be text, or nobody can look at it. */
const MEDIA = /\.(?:png|jpe?g|webp|gif|avif|ico|mp3|ogg|wav|m4a|mp4|webm|woff2?|ttf|otf|wasm)$/i;
const LICENSE = /^(?:license|copying)(?:\.(?:md|txt))?$/i;

const INTERNET =
  /\b(?:fetch|WebSocket|EventSource|XMLHttpRequest|sendBeacon)\b|node:(?:https?|http2|net|tls|dgram|dns)\b|\bimport\(\s*["'`]https?:/;
const LOCAL = /^(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$|^www\.w3\.org$/;
/** Not forbidden, but somebody has to know why it is there. */
const CLOSER = [
  [/\beval\s*\(|new\s+Function\s*\(/, "makes code out of text"],
  [/child_process|(?<![.\w])(?:spawn|exec|execFile|fork)(?:Sync)?\s*\(/, "starts other programs"],
  [
    /\.ssh\b|\.aws\b|\.npmrc|\.netrc|\.env\b|credentials|keychain|cookies?\b/i,
    "names a place where logins are kept",
  ],
  [/\bprocess\.env\b/, "reads the settings of the computer"],
  [/(?:rm|unlink|rmdir)(?:Sync)?\s*\(/, "deletes files"],
  [/homedir\s*\(/, "looks in the home folder"],
  [/\batob\s*\(|fromCharCode|["']base64["']/, "has text that is hidden or packed"],
  [/clipboard/i, "uses the clipboard"],
  [/app\.chat\.write/, "writes in the message box"],
];

export function walk(folder, inside = "") {
  return NodeFS.readdirSync(NodePath.join(folder, inside), { withFileTypes: true }).flatMap(
    (entry) => {
      const name = inside === "" ? entry.name : `${inside}/${entry.name}`;
      if (entry.isDirectory()) return walk(folder, name);
      return [{ name, path: NodePath.join(folder, name), plain: entry.isFile() }];
    },
  );
}

export function readMarket(folder) {
  const raw = JSON.parse(NodeFS.readFileSync(NodePath.join(folder, "market.json"), "utf8"));
  return {
    maker: typeof raw.maker === "string" ? raw.maker : "",
    picture: typeof raw.picture === "string" ? raw.picture : "",
  };
}

/** { problems, closer, manifest, market, can }. Without `problems` it may go in. */
export function look(folder) {
  const problems = [];
  const id = NodePath.basename(folder);
  const files = walk(folder);
  let manifest;
  let market;
  try {
    manifest = readManifest(folder);
  } catch (error) {
    problems.push(
      error.code === "ENOENT" ? "There is no `plugin.json`" : `\`plugin.json\`: ${error.message}`,
    );
  }
  try {
    market = readMarket(folder);
  } catch (error) {
    problems.push(
      error.code === "ENOENT" ? "There is no `market.json`" : `\`market.json\`: ${error.message}`,
    );
  }

  if (manifest) {
    if (manifest.id !== id)
      problems.push(`The folder is called \`${id}\`, but the id is \`${manifest.id}\``);
    if (!VERSION.test(manifest.version)) problems.push("The version has to look like `1.0.0`");
    if (manifest.name.length > 40) problems.push("The name is longer than 40 characters");
    if (manifest.private) problems.push('It says `"private": true`, so it stays with its owner');
    if (manifest.description === "") problems.push("It needs a `description`: one sentence");
    if (manifest.description.length > 200)
      problems.push("The description is longer than 200 characters");
    problems.push(...checkPlugin(folder));
    const share = lookAtShare(folder);
    if (share.problem) problems.push(share.problem);
    problems.push(...share.notes.filter((note) => !problems.includes(note)));
  }
  if (market) {
    if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(market.maker)) {
      problems.push("`maker` in `market.json` has to be your name on GitHub");
    }
    const picture = files.find(({ name }) => name === market.picture);
    if (!/^[\w-][\w.-]*\.(?:png|jpe?g|webp|gif)$/i.test(market.picture) || !picture) {
      problems.push(
        "`picture` in `market.json` has to be a `.png`, `.jpg`, `.webp` or `.gif` next to it",
      );
    } else if (NodeFS.statSync(picture.path).size > MOST_PICTURE)
      problems.push("The picture is bigger than 1 MB");
  }

  if (files.length > MOST_FILES)
    problems.push(`It has ${files.length} files, and the most is ${MOST_FILES}`);
  const bytes = files.reduce(
    (sum, { path, plain }) => sum + (plain ? NodeFS.statSync(path).size : 0),
    0,
  );
  if (bytes > MOST_BYTES)
    problems.push(`It is ${(bytes / 1e6).toFixed(1)} MB, and the most is ${MOST_BYTES / 1e6} MB`);

  const closer = [];
  const addresses = new Set();
  let internet = false;
  for (const { name, path, plain } of files.slice(0, MOST_FILES)) {
    if (!plain) {
      problems.push(`\`${name}\` is a link, not a file`);
      continue;
    }
    if (/(^|\/)(?:\.|node_modules\/)/.test(name)) problems.push(`\`${name}\` does not belong here`);
    if (!TEXT.test(name) && !MEDIA.test(name) && !LICENSE.test(name.split("/").at(-1))) {
      problems.push(
        `\`${name}\`: only code and text you can read, pictures, sounds, films and fonts`,
      );
    }
    if (/\.wasm$/i.test(name)) closer.push(`\`${name}\` is a program nobody can read`);
    if (!TEXT.test(name) || NodeFS.statSync(path).size > MOST_BYTES) continue;
    const lines = NodeFS.readFileSync(path, "utf8").split(/\r?\n/);
    for (const [index, line] of lines.entries()) {
      const at = `\`${name}\` line ${index + 1}`;
      for (const [, host] of line.matchAll(/\b(?:https?|wss?):\/\/([^\s/"'`:<>)\\]+)/g)) {
        if (!LOCAL.test(host)) addresses.add(host.slice(0, 100));
      }
      if (!CODE.test(name)) continue;
      if (line.length > LONGEST_LINE)
        problems.push(
          `${at} has ${line.length} characters. Put in the code as you wrote it, not made small by a tool`,
        );
      if (INTERNET.test(line)) internet = true;
      for (const [sign, what] of CLOSER) if (sign.test(line)) closer.push(`${at} ${what}`);
    }
  }
  return {
    problems: [...new Set(problems)],
    closer,
    manifest,
    market,
    can: {
      program: (manifest?.services.length ?? 0) > 0,
      agents: (manifest?.agents ?? "") !== "",
      internet: internet || addresses.size > 0,
      addresses: [...addresses].toSorted(),
    },
  };
}
