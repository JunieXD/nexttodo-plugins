// Merges a pull request into the list (NextTodo's docs/design/plugins/install.md, 自动审查), for the Review
// workflow and the maintainer alike: `node scripts/merge.mjs <commit> --author <login> [--maintainer]` merges
// pull request commit `commit` by `author` into origin/main as it is now, reviews that by the rules (with
// `--maintainer`, a maintainer who looked at what they leave to one merges it), adds the plugins.json made from
// the plugins' files and prints the merge commit, for the caller to push to main; GitHub then counts the pull
// request merged. Nothing is checked out: the pull request's files are only read, as data. When it may not be
// merged it prints why and fails, with 3 for a conflict.

import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { entryFiles, git, reviewMerge } from "./git.mjs";
import { entriesOf, listText } from "./review.mjs";

const { positionals: [head], values: args } = parseArgs({ allowPositionals: true, options: { author: { type: "string" }, maintainer: { type: "boolean" } } });
const main = git("rev-parse", "origin/main").trim();

let tree;
try {
  tree = git("merge-tree", "--write-tree", "--name-only", main, head).split("\n")[0];
} catch (e) {
  if (e.status !== 1) throw e;
  console.error(`和 main 冲突：\n${e.stdout}`);
  process.exit(3);
}

const result = await reviewMerge(main, tree, args.author);
if (result.verdict === "fail" || (result.verdict === "maintainer" && !args.maintainer)) {
  console.error(result.lines.join("\n"));
  process.exit(1);
}

const list = execFileSync("git", ["hash-object", "-w", "--stdin"], { input: listText(entriesOf(entryFiles(tree)).entries), encoding: "utf8" }).trim();
const dir = mkdtempSync(join(tmpdir(), "merge-"));
const env = { ...process.env, GIT_INDEX_FILE: join(dir, "index") };
try {
  execFileSync("git", ["read-tree", tree], { env });
  execFileSync("git", ["update-index", "--add", "--cacheinfo", `100644,${list},plugins.json`], { env });
  const merged = execFileSync("git", ["write-tree"], { env, encoding: "utf8" }).trim();
  console.log(git("commit-tree", merged, "-p", main, "-p", head, "-m", result.title).trim());
} finally {
  rmSync(dir, { recursive: true, force: true });
}
