# NextTodo community plugins

[简体中文](README.md)

The community plugins [NextTodo](https://github.com/JunieXD/NextTodo) lists in Settings → Plugins → Add plugin come from `plugins.json` here.

**Community plugins are not reviewed. Only install plugins from authors you trust.** A plugin added to the list is checked for its format and the rules for plugins, not for what it does.

## Adding a plugin

1. Keep the plugin in a GitHub repository of its own, its latest Release with a `plugin.zip` asset; the [plugin template](https://github.com/JunieXD/nexttodo-plugin-template) makes one for each tag.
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
3. GitHub Actions downloads the latest Release's `plugin.zip`, runs `nexttodo-plugin check --strict` and compares the fields above. Once it passes, the pull request is merged.

New versions need nothing here: NextTodo takes the latest Release from the repository itself. When the name, description or the like change, open another pull request changing the entry. Plugins using `nt.experimental` aren't taken.

## Blocklist

`blocked.json` lists only versions of plugins confirmed to be malicious. A version on it can't be installed; where it is installed, NextTodo turns it off on every device at its daily check for updates, saying why.

```json
{ "id": "owner/name", "versions": ["1.2.0"], "reason": { "zh": "……", "en": "……" } }
```

`["*"]` in `versions` is every version. If a plugin does something malicious, open an issue saying which plugin and version, and what it does.
