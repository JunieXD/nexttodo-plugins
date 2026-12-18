// Writes plugins.json from the plugins' files, after a maintainer's own change to them (taking one off the list,
// say): `npm run build`. Merging a pull request makes it by itself (merge.mjs).

import { writeFileSync } from "node:fs";
import { entriesOf, filesOnDisk, listText } from "./review.mjs";

const { entries, problems } = entriesOf(filesOnDisk());
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
writeFileSync(new URL("../plugins.json", import.meta.url), listText(entries));
