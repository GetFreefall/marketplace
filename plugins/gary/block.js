// One line from Gary in the chat, written by an agent as a ```gary block.
import { make } from "./dom.js";
import { makePainter } from "./paint.js";

const MOST_LETTERS = 160;

export function drawBlock(element, { text, name, hat, settings }) {
  const canvas = make("canvas", { className: "gary-picture", "aria-hidden": "true" });
  makePainter(canvas, settings).draw({ hat, eyes: "open", lookX: 1, hands: [0, 3] });
  const words = (text ?? "").trim().replace(/\s+/g, " ");
  const said = words.length > MOST_LETTERS ? `${words.slice(0, MOST_LETTERS - 1)}…` : words;
  element.append(
    make(
      "div",
      { className: "gary-says", role: "group", "aria-label": `${name} says` },
      canvas,
      make("p", { textContent: said || "…" }),
    ),
  );
}
