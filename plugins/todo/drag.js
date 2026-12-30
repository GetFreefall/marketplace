// Dragging a row to another place: at once with a mouse, after a short press with a finger.
import { calm } from "./dom.js";

const START_PX = 5;
const PRESS_MS = 320;
const EDGE_PX = 40;

/**
 * `rows()` gives the rows that can change places, from top to bottom. `onDrop(row, before)` gets the row
 * that now comes after it, or null at the end. `onDrop(null)` says that nothing moved.
 */
export function makeDraggable({ list, scroller, rows, onStart, onDrop }) {
  let drag = null;

  function begin() {
    clearTimeout(drag.press);
    const all = rows();
    if (!all.includes(drag.row) || all.length < 2) return finish(false);
    drag.on = true;
    drag.all = all;
    drag.from = drag.to = all.indexOf(drag.row);
    const boxes = all.map((row) => row.getBoundingClientRect());
    drag.boxes = boxes;
    const next = boxes[drag.from + 1];
    const last = boxes[drag.from - 1];
    const own = boxes[drag.from];
    // What the others move by: the row and the space beside it.
    drag.size = next ? next.top - own.top : own.bottom - last.bottom;
    drag.scrolled = scroller.scrollTop;
    drag.row.setPointerCapture?.(drag.pointer);
    drag.row.dataset.dragged = "";
    list.dataset.dragging = "";
    onStart();
    frame();
  }

  function place() {
    const { all, boxes, row, from } = drag;
    const moved = drag.y - drag.startY + scroller.scrollTop - drag.scrolled;
    const most = boxes.at(-1).bottom - boxes[from].bottom;
    const by = Math.max(boxes[0].top - boxes[from].top, Math.min(most, moved));
    row.style.transform = `translateY(${by}px)`;
    const top = boxes[from].top + by;
    const bottom = boxes[from].bottom + by;
    let to = from;
    // Past the middle of a neighbour is past the neighbour.
    for (let index = 0; index < all.length; index++) {
      const middle = (boxes[index].top + boxes[index].bottom) / 2;
      if (index < from && top < middle) to = Math.min(to, index);
      if (index > from && bottom > middle) to = index;
    }
    drag.to = to;
    all.forEach((other, index) => {
      if (other === row) return;
      const shift = index > from && index <= to ? -drag.size : index < from && index >= to ? drag.size : 0;
      other.style.transform = shift ? `translateY(${shift}px)` : "";
    });
  }

  /** Runs only while a row is held, and scrolls near the edges. */
  function frame() {
    if (!drag?.on) return;
    const box = scroller.getBoundingClientRect();
    const over = drag.y - (box.bottom - EDGE_PX);
    const under = box.top + EDGE_PX - drag.y;
    const speed = Math.min(12, Math.max(0, over, under) / 4);
    if (speed > 0) scroller.scrollTop += over > under ? speed : -speed;
    place();
    drag.frame = requestAnimationFrame(frame);
  }

  async function finish(keep) {
    const held = drag;
    drag = null;
    if (!held) return;
    clearTimeout(held.press);
    cancelAnimationFrame(held.frame);
    stopListening();
    if (!held.on) return;
    const { row, all, boxes, from } = held;
    const to = keep ? held.to : from;
    if (!keep) for (const other of all) if (other !== row) other.style.transform = "";
    const goal = to > from ? boxes[to].bottom - boxes[from].bottom : boxes[to].top - boxes[from].top;
    if (!calm()) {
      const fall = row.animate([{ transform: row.style.transform }, { transform: `translateY(${goal}px)` }], {
        duration: 160,
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      });
      row.style.transform = `translateY(${goal}px)`;
      await fall.finished.catch(() => {});
    }
    // Without this the rows would slide back from where they already are.
    list.dataset.settling = "";
    for (const other of all) other.style.transform = "";
    delete row.dataset.dragged;
    delete list.dataset.dragging;
    if (to === from) onDrop(null);
    else onDrop(row, all[to > from ? to + 1 : to] ?? null);
    void list.offsetHeight;
    delete list.dataset.settling;
  }

  const move = (event) => {
    if (event.pointerId !== drag?.pointer) return;
    drag.y = event.clientY;
    if (drag.on) return;
    const far = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > START_PX;
    if (!far) return;
    // A finger that moves before the press is over wants to scroll.
    if (drag.touch) void finish(false);
    else begin();
  };
  const up = (event) => {
    if (event.pointerId !== drag?.pointer) return;
    if (drag.on) {
      drag.y = event.clientY;
      place();
      // The click that follows is not a click on the task.
      const swallow = (click) => {
        click.stopPropagation();
        click.preventDefault();
      };
      addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", swallow, { capture: true }), 50);
    }
    void finish(true);
  };
  const cancel = (event) => {
    if (event.pointerId === drag?.pointer) void finish(false);
  };
  const escape = (event) => {
    if (event.key !== "Escape" || !drag?.on) return;
    event.preventDefault();
    event.stopPropagation();
    void finish(false);
  };
  const holdPage = (event) => {
    if (drag?.on) event.preventDefault();
  };

  const LISTENERS = [
    ["pointermove", move, {}],
    ["pointerup", up, {}],
    ["pointercancel", cancel, {}],
    ["keydown", escape, { capture: true }],
    ["touchmove", holdPage, { passive: false }],
  ];
  function stopListening() {
    for (const [type, listener, options] of LISTENERS) removeEventListener(type, listener, options);
  }

  list.addEventListener("pointerdown", (event) => {
    const row = event.target.closest("[data-row]");
    if (drag || !row || event.button !== 0 || event.target.closest("textarea, [data-still]")) return;
    const { clientX: startX, clientY: startY, pointerId: pointer } = event;
    const touch = event.pointerType !== "mouse";
    drag = { row, pointer, touch, startX, startY, y: startY, on: false };
    if (touch) drag.press = setTimeout(begin, PRESS_MS);
    for (const [type, listener, options] of LISTENERS) addEventListener(type, listener, options);
  });

  return { stop: () => void finish(false) };
}
