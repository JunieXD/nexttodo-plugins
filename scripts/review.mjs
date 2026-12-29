// The list's rules (README.md#加进列表; NextTodo's docs/design/plugins/install.md, 自动审查): what is wrong
// with a change to the plugins' files, and whether it may be merged without a maintainer. Shared by check.mjs,
// which pull requests run, merge.mjs, which merges them, and cli.mjs, the authors' self-check, so all say the same.

import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { strFromU8, unzipSync } from "fflate";

/** The categories of the plugin API the list checks against, as NextTodo knows them. */
const CATEGORIES = createRequire(import.meta.url)("@nexttodo/plugin/plugin.schema.json").$defs.Category.enum;
const SCREENS = ["phone", "computer"];
const MOST_CHANGES = 5;
const MOST_ZIP_BYTES = 20 * 1024 * 1024;
export const SELF_CHECK = "npx --yes --allow-git=root github:JunieXD/nexttodo-plugins check <所有者/仓库名>";

/** Code fetched or built at run time, or reaching out of the plugin's frame; by text, so lookalikes count too. A method named
 * import (`t.import(n)`) loads nothing; after a spread (`...import(`) it is the real one. A bare `parent.` or `top.` is
 * mostly a variable of the plugin's own (`parent.id`), so it counts only with what lets a frame of another
 * origin, as a plugin's is, act on a window or reach the ones in it: the rest of the real one throws or does no harm. */
const RISKY = /\beval\s*\(|\bnew\s+Function\b|(?<![^.]\.)\bimport\s*\(|<script\b[^>]*\ssrc\s*=|\b(?:window|self|globalThis)\s*\.\s*(?:top|parent|opener)\b|(?<![\w$.])(?:top|parent|opener)(?:\s*\.(?:top|parent|opener))*\s*\.\s*(?:postMessage|location|close|frames|window|self)\b|\b(?:window|document|self|globalThis)\.location\b|\blocation\s*\.\s*(?:href|assign|replace|reload)\b|(?<![\w$.])location\s*=(?!=)/g;

/** Programs and scripts for the system to run, by file name. */
const PROGRAM_FILE = /\.(?:exe|msi|dll|scr|com|bat|cmd|ps1|vbs|sh|bash|zsh|command|py|pyw|rb|pl|jar|apk|dmg|pkg|deb|rpm|appimage)$/i;
/** What base64 may be wrapped by, also `\n` written out in a string. */
const BREAK = /\s|\\[rn]/g;
/** The class id an MSI has at its root: old Word and Excel files start with the same bytes as it. */
const MSI_CLASS = Buffer.from("84100c0000000000c000000000000046", "hex");

/** Whether `data` starts as a program does: Windows (PE, MSI), Linux (ELF) or Mac (Mach-O). */
function isProgram(data) {
  const b = Buffer.from(data);
  if (b.length < 64) return false;
  if (b.toString("latin1", 0, 2) === "MZ") {
    const pe = b.readUInt32LE(60);
    return b.toString("latin1", pe, pe + 4) === "PE\0\0";
  }
  const head = b.toString("hex", 0, 4);
  if (head === "d0cf11e0") return b.includes(MSI_CLASS);
  return ["7f454c46", "cffaedfe", "cefaedfe", "cafebabe"].includes(head);
}

/** The base64 in `data` long enough for `isProgram` (64 bytes). Split rather than matched: a match of megabytes overflows the
 * regular expression's stack. */
const base64In = (data) => strFromU8(data, true).replace(BREAK, "").split(/[^A-Za-z0-9+/]/).filter((text) => text.length >= 88);

/** The files of a package that are programs or carry one in base64: once the user runs it, nothing of the plugin's
 * sandbox or permissions holds it. */
export const programsIn = (files) =>
  Object.keys(files).filter(
    (name) =>
      PROGRAM_FILE.test(name) ||
      isProgram(files[name]) ||
      base64In(files[name]).some((text) => isProgram(Buffer.from(text, "base64"))),
  );

const object = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const only = (v, keys) => object(v) && Object.keys(v).every((k) => keys.includes(k));
/** In Chinese and English both, as the rules for plugins want (NextTodo's docs/design/plugins/develop.md#开发规范). */
const localized = (v) => only(v, ["zh", "en"]) && typeof v.zh === "string" && v.zh.trim() !== "" && typeof v.en === "string" && v.en.trim() !== "";
const set = (v, of, most) => Array.isArray(v) && v.length > 0 && v.length <= most && new Set(v).size === v.length && v.every((x) => of.includes(x));
const OWNER_REPO = "[a-z0-9-]+/[a-z0-9._-]+";
const ID = new RegExp(`^${OWNER_REPO}$`);
/** A plugin's file in the list, `plugins/<owner>/<repo>.json`: its path is its `id`. */
const ENTRY = new RegExp(`^plugins/(${OWNER_REPO})\\.json$`);
export const pathOf = (id) => `plugins/${id}.json`;
/** A name without what hardly tells it from another: case, width, spaces and punctuation. */
const bare = (name) => name.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") || name;
/** NextTodo's built-in plugins' names in either language (docs/design/plugins.md#内置插件). */
const BUILT_IN = ["日历", "Calendar", "农历", "Lunar calendar", "节假日", "Holidays", "倒数日", "Countdown", "AI 整理", "AI", "每日汇总", "Daily digest", "附件", "Attachments", "回顾", "Recap", "写入系统日历", "Add to system calendar", "隐私锁", "Privacy lock", "日历订阅", "Calendar subscription", "邮件和推送", "Email and push"].map(bare);

/** What has users take a plugin for NextTodo's own, or for one it vouches for (NextTodo's docs/design/plugins/install.md#官方插件). Words for
 * being official or looked over, wherever they stand; */
const VOUCHED = ["官方", "原厂", "第一方", "认证", "已验证", "受信任", "审核", "编辑推荐", "编辑精选", "official", "first-party", "verified", "certified", "trusted", "endorsed", "approved", "editor's choice", "staff pick"];
/** in a name, an author, a link or a repository, words for a part of the app too; */
const PART = ["官网", "正版", "授权", "内置", "内建", "自带", "预装", "原生", "默认", "客服", "authorized", "authorised", "built-in", "preinstalled", "default"];
/** as the whole of an author's name, words for those in charge; */
const IN_CHARGE = ["系统", "作者", "开发者", "开发组", "开发团队", "团队", "维护者", "管理员", "system", "author", "developer", "developers", "dev team", "team", "staff", "maintainer", "admin", "administrator", "support"];
/** and in a description, which may well speak of NextTodo, words that make the plugin NextTodo's. */
const BY_US = ["JunieXD", "by NextTodo", "by the NextTodo", ...["团队", "作者", "开发", "出品", "制作", "推荐", "精选", "内置", "自带", "预装", "team", "built-in"].flatMap((w) => [`NextTodo ${w}`, `NextTodo 的${w}`, `NextTodo's ${w}`])];
/** The mark of something verified. */
const TICK = /[✓✔☑✅🗸🗹]/u;
/** Letters of the Cyrillic and Greek alphabets, and the Latin ones they pass for. */
const ALIKE = new Map(Array.from("АВЕЅІЈКМНОРСТУХаеѕіјорсухԁΑΒΕΖΗΙΚΜΝΟΡΤΥΧαινορτυ", (c, i) => [c, "ABESIJKMHOPCTYXaesijopcyxdABEZHIKMNOPTYXaivoptu"[i]]));
/** The letters of `text` by their looks: without case, accents, widths and what is between them, 0 as o, and 1 and l as i. */
const plain = (text) => text.normalize("NFKD").replace(/[Α-ωЀ-ԯ]/g, (c) => ALIKE.get(c) ?? c).toLowerCase().replaceAll("0", "o").replace(/[1l|]/g, "i").replace(/\P{L}/gu, "");
/** Where the first part of a link's path is whose the repositories are. */
const HOSTS = /^(?:www\.)?(?:github|gitee|gitlab|gitcode|atomgit)\.com$/i;

/** What of entry `p` would have users take it for NextTodo's own, or for one it vouches for, each as told to its author. */
function misleading(p) {
  const [owner, repo] = p.id.split("/");
  // Its own: no one else has a repository there.
  if (owner === "juniexd") return [];
  // One that says it is not official is as clear as can be.
  const said = (text, words) => {
    const letters = plain(text.replace(/非官方|unofficial/gi, " "));
    return words.filter((w) => letters.includes(plain(w))).map((w) => `“${w}”`);
  };
  const tick = (text) => (TICK.test(text) ? ["对勾"] : []);
  const name = `${p.name.zh}\n${p.name.en}`;
  const about = `${p.description.zh}\n${p.description.en}`;
  const { name: author, url = "" } = p.author;
  // As it is written: read as an address, its letters are gone where they aren't Latin.
  const [, host, whose] = url.match(/^https:\/\/([^/?#]*)\/?([^/?#]*)/) ?? ["", "", ""];
  const ours = [...VOUCHED, ...PART, "NextTodo", "JunieXD"];
  const found = {
    名字: [...said(name, ours), ...tick(name)],
    作者: [...said(author, ours), ...IN_CHARGE.filter((w) => plain(w) === plain(author)).map((w) => `“${w}”`), ...tick(author)],
    作者的链接: said(HOSTS.test(host) ? whose : host, ours),
    // Made for it isn't made by it.
    介绍: said(about.replace(/[为给] ?NextTodo/gi, " "), [...VOUCHED, ...BY_US]),
    // Named after what it is for, as the template has it.
    仓库名: [...said(owner, ours), ...said(repo, [...VOUCHED, ...PART, "JunieXD"])],
  };
  return Object.entries(found).filter(([, what]) => what.length).map(([where, what]) => `${where}里有${what.join("、")}`);
}

/** Whether `v` is a day that exists, `YYYY-MM-DD`: `Date` takes 2026-02-30 as March 2nd. */
function day(v) {
  const d = new Date(`${v}T00:00:00Z`);
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}

/** What is wrong with the entry `p` of plugin `at`, as NextTodo reads them. */
function entryProblems(at, p) {
  if (!only(p, ["name", "description", "author", "categories", "screens", "added"])) return [`${pathOf(at)}: 只能有 name、description、author、categories、screens、added`];
  const url = p.author?.url;
  return [
    !localized(p.name) && `${at}: name 要有中文和英文（zh、en）`,
    !localized(p.description) && `${at}: description 要有中文和英文（zh、en）`,
    (!only(p.author, ["name", "url"]) || typeof p.author.name !== "string" || (url !== undefined && !/^https:\/\/\S+$/.test(url))) &&
      `${at}: author 是 {name, url}，url 可以不写，写了要是 https 地址`,
    !set(p.categories, CATEGORIES, 3) && `${at}: categories 是 1 到 3 个分类：${CATEGORIES.join("、")}`,
    !set(p.screens, SCREENS, 2) && `${at}: screens 是 phone、computer 中的一个或两个`,
    !day(p.added) && `${at}: added 是加入的日期，如 2026-12-10`,
  ].filter(Boolean);
}

/** The list's entries in `files`, the plugins' files by path (`null`: not a regular file), each with its `id`; and
 * what is wrong with them. */
export function entriesOf(files) {
  const entries = [];
  const problems = [];
  for (const [path, text] of Object.entries(files)) {
    const id = path.match(ENTRY)?.[1];
    if (!id) {
      problems.push(`${path}: 插件的文件是 plugins/<所有者>/<仓库名>.json，全部小写`);
      continue;
    }
    if (text === null) {
      problems.push(`${path}: 要是普通文件，不能是符号链接或子模块`);
      continue;
    }
    let entry;
    try {
      entry = JSON.parse(text);
    } catch {
      problems.push(`${path}: 不是有效的 JSON`);
      continue;
    }
    const wrong = entryProblems(id, entry);
    problems.push(...wrong);
    if (!wrong.length) entries.push({ id, ...entry });
  }
  return { entries, problems };
}

/** The plugins' files in this copy of the list by path, as `entriesOf` takes them. */
export function filesOnDisk() {
  const dir = new URL("../plugins/", import.meta.url);
  const paths = readdirSync(dir, { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => f.endsWith(".json"));
  return Object.fromEntries(paths.map((f) => [`plugins/${f}`, readFileSync(new URL(f, dir), "utf8")]));
}

export const entryText = (entry) => `${JSON.stringify(entry, null, 2)}\n`;
/** plugins.json, as NextTodo reads the list: `entries`, the latest added first. */
export function listText(entries) {
  const plugins = entries.toSorted((a, b) => b.added.localeCompare(a.added) || a.id.localeCompare(b.id));
  return `${JSON.stringify({ plugins }, null, 2)}\n`;
}

/** What is wrong with blocklist entry `b`. */
function blockedProblems(b) {
  const at = object(b) && typeof b.id === "string" ? b.id : JSON.stringify(b);
  if (!only(b, ["id", "versions", "reason"])) return [`${at}: 停用名单的每项只能有 id、versions、reason`];
  return [
    !ID.test(b.id) && `${at}: id 是 GitHub 仓库“所有者/仓库名”，全部小写`,
    (!Array.isArray(b.versions) || !b.versions.length || !b.versions.every((v) => typeof v === "string" && v !== "")) && `${at}: versions 是版本号的列表，["*"] 是所有版本`,
    !localized(b.reason) && `${at}: reason 要有中文和英文（zh、en）`,
  ].filter(Boolean);
}

/** GitHub API `path`; with `GITHUB_TOKEN` when there is one (Actions), anonymous otherwise. */
function request(path) {
  const token = process.env.GITHUB_TOKEN;
  return fetch(`${process.env.GITHUB_API_URL ?? "https://api.github.com"}${path}`, {
    headers: { accept: "application/vnd.github+json", ...(token && { authorization: `Bearer ${token}` }) },
  });
}

async function github(path) {
  const res = await request(path);
  if (!res.ok) throw new Error(`${path}: GitHub 回答 ${res.status}`);
  return res.json();
}

const releases = new Map();
/** Plugin `id`'s latest Release: its tag and `plugin.zip`, or `missing`: why there is none to check, and the fix.
 * Downloaded once a run. */
export function latestRelease(id) {
  if (!releases.has(id)) releases.set(id, download(id));
  return releases.get(id);
}

async function download(id) {
  const res = await request(`/repos/${id}/releases/latest`);
  if (res.status === 404) return { missing: { text: `找不到 ${id} 的 Release`, fix: "确认仓库名对、仓库是公开的，并且发过 Release（用插件模板打标签会自动发）" } };
  if (!res.ok) throw new Error(`/repos/${id}/releases/latest: GitHub 回答 ${res.status}`);
  const release = await res.json();
  const asset = release.assets.find((a) => a.name === "plugin.zip");
  if (!asset) return { missing: { text: `最新的 Release ${release.tag_name} 没有附件 plugin.zip`, fix: "用插件模板打标签发布 Release，它会带上 plugin.zip" } };
  if (asset.size > MOST_ZIP_BYTES) return { missing: { text: `${release.tag_name} 的 plugin.zip 超过 20 MB`, fix: "把包缩到 20 MB 以内（多半是图片太大），发新的 Release" } };
  const file = await fetch(asset.browser_download_url);
  if (!file.ok) throw new Error(`下载 ${id} 的 plugin.zip：GitHub 回答 ${file.status}`);
  return { tag: release.tag_name, zip: new Uint8Array(await file.arrayBuffer()) };
}

/** `nexttodo-plugin check` on `release`'s `plugin.zip`, with `--strict` for a plugin coming onto the list: whether it
 * passed, and what it said; once a run each way. One already on it only has to install: what it says against the
 * rules for plugins is a reminder, as the rules grow (NextTodo's docs/design/plugins/install.md, 自动审查). The tool
 * is run with node itself, not through npx, so it works on Windows too; found by the one file its package exports. */
export function checkRelease(release, strict) {
  release.checked ??= {};
  release.checked[strict] ??= run(release.zip, strict);
  return release.checked[strict];
}

/** Whether what `checkRelease` said has something against the rules: the tool lists each on a line of its own. */
export const remindsOf = (said) => said.split("\n").some((l) => l.startsWith("- "));

function run(zip, strict) {
  const bin = join(dirname(createRequire(import.meta.url).resolve("@nexttodo/plugin/plugin.schema.json")), "bin", "nexttodo-plugin.js");
  const dir = mkdtempSync(join(tmpdir(), "plugin-"));
  writeFileSync(join(dir, "plugin.zip"), zip);
  const options = { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, LANG: "zh_CN.UTF-8" } };
  try {
    const r = spawnSync(process.execPath, [bin, "check", ...(strict ? ["--strict"] : []), join(dir, "plugin.zip")], options);
    if (r.error) throw r.error;
    if (r.status === null) throw new Error(`nexttodo-plugin check 被 ${r.signal} 终止`);
    // What goes against the rules is on stderr, passed or not.
    return { passed: r.status === 0, said: `${r.stdout}${r.stderr}` };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** What is wrong when `release`'s tag isn't `v` and the version in its `plugin.json` `m`, with the fix; or null. */
export function versionProblem(release, m) {
  if (release.tag.replace(/^v/, "") === m.version) return null;
  return { text: `标签 ${release.tag} 和 plugin.json 的 version ${m.version} 不一致`, fix: "标签写成 v 加 plugin.json 的 version，重新发 Release" };
}

/** The files of a package that passed the check, by name, read as NextTodo reads them (crates/plugin-check
 * `unpack`): names in UTF-8 also where the zip doesn't say so, as the Mac's `zip` writes them; no folders nor the
 * Mac's `__MACOSX`; zipped with the one folder they are in, in that folder as their root. */
export function unpack(zip) {
  const files = unzipSync(zip, { filenameDecoder: strFromU8, filter: (f) => !/[/\\]$/.test(f.name) && !f.name.startsWith("__MACOSX/") });
  const folder = (name) => (name.includes("/") ? name.slice(0, name.indexOf("/")) : null);
  const names = Object.keys(files);
  const only = folder(names[0]);
  if (only === null || !names.every((name) => folder(name) === only)) return files;
  return Object.fromEntries(Object.entries(files).map(([name, data]) => [name.slice(only.length + 1), data]));
}
export const manifestOf = (files) => JSON.parse(strFromU8(files["plugin.json"]));
/** The HTML files plugin `m` runs: its pages, views, panels, menu items, dialogs, settings and background, as in
 * NextTodo's plugin check. The rest of a package (README, icons, images, sounds) is shown or played, never run. */
export function pagesOf(m) {
  const listed = [m.pages, m.views, m.panels, m.menus, m.dialogs].flatMap((list) => list ?? []).map((p) => p.file);
  return [...new Set([...listed, m.settings, m.background].filter(Boolean))];
}

/** Fixes for what the maintainer has to look at, by kind; `null`: nothing for the author to do. */
const FIX = {
  removed: "要下架自己的插件，维护者会处理；不是有意删的，把它加回来",
  owner: "只能加或改自己仓库的插件，替别人加的请作者自己提 PR；是你所在组织的仓库的，不用重新提，等维护者看",
  organization: null,
  blocked: null,
  // network_reason comes with network, as the manifest requires: the maintainer reads it.
  network: null,
  write: "只改自己建的事项的，建在插件自己的文件夹里就用不着 write（见开发文档“插件的文件夹”），去掉它，发新的 Release 再推一次；确实要改用户的事项的，维护者会看",
  share: null,
  risky: "用不着的话换个写法（比如刷新页面改成重新画），发新的 Release 再推一次；确实要用的，维护者会看",
  name: "换个名字：改 plugin.json 发新的 Release，再改插件的文件",
  misleading: "去掉这些：改 plugin.json 发新的 Release，再改插件的文件，在仓库名里的改仓库名；确实要写的（比如介绍里说的是别家的官方接口），维护者会看",
  control: "去掉中文名里的控制字符，发新的 Release，再改插件的文件",
  account: null,
  unread: null,
  nothing: "这个 PR 没有加进或改动哪个插件，用不着合并",
  title: "分成几个 PR 提",
};

/**
 * Reviews the change of the list from `before` to `after` (the plugins' files by path, as `entriesOf` takes them),
 * with `blocked` (blocked.json as read) and `changed`, the files the pull request changes, by GitHub user `author`.
 * `verdict`: `fail` (`problems` to fix), `maintainer` (`reasons` a maintainer has to look), or `merge`; `title` is
 * the merge commit's for the last two.
 * `lines` is the report, the same for the pull request and the self-check.
 */
export async function review({ before, after, blocked, changed, author }) {
  const problems = [];
  const lines = [];
  const problem = (text, fix) => problems.push({ text, fix });

  if (changed.includes("plugins.json")) problem("plugins.json 是合并时生成的，不用改", `只加或改 plugins/<所有者>/<仓库名>.json，自查给出它的内容：${SELF_CHECK}`);
  const others = changed.filter((f) => f !== "plugins.json" && !f.startsWith("plugins/"));
  if (others.length) problem(`这个 PR 只应改 plugins/ 里插件的文件，还改了：${others.join("、")}`, "把别的文件的改动去掉");
  const { entries: plugins, problems: wrong } = entriesOf(after);
  for (const text of wrong) problem(text);
  const ids = plugins.map((p) => p.id);
  if (!object(blocked) || !Array.isArray(blocked.blocked)) problem('blocked.json 要是有效的 JSON，写成 {"blocked": [...]}');
  for (const b of Array.isArray(blocked?.blocked) ? blocked.blocked : []) for (const text of blockedProblems(b)) problem(text);

  const was = new Map(entriesOf(before).entries.map((p) => [p.id, JSON.stringify(p)]));
  const changes = plugins.filter((p) => was.get(p.id) !== JSON.stringify(p));
  if (changes.length > MOST_CHANGES) problem(`一个 PR 最多加或改 ${MOST_CHANGES} 项，这个有 ${changes.length} 项`, "分成几个 PR 提");

  /** The added or changed entries whose latest Release passed, with its files. */
  const checked = [];
  for (const p of changes.length > MOST_CHANGES ? [] : changes) {
    const release = await latestRelease(p.id);
    if (release.missing) {
      problem(`${p.id}: ${release.missing.text}`, release.missing.fix);
      continue;
    }
    const listed = was.has(p.id);
    const { passed, said } = checkRelease(release, !listed);
    lines.push(`检查 ${p.id}（${release.tag}）`, ...said.trimEnd().split("\n").map((l) => `  ${l}`));
    if (!passed) {
      problem(`${p.id}: ${release.tag} 的 plugin.zip ${listed ? "装不上" : "没通过 nexttodo-plugin check --strict"}（见上面）`, "按上面的提示改好插件，发新的 Release");
      continue;
    }
    if (listed && remindsOf(said)) lines.push("  已经在列表里的插件，不合开发规范的只提醒，不挡合并；发下一个版本时改好");
    const files = unpack(release.zip);
    const programs = programsIn(files);
    if (programs.length) {
      problem(
        `${p.id}: ${release.tag} 的 plugin.zip 带着可执行文件：${programs.join("、")}`,
        "插件包里不能带程序和脚本（EXE、安装包等），写成 base64 放进页面的也算。把它放到仓库的 Release 里，由 GitHub Actions 从源码构建，插件里用 nt.ui.openUrl 打开下载页；改好发新的 Release",
      );
    }
    const m = manifestOf(files);
    const mismatch = (field) => problem(`${p.id}: ${field} 和 ${release.tag} 的 plugin.json 不一致`, `插件的文件照自查命令给出的写（${SELF_CHECK}），或者改 plugin.json 后发新的 Release`);
    const version = versionProblem(release, m);
    if (version) problem(`${p.id}: ${version.text}`, version.fix);
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const sorted = (v) => [...(v ?? [])].sort();
    for (const field of ["name", "description"]) if (!same({ zh: p[field]?.zh, en: p[field]?.en }, { zh: m[field]?.zh, en: m[field]?.en })) mismatch(field);
    if (!same({ name: p.author?.name, url: p.author?.url }, { name: m.author?.name, url: m.author?.url })) mismatch("author");
    for (const field of ["categories", "screens"]) if (!same(sorted(p[field]), sorted(m[field]))) mismatch(field);
    checked.push({ p, m, files });
  }

  if (problems.length) {
    for (const { text, fix } of problems) lines.push(`✗ ${text}`, ...(fix ? [`  改法：${fix}`] : []));
    return { verdict: "fail", lines };
  }
  lines.push("✓ 列表的格式对，加进来和改过的插件都通过了检查");

  const reasons = [];
  const reason = (kind, text) => reasons.push({ text, fix: FIX[kind] });
  if (!changes.length) reason("nothing", "没有加进或改动哪一项");
  const removed = [...was.keys()].filter((id) => !ids.includes(id));
  if (removed.length) reason("removed", `删掉了 ${removed.join("、")}`);
  // By path, not by the entries that changed: a file of someone else's swapped for an equal one still counts.
  for (const path of changed.filter((f) => f.startsWith("plugins/") && f.split("/")[1] !== author.toLowerCase())) {
    reason("owner", `${path}: 不是提 PR 的 ${author} 的仓库`);
  }
  const blockedIds = blocked.blocked.map((b) => b.id);
  const names = (p) => [p.name.zh, p.name.en].map(bare);
  for (const { p, m, files } of checked) {
    // The Chinese name goes into the merge commit's title, which can't carry control characters.
    if (/\p{Cc}/u.test(p.name.zh)) reason("control", `${p.id}: 中文名里有控制字符`);
    if (blockedIds.includes(p.id)) reason("blocked", `${p.id}: 在停用名单上`);
    if (m.network?.length || m.permissions?.includes("network")) reason("network", `${p.id}: 要联网`);
    if (m.permissions?.includes("write")) reason("write", `${p.id}: 要改事项和文件夹（write）`);
    if (m.permissions?.includes("share")) reason("share", `${p.id}: 要管理共享（share），能把文件夹共享给别人`);
    for (const file of pagesOf(m)) {
      // Named in the zip in a way unpack doesn't read as NextTodo does (an extra field, say).
      if (!files[file]) {
        reason("unread", `${p.id}: 读不到页面 ${file}`);
        continue;
      }
      const risky = new Set(strFromU8(files[file]).match(RISKY));
      if (risky.size) reason("risky", `${p.id}: ${file} 里有 ${[...risky].join("、")}`);
    }
    const taken = plugins.filter((o) => o.id !== p.id).flatMap(names);
    if (names(p).some((n) => BUILT_IN.includes(n))) reason("name", `${p.id}: 名字和内置插件相同`);
    else if (names(p).some((n) => taken.includes(n))) reason("name", `${p.id}: 名字和列表里别的插件相同`);
    const claims = misleading(p);
    if (claims.length) reason("misleading", `${p.id}: ${claims.join("，")}，会让人以为是 NextTodo 做的或认可的`);
  }
  const account = await github(`/users/${author}`);
  // An author already in the list was let in by a maintainer or by this check, so the account age no longer matters.
  const listed = [...was.keys()].some((id) => id.split("/")[0] === author.toLowerCase());
  // Only the self-check meets an organization here: it takes the repository's owner for the author.
  if (account.type === "Organization") reason("organization", `${author} 是组织，PR 由成员提，和仓库所有者对不上`);
  else if (!listed && (Date.now() - Date.parse(account.created_at)) / 86_400_000 < 30) reason("account", `${author} 的 GitHub 账号注册不满 30 天`);
  const title = changes.map((p) => (was.has(p.id) ? `更新${p.name.zh}的介绍（${p.id}）` : `加入${p.name.zh}（${p.id}）`)).join("和");
  // The title reaches `gh pr merge` through an environment variable, which has a size limit.
  if (title.length > 1000) reason("title", "合并的标题超过 1000 字");

  if (reasons.length) {
    for (const { text, fix } of reasons) lines.push(`· 要维护者看：${text}`, `  ${fix ? `改法：${fix}` : "你不用做什么，维护者会看"}`);
    return { verdict: "maintainer", lines, title };
  }
  lines.push(`✓ 可以自动合并：${title}`);
  return { verdict: "merge", lines, title };
}
