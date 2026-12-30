# Freefall marketplace

Plugins for [Freefall](https://github.com/getfreefall/freefall), made by everybody.

**To get one:** open Freefall, then **Settings > Plugins > Browse**. Press **Add**, then **Switch on**.

| [Focus timer](plugins/focus-timer) | [Notes](plugins/notes) | [Palette](plugins/palette) |
| --- | --- | --- |
| ![A timer with 17:44 left](plugins/focus-timer/picture.png) | ![A notepad with a short list](plugins/notes/picture.png) | ![Six colors with their names](plugins/palette/picture.png) |
| Work, then a break | A notepad beside every chat | Colors in a chat you can see and copy |

## Make your own

A plugin can add a tab, a page, something in the chat, a command or a new look. You can write one, or tell an agent what you want.

1. [Make your first plugin](docs/first-plugin.md): ten minutes, with an agent or by hand
2. [What a plugin can do](docs/what-a-plugin-can-do.md): every part, with code that works
3. [What makes a good one](docs/a-good-plugin.md)
4. [Put it in the marketplace](docs/put-it-in-the-marketplace.md): also for who never made a pull request

The three above are there to read and to copy from.

## Rules

- It does what the description says, and nothing in secret.
- The code is as you wrote it: not made small or hidden by a tool. At most 200 files and 5 MB.
- It works on Windows, Mac and Linux.
- No keys, passwords or private things in it.
- Your own work, or work you may share. By adding it you share it under the [MIT license](LICENSE), unless its folder has its own `LICENSE`.
- Nothing that harms, cheats or tracks people.

## Is it safe?

A person looks at every plugin and every update, and Freefall only adds the exact file that came out of this repository. Freefall also shows if a plugin runs a program, uses the internet or tells your agents something. But a plugin has the same rights on your computer as Freefall, and nobody sees everything. Only add what you trust.

Is something wrong with one? [Report it](../../issues/new?template=report.yml). A plugin in `blocked.json` stops in every Freefall that has it, within half a day.
