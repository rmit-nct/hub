---
name: neo-league-add-migration
description: Use when adding or changing NEO League database objects (public.nl_* tables, views, functions, RLS policies) in apps/neo-league/supabase/migrations (NEO League's own Supabase project, never apps/db).
effort: high
---

# Add a NEO League migration

1. `cd apps/neo-league && bun sb:new nl_<module>_<change>` — always give a
   descriptive `nl_` name. Never edit a merged file.
2. In the migration:
   - tables are `public.nl_*`, `alter table … enable row level security`, then
     explicit policies per role (participant, captain, judge, admin);
   - views: `create view … with (security_invoker = true)`; if one must bypass
     RLS, add `comment on view … is '@security-definer: <reason>'`;
   - `security definer` functions: `set search_path = ''` and schema-qualify
     every name;
   - racing writes (join, caps, submit) as one RPC function in one transaction.
3. Apply locally: `bun sb:reset` (from `apps/neo-league`; regenerates
   `src/shared/db/database.types.ts`).
4. Add pgTAP tests in
   `apps/neo-league/supabase/tests/database/nl_<module>.test.sql`:
   who CAN and who CANNOT select/insert/update/delete, tagged `[<ID>]`.
   Use `set local role authenticated` + `set local request.jwt.claims` to act
   as a user.
5. `cd apps/neo-league && bun run gates` — the `db` gate also re-checks the
   harness invariants (RLS on, invoker views, pinned search_path).
