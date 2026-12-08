# My AI Newsroom

A one-page morning brief of the most important AI news for a product engineer who builds with Claude,
written each day by a scheduled Claude Code run and published as a static site.

![My AI Newsroom: the brief for 8 December](docs/screenshot.png)

- Live: https://my-ai-newsroom.pages.dev (Cloudflare Pages, deploys from `main`, `site/`)
- Run locally: `npm run build`, then serve `site/` (e.g. `python3 -m http.server -d site 8080`)
- Daily job: see `CLAUDE.md`. No keys live in this repo; the Claude token is a file outside it.

## How it works

1. **Schedule.** A launchd job runs `run.sh` every 5 minutes; it does real work once a day, after 05:00, and retries up to three times, an hour apart.
2. **Write.** `run.sh` starts a headless `claude -p` with `prompt.md`. Claude reads the sources in `sources.md`, scores each story for importance and for relevance to the reader (`preferences.md`), and writes `data/briefs/DATE.json` with one top story and the rest.
3. **Check.** The JSON is validated; a bad brief goes to `data/rejected/` and never reaches the site.
4. **Build.** `fetch-images.mjs` grabs each story's image, `build.mjs` renders static HTML into `site/`.
5. **Publish.** The job commits and pushes; Cloudflare Pages deploys `site/` from `main`.

Designed by BernaDigital.
