// Gary: where Gary is, what Gary does next, and how that looks.
import { burst, calm, icons, make } from "./dom.js";
import { watchChats } from "./chats.js";
import { DOT, HIGH, makePainter, WIDE } from "./paint.js";
import { pick } from "./words.js";

const GRAVITY = 2_600;
const BOUNCE = 0.42;
const WALK = 62;
const RUN = 150;
const MOST_SPEED = 2_300;
const DRAG_PX = 4;
/** Half of the body on the screen: how near Gary gets to an edge. */
const HALF = 22;
const LOOK_MS = 500;
const SLEEPY_MS = 120_000;
const TYPE_MS = 130;
const FULL = 5;
/** Half of the sign with the time above the message box. */
const SIGN = 110;

const between = (low, high) => low + Math.random() * (high - low);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function makePet({ app, name, memory, nextHat, goHome, isNew }) {
  const { settings } = app;
  const canvas = make("canvas", { className: "gary-picture", "aria-hidden": "true" });
  const painter = makePainter(canvas, settings);
  const body = make("button", { className: "gary-body", "aria-label": `${name}, your pet`, "aria-haspopup": "true" }, canvas);
  const bubble = make("div", { className: "gary-bubble", hidden: "" });
  const tools = make("div", { className: "gary-tools", role: "toolbar", "aria-label": name, hidden: "" });
  const root = make("div", { className: "gary" }, body, bubble, tools);
  // Said by a screen reader only when it matters: a question, never small talk.
  const news = make("span", { className: "gary-news", role: "status" });
  root.append(news);

  const at = { x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, ground: false, place: "floor", face: 1 };
  let mode = "rest";
  let hat = memory.now.hat;
  let look = {};
  let target = null;
  let speed = WALK;
  let arrived = null;
  let timer;
  let frame = 0;
  let before = 0;
  let steps = 0;
  let held = null;
  let hardest = 0;
  let cookie = null;
  let eaten = 0;
  let lastSeen = performance.now();
  let mouse = null;
  let stopped = false;
  const still = calm();

  // ---- Drawing

  const draw = (next = look) => {
    look = next;
    const eyesOnMouse = (mode === "rest" || mode === "ask") && mouse ? mouse : {};
    painter.draw({ ...look, ...(look.eyes && look.eyes !== "open" && look.eyes !== "wide" ? {} : eyesOnMouse), hat });
  };
  const stand = () => {
    root.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`;
    canvas.style.rotate = at.turn ? `${at.turn.toFixed(1)}deg` : "";
  };
  /** Flat for a moment, as soft things are when they land. */
  const squash = (how = 1) => {
    if (still) return;
    canvas.animate(
      [
        { transform: `scale(${1 + 0.28 * how}, ${1 - 0.3 * how})`, easing: "ease-out" },
        { transform: `scale(${1 - 0.1 * how}, ${1 + 0.12 * how})`, easing: "ease-in-out", offset: 0.45 },
        { transform: "scale(1, 1)" },
      ],
      { duration: 340 },
    );
  };

  // ---- The world: the top of the message box, and the bottom of the window

  let box = null;
  const sizes = new ResizeObserver(() => settle());
  function floorOf(place) {
    if (place === "box" && box) return { left: box.left, right: box.right, top: box.top };
    return { left: 0, right: innerWidth, top: innerHeight - 4 };
  }
  let watched = null;
  function findBox() {
    const all = document.querySelectorAll("[data-chat-composer-main-surface]");
    const surface = [...all].find((entry) => entry.getBoundingClientRect().width > 160) ?? null;
    if (surface !== watched) {
      sizes.disconnect();
      if (surface) sizes.observe(surface);
      watched = surface;
    }
    box = surface?.getBoundingClientRect() ?? null;
  }
  /** The message box can move away or grow: stand on it again, or fall. */
  function settle() {
    if (stopped || held) return;
    const was = at.place;
    findBox();
    if (!at.ground) return;
    if (was === "box" && !box) return fall();
    const floor = floorOf(at.place);
    if (cookie) putCookie(floor);
    const inside = clamp(at.x, floor.left + HALF, floor.right - HALF);
    if (Math.abs(inside - at.x) > 1) at.x = inside;
    if (floor.top < at.y - 0.5) {
      at.y = floor.top;
      if (mode === "rest") squash(0.5);
    } else if (floor.top > at.y + 0.5) {
      if (floor.top - at.y < 3 || still) at.y = floor.top;
      else return fall();
    }
    stand();
  }
  function fall() {
    at.ground = false;
    at.place = "floor";
    setMode("air");
    draw({ eyes: "wide", dangle: true, hands: [6, 6] });
    move();
  }

  // ---- Moving. The clock only runs while there is something to move.

  function move() {
    if (frame || stopped) return;
    before = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    const passed = Math.min(0.032, (now - before) / 1_000);
    before = now;
    const goOn = held ? swing(passed) : at.ground ? walk(passed) : fly(passed);
    stand();
    if (goOn && !stopped) frame = requestAnimationFrame(tick);
  }

  function walk(passed) {
    if (target === null) return false;
    const way = Math.sign(target - at.x);
    at.x += way * Math.min(speed * passed, Math.abs(target - at.x));
    steps += (speed * passed) / 9;
    draw({ lookX: way, step: Math.floor(steps) % 4, hands: [Math.floor(steps) % 4 < 2 ? 1 : 0, Math.floor(steps) % 4 < 2 ? 0 : 1] });
    if (Math.abs(target - at.x) > 0.5) return true;
    target = null;
    const then = arrived ?? rest;
    arrived = null;
    then();
    return target !== null || !at.ground;
  }

  function fly(passed) {
    at.vy += GRAVITY * passed;
    const from = at.y;
    at.x += at.vx * passed;
    at.y += at.vy * passed;
    at.turn += at.spin * passed;
    if (at.x < HALF || at.x > innerWidth - HALF) {
      at.x = clamp(at.x, HALF, innerWidth - HALF);
      hardest = Math.max(hardest, Math.abs(at.vx));
      at.vx *= -0.6;
      at.spin *= -0.7;
    }
    if (at.y < 60 && at.vy < 0) at.vy *= -0.3;
    for (const place of ["box", "floor"]) {
      if (place === "box" && !box) continue;
      const floor = floorOf(place);
      const over = at.x > floor.left + 8 && at.x < floor.right - 8;
      if (at.vy > 0 && over && at.y >= floor.top && (from <= floor.top + 1 || place === "floor")) {
        return land(floor.top, place);
      }
    }
    return true;
  }
  function land(top, place) {
    at.y = top;
    hardest = Math.max(hardest, at.vy);
    if (at.vy > 420) {
      squash(Math.min(1, at.vy / 1_400));
      at.vy *= -BOUNCE;
      at.vx *= 0.7;
      at.spin = at.vx * 0.6;
      return true;
    }
    Object.assign(at, { vx: 0, vy: 0, spin: 0, turn: 0, ground: true, place });
    const hard = hardest;
    hardest = 0;
    squash(0.6);
    const then = arrived;
    arrived = null;
    if (hard > 1_500) dizzy();
    else if (then) then();
    else rest();
    return target !== null || !at.ground;
  }
  /** Jumps so that Gary comes down at x, on that place. */
  function jumpTo(x, place, then = null, extra = 46) {
    const top = floorOf(place).top;
    const high = Math.max(0, at.y - top) + extra;
    const up = Math.sqrt(2 * GRAVITY * high);
    const time = up / GRAVITY + Math.sqrt((2 * Math.max(4, high - (at.y - top))) / GRAVITY);
    Object.assign(at, { vx: (x - at.x) / time, vy: -up, spin: 0, turn: 0, ground: false });
    arrived = then;
    hardest = -Infinity;
    setMode("air");
    draw({ eyes: "open", lookX: Math.sign(Math.round((x - at.x) / 20)), dangle: true, hands: [7, 7] });
    move();
  }
  function goTo(x, fast = false, then = null) {
    const floor = floorOf(at.place);
    target = clamp(x, floor.left + HALF, floor.right - HALF);
    speed = fast ? RUN : WALK;
    arrived = then;
    setMode("walk");
    move();
  }

  // ---- What to do next

  function setMode(next) {
    mode = next;
    clearTimeout(timer);
    if (next !== "walk" && next !== "air") target = arrived = null;
    root.dataset.mode = next;
  }
  const later = (ms, run) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (stopped) return;
      // Nobody looks: nothing happens, and it goes on when somebody is back.
      if (document.visibilityState !== "visible") return later(1_000, run);
      run();
    }, ms);
  };
  const blink = (then) => {
    draw({ ...look, eyes: "blink" });
    later(130, () => {
      draw({ ...look, eyes: "open" });
      then();
    });
  };

  const chats = watchChats({
    finished: () => settings.agents && free() && cheer(),
    failed: () => settings.agents && free() && faint(),
  });
  const free = () => !held && at.ground && mode !== "eat" && mode !== "dizzy" && !cookie;
  const wish = () => (!settings.agents ? "rest" : chats.asking ? "ask" : chats.working > 0 ? "work" : "rest");

  function rest() {
    if (!tools.hidden) return wait();
    if (cookie) return fetchCookie();
    if (at.place === "floor" && box && settings.walks && !still) return climb();
    const now = wish();
    if (now === "ask") return ask();
    if (now === "work") return work();
    setMode("rest");
    draw({});
    later(between(1_400, 4_200), () =>
      blink(() => {
        if (wish() !== "rest" || cookie) return rest();
        if (performance.now() - lastSeen > SLEEPY_MS) return sleep();
        const chance = Math.random();
        if (still || !settings.walks || chance < 0.45) return rest();
        if (chance < 0.55) return jumpTo(at.x, at.place, null, 26);
        const floor = floorOf(at.place);
        goTo(between(floor.left + HALF, floor.right - HALF));
      }),
    );
  }
  function wait() {
    setMode("rest");
    draw({ eyes: "open" });
    later(600, rest);
  }
  /** Fell off the message box: walks to it, and jumps back on. */
  function climb() {
    const edge = clamp(at.x, box.left + 40, box.right - 40);
    const near = at.x < box.left ? box.left - 10 : at.x > box.right ? box.right + 10 : at.x;
    goTo(near, true, () => {
      findBox();
      if (!box) return rest();
      jumpTo(clamp(edge, box.left + 40, box.right - 40), "box", null, 40);
    });
  }
  function work() {
    // In the middle stands how long the agent has been busy.
    const middle = box && at.place === "box" ? (box.left + box.right) / 2 : null;
    if (middle !== null && Math.abs(at.x - middle) < SIGN && box.right - box.left > 4 * SIGN && !still) {
      return goTo(middle + (at.x < middle ? -1 : 1) * (SIGN + 12), true, work);
    }
    setMode("work");
    const start = performance.now();
    const type = () => {
      if (wish() !== "work" || cookie) return rest();
      const now = performance.now() - start;
      const blinks = now % 3_700 < 140;
      draw({
        laptop: true,
        eyes: blinks ? "blink" : "open",
        lookX: [-1, 0, 1, 0][Math.floor(now / 700) % 4],
        lookY: 1,
        light: still ? null : (now % 3_200) / 3_200,
        hands: still ? [0, 0] : Math.random() < 0.5 ? [1, 0] : [0, 1],
      });
      later(still ? 2_000 : TYPE_MS, type);
    };
    type();
  }
  function ask() {
    setMode("ask");
    const face = chats.asking;
    if (chats.isNews(face)) {
      say(pick("asking"), {
        ms: 9_000,
        loud: true,
        action: ["Show me", () => chats.open(face)],
      });
    }
    root.dataset.sign = "!";
    let round = 0;
    const beat = () => {
      if (wish() !== "ask" || cookie) {
        delete root.dataset.sign;
        return rest();
      }
      const up = round < 6 && !still;
      draw({ eyes: "wide", hands: up && round % 2 === 0 ? [7, 7] : [0, 0] });
      if (up && round % 2 === 0) hop();
      round++;
      later(up ? 420 : 1_200, beat);
    };
    beat();
  }
  const hop = (high = 12) =>
    canvas.animate(
      [
        { transform: "translateY(0)", easing: "cubic-bezier(0.2, 0.7, 0.5, 1)" },
        { transform: `translateY(-${high}px)`, easing: "cubic-bezier(0.5, 0, 0.8, 0.4)" },
        { transform: "translateY(0)" },
      ],
      { duration: 300 },
    );

  function cheer() {
    setMode("cheer");
    delete root.dataset.sign;
    draw({ eyes: "happy", hands: [8, 8] });
    if (!still) {
      hop(26);
      burst(at.x, at.y - 46, { count: 16, colors: [settings.color, "#ffc93a", "#f562a8", "#9264ff"] });
    }
    say(pick("done"));
    later(360, () => {
      if (!still) hop(16);
      later(1_300, rest);
    });
  }
  function faint() {
    setMode("dizzy");
    draw({ eyes: "cross", hands: [0, 0] });
    if (!still) {
      canvas.animate(
        [
          { rotate: "0deg", translate: "0 0" },
          { rotate: "86deg", translate: "-18px -19px", offset: 0.12, easing: "ease-out" },
          { rotate: "86deg", translate: "-18px -19px", offset: 0.9 },
          { rotate: "0deg", translate: "0 0" },
        ],
        { duration: 2_600 },
      );
    }
    say(pick("failed"));
    later(2_650, rest);
  }
  function dizzy() {
    setMode("dizzy");
    draw({ eyes: "cross", hands: [1, 1] });
    if (!still) canvas.animate([{ rotate: "-7deg" }, { rotate: "7deg" }, { rotate: "-7deg" }], { duration: 620, iterations: 2, easing: "ease-in-out" });
    say(pick("dizzy"));
    later(1_500, rest);
  }
  function sleep() {
    setMode("sleep");
    draw({ eyes: "asleep" });
    const snore = () => {
      if (wish() !== "rest" || cookie) return rest();
      later(1_500, snore);
    };
    snore();
  }

  // ---- Cookies

  function dropCookie() {
    lastSeen = performance.now();
    if (cookie || held) return;
    if (eaten >= FULL) {
      say(pick("full"));
      later(1_200, () => {
        eaten = 0;
        sleep();
      });
      return;
    }
    findBox();
    if (at.ground && at.place === "box" && !box) at.place = "floor";
    const floor = floorOf(at.place);
    const side = at.x - floor.left > floor.right - at.x ? -1 : 1;
    const x = clamp(at.x + side * between(70, 190), floor.left + 16, floor.right - 16);
    const element = make("i", { className: "gary-cookie", "aria-hidden": "true" });
    cookie = { element, x, bites: 0 };
    putCookie(floor);
    document.body.append(element);
    const falls = still
      ? Promise.resolve()
      : element.animate(
          [
            { translate: "0 -170px", rotate: "-200deg", easing: "cubic-bezier(0.5, 0, 0.9, 0.5)" },
            { translate: "0 0", rotate: "0deg", offset: 0.6, easing: "cubic-bezier(0.2, 0.7, 0.5, 1)" },
            { translate: "0 -22px", rotate: "40deg", offset: 0.78, easing: "cubic-bezier(0.5, 0, 0.9, 0.5)" },
            { translate: "0 0", rotate: "0deg" },
          ],
          { duration: 620 },
        ).finished;
    if (at.ground && !held) {
      setMode("rest");
      draw({ eyes: "wide", lookX: side });
    }
    falls.catch(() => {}).then(() => !stopped && at.ground && !held && mode !== "eat" && fetchCookie());
  }
  /** Where Gary goes, the cookie goes: it never lies on a message box that has moved. */
  function putCookie(floor) {
    cookie.x = clamp(cookie.x, floor.left + 16, floor.right - 16);
    cookie.element.style.transform = `translate3d(${cookie.x}px, ${floor.top}px, 0)`;
  }
  function fetchCookie() {
    putCookie(floorOf(at.place));
    const stop = cookie.x - Math.sign(cookie.x - at.x || 1) * 20;
    if (still) {
      at.x = stop;
      stand();
      return eat();
    }
    goTo(stop, true, eat);
  }
  function eat() {
    if (!cookie) return rest();
    setMode("eat");
    const way = Math.sign(cookie.x - at.x) || 1;
    const bite = () => {
      cookie.bites++;
      cookie.element.dataset.bites = String(cookie.bites);
      draw({ eyes: cookie.bites % 2 ? "blink" : "open", lookX: way, lookY: 1, hands: [way < 0 ? 2 : 0, way > 0 ? 2 : 0] });
      squash(0.35);
      burst(cookie.x, at.y - 8, { count: 4, className: "gary-bit gary-crumb", up: 20, wide: 22 });
      if (cookie.bites < 4) return later(260, bite);
      cookie.element.remove();
      cookie = null;
      eaten++;
      void memory.change((saved) => ({ cookies: saved.cookies + 1 }));
      draw({ eyes: "happy", hands: [4, 4] });
      if (!still) hop();
      say(pick("cookie"));
      later(1_200, rest);
    };
    bite();
  }

  // ---- Talking, and the small bar above Gary's head

  let quiet;
  function say(text, { ms = 3_200, loud = false, action = null } = {}) {
    if (!settings.talks && !loud) return;
    if (!tools.hidden && !loud) return;
    hideTools();
    bubble.replaceChildren(make("span", { textContent: text }));
    if (loud) news.textContent = text;
    if (action) {
      const [title, run] = action;
      bubble.append(make("button", { textContent: title, on: { click: () => (shutUp(), run()) } }));
    }
    bubble.hidden = false;
    keepInside(bubble);
    if (!still) bubble.animate([{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }], { duration: 220, easing: "cubic-bezier(0.3, 1.4, 0.4, 1)" });
    clearTimeout(quiet);
    quiet = setTimeout(shutUp, ms);
  }
  function shutUp() {
    bubble.hidden = true;
    news.textContent = "";
  }
  /** Near an edge, what hangs above Gary moves over a little. */
  function keepInside(element) {
    element.style.setProperty("--gary-over", "0px");
    const { left, right } = element.getBoundingClientRect();
    const over = left < 8 ? 8 - left : right > innerWidth - 8 ? innerWidth - 8 - right : 0;
    element.style.setProperty("--gary-over", `${over}px`);
  }

  const tool = (icon, title, run) =>
    make("button", { icon, title, "aria-label": title, on: { click: run } });
  const facts = make("span", { className: "gary-facts" });
  tools.append(
    tool(icons.cookie, "Give a cookie", () => {
      hideTools();
      dropCookie();
    }),
    tool(icons.hat, "Another hat", () => {
      hat = nextHat();
      draw({ eyes: "happy" });
      squash(0.5);
      keepTools();
    }),
    tool(icons.moon, "Take a nap", () => {
      hideTools();
      sleep();
    }),
    tool(icons.home, "Go home", () => {
      hideTools();
      goHome();
    }),
    facts,
  );
  let away;
  const keepTools = () => {
    clearTimeout(away);
    away = setTimeout(() => (tools.matches(":hover, :focus-within") ? keepTools() : hideTools()), 4_000);
  };
  function showTools(byKeyboard) {
    shutUp();
    const { cookies, since } = memory.now;
    const day = Math.floor((Date.now() - (since ?? Date.now())) / 86_400_000) + 1;
    facts.textContent = `Day ${day} · ${cookies} ${cookies === 1 ? "cookie" : "cookies"}`;
    tools.hidden = false;
    keepInside(tools);
    if (!still) tools.animate([{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], { duration: 160, easing: "ease-out" });
    if (byKeyboard) tools.querySelector("button").focus();
    keepTools();
  }
  function hideTools() {
    if (tools.hidden) return;
    const hadFocus = tools.contains(document.activeElement);
    tools.hidden = true;
    clearTimeout(away);
    if (hadFocus) body.focus();
  }

  // ---- Petting, carrying and throwing

  function pet(byKeyboard) {
    const wasAsleep = mode === "sleep";
    lastSeen = performance.now();
    void memory.change((saved) => ({ pets: saved.pets + 1 }));
    if (!tools.hidden) return hideTools();
    if (at.ground && mode !== "eat") {
      setMode("rest");
      target = null;
      draw({ eyes: "happy", hands: [3, 3] });
      squash(0.7);
      burst(at.x, at.y - 44, { count: 3, className: "gary-heart", up: 20, wide: 44 });
      later(1_100, rest);
    }
    if (wasAsleep) say(pick("woken"));
    showTools(byKeyboard);
  }
  body.addEventListener("click", (event) => {
    // A click with the mouse comes through "pointerup"; this one is from the keyboard or a screen reader.
    if (event.detail === 0) pet(true);
  });
  body.addEventListener("keydown", (event) => event.key === "Escape" && hideTools());
  tools.addEventListener("keydown", (event) => event.key === "Escape" && hideTools());

  body.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || held) return;
    const { pointerId, clientX, clientY } = event;
    const listening = new AbortController();
    const { signal } = listening;
    const grip = { x: at.x - clientX, y: at.y - clientY };
    const trail = [];
    const follow = (to) => {
      if (to.pointerId !== pointerId) return;
      if (!held) {
        if (Math.hypot(to.clientX - clientX, to.clientY - clientY) < DRAG_PX) return;
        pickUp();
      }
      held.x = to.clientX + grip.x;
      held.y = to.clientY + grip.y;
      trail.push({ x: to.clientX, y: to.clientY, time: performance.now() });
      if (trail.length > 8) trail.shift();
      move();
    };
    const end = (to) => {
      if (to.pointerId !== pointerId) return;
      listening.abort();
      dropNow = null;
      if (held) letGo(trail);
      else if (to.type === "pointerup") pet(false);
    };
    dropNow = () => listening.abort();
    addEventListener("pointermove", follow, { signal });
    addEventListener("pointerup", end, { signal });
    addEventListener("pointercancel", end, { signal });
  });
  let dropNow = null;
  function pickUp() {
    hideTools();
    shutUp();
    delete root.dataset.sign;
    held = { x: at.x, y: at.y };
    target = null;
    arrived = null;
    at.ground = false;
    setMode("held");
    document.documentElement.dataset.garyHeld = "";
    draw({ eyes: "wide", dangle: true, hands: [6, 6] });
  }
  function swing(passed) {
    const part = 1 - Math.exp(-passed * 26);
    const from = at.x;
    at.x += (held.x - at.x) * part;
    at.y += (held.y - at.y) * part;
    const pull = clamp(((at.x - from) / Math.max(passed, 0.001)) * 0.045, -48, 48);
    at.turn += (pull - at.turn) * Math.min(1, passed * 12);
    return Math.hypot(held.x - at.x, held.y - at.y) > 0.3 || Math.abs(at.turn) > 0.3;
  }
  function letGo(trail) {
    held = null;
    lastSeen = performance.now();
    delete document.documentElement.dataset.garyHeld;
    findBox();
    const last = trail.at(-1);
    const first = trail.find(({ time }) => last && last.time - time < 90) ?? last;
    const time = last && first ? (last.time - first.time) / 1_000 : 0;
    const old = !last || performance.now() - last.time > 80 || time < 0.008;
    at.vx = old ? 0 : clamp((last.x - first.x) / time, -MOST_SPEED, MOST_SPEED);
    at.vy = old ? 0 : clamp((last.y - first.y) / time, -MOST_SPEED, MOST_SPEED);
    hardest = 0;
    setMode("air");
    if (still) {
      const floor = box && at.y <= box.top + 20 && at.x > box.left && at.x < box.right ? "box" : "floor";
      at.y = floorOf(floor).top;
      Object.assign(at, { vx: 0, vy: 0, turn: 0, ground: true, place: floor });
      stand();
      return rest();
    }
    const fast = Math.hypot(at.vx, at.vy);
    at.spin = at.vx * 0.5;
    draw({ eyes: fast > 700 ? "happy" : "wide", dangle: true, hands: [8, 8] });
    if (fast > 900) say(pick("thrown"), { ms: 1_600 });
    move();
  }

  // Gary's eyes follow the mouse when it is near.
  const watchMouse = (event) => {
    const x = event.clientX - at.x;
    const y = event.clientY - (at.y - 26);
    const near = Math.hypot(x, y) < 420;
    const next = near ? { lookX: x < -16 ? -1 : x > 16 ? 1 : 0, lookY: y < -60 ? -1 : y > 14 ? 1 : 0 } : null;
    if (near && Math.hypot(x, y) < 130) lastSeen = performance.now();
    if (next?.lookX === mouse?.lookX && next?.lookY === mouse?.lookY) return;
    mouse = next;
    if (mode === "rest" || mode === "ask") draw();
  };
  const onResize = () => settle();

  // ---- Coming and going

  root.style.setProperty("--gary-wide", `${WIDE * DOT}px`);
  root.style.setProperty("--gary-high", `${HIGH * DOT}px`);
  root.style.setProperty("--gary-ground", `${painter.ground * DOT}px`);
  root.style.setProperty("--gary-head", `${(painter.ground - painter.head) * DOT}px`);
  document.body.append(root);
  addEventListener("pointermove", watchMouse, { passive: true });
  addEventListener("resize", onResize);
  findBox();
  at.place = box ? "box" : "floor";
  const first = floorOf(at.place);
  at.x = clamp(first.right - 90, first.left + HALF, first.right - HALF);
  at.y = first.top;
  draw({ eyes: "open", dangle: !still });
  if (still) {
    at.ground = true;
    stand();
    rest();
  } else {
    at.y = Math.max(60, first.top - 260);
    arrived = () => {
      if (isNew) say(pick("hello"));
      rest();
    };
    hardest = -Infinity;
    setMode("air");
    move();
  }
  app.every(LOOK_MS, () => {
    if (stopped) return;
    chats.look();
    settle();
    // Something began: no need to finish the nap first.
    const news = wish();
    if (news !== "rest" && news !== mode && (mode === "rest" || mode === "sleep" || mode === "work") && tools.hidden && !cookie) rest();
  });

  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    clearTimeout(quiet);
    clearTimeout(away);
    cancelAnimationFrame(frame);
    sizes.disconnect();
    dropNow?.();
    delete document.documentElement.dataset.garyHeld;
    removeEventListener("pointermove", watchMouse);
    removeEventListener("resize", onResize);
    cookie?.element.remove();
    root.remove();
  }
  return {
    cookie: dropCookie,
    stop,
    /** Waves, and is gone. */
    leave() {
      if (still || document.visibilityState !== "visible") return stop();
      const ghost = root.cloneNode(true);
      const copy = ghost.querySelector("canvas");
      copy.getContext("2d").drawImage(canvas, 0, 0);
      ghost.inert = true;
      ghost.querySelector(".gary-bubble").hidden = true;
      ghost.querySelector(".gary-tools").hidden = true;
      stop();
      document.body.append(ghost);
      copy
        .animate(
          [
            { transform: "translateY(0) scale(1)", easing: "cubic-bezier(0.2, 0.7, 0.5, 1)" },
            { transform: "translateY(-34px) scale(1.05)", offset: 0.4, easing: "cubic-bezier(0.5, 0, 0.9, 0.5)" },
            { transform: "translateY(10px) scale(0)" },
          ],
          { duration: 480, fill: "both" },
        )
        .finished.catch(() => {})
        .then(() => ghost.remove());
    },
  };
}
