-- NEO League Hackathon Day check-in: personal codes, check-in staff, the
-- scanner, the check-in window, team status and undo.
begin;
\ir _helpers.psql

select plan(41);

select pg_temp.nl_clean();
select pg_temp.nl_windows_open();
update public.nl_event_settings set
  qr_visible_from = now() - interval '1 day',
  checkin_opens_at = now() - interval '1 hour',
  checkin_closes_at = now() + interval '10 hours'
where id = 1;

create temp table ids (name text primary key, id uuid);
grant select on ids to authenticated;
insert into ids values ('admin', pg_temp.nl_admin('admin@gmail.com'));
insert into ids values ('staff', pg_temp.nl_user('desk@gmail.com'));
insert into ids values ('judge', pg_temp.nl_user('judge@gmail.com'));
insert into ids select n, pg_temp.nl_participant(n || '@gmail.com')
from unnest(array['a1','a2','a3','w1','w2','w3','f1','f2','solo']) n;
create or replace function pg_temp.id(p text) returns uuid language sql as $$ select id from ids where name = p $$;
insert into public.nl_staff (user_id, role) values (pg_temp.id('staff'), 'checkin'), (pg_temp.id('judge'), 'judge');

create temp table codes (name text primary key, code text);
grant select, insert on codes to authenticated;
create or replace function pg_temp.code(p text) returns text language sql as $$ select code from codes where name = p $$;
create or replace function pg_temp.team_of(p text) returns uuid language sql security definer as $$
  select team_id from public.nl_team_members where user_id = pg_temp.id(p) $$;

select pg_temp.nl_register(pg_temp.nl_team('Team A', pg_temp.id('a1'), pg_temp.id('a2'), pg_temp.id('a3')));
select pg_temp.nl_register(pg_temp.nl_team('Team W', pg_temp.id('w1'), pg_temp.id('w2'), pg_temp.id('w3')));
select pg_temp.nl_team('Team F', pg_temp.id('f1'), pg_temp.id('f2'));

-- ------------------------------------------------ R3.checkin.qr
select pg_temp.nl_as(pg_temp.id('a1'));
insert into codes values ('a1', public.nl_my_checkin_code());
select pg_temp.nl_as(pg_temp.id('a2'));
insert into codes values ('a2', public.nl_my_checkin_code());
select pg_temp.nl_as(pg_temp.id('w1'));
insert into codes values ('w1', public.nl_my_checkin_code());
select pg_temp.nl_as(pg_temp.id('a1'));
select matches(pg_temp.code('a1'), '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$',
  '[R3.checkin.qr] a member of a registered team gets an 8-character random code');
select is(public.nl_my_checkin_code(), pg_temp.code('a1'),
  '[R3.checkin.qr] the code stays the same each time the page opens');
select isnt(pg_temp.code('a1'), pg_temp.code('a2'),
  '[R3.checkin.qr] each person has their own code');
select ok(pg_temp.code('a1') !~* 'A1|GMAIL', '[R3.checkin.qr] the code reveals no name or email');
select is((select count(*)::int from public.nl_checkin_codes), 1,
  '[R3.checkin.qr] a participant can read only their own code');
select pg_temp.nl_as(pg_temp.id('f1'));
select is(public.nl_my_checkin_code(), null,
  '[R3.checkin.qr] a team that is not registered gets no code');
select pg_temp.nl_as(pg_temp.id('solo'));
select is(public.nl_my_checkin_code(), null, '[R3.checkin.qr] someone without a team gets no code');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set qr_visible_from = now() + interval '1 day' where id = 1;
select pg_temp.nl_as(pg_temp.id('a3'));
select is(public.nl_my_checkin_code(), null, '[R3.checkin.qr] before 13 April no code is shown');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set qr_visible_from = now() - interval '1 day' where id = 1;
update public.nl_teams set status = 'withdrawn' where id = pg_temp.team_of('w1');
select pg_temp.nl_as(pg_temp.id('w2'));
select is(public.nl_my_checkin_code(), null, '[R3.checkin.qr] a member of a withdrawn team gets no code');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set checkin_closes_at = now() - interval '1 second' where id = 1;
select pg_temp.nl_as(pg_temp.id('a3'));
select is(public.nl_my_checkin_code(), null, '[R3.checkin.qr] after Hackathon Day no code is shown');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set checkin_closes_at = now() + interval '10 hours' where id = 1;

-- ------------------------------------------------ R3.checkin.staff-role
select pg_temp.nl_as(pg_temp.id('staff'));
select is(public.nl_am_checkin_staff(), true, '[R3.checkin.staff-role] an invited check-in staff member may scan');
select is(public.nl_is_admin(), false, '[R3.checkin.staff-role] check-in staff are not admins');
select is((select count(*)::int from public.nl_profiles), 0,
  '[R3.checkin.staff-role] check-in staff cannot list participant profiles');
select is((select count(*)::int from public.nl_audit_log), 0,
  '[R3.checkin.staff-role] check-in staff cannot read the audit log');
select is(pg_temp.nl_err($$select public.nl_admin_withdraw_team(pg_temp.team_of('a1'), 'test')$$), 'NL_NOT_ADMIN',
  '[R3.checkin.staff-role] check-in staff cannot use admin actions');
select pg_temp.nl_as(pg_temp.id('judge'));
select is(pg_temp.nl_err(format('select * from public.nl_checkin_lookup(%L)', pg_temp.code('a1'))), 'NL_NOT_CHECKIN_STAFF',
  '[R3.checkin.staff-role] a judge cannot use the scanner');
select is(pg_temp.nl_err(format('select public.nl_team_is_checked_in(%L)', pg_temp.team_of('a1'))), 'permission denied for function nl_team_is_checked_in',
  '[R3.checkin.staff-role] nobody can ask about another team''s check-in by its id');
select pg_temp.nl_as(pg_temp.id('a2'));
select is(pg_temp.nl_err(format('select * from public.nl_check_in(%L)', pg_temp.code('a1'))), 'NL_NOT_CHECKIN_STAFF',
  '[R3.checkin.staff-role] a participant cannot check anyone in');

-- ------------------------------------------------ R3.checkin.scan
select pg_temp.nl_as(pg_temp.id('staff'));
select is(
  (select full_name || '|' || university || '|' || team_name || '|' || team_status from public.nl_checkin_lookup(lower(substr(pg_temp.code('a1'), 1, 4)) || '-' || substr(pg_temp.code('a1'), 5))),
  'A1|RMIT University|Team A|registered',
  '[R3.checkin.scan] a typed code (any case, with a dash) shows name, university, team and its status');
select ok((select student_id is not null from public.nl_checkin_lookup(pg_temp.code('a1'))),
  '[R3.checkin.scan] the student ID is shown to compare with the card');
select is(pg_temp.nl_err($$select * from public.nl_checkin_lookup('ZZZZZZZZ')$$), 'NL_CHECKIN_CODE_UNKNOWN:code',
  '[R3.checkin.scan] an unknown code is refused');
select is((select already from public.nl_check_in(pg_temp.code('a1'))), false,
  '[R3.checkin.scan] Check in records the person');
select is((select checked_in_by_email || '|' || already from public.nl_check_in(pg_temp.code('a1'))), 'desk@gmail.com|true',
  '[R3.checkin.scan] scanning again says it was already done, and by whom');
select pg_temp.nl_as_postgres();
select is((select count(*)::int from public.nl_checkins where user_id = pg_temp.id('a1')), 1,
  '[R3.checkin.scan] the second scan changes nothing');
select pg_temp.nl_as(pg_temp.id('staff'));
select is(pg_temp.nl_err(format('select * from public.nl_check_in(%L)', pg_temp.code('w1'))), 'NL_TEAM_NOT_REGISTERED',
  '[R3.checkin.scan] a member of a withdrawn team is refused');
select is((select team_status::text from public.nl_checkin_lookup(pg_temp.code('w1'))), 'withdrawn',
  '[R3.checkin.scan] the scanner shows why: the team status');
select pg_temp.nl_as_postgres();
update public.nl_teams set status = 'disqualified' where id = pg_temp.team_of('w1');
select pg_temp.nl_as(pg_temp.id('staff'));
select is(pg_temp.nl_err(format('select * from public.nl_check_in(%L)', pg_temp.code('w1'))), 'NL_TEAM_NOT_REGISTERED',
  '[R3.checkin.scan] a member of a disqualified team is refused');
select pg_temp.nl_as_postgres();
update public.nl_teams set status = 'not_participating' where id = pg_temp.team_of('w1');
select pg_temp.nl_as(pg_temp.id('staff'));
select is(pg_temp.nl_err(format('select * from public.nl_check_in(%L)', pg_temp.code('w1'))), 'NL_TEAM_NOT_REGISTERED',
  '[R3.checkin.scan] a member of a team that is not participating is refused');
select pg_temp.nl_as_postgres();
delete from public.nl_team_members where user_id = pg_temp.id('w1');
select pg_temp.nl_as(pg_temp.id('staff'));
select is(pg_temp.nl_err(format('select * from public.nl_check_in(%L)', pg_temp.code('w1'))), 'NL_TEAM_NOT_REGISTERED',
  '[R3.checkin.scan] someone who left their team is refused');

-- ------------------------------------------------ R3.checkin.team-status
select pg_temp.nl_as(pg_temp.id('a3'));
select is(public.nl_my_team_is_checked_in(), true,
  '[R3.checkin.team-status] one checked-in member makes the team Checked-in');
select is((select count(*)::int from public.nl_checkins), 1,
  '[R3.checkin.team-status] team members see which members are checked in');
select pg_temp.nl_as(pg_temp.id('staff'));
select is((select teams_checked_in || '/' || people_checked_in || '/' || registered_teams from public.nl_checkin_counts()), '1/1/1',
  '[R3.checkin.team-status] the scanner page counts teams and people checked in');

-- ------------------------------------------------ R3.checkin.window
select pg_temp.nl_as_postgres();
update public.nl_event_settings set checkin_opens_at = now() + interval '1 second' where id = 1;
select pg_temp.nl_as(pg_temp.id('staff'));
select is(pg_temp.nl_err(format('select * from public.nl_check_in(%L)', pg_temp.code('a2'))), 'NL_CHECKIN_CLOSED',
  '[R3.checkin.window] a scan before the check-in window is refused');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set checkin_opens_at = now() - interval '1 hour' where id = 1;
update public.nl_event_settings set checkin_closes_at = now() - interval '1 second' where id = 1;
select pg_temp.nl_as(pg_temp.id('staff'));
select is(pg_temp.nl_err(format('select * from public.nl_check_in(%L)', pg_temp.code('a2'))), 'NL_CHECKIN_CLOSED',
  '[R3.checkin.window] a scan after the check-in window is refused');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set checkin_closes_at = now() + interval '10 hours' where id = 1;
select pg_temp.nl_as(pg_temp.id('staff'));
select is(pg_temp.nl_err(format('select * from public.nl_check_in(%L)', pg_temp.code('a2'))), 'ok',
  '[R3.checkin.window] a late arrival is checked in any time during the day (D25)');

-- ------------------------------------------------ R3.checkin.undo
select is(pg_temp.nl_err(format('select public.nl_admin_undo_checkin(%L, %L)', pg_temp.id('a1'), 'wrong person')), 'NL_NOT_ADMIN',
  '[R3.checkin.undo] check-in staff cannot undo');
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err(format('select public.nl_admin_undo_checkin(%L, %L)', pg_temp.id('a1'), '')), 'NL_REASON_REQUIRED:reason',
  '[R3.checkin.undo] an undo needs a reason');
select is(pg_temp.nl_err(format('select public.nl_admin_undo_checkin(%L, %L)', pg_temp.id('a1'), 'scanned the wrong card')), 'ok',
  '[R3.checkin.undo] an admin undoes a check-in with a reason');
select is(pg_temp.nl_err(format('select public.nl_admin_undo_checkin(%L, %L)', pg_temp.id('a2'), 'scanned the wrong card')), 'ok',
  '[R3.checkin.undo] each member is undone separately');
select pg_temp.nl_as(pg_temp.id('a1'));
select is(public.nl_my_team_is_checked_in(), false,
  '[R3.checkin.undo] with no member left checked in, the team is no longer Checked-in');
select pg_temp.nl_as_postgres();
select is((select count(*)::int from public.nl_audit_log where action = 'checkin.undo' and reason = 'scanned the wrong card'), 2,
  '[R3.checkin.undo] each undo is in the audit log with its reason');

select * from finish();
rollback;
