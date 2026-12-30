// A checklist in the chat, written by an agent as a ```todo block. It shows how its tasks stand in the
// list of the owner, and nothing goes in that list without a click.
import { icons, make, makeTick, setTick } from "./dom.js";
import { changes, newTask } from "./store.js";
import { readList, wordsOf } from "./text.js";

export function drawBlock(element, { app, store, thread, text, showList }) {
  const { title, items } = readList(text ?? "");

  const action = make("button", { className: "todo-card-action" });
  const list = make("ul", { className: "todo-card-list" });
  const card = make(
    "section",
    { className: "todo-card", "aria-label": title || "To-do" },
    make("header", {}, make("span", { className: "todo-card-title", textContent: title || "To-do" }), action),
    list,
  );

  const add = (missing) => {
    const tasks = missing.map((item) => newTask(item.text, thread));
    store.change(changes.add(tasks, app.settings.place === "top"));
  };
  const tick = (tasks, done) => store.change(changes.tick(tasks.map(({ id }) => id), done));

  const lines = items.map((item) => {
    let press = () => {};
    const box = makeTick(() => press());
    const plus = make("button", {
      className: "todo-plus",
      icon: icons.plus,
      title: "Add to my list",
      "aria-label": `Add to my list: ${item.text}`,
      on: { click: () => press() },
    });
    const row = make("li", {}, box, plus, make("span", { className: "todo-card-text" }, make("span", { textContent: item.text })));
    list.append(row);
    return {
      item,
      show(task) {
        const missing = !task && !item.done;
        const done = task ? Boolean(task.done) : item.done;
        const had = document.activeElement === (missing ? box : plus);
        box.hidden = missing;
        plus.hidden = !missing;
        plus.disabled = !store.ready;
        if (had) (missing ? plus : box).focus();
        row.toggleAttribute("data-done", done);
        setTick(box, done, item.text);
        // Finished before it ever was in the list: nothing to change.
        box.disabled = !task;
        press = task ? () => tick([task], !task.done) : () => add([item]);
      },
    };
  });

  let act = () => {};
  action.addEventListener("click", () => act());

  function paint() {
    // Of two with the same words, the open one counts.
    const byWords = new Map();
    for (const task of store.tasks) {
      const words = wordsOf(task.text);
      const other = byWords.get(words);
      if (!other || other.done) byWords.set(words, task);
    }
    const found = lines.map(({ item }) => byWords.get(wordsOf(item.text)));
    lines.forEach((line, index) => line.show(found[index]));

    const missing = items.filter((item, index) => !item.done && !found[index]);
    const finished = found.filter((task, index) => task && !task.done && items[index].done);
    action.hidden = !store.ready || items.length === 0;
    if (missing.length > 0) {
      const some = missing.length < items.filter((item) => !item.done).length;
      action.textContent = some ? `Add ${missing.length} more` : "Add to my list";
      act = () => add(missing);
    } else if (finished.length > 0) {
      action.textContent = finished.length === 1 ? "Tick off in my list" : `Tick off ${finished.length} in my list`;
      act = () => tick(finished, true);
    } else {
      action.textContent = "Open my list";
      act = () => showList();
    }
    action.toggleAttribute("data-quiet", missing.length === 0 && finished.length === 0);
  }

  // Drawn at once: while the agent is writing, this block is made again with every word.
  paint();
  element.append(card);
  return store.follow(paint);
}
