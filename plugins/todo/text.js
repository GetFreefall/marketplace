// Reading lists that people paste and agents write.

export const MOST_LETTERS = 1_000;

/** Two tasks with the same words are the same task, whatever the capitals and spaces. */
export const wordsOf = (text) => text.toLowerCase().replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim();

const clean = (text) =>
  text.replace(/\*\*|`/g, "").replace(/\s+/g, " ").trim().slice(0, MOST_LETTERS);

const HEADING = /^\s*#{1,6}\s+(.*)$/;
const TASK = /^\s*(?:(?:[-*+•]|\d+[.)])\s+)?(?:\[([ xX✓]?)\]\s*)?(.*)$/;
/** A line that is still being written, such as "- [". */
const UNFINISHED = /^(?:[-*+•]|\d+[.)])?\s*(?:\[.?\]?)?$/;

/** "# Title" and "- [ ] task" lines. Every other line is a task too. */
export function readList(text) {
  let title = "";
  const items = new Map();
  for (const line of text.split(/\r?\n/)) {
    const heading = HEADING.exec(line);
    if (heading) {
      title ||= clean(heading[1]);
      continue;
    }
    if (UNFINISHED.test(line.trim())) continue;
    const [, mark = "", rest] = TASK.exec(line);
    const words = clean(rest);
    if (words !== "" && !items.has(wordsOf(words))) {
      items.set(wordsOf(words), { text: words, done: mark.trim() !== "" });
    }
  }
  return { title, items: [...items.values()] };
}
