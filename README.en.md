# NextTodo community plugins

[简体中文](README.md)

The community plugins [NextTodo](https://github.com/JunieXD/NextTodo) lists in Settings → Plugins → Add plugin come from `plugins.json` here. It is made from each plugin's own file in `plugins/` when a pull request is merged; don't edit it.

**Community plugins are not reviewed. Only install plugins from authors you trust.** A plugin added to the list is checked for its format and the rules for plugins, not for what it does.

## Adding a plugin

Getting listed is automatic: once you open a pull request, a program checks it and replies on it within minutes. If it fails, the reply says why and how to fix it, and pushing the fix checks it again; if it meets the conditions below, it is merged automatically.

1. Keep the plugin in a public GitHub repository of its own, its latest Release with a `plugin.zip` asset; the [plugin template](https://github.com/JunieXD/nexttodo-plugin-template) makes one for each tag.
2. Check first: `npx --yes --allow-git=root github:JunieXD/nexttodo-plugins check your-name/repository` (needs Node 22.12 or later and Git; npm 12 and later fetch from GitHub only with `--allow-git=root`). It reads the `plugin.json` of the latest Release, prints the file to add, checks it by the same rules as pull requests, and says whether it would be merged automatically, and if not, why and how to fix it.
3. Open a pull request adding only one file, `plugins/<owner>/<repository>.json` (all in lowercase), with what the check printed; to change the description later, change just that file. Written by hand, it looks like this:

   ```json
   {
     "name": { "zh": "番茄钟", "en": "Pomodoro" },
     "description": { "zh": "……", "en": "……" },
     "author": { "name": "Your Name", "url": "https://example.com" },
     "categories": ["focus"],
     "screens": ["phone", "computer"],
     "added": "2026-12-10"
   }
   ```

   - The file's path is the plugin's ID: after `plugins/` comes the repository's `owner/name`.
   - `name`, `description`, `author`, `categories` and `screens` are as in the `plugin.json` of the latest Release; `url` may be left out.
   - `added` is the day it joins the list; the newest come first.
4. Wait for the reply. Once the pull request's check has run, a bot replies on it:
   - **Not passed**: what is wrong and how to fix it, item by item. Push a commit with the fix to the pull request and it is checked again; publish a new Release first if the plugin itself needs changing.
   - **Passed and merged**: it shows up in NextTodo's "Add plugin" within an hour.
   - **Passed, a maintainer will take a look**: why; fix what has a fix if you like, the rest waits for a maintainer, with nothing else for you to do.
   - **Conflicts with main**: only when another pull request changed the same plugin's file. Bring your branch up to date with main and push again.
   - **The check didn't finish**: most likely a passing problem at GitHub; a maintainer will look, with nothing for you to do.

It is merged automatically when all of these hold:

- It only adds or changes the file for your own repository, and the plugin isn't on the blocklist (even for an old version only).
- The plugin doesn't use the network, nor ask for `write` (changing tasks and folders) or `share` (managing sharing). One that only changes tasks it made itself needs no `write` if it keeps them in its own folder.
- A text search of the plugin's pages (the HTML files `plugin.json` lists for pages, views, panels, menus, dialogs, settings and the background) finds nothing like `eval`, `new Function`, `import(` (a method named import, like `t.import(`, doesn't count), `<script>` with `src`, `window.top`/`parent`/`opener` (a variable of your own named parent or top, used like `parent.id`, doesn't count), `window.location` or `location.href`.
- Its name differs from every other plugin in the list and from NextTodo's built-in ones by more than case, spaces and punctuation.
- Its name, author, description, author's link and repository name don't make it look made or endorsed by NextTodo: no "official", "verified" and the like; no "NextTodo", "built-in" or check mark in the name or author; no description calling it NextTodo's ("by the NextTodo team", "NextTodo built-in"). Lookalike spellings count too; "unofficial" is fine. A description may mention NextTodo, as in "Play chess in NextTodo".
- Your GitHub account is at least 30 days old, unless the list already has a plugin of yours.

Also: a draft gets the check too, but the reply and the merge only once it's marked ready for review; a pull request that already conflicts with main when opened or pushed isn't checked by GitHub and gets no reply, so bring your branch up to date with main first; for accounts new to GitHub, the first pull request waits for a maintainer to let it run; a pull request adds or changes at most 5 entries; when one person has more than 3 pull requests open, the later ones wait for a maintainer.

New versions need nothing here: NextTodo takes the latest Release from the repository itself. When the name, description or the like change, open another pull request changing its file. Plugins using `nt.experimental` aren't taken.

A plugin's package can't carry programs (an EXE, an installer, a script and so on), nor one written in base64 in a page; this is checked when a plugin is added and when its file changes: once run, a program isn't held by the plugin's sandbox or permissions. If yours works with a program on the computer, put the program in your repository's Releases, built from source by GitHub Actions, and open its download page with `nt.ui.openUrl`.

A plugin coming onto the list has to pass `nexttodo-plugin check --strict`, keeping to the [rules](https://juniexd.github.io/NextTodo/en/guide/plugins#rules): a name of 12 characters at most in Chinese and 30 in English, without “plugin”; a screenshot at least; a `README.md` for users, starting with a paragraph on what it does and with the sections “怎么用” and the others, what is for developers going in `DEVELOPMENT.md`. For a plugin already on the list, changing its file only needs it to install: what goes against the rules is a reminder in the reply, not keeping it out. The rules grow, and plugins already listed go on installing, updating and staying on the list.

## Plugins people want

Plugins NextTodo's users have asked for that nobody has made yet. To make one, open an issue first so that two people don't make the same; once done, add it to the list as above.

| Plugin | What people want | Roughly how |
|---|---|---|
| Time tracking | Tap start before doing a task and stop when done, to see how long each took | Start and stop in a details panel, the running one at the top of Next, the background stopping it when the task is completed on this device, a page with the totals |
| Sticky notes | A folder's tasks laid out as cards, descriptions showing | A folder view, each card showing its description with `<nt-markdown>`, edited in place; pinned ones at the top of Next |
| Checklist progress | How far a description's checklist has got | A badge saying "☑ 2/3", the next step in a details panel with "Done", turning a checklist into tasks |
| Priorities and quadrants | Tasks sorted by importance and urgency | Priorities as tags, a folder view with the four quadrants |
| Nested view | Tasks folding into one another like folders (subtasks), and a folder seen as one task | A folder view drawing subfolders as tasks with their progress, opening to show the tasks inside, level by level |
| Sessions | A long task worked on in several sessions, each with its own reminder and record, all opening the same task | Sessions added in a details panel, each a task with a start, due time and reminder in the plugin's own folder, reported back to the task when done; a pomodoro timer's records go to it too |
| Week list | A week's tasks in seven boxes, one a day | A page or folder view with seven columns (swiped through on a phone), each the tasks due that day, dragged to another day to reschedule |
| Home | One page gathering cards from several plugins | A page of cards, each showing what a plugin gives; waits for plugins to be able to share data |
| Notes | A place made for notes | One task a note in the plugin's own folder (descriptions are Markdown), a page to list, search and edit them, linking to tasks |

## Stats

The stars, downloads (of `plugin.zip` across its latest 100 Releases) and latest Release date in NextTodo's community list are counted by each server from GitHub itself, once a day; they are not kept in this repository.

## Blocklist

`blocked.json` lists only versions of plugins confirmed to be malicious. A version on it can't be installed; where it is installed, NextTodo turns it off on every device at its daily check for updates, saying why.

```json
{ "id": "owner/name", "versions": ["1.2.0"], "reason": { "zh": "……", "en": "……" } }
```

`["*"]` in `versions` is every version. If a plugin does something malicious, open an issue saying which plugin and version, and what it does.
