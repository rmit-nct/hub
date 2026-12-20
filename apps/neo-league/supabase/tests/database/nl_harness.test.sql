-- NEO League harness invariants. These apply to every nl_* object, present
-- and future, so a new migration cannot quietly skip them.
begin;

create extension if not exists pgtap with schema extensions;

select plan(5);

-- Every NEO League table must have Row Level Security enabled.
select is_empty(
  $$
    select c.relname::text
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and c.relname like 'nl\_%'
      and not c.relrowsecurity
  $$,
  '[harness] every public.nl_* table has RLS enabled'
);

-- Views run with the owner's rights by default, which bypasses RLS. A view
-- must use security_invoker unless its comment documents why it may not
-- (e.g. the public leaderboard): COMMENT ON VIEW ... IS '@security-definer: <reason>'.
select is_empty(
  $$
    select c.relname::text
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('v', 'm')
      and c.relname like 'nl\_%'
      and not coalesce(
        'security_invoker=true' = any (c.reloptions)
          or 'security_invoker=on' = any (c.reloptions),
        false
      )
      and coalesce(obj_description(c.oid, 'pg_class'), '')
        not like '@security-definer:%'
  $$,
  '[harness] every public.nl_* view uses security_invoker or documents why not'
);

-- SECURITY DEFINER functions must pin search_path to prevent hijacking.
select is_empty(
  $$
    select p.proname::text
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname like 'nl\_%'
      and p.prosecdef
      and not exists (
        select 1 from unnest(coalesce(p.proconfig, '{}')) cfg
        where cfg like 'search_path=%'
      )
  $$,
  '[harness] every SECURITY DEFINER public.nl_* function sets search_path'
);

-- No function is callable by everyone by default: an RPC is reachable only
-- when a migration grants it to a role explicitly (PUBLIC means anyone,
-- including anonymous REST calls).
select is_empty(
  $$
    select p.proname::text
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname like 'nl\_%'
      and (p.proacl is null or exists (
        select 1 from aclexplode(p.proacl) a
        where a.grantee = 0 and a.privilege_type = 'EXECUTE'
      ))
  $$,
  '[harness] no public.nl_* function is executable by PUBLIC'
);

-- Anonymous visitors may call only the functions listed here.
select is_empty(
  $$
    select p.proname::text
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname like 'nl\_%'
      and has_function_privilege('anon', p.oid, 'execute')
      and p.proname not in ('nl_registration_status')
  $$,
  '[harness] anonymous visitors can call only the allow-listed public.nl_* functions'
);

select * from finish();

rollback;
