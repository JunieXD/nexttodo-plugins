// The list as it is in a commit or tree, read by git as data: check.mjs and merge.mjs never run anything a pull
// request brings.

import { execFileSync } from "node:child_process";
import { review } from "./review.mjs";

export const git = (...args) => execFileSync("git", args, { encoding: "utf8" });

/** The plugins' files in `tree` by path, as `entriesOf` takes them: the text of each regular file, `null` for a
 * symbolic link or submodule. */
export function entryFiles(tree) {
  const lines = git("ls-tree", "-r", "-z", tree, "--", "plugins/").split("\0").filter(Boolean);
  return Object.fromEntries(
    lines.map((line) => {
      const [mode, path] = [line.slice(0, line.indexOf(" ")), line.slice(line.indexOf("\t") + 1)];
      return [path, mode === "100644" || mode === "100755" ? git("show", `${tree}:${path}`) : null];
    }),
  );
}

/** File `file` in `tree` as JSON; `undefined` when it is missing or isn't JSON, which review() reports. */
function json(tree, file) {
  if (!git("ls-tree", "--name-only", tree, "--", file).trim()) return undefined;
  try {
    return JSON.parse(git("show", `${tree}:${file}`));
  } catch {
    return undefined;
  }
}

/** review() of the list going from `base` to `merged`, a pull request by `author` merged into it. */
export function reviewMerge(base, merged, author) {
  return review({
    before: entryFiles(base),
    after: entryFiles(merged),
    blocked: json(merged, "blocked.json"),
    changed: git("diff", "--name-only", base, merged).split("\n").filter(Boolean),
    author,
  });
}
