---
name: neo-league-add-migration
description: Use when adding or changing NEO League database objects (public.nl_* tables, views, functions, RLS policies) in apps/db/supabase/migrations.
---

# Add a NEO League migration

1. `cd apps/db && bun supabase migration new nl_<module>_<change>` — never keep
   the default `_new_migration` name (CI rejects it). Never edit a merged file.
2. In the migration:
   - tables are `public.nl_*`, `alter table … enable row level security`, then
     explicit policies per role (participant, captain, judge, admin);
   - views: `create view … with (security_invoker = true)`; if one must bypass
     RLS, add `comment on view … is '@security-definer: <reason>'`;
   - `security definer` functions: `set search_path = ''` and schema-qualify
     every name;
   - racing writes (join, caps, submit) as one RPC function in one transaction.
3. Apply locally: `bun sb:reset` (from the repo root; regenerates types).
4. Add pgTAP tests in `apps/db/supabase/tests/database/nl_<module>.test.sql`:
   who CAN and who CANNOT select/insert/update/delete, tagged `[<ID>]`.
   Use `set local role authenticated` + `set local request.jwt.claims` to act
   as a user.
5. `cd apps/neo-league && bun run gates` — the `db` gate also re-checks the
   harness invariants (RLS on, invoker views, pinned search_path).
