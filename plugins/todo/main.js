import { drawBlock } from "./block.js";
import { icons, make } from "./dom.js";
import { makeFloat } from "./float.js";
import { drawPanel } from "./panel.js";
import { makeStore } from "./store.js";

const ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 6.5 2 2L8.5 5M3 16.5l2 2 3.5-3.5M13 7h8M13 17h8"/></svg>`;
/** How often to look for changes made in another window or on the phone, while something is open. */
const LOOK_MS = 5_000;

export default function todo(app) {
  const store = makeStore(app);
  const view = makeView(app);
  /** What the list remembers while it is closed: the half-typed task, and who can go to its field. */
  const kept = { draft: "", focus: false, fields: new Set() };
  const parts = { app, store, view, kept };
  const float = makeFloat(parts);

  app.panel({
    id: "list",
    title: "To-do",
    icon: ICON,
    async render(element, { thread }) {
      await view.ready;
      let clean = () => {};
      const draw = () => {
        clean();
        element.replaceChildren();
        clean = float.shown
          ? drawAway(element)
          : drawPanel(element, {
              ...parts,
              threadNow: () => thread,
              buttons: float.possible
                ? [
                    make("button", {
                      icon: icons.float,
                      title: "Float over the app",
                      "aria-label": "Float over the app",
                      on: { click: () => view.set({ floating: true, small: false }) },
                    }),
                  ]
                : [],
            });
      };
      const unfollow = float.follow(draw);
      draw();
      return () => {
        unfollow();
        clean();
      };
    },
  });

  /** In the tab, while the list floats. */
  function drawAway(element) {
    element.append(
      make(
        "div",
        { className: "todo-away" },
        make("p", { textContent: "Your list floats over the app." }),
        make("button", {
          className: "todo-link",
          textContent: "Show it here",
          on: { click: () => view.set({ floating: false }) },
        }),
      ),
    );
    return () => {};
  }

  function showList({ focus = false } = {}) {
    kept.focus = focus;
    if (float.possible && (float.shown || kept.fields.size === 0)) {
      view.set({ floating: true, small: false });
    } else if (kept.fields.size === 0) {
      try {
        app.openPanel("list");
      } catch {
        kept.focus = false;
        app.toast({ title: "Open a chat first", text: "The to-do list opens beside it." });
      }
    }
    if (focus) for (const go of kept.fields) go();
  }

  app.chatBlock("todo", (element, { thread, text }) =>
    drawBlock(element, { app, store, thread, text, showList }),
  );

  app.command({
    id: "add",
    title: "Add a to-do",
    search: ["task", "list", "todo", "remember", "open"],
    run: () => view.ready.then(() => showList({ focus: true })),
  });
  app.command({
    id: "float",
    title: "Show or hide the floating to-do list",
    search: ["task", "list", "todo", "widget", "window"],
    run: () => view.ready.then(() => view.set({ floating: !view.now.floating, small: false })),
  });

  app.every(LOOK_MS, () => store.look());
  app.onStop(() => {
    float.stop();
    store.stop();
  });
}

/** How the list looks and where it stands, remembered like the tasks. */
function makeView(app) {
  const listeners = new Set();
  const view = {
    now: { floating: true, small: false, onlyHere: false, doneOpen: false, place: null },
    set(values) {
      view.now = { ...view.now, ...values };
      app.storage.set("view", view.now).catch(() => {});
      for (const listener of [...listeners]) listener();
    },
    follow(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    ready: app.storage
      .get("view")
      .then((saved) => {
        view.now = { ...view.now, ...saved };
      })
      .catch(() => {}),
  };
  return view;
}
