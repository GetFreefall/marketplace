// The list as a small sheet of glass over the app. It can be put anywhere, or made as small as one line.
import { calm, icons, make, makeRing } from "./dom.js";
import { drawPanel } from "./panel.js";

/** On a smaller screen, such as a phone, there is no room beside anything. */
const ROOM = "(min-width: 700px)";
const EDGE_PX = 16;
const SNAP_PX = 32;
const MOVE_PX = 4;
const SPRING = "cubic-bezier(0.3, 1.25, 0.4, 1)";

export function makeFloat({ app, store, view, kept }) {
  const room = matchMedia(ROOM);
  const listeners = new Set();
  let sheet = null;
  let clean = () => {};
  /** What is drawn now: nothing, "list" or "line". */
  let shape = "";
  let stopped = false;

  /** The chat in front. The guide does not name `router`, so without it a task just has no chat. */
  const router = () => app.router?.();
  const threadNow = () => router()?.state?.matches?.at(-1)?.params?.threadId ?? null;

  const wanted = () => (!stopped && room.matches && view.now.floating ? (view.now.small ? "line" : "list") : "");

  function follow() {
    const next = wanted();
    if (next === shape) return;
    const from = sheet?.getBoundingClientRect();
    const was = shape;
    shape = next;
    clean();
    clean = () => {};
    if (next === "") {
      leave(sheet);
      sheet = null;
    } else {
      if (!sheet) {
        sheet = make("div", { className: "todo-float" });
        document.body.append(sheet);
      }
      sheet.replaceChildren();
      sheet.dataset.shape = next;
      stand();
      clean = next === "list" ? drawList(sheet) : drawLine(sheet);
      if (was === "") arrive(sheet);
      else morph(sheet, from);
    }
    if ((was === "") !== (next === "")) for (const listener of [...listeners]) listener();
  }

  function drawList(element) {
    const button = (icon, title, click) =>
      make("button", { icon, title, "aria-label": title, "data-still": "", on: { click } });
    const stop = drawPanel(element, {
      app,
      store,
      view,
      kept,
      threadNow,
      buttons: [
        button(icons.minus, "Make small", () => view.set({ small: true })),
        button(icons.cross, "Close", close),
      ],
    });
    const unsubscribe = router()?.subscribe?.("onResolved", () => view.now.onlyHere && view.set({}));
    const head = element.querySelector(".todo-head");
    const undrag = carry(head, () => {});
    return () => {
      unsubscribe?.();
      undrag();
      stop();
    };
  }

  /** One line: how far you are, and what comes next. */
  function drawLine(element) {
    const ring = makeRing();
    const next = make("span", { className: "todo-line-next" });
    const more = make("span", { className: "todo-line-more" });
    const open = () => view.set({ small: false });
    const line = make("button", { className: "todo-line", title: "Show the list" }, ring.element, next, more);
    // The keyboard and screen readers click without a pointer.
    line.addEventListener("click", (event) => event.detail === 0 && open());
    const paint = () => {
      const left = store.tasks.filter((task) => !task.done);
      ring.show(store.tasks);
      next.textContent = left[0]?.text ?? (store.tasks.length > 0 ? "All done" : "Nothing to do");
      more.textContent = left.length > 1 ? String(left.length) : "";
      line.setAttribute("aria-label", `To-do, ${left.length} left. ${next.textContent}`);
    };
    paint();
    element.append(line);
    const unfollow = store.follow(paint);
    const undrag = carry(line, open);
    return () => {
      unfollow();
      undrag();
    };
  }

  function close() {
    const { told } = view.now;
    view.set({ floating: false, told: true });
    if (!told) {
      app.toast({ title: "Your list is still there", text: "Open it in the side panel's + menu, or search for “to-do” in the commands." });
    }
  }

  // ---- Where it stands: so far from the two nearest edges, so it keeps its corner when the window changes

  function stand() {
    const { side = "right", x = EDGE_PX, end = "bottom", y = EDGE_PX } = view.now.place ?? {};
    Object.assign(sheet.style, { left: "", right: "", top: "", bottom: "", translate: "" });
    sheet.style[side] = `min(${x}px, calc(100vw - 19.5rem))`;
    sheet.style[end] = `min(${y}px, calc(100vh - 12rem))`;
    sheet.style.setProperty("--todo-room", `calc(100vh - min(${y}px, calc(100vh - 12rem)) - 4rem)`);
    sheet.style.transformOrigin = `${side} ${end}`;
  }

  function carry(handle, onClick) {
    const down = (event) => {
      if (event.button !== 0 || event.target.closest("[data-still]")) return;
      const box = sheet.getBoundingClientRect();
      const { clientX, clientY, pointerId } = event;
      const listening = new AbortController();
      const { signal } = listening;
      let moved = null;
      const move = (to) => {
        if (to.pointerId !== pointerId) return;
        const by = { x: to.clientX - clientX, y: to.clientY - clientY };
        if (!moved && Math.hypot(by.x, by.y) < MOVE_PX) return;
        if (!moved) {
          handle.setPointerCapture(pointerId);
          sheet.dataset.carried = "";
        }
        const inside = (value, start, size, most) =>
          Math.max(EDGE_PX / 2, Math.min(most - size - EDGE_PX / 2, start + value)) - start;
        moved = { x: inside(by.x, box.left, box.width, innerWidth), y: inside(by.y, box.top, box.height, innerHeight) };
        sheet.style.translate = `${moved.x}px ${moved.y}px`;
      };
      const end = (kept_) => {
        listening.abort();
        if (!sheet) return;
        delete sheet.dataset.carried;
        if (!moved) return kept_ && onClick();
        if (kept_) settle(moved, box);
        else sheet.style.translate = "";
      };
      addEventListener("pointermove", move, { signal });
      addEventListener("pointerup", (up) => up.pointerId === pointerId && end(true), { signal });
      addEventListener("pointercancel", (up) => up.pointerId === pointerId && end(false), { signal });
    };
    handle.addEventListener("pointerdown", down);
    return () => handle.removeEventListener("pointerdown", down);
  }

  function settle(moved, box) {
    const now = { left: box.left + moved.x, top: box.top + moved.y };
    const near = (start, size, most) => {
      const first = start + size / 2 < most / 2;
      const gap = Math.round(first ? start : most - start - size);
      return { first, gap: gap < SNAP_PX ? EDGE_PX : gap };
    };
    const across = near(now.left, box.width, innerWidth);
    const down = near(now.top, box.height, innerHeight);
    view.set({
      place: {
        side: across.first ? "left" : "right",
        x: across.gap,
        end: down.first ? "top" : "bottom",
        y: down.gap,
      },
    });
    stand();
    if (calm()) return;
    const then = sheet.getBoundingClientRect();
    sheet.animate(
      [{ translate: `${now.left - then.left}px ${now.top - then.top}px` }, { translate: "0px 0px" }],
      { duration: 320, easing: SPRING },
    );
  }

  // ---- Coming, going and changing shape

  function arrive(element) {
    if (calm()) return;
    element.animate([{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], { duration: 320, easing: SPRING });
  }
  function leave(element) {
    if (!element) return;
    element.inert = true;
    if (calm() || stopped) return element.remove();
    const going = element.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.92 }], {
      duration: 160,
      easing: "ease-in",
      fill: "forwards",
    });
    going.finished.catch(() => {}).then(() => element.remove());
  }
  function morph(element, from) {
    if (calm() || !from) return;
    const to = element.getBoundingClientRect();
    const radius = getComputedStyle(element).borderRadius;
    const other = shape === "list" ? "22px" : "20px";
    element.animate(
      [
        { width: `${from.width}px`, height: `${from.height}px`, borderRadius: other },
        { width: `${to.width}px`, height: `${to.height}px`, borderRadius: radius },
      ],
      { duration: 340, easing: "cubic-bezier(0.3, 1.1, 0.3, 1)" },
    );
    element.firstElementChild?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
  }

  const unfollow = view.follow(follow);
  room.addEventListener("change", follow);
  void view.ready.then(follow);

  return {
    get possible() {
      return room.matches;
    },
    get shown() {
      return wanted() !== "";
    },
    /** Calls back when the list starts or stops floating. */
    follow(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    stop() {
      stopped = true;
      unfollow();
      room.removeEventListener("change", follow);
      follow();
    },
  };
}
