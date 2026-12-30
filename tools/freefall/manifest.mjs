#!/usr/bin/env node
// Reads a plugin.json and says what would go wrong on another system. The app uses it for the list in
// Settings, and an agent runs it by itself: node .check.mjs <the plugin's folder>
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";

const SYSTEMS = { mac: "Mac", windows: "Windows", linux: "Linux" };
// oxlint-disable-next-line t3code/no-global-process-runtime -- A program of its own, without Effect.
const HERE = { darwin: "mac", win32: "windows" }[process.platform] ?? "linux";
const FIELD_TYPES = new Set(["switch", "text", "number", "choice", "color"]);
/** Programs that are only there on some of the three. */
const NOT_EVERYWHERE = new Set(
  "sh bash zsh fish open osascript xdg-open python python3 cmd cmd.exe powershell powershell.exe pwsh".split(
    " ",
  ),
);
const TEXT = new Set([".js", ".mjs", ".cjs", ".json", ".css", ".html", ".md", ".py", ".sh"]);
const MOST_READ = 2_000_000;

/** Windows keeps these names for itself, with any ending, and refuses these signs. */
export const badName = (name) =>
  /[<>:"|?*\u0000-\u001f]|[. ]$/.test(name) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name);

const text = (value, fallback = "") => (typeof value === "string" ? value.trim() : fallback);
const list = (value) => (Array.isArray(value) ? value : []);

/** Things a plugin shows, named in plugin.json so its code only loads when one is opened. */
function readShows(shows) {
  const views = (value, what) =>
    list(value).map((entry) => {
      if (typeof entry?.id !== "string" || typeof entry.title !== "string") {
        throw new Error(`a ${what} in "shows" needs an "id" and a "title"`);
      }
      const search = list(entry.search).map(String);
      return { id: entry.id, title: entry.title, icon: text(entry.icon), search };
    });
  if (!shows || typeof shows !== "object") return null;
  return {
    panels: views(shows.panels, "panel"),
    pages: views(shows.pages, "page"),
    commands: views(shows.commands, "command"),
    chatBlocks: list(shows.chatBlocks).map(String),
  };
}

/** One line of plain text, so it stays a note about this plugin among those of the others. */
export const MOST_FOR_AGENTS = 600;
function forAgents(value) {
  const line = text(value).replace(/\s+/g, " ");
  if (line.length > MOST_FOR_AGENTS) {
    throw new Error(`"agents" has ${line.length} characters, and the most is ${MOST_FOR_AGENTS}`);
  }
  return line;
}

const and = (names) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** What of a background program the plugin's pages may ask for, also on the phone. */
function readWeb(web, port) {
  if (!web || typeof web !== "object") return null;
  if (!/^[a-z0-9][a-z0-9-]*$/.test(web.name) || !Number.isInteger(port)) {
    throw new Error('"web" of a background program needs a "name" in small letters, and a "port"');
  }
  const path = `/${text(web.path)}/`.replace(/\/+/g, "/");
  return { name: web.name, path, get: list(web.get).map(String), post: list(web.post).map(String) };
}

/** Why a background program would not start on one of the three systems. */
function notesOf(service, folder) {
  const { name, command } = service;
  const forAll = Array.isArray(command);
  const missing = Object.keys(SYSTEMS).filter((system) => !forAll && !command?.[system]?.length);
  const notes = [];
  if (missing.length > 0) {
    notes.push(`"${name}" has no command for ${and(missing.map((system) => SYSTEMS[system]))}`);
  }
  for (const system of Object.keys(SYSTEMS)) {
    const [program] = list(forAll ? command : command?.[system]).map(String);
    if (program === undefined) continue;
    const where = forAll ? "" : ` for ${SYSTEMS[system]}`;
    if (program.includes("\\")) {
      notes.push(`"${name}": write "/" and not "\\" in the command${where}`);
    } else if (/^\/|^[a-z]:/i.test(program)) {
      notes.push(`"${name}": the command${where} is a place on one computer`);
    } else if (program.includes("/")) {
      const file = NodePath.resolve(folder, text(service.cwd, "."), program);
      if (!NodeFS.existsSync(file)) notes.push(`"${name}": ${program} is missing`);
      else if (forAll && !/\.[cm]?js$/i.test(program)) {
        notes.push(
          `"${name}": ${program} is given for all systems, but only a .js or .mjs file is`,
        );
      }
    } else if (forAll && NOT_EVERYWHERE.has(program)) {
      notes.push(`"${name}": "${program}" is not on every system. Use "node"`);
    }
    if (forAll) break;
  }
  return notes;
}

/** What a plugin.json says, or an error with why it cannot be used. */
export function readManifest(folder) {
  const raw = JSON.parse(NodeFS.readFileSync(NodePath.join(folder, "plugin.json"), "utf8"));
  const id = text(raw.id, NodePath.basename(folder));
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id) || badName(id)) {
    throw new Error(`"${id}" is no usable id: use small letters, numbers and dashes`);
  }
  const inside = (value, what) => {
    const file = NodePath.resolve(folder, value);
    if (!file.startsWith(folder + NodePath.sep)) {
      throw new Error(`${what} is outside the plugin's folder`);
    }
    if (!NodeFS.existsSync(file)) throw new Error(`${what} is missing: ${value}`);
    return NodePath.relative(folder, file).split(NodePath.sep).join("/");
  };
  const main = text(raw.main, NodeFS.existsSync(NodePath.join(folder, "main.js")) ? "main.js" : "");
  const settings = list(raw.settings).map((field) => {
    if (!FIELD_TYPES.has(field?.type) || typeof field.key !== "string") {
      throw new Error(`a setting needs a "key" and a "type" of ${[...FIELD_TYPES].join(", ")}`);
    }
    if (field.type === "choice" && !(Array.isArray(field.options) && field.options.length > 0)) {
      throw new Error(`the setting "${field.key}" needs "options"`);
    }
    return field;
  });
  const notes = [];
  const services = list(raw.services).flatMap((service) => {
    const given = Array.isArray(service?.command) ? service.command : service?.command?.[HERE];
    const command = list(given).map(String);
    if (!text(service?.name) || (command.length === 0 && Array.isArray(service?.command))) {
      throw new Error('a background program needs a "name" and a "command" list');
    }
    notes.push(...notesOf(service, folder));
    // Given for other systems only: the rest of the plugin still works here.
    if (command.length === 0) return [];
    return {
      name: text(service.name),
      command,
      cwd: NodePath.resolve(folder, text(service.cwd, ".")),
      port: Number.isInteger(service.port) ? service.port : null,
      web: readWeb(service.web, service.port),
      env: service.env && typeof service.env === "object" ? service.env : {},
      keep: service.keep === true,
      whenUsed: service.when === "used",
    };
  });
  return {
    id,
    name: text(raw.name, id),
    description: text(raw.description),
    agents: forAgents(raw.agents),
    version: text(raw.version),
    beta: raw.beta === true,
    /** Never for the marketplace. */
    private: raw.private === true,
    startup: raw.startup === true,
    shows: readShows(raw.shows),
    main: main === "" ? null : inside(main, "main"),
    style: text(raw.style) === "" ? null : inside(text(raw.style), "style"),
    settings,
    services,
    /** What keeps it from working on Windows, Mac and Linux alike. */
    notes,
  };
}

/** Everything `readManifest` notes, and what is only seen by reading the files. */
export function checkPlugin(folder) {
  const { notes } = readManifest(folder);
  const names = new Map();
  const walk = (directory) => {
    for (const entry of NodeFS.readdirSync(directory, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      const file = NodePath.join(directory, entry.name);
      const short = NodePath.relative(folder, file).split(NodePath.sep).join("/");
      if (badName(entry.name)) notes.push(`${short}: Windows cannot have a file with this name`);
      const twin = names.get(short.toLowerCase());
      if (twin !== undefined)
        notes.push(`${short} and ${twin} are the same file on Windows and Mac`);
      names.set(short.toLowerCase(), short);
      if (entry.isSymbolicLink()) notes.push(`${short} is a link, and those do not travel`);
      if (entry.isDirectory()) walk(file);
      if (!entry.isFile() || !TEXT.has(NodePath.extname(entry.name).toLowerCase())) continue;
      if (NodeFS.statSync(file).size > MOST_READ) continue;
      const found = /(\/Users\/|\/home\/|[A-Za-z]:\\{1,2}Users\\{1,2})[\w.-]+/.exec(
        NodeFS.readFileSync(file, "utf8"),
      );
      if (found) notes.push(`${short} names a folder of one computer: ${found[0]}`);
    }
  };
  walk(folder);
  return notes;
}

if (
  process.argv[1] &&
  import.meta.url === NodeURL.pathToFileURL(NodeFS.realpathSync(process.argv[1])).href
) {
  const folder = NodePath.resolve(process.argv[2] ?? ".");
  let notes;
  try {
    notes = checkPlugin(folder);
  } catch (error) {
    notes = [error.code === "ENOENT" ? `There is no plugin.json in ${folder}` : error.message];
  }
  console.log(notes.length === 0 ? "Good on Windows, Mac and Linux" : notes.join("\n"));
  if (notes.length === 0 && readManifest(folder).agents === "") {
    console.log('No "agents" text: agents in other chats only hear the description');
  }
  process.exitCode = notes.length === 0 ? 0 : 1;
}
