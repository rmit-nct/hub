#!/usr/bin/env bash
# End-to-end flows (Playwright) against the local Supabase and a production
# build. Uses only the local, well-known development keys.
set -euo pipefail
cd "$(dirname "$0")/.."
eval "$(bunx supabase status -o env | sed -n 's/^\(API_URL\|ANON_KEY\|SERVICE_ROLE_KEY\)=/SB_\1=/p')"
export NEXT_PUBLIC_SUPABASE_URL="$SB_API_URL"
export NEXT_PUBLIC_SUPABASE_ANON_KEY="$SB_ANON_KEY"
export SUPABASE_SERVICE_ROLE_KEY="$SB_SERVICE_ROLE_KEY"
exec bunx playwright test "$@"
