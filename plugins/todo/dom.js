// Small helpers to draw with. Text always goes in as text, never as HTML.

export function make(tag, options = {}, ...children) {
  const { on = {}, icon, ...rest } = options;
  const element = document.createElement(tag);
  if (tag === "button") element.type = "button";
  if (icon) element.innerHTML = icon;
  for (const [name, value] of Object.entries(rest)) {
    if (name === "className" || name === "textContent" || name === "value") element[name] = value;
    else if (value !== undefined && value !== null) element.setAttribute(name, value);
  }
  for (const [type, listener] of Object.entries(on)) element.addEventListener(type, listener);
  element.append(...children);
  return element;
}

const svg = (body, width = 2) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const icons = {
  tick: svg(`<path pathLength="1" d="m6.5 12.5 3.6 3.6 7.4-8"/>`, 3),
  plus: svg(`<path d="M12 5v14M5 12h14"/>`),
  chat: svg(`<path d="M20 5v6a4 4 0 0 1-4 4H5M9 11l-4 4 4 4"/>`),
  cross: svg(`<path d="M6 6l12 12M18 6 6 18"/>`),
  minus: svg(`<path d="M5 12h14"/>`),
  float: svg(`<path d="M11 19H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2"/><rect x="13" y="13" width="8" height="6" rx="2"/>`),
  updown: svg(`<path d="m8 10 4-4 4 4M8 14l4 4 4-4"/>`),
  chevron: svg(`<path d="m9 6 6 6-6 6"/>`),
};

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A round box to tick, that draws its tick. */
export const makeTick = (onClick) =>
  make("button", { className: "todo-tick", role: "checkbox", icon: icons.tick, on: { click: onClick } });

export function setTick(button, done, label) {
  button.setAttribute("aria-checked", String(done));
  button.setAttribute("aria-label", label);
}

export const isToday = (time) => new Date(time).toDateString() === new Date().toDateString();
/** How much of today is done, as a ring that closes. */
export function makeRing() {
  const element = make("span", {
    className: "todo-ring",
    "aria-hidden": "true",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><circle class="todo-ring-part" cx="12" cy="12" r="9.5" pathLength="100" transform="rotate(-90 12 12)"/><path pathLength="1" stroke-width="2.5" stroke-linejoin="round" d="m8 12.4 2.7 2.7 5-5.6"/></svg>`,
  });
  return {
    element,
    show(tasks) {
      const left = tasks.filter((task) => !task.done).length;
      const finished = tasks.filter((task) => task.done && isToday(task.done)).length;
      const part = finished === 0 ? 0 : (finished / (left + finished)) * 100;
      element.style.setProperty("--todo-part", String(part));
      element.toggleAttribute("data-some", finished > 0);
      element.toggleAttribute("data-full", finished > 0 && left === 0);
    },
  };
}

const COLORS = ["--primary", "--success", "--foreground", "--muted-foreground"];
/** Bits of paper from the middle of `from`, in the colors of the theme. They clean up after themselves. */
export function confetti(from) {
  if (calm() || document.visibilityState !== "visible") return;
  const start = from.getBoundingClientRect();
  const sky = make("div", { className: "todo-sky", "aria-hidden": "true" });
  document.body.append(sky);
  const flights = Array.from({ length: 44 }, (_, index) => {
    const bit = make("i");
    bit.style.left = `${start.left + start.width / 2}px`;
    bit.style.top = `${start.top + start.height / 2}px`;
    bit.style.background = `var(${COLORS[index % COLORS.length]})`;
    sky.append(bit);
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 130;
    const x = Math.cos(angle) * speed;
    const y = Math.sin(angle) * speed - 60;
    const turn = Math.random() * 720 - 360;
    return bit.animate(
      [
        { transform: "translate(0, 0) scale(0.4)", opacity: 1, easing: "cubic-bezier(0.1, 0.8, 0.4, 1)" },
        { transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`, opacity: 1, offset: 0.4, easing: "ease-in" },
        { transform: `translate(${x * 1.25}px, ${y + 190}px) rotate(${turn * 2}deg)`, opacity: 0 },
      ],
      { duration: 1_300 + Math.random() * 600, fill: "both" },
    ).finished;
  });
  void Promise.allSettled(flights).then(() => sky.remove());
}
