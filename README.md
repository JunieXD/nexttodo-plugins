# NextTodo 社区插件

[English](README.en.md)

[NextTodo](https://github.com/JunieXD/NextTodo) 在“设置 → 插件 → 添加插件”里列出的社区插件，来自这里的 `plugins.json`。

**社区插件，未经审核，请只安装你信任的作者的插件。** 加进列表时只检查格式和开发规范，不检查插件做了什么。

## 加进列表

1. 插件放在自己的 GitHub 仓库里，最新的 Release 带着附件 `plugin.zip`，用[插件模板](https://github.com/JunieXD/nexttodo-plugin-template)打标签时会自动发。
2. 提一个 PR，只改 `plugins.json`，在 `plugins` 里加一项：

   ```json
   {
     "id": "你的用户名/仓库名",
     "name": { "zh": "番茄钟", "en": "Pomodoro" },
     "description": { "zh": "……", "en": "……" },
     "author": { "name": "你的名字", "url": "https://example.com" },
     "categories": ["focus"],
     "screens": ["phone", "computer"],
     "added": "2026-12-10"
   }
   ```

   - `id` 是仓库的 `所有者/仓库名`，全部小写。
   - `name`、`description`、`author`、`categories`、`screens` 和最新 Release 里的 `plugin.json` 一样；`url` 可以不写。
   - `added` 是加入列表的日期，新加入的排在前面。
3. GitHub Actions 会下载最新 Release 的 `plugin.zip`，跑 `nexttodo-plugin check --strict`，核对上面这些字段。过了就合并。

之后发新版本不用再改这里：NextTodo 自己去仓库取最新的 Release。名字、介绍这些变了，再提一个 PR 改这一项。用了 `nt.experimental` 的插件不收。

## 停用名单

`blocked.json` 只记确认是恶意的插件版本。名单上的版本装不上；已经装着的，NextTodo 每天检查更新时把它在各台设备上停用，并写明原因。

```json
{ "id": "所有者/仓库名", "versions": ["1.2.0"], "reason": { "zh": "……", "en": "……" } }
```

`versions` 写 `["*"]` 是所有版本。发现插件有恶意行为，请提 issue，写清是哪个插件、哪个版本、做了什么。
