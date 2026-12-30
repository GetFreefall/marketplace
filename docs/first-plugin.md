# Make your first plugin

A plugin is a folder with a few text files. Freefall loads it, and again each time you save. There is nothing to install and nothing to build.

There are two ways. Both take about ten minutes.

- [With an agent](#with-an-agent): you say what you want. You do not have to know code.
- [By hand](#by-hand): you write three small files and see what each one does.

## With an agent

1. Open **Settings > Plugins** and press **Add plugin**, then **Make one with an agent**.
2. Say what you want and where you want to see it. For example: *A tab beside the chat that counts my cups of coffee today.* Press **Make it**.
3. A new chat opens and the agent starts. When it is done, its answer ends with a card with the name of your plugin.
4. Turn on the switch on the card. If the plugin has a tab or a page, press the **Open** button that appears.
5. Use it for a while. To change it, press **Change something** on the card and write what should be different.

![The window "Make a plugin", with a wish in it](images/make-one.png)

When something goes wrong, the card says what. Press **Ask the agent to fix it** and send the message.

A good wish says one thing. "A to-do list beside the chat that stays when I close the app" works better than a list of ten wishes. Add the rest later.

## By hand

We make a tab that counts your cups of coffee today. You need Freefall on your computer and any program that edits plain text.

### 1. Make the folder

Open **Settings > Plugins** and press **Open folder**. This is where Freefall keeps your plugins (`.freefall/plugins` in your home folder). Make a new folder in it and call it `coffee-count`.

### 2. Say what it is

Make a file `plugin.json` in that folder:

```json
{
  "id": "coffee-count",
  "name": "Coffee count",
  "description": "Counts your cups of coffee today, in a tab beside the chat.",
  "version": "1.0.0",
  "main": "main.js",
  "shows": {
    "panels": [{ "id": "coffee", "title": "Coffee" }]
  }
}
```

The `id` is the same as the name of the folder. `shows` tells Freefall that there is a tab called Coffee, so it can put it in the menu without loading your code yet.

### 3. Show something

Make a file `main.js` next to it:

```js
export default function coffeeCount(app) {
  app.panel({
    id: "coffee",
    title: "Coffee",
    render(element) {
      element.textContent = "Hello from my plugin";
    },
  });
}
```

Go back to **Settings > Plugins**. Coffee count is in the list. Switch it on.

Now open a chat, and open the panel on the right side with the button in the top right corner. Choose **Coffee**. If the panel already shows something else, press **+** first. There is your text.

`render` gets an empty element, and what you put in it is what people see.

### 4. Let it count

Replace everything in `main.js` with this, and save:

```js
export default function coffeeCount(app) {
  const today = () => new Date().toDateString();

  app.panel({
    id: "coffee",
    title: "Coffee",
    async render(element) {
      // What we saved the last time. It is null when there is nothing yet.
      const saved = await app.storage.get("cups");
      let cups = saved?.day === today() ? saved.count : 0;

      const root = document.createElement("div");
      root.className = "coffee-count";
      const text = document.createElement("strong");
      const button = document.createElement("button");
      button.textContent = "One more";
      root.append(text, button);
      element.append(root);

      const draw = () => {
        text.textContent = cups === 1 ? "1 cup today" : `${cups} cups today`;
      };
      button.addEventListener("click", async () => {
        cups += 1;
        draw();
        await app.storage.set("cups", { day: today(), count: cups });
      });
      draw();
    },
  });
}
```

Look at the tab again: it changed by itself. Press **One more** a few times, close the tab and open it again. The number is still there, because `app.storage` keeps it.

### 5. Make it look good

Make a file `style.css`:

```css
.coffee-count {
  display: grid;
  gap: 16px;
  justify-items: center;
  margin: auto;
  padding: 16px;
  text-align: center;
}
.coffee-count strong {
  font-size: 24px;
}
.coffee-count button {
  min-height: 40px;
  padding: 0 16px;
  border-radius: 10px;
  background: var(--primary);
  color: var(--primary-foreground);
  cursor: pointer;
}
```

And tell Freefall about it in `plugin.json`, with a line below `"main"`:

```json
  "style": "style.css",
```

`var(--primary)` is a color of the app. With those your plugin fits every theme, light and dark. The names start with `coffee-count`, so they change nothing else in Freefall.

![The Coffee tab beside a chat](images/coffee-count.png)

### 6. Let people choose

Add this to `plugin.json`, below the line you just made:

```json
  "settings": [
    { "key": "most", "label": "Most cups in a day", "type": "number", "default": 4, "min": 1, "max": 12 }
  ],
```

In `main.js`, replace the line that starts with `text.textContent` with these two:

```js
        const count = cups === 1 ? "1 cup today" : `${cups} cups today`;
        text.textContent = cups < app.settings.most ? count : `${count}. That is enough!`;
```

In **Settings > Plugins**, click on the name Coffee count. There is your setting. Freefall made it from those lines.

### 7. Look if it works everywhere

Freefall looks at this by itself. If something would go wrong on Windows, Mac or Linux, it says so in **Settings > Plugins**, when you click on the name. If you have [Node](https://nodejs.org), you can also ask it in a terminal, from the plugins folder:

```bash
node .check.mjs coffee-count
```

It answers:

```
Good on Windows, Mac and Linux
No "agents" text: agents in other chats only hear the description
```

The second line is fine: agents do not need to know about this plugin.

That is a whole plugin.

## When it does not work

| What you see | What it is |
| --- | --- |
| It is not in the list | The folder has no `plugin.json`, or it is one folder too deep |
| A red text below the name in **Settings > Plugins** | What went wrong. For `plugin.json` it is often a comma too many or too few |
| "This plugin stopped" in the tab | A mistake in `main.js`. The text after it says which |
| The tab is empty | A mistake inside `render`. Go from the tab straight to **Settings > Plugins**: the reason stands below the name |
| "This plugin is off, or does not have this any more" | The `id` in `shows` and the one in `app.panel` are not the same |
| Nothing changes after you save | Look in **Settings > Plugins** if it is switched on, and if there is a red text |

Or press **Ask an agent to change it** there, and say what you see.

## Next

- [What a plugin can do](what-a-plugin-can-do.md)
- [What makes a good one](a-good-plugin.md)
- [Put it in the marketplace](put-it-in-the-marketplace.md)
