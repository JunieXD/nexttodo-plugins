// Counts what NextTodo shows of each plugin on the list and sorts it by (README.md#统计): its stars, the downloads
// of plugin.zip in its latest 100 releases and when its latest release came out, all in one query, into
// stats.json; written only when they changed. Run once a week by .github/workflows/stats.yml.

import { readFileSync, writeFileSync } from "node:fs";

const { plugins } = JSON.parse(readFileSync("plugins.json", "utf8"));
const fields =
  'stargazerCount latestRelease { publishedAt } releases(first: 100, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { releaseAssets(first: 1, name: "plugin.zip") { nodes { downloadCount } } } }';
const query = `{ ${plugins
  .map((p, i) => {
    const [owner, name] = p.id.split("/");
    return `p${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}, followRenames: false) { ${fields} }`;
  })
  .join(" ")} }`;
const res = await fetch(process.env.GITHUB_GRAPHQL_URL, {
  method: "POST",
  headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, "content-type": "application/json" },
  body: JSON.stringify({ query }),
});
if (!res.ok) throw new Error(`GitHub 回答 ${res.status}`);
const { data, errors = [] } = await res.json();
// A repository renamed or gone is left out, as GitHub says, and one without a release; the rest are counted.
// Any other error keeps last week's counts.
const failed = errors.filter((e) => e.type !== "NOT_FOUND");
if (!data || failed.length) throw new Error(`GitHub 没有给出全部结果：${JSON.stringify(errors)}`);
for (const e of errors) console.warn(e.message);

const stats = { plugins: {} };
plugins.forEach((p, i) => {
  const r = data[`p${i}`];
  if (!r?.latestRelease) return;
  stats.plugins[p.id] = {
    stars: r.stargazerCount,
    downloads: r.releases.nodes.reduce((n, release) => n + (release.releaseAssets.nodes[0]?.downloadCount ?? 0), 0),
    released: r.latestRelease.publishedAt,
  };
});
const text = `${JSON.stringify(stats, null, 2)}\n`;
if (readFileSync("stats.json", "utf8") === text) console.log("统计没有变化");
else {
  writeFileSync("stats.json", text);
  console.log("已更新 stats.json");
}
