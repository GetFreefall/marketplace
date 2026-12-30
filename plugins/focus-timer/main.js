// A timer beside the chats: a round of work, then a break.
// Shows how to use: a tab, a command, settings, storage, a clock that rests, and a short message.
//
// We save WHEN a round ends, not how much is left. Every window and the phone work out the rest from
// the time, so they always agree, and it stays right when Freefall was closed in between.

const ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>`;
const DOTS = 60;

const clock = (seconds) => {
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};
const minutes = (count) => `${count} ${count === 1 ? "minute" : "minutes"}`;

export default function focusTimer(app) {
  const { settings } = app;
  /** How long a round is, in seconds. */
  const lengths = { work: settings.work * 60, rest: settings.rest * 60 };

  // What we save. `kind` is "work" or "rest", and `full` is how long the round was when it began.
  //   { kind }              ready to start
  //   { kind, full, ends }  counts, until the time `ends`
  //   { kind, full, left }  paused, with so many seconds left
  let saved = { kind: "work" };

  /** What the timer says now. After the work comes the break, and after the break it waits for you. */
  function now() {
    const { kind, ends } = saved;
    if (!ends) {
      const left = saved.left ?? lengths[kind];
      return { kind, runs: false, left, full: saved.full ?? Math.max(left, lengths[kind]) };
    }
    const left = (ends - Date.now()) / 1000; // Below zero: so long ago it ended.
    if (left > 0) return { kind, runs: true, left, full: saved.full ?? Math.max(left, lengths[kind]) };
    const breakLeft = left + lengths.rest;
    if (kind === "work" && breakLeft > 0) {
      return { kind: "rest", runs: true, left: breakLeft, full: lengths.rest };
    }
    return { kind: "work", runs: false, left: lengths.work, full: lengths.work };
  }

  /** The open tabs, each as a function that draws it again. */
  const open = new Set();
  let seen = now();
  function use(next) {
    saved = next;
    seen = now();
    for (const draw of open) draw();
  }

  let writing = Promise.resolve();
  function change(next) {
    use(next);
    // One after another, so a quick Start and Pause cannot arrive in the wrong order.
    writing = writing
      .then(() => app.storage.set("timer", saved))
      .catch(() => app.toast({ title: "Your other devices do not see this", text: "The timer could not be saved.", kind: "error" }));
  }

  /** Another window or the phone may have pressed a button. */
  async function read() {
    await writing;
    const before = saved;
    const found = await app.storage.get("timer").catch(() => null); // No connection: ours still counts.
    // A button pressed here while we were asking is newer than the answer.
    if (saved !== before || !(found?.kind in lengths)) return;
    if (JSON.stringify(found) !== JSON.stringify(saved)) use(found);
  }

  const start = (kind, left, full) => change({ kind, full, ends: Math.round(Date.now() + left * 1000) });
  const press = () => {
    const { kind, runs, left, full } = now();
    if (runs) change({ kind, full, left });
    else start(kind, left, full);
  };
  const skip = () => {
    const next = now().kind === "work" ? "rest" : "work";
    start(next, lengths[next], lengths[next]);
  };

  /** Says it once when a round is over, also when the tab is closed. */
  async function sayWhenOver() {
    const before = seen;
    seen = now();
    if (!before.runs || (seen.runs && seen.kind === before.kind)) return;
    const { ends } = saved;
    await read();
    if (saved.ends !== ends) return; // It was paused or skipped somewhere else.
    if (seen.kind === "rest") app.toast({ title: "Time for a break", text: `${minutes(settings.rest)}, and it counts already.`, kind: "success" });
    else app.toast({ title: "The break is over", text: "Start the timer when you are ready.", kind: "success" });
  }

  let ticks = 0;
  // `app.every` rests while the window is hidden. With the tab closed this only compares a few numbers.
  app.every(500, () => {
    void sayWhenOver();
    if (open.size === 0) return;
    for (const draw of open) draw();
    if (++ticks % 10 === 0) void read(); // Every five seconds.
  });
  void read();

  app.command({
    id: "press",
    title: "Start or pause the focus timer",
    search: ["pomodoro", "break", "clock"],
    async run() {
      await read();
      press();
      const { kind, runs, left } = now();
      const what = kind === "work" ? "Focus" : "Break";
      app.toast({ title: `${what} ${runs ? "started" : "paused"}`, text: `${clock(left)} left` });
    },
  });

  app.panel({
    id: "timer",
    title: "Focus timer",
    icon: ICON,
    render(element) {
      element.innerHTML = `
        <div class="focus-timer">
          <div class="focus-timer-ring" role="timer">
            <div class="focus-timer-dots" aria-hidden="true">${"<i></i>".repeat(DOTS)}</div>
            <strong></strong>
            <span></span>
          </div>
          <button class="focus-timer-main" type="button"></button>
          <div class="focus-timer-more">
            <button type="button">Reset</button>
            <button type="button"></button>
          </div>
        </div>`;
      const root = element.firstElementChild;
      const [time, what] = root.querySelectorAll("strong, span");
      const [main, reset, next] = root.querySelectorAll("button");
      const dots = [...root.querySelectorAll("i")];
      dots.forEach((dot, index) => dot.style.setProperty("--at", `${(index * 360) / DOTS}deg`));

      main.addEventListener("click", press);
      reset.addEventListener("click", () => change({ kind: "work" }));
      next.addEventListener("click", skip);

      const draw = () => {
        const { kind, runs, left, full } = now();
        root.dataset.kind = kind;
        time.textContent = clock(left);
        what.textContent = kind === "work" ? "Focus" : "Break";
        main.textContent = runs ? "Pause" : left < full ? "Continue" : "Start";
        next.textContent = kind === "work" ? "Skip to break" : "Skip break";
        const lit = Math.ceil((left / full) * DOTS);
        dots.forEach((dot, index) => dot.toggleAttribute("data-on", index < lit));
      };
      open.add(draw);
      draw();
      void read();
      // What `render` returns runs when the tab closes.
      return () => open.delete(draw);
    },
  });
}
