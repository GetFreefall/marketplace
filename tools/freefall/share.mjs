// Makes a file of a plugin to send to somebody, and says first what the owner should know about it.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { checkPlugin, readManifest } from "./manifest.mjs";
import { makeZip, MOST_FILES } from "./zip.mjs";

/** What Freefall takes at most when somebody adds the file. */
const MOST_BYTES = 200_000_000;
const TEXT = /\.(?:[cm]?[jt]sx?|json|css|html?|md|txt|py|sh|ya?ml|toml|ini|svg)$/i;
const MOST_READ = 2_000_000;
/** Files that are a key or a login by themselves. */
const KEY_FILE = /\.(?:pem|p12|pfx|key|keystore)$|^id_(?:rsa|ed25519|ecdsa)|^credentials\.json$/i;
/** How the keys of well-known services begin. */
const KEY_TEXT =
  /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:sk-[\w-]{20,}|sk_[0-9a-zA-Z]{24,}|gh[pousr]_\w{30,}|github_pat_\w{30,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|xox[abprs]-[\w-]{10,})/;

/** Every file that goes along. Links, packages and names with a dot in front stay here. */
export function filesOf(folder) {
  const files = [];
  const leftOut = [];
  const walk = (directory) => {
    for (const entry of NodeFS.readdirSync(directory, { withFileTypes: true })) {
      const path = NodePath.join(directory, entry.name);
      const name = NodePath.relative(folder, path).split(NodePath.sep).join("/");
      if (entry.name === ".DS_Store") continue;
      if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.isSymbolicLink()) {
        leftOut.push(name);
      } else if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) {
        const { size, mode } = NodeFS.statSync(path);
        files.push({ name, path, size, mode: mode & 0o100 ? 0o755 : 0o644 });
      }
    }
  };
  walk(folder);
  return { files, leftOut };
}

const hasKey = ({ name, path, size }) =>
  KEY_FILE.test(NodePath.basename(path)) ||
  (TEXT.test(name) && size <= MOST_READ && KEY_TEXT.test(NodeFS.readFileSync(path, "utf8")));

/** Why it cannot be a file at all, or undefined. */
function tooMuch(files) {
  const bytes = files.reduce((sum, { size }) => sum + size, 0);
  if (files.length > MOST_FILES)
    return `It has ${files.length} files, and the most is ${MOST_FILES}`;
  if (bytes > MOST_BYTES) {
    return `It is ${Math.round(bytes / 1e6)} MB, and the most is ${MOST_BYTES / 1e6} MB`;
  }
}

/** What goes along, what does not, and what is worth a look before it goes to somebody. */
export function lookAtShare(folder) {
  const { id, version, services } = readManifest(folder);
  const { files, leftOut } = filesOf(folder);
  const inside = (path) => path === folder || path.startsWith(folder + NodePath.sep);
  const problem = tooMuch(files);
  return {
    file: `${[id, version.replaceAll(/[^\w.-]+/g, "-")].filter(Boolean).join("-")}.zip`,
    files: files.length,
    bytes: files.reduce((sum, { size }) => sum + size, 0),
    leftOut,
    notes: [
      // Never what the key is: this text is shown and may be sent to an agent.
      ...files
        .filter(hasKey)
        .map(({ name }) => `${name} looks like it has a key or password in it`),
      ...services
        .filter(({ cwd }) => !inside(cwd))
        .map(({ name }) => `"${name}" is not in the plugin's folder, so it does not go along`),
      ...checkPlugin(folder),
    ],
    problem: problem ?? null,
  };
}

/** The .zip that Settings > Plugins > Add plugin takes. */
export async function packPlugin(folder) {
  const { id } = readManifest(folder);
  const { files } = filesOf(folder);
  const problem = tooMuch(files);
  if (problem !== undefined) throw new Error(problem);
  return makeZip(
    files.map(({ name, path, mode }) => ({
      name: `${id}/${name}`,
      mode,
      data: NodeFS.readFileSync(path),
    })),
  );
}
