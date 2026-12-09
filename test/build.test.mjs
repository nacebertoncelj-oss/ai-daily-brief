// Builds a scratch copy with fixture briefs and checks the output.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;

function buildWith(briefs) {
  const dir = mkdtempSync(join(tmpdir(), "adb-"));
  for (const f of ["build.mjs", "lib.mjs", "versions", "site/css", "site/favicon.svg"]) cpSync(join(root, f), join(dir, f), { recursive: true });
  mkdirSync(join(dir, "data/briefs"), { recursive: true });
  for (const [name, body] of Object.entries(briefs)) writeFileSync(join(dir, "data/briefs", name), body);
  execFileSync("node", ["build.mjs"], { cwd: dir });
  return (p) => readFileSync(join(dir, "site", p), "utf8");
}

const item = (o) => ({ title: "T", url: "https://example.com/a", source: "Example", published: "2026-12-08", importance: 5, relevance: 5, score: 10, ...o });

test("renders a brief, skips a broken file, blocks unsafe links", () => {
  const good = { date: "2026-12-08", since: "2026-12-07", intro: "Hi", items: [
    item({ tier: "top", title: "Top <b>one</b>", what_happened: "x", why_it_matters: "y", for_your_work: "z" }),
    item({ tier: "brief", url: "javascript:alert(1)", summary: "s" }),
  ] };
  const read = buildWith({ "2026-12-08.json": JSON.stringify(good), "2026-12-09.json": "{ broken" });
  const html = read("v3/index.html");
  assert.match(html, /Top &lt;b&gt;one&lt;\/b&gt;/);
  assert.doesNotMatch(html, /javascript:/);
  assert.ok(read("v3/b/2026-12-08.html"));
  assert.ok(read("v3/archive.html"));
});

test("builds an empty state with no briefs", () => {
  const read = buildWith({});
  assert.ok(read("v3/index.html").length > 0);
});
