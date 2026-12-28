-- NEO League races (team-lifecycle "Concurrency rules"). Two real sessions
-- via dblink: session A runs an RPC and holds its transaction open, session B
-- runs the competing RPC and waits on A's lock; then A commits and B's result
-- is checked. These sessions commit, so the data uses a unique prefix and is
-- deleted at the end; the event settings are restored.
begin;
\ir _helpers.psql
create extension if not exists dblink with schema extensions;

select plan(29);

create temp table saved_settings as select * from public.nl_event_settings;
create temp table saved_checkpoints as select * from public.nl_checkpoints;

create or replace function pg_temp.connect(p_name text) returns void language plpgsql as $$
begin
  -- dblink needs password auth; 127.0.0.1 is "trust" in Supabase's pg_hba, so
  -- connect to the address this test session itself came in on.
  perform extensions.dblink_connect(p_name, format(
    'host=%s port=%s dbname=%s user=postgres password=postgres',
    host(inet_server_addr()), inet_server_port(), current_database()));
end $$;

-- Run SQL in a session as the given user (null = postgres), committed.
create or replace function pg_temp.remote(p_conn text, p_sql text) returns void language plpgsql as $$
begin
  perform extensions.dblink_exec(p_conn, p_sql);
end $$;

create or replace function pg_temp.as_user_sql(p_uid uuid) returns text language sql as $$
  select format($f$set request.jwt.claims = '{"sub":"%s","role":"authenticated"}'; set role authenticated;$f$, p_uid)
$$;

-- Run one RPC call (a query) in a session, inside its open transaction.
create or replace function pg_temp.remote_call(p_conn text, p_sql text) returns void language plpgsql as $$
begin
  perform * from extensions.dblink(p_conn, 'select 1 from (' || p_sql || ') x') as t(r int);
end $$;

-- Wait for an async query and return 'ok' or its error message.
create or replace function pg_temp.outcome(p_conn text) returns text language plpgsql as $$
declare
  v_msg text;
begin
  perform * from extensions.dblink_get_result(p_conn, false) as t(r int);
  v_msg := extensions.dblink_error_message(p_conn);
  perform * from extensions.dblink_get_result(p_conn, false) as t(r int);
  return case when v_msg = 'OK' then 'ok' else regexp_replace(split_part(v_msg, E'\n', 1), '^ERROR:\s+', '') end;
end $$;

select pg_temp.connect('setup');
select pg_temp.connect('a');
select pg_temp.connect('b');

-- Leftovers from an interrupted earlier run, then committed fixtures.
select pg_temp.remote('setup', $s$
  set session_replication_role = replica;
  delete from public.nl_audit_log where target_id in (select id::text from public.nl_teams where name like 'Conc %');
  delete from public.nl_audit_log where target_id in (select id::text from auth.users where email like 'conc-%@test.local');
  set session_replication_role = origin;
  delete from public.nl_teams where name like 'Conc %';
  delete from auth.users where email like 'conc-%@test.local';
$s$);
select pg_temp.remote('setup', $s$
  update public.nl_event_settings set
    registration_opens_at = now() - interval '1 day', registration_closes_at = now() + interval '1 day',
    finder_opens_at = now() - interval '1 day', finder_closes_at = now() + interval '1 day',
    withdraw_deadline_at = now() + interval '2 days', max_teams = 40,
    registration_closed_processed_at = null where id = 1;
  insert into auth.users (id, email, aud, role)
  select gen_random_uuid(), 'conc-' || n || '@test.local', 'authenticated', 'authenticated'
  from unnest(array['c1','c2','c3','x','y','k1','k2','k3','l1','l2','l3','t1','t2','u','r1','z','s1','s2','s3','desk1','desk2']) n;
  insert into public.nl_profiles (user_id, email, full_name, university, student_id, background,
    is_adult_confirmed, is_undergrad_confirmed, consent_at, consent_version)
  select u.id, u.email, 'Conc ' || split_part(u.email, '@', 1), 'Concurrency University',
    upper(substr(replace(u.id::text, '-', ''), 1, 12)), 'tech', true, true, now(), '2027-1'
  from auth.users u where u.email like 'conc-%@test.local' and u.email not like 'conc-desk%';
$s$);

create or replace function pg_temp.cid(p text) returns uuid language sql as $$
  select id from auth.users where email = 'conc-' || p || '@test.local' $$;

-- Teams: "Conc Three" (c1 captain, c2, c3); "Conc K" and "Conc L" forming with 3;
-- "Conc T" (t1 captain, t2).
select pg_temp.remote('setup', format($s$
  with t as (insert into public.nl_teams (name, name_key, invite_code, created_by)
    values ('Conc Three', 'conc three', public.nl_new_invite_code(), %1$L) returning id)
  insert into public.nl_team_members (team_id, user_id, member_role, joined_via)
  select t.id, u, case when u = %1$L then 'captain' else 'member' end::public.nl_member_role, 'code'
  from t, unnest(array[%1$L, %2$L, %3$L]::uuid[]) u;
$s$, pg_temp.cid('c1'), pg_temp.cid('c2'), pg_temp.cid('c3')));
select pg_temp.remote('setup', format($s$
  with t as (insert into public.nl_teams (name, name_key, invite_code, created_by)
    values ('Conc K', 'conc k', public.nl_new_invite_code(), %1$L) returning id)
  insert into public.nl_team_members (team_id, user_id, member_role, joined_via)
  select t.id, u, case when u = %1$L then 'captain' else 'member' end::public.nl_member_role, 'code'
  from t, unnest(array[%1$L, %2$L, %3$L]::uuid[]) u;
  with t as (insert into public.nl_teams (name, name_key, invite_code, created_by)
    values ('Conc L', 'conc l', public.nl_new_invite_code(), %4$L) returning id)
  insert into public.nl_team_members (team_id, user_id, member_role, joined_via)
  select t.id, u, case when u = %4$L then 'captain' else 'member' end::public.nl_member_role, 'code'
  from t, unnest(array[%4$L, %5$L, %6$L]::uuid[]) u;
  with t as (insert into public.nl_teams (name, name_key, invite_code, created_by)
    values ('Conc T', 'conc t', public.nl_new_invite_code(), %7$L) returning id)
  insert into public.nl_team_members (team_id, user_id, member_role, joined_via)
  select t.id, u, case when u = %7$L then 'captain' else 'member' end::public.nl_member_role, 'code'
  from t, unnest(array[%7$L, %8$L]::uuid[]) u;
$s$, pg_temp.cid('k1'), pg_temp.cid('k2'), pg_temp.cid('k3'), pg_temp.cid('l1'), pg_temp.cid('l2'),
     pg_temp.cid('l3'), pg_temp.cid('t1'), pg_temp.cid('t2')));

create or replace function pg_temp.code(p_name text) returns text language sql as $$
  select invite_code from public.nl_teams where name = p_name $$;

-- ------------------------------------------------ R1.team.max-4: 4th and 5th join together
select pg_temp.remote('a', pg_temp.as_user_sql(pg_temp.cid('x')) || ' begin;');
select pg_temp.remote_call('a', format('select public.nl_join_team(%L)', pg_temp.code('Conc Three')));
select pg_temp.remote('b', pg_temp.as_user_sql(pg_temp.cid('y')));
select extensions.dblink_send_query('b', format('select 1 from public.nl_join_team(%L)', pg_temp.code('Conc Three')));
select pg_temp.remote('a', 'commit; reset role;');
select is(pg_temp.outcome('b'), 'NL_TEAM_FULL',
  '[R1.team.max-4] two people join a 3-member team at the same moment: the second waits and is rejected');
select is((select count(*)::int from public.nl_team_members m join public.nl_teams t on t.id = m.team_id where t.name = 'Conc Three'), 4,
  '[R1.team.max-4] exactly one of them joined');
select pg_temp.remote('b', 'reset role;');

-- ------------------------------------------------ R1.team.one-team-per-person: same person, two teams, same moment
select pg_temp.remote('setup', format('delete from public.nl_team_members where user_id = %L', pg_temp.cid('x')));
select pg_temp.remote('a', pg_temp.as_user_sql(pg_temp.cid('y')) || ' begin;');
select pg_temp.remote_call('a', format('select public.nl_join_team(%L)', pg_temp.code('Conc Three')));
select pg_temp.remote('b', pg_temp.as_user_sql(pg_temp.cid('y')));
select extensions.dblink_send_query('b', format('select 1 from public.nl_join_team(%L)', pg_temp.code('Conc T')));
select pg_temp.remote('a', 'commit; reset role;');
select is(pg_temp.outcome('b'), 'NL_ALREADY_IN_TEAM',
  '[R1.team.one-team-per-person] joining two teams at the same moment: the second is rejected');
select is((select count(*)::int from public.nl_team_members where user_id = pg_temp.cid('y')), 1,
  '[R1.team.one-team-per-person] the person is in exactly one team');
select pg_temp.remote('b', 'reset role;');

-- ------------------------------------------------ R1.team.cap-40: the last slot, two commits
select pg_temp.remote('setup', $s$
  update public.nl_event_settings set max_teams =
    (select count(*)::int + 1 from public.nl_teams where status = 'registered') where id = 1;
$s$);
select pg_temp.remote('a', pg_temp.as_user_sql(pg_temp.cid('k1')) || ' begin;');
select pg_temp.remote_call('a', 'select public.nl_commit_team(true)');
select pg_temp.remote('b', pg_temp.as_user_sql(pg_temp.cid('l1')));
select extensions.dblink_send_query('b', 'select 1 from public.nl_commit_team(true)');
select pg_temp.remote('a', 'commit; reset role;');
select is(pg_temp.outcome('b'), 'NL_REGISTRATION_FULL',
  '[R1.team.cap-40] the 40th and 41st teams commit at the same moment: the second is rejected');
select is((select string_agg(name || '=' || status, ',' order by name) from public.nl_teams where name in ('Conc K', 'Conc L')),
  'Conc K=registered,Conc L=forming', '[R1.team.cap-40] exactly one of them is registered');
select pg_temp.remote('b', 'reset role;');

-- ------------------------------------------------ R1.team.transfer-captain: hand-over while the member leaves
select pg_temp.remote('a', pg_temp.as_user_sql(pg_temp.cid('t1')) || ' begin;');
select pg_temp.remote_call('a', format('select public.nl_transfer_captain(%L)', pg_temp.cid('t2')));
select pg_temp.remote('b', pg_temp.as_user_sql(pg_temp.cid('t2')));
select extensions.dblink_send_query('b', 'select 1 from public.nl_leave_team(false)');
select pg_temp.remote('a', 'commit; reset role;');
select is(pg_temp.outcome('b'), 'NL_ROLE_CHANGED',
  '[R1.team.transfer-captain] when the chosen member leaves at the same moment, the leave fails cleanly');
select is((select count(*)::int from public.nl_team_members m join public.nl_teams t on t.id = m.team_id
           where t.name = 'Conc T' and m.member_role = 'captain'), 1,
  '[R1.team.transfer-captain] the team still has exactly one captain');
select pg_temp.remote('b', 'reset role;');


-- ------------------------------------------------ R1.team.registration-close: writes vs the closing job
-- (a) A registration write in progress holds the settings row FOR SHARE, so
--     the closing job (FOR UPDATE) has to wait for it and then sees its result.
select pg_temp.remote('a', pg_temp.as_user_sql(pg_temp.cid('z')) || ' begin;');
select pg_temp.remote_call('a', 'select public.nl_create_team(''Conc Late'')');
select pg_temp.remote('b', 'set lock_timeout = ''300ms''');
select extensions.dblink_send_query('b', 'select 1 from public.nl_event_settings where id = 1 for update');
select is(pg_temp.outcome('b'), 'canceling statement due to lock timeout',
  '[R1.team.registration-close] the closing job cannot run while a registration write is in progress');
select pg_temp.remote('a', 'commit; reset role;');
select pg_temp.remote('b', 'reset lock_timeout;');
-- (b) A transaction that started before the deadline but writes after the
--     closing job has run is rejected, not slipped in after the close.
select pg_temp.remote('a', pg_temp.as_user_sql(pg_temp.cid('u')) || ' begin;');
select pg_temp.remote_call('a', 'select now()');
select pg_temp.remote('b', 'begin; update public.nl_event_settings set registration_closed_processed_at = now() where id = 1;');
select extensions.dblink_send_query('a', 'select 1 from public.nl_create_team(''Conc After Close'')');
select pg_temp.remote('b', 'commit;');
select is(pg_temp.outcome('a'), 'NL_REGISTRATION_CLOSED',
  '[R1.team.registration-close] a write that waited for the closing job is rejected even though its transaction began before the deadline');
select pg_temp.remote('a', 'rollback; reset role;');
select pg_temp.remote('setup', 'update public.nl_event_settings set registration_closed_processed_at = null where id = 1');
select is((select count(*)::int from public.nl_teams where name = 'Conc After Close'), 0,
  '[R1.team.registration-close] no team was created after the close');

-- ------------------------------------------------ R2.finder.request-to-join: accept vs join by code
select pg_temp.remote('setup', format($s$
  update public.nl_teams set open_to_members = true where name = 'Conc T';
  insert into public.nl_team_requests (team_id, user_id, direction, created_by)
  select t.id, %1$L, 'user_to_team', %1$L from public.nl_teams t where t.name = 'Conc T';
$s$, pg_temp.cid('r1')));
select pg_temp.remote('a', pg_temp.as_user_sql((select m.user_id from public.nl_team_members m join public.nl_teams t on t.id = m.team_id
  where t.name = 'Conc T' and m.member_role = 'captain')) || ' begin;');
select pg_temp.remote_call('a', format('select public.nl_respond_team_request(%L, true)',
  (select r.id from public.nl_team_requests r where r.user_id = pg_temp.cid('r1'))));
select pg_temp.remote('b', pg_temp.as_user_sql(pg_temp.cid('r1')));
select extensions.dblink_send_query('b', format('select 1 from public.nl_join_team(%L)', pg_temp.code('Conc T')));
select pg_temp.remote('a', 'commit; reset role;');
select is(pg_temp.outcome('b'), 'NL_ALREADY_IN_TEAM',
  '[R2.finder.request-to-join] accepting a request while the same person joins by code: no deadlock, the second gets a clear error');
select is((select count(*)::int from public.nl_team_members where user_id = pg_temp.cid('r1')), 1,
  '[R2.finder.request-to-join] the person is in the team exactly once');
select pg_temp.remote('b', 'reset role;');

-- ------------------------------------------------ R3.checkin.scan: two desks scan the same person
select pg_temp.remote('setup', format($s$
  update public.nl_event_settings set checkin_opens_at = now() - interval '1 hour',
    checkin_closes_at = now() + interval '1 day' where id = 1;
  insert into public.nl_staff (user_id, role) values (%1$L, 'checkin'), (%2$L, 'checkin');
  with t as (insert into public.nl_teams (name, name_key, invite_code, created_by, status, registered_via, registered_at)
    values ('Conc S', 'conc s', public.nl_new_invite_code(), %3$L, 'registered', 'commit', now()) returning id)
  insert into public.nl_team_members (team_id, user_id, member_role, joined_via)
  select t.id, u, case when u = %3$L then 'captain' else 'member' end::public.nl_member_role, 'code'
  from t, unnest(array[%3$L, %4$L, %5$L]::uuid[]) u;
  insert into public.nl_checkin_codes (user_id, code) values (%3$L, 'CNCQ2345');
$s$, pg_temp.cid('desk1'), pg_temp.cid('desk2'), pg_temp.cid('s1'), pg_temp.cid('s2'), pg_temp.cid('s3')));
select pg_temp.remote('a', pg_temp.as_user_sql(pg_temp.cid('desk1')) || ' begin;');
select pg_temp.remote_call('a', 'select * from public.nl_check_in(''CNCQ2345'')');
select pg_temp.remote('b', pg_temp.as_user_sql(pg_temp.cid('desk2')));
select extensions.dblink_send_query('b', 'select 1 from public.nl_check_in(''CNCQ2345'')');
select pg_temp.remote('a', 'commit; reset role;');
select is(pg_temp.outcome('b'), 'ok',
  '[R3.checkin.scan] two desks scan the same person at the same moment: the second waits and reports it was already done');
select is((select count(*)::int from public.nl_checkins where user_id = pg_temp.cid('s1')), 1,
  '[R3.checkin.scan] the person has exactly one check-in');
select pg_temp.remote('b', 'reset role;');

-- ------------------------------------------------ R4.submit.up-to-three: two phones take the last attempt
select pg_temp.remote('setup', $s$
  -- Later checkpoints out of the way first, whatever a local run left behind.
  update public.nl_checkpoints set opens_at = '2100-01-01'::timestamptz + (case key when 'cp2' then 2 else 4 end) * interval '1 day',
    closes_at = '2100-01-01'::timestamptz + (case key when 'cp2' then 3 else 5 end) * interval '1 day' where key <> 'cp1';
  update public.nl_checkpoints set opens_at = now() - interval '1 hour', closes_at = now() + interval '1 day' where key = 'cp1';
$s$);
create or replace function pg_temp.sid() returns text language sql as $$
  select id::text from public.nl_teams where name = 'Conc S' $$;
create or replace function pg_temp.submit_sql(p_user text, p_file text) returns text language sql as $$
  select format('select public.nl_submit_checkpoint(%L, %L, %L, 3, 100, null, null, null, null, null, null)',
    pg_temp.cid(p_user), 'cp1', pg_temp.sid() || '/cp1/' || p_file) $$;
select pg_temp.remote('setup', 'set role service_role; ' || pg_temp.submit_sql('s1', 'v1.pdf') || '; '
  || pg_temp.submit_sql('s1', 'v2.pdf') || '; reset role;');
select pg_temp.remote('a', 'set role service_role; begin;');
select pg_temp.remote_call('a', pg_temp.submit_sql('s2', 'v3.pdf'));
select pg_temp.remote('b', 'set role service_role;');
select extensions.dblink_send_query('b', 'select 1 from (' || pg_temp.submit_sql('s3', 'v4.pdf') || ') x');
select pg_temp.remote('a', 'commit; reset role;');
select is(pg_temp.outcome('b'), 'NL_SUBMISSION_LIMIT',
  '[R4.submit.up-to-three] two members press Submit for the last attempt at the same moment: the second is refused');
select is((select count(*)::int from public.nl_submission_versions v join public.nl_submissions s on s.id = v.submission_id
           join public.nl_teams t on t.id = s.team_id where t.name = 'Conc S'), 3,
  '[R4.submit.up-to-three] the team has exactly three submissions');
select pg_temp.remote('b', 'reset role;');

-- ------------------------------------------------ R8.control.final-lock: a late change vs the Lock
-- A change in progress holds the settings row FOR SHARE, so the Lock (FOR
-- UPDATE) waits for it; nothing can land after the Lock.
select pg_temp.remote('setup', format('insert into public.nl_staff (user_id, role) values (%L, ''admin'')', pg_temp.cid('u')));
select pg_temp.remote('b', 'set lock_timeout = ''300ms''; ' || pg_temp.as_user_sql(pg_temp.cid('u')));
select pg_temp.remote('a', $s$begin; update public.nl_submissions set speed_revoked_at = now()
  where team_id in (select id from public.nl_teams where name like 'Conc %');$s$);
select extensions.dblink_send_query('b', 'select 1 from public.nl_admin_final_lock()');
select is(pg_temp.outcome('b'), 'canceling statement due to lock timeout',
  '[R8.control.final-lock] the Lock waits for a Speed Points or score change in progress');
select pg_temp.remote('a', 'rollback;');
select pg_temp.remote('a', $s$begin; update public.nl_teams set status = 'disqualified'
  where id in (select team_id from public.nl_submissions) and name like 'Conc %';$s$);
select extensions.dblink_send_query('b', 'select 1 from public.nl_admin_final_lock()');
select is(pg_temp.outcome('b'), 'canceling statement due to lock timeout',
  '[R8.control.final-lock] the Lock waits for a disqualification in progress');
select pg_temp.remote('a', 'rollback;');
select pg_temp.remote('b', 'reset role; reset lock_timeout;');
-- The other way round: the Lock is being set while a score changes.
select pg_temp.remote('a', 'begin; set local session_replication_role = replica;
  update public.nl_event_settings set final_locked_at = now() where id = 1;');
select extensions.dblink_send_query('b', $s$update public.nl_submissions set speed_revoked_at = now()
  where team_id in (select id from public.nl_teams where name = 'Conc S') returning 1$s$);
select pg_temp.remote('a', 'commit;');
select is(pg_temp.outcome('b'), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] a change that starts while the Lock is being set waits, then is refused');
select pg_temp.remote('setup', 'set session_replication_role = replica;
  update public.nl_event_settings set final_locked_at = null where id = 1; set session_replication_role = origin;');
-- One lock order (settings, then team): a reinstatement holds the settings row,
-- so a status change waits without holding the team, and neither can deadlock.
create or replace function pg_temp.waits_without_team(p_call text) returns text language plpgsql as $$
declare
  v_team text;
begin
  perform pg_temp.remote('a', 'begin;');
  perform pg_temp.remote_call('a', 'select 1 from public.nl_event_settings where id = 1 for update');
  perform pg_temp.remote('b', pg_temp.as_user_sql(pg_temp.cid('u')) || ' begin; set local lock_timeout = ''5s'';');
  perform extensions.dblink_send_query('b', p_call);
  perform pg_sleep(0.3);
  begin
    perform pg_temp.remote_call('a', format('select 1 from public.nl_teams where id = %L for update nowait', pg_temp.sid()));
    v_team := 'free';
  exception when others then
    v_team := sqlerrm;
  end;
  perform pg_temp.remote('a', 'rollback;');
  perform pg_temp.outcome('b');
  perform pg_temp.remote('b', 'rollback; reset role;');
  return v_team;
end $$;
select is(pg_temp.waits_without_team(format('select 1 from public.nl_admin_disqualify_team(%L, ''race'')', pg_temp.sid())), 'free',
  '[R8.control.final-lock] disqualifying never deadlocks with a reinstatement of the same team');
select is(pg_temp.waits_without_team(format('select 1 from public.nl_admin_withdraw_team(%L, ''race'')', pg_temp.sid())), 'free',
  '[R3.withdraw.captain] withdrawing never deadlocks with a reinstatement of the same team');
select is(pg_temp.waits_without_team(format('select 1 from public.nl_admin_remove_member(%L, %L, ''race'') x', pg_temp.sid(), pg_temp.cid('s3'))), 'free',
  '[R1.team.drop-below-3] removing a member never deadlocks with a reinstatement of the same team');

-- ------------------------------------------------ R3.checkin.one-time-code: two phones enter the same code
select pg_temp.remote('setup', format($s$
  insert into public.nl_login_codes (user_id, code_hash, issued_by, expires_at)
  values (%L, encode(extensions.digest(public.nl_normalise_checkin_code('CNCR2345'), 'sha256'), 'hex'), %L, now() + interval '30 minutes');
$s$, pg_temp.cid('s2'), pg_temp.cid('desk1')));
select pg_temp.remote('a', 'set role service_role; begin;');
select pg_temp.remote_call('a', 'select public.nl_redeem_login_code(''CNCR2345'')');
select pg_temp.remote('b', 'set role service_role;');
select extensions.dblink_send_query('b', 'select (public.nl_redeem_login_code(''CNCR2345'') is not null)::int');
select pg_temp.remote('a', 'commit; reset role;');
select is((select r from extensions.dblink_get_result('b') as t(r int)), 0,
  '[R3.checkin.one-time-code] two phones enter the same code at the same moment: the second is refused');
select is((select count(*)::int from public.nl_audit_log where action = 'login_code.use' and target_id = pg_temp.cid('s2')::text), 1,
  '[R3.checkin.one-time-code] the code signs in one phone only');
select count(*) from extensions.dblink_get_result('b') as t(r int);
select pg_temp.remote('b', 'reset role;');

-- ------------------------------------------------ limits: two requests at the same moment
create function pg_temp.store_sql(p_from int, p_to int) returns text language sql as $$
  select format('insert into storage.objects (bucket_id, name) select ''nl-submissions'', ''conc-limit/cp1/'' || n from generate_series(%s, %s) n', p_from, p_to);
$$;
select pg_temp.remote('setup', pg_temp.store_sql(1, 9));
select pg_temp.remote('a', 'begin;');
select pg_temp.remote('a', pg_temp.store_sql(10, 10));
select extensions.dblink_send_query('b', pg_temp.store_sql(11, 11));
select pg_sleep(0.2);
select pg_temp.remote('a', 'commit;');
select is(pg_temp.outcome('b'), 'NL_FILE_LIMIT',
  '[R4.submit.file-limit] two members upload the 10th file at the same moment: one is refused');

select pg_temp.remote('setup', $s$ do $d$ begin perform public.nl_sign_in_try('conc-limit@test.local') from generate_series(1, 9); end $d$ $s$);
select pg_temp.remote('a', $s$ begin; do $d$ begin perform public.nl_sign_in_try('conc-limit@test.local'); end $d$ $s$);
select extensions.dblink_send_query('b', $s$ select public.nl_sign_in_try('conc-limit@test.local')::int $s$);
select pg_sleep(0.2);
select pg_temp.remote('a', 'commit;');
select is((select r from extensions.dblink_get_result('b') as t(r int)), 0,
  '[R1.auth.sign-in-limit] two passwords sent at the same moment both count');
select count(*) from extensions.dblink_get_result('b') as t(r int);
select pg_temp.remote('setup', $s$
  set session_replication_role = replica;
  delete from storage.objects where name like 'conc-limit/%';
  set session_replication_role = origin;
  delete from public.nl_sign_in_tries where email_hash = encode(extensions.digest('conc-limit@test.local', 'sha256'), 'hex');
$s$);

-- ------------------------------------------------ R7.board.change-times: the Freeze arrives while it is being moved
-- A freeze snapshot left while the Freeze is still ahead is stale.
select pg_temp.remote('setup', 'delete from public.nl_board_snapshots where now() < (select freeze_at from public.nl_event_settings)');
create temp table frozen_before as select 1 from public.nl_board_snapshots where kind = 'freeze';
select pg_temp.remote('setup', $s$ update public.nl_event_settings set freeze_at = clock_timestamp() + interval '1 second' where id = 1; $s$);
select pg_temp.remote('a', $s$ begin; update public.nl_event_settings set freeze_at = clock_timestamp() + interval '1 hour' where id = 1; $s$);
select pg_sleep(1.2);
select extensions.dblink_send_query('b', 'select public.nl_freeze_tick()::int');
select pg_sleep(0.2);
select pg_temp.remote('a', 'commit;');
select is((select r from extensions.dblink_get_result('b') as t(r int)), 0,
  '[R7.board.change-times] the old Freeze time passes while an admin moves it: nothing is frozen too early');
select count(*) from extensions.dblink_get_result('b') as t(r int);
select pg_temp.remote('setup', format('update public.nl_event_settings set freeze_at = %L where id = 1', (select freeze_at from saved_settings)));
select pg_temp.remote('setup', 'delete from public.nl_board_snapshots where kind = ''freeze''') where not exists (select 1 from frozen_before);

-- ------------------------------------------------ R7.board.change-times: the Reveal starts while its time is being moved
-- Neither session commits its change.
select pg_temp.remote('a', $s$ begin; update public.nl_reveal_state set started_at = now() where id = 1; $s$);
select pg_temp.remote('b', pg_temp.as_user_sql(pg_temp.cid('u')) || ' begin; set local lock_timeout = ''300ms'';');
select extensions.dblink_send_query('b', $s$ select 1 from public.nl_admin_update_settings('{"reveal_at":"2027-04-17T21:00:00+07:00"}', 'race') x $s$);
select is(pg_temp.outcome('b'), 'canceling statement due to lock timeout',
  '[R7.board.change-times] a new Reveal time waits for a Reveal that is starting at the same moment');
select pg_temp.remote('b', 'rollback; reset role;');
select pg_temp.remote('a', 'rollback;');

-- Cleanup of committed data (audit rows need the append-only trigger off).
select pg_temp.remote('setup', $s$
  set session_replication_role = replica;
  delete from public.nl_audit_log where target_id in (select id::text from public.nl_teams where name like 'Conc %');
  delete from public.nl_audit_log where target_id in (select id::text from auth.users where email like 'conc-%@test.local');
  set session_replication_role = origin;
  delete from public.nl_teams where name like 'Conc %';
  delete from auth.users where email like 'conc-%@test.local';
$s$);
select pg_temp.remote('setup', format($s$
  update public.nl_checkpoints set opens_at = %L, closes_at = %L where key = 'cp1';
  update public.nl_event_settings set checkin_opens_at = %L, checkin_closes_at = %L where id = 1;
$s$, (select opens_at from saved_checkpoints where key = 'cp1'), (select closes_at from saved_checkpoints where key = 'cp1'),
     (select checkin_opens_at from saved_settings), (select checkin_closes_at from saved_settings)));
select pg_temp.remote('setup', format($s$
  update public.nl_event_settings set registration_opens_at = %L, registration_closes_at = %L,
    finder_opens_at = %L, finder_closes_at = %L, withdraw_deadline_at = %L, max_teams = %s where id = 1
$s$, (select registration_opens_at from saved_settings), (select registration_closes_at from saved_settings),
     (select finder_opens_at from saved_settings), (select finder_closes_at from saved_settings),
     (select withdraw_deadline_at from saved_settings), (select max_teams from saved_settings)));
select extensions.dblink_disconnect('setup');
select extensions.dblink_disconnect('a');
select extensions.dblink_disconnect('b');

select * from finish();
rollback;
