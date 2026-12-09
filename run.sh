#!/bin/zsh
# Daily job: once per day, after 05:00, write the brief with Claude Code and build the site.
# launchd starts it every 5 minutes (a run missed during sleep fires soon after wake);
# it exits at once if today's brief is done.

export PATH="/usr/local/bin:/opt/homebrew/bin:$HOME/.local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd "${0:A:h}" || exit 1
mkdir -p logs state data/briefs
unsetopt BG_NICE  # keep background jobs (claude, watchdog) at normal priority

TODAY=$(date +%F)
LOG="logs/$TODAY.log"
LAST=$(cat state/last-brief.txt 2>/dev/null)
ATTEMPTS_FILE="state/attempts-$TODAY"
MAX_ATTEMPTS=3

# Attempt counters from earlier days are stale.
for f in state/attempts-*(N); do [[ "$f" != "$ATTEMPTS_FILE" ]] && rm -f "$f"; done

[[ "$LAST" == "$TODAY" && "$1" != "--force" ]] && exit 0
(( $(date +%H) < 5 )) && [[ "$1" != "--force" ]] && exit 0
# Without the Gmail token, claude would fall back to the work login: never run then.
TOKEN_FILE="$HOME/Coding/ai-daily-brief-token"
if [[ ! -s "$TOKEN_FILE" ]]; then
  grep -q "^$TODAY" logs/missing-token.log 2>/dev/null || echo "$(date '+%F %T') no token file" >> logs/missing-token.log
  exit 1
fi
ATTEMPTS=$(cat "$ATTEMPTS_FILE" 2>/dev/null || echo 0)
(( ATTEMPTS >= MAX_ATTEMPTS )) && [[ "$1" != "--force" ]] && exit 0
# Space retries an hour apart, so a short outage doesn't use up the day's attempts.
[[ -f "$ATTEMPTS_FILE" && "$1" != "--force" ]] && (( $(date +%s) - $(stat -f %m "$ATTEMPTS_FILE") < 3600 )) && exit 0
echo $((ATTEMPTS + 1)) > "$ATTEMPTS_FILE"

exec >> "$LOG" 2>&1
echo "=== $(date '+%F %T') attempt $((ATTEMPTS + 1))"

# Wait for the network after wake (36 tries, 5 s apart).
for i in {1..36}; do
  curl -sfI --max-time 5 https://www.anthropic.com >/dev/null && break
  sleep 5
done

SINCE=${LAST:-$(date -v-3d +%F)}
[[ "$SINCE" == "$TODAY" ]] && SINCE=$(date -v-1d +%F)

# Claude Code runs on the personal (Gmail) subscription via its long-lived token, never an API key.
unset ANTHROPIC_API_KEY
export CLAUDE_CODE_OAUTH_TOKEN=$(tr -d '[:space:]' < "$TOKEN_FILE")

# Project settings only: the user's hooks, sandbox, model and plugins and all MCP servers stay out.
# Without the user's sandbox, curl can reach the sources; --allowedTools stays the only gate.
PROMPT=$(sed -e "s/{{TODAY}}/$TODAY/g" -e "s/{{SINCE}}/$SINCE/g" prompt.md)
BRIEF="data/briefs/$TODAY.json"
claude -p "$PROMPT" \
  --setting-sources project \
  --strict-mcp-config \
  --permission-mode acceptEdits \
  --allowedTools "Read" "Write" "Edit" "Glob" "Grep" "WebFetch" "WebSearch" "Bash(curl:*)" \
  --disallowedTools "ScheduleWakeup" \
  < /dev/null &
CLAUDE_PID=$!
# Hard limit: stop claude after 30 minutes. (ScheduleWakeup is off: a pending wakeup keeps claude -p
# open after the brief is written, until this limit.)
( sleep 1800; kill $CLAUDE_PID ) 2>/dev/null &
WATCHDOG_PID=$!
wait $CLAUDE_PID
RC=$?
kill $WATCHDOG_PID 2>/dev/null
if (( RC != 0 )); then
  echo "claude failed ($RC)"
  # A brief from a failed run is never built.
  [[ -f "$BRIEF" ]] && mkdir -p data/rejected && mv "$BRIEF" "data/rejected/$TODAY-$(date +%H%M%S).json"
  exit 1
fi

# A bad brief goes to data/rejected/ so it never reaches the build or blocks later days.
node -e '
const [file, today] = process.argv.slice(1);
const b = JSON.parse(require("fs").readFileSync(file, "utf8"));
const ok = b.date === today && Array.isArray(b.items) && b.items.length > 0 &&
  b.items.filter((i) => i.tier === "top").length === 1 &&
  b.items.every((i) => i.title && /^https?:\/\//.test(i.url) && i.source && i.tier &&
    ["importance", "relevance", "score"].every((k) => typeof i[k] === "number"));
if (!ok) throw new Error("wrong shape");
' "$BRIEF" "$TODAY" || {
  echo "brief JSON missing or invalid"
  mkdir -p data/rejected
  [[ -f "$BRIEF" ]] && mv "$BRIEF" "data/rejected/$TODAY-$(date +%H%M%S).json"
  exit 1
}

# Images are optional: a failed download never fails the run.
# Record when this brief was made (shown on the page).
node -e '
const fs = require("fs"), f = process.argv[1];
const b = JSON.parse(fs.readFileSync(f, "utf8"));
b.generated_at = new Date().toISOString();
fs.writeFileSync(f, JSON.stringify(b, null, 2) + "\n");
' "$BRIEF"
node fetch-images.mjs "$BRIEF" || echo "image fetch failed"

node build.mjs || { echo "build failed"; exit 1; }

node -e '
const fs = require("fs");
const b = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
fs.appendFileSync("state/seen.txt", b.items.map((i) => i.url + "\n").join(""));
' "$BRIEF"
echo "$TODAY" > state/last-brief.txt
rm -f state/attempts-*

# Publish: push the new brief to GitHub; Cloudflare Pages deploys site/ from there.
# A failed push is retried with the next day's brief.
if git remote get-url origin >/dev/null 2>&1; then
  git add data/briefs site state/seen.txt state/last-brief.txt \
    && git commit -q -m "Brief $TODAY" \
    && git push -q origin HEAD \
    || echo "publish failed"
fi
echo "=== done $(date '+%T')"
