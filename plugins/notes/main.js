// A notepad beside every chat.
// Shows how to use: a tab that knows its chat, storage that never loses a word, the message box, a command.

const ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h10l4 4v14H5z"/><path d="M9 11h6M9 15h6"/></svg>`;
const SAVE_AFTER_MS = 400;
const TRY_AGAIN_MS = 5000;

/** Two windows changed the same note. Keeps both texts, and what they share only once when it can. */
function keepBoth(mine, theirs, before) {
  const addedAtTheEnd = before !== "" && theirs.startsWith(before);
  if (addedAtTheEnd) return mine + theirs.slice(before.length);
  return [mine, theirs].filter(Boolean).join("\n\n");
}

/**
 * What was typed and is not saved yet. The browser keeps it at once, so it is still there after the window
 * closed too early, the connection was gone, or a setting changed and the plugin loaded again.
 */
const draftOf = (thread) => ({
  read() {
    try {
      return JSON.parse(localStorage.getItem(`notes-draft:${thread}`));
    } catch {
      return null;
    }
  },
  write(draft) {
    try {
      if (draft) localStorage.setItem(`notes-draft:${thread}`, JSON.stringify(draft));
      else localStorage.removeItem(`notes-draft:${thread}`);
    } catch {
      // No room, or not allowed: the note itself is still saved.
    }
  },
});

export default function notes(app) {
  /** The open notepads, each as a function that saves it and gets what is new. */
  const open = new Set();

  // Somebody comes back to this window: the note may have changed on the phone.
  const listening = new AbortController();
  const comeBack = () => open.forEach((sync) => sync());
  window.addEventListener("focus", comeBack, { signal: listening.signal });
  document.addEventListener("visibilitychange", comeBack, { signal: listening.signal });
  app.onStop(() => listening.abort());

  app.command({
    id: "open",
    title: "Open the notes of this chat",
    search: ["notepad", "write"],
    run() {
      try {
        app.openPanel("notes");
      } catch {
        app.toast({ title: "Open a chat first", text: "Every chat has its own notes." });
        return;
      }
      // Ready to type. A moment later, because the closing command palette takes the focus back first.
      setTimeout(() => document.querySelector(".notes-area")?.focus(), 300);
    },
  });

  app.panel({
    id: "notes",
    title: "Notes",
    icon: ICON,
    render(element, { thread }) {
      const key = `notes:${thread}`;
      element.innerHTML = `
        <textarea class="notes-area" aria-label="Notes for this chat"
          placeholder="Write something down. It stays with this chat."></textarea>
        <div class="notes-bar">
          <span class="notes-state"></span>
          <button class="notes-send" type="button">Put in the chat</button>
        </div>`;
      const [area, state, send] = element.querySelectorAll(".notes-area, .notes-state, .notes-send");
      area.style.setProperty("--notes-size", `${app.settings.size}px`);

      const draft = draftOf(thread);
      const left = draft.read();
      /** The text as it was saved the last time we looked. */
      let known = left?.known ?? "";
      const show = (text) => {
        const { selectionStart, selectionEnd } = area;
        area.value = text;
        if (document.activeElement === area) area.setSelectionRange(selectionStart, selectionEnd);
      };
      const say = (text, isProblem = false) => {
        state.textContent = text;
        // Only a problem is read out loud. "Saved" after every word would be too much.
        state.role = isProblem ? "alert" : null;
        send.disabled = area.value.trim() === "";
      };
      if (left) show(left.text);
      say("");

      /** Looks at what is saved before it writes, so it never writes over what somebody else typed. */
      async function exchange() {
        const theirs = (await app.storage.get(key)) ?? "";
        if (area.value === known) show(theirs);
        else if (theirs !== known && theirs !== area.value) show(keepBoth(area.value, theirs, known));
        const mine = area.value;
        if (mine !== theirs) await app.storage.set(key, mine || null);
        known = mine;
      }

      let waiting;
      let busy = false;
      let closed = false;
      async function sync() {
        clearTimeout(waiting);
        if (busy) return;
        busy = true;
        try {
          // Again when something was typed in the meantime.
          do await exchange();
          while (area.value !== known);
          draft.write(null);
          say(area.value === "" ? "" : "Saved");
        } catch (error) {
          say(`Not saved yet: ${error.message}`, true);
          if (!closed) waiting = setTimeout(sync, TRY_AGAIN_MS);
        }
        busy = false;
      }

      area.addEventListener("input", () => {
        draft.write({ text: area.value, known });
        say("Saving…");
        clearTimeout(waiting);
        waiting = setTimeout(sync, SAVE_AFTER_MS);
      });
      send.addEventListener("click", () => {
        try {
          app.chat.write(area.value);
          app.toast({ title: "Your note is in the message box", kind: "success" });
        } catch (error) {
          app.toast({ title: "That did not work", text: error.message, kind: "error" });
        }
      });

      open.add(sync);
      void sync();
      // What `render` returns runs when the tab closes.
      return () => {
        closed = true;
        open.delete(sync);
        clearTimeout(waiting);
        if (area.value !== known) void sync();
      };
    },
  });
}
