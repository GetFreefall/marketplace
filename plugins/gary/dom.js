// Small helpers to draw with. Text always goes in as text, never as HTML.
export function make(tag, options = {}, ...children) {
  const { on = {}, icon, ...rest } = options;
  const element = document.createElement(tag);
  if (tag === "button") element.type = "button";
  if (icon) element.innerHTML = icon;
  for (const [name, value] of Object.entries(rest)) {
    if (name === "className" || name === "textContent") element[name] = value;
    else if (value !== undefined && value !== null) element.setAttribute(name, value);
  }
  for (const [type, listener] of Object.entries(on)) element.addEventListener(type, listener);
  element.append(...children);
  return element;
}

const svg = (body) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const icons = {
  cookie: svg(`<path d="M12 3a9 9 0 1 0 9 9 4 4 0 0 1-5-4 4 4 0 0 1-4-5Z"/><path d="M8.5 10h.01M9 15.5h.01M14.5 15h.01" stroke-width="3"/>`),
  hat: svg(`<path d="M3 18h18M7 18V7a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v11M7 14h10"/>`),
  moon: svg(`<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"/>`),
  home: svg(`<path d="m4 11 8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5"/>`),
};

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A few small things that fly off and clean up after themselves. */
export function burst(x, y, { count = 12, className = "gary-bit", colors = [], up = 90, wide = 70 } = {}) {
  if (calm() || document.visibilityState !== "visible") return;
  for (let index = 0; index < count; index++) {
    const bit = make("i", { className, "aria-hidden": "true" });
    bit.style.left = `${x}px`;
    bit.style.top = `${y}px`;
    if (colors.length > 0) bit.style.background = colors[index % colors.length];
    document.body.append(bit);
    const along = (Math.random() * 2 - 1) * wide;
    const high = up * (0.5 + Math.random() * 0.7);
    bit
      .animate(
        [
          { transform: "translate(0, 0) scale(0.6)", opacity: 1, easing: "cubic-bezier(0.1, 0.7, 0.4, 1)" },
          { transform: `translate(${along * 0.7}px, ${-high}px) scale(1)`, opacity: 1, offset: 0.45, easing: "ease-in" },
          { transform: `translate(${along}px, ${high * 0.3}px) scale(0.9)`, opacity: 0 },
        ],
        { duration: 700 + Math.random() * 500, fill: "both" },
      )
      .finished.catch(() => {})
      .then(() => bit.remove());
  }
}
