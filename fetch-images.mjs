// Downloads each item's image_url to site/img/DATE/HASH.EXT (HASH = first 12 hex of sha1(image_url)) and writes `image` back into the brief.
// Usage: node fetch-images.mjs data/briefs/DATE.json
// If an item still has no image and its page is on SCREENSHOT_HOSTS, it takes a 1200x630 screenshot
// of the page with headless Chrome. Downloaded images are shrunk with sips (max 1600 px wide; large
// PNG/WebP become JPEG when that is smaller).
// A failed download or screenshot only leaves `image` out; the script always exits 0 once the brief is readable.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

// First-party, ad-free sites only: press sites show ads and cookie walls in screenshots.
const SCREENSHOT_HOSTS = ["simonwillison.net", "github.com", "anthropic.com", "claude.com", "openai.com",
  "deepmind.google", "blog.google", "figma.com", "platform.claude.com"];
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MAX_BYTES = 5 * 1024 * 1024;
const SIPS = "/usr/bin/sips";
const MAX_WIDTH = 1600;
const TARGET_BYTES = 300 * 1024;
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const TYPES = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

const file = process.argv[2];
const brief = JSON.parse(fs.readFileSync(file, "utf8"));
const root = path.dirname(new URL(import.meta.url).pathname);
const dir = path.join(root, "site", "img", brief.date);

async function download(url) {
  const res = await fetch(url.replaceAll("&amp;", "&"), {
    headers: { "User-Agent": UA, Accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const ext = TYPES[type];
  if (!ext) throw new Error(`not a supported image (${type || "no content type"})`);
  if (Number(res.headers.get("content-length")) > MAX_BYTES) throw new Error("over 5 MB");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new Error("over 5 MB");
  return { ext, buf };
}

const sha = (text) => createHash("sha1").update(text).digest("hex").slice(0, 12);
const existing = (hash) => fs.existsSync(dir) && fs.readdirSync(dir).find((f) => f.startsWith(`${hash}.`));

// Screenshot of the top of the page; its own Chrome profile so it never clashes with a running Chrome.
function screenshot(url, out) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "brief-chrome-"));
  try {
    execFileSync(CHROME, ["--headless=new", "--hide-scrollbars", "--window-size=1200,630",
      `--user-data-dir=${profile}`, `--user-agent=${UA}`, `--screenshot=${out}`, url],
      { timeout: 20000, stdio: "ignore" });
    if (!fs.existsSync(out) || fs.statSync(out).size === 0) throw new Error("no screenshot written");
  } finally {
    fs.rmSync(profile, { recursive: true, force: true });
  }
}

// Shrinks a downloaded image in place; returns its (possibly new) file name.
function optimize(name) {
  let full = path.join(dir, name);
  const width = Number(execFileSync(SIPS, ["-g", "pixelWidth", full], { encoding: "utf8" }).match(/pixelWidth: (\d+)/)[1]);
  if (width > MAX_WIDTH) execFileSync(SIPS, ["--resampleWidth", String(MAX_WIDTH), full], { stdio: "ignore" });
  const ext = path.extname(name);
  if ((ext === ".png" || ext === ".webp") && fs.statSync(full).size > TARGET_BYTES) {
    const jpg = full.slice(0, -ext.length) + ".jpg";
    execFileSync(SIPS, ["-s", "format", "jpeg", "-s", "formatOptions", "80", full, "--out", jpg], { stdio: "ignore" });
    if (fs.statSync(jpg).size < fs.statSync(full).size) { fs.rmSync(full); full = jpg; } else fs.rmSync(jpg);
  }
  return path.basename(full);
}

const isShotAlt = (alt) => /^Screenshot of .* page$/.test(alt || "");
const screenshotAllowed = (url) => {
  const host = new URL(url).hostname;
  return SCREENSHOT_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
};

for (const [n, item] of brief.items.entries()) {
  delete item.image;
  if (/^https:\/\//.test(item.image_url || "")) {
    const hash = sha(item.image_url);
    try {
      let name = existing(hash);
      if (!name) {
        const { ext, buf } = await download(item.image_url);
        fs.mkdirSync(dir, { recursive: true });
        name = `${hash}.${ext}`;
        fs.writeFileSync(path.join(dir, name), buf);
        console.log(`image ${n}: downloaded ${name}`);
      }
      try { name = optimize(name); } catch (e) { console.log(`image ${n}: not optimized (${e.message})`); }
      item.image = `img/${brief.date}/${name}`;
      if (isShotAlt(item.image_alt)) delete item.image_alt;
      continue;
    } catch (e) {
      console.log(`image ${n} skipped: ${e.message} (${item.image_url})`);
    }
  }
  // Last resort: a screenshot of the linked page, on allowed hosts only.
  const hash = sha(`screenshot:${item.url}`);
  const shot = `img/${brief.date}/${hash}.png`;
  try {
    if (!screenshotAllowed(item.url)) throw new Error("host not on the screenshot list");
    if (!existing(hash)) {
      fs.mkdirSync(dir, { recursive: true });
      screenshot(item.url, path.join(root, "site", shot));
      console.log(`image ${n}: screenshot ${shot}`);
    }
    item.image = shot;
    item.image_alt = `Screenshot of ${item.source} page`;
    item.image_credit = new URL(item.url).hostname.replace(/^www\./, "");
  } catch (e) {
    console.log(`image ${n}: no image (${e.message})`);
    delete item.image_credit;
    if (isShotAlt(item.image_alt)) delete item.image_alt;
  }
}

fs.writeFileSync(file, JSON.stringify(brief, null, 2) + "\n");
