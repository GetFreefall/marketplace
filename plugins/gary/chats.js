// How the chats are doing. Freefall gives every chat in the sidebar a face with a mood, and that is all Gary looks at:
// no titles, no texts. Without those faces, or with the sidebar closed, Gary simply has a day off.
const BUSY = new Set(["working", "waiting"]);

export function watchChats({ finished, failed }) {
  const before = new WeakMap();
  const asked = new WeakSet();
  const chats = {
    working: 0,
    /** A chat that has a question, or null. */
    asking: null,
    look() {
      chats.working = 0;
      chats.asking = null;
      for (const face of document.querySelectorAll("[data-chat-face]")) {
        const mood = face.getAttribute("data-chat-face");
        const was = before.get(face);
        before.set(face, mood);
        if (mood === "working") chats.working++;
        if (mood === "asking") chats.asking ??= face;
        else asked.delete(face);
        if (!was || was === mood || !BUSY.has(was)) continue;
        if (mood === "failed") failed();
        else if (!BUSY.has(mood) && mood !== "asking") finished();
      }
    },
    /** True only the first time, so nobody hears twice about the same question. */
    isNews(face) {
      if (asked.has(face)) return false;
      asked.add(face);
      return true;
    },
    open(face) {
      const row = face.closest("a, button, [role=button]");
      row?.click();
      return Boolean(row);
    },
  };
  return chats;
}
