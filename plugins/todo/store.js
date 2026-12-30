// The one list behind every panel and every checklist in a chat.
import { MOST_LETTERS } from "./text.js";

const KEY = "tasks";
/** Finished tasks that stay. The oldest go first. */
const MOST_DONE = 200;
const AGAIN_MS = 3_000;

/** One window at a time reads the list and writes it back, or the last one wins and a task is lost. */
const alone = (run) => (navigator.locks ? navigator.locks.request("freefall-todo", run) : run());

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const newTask = (text, thread, done = false) => ({
  id: newId(),
  text: text.slice(0, MOST_LETTERS),
  done: done ? Date.now() : null,
  made: Date.now(),
  thread,
});

// Every change is a function from the list to the next list. It runs once on what is on the screen,
// and once more on what is saved by then, so two windows do not undo each other's work.
export const changes = {
  add: (tasks, onTop) => (list) => {
    const fresh = tasks.filter(({ id }) => !list.some((task) => task.id === id));
    return onTop ? [...fresh, ...list] : [...list, ...fresh];
  },
  edit: (id, values) => (list) =>
    list.map((task) => (task.id === id ? { ...task, ...values } : task)),
  tick: (ids, done, at = done ? Date.now() : null) => (list) => {
    const next = list.map((task) => (ids.includes(task.id) ? { ...task, done: at } : task));
    const old = next
      .filter((task) => task.done)
      .sort((a, b) => b.done - a.done)
      .slice(MOST_DONE);
    return old.length === 0 ? next : next.filter((task) => !old.includes(task));
  },
  remove: (ids) => (list) => list.filter(({ id }) => !ids.includes(id)),
  /** Puts a task in front of another one, or at the end without one. */
  move: (id, before) => (list) => {
    const task = list.find((entry) => entry.id === id);
    if (!task || id === before) return list;
    const rest = list.filter((entry) => entry !== task);
    const at = rest.findIndex((entry) => entry.id === before);
    return at < 0 ? [...rest, task] : rest.toSpliced(at, 0, task);
  },
  /** Back to where they were: each one after the task it used to follow. */
  restore: (gone, was) => (list) => {
    let next = list;
    for (const task of gone) {
      if (next.some(({ id }) => id === task.id)) continue;
      const earlier = was.slice(0, was.findIndex(({ id }) => id === task.id)).toReversed();
      const after = earlier.find(({ id }) => next.some((entry) => entry.id === id));
      const at = after ? next.findIndex(({ id }) => id === after.id) + 1 : 0;
      next = next.toSpliced(at, 0, task);
    }
    return next;
  },
};

export function makeStore(app) {
  const listeners = new Set();
  /** Null until it is read for the first time. */
  let tasks = null;
  let waiting = [];
  let working = null;
  let problem = false;
  let again;
  let stopped = false;
  let day = new Date().toDateString();

  const tell = () => {
    for (const listener of [...listeners]) listener();
  };
  const read = async () => {
    const saved = await app.storage.get(KEY);
    return Array.isArray(saved) ? saved : [];
  };
  const apply = (list, steps) => steps.reduce((result, step) => step(result), list);

  async function work() {
    try {
      do {
        const steps = [...waiting];
        const saved = apply(await read(), steps);
        if (steps.length > 0) await app.storage.set(KEY, saved);
        waiting = waiting.slice(steps.length);
        const next = apply(saved, waiting);
        const today = new Date().toDateString();
        const news = problem || day !== today || JSON.stringify(next) !== JSON.stringify(tasks);
        problem = false;
        day = today;
        tasks = next;
        if (news) tell();
      } while (waiting.length > 0);
    } catch (error) {
      if (!problem) console.warn("To-do: could not reach the saved list", error);
      problem = true;
      clearTimeout(again);
      if (!stopped) again = setTimeout(sync, AGAIN_MS);
      tell();
    }
  }
  function sync() {
    working ??= alone(work).finally(() => {
      working = null;
      // Something changed between the last look and now.
      if (waiting.length > 0 && !problem) sync();
    });
    return working;
  }

  return {
    get tasks() {
      return tasks ?? [];
    },
    get ready() {
      return tasks !== null;
    },
    /** The saved list cannot be reached. Changes wait until it can. */
    get problem() {
      return problem;
    },
    change(step) {
      waiting.push(step);
      tasks = step(tasks ?? []);
      tell();
      void sync();
    },
    /** Calls back with every change, and reads the list for whoever comes first. */
    follow(listener) {
      listeners.add(listener);
      void sync();
      return () => void listeners.delete(listener);
    },
    look() {
      if (listeners.size > 0) void sync();
    },
    stop() {
      stopped = true;
      clearTimeout(again);
      listeners.clear();
    },
  };
}
