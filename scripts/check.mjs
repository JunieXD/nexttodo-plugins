// Checks a pull request to the list (README.md#加进列表): plugins.json and blocked.json are as NextTodo reads
// them, and each plugin added or changed has a latest Release whose plugin.zip passes
// `nexttodo-plugin check --strict` and says what its entry says. Run with the commit merging the pull
// request into the list; it only reads that commit's files.
//
// With `--author <login> --title <file>` (the merge workflow), it then decides whether the pull request
// may be merged without a maintainer (NextTodo's docs/design/plugins.md#安装和更新, 自动合并) and, if so,
// writes the merge commit's title to the file; otherwise it says why and writes nothing.

import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const { positionals: [merged], values: args } = parseArgs({ allowPositionals: true, options: { author: { type: "string" }, title: { type: "string" } } });
const problems = [];
const problem = (text) => problems.push(text);

const CATEGORIES = ["view", "focus", "habit", "stats", "reminder", "integration", "theme", "tool"];
const SCREENS = ["phone", "computer"];

const object = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const only = (v, keys) => object(v) && Object.keys(v).every((k) => keys.includes(k));
/** In Chinese and English both, as the rules for plugins want (NextTodo's docs/design/plugins.md#开发规范). */
const localized = (v) => only(v, ["zh", "en"]) && typeof v.zh === "string" && v.zh.trim() !== "" && typeof v.en === "string" && v.en.trim() !== "";
const set = (v, of, most) => Array.isArray(v) && v.length > 0 && v.length <= most && new Set(v).size === v.length && v.every((x) => of.includes(x));

/** Whether `v` is a day that exists, `YYYY-MM-DD`: `Date` takes 2026-02-30 as March 2nd. */
function day(v) {
  const d = new Date(`${v}T00:00:00Z`);
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}

/** What is wrong with list entry `p`, as NextTodo reads them. */
function entry(p) {
  const at = object(p) && typeof p.id === "string" ? p.id : JSON.stringify(p);
  if (!only(p, ["id", "name", "description", "author", "categories", "screens", "added"])) return problem(`${at}: 只能有 id、name、description、author、categories、screens、added`);
  if (!/^[a-z0-9-]+\/[a-z0-9._-]+$/.test(p.id)) problem(`${at}: id 是 GitHub 仓库“所有者/仓库名”，全部小写`);
  if (!localized(p.name)) problem(`${at}: name 要有中文和英文（zh、en）`);
  if (!localized(p.description)) problem(`${at}: description 要有中文和英文（zh、en）`);
  const url = p.author?.url;
  if (!only(p.author, ["name", "url"]) || typeof p.author.name !== "string" || (url !== undefined && !/^https:\/\/\S+$/.test(url)))
    problem(`${at}: author 是 {name, url}，url 可以不写，写了要是 https 地址`);
  if (!set(p.categories, CATEGORIES, 3)) problem(`${at}: categories 是 1 到 3 个分类：${CATEGORIES.join("、")}`);
  if (!set(p.screens, SCREENS, 2)) problem(`${at}: screens 是 phone、computer 中的一个或两个`);
  if (!day(p.added)) problem(`${at}: added 是加入的日期，如 2026-12-10`);
}

/** What is wrong with blocklist entry `b`. */
function blocked(b) {
  const at = object(b) && typeof b.id === "string" ? b.id : JSON.stringify(b);
  if (!only(b, ["id", "versions", "reason"])) return problem(`${at}: 停用名单的每项只能有 id、versions、reason`);
  if (!/^[a-z0-9-]+\/[a-z0-9._-]+$/.test(b.id)) problem(`${at}: id 是 GitHub 仓库“所有者/仓库名”，全部小写`);
  if (!Array.isArray(b.versions) || !b.versions.length || !b.versions.every((v) => typeof v === "string" && v !== "")) problem(`${at}: versions 是版本号的列表，["*"] 是所有版本`);
  if (!localized(b.reason)) problem(`${at}: reason 要有中文和英文（zh、en）`);
}

const read = (file, commit) => JSON.parse(execFileSync("git", ["show", `${commit}:${file}`], { encoding: "utf8" }));
const base = `${merged}^1`;

const changed = execFileSync("git", ["diff", "--name-only", base, merged], { encoding: "utf8" }).split("\n").filter(Boolean);
if (changed.some((f) => f !== "plugins.json")) problem(`这个 PR 只应改 plugins.json，还改了：${changed.filter((f) => f !== "plugins.json").join("、")}`);

const list = read("plugins.json", merged);
if (!object(list) || !Array.isArray(list.plugins)) problem('plugins.json 是 {"plugins": [...]}');
const plugins = Array.isArray(list?.plugins) ? list.plugins : [];
/** The entries written right, whose plugins can be looked at. */
const right = plugins.filter((p) => {
  const before = problems.length;
  entry(p);
  return problems.length === before;
});
const ids = plugins.map((p) => p?.id);
for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) problem(`${id}: 列了两次`);
const block = read("blocked.json", merged);
if (!object(block) || !Array.isArray(block.blocked)) problem('blocked.json 是 {"blocked": [...]}');
(Array.isArray(block?.blocked) ? block.blocked : []).forEach(blocked);

/** GitHub's answer to API `path`, with this run's token; at the address Actions gives. */
async function github(path) {
  const res = await fetch(`${process.env.GITHUB_API_URL}${path}`, { headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`${path}: GitHub 回答 ${res.status}`);
  return res.json();
}

/** Checks plugin `p`'s latest Release against its entry. */
async function released(p) {
  const release = await github(`/repos/${p.id}/releases/latest`);
  const asset = release.assets.find((a) => a.name === "plugin.zip");
  if (!asset) return problem(`${p.id}: 最新的 Release ${release.tag_name} 没有附件 plugin.zip`);
  const zip = join(mkdtempSync(join(tmpdir(), "plugin-")), "plugin.zip");
  writeFileSync(zip, Buffer.from(await (await fetch(asset.browser_download_url)).arrayBuffer()));
  try {
    execFileSync("npx", ["--yes", "--package", "@nexttodo/plugin@1", "nexttodo-plugin", "check", "--strict", zip], { stdio: "inherit", env: { ...process.env, LANG: "zh_CN.UTF-8" } });
  } catch {
    return problem(`${p.id}: ${release.tag_name} 的 plugin.zip 没通过 nexttodo-plugin check --strict（见上面的输出）`);
  }
  const m = JSON.parse(execFileSync("unzip", ["-p", zip, "plugin.json"], { encoding: "utf8" }));
  if (release.tag_name.replace(/^v/, "") !== m.version) problem(`${p.id}: 标签 ${release.tag_name} 和 plugin.json 的 version ${m.version} 不一致`);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const sorted = (v) => [...(v ?? [])].sort();
  for (const field of ["name", "description"]) {
    if (!same({ zh: p[field]?.zh, en: p[field]?.en }, { zh: m[field]?.zh, en: m[field]?.en })) problem(`${p.id}: ${field} 和 ${release.tag_name} 的 plugin.json 不一致`);
  }
  if (!same({ name: p.author?.name, url: p.author?.url }, { name: m.author?.name, url: m.author?.url })) problem(`${p.id}: author 和 ${release.tag_name} 的 plugin.json 不一致`);
  for (const field of ["categories", "screens"]) {
    if (!same(sorted(p[field]), sorted(m[field]))) problem(`${p.id}: ${field} 和 ${release.tag_name} 的 plugin.json 不一致`);
  }
  return { zip, m };
}

const before = new Map(read("plugins.json", base).plugins.map((p) => [p.id, JSON.stringify(p)]));
/** The entries added or changed, with their checked Release. */
const changes = [];
for (const p of right.filter((p) => before.get(p.id) !== JSON.stringify(p))) {
  console.log(`检查 ${p.id}`);
  const release = await released(p).catch((e) => problem(`${p.id}: ${e.message}`));
  if (release) changes.push({ p, ...release });
}

if (problems.length) {
  for (const text of problems) console.error(`✗ ${text}`);
  process.exit(1);
}
console.log("✓ 列表的格式对，加进来和改过的插件都通过了检查");

/** Code fetched or built at run time, or reaching out of the plugin's frame; by text, so lookalikes count too. */
const RISKY = /\beval\s*\(|\bnew\s+Function\b|\bimport\s*\(|<script\b[^>]*\ssrc\s*=|\b(?:window|self|globalThis)\.(?:top|parent|opener)\b|(?<![\w$.])(?:top|parent|opener)\s*\.|\b(?:window|document|self|globalThis)\.location\b|\blocation\s*\.\s*(?:href|assign|replace|reload)\b|(?<![\w$.])location\s*=(?!=)/;

/** Why the pull request by `author` needs a maintainer; empty when it may be merged as it is. */
async function needsMaintainer(author) {
  const reasons = [];
  if (!changes.length) reasons.push("没有加进或改动哪一项");
  const removed = [...before.keys()].filter((id) => !ids.includes(id));
  if (removed.length) reasons.push(`删掉了 ${removed.join("、")}`);
  const blockedIds = block.blocked.map((b) => b.id);
  const names = (p) => [p.name.zh, p.name.en].map((n) => n.trim().toLowerCase());
  for (const { p, zip, m } of changes) {
    // The Chinese name goes into the merge commit's title, which can't carry control characters.
    if (/\p{Cc}/u.test(p.name.zh)) reasons.push(`${p.id}: 中文名里有控制字符`);
    if (p.id.split("/")[0] !== author.toLowerCase()) reasons.push(`${p.id}: 仓库所有者不是提 PR 的 ${author}`);
    if (blockedIds.includes(p.id)) reasons.push(`${p.id}: 在停用名单上`);
    if (m.network?.length || m.permissions?.includes("network")) reasons.push(`${p.id}: 要联网`);
    // All files, not chosen by name: unzip takes names as wildcards, so a file could slip past a list.
    const risky = execFileSync("unzip", ["-p", zip], { encoding: "latin1", maxBuffer: 64 << 20 }).match(RISKY);
    if (risky) reasons.push(`${p.id}: 包里有 ${risky[0]}`);
    const others = plugins.filter((o) => o.id !== p.id).flatMap(names);
    if (names(p).some((n) => others.includes(n))) reasons.push(`${p.id}: 名字和列表里别的插件相同`);
  }
  const days = (Date.now() - Date.parse((await github(`/users/${author}`)).created_at)) / 86_400_000;
  if (days < 30) reasons.push(`${author} 的 GitHub 账号注册不满 30 天`);
  return reasons;
}

if (args.author) {
  const reasons = await needsMaintainer(args.author);
  const title = changes.map(({ p }) => (before.has(p.id) ? `更新${p.name.zh}的介绍（${p.id}）` : `加入${p.name.zh}（${p.id}）`)).join("和");
  // The title reaches `gh pr merge` through an environment variable, which has a size limit.
  if (title.length > 1000) reasons.push("合并的标题超过 1000 字");
  if (reasons.length) {
    for (const text of reasons) console.log(`· 留给维护者：${text}`);
  } else {
    writeFileSync(args.title, title);
    console.log(`✓ 可以自动合并：${title}`);
  }
}
