# What makes a good plugin

Short, with our own three as examples: [Focus timer](../plugins/focus-timer), [Notes](../plugins/notes) and [Palette](../plugins/palette). Their code is there to copy from.

## It does one thing

You can say what it does in one sentence, and nobody needs an explanation. Leave out what you would have to explain.

## It looks like Freefall

- Use only the app's own colors, such as `var(--foreground)` and `var(--primary)`. Then it fits every theme. Try light and dark.
- Start every class name with the id of your plugin, such as `.notes-area`. Otherwise you change the rest of the app.
- Look at it 300 pixels wide, with nothing in it, and with far too much in it. In Palette the colors go to the next line, and a very long name breaks.

## It costs nothing until it is used

- Name everything in `shows`, so your code only loads when somebody opens it.
- Use `app.every` and not `setInterval`: it rests while the window is hidden.
- Do nothing while your tab is closed. Notes has no clock that keeps running: it looks for changes when you come back to the window.
- Clean up. What `render` returns runs when the tab closes, and `app.onStop` when the plugin stops.

## It never loses what somebody made

- Show that it is saved, and say so when it is not. Notes does both.
- Think of two windows and the phone, all open at the same time.
- Think of somebody who closes the tab while it is still loading.
- Keep reading what an older version of your plugin saved.

## It works for everybody

- Everything works with only the keyboard, and you can see where you are (`:focus-visible`).
- Every button has words in it, or an `aria-label`. What only shows for a moment is also said to a screen reader: see `role="status"` in Palette.
- Letters are easy to read on what is behind them. Palette chooses black or white for each color.
- With `prefers-reduced-motion`, nothing moves that does not have to. See the end of the style of Focus timer.
- It works on Windows, Mac and Linux. Programs are written for Node, and texts do not say only "Cmd".

## It is safe with text it did not write

Text from a chat, a file or the internet goes in with `textContent`, never with `innerHTML`. Otherwise somebody else's text can run as code, with all the rights of Freefall. Our plugins use `innerHTML` only for text that stands in their own code.

## It is honest

- If it uses the internet, the `description` says so: which service, and what goes there.
- If it runs a program, the description says what it does. The program listens only to `127.0.0.1`.
- Nothing leaves the computer that the user did not ask for.
- The code is as you wrote it, so everybody can read it.

## It tells agents just enough

The `agents` text says when your plugin helps and what to write, with one example. It is only about your plugin. It does not tell agents how to behave, and it hides nothing. If agents can do nothing with it, leave it out, or say that, as Notes does.

## Before you share it

- [ ] Light and dark, narrow and wide, empty and full
- [ ] On a phone
- [ ] Only with the keyboard
- [ ] Two windows at the same time
- [ ] Close it while it loads, change a setting while it is open
- [ ] No keys, private texts or folders of your own computer in it

Then: [Put it in the marketplace](put-it-in-the-marketplace.md).
