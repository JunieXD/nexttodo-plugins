# NextTodo 社区插件

[English](README.en.md)

[NextTodo](https://github.com/JunieXD/NextTodo) 在“设置 → 插件 → 添加插件”里列出的社区插件，来自这里的 `plugins.json`。

**社区插件，未经审核，请只安装你信任的作者的插件。** 加进列表时只检查格式和开发规范，不检查插件做了什么。

## 加进列表

1. 插件放在自己的公开 GitHub 仓库里，最新的 Release 带着附件 `plugin.zip`，用[插件模板](https://github.com/JunieXD/nexttodo-plugin-template)打标签时会自动发。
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
3. 提 PR 前，先用最新的检查工具查一遍最新 Release 的 `plugin.zip`：`npx --yes @nexttodo/plugin@latest check --strict plugin.zip`。提 PR 后，GitHub Actions 会做同样的检查，再核对上面这些字段，几分钟内在 PR 上给出结果；没过的按提示改好（要改插件的，先发新的 Release），再往 PR 推一个提交，就会重新检查。GitHub 新注册的账号第一次提 PR，要等维护者同意才会跑。
4. 检查过了的（草稿等转成正式的 PR 之后），同时满足这些就自动合并：插件不联网；整个包里按文本搜不到 `eval`、`new Function`、`import(`、带 `src` 的 `<script>`、`window.top`/`parent`/`opener`、`window.location`、`location.href` 这类写法；名字和列表里别的插件不同；只加或改自己仓库的那一项，插件不在停用名单上（哪怕只停用了旧版本）；提 PR 的 GitHub 账号注册满 30 天。不满足的由维护者看过再合并，不用另外做什么。

之后发新版本不用再改这里：NextTodo 自己去仓库取最新的 Release。名字、介绍这些变了，再提一个 PR 改这一项。用了 `nt.experimental` 的插件不收。

## 大家想要的插件

NextTodo 的用户提过、还没人做的插件。想做哪个，先开一个 issue 说一声，免得撞车；做好了按上面的步骤加进列表。

| 插件 | 想要什么 | 大致做法 |
|---|---|---|
| 计时 | 做事前点开始，做完点结束，记下每个事项花了多久 | 详情面板放开始和结束，“接下来”顶部显示正在计时的，在这台设备上完成正在计时的事项时后台停表，一个页面看统计 |
| 便签墙 | 一个文件夹的事项摊成卡片，看得到描述 | 文件夹视图，卡片里用 `<nt-markdown>` 显示描述，就地编辑；钉住的放在“接下来”顶部 |
| 复习计划 | 按遗忘曲线安排复习 | 用依赖串起一串复习事项，每个截止在前置完成后 1、1、2、3、8、15 天（`due_after`）；再推广成把一串事项存成模板，在文件夹里从模板添加 |
| 甘特图 | 按时间看一个项目 | 文件夹视图，横条从开始画到截止，依赖画成箭头，拖动改日期，连线加依赖 |
| 清单进度 | 看描述里的清单做到哪了 | 小标签写“☑ 2/3”，详情面板写下一步、带“完成这步”，能把清单拆成事项 |
| 优先级和四象限 | 按重要和紧急排事项 | 用标签打优先级，文件夹视图画四象限 |

## 统计

NextTodo 的社区列表显示的星标、下载量（最近 100 个 Release 里 `plugin.zip` 的下载次数之和）和最新 Release 的发布时间，由各个服务端自己去 GitHub 数，一天更新一次，不存在这个仓库里。

## 停用名单

`blocked.json` 只记确认是恶意的插件版本。名单上的版本装不上；已经装着的，NextTodo 每天检查更新时把它在各台设备上停用，并写明原因。

```json
{ "id": "所有者/仓库名", "versions": ["1.2.0"], "reason": { "zh": "……", "en": "……" } }
```

`versions` 写 `["*"]` 是所有版本。发现插件有恶意行为，请提 issue，写清是哪个插件、哪个版本、做了什么。
