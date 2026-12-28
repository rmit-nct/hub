# AGENTS.md — NEO League S3 Platform

Rules for anyone (human or AI) working on the NEO League Season 3 competition
platform in `apps/neo-league` (app and its own Supabase project in
`apps/neo-league/supabase`, D1). The root `AGENTS.md` still applies;
this file adds to it. Plan and spec: `apps/docs/neo-league/` (NCT docs site).

**Most of these rules are enforced by gates.** If a gate disagrees with this
file, the gate wins — fix the file.

## 1. Workflow (do not skip steps)

1. **Feature Map first.** Write or update the requirement in
   `apps/docs/neo-league/features/<module>.mdx` with `status: draft`. A human
   approves it in the "Requirement approval" table of
   `apps/docs/neo-league/spec/index.mdx`; the PR that implements it changes it
   to `status: approved` together with its tagged tests.
   **Do not implement anything that is not approved.**
2. **Tests first.** Tag every test with its requirement ID:
   `it('[R1.team.cap-40] rejects the 41st team', …)` or, in pgTAP,
   `'[R1.team.cap-40] …'` as the description.
3. **Implement** until `bun run gates` is green.
4. **Independent review** by Codex (`bash scripts/review.sh`), plus the
   `neo-league-reviewer` agent for database, permission or locking changes,
   then open a PR to
   `feat/neo-league-s3-platform` with the Evidence Report (see §6).
5. **Verify report**: a Claude Artifact with one ✓/✗ card per requirement,
   each with screenshot evidence. Fix every ✗ (with new screenshots) until
   all cards are ✓, then merge. Full steps: skill `neo-league-add-feature`.

## 2. Architecture: modular monolith

```
src/
├── app/            routing only — pages/layouts call module public APIs
├── modules/<name>/
│   ├── domain/          pure TS types + rules. No I/O, no React, no Supabase
│   ├── application/     actions.ts ('use server', zod-validated), queries.ts
│   ├── infrastructure/  repository.ts — the only place that talks to Supabase
│   ├── ui/              components for this module
│   ├── __tests__/
│   └── index.ts         PUBLIC API — the only file other code may import
└── shared/         kernel: db, auth (guards), clock, errors, ui
```

Modules: `identity`, `teams`, `matching`, `attendance`, `event-control`,
`submissions`, `judging`, `scoring`, `leaderboard`, `audit`, `exports`,
`notifications`. Admin Console is a route group, not a module.

Enforced by `.dependency-cruiser.cjs` (gate `arch`):

| Rule | Meaning |
|---|---|
| `module-public-api-only` | Other modules import `@/modules/x`, never `@/modules/x/...` |
| `app-uses-public-api-only` | Routes import modules only through `index.ts` |
| `domain-is-pure`, `domain-no-packages` | `domain/` imports only `domain/`, `shared/clock`, `shared/errors` and `zod` |
| `ui-does-not-touch-infrastructure` | `ui/` → `application/` → `infrastructure/` |
| `supabase-only-in-infrastructure` | Supabase clients only in `infrastructure/` and `shared/db` |
| `shared-does-not-import-modules`, `no-circular` | Dependencies flow one way |

## 3. Banned patterns (gate `lint`, new code only)

- **`useEffect` / `useLayoutEffect`.** Derive values during render, fetch in a
  Server Component, react to events in handlers, use Supabase Realtime through
  the hook provided in `shared/`. If you think you need one, stop and ask.
- **The `Date` global** outside `src/shared/clock`. All time comes from the
  clock module so deadlines use server time in `Asia/Ho_Chi_Minh` and tests can
  fake it.
- **`any`.** Use `unknown` and narrow, or a zod schema.

The existing marketing site (`src/components`, `src/app/(marketing)`) is not
covered by these rules; do not extend it with platform logic.

## 4. Database (gate `db`)

- NEO League has its **own Supabase project** (D1): config, migrations and
  pgTAP tests live in `apps/neo-league/supabase/`. Never put NEO League objects
  in `apps/db` (the Hub's project).
- Migrations live in `apps/neo-league/supabase/migrations`, named
  `<timestamp>_nl_<module>_<change>.sql`. Never edit a merged migration.
- pgTAP tests live in `apps/neo-league/supabase/tests/database`.
- Every table is `public.nl_*` and **has RLS enabled** with explicit policies.
- Official calculations (scores, Speed Points, ranks, caps) run in SQL
  functions/views — the browser never computes official results.
- Views use `with (security_invoker = true)`. A view that must bypass RLS (the
  public leaderboard) needs `COMMENT ON VIEW … IS '@security-definer: <reason>'`.
- `SECURITY DEFINER` functions must `set search_path = ''`.
- Writes that race (join team, cap 40, submit checkpoint) go through one RPC
  in one transaction, with a test that runs them concurrently.
- After changing the schema run `bun sb:typegen` (writes
  `src/shared/db/database.types.ts`) and commit the types.

## 5. Commands

Run from `apps/neo-league`:

| Command | What it does |
|---|---|
| `bun sb:start` / `bun sb:stop` | NEO League's local Supabase (ports 81xx; runs alongside the Hub's 80xx stack) |
| `bun sb:reset` | Re-apply migrations and seed, regenerate types |
| `bun run gates` | All gates + Evidence Report (db gate needs `bun sb:start`) |
| `bun run gates --skip-db` | Fast loop without the database |
| `bun run gates --only lint,arch` | A subset |
| `bun run gates:selftest` | Proves each gate catches a planted violation |
| `bun run test` | Vitest only |
| `bun run check:arch` | dependency-cruiser only |

Claude Code hooks (`.claude/settings.json`) run Biome after every edit in this
app and run `gates --skip-db` before finishing a turn with uncommitted changes.
The second one is skipped while nothing has changed since the last green run.

## 6. Definition of Done

A change is done only when **all** of these hold:

- [ ] Every requirement it touches is `approved` in the Feature Map.
- [ ] Every such requirement has at least one tagged test.
- [ ] `bun run gates` is green **including `db`** (a skipped gate is not a pass).
- [ ] New tables have RLS + pgTAP tests for who can and cannot read/write.
- [ ] No unexplained TODOs; known gaps are listed in the PR.
- [ ] The PR description contains the Evidence Report produced by
      `bun run gates --report evidence.md`, a "Review" section and a
      "Known gaps" section.
- [ ] The Verify report has a screenshot on every card and every card is ✓.

## 7. UI

Visual design is not decided yet. Use plain `@ncthub/ui` (shadcn) components
and Tailwind defaults; keep styling inside `ui/` folders so it can be replaced
later without touching logic. Judge Portal and check-in screens are
mobile-first.
