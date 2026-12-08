# My AI Daily Brief

A personal daily AI news brief for a product designer who builds with Claude. Static site, no dependencies.

## How it works
- `run.sh` (launchd job `com.aidailybrief.daily.plist`, every 5 min, once a day after 05:00) runs a headless
  `claude -p` with `prompt.md` on the personal Gmail subscription (token in `~/Coding/ai-daily-brief-token`,
  never an API key). It writes `data/briefs/DATE.json`, validates it, runs `fetch-images.mjs`, `build.mjs`,
  updates `state/`, then commits and pushes; Cloudflare Pages serves `site/`.
- Edit `sources.md` (where news comes from) and `preferences.md` (reader's taste, used for scoring).
- Design: `versions/v3.mjs` + `site/css/v3.css` (Notion-blog layout, Fantastical sidebar). Helpers in `lib.mjs`.

## Commands
- `npm run build` — render `site/` from `data/briefs/`
- `npm run lint`, `npm test`
- `zsh run.sh --force` — run the daily job now (uses the Gmail token)

## Rules
- Verdana everywhere; UI text ≥14 px, 12 px only next to 14 px; tokens only in CSS.
- Never put text over images; every item links to its original source.
- The page stays `noindex` until Nace decides otherwise.
