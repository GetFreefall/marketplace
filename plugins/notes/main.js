// The example plugin. PLUGINS.md, one folder up, explains everything that `app` can do.
export default function notes(app) {
  app.panel({
    id: "notes",
    title: "Notes",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h10l4 4v14H5z"/><path d="M9 11h6M9 15h6"/></svg>`,
    async render(element, { thread }) {
      const key = `notes:${thread}`;
      const area = document.createElement("textarea");
      area.className = "notes-area";
      area.placeholder = "Notes for this thread";
      area.style.fontSize = `${app.settings.size}px`;
      area.value = (await app.storage.get(key)) ?? "";

      let waiting;
      const save = () => app.storage.set(key, area.value || null);
      area.addEventListener("input", () => {
        clearTimeout(waiting);
        waiting = setTimeout(save, 400);
      });

      const send = document.createElement("button");
      send.className = "notes-send";
      send.textContent = "Put in the chat";
      send.addEventListener("click", () => app.chat.write(area.value));

      element.append(area, send);
      // What render returns runs when the tab closes.
      return () => {
        clearTimeout(waiting);
        void save();
      };
    },
  });
}
