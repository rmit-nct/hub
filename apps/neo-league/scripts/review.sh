#!/usr/bin/env bash
# Independent review by Codex (another vendor's model) of this branch's commits.
# Read-only is enforced by Codex's sandbox. Prints the review.
# The change, the rules and the touched requirements are part of the prompt,
# because some machines (Ubuntu 24.04+) block that sandbox from running
# commands; where it works, Codex can also read the rest of the repository.
#
#   bash scripts/review.sh "R4.submit.gate, R4.control.status-banner"
#   BASE=origin/main bash scripts/review.sh "none, tooling only"
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
cd "$root"
base="${BASE:-origin/feat/neo-league-s3-platform}"
about="${1:?Say which requirement IDs this branch touches}"

command -v codex >/dev/null && codex login status >/dev/null 2>&1 || {
  echo "Codex is not installed or not signed in: use the neo-league-reviewer agent instead." >&2
  exit 3
}
[ -n "$(git diff --name-only "$base...HEAD")" ] || {
  echo "Nothing to review: no commits since $base." >&2
  exit 2
}

out="$(mktemp)"
trap 'rm -f "$out" "$out.log"' EXIT
{
  # The same instructions as the Claude reviewer, without its frontmatter.
  awk '/^---$/ && n < 2 { n++; next } n == 2' .claude/agents/neo-league-reviewer.md
  echo
  echo "Diff range: git diff $base...HEAD"
  echo "Touched requirements: $about"
  cat <<'NOTE'
Your sandbox is read-only and cannot reach the database: prove findings by
reading, and say what the caller should run to confirm them. If commands do not
run at all, review from the text below, do not ask for more access, and name
the code you would have needed to see.
Make the last line exactly "REVIEW COMPLETE" if you reviewed the change, or
"REVIEW INCOMPLETE" if you could not.
NOTE
  echo; echo "===== apps/neo-league/AGENTS.md"; cat apps/neo-league/AGENTS.md
  for id in $(grep -oE 'R[0-9]+\.[a-z-]+\.[a-z0-9-]+' <<<"$about" | sort -u); do
    echo "===== requirement $id"
    grep -rhF -A 25 "## $id " apps/docs/neo-league/features | head -40 || true
  done
  echo "===== commits"; git log --format='%h %s' "$base..HEAD"
  echo "===== diff, with the whole surrounding functions"
  git diff --function-context "$base...HEAD" -- . \
    ':(exclude)bun.lock' ':(exclude)*.png' ':(exclude)*database.types.ts'
} | codex exec --sandbox read-only --ephemeral --color never \
  -c model_reasoning_effort='"high"' -o "$out" - >"$out.log" 2>&1 || {
  tail -20 "$out.log" >&2
  exit 1
}
grep -m1 '^model:' "$out.log" || true
cat "$out"
# A run that could not review must not look like a clean review.
[ "$(grep -v '^[[:space:]]*$' "$out" | tail -1)" = "REVIEW COMPLETE" ] || {
  echo "Codex did not complete the review." >&2
  exit 1
}
