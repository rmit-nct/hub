-- NEO League harness invariants. These apply to every nl_* object, present
-- and future, so a new migration cannot quietly skip them.
begin;

create extension if not exists pgtap with schema extensions;

select plan(7);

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
      and p.proname not in ('nl_registration_status', 'nl_display_board', 'nl_display_feed', 'nl_display_state')
  $$,
  '[harness] anonymous visitors can call only the allow-listed public.nl_* functions'
);

-- Signed-in users may call only the app's RPCs listed here. A new RPC is
-- added to this list on purpose; an internal helper never is.
select is_empty(
  $$
    select p.proname::text
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname like 'nl\_%'
      and has_function_privilege('authenticated', p.oid, 'execute')
      and p.proname not in (
        'nl_admin_add_member', 'nl_admin_adjust_checkpoint', 'nl_admin_board_extras',
        'nl_admin_close_judging', 'nl_admin_dashboard', 'nl_admin_discard_match_run',
        'nl_admin_display_token', 'nl_admin_disqualify_team', 'nl_admin_export',
        'nl_admin_failed_emails', 'nl_admin_final_lock', 'nl_admin_invite_staff',
        'nl_admin_issue_login_code', 'nl_admin_judging_overview',
        'nl_admin_leaderboard', 'nl_admin_mark_no_show', 'nl_admin_move_member',
        'nl_admin_move_submission', 'nl_admin_override_score',
        'nl_admin_publish_match_run', 'nl_admin_reinstate_team',
        'nl_admin_remove_member', 'nl_admin_reopen_judging', 'nl_admin_retry_emails',
        'nl_admin_reveal_next', 'nl_admin_rotate_display_token', 'nl_admin_set_captain',
        'nl_admin_set_match_group', 'nl_admin_set_panel_judge',
        'nl_admin_set_speed_revoked', 'nl_admin_snapshot_export', 'nl_admin_snapshots',
        'nl_admin_undo_checkin', 'nl_admin_update_profile', 'nl_admin_update_rubric',
        'nl_admin_update_settings', 'nl_admin_withdraw_team', 'nl_am_checkin_staff',
        'nl_build_match_draft', 'nl_can_read_submission_file',
        'nl_can_upload_submission_file', 'nl_cancel_team_request', 'nl_check_in',
        'nl_checkin_counts', 'nl_checkin_lookup', 'nl_claim_staff_invites',
        'nl_commit_team', 'nl_create_team', 'nl_display_board', 'nl_display_feed',
        'nl_display_state', 'nl_event_status', 'nl_finder_list_people',
        'nl_finder_list_teams', 'nl_is_admin', 'nl_is_staff', 'nl_join_team',
        'nl_judge_file_path', 'nl_judge_queue', 'nl_judge_submission', 'nl_leave_team',
        'nl_match_run_published', 'nl_my_checkin_code', 'nl_my_match_proposal',
        'nl_my_scores', 'nl_my_team_is_checked_in', 'nl_my_team_requests',
        'nl_public_board_state', 'nl_regenerate_invite_code', 'nl_registration_status',
        'nl_remove_member', 'nl_respond_match_proposal', 'nl_respond_team_request',
        'nl_save_finder_card', 'nl_save_score', 'nl_send_team_request',
        'nl_set_team_openness', 'nl_submission_prepare', 'nl_team_id_of',
        'nl_team_roster', 'nl_transfer_captain', 'nl_upsert_profile', 'nl_withdraw_team'
      )
  $$,
  '[harness] signed-in users can call only the allow-listed public.nl_* RPCs'
);

-- Every admin function is really called, by each kind of person who is not an
-- admin; a new one that forgets its role check fails here.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at)
  select id::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', email, now()
  from (values
    ('a0000000-0000-0000-0000-000000000001', 'visitor@harness.test'),
    ('a0000000-0000-0000-0000-000000000002', 'judge@harness.test'),
    ('a0000000-0000-0000-0000-000000000003', 'checkin@harness.test')) v (id, email);
insert into public.nl_staff (user_id, role) values
  ('a0000000-0000-0000-0000-000000000002', 'judge'),
  ('a0000000-0000-0000-0000-000000000003', 'checkin');

create function pg_temp.admin_answers()
returns table (who text, fn text, answer text)
language plpgsql
as $$
declare
  v_fn record;
  v_args text;
begin
  for who in select u.email from auth.users u where u.email like '%@harness.test' loop
    perform set_config('request.jwt.claims', json_build_object(
      'role', 'authenticated', 'sub', (select u.id from auth.users u where u.email = who))::text, true);
    for v_fn in
      select p.oid, p.proname from pg_proc p
      where p.pronamespace = 'public'::regnamespace
        and has_function_privilege('authenticated', p.oid, 'execute')
        and (p.proname like 'nl\_admin\_%' or p.prosrc like '%nl_require_admin%')
    loop
      select coalesce(string_agg('null::' || format_type(a.t, null), ', ' order by a.n), '')
        into v_args
        from pg_proc p, unnest(p.proargtypes::oid[]) with ordinality a (t, n) where p.oid = v_fn.oid;
      fn := v_fn.proname;
      begin
        set local role authenticated;
        execute format('select * from public.%I(%s)', v_fn.proname, v_args);
        answer := 'it ran';
      exception when others then
        answer := sqlerrm;
      end;
      reset role;
      return next;
    end loop;
  end loop;
end;
$$;

select is_empty(
  $$ select * from pg_temp.admin_answers() where answer <> 'NL_NOT_ADMIN' $$,
  '[harness] every admin function refuses participants, judges and check-in staff'
);

select * from finish();

rollback;
