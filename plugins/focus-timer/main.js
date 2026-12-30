const ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>`;
const DOTS = 60;

export default function focusTimer(app) {
  // { kind: "work" | "rest", ends: a time, or left: seconds while it is paused }
  let state = { kind: "work", left: app.settings.work * 60 };
  const length = () => app.settings[state.kind] * 60;
  const left = () =>
    state.ends ? Math.max(0, Math.round((state.ends - Date.now()) / 1000)) : state.left;
  const draws = new Set();
  const change = (next) => {
    state = next;
    void app.storage.set("timer", state);
    for (const draw of draws) draw();
  };
  void app.storage.get("timer").then((saved) => saved && change(saved));

  app.every(1000, () => {
    if (state.ends && left() === 0) {
      const kind = state.kind === "work" ? "rest" : "work";
      app.toast({
        title: kind === "rest" ? "Time for a break" : "Back to work",
        text: `${app.settings[kind]} minutes`,
        kind: "success",
      });
      change({ kind, ends: Date.now() + app.settings[kind] * 60_000 });
    }
    for (const draw of draws) draw();
  });

  app.panel({
    id: "timer",
    title: "Focus timer",
    icon: ICON,
    render(element) {
      const root = document.createElement("div");
      root.className = "focus-timer";
      const ring = document.createElement("div");
      ring.className = "focus-timer-ring";
      for (let index = 0; index < DOTS; index++) {
        const dot = document.createElement("i");
        dot.style.setProperty("--at", `${(index * 360) / DOTS}deg`);
        ring.append(dot);
      }
      const time = document.createElement("strong");
      const what = document.createElement("span");
      ring.append(time, what);
      const button = document.createElement("button");
      button.addEventListener("click", () =>
        change(
          state.ends
            ? { kind: state.kind, left: left() }
            : { kind: state.kind, ends: Date.now() + left() * 1000 },
        ),
      );
      root.append(ring, button);
      element.append(root);
      const draw = () => {
        const seconds = left();
        time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
        what.textContent = state.kind === "work" ? "Focus" : "Break";
        button.textContent = state.ends ? "Pause" : "Start";
        const lit = Math.ceil((seconds / length()) * DOTS);
        ring.querySelectorAll("i").forEach((dot, index) => (dot.dataset.on = index < lit));
      };
      draws.add(draw);
      draw();
      return () => draws.delete(draw);
    },
  });
}
