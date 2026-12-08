// Notion Blog ("Tools & Craft"): a sticky masthead column on the left instead of a top bar,
// a fluid grid of cards whose images sit on soft flat colour fields, and a wide featured story.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import * as h from "../lib.mjs";
const { esc, href, dayDate, fullDate, shortDate, minutes, plural, tiers, scores, credit, video, arrow, section, imagePath, initials, firstImage, pager, colophon, EMPTY_TITLE, EMPTY_TEXT } = h;

export const name = "Notion Blog";

// Six soft field colours; neighbouring cards never share one.
const FIELDS = 6;

// Image on a flat colour field. Never cropped, never covered by text. No image: the source set large.
function field(i, up, n, { eager = false } = {}) {
  const src = imagePath(i);
  const body = src
    ? `<img src="${up}${esc(src)}" alt="${esc(i.image_alt || "")}"${eager ? "" : ' loading="lazy"'} decoding="async">`
    : `<div class="fb" aria-hidden="true"><span class="fb-mark">${esc(initials(i.source) || "AI")}</span><span class="fb-source">${esc(i.source)}</span></div>`;
  return `<div class="field field-${(n % FIELDS) + 1}${src ? "" : " is-fb"}">${body}</div>`;
}

// Top story body: each section in its own block, so wide screens can set them side by side
// without ever splitting one; the source link and video follow below all of them.
const storyBody = (i) => `<div class="feature-body">
    ${[["What happened", i.what_happened], ["Why it matters", i.why_it_matters], ["For your work", i.for_your_work]]
      .map(([t, x]) => section(t, x)).filter(Boolean).map((x) => `<section class="part">${x}</section>`).join("\n    ")}
  </div>
  <div class="feature-foot">
    ${video(i)}
    <p class="source-link"><a href="${href(i.url)}">Read the original at ${esc(i.source || "the source")}${arrow}</a></p>
  </div>`;

const meta = (i) => `<p class="meta">${shortDate(i.published) ? `<span>${shortDate(i.published)}</span>` : ""}${credit(i)}${scores(i)}</p>`;

// Every readable brief (same check as the build): the dates the sidebar calendar marks.
const ALL = (existsSync("data/briefs") ? readdirSync("data/briefs") : [])
  .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort()
  .flatMap((f) => {
    try {
      const b = JSON.parse(readFileSync(`data/briefs/${f}`, "utf8"));
      if (!Array.isArray(b?.items) || !b.items.every((i) => i && typeof i === "object")) return [];
      return [{ date: f.slice(0, 10) }];
    } catch { return []; }
  });
const BRIEF_DATES = new Set(ALL.map((x) => x.date));

// Dates and times are written as absolute values at build time (Europe/Ljubljana); FRESH below
// turns them into "Today" / "Yesterday" / "3 days ago" with the reader's own date.
const TZ = "Europe/Ljubljana";
const ymd = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const TODAY = ymd(new Date());
const addDays = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const absDay = (s) => h.fmt(s, { weekday: "short", day: "numeric", month: "short" });

// The update time as a <time> FRESH can rewrite; older briefs without generated_at show their date.
function when(b) {
  if (!b) return { label: "No brief yet", value: "First one tomorrow" };
  const t = Date.parse(b.generated_at);
  if (!t) return { label: "Brief from", value: `<time datetime="${b.date}" data-day="${b.date}">${absDay(b.date)}</time>` };
  const d = new Date(t);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d);
  return { label: "Updated", value: `<time datetime="${esc(d.toISOString())}" data-day="${ymd(d)}" data-time="${time}">${absDay(ymd(d))}, ${time}</time>` };
}

// Reader's date in Ljubljana: relative update label (stale ones look stronger), today markers.
const FRESH = `<script>
(function () {
  var f = new Intl.DateTimeFormat("en-CA", { timeZone: "${TZ}", year: "numeric", month: "2-digit", day: "2-digit" });
  var today = f.format(new Date());
  var n = function (s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5; };
  document.querySelectorAll("time[data-day]").forEach(function (t) {
    var ago = n(today) - n(t.getAttribute("data-day"));
    if (ago < 0) return;
    var word = ago === 0 ? "Today" : ago === 1 ? "Yesterday" : ago + " days ago";
    t.textContent = word + (t.getAttribute("data-time") ? ", " + t.getAttribute("data-time") : "");
    if (ago >= 2) t.classList.add("is-stale");
  });
  document.querySelectorAll(".day[data-date]").forEach(function (d) {
    var s = d.getAttribute("data-date");
    d.classList.toggle("is-today", s === today);
    d.classList.toggle("is-future", s > today);
  });
})();
</script>`;

const mast = (root) => `<a class="mast" href="${root}index.html"><span class="mast-1">My AI Daily</span> <span class="mast-2">Brief</span></a>`;
const allLink = (root, archive) => `<a class="all-link" href="${root}archive.html"${archive ? ' aria-current="page"' : ""}>All briefs</a>`;
const dayLink = (root, d, cls, label, inner, current) =>
  `<a class="${cls} has-brief" data-date="${d}" href="${root}b/${d}.html" aria-label="Brief for ${label}"${d === current ? ' aria-current="page"' : ""}>${inner}</a>`;
const longLabel = (d) => h.fmt(d, { weekday: "long", day: "numeric", month: "long" });

// Fantastical: the open day set large like the app's date header, the update time as a chip,
//    and a five-week mini calendar with a dot under each day that has a brief.
function sbFantastical(root, { b, current, archive }) {
  const w = when(b);
  const focus = current || b?.date || TODAY;
  const dow = (new Date(`${TODAY}T12:00:00Z`).getUTCDay() + 6) % 7;
  const start = addDays(TODAY, -dow - 28);
  const cells = Array.from({ length: 35 }, (_, k) => {
    const d = addDays(start, k);
    const num = `<span>${Number(d.slice(8))}</span>`;
    const cls = ["day", d === TODAY ? "is-today" : "", d > TODAY ? "is-future" : ""].filter(Boolean).join(" ");
    if (BRIEF_DATES.has(d) && d <= TODAY) return dayLink(root, d, cls, longLabel(d), num, current);
    return `<span class="${cls}" data-date="${d}" aria-label="${longLabel(d)}, no brief">${num}</span>`;
  }).join("");
  return `<div class="sb sb-fantastical">
  ${mast(root)}
  <div class="fx-date">
    <p class="fx-num">${Number(focus.slice(8))}</p>
    <p class="fx-day"><span>${h.fmt(focus, { weekday: "long" })}</span> <span>${h.fmt(focus, { month: "long", year: "numeric" })}</span></p>
  </div>
  <p class="fx-chip"><span class="fx-chip-label">${w.label}</span> <span class="fx-chip-value">${w.value}</span></p>
  <nav class="fx-cal" aria-label="Briefs by day">
    <p class="fx-range">${h.fmt(start, { day: "numeric", month: "short" })} – ${h.fmt(addDays(start, 34), { day: "numeric", month: "short" })}</p>
    <div class="fx-grid">${["M", "T", "W", "T", "F", "S", "S"].map((x) => `<span class="dow" aria-hidden="true">${x}</span>`).join("")}${cells}</div>
    <p class="fx-note">${allLink(root, archive)}<span>Dotted days have a brief</span></p>
  </nav>
</div>`;
}

function shell(root, ctx, inner) {
  return `<div class="page">
<aside class="side"><div class="side-inner">
${sbFantastical(root, ctx)}
</div></aside>
<main class="main">
${inner}
</main>
</div>${FRESH}`;
}

function card(i, up, n, size) {
  return `<article class="card card-${size}" id="story-${n + 1}">
  ${field(i, up, n)}
  <div class="card-text">
    <p class="eyebrow">${esc(i.source)}${arrow}</p>
    <h3 class="card-title"><a href="${href(i.url)}">${esc(i.title)}</a></h3>
    ${i.summary ? `<p class="card-summary">${esc(i.summary)}</p>` : ""}
    ${video(i)}
    ${meta(i)}
  </div>
</article>`;
}

export default {
  brief(b, root, links) {
    const up = `${root}../`;
    const { top, short, brief } = tiers(b);
    let n = 0;
    const out = [`<header class="page-head">
  <p class="kicker">${links.current === "today" ? "Latest brief" : "Earlier brief"}</p>
  <h1>${dayDate(b.date)}</h1>
  ${b.intro ? `<p class="lead">${esc(b.intro)}</p>` : ""}
</header>`];
    if (top) out.push(`<article class="feature" id="story-1">
  <div class="feature-band field-${(n % FIELDS) + 1}">
    ${field(top, up, n++, { eager: true })}
    <div class="feature-head">
      <p class="eyebrow">Top story · ${esc(top.source)}${arrow}</p>
      <h2 class="feature-title"><a href="${href(top.url)}">${esc(top.title)}</a></h2>
      ${meta(top)}
    </div>
  </div>
  ${storyBody(top)}
</article>`);
    if (short.length) out.push(`<section class="group" id="also-important">
  <h2 class="group-head">Also important</h2>
  <div class="grid grid-short">${short.map((i) => card(i, up, n++, "short")).join("\n")}</div>
</section>`);
    if (brief.length) out.push(`<section class="group" id="in-brief">
  <h2 class="group-head">In brief</h2>
  <div class="grid grid-brief">${brief.map((i) => card(i, up, n++, "brief")).join("\n")}</div>
</section>`);
    out.push(`<footer class="foot">${pager(root, links)}${colophon(b)}</footer>`);
    return shell(root, { b, current: b.date }, out.join("\n\n"));
  },
  archive(list, root) {
    const up = `${root}../`;
    return shell(root, { b: list[0], archive: true }, `<header class="page-head"><p class="kicker">${plural(list.length, "brief", "briefs")} so far</p><h1>All briefs</h1></header>
${list.length ? `<div class="grid grid-brief">${list.map((b, n) => {
      const top = tiers(b).top || {};
      return `<article class="card card-brief">
  ${field(firstImage(b), up, n)}
  <div class="card-text">
    <p class="eyebrow">${fullDate(b.date)}</p>
    <h3 class="card-title"><a href="${root}b/${b.date}.html">${esc(top.title || b.intro || dayDate(b.date))}</a></h3>
    <p class="meta"><span>${minutes(b)} min read · ${plural(b.items.length, "story", "stories")}</span></p>
  </div>
</article>`;
    }).join("\n")}</div>` : `<div class="empty field-3"><p class="lead">No briefs yet. The first one arrives tomorrow morning.</p></div>`}`);
  },
  empty(root) {
    return shell(root, {}, `<div class="empty field-1">
  <p class="kicker">Nothing here yet</p>
  <h1>${EMPTY_TITLE}</h1>
  <p class="lead">${EMPTY_TEXT}</p>
</div>`);
  },
};
