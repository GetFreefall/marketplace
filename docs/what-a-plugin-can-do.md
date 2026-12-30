# What a plugin can do

Every part with a small piece of code that works, and which of our own plugins uses it. New here? Start with [Make your first plugin](first-plugin.md).

This is a tour, not the whole list. Every option stands in [PLUGINS.md](https://github.com/GetFreefall/freefall/blob/main/app/apps/desktop/resources/freefall/PLUGINS.md), which also lies in your plugins folder. That is the text agents read.

| Part | In the code | See it in |
| --- | --- | --- |
| [Tab beside the chat](#a-tab-beside-the-chat) | `app.panel` | [Notes](../plugins/notes/main.js), [Focus timer](../plugins/focus-timer/main.js) |
| [Page](#a-page) | `app.page` | here |
| [Block in the chat](#a-block-in-the-chat) | `app.chatBlock` | [Palette](../plugins/palette/main.js) |
| [Command](#a-command) | `app.command` | [Notes](../plugins/notes/main.js), [Focus timer](../plugins/focus-timer/main.js) |
| [Theme](#a-theme) | `style.css` | here |
| [Settings](#settings) | `app.settings` | [Notes](../plugins/notes/plugin.json), [Focus timer](../plugins/focus-timer/plugin.json) |
| [Storage](#storage) | `app.storage` | [Notes](../plugins/notes/main.js), [Focus timer](../plugins/focus-timer/main.js) |
| [Text for agents](#text-for-agents) | `agents` in `plugin.json` | [Palette](../plugins/palette/plugin.json), [Notes](../plugins/notes/plugin.json) |
| [Message box, short messages, a clock](#small-helpers) | `app.chat.write`, `app.toast`, `app.every` | all three |
| [Program in the background](#a-program-in-the-background) | `services` in `plugin.json` | here |
| [Phone](#on-the-phone) | | all three |

"Here" means that none of the three needs it. The code below is then a whole example.

The JavaScript goes in `main.js`, inside this:

```js
export default function (app) {
  // here
}
```

## `shows`: what there is to open

Name your tabs, pages, commands and blocks in `plugin.json`. Freefall can then put them in its menus, and only loads your code when somebody opens one. Use the same ids in `main.js`.

```json
"shows": {
  "panels": [{ "id": "hello", "title": "Hello" }],
  "pages": [{ "id": "cups", "title": "All cups" }],
  "commands": [{ "id": "hello", "title": "Say hello" }],
  "chatBlocks": ["steps"]
}
```

A plugin that has to do something before anybody opens it also gets `"startup": true`. Focus timer has it, because a timer that runs has to say when it is time. Most plugins do not need it.

## A tab beside the chat

```js
app.panel({
  id: "hello",
  title: "Hello",
  render(element, { thread }) {
    const text = document.createElement("p");
    text.textContent = `This is chat ${thread}`;
    element.append(text);
    // Runs when the tab closes.
    return () => console.log("closed");
  },
});
```

`thread` is the id of the chat that is open. Notes uses it to keep one note for each chat.

With `icon`, an `<svg>` as text, your tab gets its own drawing. Without it you get a puzzle piece.

## A page

A page fills the whole space next to the sidebar, and has a button at the bottom of the sidebar.

```js
app.page({
  id: "cups",
  title: "All cups",
  render(element) {
    const list = document.createElement("ul");
    for (const day of ["Monday: 3", "Tuesday: 2"]) {
      const line = document.createElement("li");
      line.textContent = day;
      list.append(line);
    }
    element.append(list);
  },
});
```

## A block in the chat

When an agent writes a code block with your word as its language, you draw it. This one makes a list to tick off:

```js
app.chatBlock("steps", (element, { text }) => {
  for (const step of text.split(/\r?\n/).filter(Boolean)) {
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    label.append(box, ` ${step}`);
    element.append(label);
  }
});
```

An agent then writes this, and the user sees the list:

````
```steps
Heat the water
Grind the beans
```
````

While the agent is still writing, your block is drawn again with every new bit of text. It has to be fine with half a line, and with text you did not expect. Agents only know about your block when you tell them: see [Text for agents](#text-for-agents).

## A command

A line in the command palette, which opens with Cmd+K on a Mac and Ctrl+K elsewhere.

```js
app.command({
  id: "hello",
  title: "Say hello",
  search: ["greeting"],
  run: () => app.toast({ title: "Hello!" }),
});
```

`search` has other words that also find it. When you name the command in `shows`, put `search` there too.

## A theme

A plugin can be only a `style.css`, without any JavaScript. Give the colors of the app another value:

```json
{
  "id": "green-look",
  "name": "Green look",
  "description": "Green buttons, in light and dark.",
  "version": "1.0.0",
  "style": "style.css"
}
```

```css
:root {
  --primary: #0f766e;
  --primary-foreground: #ffffff;
}
:root.dark {
  --primary: #2dd4bf;
  --primary-foreground: #04211d;
}
```

Which colors there are stands under "Looks" in [PLUGINS.md](https://github.com/GetFreefall/freefall/blob/main/app/apps/desktop/resources/freefall/PLUGINS.md#looks). Change the colors and not the insides of the app: those can look different after an update.

## Settings

Write them in `plugin.json`, and Freefall shows them in **Settings > Plugins**, below the name of your plugin.

```json
"settings": [
  { "key": "loud", "label": "In capitals", "type": "switch", "default": false },
  { "key": "name", "label": "Your name", "type": "text", "default": "friend" },
  { "key": "size", "label": "Letter size", "type": "number", "default": 14, "min": 10, "max": 28 },
  { "key": "tone", "label": "Tone", "type": "choice", "default": "calm", "options": ["calm", "happy"] },
  { "key": "ink", "label": "Color", "type": "color", "default": "#3563f0" }
]
```

```js
const hello = `Hello ${app.settings.name}`;
app.toast({ title: app.settings.loud ? hello.toUpperCase() : hello });
```

When somebody changes a setting, your whole plugin loads again with the new value. Save what people are doing before that: Notes shows how.

## Storage

Keeps anything that fits in JSON, on the computer where Freefall runs. Every window and the phone see the same.

```js
async function remember() {
  await app.storage.set("last", { day: "Monday", cups: 3 });
  const last = await app.storage.get("last"); // null when there is nothing
  await app.storage.set("last", null); // forgets it
  return last;
}
void remember();
```

It is for small things: one value can be about 1 MB at most.

Nobody tells you when another window changes a value. There are two ways to deal with that:

- **Save something that is true everywhere.** Focus timer does not save "12 minutes left" but the time at which the round ends. Every window works out the rest.
- **Look before you write.** Notes reads the saved text first. When somebody else changed it, it keeps both.

## Text for agents

With `agents` in `plugin.json` every agent hears about your plugin before a chat starts, as long as it is on. Say when it helps and exactly what to write:

```json
"agents": "When you explain something in steps, write a code block with the language `steps` and one step on each line. The user can tick them off."
```

At most 600 characters. The user does not see this text in the chat, so the marketplace says that your plugin has one. Without it, agents only hear your `description`. Agents in a chat that has already started hear it in the next one.

## Small helpers

```js
app.panel({
  id: "helpers",
  title: "Helpers",
  render(element) {
    const button = document.createElement("button");
    button.textContent = "Ask for a summary";
    button.addEventListener("click", () => {
      try {
        app.chat.write("Give me a short summary."); // In the message box. The user sends it.
      } catch {
        app.toast({ title: "Open a chat first", kind: "error" });
      }
    });

    const picture = document.createElement("img");
    picture.src = app.file("cup.svg"); // A file in your own folder.
    picture.alt = "A cup";
    element.append(button, picture);
  },
});

let seconds = 0;
app.every(1000, () => seconds++); // Rests while the window is hidden.
```

There are also a place in the card with details beside a chat (`app.section`), and a bar above the browser (`app.browserBar`).

## A program in the background

For what a page cannot do, such as reading files, or how long the computer has been on. Freefall starts it, starts it again when it stops, and ends it with the app.

```json
{
  "id": "time-on",
  "name": "Time on",
  "description": "Shows how long your computer has been on, in a tab.",
  "version": "1.0.0",
  "main": "main.js",
  "shows": { "panels": [{ "id": "hours", "title": "Time on" }] },
  "services": [
    {
      "name": "Clock reader",
      "command": ["node", "server.mjs"],
      "port": 5290,
      "when": "used",
      "web": { "name": "clock", "path": "/api/", "get": ["hours"] }
    }
  ]
}
```

`"node"` works for everybody, also without Node: Freefall brings one. With `"when": "used"` it only runs while something of your plugin is open.

The program, `server.mjs`:

```js
import http from "node:http";
import os from "node:os";

const server = http.createServer((request, response) => {
  // A browser says which website asks. Freefall does not, so this keeps every website out.
  if (request.headers.origin || request.url !== "/api/hours") {
    response.writeHead(403).end();
    return;
  }
  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ hours: os.uptime() / 3600 }));
});
server.listen(5290, "127.0.0.1"); // Only this computer, not the whole network.
```

And `main.js`:

```js
export default function timeOn(app) {
  const open = new Set();
  // Every two seconds, and only while the tab is open.
  app.every(2000, () => open.forEach((draw) => draw()));

  app.panel({
    id: "hours",
    title: "Time on",
    render(element) {
      const draw = async () => {
        try {
          const answer = await fetch("/plugin-web/time-on/clock/hours");
          if (!answer.ok) throw new Error();
          const { hours } = await answer.json();
          element.textContent = `On for ${hours.toFixed(1)} hours`;
        } catch {
          element.textContent = "Starting…"; // The program needs a moment.
        }
      };
      open.add(draw);
      void draw();
      return () => open.delete(draw);
    },
  });
}
```

The address is `/plugin-web/<id of your plugin>/<name in "web">/<what you ask>`. It also works on the phone, and only somebody who is signed in to Freefall can use it.

## On the phone

Your plugin runs on the phone too, with nothing extra. Think of this:

- The page runs on the phone, but programs and storage are on the computer. `localhost` is then the phone itself, so use `/plugin-web/` as above.
- A tab fills the whole screen. Make it work from 300 pixels wide.
- There is no mouse. Do not hide anything behind pointing at it, and make buttons at least 40 pixels high.
- An iPhone zooms in on a text field with letters smaller than 16 pixels:

  ```css
  @media (pointer: coarse) {
    .my-plugin-field {
      font-size: 16px;
    }
  }
  ```
- The connection can be gone for a moment. Notes keeps what you typed and tries again.
- Copying can fail when the phone opens Freefall over `http`. Palette has a second way.
