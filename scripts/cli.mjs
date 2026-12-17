#!/usr/bin/env node
// The authors' self-check (README.md#加进列表): `npx --yes --allow-git=root github:JunieXD/nexttodo-plugins check
// <owner/repo>`; npm 12 fetches nothing from git without `--allow-git`.
// Makes the list entry from the repository's latest Release, then reviews adding it to the list as it is on
// main (npx fetched this package from main) by the rules a pull request gets, so the author knows before
// opening one.

import { readFileSync } from "node:fs";
import { latestRelease, manifestOf, review, SELF_CHECK, strictCheck, unpack, versionProblem } from "./review.mjs";

const [command, repo] = process.argv.slice(2);
const id = repo?.replace(/^https:\/\/github\.com\//i, "").replace(/\/$/, "").toLowerCase() ?? "";
if (command !== "check" || !/^[a-z0-9-]+\/[a-z0-9._-]+$/.test(id)) {
  console.error(`用法：${SELF_CHECK}`);
  process.exit(2);
}
const list = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
const before = list("plugins.json");

const release = await latestRelease(id);
if (release.missing) {
  console.log(`✗ ${id}: ${release.missing.text}\n  改法：${release.missing.fix}`);
  process.exit(1);
}
const { passed, said } = strictCheck(release);
if (!passed) {
  console.log(`${said.trimEnd()}\n✗ ${release.tag} 的 plugin.zip 没通过检查\n  改法：按上面的提示改好插件，发新的 Release，再查一次`);
  process.exit(1);
}

const m = manifestOf(unpack(release.zip));
const version = versionProblem(release, m);
if (version) {
  console.log(`✗ ${id}: ${version.text}\n  改法：${version.fix}`);
  process.exit(1);
}
const was = before.plugins.find((p) => p.id === id);
const entry = {
  id,
  name: { zh: m.name.zh, en: m.name.en },
  description: { zh: m.description.zh, en: m.description.en },
  author: m.author.url === undefined ? { name: m.author.name } : { name: m.author.name, url: m.author.url },
  categories: m.categories,
  screens: m.screens,
  added: was?.added ?? new Date().toISOString().slice(0, 10),
};
if (JSON.stringify(entry) === JSON.stringify(was)) {
  console.log(`✓ 列表里已经有 ${id}，和 ${release.tag} 一致，不用提 PR`);
  process.exit(0);
}

const plugins = was ? before.plugins.map((p) => (p.id === id ? entry : p)) : [entry, ...before.plugins];
const result = await review({ before, after: { plugins }, blocked: list("blocked.json"), changed: ["plugins.json"], author: id.split("/")[0] });
console.log(result.lines.join("\n"));
console.log(`\n${was ? "把 plugins.json 里的这一项换成" : "在 plugins.json 的 \"plugins\" 最前面加上"}：\n${JSON.stringify(entry, null, 2)}\n`);
console.log(
  {
    fail: "按上面的改法改好，再查一次。",
    maintainer: "提 PR 后检查会通过，但要维护者看过再合并（见上面的“要维护者看”）。",
    merge: "提 PR 后检查会通过，并自动合并。",
  }[result.verdict],
);
if (result.verdict === "fail") process.exit(1);
