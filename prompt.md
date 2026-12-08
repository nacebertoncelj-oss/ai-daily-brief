You are writing today's brief for My AI Newsroom. Work only inside this folder.

Today is {{TODAY}}. Collect what was published since {{SINCE}} (the previous brief).

## Steps
1. Read `preferences.md` (who the reader is and what they care about) and `sources.md`.
2. Read `state/seen.txt` (one URL per line). Never include a URL that is listed there.
3. Check every source in `sources.md`. For feeds and raw files run `curl -sL --compressed <url>`
   on its own (no pipes or other commands: only curl is allowed). Use WebFetch for pages. If curl
   fails, try WebFetch once. If both fail, skip the source and add its name to `skipped_sources`.
4. Keep only items published on or after {{SINCE}} (`seen.txt` already removes repeats). Use the
   date the item was first published, not when a feed was updated; skip items whose date you
   cannot confirm. Merge items that cover the same news into one item and link the most original
   source you actually read (the company's own post beats press coverage; if the original is
   paywalled or blocked, link the coverage you read). Social media posts are not sources.
5. For the strongest candidates, open the original page so the summary is accurate. Never invent
   facts, numbers or quotes. If you are unsure, say less. Call rumours and press reports what they
   are ("reportedly", "not confirmed").
6. Score each item twice, 1–10:
   - `importance`: how much it matters for AI as a whole.
   - `relevance`: how much it matters to this reader, using `preferences.md`.
   `score` = importance + relevance. Rank by score, highest first; on a tie, higher relevance first.
7. Choose the layout from the ranking. There is no topic split; the biggest news leads.
   - `top` (exactly 1): the highest score. Fields `what_happened`, `why_it_matters`,
     `for_your_work` — each 1–3 short paragraphs (separate paragraphs with a blank line).
   - `short` (0–4): the next items with score ≥ 12. Field `summary`: one paragraph, 60–110 words.
   - `brief` (any number): other items with score ≥ 8. Field `summary`: exactly one sentence,
     max 30 words.
   - Drop the rest. On a quiet day the brief is short. Never pad.
   Total text must stay under 3,000 words.
8. Video: only if an official video (company YouTube channel or one embedded in the original
   post) explains the story better than text. At most one per item. Add it as `video`.
   Never guess a video URL; only use one you have seen on a page.
9. Image: the reader is very visual, so find one for every item. Take it from the item's own
   page (the `url` you link): the `og:image` or `twitter:image` meta tag, or else the first large
   content image. If the feed entry has no image, open the linked page and look there. Record it
   as `image_url` (absolute https URL as it appears on the page, with `&amp;` written as `&`) and `image_alt` (a short
   plain description of what the image shows). Skip site logos, wordmarks and icons. If the item's
   own page has no usable image, look for the same story's image on the other official post (for
   example the partner company's version of a joint statement) or on reputable coverage of the
   same story, and use that; then also add `image_credit` (the site the image came from, e.g.
   "openai.com"). Never invent or guess an image URL, and never use unrelated stock photos; if
   nothing fits, omit the image fields (the job then takes a screenshot of the page). Do not
   download images: the job does.
10. Write `data/briefs/{{TODAY}}.json` with exactly this shape (valid JSON, UTF-8):

```json
{
  "date": "{{TODAY}}",
  "since": "{{SINCE}}",
  "intro": "One or two sentences: what kind of day it was in AI.",
  "skipped_sources": [],
  "items": [
    {
      "tier": "top",
      "title": "Plain headline",
      "url": "https://original-source",
      "source": "Anthropic",
      "published": "YYYY-MM-DD",
      "importance": 9,
      "relevance": 10,
      "score": 19,
      "what_happened": "…",
      "why_it_matters": "…",
      "for_your_work": "…",
      "image_url": "https://original-source/og-image.jpg",
      "image_alt": "Short plain description of the image",
      "video": { "title": "…", "url": "https://www.youtube.com/watch?v=…" }
    },
    { "tier": "short", "title": "…", "url": "…", "source": "…", "published": "…",
      "importance": 7, "relevance": 8, "score": 15, "summary": "…",
      "image_url": "…", "image_alt": "…" },
    { "tier": "brief", "title": "…", "url": "…", "source": "…", "published": "…",
      "importance": 5, "relevance": 4, "score": 9, "summary": "…",
      "image_url": "…", "image_alt": "…" }
  ]
}
```
   Omit `video` when there is none, `image_url` / `image_alt` when no image was found, and
   `image_credit` when the image comes from the linked page itself. Items must be in ranked order.

Write plain English: short sentences, no hype, no emoji. Do not edit any other file, and never
change anything in `state/`: the job updates it after the brief is checked and built.
