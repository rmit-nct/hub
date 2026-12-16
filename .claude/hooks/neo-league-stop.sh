#!/usr/bin/env bash
# Stop: when NEO League files have uncommitted changes, run the fast gates
# (everything except the database) and refuse to finish while they fail.
set -uo pipefail

input="$(cat)"
root="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}" || exit 0
cd "$root" || exit 0

changes="$(git status --porcelain -- apps/neo-league apps/db/supabase apps/docs/neo-league)"
[ -n "$changes" ] || exit 0

cd apps/neo-league || exit 0
if out="$(bun run gates --skip-db 2>&1)"; then
  exit 0
fi

summary="$(echo "$out" | grep -E '^▶|failed|❌' | head -20)"

# Already blocked once in this stop sequence: let Claude stop, but make the
# red gates visible to the user instead of looping forever.
if [ "$(jq -r '.stop_hook_active // false' <<<"$input")" = "true" ]; then
  jq -n --arg m "NEO League gates are still failing — do not treat this work as done:
$summary" '{systemMessage: $m}'
  exit 0
fi

{
  echo "NEO League gates failed. Fix them before finishing (run: cd apps/neo-league && bun run gates --skip-db):"
  echo "$out" | tail -60
} >&2
exit 2
