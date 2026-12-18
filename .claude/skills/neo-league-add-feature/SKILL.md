---
name: neo-league-add-feature
description: Use when implementing any NEO League S3 platform feature or requirement (apps/neo-league and its own Supabase project, nl_* tables). Walks Feature Map approval → tagged tests → implementation → gates → live verification → Codex review → Evidence Report PR → Verify report artifact.
---

# Add a NEO League feature

Read `apps/neo-league/AGENTS.md` first. Follow these steps in order.

1. **Find the requirement** in `apps/docs/neo-league/features/*.mdx`.
   - Missing or `status: draft` → write/adjust the entry (ID, Given/When/Then)
     and **stop**: ask the user to approve it. Never implement a draft.
2. **Write tests first**, each tagged `[<ID>]` in its name/description:
   - pure rules → Vitest in `src/modules/<m>/__tests__/` (use fast-check for
     rules with many inputs: caps, ranking, matching);
   - DB rules, RLS, races → pgTAP in `apps/neo-league/supabase/tests/database/`.
   Run them and confirm they fail for the right reason.
3. **Implement** inside the module layers (domain → infrastructure →
   application → ui). New tables: use the `neo-league-add-migration` skill.
   New module: use the `neo-league-add-module` skill.
4. **Gates:** `cd apps/neo-league && bun run gates` until everything is green,
   including `db` (start Supabase with `bun sb:start` if it is skipped).
   Never weaken a gate, rule or test to get green — ask instead.
5. **Drive it live** with the `verify-neo-league` skill
   (`.claude/skills/verify-neo-league/`): launch, doctor, then drive the user
   journey for every requirement ID this change touches. Save screenshots and
   the resulting `nl_*` rows to
   `apps/neo-league/.verify-evidence/<YYYY-MM-DD>-<ID>/` (gitignored).
   Gates prove the code; this proves the feature works in the real app.
   - Journey missing from its feature map → add it there, then drive it.
   - Journey fails → fix the code, never the journey.
   - Skill does not exist yet (first R1 slice) → stop and ask the user to run
     `/pstack:create-verification-skill`, writing to `.claude/skills/` (not
     `.cursor/skills/`). You cannot invoke it yourself.
6. **Review** the diff against `feat/neo-league-s3-platform` with one
   independent reviewer: Codex via Orca, read-only. Write its brief to a file
   (diff range, the touched Feature Map entries, `apps/neo-league/AGENTS.md`;
   report correctness bugs, RLS/race holes and requirements without a real
   test, each with file:line), then run
   `$ORCA_CLI_COMMAND orchestration worker-start --environment local --worktree current --agent codex --spec-file <brief>`
   and end your turn; Orca wakes you with its report. If Orca is not running,
   say so in the PR instead of skipping silently.
   Fix findings you can confirm. List the ones you reject, with the reason, in
   the PR under "Review".
7. **PR** into `feat/neo-league-s3-platform` with:
   `bun run gates --report /tmp/evidence.md` pasted in, the step 5 screenshots
   and DB state per requirement ID, and a "Known gaps" section.
8. **Verify report** for the user, published with the `Artifact` tool (load
   the `artifact-design` and `artifact-capabilities` skills first). One card
   per requirement ID: its tagged tests and results, the step 5 screenshots
   (`assets` capability), the resulting `nl_*` rows, and the Codex findings
   with what you did about each. Each card has a ✓/✗ verdict and a note box,
   saved with the `db` capability. Put the link in the PR description.
   On a new push to the PR, republish to the same URL; don't create a new one.
   When the user says they are done, read the verdicts with `ArtifactData`.
   Any ✗ → fix it and repeat from step 4. All ✓ → the PR is ready to merge.
