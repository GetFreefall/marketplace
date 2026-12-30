// The list itself, in the tab beside a chat or floating over the app.
import { makeDraggable } from "./drag.js";
import { calm, confetti, icons, isToday, make, makeRing, makeTick, setTick } from "./dom.js";
import { changes, newTask } from "./store.js";
import { MOST_LETTERS, readList } from "./text.js";

/** How long a ticked task stays where it was, so you see it happen and can take it back. */
const LINGER_MS = 700;
const UNDO_MS = 8_000;
const SLIDE = { duration: 300, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };

const DAY_MS = 86_400_000;
const dayOf = (time) => new Date(time).setHours(0, 0, 0, 0);
function whenOf(time) {
  if (isToday(time)) return "";
  if (Math.round((dayOf(Date.now()) - dayOf(time)) / DAY_MS) === 1) return "Yesterday";
  return new Date(time).toLocaleDateString("en", { day: "numeric", month: "short" });
}
const count = (number, one, many) => `${number} ${number === 1 ? one : many}`;

/** `threadNow()` gives the chat in front, and `buttons` go in the top right corner. Returns what cleans up. */
export function drawPanel(element, { app, store, view, kept, threadNow, buttons }) {
  const onTop = app.settings.place === "top";
  /** Rows on the screen, by the id of their task. */
  const rows = new Map();
  /** Ticked a moment ago: still among the open ones. */
  const lingering = new Map();
  let editing = null;
  let dragging = false;
  let first = true;
  let undo = null;
  let undoTimer;
  let closed = false;

  // ---- What stands on the panel

  const ring = makeRing();
  const left = make("span", { className: "todo-left" });
  const which = make("span");
  const filter = make("button", {
    className: "todo-filter",
    "data-still": "",
    icon: icons.updown,
    on: { click: () => view.set({ onlyHere: !view.now.onlyHere }) },
  });
  filter.prepend(which);

  const field = make("textarea", {
    className: "todo-field",
    rows: "1",
    placeholder: "New task",
    "aria-label": "Add a task",
    maxlength: String(MOST_LETTERS),
    enterkeyhint: "done",
    value: kept.draft,
  });
  const form = make("label", { className: "todo-form" }, make("span", { icon: icons.plus }), field);

  const open = make("ul", { className: "todo-list", "aria-label": "To do" });
  const empty = make("div", { className: "todo-empty" });
  const done = make("ul", { className: "todo-list", "aria-label": "Done" });
  const doneToggle = make("button", {
    className: "todo-fold",
    icon: icons.chevron,
    on: {
      click: () => view.set({ doneOpen: !view.now.doneOpen }),
    },
  });
  const doneCount = make("span");
  doneToggle.append("Done", doneCount);
  const clear = make("button", {
    className: "todo-clear",
    textContent: "Clear",
    title: "Take the finished tasks off the list",
    on: {
      click() {
        const gone = shown().filter((task) => task.done);
        remove(gone, `Cleared ${count(gone.length, "task", "tasks")}`);
      },
    },
  });
  const doneHead = make("div", { className: "todo-done-head" }, doneToggle, clear);
  const doneBody = make("div", { className: "todo-done-body" }, done);
  const scroller = make("div", { className: "todo-scroll" }, ...(onTop ? [form, open] : [open, form]), empty, doneHead, doneBody);

  const noteText = make("span");
  const noteUndo = make("button", { textContent: "Undo", on: { click: () => takeBack() } });
  const note = make("div", { className: "todo-note", role: "status" }, noteText, noteUndo);
  const spoken = make("div", { className: "todo-spoken", "aria-live": "polite" });

  const root = make(
    "section",
    { className: "todo-root", "aria-label": "To-do" },
    make(
      "header",
      { className: "todo-head" },
      ring.element,
      make("div", { className: "todo-title" }, make("h2", { textContent: "To-do" }), make("p", {}, left, filter)),
      make("div", { className: "todo-buttons" }, ...buttons),
    ),
    scroller,
    note,
    spoken,
  );

  // ---- Which tasks

  const isHere = (task) => task.thread !== null && task.thread === threadNow();
  const shown = () => (view.now.onlyHere ? store.tasks.filter(isHere) : store.tasks);
  const isOpen = (task) => !task.done || lingering.has(task.id);
  const openTasks = () => shown().filter(isOpen);

  // ---- Changing the list

  function put(tasks) {
    if (tasks.length === 0) return;
    store.change(changes.add(tasks, onTop));
    // The new task and the field for the next one.
    rows.get(tasks.at(onTop ? 0 : -1).id)?.element.scrollIntoView({ block: "center" });
    say(tasks.length === 1 ? `Added ${tasks[0].text}` : `Added ${tasks.length} tasks`);
  }
  function addTyped() {
    const text = field.value.replace(/\s+/g, " ").trim();
    field.value = kept.draft = "";
    fit(field);
    field.focus();
    if (text) put([newTask(text, threadNow())]);
  }

  function remove(tasks, text) {
    if (tasks.length === 0) return;
    const was = store.tasks;
    store.change(changes.remove(tasks.map(({ id }) => id)));
    offerUndo(text, () => store.change(changes.restore(tasks, was)));
  }
  function removeOne(task) {
    // Whoever works with the keyboard goes on with the next task.
    const list = isOpen(task) ? open : done;
    const at = [...list.children].indexOf(rows.get(task.id)?.element);
    const inside = rows.get(task.id)?.element.contains(document.activeElement);
    remove([task], `Deleted “${task.text}”`);
    if (inside) (list.children[Math.min(at, list.children.length - 1)]?.querySelector(".todo-text") ?? field).focus();
  }

  function tick(task) {
    store.change(changes.tick([task.id], !task.done));
  }

  function moveBy(task, by) {
    const list = openTasks();
    const at = list.indexOf(task);
    const to = at + by;
    if (at < 0 || to < 0 || to >= list.length) return;
    const before = by < 0 ? list[to] : list[to + 1];
    store.change(changes.move(task.id, before?.id ?? null));
    rows.get(task.id)?.element.scrollIntoView({ block: "nearest" });
    say(`Moved to ${to + 1} of ${list.length}`);
  }

  function toChat(text) {
    try {
      app.chat.write(text);
    } catch {
      app.toast({ title: "The message box is busy", text: "Try again in a moment.", kind: "error" });
    }
  }

  // ---- Undo, and other short messages

  const say = (text) => {
    spoken.textContent = text;
  };
  function offerUndo(text, run) {
    clearTimeout(undoTimer);
    undo = { text, run };
    undoTimer = setTimeout(forgetUndo, UNDO_MS);
    paintNote();
  }
  function forgetUndo() {
    // Not while somebody is about to press it.
    if (undo && note.matches(":hover, :focus-within")) {
      undoTimer = setTimeout(forgetUndo, 1_000);
      return;
    }
    undo = null;
    paintNote();
  }
  function takeBack() {
    if (!undo) return;
    const { run } = undo;
    clearTimeout(undoTimer);
    const inside = note.contains(document.activeElement);
    undo = null;
    run();
    paintNote();
    if (inside) field.focus();
  }
  function paintNote() {
    note.toggleAttribute("data-shown", store.problem || undo !== null);
    note.inert = !store.problem && undo === null;
    noteUndo.hidden = undo === null;
    if (undo) noteText.textContent = undo.text;
    else if (store.problem) {
      noteText.textContent = store.ready ? "Not saved yet. Trying again…" : "Your list cannot be read yet. Trying again…";
    }
  }

  // ---- One task

  function makeRow(id) {
    const now = () => store.tasks.find((task) => task.id === id);
    const act = (run) => () => {
      const task = now();
      if (task) run(task);
    };
    const box = makeTick(act(tick));
    box.dataset.still = "";
    const words = make("span");
    const text = make("button", { className: "todo-text", on: { click: act(edit) } }, words);
    const when = make("span", { className: "todo-when" });
    const send = make("button", {
      icon: icons.chat,
      title: "Put in the message",
      on: { click: act((task) => toChat(task.text)) },
    });
    const drop = make("button", { icon: icons.cross, title: "Delete", on: { click: act(removeOne) } });
    const tools = make("div", { className: "todo-tools", "data-still": "" }, send, drop);
    const element = make("li", { className: "todo-row", "data-row": id }, box, text, when, tools);
    element.addEventListener("keydown", (event) => {
      if (event.target.tagName === "TEXTAREA") return;
      const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
      if (by && event.altKey) {
        event.preventDefault();
        act((task) => moveBy(task, by))();
      } else if (by) {
        const near = by < 0 ? element.previousElementSibling : element.nextElementSibling;
        const same = event.target.closest(".todo-tick") ? ".todo-tick" : ".todo-text";
        near?.querySelector(same)?.focus();
        event.preventDefault();
      } else if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        act(removeOne)();
      }
    });

    let shownText;
    let wasDone;
    return {
      element,
      box,
      text,
      update(task) {
        if (shownText !== task.text) {
          shownText = task.text;
          words.textContent = task.text;
          send.setAttribute("aria-label", `Put in the message: ${task.text}`);
          drop.setAttribute("aria-label", `Delete ${task.text}`);
          text.title = "Click to change, drag to move";
          setTick(box, Boolean(task.done), task.text);
        }
        const isDone = Boolean(task.done);
        if (wasDone !== isDone) {
          if (wasDone === false) linger(task.id);
          else if (wasDone) stopLingering(task.id);
          wasDone = isDone;
          element.toggleAttribute("data-done", isDone);
          setTick(box, isDone, task.text);
        }
        when.textContent = task.done ? whenOf(task.done) : "";
      },
    };
  }

  function linger(id) {
    clearTimeout(lingering.get(id));
    const wait = calm() ? 250 : LINGER_MS;
    lingering.set(
      id,
      setTimeout(() => {
        lingering.delete(id);
        paint();
      }, wait),
    );
  }
  function stopLingering(id) {
    clearTimeout(lingering.get(id));
    lingering.delete(id);
  }

  function edit(task) {
    finishEdit?.(true);
    const row = rows.get(task.id);
    const area = make("textarea", {
      className: "todo-text todo-edit",
      rows: "1",
      maxlength: String(MOST_LETTERS),
      "aria-label": "Change the task",
      value: task.text,
    });
    editing = task.id;
    let over = false;
    finishEdit = (save, byKey = false) => {
      if (over) return;
      over = true;
      editing = null;
      finishEdit = null;
      const text = area.value.replace(/\s+/g, " ").trim();
      area.replaceWith(row.text);
      if (byKey) row.text.focus();
      if (save && text === "") removeOne(task);
      else if (save && text !== task.text) store.change(changes.edit(task.id, { text }));
      else paint();
    };
    area.addEventListener("input", () => fit(area));
    area.addEventListener("blur", () => finishEdit?.(true));
    area.addEventListener("keydown", (event) => {
      if (event.isComposing) return;
      if (event.key !== "Enter" && event.key !== "Escape") return;
      event.preventDefault();
      // Escape means something else to the app.
      event.stopPropagation();
      finishEdit?.(event.key === "Enter", true);
    });
    row.text.replaceWith(area);
    fit(area);
    area.focus();
    area.setSelectionRange(area.value.length, area.value.length);
  }
  let finishEdit = null;

  // ---- Drawing

  function paint() {
    if (closed || dragging) return;
    const tasks = shown();
    const known = new Set(tasks.map(({ id }) => id));

    // Where everything is now, to let it slide from there. Not for what nobody sees.
    const before = new Map();
    const { onlyHere, doneOpen } = view.now;
    const slides = !first && !calm() && rows.size < 150 && root.isConnected;
    if (slides) for (const [id, row] of rows) before.set(id, row.element.getBoundingClientRect().top);

    for (const [id, row] of rows) {
      if (known.has(id)) continue;
      if (editing === id) finishEdit?.(false);
      stopLingering(id);
      row.element.remove();
      rows.delete(id);
    }
    for (const task of tasks) {
      if (!rows.has(task.id)) rows.set(task.id, makeRow(task.id));
      rows.get(task.id).update(task);
    }

    const openNow = tasks.filter(isOpen);
    const doneNow = tasks.filter((task) => !isOpen(task)).sort((a, b) => b.done - a.done);
    const focused = root.contains(document.activeElement) ? document.activeElement : null;
    inOrder(open, openNow);
    inOrder(done, doneNow);
    // Moving a row in the page takes the focus away from it.
    if (focused?.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });

    doneHead.hidden = doneNow.length === 0;
    doneBody.hidden = doneNow.length === 0 || !doneOpen;
    doneToggle.setAttribute("aria-expanded", String(doneOpen));
    doneCount.textContent = String(doneNow.length);

    paintHead(tasks);
    paintEmpty(tasks, openNow);
    paintNote();

    if (slides) {
      for (const [id, { element: row }] of rows) {
        for (const running of row.getAnimations()) if (running.id === "todo-slide") running.cancel();
        const from = before.get(id);
        if (from === undefined) {
          row.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], SLIDE);
          continue;
        }
        const by = from - row.getBoundingClientRect().top;
        if (Math.abs(by) < 1 || !row.offsetParent) continue;
        row.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { ...SLIDE, id: "todo-slide" });
      }
    }
    if (store.ready) first = false;
  }

  function inOrder(list, tasks) {
    tasks.forEach((task, index) => {
      const { element: row } = rows.get(task.id);
      if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
    });
  }

  let was = null;
  function paintHead(tasks) {
    const { onlyHere } = view.now;
    const number = tasks.filter((task) => !task.done).length;
    const finished = tasks.length - number;
    ring.show(tasks);
    left.textContent = !store.ready ? "" : number > 0 ? `${number} left` : finished > 0 ? "All done" : "Nothing to do";
    if (was?.onlyHere === onlyHere && was.number > 0 && number === 0 && finished > was.finished) {
      say("All done");
      if (app.settings.confetti) confetti(latestTick(tasks) ?? ring.element);
    }
    was = store.ready ? { onlyHere, number, finished } : null;

    filter.hidden = !onlyHere && (threadNow() === null || store.tasks.length === 0);
    which.textContent = onlyHere ? "This chat" : "All chats";
    filter.title = onlyHere ? "Show the tasks of all chats" : "Show only the tasks of this chat";
  }
  const latestTick = (tasks) => {
    const last = tasks.filter((task) => task.done).reduce((a, b) => (b.done > a.done ? b : a));
    const box = rows.get(last.id)?.box;
    return box?.offsetParent ? box : null;
  };

  let shownEmpty;
  function paintEmpty(tasks, openNow) {
    const elsewhere = view.now.onlyHere && store.tasks.some((task) => !task.done);
    const kind = !store.ready || openNow.length > 0 || tasks.length > 0 ? "" : elsewhere ? "here" : "new";
    if (kind === shownEmpty) return;
    shownEmpty = kind;
    empty.hidden = kind === "";
    empty.replaceChildren();
    if (kind === "") return;
    empty.append(
      make("p", {
        textContent:
          kind === "here"
            ? "No tasks from this chat yet."
            : "Type a task or paste a whole list. The agent can also write one from your chat.",
      }),
      make("button", {
        className: "todo-link",
        textContent: "Ask the agent for a list",
        on: { click: () => toChat("Make a to-do list of what I still have to do from this chat.") },
      }),
    );
  }

  // ---- Typing

  function fit(area) {
    area.style.height = "auto";
    if (area.scrollHeight > 0) area.style.height = `${area.scrollHeight}px`;
  }
  field.addEventListener("input", () => {
    kept.draft = field.value;
    fit(field);
  });
  field.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      event.stopPropagation();
      addTyped();
    } else if (event.key === "ArrowDown" && field.value === "") {
      event.preventDefault();
      open.querySelector(".todo-text")?.focus();
    }
  });
  // A pasted list is as many tasks as it has lines.
  field.addEventListener("paste", (event) => {
    const { items } = readList(event.clipboardData?.getData("text/plain") ?? "");
    if (items.length < 2 || field.value.trim() !== "") return;
    event.preventDefault();
    const tasks = items.map((item) => newTask(item.text, threadNow(), item.done));
    put(tasks);
    const ids = tasks.map(({ id }) => id);
    offerUndo(`Added ${tasks.length} tasks`, () => store.change(changes.remove(ids)));
  });
  root.addEventListener("keydown", (event) => {
    const typing = event.target.tagName === "TEXTAREA" && event.target.value !== "";
    if (!undo || typing || event.shiftKey || event.key.toLowerCase() !== "z") return;
    if (!event.metaKey && !event.ctrlKey) return;
    event.preventDefault();
    event.stopPropagation();
    takeBack();
  });

  // The empty space under the tasks is a place to write the next one.
  root.addEventListener("click", (event) => {
    if ([root, scroller, empty].includes(event.target)) field.focus();
  });

  const drag = makeDraggable({
    list: open,
    scroller,
    rows: () => [...open.children],
    onStart() {
      dragging = true;
    },
    onDrop(row, before) {
      dragging = false;
      // Everything already stands where it belongs, so nothing has to slide.
      const slid = first;
      first = true;
      if (row) store.change(changes.move(row.dataset.row, before?.dataset.row ?? null));
      else paint();
      first = slid;
    },
  });

  // ---- Opening and closing

  /** Whether tasks go by under the field for the next one. */
  const measure = new ResizeObserver(() =>
    scroller.toggleAttribute("data-long", scroller.scrollHeight > scroller.clientHeight + 1),
  );
  for (const part of [scroller, open, done]) measure.observe(part);

  const focusField = () => {
    kept.focus = false;
    // The command palette gives the focus back to the message box when it closes.
    for (const wait of [0, 120, 300]) setTimeout(() => !closed && field.focus(), wait);
  };
  kept.fields.add(focusField);
  let looks = JSON.stringify([view.now.onlyHere, view.now.doneOpen]);
  const unfollow = [
    store.follow(paint),
    view.follow(() => {
      // Another selection is another list: nothing has to slide.
      const next = JSON.stringify([view.now.onlyHere, view.now.doneOpen]);
      first = next !== looks || view.now.onlyHere;
      looks = next;
      paint();
    }),
  ];
  element.append(root);
  paint();
  fit(field);
  if (kept.focus) focusField();

  return () => {
    finishEdit?.(true);
    drag.stop();
    measure.disconnect();
    closed = true;
    for (const stop of unfollow) stop();
    kept.fields.delete(focusField);
    clearTimeout(undoTimer);
    for (const timer of lingering.values()) clearTimeout(timer);
  };
}
