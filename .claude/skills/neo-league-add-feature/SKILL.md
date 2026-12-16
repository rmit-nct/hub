---
name: neo-league-add-feature
description: Use when implementing any NEO League S3 platform feature or requirement (apps/neo-league, apps/db nl_* tables). Walks Feature Map approval → tagged tests → implementation → gates → Evidence Report PR.
---

# Add a NEO League feature

Read `apps/neo-league/AGENTS.md` first. Follow these steps in order.

1. **Find the requirement** in `apps/docs/neo-league/features/*.mdx`.
   - Missing or `status: draft` → write/adjust the entry (ID, Given/When/Then)
     and **stop**: ask the user to approve it. Never implement a draft.
2. **Write tests first**, each tagged `[<ID>]` in its name/description:
   - pure rules → Vitest in `src/modules/<m>/__tests__/` (use fast-check for
     rules with many inputs: caps, ranking, matching);
   - DB rules, RLS, races → pgTAP in `apps/db/supabase/tests/database/`.
   Run them and confirm they fail for the right reason.
3. **Implement** inside the module layers (domain → infrastructure →
   application → ui). New tables: use the `neo-league-add-migration` skill.
   New module: use the `neo-league-add-module` skill.
4. **Gates:** `cd apps/neo-league && bun run gates` until everything is green,
   including `db` (start Supabase with `bun sb:start` if it is skipped).
   Never weaken a gate, rule or test to get green — ask instead.
5. **Review:** run `/code-review` on the diff and fix real findings.
6. **PR** into `feat/neo-league-s3-platform` with:
   `bun run gates --report /tmp/evidence.md` pasted in, preview URL or
   screenshots for UI, and a "Known gaps" section.
