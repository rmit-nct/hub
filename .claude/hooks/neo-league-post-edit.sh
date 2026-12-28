#!/usr/bin/env bash
# PostToolUse: Biome-check a file Claude just edited, only inside apps/neo-league.
# Exit 2 feeds the problems back to Claude so it fixes them right away.
set -uo pipefail

root="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}" || exit 0
file="$(jq -r '.tool_input.file_path // .tool_response.filePath // empty')"
[ -n "$file" ] && [ -f "$file" ] || exit 0

case "$file" in "$root"/apps/neo-league/*) ;; *) exit 0 ;; esac
case "$file" in *.ts | *.tsx | *.js | *.jsx | *.cjs | *.mjs | *.json) ;; *) exit 0 ;; esac

cd "$root/apps/neo-league" || exit 0
if ! out="$(bunx biome check "$file" 2>&1)"; then
  {
    echo "Biome found problems in ${file#"$root"/} (formatting: bunx biome check --write <file>):"
    echo "$out" | tail -40
  } >&2
  exit 2
fi
