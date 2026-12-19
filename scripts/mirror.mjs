// Copies the listed plugins' latest packages to the mirror on AtomGit, for servers that can't download them from
// GitHub (NextTodo's docs/design/plugins/install.md#镜像): each version once, checked by the SHA-256 GitHub tells,
// in a release tagged `<owner>--<repo>--<tag>` and named `<id> <tag>`; the latest two of each plugin kept. Run by
// mirror.yml.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const MIRROR = "JunieXD/nexttodo-plugins";
const API = `https://api.atomgit.com/api/v5/repos/${MIRROR}`;
const KEPT = 2;
// As the list's check: a bigger package isn't downloaded.
const MOST = 20 * 1024 * 1024;

const { GITHUB_TOKEN, ATOMGIT_TOKEN } = process.env;
if (!ATOMGIT_TOKEN) throw new Error("ATOMGIT_TOKEN is not set");

async function ok(res, what) {
  if (!res.ok) throw new Error(`${what}: ${res.status} ${await res.text()}`);
  return res;
}
const atomgit = async (path, init = {}) =>
  ok(await fetch(`${API}${path}`, { ...init, headers: { authorization: `Bearer ${ATOMGIT_TOKEN}`, ...init.headers } }), `${init.method ?? "GET"} ${path}`);

/** The mirror's releases, each with its tag, name, files and when it was made. */
async function releases() {
  const all = [];
  for (let page = 1; ; page++) {
    const some = await (await atomgit(`/releases?per_page=100&page=${page}`)).json();
    all.push(...some);
    if (some.length < 100) return all;
  }
}

/** Plugin `id`'s latest release as GitHub tells it, with its `plugin.zip`; none without one, or without its SHA-256. */
async function latest(id) {
  const res = await fetch(`https://api.github.com/repos/${id}/releases/latest`, { headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: "application/vnd.github+json" } });
  if (res.status === 404) return undefined;
  const release = await (await ok(res, `${id}'s latest release`)).json();
  const zip = release.assets.find((a) => a.name === "plugin.zip");
  return zip?.digest?.startsWith("sha256:") && zip.size <= MOST ? { tag: release.tag_name, zip } : undefined;
}

// Pushed as the token's owner, the token from the environment, not in the arguments; the tags point at the list as
// it is now, AtomGit making releases of tags only.
const helper = '!f() { echo username=JunieXD; echo "password=$ATOMGIT_TOKEN"; }; f';
const push = (...refs) => execFileSync("git", ["-c", "credential.helper=", "-c", `credential.helper=${helper}`, "push", "--quiet", "--force", `https://atomgit.com/${MIRROR}.git`, ...refs], { stdio: "inherit" });
push("HEAD:refs/heads/main");

const ids = JSON.parse(readFileSync(new URL("../plugins.json", import.meta.url), "utf8")).plugins.map((p) => p.id);
const have = await releases();
const failed = [];
for (const id of ids) {
  try {
    const found = await latest(id);
    if (!found) continue;
    const tag = `${id.replace("/", "--")}--${found.tag}`;
    const there = have.find((r) => r.tag_name === tag);
    if (there?.assets?.some((a) => a.name === "plugin.zip")) continue;
    const zip = Buffer.from(await (await ok(await fetch(found.zip.browser_download_url), `${tag}'s plugin.zip`)).arrayBuffer());
    if (`sha256:${createHash("sha256").update(zip).digest("hex")}` !== found.zip.digest) throw new Error(`${tag}: plugin.zip is not what GitHub says it is`);
    // One made before without its file, as a run stopped half-way, gets it now.
    if (!there) {
      push(`HEAD:refs/tags/${tag}`);
      const body = JSON.stringify({ tag_name: tag, name: `${id} ${found.tag}`, body: `https://github.com/${id}/releases/tag/${found.tag}` });
      await atomgit("/releases", { method: "POST", headers: { "content-type": "application/json" }, body });
      have.push({ tag_name: tag, name: `${id} ${found.tag}`, created_at: new Date().toISOString() });
    }
    // To the address AtomGit gives for it, with the headers it gives.
    const upload = await (await atomgit(`/releases/${encodeURIComponent(tag)}/upload_url?file_name=plugin.zip`)).json();
    await ok(await fetch(upload.url, { method: "PUT", headers: upload.headers, body: zip }), `uploading ${tag}`);
    console.log(`mirrored ${tag}`);
  } catch (e) {
    failed.push(`${id}: ${e.message}`);
  }
}

// AtomGit deletes a release only with its tag.
for (const id of ids) {
  const of = have.filter((r) => r.name?.startsWith(`${id} `)).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  for (const r of of.slice(KEPT)) {
    try {
      await atomgit(`/tags/${encodeURIComponent(r.tag_name)}`, { method: "DELETE" });
      console.log(`dropped ${r.tag_name}`);
    } catch (e) {
      failed.push(`${r.tag_name}: ${e.message}`);
    }
  }
}

if (failed.length) {
  console.error(failed.join("\n"));
  process.exit(1);
}
