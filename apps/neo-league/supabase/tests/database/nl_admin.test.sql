-- NEO League Admin Console: the dashboard, capacity alerts, no-shows, CSV
-- exports and automatic snapshots.
begin;
\ir _helpers.psql

select plan(36);

select pg_temp.nl_clean();
select pg_temp.nl_windows_open();
insert into public.nl_staff (user_id, role) values (pg_temp.nl_admin('admin@gmail.com'), 'admin') on conflict do nothing;
create or replace function pg_temp.admin() returns uuid language sql security definer as $$ select id from auth.users where email = 'admin@gmail.com' $$;
select pg_temp.nl_day_teams(12);
create or replace function pg_temp.member(p_team text) returns uuid language sql security definer as $$
  select user_id from public.nl_team_members where team_id = pg_temp.nl_team_id(p_team) and member_role = 'captain' $$;
create or replace function pg_temp.uid(p_email text) returns uuid language sql security definer as $$ select id from auth.users where email = p_email $$;
create or replace function pg_temp.dash() returns jsonb language sql as $$ select public.nl_admin_dashboard() $$;

-- ------------------------------------------------ R8.admin.dashboard
select pg_temp.nl_as(pg_temp.admin());
select is((pg_temp.dash() -> 'teams_by_status' ->> 'registered')::int, 12, '[R8.admin.dashboard] teams by status');
select is((pg_temp.dash() ->> 'checked_in_teams')::int, 12, '[R8.admin.dashboard] check-ins: teams');
select is((pg_temp.dash() ->> 'checked_in_people')::int, 12, '[R8.admin.dashboard] check-ins: people');
select pg_temp.nl_as_postgres();
update public.nl_teams set status = 'withdrawn', withdrawn_at = now() - interval '2 days' where name = 'T12';
update public.nl_teams set status = 'withdrawn', withdrawn_at = now() - interval '10 days' where name = 'T11';
select pg_temp.nl_as(pg_temp.admin());
select is((pg_temp.dash() ->> 'withdrawn_7_days')::int, 1, '[R8.admin.dashboard] withdrawals in the last 7 days');
select pg_temp.nl_as(pg_temp.member('T01'));
select is(pg_temp.nl_err('select public.nl_admin_dashboard()'), 'NL_NOT_ADMIN', '[R8.admin.dashboard] only admins see the dashboard');

-- ------------------------------------------------ R8.admin.capacity-alerts
select pg_temp.nl_as(pg_temp.admin());
select is((select count(*)::int from jsonb_array_elements(pg_temp.dash() -> 'alerts')), 0, '[R8.admin.capacity-alerts] no alert while nothing needs attention');
select pg_temp.nl_as_postgres();
select pg_temp.nl_day_teams_more(13, 37);
select pg_temp.nl_as(pg_temp.admin());
select ok((select bool_or(a ->> 'kind' = 'rooms') from jsonb_array_elements(pg_temp.dash() -> 'alerts') a),
  '[R8.admin.capacity-alerts] 35 registered teams: update catering and rooms');
select pg_temp.nl_as_postgres();
select pg_temp.nl_day_teams_more(38, 42);
select pg_temp.nl_as(pg_temp.admin());
select ok((select bool_or(a ->> 'kind' = 'full') and not bool_or(a ->> 'kind' = 'rooms') from jsonb_array_elements(pg_temp.dash() -> 'alerts') a),
  '[R8.admin.capacity-alerts] 40 registered teams: registration is full');
-- 40 teams submit CP1 and it closes: 8 per panel is fine; one more makes 9.
select pg_temp.nl_as_postgres();
select pg_temp.nl_five_judges();
update public.nl_teams set status = 'registered' where name in ('T11', 'T12');
select pg_temp.nl_version(name, 'cp1', now() - interval '3 hours') from public.nl_teams where status = 'registered' order by name limit 40;
select pg_temp.nl_day_over();
select public.nl_assign_due();
select pg_temp.nl_as(pg_temp.admin());
select is((select count(*)::int from jsonb_array_elements(pg_temp.dash() -> 'alerts') a where a ->> 'kind' = 'judge_load'), 0,
  '[R8.admin.capacity-alerts] 40 teams over 5 judges (8 each) raise no judge alert');
select pg_temp.nl_as_postgres();
update public.nl_judge_assignments set panel_no = 1 where submission_id = (
  select a.submission_id from public.nl_judge_assignments a where a.panel_no = 2 limit 1);
select pg_temp.nl_as(pg_temp.admin());
select ok((select bool_or(a ->> 'text' like 'Panel 1 has 9 CP1%') from jsonb_array_elements(pg_temp.dash() -> 'alerts') a),
  '[R8.admin.capacity-alerts] a judge with more than 8 submissions in a checkpoint is named');
select pg_temp.nl_as_postgres();
update public.nl_judge_panels set judge_id = null where panel_no = 3;
select pg_temp.nl_as(pg_temp.admin());
select ok((select bool_or(a ->> 'kind' = 'unassigned') from jsonb_array_elements(pg_temp.dash() -> 'alerts') a),
  '[R8.admin.capacity-alerts] a closed checkpoint with submissions that have no judge is flagged');
select pg_temp.nl_as_postgres();
select pg_temp.nl_judge(3);
update public.nl_judge_panels set judge_id = pg_temp.nl_judge(3) where panel_no = 3;
select pg_temp.nl_as(pg_temp.admin());
select is((select count(*)::int from jsonb_array_elements(pg_temp.dash() -> 'alerts') a where a ->> 'kind' = 'unassigned'), 0,
  '[R8.admin.capacity-alerts] the alert disappears when the condition is gone');

-- ------------------------------------------------ R8.admin.no-show
select pg_temp.nl_as_postgres();
delete from public.nl_checkins where team_id = pg_temp.nl_team_id('T05');
delete from public.nl_judge_assignments where submission_id in (select id from public.nl_submissions where team_id = pg_temp.nl_team_id('T05'));
delete from public.nl_submissions where team_id = pg_temp.nl_team_id('T05');
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err(format('select public.nl_admin_mark_no_show(%L, %L)', pg_temp.nl_team_id('T05'), 'did not come')), 'NL_NOT_NO_SHOW',
  '[R8.admin.no-show] a team cannot be marked before Hackathon Day has ended');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set checkin_opens_at = now() - interval '2 days', checkin_closes_at = now() - interval '1 day' where id = 1;
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err(format('select public.nl_admin_mark_no_show(%L, %L)', pg_temp.nl_team_id('T04'), 'did not come')), 'NL_NOT_NO_SHOW',
  '[R8.admin.no-show] a team that checked in cannot be marked');
select pg_temp.nl_as_postgres();
update public.nl_checkins set undone_at = now(), undo_reason = 'test' where team_id = pg_temp.nl_team_id('T06');
select pg_temp.nl_version('T06', 'cp1', now() - interval '30 hours');
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err(format('select public.nl_admin_mark_no_show(%L, %L)', pg_temp.nl_team_id('T06'), 'check-in undone')), 'NL_NOT_NO_SHOW',
  '[R8.admin.no-show] nor a team that submitted work, even if its check-in was undone');
select is(pg_temp.nl_err(format('select public.nl_admin_mark_no_show(%L, %L)', pg_temp.nl_team_id('T05'), 'did not come')), 'ok',
  '[R8.admin.no-show] after the day, a registered team that never checked in is marked No-show');
select is((select status::text || '|' || no_show_reason from public.nl_teams where name = 'T05'), 'no_show|did not come',
  '[R8.admin.no-show] the status and reason are kept');
select is((select count(*)::int from public.nl_audit_log where action = 'team.no_show'), 1, '[R8.admin.no-show] it is audited');

-- ------------------------------------------------ R8.export.csv
select is((select string_agg(c, '|') from jsonb_array_elements_text(public.nl_admin_export('guest_list') -> 'columns') c),
  'Full name|University|Student ID|Team', '[R8.export.csv] the guest list has name, university, student ID and team');
select is((select count(*)::int from jsonb_array_elements(public.nl_admin_export('guest_list') -> 'rows') r where r ->> 3 = 'T05'), 0,
  '[R8.export.csv] it holds only members of teams that are still taking part');
select ok((select bool_and(jsonb_array_length(public.nl_admin_export(k) -> 'rows') >= 0)
           from unnest(array['registrations', 'checkins', 'submissions', 'judge_scores', 'leaderboard']) k),
  '[R8.export.csv] the six exports can be created');
select ok((select count(*) >= 6 from public.nl_audit_log where action = 'export.download'), '[R8.export.csv] every export is audited');
select pg_temp.nl_as(pg_temp.member('T01'));
select is(pg_temp.nl_err($$select public.nl_admin_export('registrations')$$), 'NL_NOT_ADMIN',
  '[R8.export.csv] a participant cannot create an export');
select pg_temp.nl_as_postgres();
insert into public.nl_staff (user_id, role) values (pg_temp.nl_user('judge-x@gmail.com'), 'judge'), (pg_temp.nl_user('door-x@gmail.com'), 'checkin');
select pg_temp.nl_as(pg_temp.uid('judge-x@gmail.com'));
select is(pg_temp.nl_err($$select public.nl_admin_export('judge_scores')$$), 'NL_NOT_ADMIN', '[R8.export.csv] nor can a judge');
select pg_temp.nl_as(pg_temp.uid('door-x@gmail.com'));
select is(pg_temp.nl_err($$select public.nl_admin_export('guest_list')$$), 'NL_NOT_ADMIN', '[R8.export.csv] nor check-in staff');

-- ------------------------------------------------ R8.export.snapshots
select pg_temp.nl_as_postgres();
update public.nl_event_settings set checkin_opens_at = now() + interval '1 hour', checkin_closes_at = now() + interval '12 hours' where id = 1;
select public.nl_snapshot_tick();
select is((select count(*)::int from public.nl_export_snapshots), 0, '[R8.export.snapshots] nothing is saved before Hackathon Day');
update public.nl_event_settings set checkin_opens_at = now() - interval '12 hours', checkin_closes_at = now() + interval '1 hour' where id = 1;
select public.nl_snapshot_tick();
select public.nl_snapshot_tick();
select is((select count(*)::int from public.nl_export_snapshots), 3, '[R8.export.snapshots] running the job again saves nothing twice');
select pg_temp.nl_as(pg_temp.admin());
select is((select string_agg(label, ',' order by label) from public.nl_admin_snapshots()), 'cp1-closed,cp2-closed,cp3-closed',
  '[R8.export.snapshots] a full snapshot is saved for each checkpoint that closed on Hackathon Day');
select ok((select jsonb_array_length(public.nl_admin_snapshot_export(id, 'leaderboard') -> 'rows') > 0 from public.nl_admin_snapshots() where label = 'cp1-closed'),
  '[R8.export.snapshots] admins can download each file of a snapshot');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set final_locked_at = now() where id = 1;
select public.nl_snapshot_tick();
select pg_temp.nl_as(pg_temp.admin());
select ok((select count(*) = 1 from public.nl_admin_snapshots() where label = 'final-lock'),
  '[R8.export.snapshots] and one when the results are locked');
select pg_temp.nl_as_postgres();
create temp table first_cp3 as select data from public.nl_export_snapshots where label = 'cp3-closed';
update public.nl_event_settings set final_locked_at = null where id = 1;
update public.nl_checkpoints set closes_at = closes_at + interval '1 second' where key = 'cp3';
select public.nl_snapshot_tick();
update public.nl_event_settings set final_locked_at = now() - interval '3 seconds' where id = 1;
select public.nl_snapshot_tick();
select public.nl_snapshot_tick();
select pg_temp.nl_as(pg_temp.admin());
select is((select string_agg(label, ',' order by label) from public.nl_admin_snapshots()),
  'cp1-closed,cp2-closed,cp3-closed,cp3-closed-2,final-lock,final-lock-2',
  '[R8.export.snapshots] a reopened checkpoint and a re-set Lock each get a new snapshot, once');
select pg_temp.nl_as_postgres();
select is((select data from public.nl_export_snapshots where label = 'cp3-closed'), (select data from first_cp3),
  '[R8.export.snapshots] the earlier snapshot is kept as it was');
select pg_temp.nl_as(pg_temp.uid('judge-x@gmail.com'));
select is(pg_temp.nl_err('select count(*) from public.nl_admin_snapshots()'), 'NL_NOT_ADMIN', '[R8.export.snapshots] staff who are not admins cannot list them');
select is(pg_temp.nl_err('select public.nl_admin_snapshot_export(1, ''guest_list'')'), 'NL_NOT_ADMIN', '[R8.export.snapshots] or download them');
select pg_temp.nl_as_postgres();
select is(pg_temp.nl_err($$update public.nl_teams set status = 'disqualified' where name = 'T05'$$), 'NL_FINAL_LOCKED',
  '[R8.admin.no-show] after the Lock a no-show cannot be disqualified (it would leave the board)');
select pg_temp.nl_as(pg_temp.member('T01'));
select is(pg_temp.nl_err('select count(*) from public.nl_export_snapshots'), 'permission denied for table nl_export_snapshots',
  '[R8.export.snapshots] nobody else can read the snapshots');

select * from finish();
rollback;
