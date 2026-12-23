#!/usr/bin/env bash
# Independent review by Codex (another vendor's model) of this branch's commits.
# Read-only is enforced by Codex's sandbox. Prints the review.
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
  # The same instructions as the fallback agent, without its frontmatter.
  awk '/^---$/ && n < 2 { n++; next } n == 2' .claude/agents/neo-league-reviewer.md
  echo
  echo "Diff range: git diff $base...HEAD"
  echo "Touched requirements: $about"
  echo "Your sandbox is read-only and cannot reach the database: prove findings by reading, and say what the caller should run to confirm them."
} | codex exec --sandbox read-only --ephemeral --color never \
  -c model_reasoning_effort='"high"' -o "$out" - >"$out.log" 2>&1 || {
  tail -20 "$out.log" >&2
  exit 1
}
grep -m1 '^model:' "$out.log" || true
cat "$out"
