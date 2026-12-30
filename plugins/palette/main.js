// A code block with the language `palette` becomes swatches in the chat.
// Shows how to use: a block in the chat, a text for agents ("agents" in plugin.json), the clipboard, the message box.

const COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\([^()]*\)/i;
const COPIED_MS = 1500;

const tidy = (text) => text.replace("()", "").replaceAll(/^[\s*`|:,–-]+|[\s*`|:,–-]+$/g, "");

/** Agents do not always write it as we ask, so a color may stand anywhere. No color: a heading. */
function readLine(line) {
  const color = COLOR.exec(line)?.[0];
  if (!color || !CSS.supports("color", color)) return { heading: tidy(line) };
  return { color, name: tidy(line.replace(color, "")) };
}

const pixel = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
/** Black or white letters, whichever is easier to read. A drawn pixel tells red, green and blue of any kind of color. */
function inkOn(color) {
  for (const layer of ["#fff", color]) {
    pixel.fillStyle = layer;
    pixel.fillRect(0, 0, 1, 1);
  }
  const [red, green, blue] = [...pixel.getImageData(0, 0, 1, 1).data].map((value) => (value / 255) ** 2.2);
  return red * 0.2126 + green * 0.7152 + blue * 0.0722 > 0.18 ? "#000" : "#fff";
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // A phone that reaches Freefall over plain http has no clipboard for pages, but it has the old way.
    const before = document.activeElement;
    const field = Object.assign(document.createElement("textarea"), { value: text });
    document.body.append(field);
    field.select();
    const done = document.execCommand("copy");
    field.remove();
    before?.focus();
    if (!done) throw new Error("Nothing was copied");
  }
}

const make = (tag, className, text = "") =>
  Object.assign(document.createElement(tag), { className, textContent: text });

export default function palette(app) {
  app.chatBlock("palette", (element, { text }) => {
    const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "").map(readLine);
    const colors = lines.filter(({ color }) => color);
    // For a screen reader, which does not see the word on the swatch change.
    const said = make("span", "palette-said");
    said.role = "status";

    let timer;
    let restore = () => {};
    const swatchOf = ({ color, name }) => {
      const swatch = make("button", "palette-swatch");
      swatch.type = "button";
      swatch.title = `Copy ${color}`;
      // White below it, so a color you can look through is the same in light and dark.
      swatch.style.background = `linear-gradient(${color}, ${color}), #fff`;
      swatch.style.color = inkOn(color);
      const code = make("span", "", color);
      if (name) swatch.append(make("strong", "", name));
      swatch.append(code);
      swatch.addEventListener("click", async () => {
        try {
          await copy(color);
        } catch {
          app.toast({ title: "Could not copy it", text: color, kind: "error" });
          return;
        }
        clearTimeout(timer);
        restore();
        code.textContent = "Copied";
        said.textContent = `Copied ${color}`;
        restore = () => {
          code.textContent = color;
          said.textContent = "";
        };
        timer = setTimeout(() => restore(), COPIED_MS);
      });
      return swatch;
    };

    const root = make("div", "palette");
    let band;
    for (const line of lines) {
      if (line.color) {
        if (!band) root.append((band = make("div", "palette-band")));
        band.append(swatchOf(line));
      } else {
        root.append(make("div", "palette-heading", line.heading));
        band = undefined; // The colors after a heading get a band of their own.
      }
    }
    if (colors.length > 0) {
      const use = make("button", "palette-use", colors.length === 1 ? "Use this color" : "Use these colors");
      use.type = "button";
      use.addEventListener("click", () => {
        const list = colors.map(({ color, name }) => `${name} ${color}`.trim()).join(", ");
        try {
          app.chat.write(`${use.textContent}: ${list}. `);
        } catch (error) {
          app.toast({ title: "That did not work", text: error.message, kind: "error" });
        }
      });
      root.append(use, said);
    }
    element.append(root);
    return () => clearTimeout(timer);
  });
}
