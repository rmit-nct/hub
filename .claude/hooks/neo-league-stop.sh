#!/usr/bin/env bash
# Stop: when NEO League files have uncommitted changes, run the fast gates
# (everything except the database) and refuse to finish while they fail.
# Skipped when nothing the gates read has changed since the last green run.
set -uo pipefail

input="$(cat)"
root="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}" || exit 0
cd "$root" || exit 0

# The gates do not read .env.example, so a local edit there is not a change.
app=(apps/neo-league apps/docs/neo-league ':(exclude)apps/neo-league/.env.example')
[ -n "$(git status --porcelain -- "${app[@]}")" ] || exit 0

# Fingerprint of the commit plus every uncommitted change the gates can see.
inputs=("${app[@]}" packages package.json bun.lock biome.json .gitignore .github)
fingerprint() {
  {
    git rev-parse HEAD
    git diff HEAD --binary -- "${inputs[@]}"
    git ls-files -z --others --exclude-standard -- "${inputs[@]}" |
      xargs -0r sha256sum
    # Ignored by git, but read by the gates: installed packages, route types.
    find -L node_modules apps/neo-league/node_modules -mindepth 2 -maxdepth 3 \
      -name package.json -printf '%p %i %T@\n' 2>/dev/null | sort
    find apps/neo-league/.next -path '*/types/*' -name '*.ts' -print0 2>/dev/null |
      sort -z | xargs -0r sha256sum
  } | sha256sum
}
green="$(git rev-parse --absolute-git-dir)/neo-league-gates-green"
now="$(fingerprint)"
[ "$(cat "$green" 2>/dev/null)" = "$now" ] && exit 0

cd apps/neo-league || exit 0
if out="$(bun run gates --skip-db 2>&1)"; then
  echo "$now" >"$green"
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
