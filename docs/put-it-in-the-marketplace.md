# Put it in the marketplace

For when your plugin works and you have used it for a while. You need a free account on [GitHub](https://github.com/signup). You do not have to know how GitHub works: Freefall does it for you.

## From Freefall

You need Freefall 1.3.0 or newer.

1. Open **Settings > Plugins > Browse** and press **Put yours in**, or drag the folder or `.zip` of your plugin there.
2. Give it a picture and say in one sentence what it does. An agent can make both: press **Let an agent make them**.
3. Sign in with GitHub. Freefall does not save that, so it asks again after you closed it. Your name there is shown as the maker.
4. Press **Send**.

Freefall looks first whether something has to be fixed, and shows what. Then a person looks at your plugin. Under **Browse** you see how far it is. For a new version you do the same again.

Look through the [rules](../README.md#rules) and [What makes a good plugin](a-good-plugin.md) before you send it.

## By hand

The rest of this page is for who would rather do it on GitHub. What happens: you make your own copy of this repository (a *fork*), put your plugin in it, and ask us to take it over (a *pull request*). A check answers in about a minute. Then a person looks at it.

- [Get your plugin ready](#get-your-plugin-ready)
- [In the browser](#in-the-browser)
- [With Git](#with-git)
- [What the check says](#what-the-check-says)
- [A new version](#a-new-version)
- [Take it off](#take-it-off)
- [The license](#the-license)
- [When somebody reports a plugin](#when-somebody-reports-a-plugin)

## Get your plugin ready

1. In Freefall, open **Settings > Plugins** and click on the name of your plugin. Press **Open folder** to see its files.
2. Look at `plugin.json`. It needs a `name` of at most 40 characters, a `description` of one sentence and at most 200 characters, and a `version` such as `1.0.0`.
3. Make a picture of your plugin. It is what people see first: 16:9, such as 1280 by 720, and at most 1 MB. Use made-up texts: no real chats, names or projects. Save it in the folder as `picture.png`.
4. Make a file `market.json` in the folder, with your own name on GitHub:

   ```json
   { "maker": "your-github-name", "picture": "picture.png" }
   ```

Look through the [rules](../README.md#rules) and [What makes a good plugin](a-good-plugin.md) once more.

## In the browser

1. Open [the marketplace](https://github.com/getfreefall/marketplace) and sign in. Press **Fork** at the top right, then **Create fork**. You are now in your own copy: your name stands in front of `/marketplace`.
2. Open the folder `plugins`. Press **Add file**, then **Upload files**.
3. Drag the whole folder of your plugin into the page, not only the files in it. Every line then starts with the name of the folder, such as `coffee-count/main.js`.
4. Below, write something like *Add Coffee count*. Choose **Create a new branch**, and press the green button.
5. GitHub now shows a page to open a pull request. At the top it has to say that it goes to `getfreefall/marketplace`, branch `main`. If it does not, choose that as the *base repository*.
6. Say what your plugin does and how to try it. Press **Create pull request**.

No such page? Open the front page of your copy and press **Compare & pull request**.

On a Mac, the folder can have a hidden file `.DS_Store`. The check says so. Open that file in your branch, press **…** and then **Delete file**.

## With Git

Press **Fork** on [the marketplace](https://github.com/getfreefall/marketplace). Then, with your own name and plugin:

```bash
git clone https://github.com/your-github-name/marketplace.git
cd marketplace
git switch -c coffee-count
cp -R ~/.freefall/plugins/coffee-count plugins/
node tools/check.mjs plugins/coffee-count
git add plugins/coffee-count
git commit -m "Add Coffee count"
git push -u origin coffee-count
```

On Windows, copy the folder in the File Explorer instead of with `cp`. The line with `check.mjs` needs [Node](https://nodejs.org) 20 or newer. It says the same as the check on GitHub, so you can fix things first. It does not run your plugin.

After the push, open your copy on GitHub and press **Compare & pull request**. Check that it goes to `getfreefall/marketplace`, and press **Create pull request**.

## What the check says

It writes a comment below your pull request. For a new push it changes that same comment.

**Ready for a person to look at**: everything is there. You do not have to do anything. A person now reads your code, and may ask something in the pull request. We cannot say how long that takes.

**Not yet: fix this first**: below it is what is wrong. Change the files in the same branch, and the check runs again. You do not need a new pull request.

| It says | Do this |
| --- | --- |
| Change only the files in the folder of your own plugin | Something outside `plugins/<your id>/` was changed. Often the files were dropped one folder too high |
| One plugin in each pull request | Make a branch for each plugin |
| There is no `plugin.json`, or no `market.json` | Add it, directly in the folder of your plugin |
| The folder is called …, but the id is … | Give them the same name |
| The version has to look like `1.0.0` | Three numbers with dots |
| `maker` in `market.json` has to be your own name on GitHub | The name of the account that opens the pull request |
| Somebody else made this plugin | The id is taken. Choose another, also for the folder |
| There is already a plugin with this name | Choose another `name` |
| `.DS_Store` does not belong here | Delete files and folders that start with a dot, and `node_modules` |
| Put in the code as you wrote it | A file was made small by a tool. Put in the original |
| … names a folder of one computer | A path such as `/Users/you/…` is in a file. Take it out |
| … looks like it has a key or password in it | Take it out, **and make that key invalid** where you got it. Whoever saw your pull request can have it |

The comment also says what your plugin can do: run a program, use the internet, tell agents something. That is not wrong. The person who looks wants to know why, so say it in your pull request.

When it is taken over (*merged*), it is in everybody's **Settings > Plugins > Browse** within a few minutes.

## A new version

1. Press **Sync fork** and **Update branch** on the front page of your copy, so it has the newest of everything.
2. Change your files in `plugins/<your id>/`, in a new branch.
3. Make the `version` in `plugin.json` higher: `1.0.1` for a repair, `1.1.0` for something new.
4. Open a pull request, the same way as the first time.

People who have your plugin then see a button such as **Update to 1.1.0**. Freefall looks for new versions twice a day, and also when somebody opens **Browse**. Nothing changes until they press it. Their settings and what your plugin saved stay, so keep reading what your older versions saved.

Only the `maker` can change a plugin.

## Take it off

Open a pull request that deletes the folder of your plugin. In the browser: open the folder in your copy, press **…** and then **Delete directory**. With Git: `git rm -r plugins/<your id>`.

It is then gone from **Browse**. Who has it keeps it. Only the `maker` can do this. GitHub tells us who asks, and a person says yes to every request.

## The license

Your plugin falls under the [MIT license](../LICENSE) of this repository, unless you put your own file `LICENSE` in its folder. MIT means that everybody may use, change and share it, as long as your license text stays with it. Only put in what you made yourself, or what you may share: also pictures, sounds and fonts.

## When somebody reports a plugin

Anybody can [report a plugin](https://github.com/getfreefall/marketplace/issues/new?template=report.yml). Everybody can read a report, so put nothing private in it.

A person looks at it. What can happen:

- Nothing is wrong. The report is closed, with the reason.
- Something has to change. We ask the maker.
- It is harmful. We put it in [`blocked.json`](../blocked.json) with a reason. Every Freefall that got it from the marketplace then switches it off within half a day, and shows the reason. One version can be blocked, or all of them. The files stay on people's computers, but they do not run.

Is it your plugin? You can answer in the report, and send a better version in the same way as always.
