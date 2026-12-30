# Freefall marketplace

Plugins for [Freefall](https://github.com/getfreefall/freefall), made by everybody.

**To get one:** open Freefall, then **Settings > Plugins > Browse**. Press **Add**, then **Switch on**.

## Share your plugin

1. Make it in Freefall: **Settings > Plugins > Add plugin > Make one with an agent**, and use it for a while.
2. Fork this repository and put your plugin's folder in `plugins/<its id>/`.
3. Add two files to it:
   - `market.json`: `{ "maker": "<your name on GitHub>", "picture": "picture.png" }`
   - `picture.png`: what it looks like, 16:9 and at most 1 MB. Show no private chats.
4. Look at it yourself: `node tools/check.mjs plugins/<its id>`
5. Open a pull request. A check answers in about a minute, and then a person looks at it.

After the merge it is in everybody's Freefall in a few minutes.

**A new version:** the same way, with a higher `version` in `plugin.json`. Freefall then shows an **Update** button. Only you can change your plugin.

## Rules

- It does what the description says, and nothing in secret.
- The code is as you wrote it: not made small or hidden by a tool. At most 200 files and 5 MB.
- It works on Windows, Mac and Linux.
- No keys, passwords or private things in it. Freefall asks the user for a key with a `secret` setting.
- Your own work, or work you may share. By adding it you share it under the [MIT license](LICENSE), unless its folder has its own `LICENSE`.
- Nothing that harms, cheats or tracks people.

## Is it safe?

A person looks at every plugin and every update, and Freefall only adds the exact file that came out of this repository. Freefall also shows if a plugin runs a program, uses the internet or tells your agents something. But a plugin has the same rights on your computer as Freefall, and nobody sees everything. Only add what you trust.

Is something wrong with one? [Report it](../../issues/new?template=report.yml). A plugin in `blocked.json` stops in every Freefall that has it, within half a day.

## For the team

- [REVIEW.md](REVIEW.md): how to look at a pull request, by yourself or with an agent.
- **Take a plugin off:** delete its folder. Who has it keeps it.
- **Switch a bad one off for everybody:** also put it in `blocked.json`: `{ "id": "bad-plugin", "reason": "It sent chats to a server" }`. Only some versions: add `"versions": ["1.2.0"]`.
- After a merge, GitHub makes the branch `published`. That is what Freefall reads.
