# NEO League S3 Platform — Implementation Plan

Approved by the project owner on 16 Dec 2026. Source: *NEO League Season 3 –
Competition Platform, Project Proposal v1.1* (R1–R10). Working rules for
contributors: [`apps/neo-league/AGENTS.md`](../../apps/neo-league/AGENTS.md).

## Goal

Run the whole Round 1 journey of Hackathon Day (13 Mar 2027) — registration,
team matching, check-in, checkpoint submissions, judging, scoring and the live
Hallway Display — in one platform. Quality is enforced by automated gates; the
project owner approves acceptance criteria and verifies output through
Evidence Reports.

## Decisions

| # | Topic | Decision |
|---|---|---|
| A1 | Scope | Whole platform; work split between Dũng / Đạt / Phúc as in the proposal |
| A2 | Database | `public.nl_*` tables, RLS on every table |
| A3 | Language | English only in v1 (no `[locale]` segment) |
| A4 | Testing | Vitest + fast-check + pgTAP from Phase 0; Playwright from Phase 3; k6 in Phase 5 |
| A5 | CI | GitHub Actions in `rmit-nct/hub` (`neo-league-gates.yaml`) |
| A6 | Process | Everyone follows the same workflow, `AGENTS.md` and gates |
| A7 | Branching | Feature PRs into `feat/neo-league-s3-platform`, which merges to `main` |
| UI | Visual | Default shadcn look until the visual direction is decided; styling stays in `ui/` folders |

## Architecture

Modular monolith inside `apps/neo-league` (Next.js 16, React 19, Supabase).
12 modules — `identity`, `teams`, `matching`, `attendance`, `event-control`,
`submissions`, `judging`, `scoring`, `leaderboard`, `audit`, `exports`,
`notifications` — each with `domain / application / infrastructure / ui` layers
and an `index.ts` public API. `src/app` only routes. Official logic lives in
Postgres (SQL views/functions, RPC transactions, RLS).

Stack: Server Actions + Route Handlers, Supabase (Postgres, Auth with Google,
Realtime, Storage), zod, react-hook-form, SWR (polling fallback only),
`@ncthub/ui` + Tailwind 4, pdf-lib, qrcode.react, `packages/transactional` via
Vercel Cron.

## Trust Pyramid

| Layer | Mechanism |
|---|---|
| Deterministic | Biome (bans `useEffect`, `Date`, `any` in platform code), `tsc` strict, dependency-cruiser architecture rules, pgTAP harness invariants (RLS on, invoker views, pinned `search_path`), generated DB types |
| Verification | Vitest + fast-check property tests, concurrency tests on a real database, Feature Map coverage, DB health-check view, Hackathon Day simulation with a fake clock, Playwright E2E, k6 |
| Judgment | `AGENTS.md`, skills (`neo-league-add-feature`, `-add-module`, `-add-migration`), Claude Code hooks (Biome after edits, gates before finishing), independent `/code-review` |

`bun run gates:selftest` plants one violation per rule and proves the right
gate fails for the right reason.

## Workflow per feature

1. Feature Map entry with acceptance criteria → **owner approves**
2. Tagged tests first (red)
3. Implement until all gates are green
4. Independent review + CI
5. PR with Evidence Report, preview/screenshots, known gaps → **owner verifies**

## Roadmap

| Phase | Dates | Content | Owner checkpoint |
|---|---|---|---|
| 0. Harness | 17–19 Dec 2026 | Gates, CI, hooks, skills, this plan | Gate self-test report |
| 1. Spec | 18–20 Dec 2026 | Data model, team state machine, RLS matrix, Feature Map for R1–R2 | **Approve spec + criteria** |
| 2. Registration ⚠️ critical path | 21 Dec 2026 – 2 Jan 2027 | identity + teams migrations, Google auth, onboarding, create/join team, caps/lock, commitment/withdraw, Team Finder | Evidence Report + preview |
| Live | **4 Jan 2027** | Registration and Team Finder open | Production smoke test |
| 3. Hackathon core | 5–31 Jan 2027 | event-control, submissions + validity checks, judging, scoring SQL, QR check-in, simulation + Playwright | **Midpoint 31 Jan: all four parts end to end** |
| 4. Polish | 1–25 Feb 2027 (Tết ~6–14 Feb) | Matching (run 26 Feb), Hallway Display + Freeze/Reveal, admin controls, alerts, one-time codes, reminder emails | Evidence Reports |
| 5. Test | 26 Feb – 10 Mar 2027 | k6 (200 users), security review, full-day simulation, RMIT Wi-Fi (WebSocket fallback) | Load + security report |
| 6. Dry run & event | 11–13 Mar 2027 | Rehearsal, operator guide, judge guide | Owner + organizers |
| 7. Wrap-up | until 31 Mar 2027 | README, demo video, fixes, data-deletion script (by 8 Aug 2027) | Final handover |

## Risks

1. **Visual not decided while registration must go live on 4 Jan** — ship the
   default UI and restyle later.
2. **Google OAuth production credentials** must be configured on Supabase
   production by ~30 Dec (needs an admin).
3. **Phase 2 is tight and spans the holidays** — fallback: open registration
   first, Team Finder by ~7 Jan (needs organizer agreement).
4. **Rubric and Challenge Brief are final only by 20 Feb** — rubric is stored
   as configuration, editable without a migration.
