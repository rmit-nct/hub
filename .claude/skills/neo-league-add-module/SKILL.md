---
name: neo-league-add-module
description: Use when creating a new business module under apps/neo-league/src/modules (identity, teams, matching, attendance, event-control, submissions, judging, scoring, leaderboard, audit, exports, notifications).
---

# Add a NEO League module

Only create modules listed in `apps/neo-league/AGENTS.md` §2; a new one needs
the user's approval.

Create `apps/neo-league/src/modules/<name>/` with:

```
domain/            types.ts (+ rules.ts) — pure, no I/O
application/       actions.ts ('use server', zod input), queries.ts
infrastructure/    repository.ts — Supabase access via @/shared/db
ui/                components (plain shadcn, visual decided later)
__tests__/
index.ts           re-export ONLY what other modules/routes may use
```

Rules:
- Export from `index.ts` deliberately; everything else is private.
- Cross-module calls go through the other module's `index.ts`.
- No `useEffect`, no `Date` (use `@/shared/clock`), no `any`.
- Finish with `bun run gates --only lint,types,arch` green.
