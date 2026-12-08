// Shared helpers for every design version. No dependencies.
import { existsSync } from "node:fs";

export const SITE = "site";

export const esc = (s = "") =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Only http(s) links; anything else becomes a dead link.
export const href = (u) => (/^https?:\/\//i.test(String(u || "")) ? esc(u) : "#");
export const paras = (s = "") =>
  String(s ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join("\n");
export const fmt = (d, opts) =>
  /^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" }) : "";
export const longDate = (d) => fmt(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const dayDate = (d) => fmt(d, { weekday: "long", day: "numeric", month: "long" });
export const fullDate = (d) => fmt(d, { day: "numeric", month: "long", year: "numeric" });
export const shortDate = (d) => fmt(d, { day: "numeric", month: "short" });
export const words = (b) =>
  [b.intro, ...b.items.flatMap((i) => [i.title, i.summary, i.what_happened, i.why_it_matters, i.for_your_work])]
    .join(" ").split(/\s+/).filter(Boolean).length;
export const minutes = (b) => Math.max(1, Math.round(words(b) / 220));
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const tiers = (b) => ({
  top: b.items.find((i) => i.tier === "top"),
  short: b.items.filter((i) => i.tier === "short"),
  brief: b.items.filter((i) => i.tier === "brief"),
});
export const summaryLine = (b) =>
  `${minutes(b)} min read · ${plural(b.items.length, "story", "stories")}${b.since ? ` since ${shortDate(b.since)}` : ""}`;

// Scores are for tuning preferences, so they sit last and quietest (12 px next to 14 px meta).
export const scores = (i) =>
  i.importance == null || i.relevance == null ? "" :
  `<span class="scores" title="Importance ${esc(i.importance)}/10, relevance ${esc(i.relevance)}/10">` +
  `Importance ${esc(i.importance)} · Relevance ${esc(i.relevance)}</span>`;
// Image credit sits in the meta line, quiet, only when the item has its own image.
// No credit when the image comes from the linked page's own site.
export const sameSite = (i) => {
  try {
    const host = new URL(i.url).hostname.replace(/^www\./, "");
    const c = i.image_credit.trim().replace(/^www\./, "");
    return host === c || host.endsWith("." + c);
  } catch { return false; }
};
export const credit = (i) =>
  imagePath(i) && typeof i.image_credit === "string" && i.image_credit.trim() && !sameSite(i)
    ? `<span class="credit">Image: ${esc(i.image_credit.trim())}</span>` : "";
export const section = (heading, text) => (paras(text) ? `<h3>${heading}</h3>\n${paras(text)}` : "");
export const video = (i) =>
  i.video?.url ? `<p class="video"><a href="${href(i.video.url)}">Video: ${esc(i.video.title || "Watch")}</a></p>` : "";
export const arrow = `<svg class="ext" viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 2.5h6v6M9.5 2.5l-7 7" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`;
export const topBody = (i) => `${section("What happened", i.what_happened)}
${section("Why it matters", i.why_it_matters)}
${section("For your work", i.for_your_work)}
${video(i)}
<p class="source-link"><a href="${href(i.url)}">Read the original at ${esc(i.source || "the source")}${arrow}</a></p>`;

// Images: a site-root-relative path under img/ that exists; otherwise a typographic tile.
export const imagePath = (i) =>
  typeof i.image === "string" && /^img\/[\w.\-\/]+$/.test(i.image) && !i.image.includes("..") && existsSync(`${SITE}/${i.image}`)
    ? i.image : null;
export const tone = (s = "") => ([...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % 4) + 1;
export const initials = (s = "") => String(s).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
export function media(i, up, { eager = false, cls = "" } = {}) {
  const src = imagePath(i);
  const body = src
    ? `<img src="${up}${esc(src)}" alt="${esc(i.image_alt || "")}"${eager ? "" : ' loading="lazy"'} decoding="async">`
    : `<div class="fallback tone-${tone(i.source)}" aria-hidden="true"><span class="fb-initials">${esc(initials(i.source))}</span><span class="fb-source">${esc(i.source)}</span><span class="fb-title">${esc(i.title)}</span></div>`;
  return `<div class="media${cls ? ` ${cls}` : ""}${src ? "" : " is-fallback"}">${body}</div>`;
}
export const firstImage = (b) => b.items.find((i) => imagePath(i)) || tiers(b).top || {};


export const pager = (root, { prev, next }) => {
  const nav = [
    prev ? `<a class="prev" href="${root}b/${prev}.html">Previous brief</a>` : "",
    next ? `<a class="next" href="${root}b/${next}.html">Next brief</a>` : "",
  ].join("");
  return nav ? `<nav class="pager" aria-label="Briefs">${nav}</nav>` : "";
};
export const colophon = (b) =>
  `<p class="colophon-note">Ranked by importance for AI and relevance for a designer who builds with Claude.${b?.skipped_sources?.length ? ` Could not read: ${b.skipped_sources.map(esc).join(", ")}.` : ""}</p>`;
export const tabs = (root, current) => `<a href="${root}index.html"${current === "today" ? ' aria-current="page"' : ""}>Today</a>
<a href="${root}archive.html"${current === "archive" ? ' aria-current="page"' : ""}>Archive</a>`;
export const EMPTY_TITLE = "The first brief arrives tomorrow morning";
export const EMPTY_TEXT = "Each morning this page shows one top story, a few important updates and short notes from the past day in AI.";
