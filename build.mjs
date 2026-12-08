// Renders data/briefs/*.json into the static site in ./site, once per design version. No dependencies.
// site/<version>/index.html, archive.html, b/DATE.html; site/index.html opens the last chosen version.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import * as h from "./lib.mjs";
const { esc, longDate, minutes } = h;

const SITE = "site";
// Design versions: one module per version in versions/<id>.mjs (default export = renderer, `name` = switcher label).
const VERSION_IDS = ["v3"].filter((id) => existsSync(`versions/${id}.mjs`));
const VERSIONS = [];
for (const id of VERSION_IDS) {
  const m = await import(`./versions/${id}.mjs`);
  VERSIONS.push({ id, name: m.name, R: m.default });
}
const STORE_KEY = "adb-version";

// Load and check every brief first; a bad file is skipped, never breaks the site.
const briefs = (existsSync("data/briefs") ? readdirSync("data/briefs") : [])
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
  .sort()
  .reverse()
  .flatMap((f) => {
    try {
      const b = JSON.parse(readFileSync(`data/briefs/${f}`, "utf8"));
      if (!Array.isArray(b?.items) || !b.items.every((i) => i && typeof i === "object")) throw new Error("no valid items array");
      return [{ ...b, date: f.slice(0, 10) }];
    } catch (e) {
      console.warn(`Skipped data/briefs/${f}: ${e.message}`);
      return [];
    }
  });


const favicon =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1f5a85"/>` +
    `<text x="16" y="23" font-family="Verdana,sans-serif" font-size="20" font-weight="bold" fill="#fff" text-anchor="middle">B</text></svg>`
  );
const head = (title, css) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<link rel="icon" href="${favicon}">
${css}
</head>`;

// Prototype control: same page in another version. Opening a version remembers it.
const switcher = (v, root, path) => `<nav class="switcher" aria-label="Design version">
${VERSIONS.map((o) => `  <a href="${root}../${o.id}/${path}"${o.id === v.id ? ' aria-current="true"' : ""}>${o.name}</a>`).join("\n")}
</nav>
<script>try { localStorage.setItem("${STORE_KEY}", "${v.id}"); } catch (e) {}</script>`;

function page(v, { title, body, root, path }) {
  return `${head(title, `<link rel="stylesheet" href="${root}../css/shared.css">\n<link rel="stylesheet" href="${root}../css/${v.id}.css">`)}
<body class="v-${v.id}">
${body}
${VERSIONS.length > 1 ? switcher(v, root, path) : ""}
</body>
</html>
`;
}



// Clean outputs from this and older builds; site/img and site/css stay.
for (const p of ["b", "archive.html", "style.css", "verge", "linear", "newsroom", "v2", "v4", ...VERSIONS.map((v) => v.id)]) rmSync(`${SITE}/${p}`, { recursive: true, force: true });

for (const v of VERSIONS) {
  const R = v.R;
  const dir = `${SITE}/${v.id}`;
  mkdirSync(`${dir}/b`, { recursive: true });
  if (briefs.length) {
    // briefs are newest first: older = index + 1.
    briefs.forEach((b, n) => {
      const links = { prev: briefs[n + 1]?.date, next: briefs[n - 1]?.date };
      const title = `${longDate(b.date)} · My AI Daily Brief`;
      writeFileSync(`${dir}/b/${b.date}.html`, page(v, { title, root: "../", path: `b/${b.date}.html`, body: R.brief(b, "../", links) }));
      if (n === 0) writeFileSync(`${dir}/index.html`, page(v, { title, root: "", path: "index.html", body: R.brief(b, "", { ...links, current: "today" }) }));
    });
  } else {
    writeFileSync(`${dir}/index.html`, page(v, { title: "My AI Daily Brief", root: "", path: "index.html", body: R.empty("") }));
  }
  writeFileSync(`${dir}/archive.html`, page(v, { title: "Archive · My AI Daily Brief", root: "", path: "archive.html", body: R.archive(briefs, "") }));
}

// Root pages open the last chosen version (default: the first in VERSION_IDS).
const redirect = (path) => `${head("My AI Daily Brief", "")}
<body>
<script>
var v = "${VERSIONS[0].id}";
try { var s = localStorage.getItem("${STORE_KEY}"); if (${JSON.stringify(VERSIONS.map((o) => o.id))}.indexOf(s) >= 0) v = s; } catch (e) {}
location.replace(v + "/${path}");
</script>
<p style="font-family: Verdana, sans-serif"><a href="${VERSIONS[0].id}/${path}">Open My AI Daily Brief</a></p>
</body>
</html>
`;
writeFileSync(`${SITE}/index.html`, redirect("index.html"));
writeFileSync(`${SITE}/archive.html`, redirect("archive.html"));
writeFileSync(`${SITE}/robots.txt`, "User-agent: *\nDisallow: /\n");
writeFileSync(`${SITE}/_headers`, "/*\n  X-Robots-Tag: noindex\n");

console.log(briefs.length
  ? `Built ${briefs.length} brief(s) in ${VERSIONS.length} versions; latest ${briefs[0].date}, ${minutes(briefs[0])} min read.`
  : "No briefs yet; built the empty page.");
