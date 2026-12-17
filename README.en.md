# NextTodo community plugins

[简体中文](README.md)

The community plugins [NextTodo](https://github.com/JunieXD/NextTodo) lists in Settings → Plugins → Add plugin come from `plugins.json` here.

**Community plugins are not reviewed. Only install plugins from authors you trust.** A plugin added to the list is checked for its format and the rules for plugins, not for what it does.

## Adding a plugin

1. Keep the plugin in a public GitHub repository of its own, its latest Release with a `plugin.zip` asset; the [plugin template](https://github.com/JunieXD/nexttodo-plugin-template) makes one for each tag.
2. Open a pull request changing only `plugins.json`, with an entry in `plugins`:

   ```json
   {
     "id": "your-name/repository",
     "name": { "zh": "番茄钟", "en": "Pomodoro" },
     "description": { "zh": "……", "en": "……" },
     "author": { "name": "Your Name", "url": "https://example.com" },
     "categories": ["focus"],
     "screens": ["phone", "computer"],
     "added": "2026-12-10"
   }
   ```

   - `id` is the repository's `owner/name`, all in lowercase.
   - `name`, `description`, `author`, `categories` and `screens` are as in the `plugin.json` of the latest Release; `url` may be left out.
   - `added` is the day it joins the list; the newest come first.
3. Before opening the pull request, check the latest Release's `plugin.zip` with the newest check tool: `npx --yes @nexttodo/plugin@latest check --strict plugin.zip`. Once it is open, GitHub Actions runs the same check, compares the fields above and shows the result on the pull request within minutes; if it fails, fix what it says (publishing a new Release if the plugin itself needs changing) and push a commit to the pull request to check again. For accounts new to GitHub, the first pull request waits for a maintainer to let it run.
4. Once the check passes (for a draft, after it's marked ready for review), the pull request is merged automatically if the plugin doesn't use the network; a text search of the whole package finds nothing like `eval`, `new Function`, `import(`, `<script>` with `src`, `window.top`/`parent`/`opener`, `window.location` or `location.href`; its name differs from every other plugin in the list; it only adds or changes the entry for your own repository, and the plugin isn't on the blocklist (even for an old version only); and your GitHub account is at least 30 days old. Otherwise a maintainer looks at it before merging; there's nothing else you need to do.

New versions need nothing here: NextTodo takes the latest Release from the repository itself. When the name, description or the like change, open another pull request changing the entry. Plugins using `nt.experimental` aren't taken.

## Plugins people want

Plugins NextTodo's users have asked for that nobody has made yet. To make one, open an issue first so that two people don't make the same; once done, add it to the list as above.

| Plugin | What people want | Roughly how |
|---|---|---|
| Time tracking | Tap start before doing a task and stop when done, to see how long each took | Start and stop in a details panel, the running one at the top of Next, the background stopping it when the task is completed on this device, a page with the totals |
| Sticky notes | A folder's tasks laid out as cards, descriptions showing | A folder view, each card showing its description with `<nt-markdown>`, edited in place; pinned ones at the top of Next |
| Review plan | Reviews spaced out along the forgetting curve | A chain of review tasks linked by dependencies, each due 1, 1, 2, 3, 8 and 15 days after the one before is done (`due_after`); more generally, a chain of tasks saved as a template to add to a folder |
| Gantt chart | A project laid out in time | A folder view with bars from start to due, dependencies as arrows, dragging to change dates and linking to add dependencies |
| Checklist progress | How far a description's checklist has got | A badge saying "☑ 2/3", the next step in a details panel with "Done", turning a checklist into tasks |
| Priorities and quadrants | Tasks sorted by importance and urgency | Priorities as tags, a folder view with the four quadrants |

## Stats

The stars, downloads (of `plugin.zip` across its latest 100 Releases) and latest Release date in NextTodo's community list are counted by each server from GitHub itself, once a day; they are not kept in this repository.

## Blocklist

`blocked.json` lists only versions of plugins confirmed to be malicious. A version on it can't be installed; where it is installed, NextTodo turns it off on every device at its daily check for updates, saying why.

```json
{ "id": "owner/name", "versions": ["1.2.0"], "reason": { "zh": "……", "en": "……" } }
```

`["*"]` in `versions` is every version. If a plugin does something malicious, open an issue saying which plugin and version, and what it does.
