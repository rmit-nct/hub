---
name: neo-league-add-feature
description: Use when implementing any NEO League S3 platform feature or requirement (apps/neo-league and its own Supabase project, nl_* tables), or when opening, reporting on or merging a NEO League PR.
---

# Add a NEO League feature

Read `apps/neo-league/AGENTS.md` first. Follow these steps in order. End every
phase with one short line to the user summarising what was done.

0. **Plan.** Write the phase plan and share it; it needs no approval.
1. **Requirement approved.** Find it in `apps/docs/neo-league/features/*.mdx`.
   Missing or not ticked in the "Requirement approval" table of
   `apps/docs/neo-league/spec/index.mdx` → write/adjust the entries (ID,
   Given/When/Then) and **stop**: the user approves one feature file at a
   time. This is the only approval before code. The implementing PR
   flips it to `status: approved` together with its tagged tests (the Feature
   Map gate fails an approved ID without a test).
2. **Write tests first**, each tagged `[<ID>]` in its name/description:
   - pure rules → Vitest in `src/modules/<m>/__tests__/` (use fast-check for
     rules with many inputs: caps, ranking, matching);
   - DB rules, RLS, races → pgTAP in `apps/neo-league/supabase/tests/database/`.
   Run them and confirm they fail for the right reason.
3. **Implement** inside the module layers (domain → infrastructure →
   application → ui). New tables: use the `neo-league-add-migration` skill.
   New module: use the `neo-league-add-module` skill.
4. **Gates:** `cd apps/neo-league && bun run gates --require-db` until all 6
   are green. Never weaken a gate, rule or test to get green — ask instead.
5. **Cursor review**, read-only. Write a brief file (diff range vs
   `feat/neo-league-s3-platform`, the touched Feature Map entries,
   `apps/neo-league/AGENTS.md`; report correctness bugs, RLS/race holes and
   requirements without a real test, each with file:line), then run
   `$ORCA_CLI_COMMAND orchestration worker-start --environment local --worktree current --agent cursor --spec-file <brief>`
   and end your turn; Orca wakes you with its report. Fix findings you can
   confirm and rerun step 4. Cursor or Orca unavailable → say so in the PR and
   in the Verify report; never skip silently.
6. **PR** into `feat/neo-league-s3-platform` with the output of
   `bun run gates --report <file>`, a "Review" section (each Cursor finding and
   what you did, rejected ones with the reason) and a "Known gaps" section.
7. **Verify report** published with the `Artifact` tool (load
   `artifact-design` and `artifact-capabilities` first). Capture evidence into
   `apps/neo-league/.verify-evidence/pr-<n>/` (gitignored) and embed **all** of
   it in the report:
   - anything visible: run the app locally (from `apps/neo-league`: `bun sb:start`, `bun dev`), drive
     the changed screens in headless Chrome (Playwright, `channel: 'chrome'`)
     and screenshot each state, plus the resulting `nl_*` rows;
   - always: screenshots of the gate run, tagged test results, the CI checks
     page and the Cursor review.
   One card per requirement ID (or per plan item when no ID is touched), each
   with **at least one screenshot**, a ✓/✗ verdict and a note stored with the
   `db` capability. A card without a screenshot is not ready: do not publish.
   Link the report in the PR.
8. **Fix loop.** Read the verdicts with `ArtifactData` when the user says they
   are done. For each ✗: fix, rerun step 4, take **new** screenshots for that
   card, clear its verdict, keep the ✓ cards, republish to the **same URL**
   and push. Repeat until every card is ✓.
9. **Merge** only when every card is ✓ and the user agrees.
