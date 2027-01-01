import { drawBlock } from "./block.js";
import { makePet } from "./pet.js";
import { HATS } from "./paint.js";

/** On a smaller screen, such as a phone, there is no room to walk. */
const ROOM = "(min-width: 700px)";
const EMPTY = { home: false, hat: "none", cookies: 0, pets: 0, since: null };

export default async function gary(app) {
  const name = app.settings.name.trim() || "Gary";
  const room = matchMedia(ROOM);
  let pet = null;
  let stopped = false;
  app.onStop(() => {
    stopped = true;
    room.removeEventListener("change", follow);
    pet?.stop();
  });

  let saved = EMPTY;
  const memory = {
    get now() {
      return saved;
    },
    /** Changes what is remembered. Another window can have changed it too, so it looks first. */
    async change(step) {
      saved = { ...saved, ...step(saved) };
      try {
        const there = { ...EMPTY, ...(await app.storage.get("pet")) };
        await app.storage.set("pet", { ...there, ...step(there) });
      } catch {
        // Not remembered this time. Gary does not mind.
      }
    },
  };

  app.chatBlock("gary", (element, { text }) =>
    drawBlock(element, { text, name, hat: saved.hat, settings: app.settings }),
  );
  app.command({
    id: "home",
    title: `Call ${name}, or send ${name} home`,
    search: ["pet", "gary", "hide", "show"],
    run: () => setHome(!saved.home),
  });
  app.command({
    id: "cookie",
    title: `Give ${name} a cookie`,
    search: ["pet", "gary", "feed", "food"],
    run: async () => {
      if (saved.home) await setHome(false);
      if (pet) pet.cookie();
      else app.toast({ title: `${name} needs more room`, text: "Make the window wider." });
    },
  });

  try {
    saved = { ...EMPTY, ...(await app.storage.get("pet")) };
  } catch {
    // The first time, or the saved things cannot be reached: a new Gary.
  }
  if (stopped) return;
  const isNew = !saved.since;
  if (isNew) void memory.change(() => ({ since: Date.now() }));

  function follow() {
    const wanted = !stopped && room.matches && !saved.home;
    if (wanted && !pet) {
      pet = makePet({ app, name, memory, nextHat, goHome: () => setHome(true), isNew });
    } else if (!wanted && pet) {
      pet.leave();
      pet = null;
    }
  }
  async function setHome(home) {
    saved = { ...saved, home };
    follow();
    if (home) app.toast({ title: `${name} went home`, text: `Call ${name} back from the commands.` });
    await memory.change(() => ({ home }));
  }
  function nextHat() {
    const names = Object.keys(HATS);
    const hat = names[(names.indexOf(saved.hat) + 1) % names.length];
    void memory.change(() => ({ hat }));
    return hat;
  }
  room.addEventListener("change", follow);
  follow();
}
