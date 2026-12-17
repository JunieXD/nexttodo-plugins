// Checks a pull request to the list by review.mjs, on the commit merging it into the list; it only reads that
// commit's files, as data. Without `--out` (the Check workflow, the author's quick feedback) it prints the
// report and fails on problems. With `--out <dir>` (the Review workflow; NextTodo's
// docs/design/plugins.md#安装和更新, 自动审查) it writes there the verdict, the merge commit's title and the
// reply to post.

import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { review, SELF_CHECK } from "./review.mjs";

const { positionals: [merged], values: args } = parseArgs({ allowPositionals: true, options: { author: { type: "string" }, out: { type: "string" } } });
const git = (...a) => execFileSync("git", a, { encoding: "utf8" });
/** File `file` at `commit` as JSON; `undefined` when it is missing or isn't JSON, which review() reports. */
function read(file, commit) {
  if (!git("ls-tree", "--name-only", commit, "--", file).trim()) return undefined;
  const text = git("show", `${commit}:${file}`);
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

const base = `${merged}^1`;
const result = await review({
  before: read("plugins.json", base),
  after: read("plugins.json", merged),
  blocked: read("blocked.json", merged),
  changed: git("diff", "--name-only", base, merged).split("\n").filter(Boolean),
  author: args.author,
});

const HEADS = {
  fail: ["**没通过检查**（not passed）", `按下面的改法改好，再往这个 PR 推一个提交，会自动重新检查；要改插件本身的，先发新的 Release。推之前可以先自查：\`${SELF_CHECK}\``],
  maintainer: ["**检查通过，要维护者看一下**（passed, a maintainer will take a look）", "下面这些不满足自动合并的条件。有改法的照着改好再推一次，会自动重新检查；写着“你不用做什么”的，等维护者看。"],
  merge: ["**检查通过，已自动合并**（passed and merged）", "一小时内出现在 NextTodo 的“添加插件”里。之后发新版本不用再改这里。"],
};

/** The report in a code block, since it quotes the pull request (names, file names): no mentions, links or
 * markup can come through, and only so much of it. */
function quoted(lines) {
  let text = lines.join("\n").replace(/[`~]{3,}/g, "''");
  if (text.length > 8000) text = `${text.slice(0, 8000)}\n…（太长，只显示前面的部分）`;
  return `~~~\n${text}\n~~~`;
}

if (args.out) {
  mkdirSync(args.out, { recursive: true });
  const [head, says] = HEADS[result.verdict];
  writeFileSync(join(args.out, "verdict"), result.verdict);
  writeFileSync(join(args.out, "title"), result.title ?? "");
  writeFileSync(join(args.out, "body.md"), `${head}\n\n${says}\n\n${quoted(result.lines)}\n`);
} else {
  console.log(result.lines.join("\n"));
  if (result.verdict === "fail") process.exit(1);
}
