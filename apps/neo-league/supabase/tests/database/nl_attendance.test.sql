-- NEO League withdrawal, reinstatement, and the registration close job.
begin;
\ir _helpers.psql

select plan(28);

select pg_temp.nl_clean();
select pg_temp.nl_windows_open();

create temp table ids (name text primary key, id uuid);
grant select on ids to authenticated;
insert into ids values ('admin', pg_temp.nl_admin('admin@gmail.com'));
insert into ids select n, pg_temp.nl_participant(n || '@gmail.com')
from unnest(array['a1','a2','a3','b1','b2','b3','b4','c1','c2','c3','d1','d2','e1','e2','e3','f1','f2','f3']) n;

create or replace function pg_temp.id(p text) returns uuid language sql as $$ select id from ids where name = p $$;
create or replace function pg_temp.team_of(p text) returns uuid language sql security definer as $$
  select team_id from public.nl_team_members where user_id = pg_temp.id(p) $$;
create or replace function pg_temp.status_of(p_team uuid) returns text language sql security definer as $$
  select status::text from public.nl_teams where id = p_team $$;

select pg_temp.nl_register(pg_temp.nl_team('Team A', pg_temp.id('a1'), pg_temp.id('a2'), pg_temp.id('a3')));
select pg_temp.nl_register(pg_temp.nl_team('Team B', pg_temp.id('b1'), pg_temp.id('b2'), pg_temp.id('b3'), pg_temp.id('b4')));

-- ------------------------------------------------ R3.withdraw.captain
select pg_temp.nl_as(pg_temp.id('a2'));
select is(pg_temp.nl_err($$select public.nl_withdraw_team(null)$$), 'NL_NOT_CAPTAIN',
  '[R3.withdraw.captain] a non-captain cannot withdraw');
select pg_temp.nl_as(pg_temp.id('a1'));
select is(pg_temp.nl_err($$select public.nl_withdraw_team(null)$$), 'ok',
  '[R3.withdraw.captain] the captain withdraws without giving a reason');
select ok((select status = 'withdrawn' and withdrawn_at is not null from public.nl_teams where id = pg_temp.team_of('a1')),
  '[R3.withdraw.captain] the team is withdrawn and the time is stored');
select is((select registered from public.nl_registration_status()), 1,
  '[R3.withdraw.captain] its slot is freed');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set withdraw_deadline_at = now() - interval '1 second' where id = 1;
select pg_temp.nl_as(pg_temp.id('b1'));
select is(pg_temp.nl_err($$select public.nl_withdraw_team('ill')$$), 'NL_WITHDRAW_CLOSED',
  '[R3.withdraw.captain] withdrawing after 12 Apr is rejected');
select pg_temp.nl_as_postgres();
select pg_temp.nl_windows_open();
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err(format($$select public.nl_admin_withdraw_team(%L, '')$$, pg_temp.team_of('b1'))), 'NL_REASON_REQUIRED:reason',
  '[R3.withdraw.captain] an admin withdrawal needs a reason');
select is(pg_temp.nl_err(format($$select public.nl_admin_withdraw_team(%L, 'Captain unreachable, team emailed')$$, pg_temp.team_of('b1'))), 'ok',
  '[R3.withdraw.captain] an admin withdraws a team with a reason');
select is((select reason from public.nl_audit_log where action = 'team.withdraw' and target_id = pg_temp.team_of('b1')::text),
  'Captain unreachable, team emailed', '[R3.withdraw.captain] the admin reason is in the audit log');

-- ------------------------------------------------ R3.withdraw.members-can-leave
select pg_temp.nl_as(pg_temp.id('a3'));
select is(pg_temp.nl_err($$select public.nl_leave_team(false)$$), 'ok',
  '[R3.withdraw.members-can-leave] a member leaves a withdrawn team before the close');
select is(pg_temp.nl_err($$select public.nl_create_team('Second Chance')$$), 'ok',
  '[R3.withdraw.members-can-leave] and may create another team');
select pg_temp.nl_as(pg_temp.id('b1'));
select is(pg_temp.nl_err($$select public.nl_leave_team(true)$$), 'ok',
  '[R3.withdraw.members-can-leave] the captain leaving a withdrawn team dissolves it');
select pg_temp.nl_as_postgres();
select is((select count(*)::int from public.nl_teams where name = 'Team B'), 0,
  '[R3.withdraw.members-can-leave] the withdrawn team is gone and its members are free');

-- ------------------------------------------------ R3.reinstate.admin
select pg_temp.nl_register(pg_temp.nl_team('Team C', pg_temp.id('c1'), pg_temp.id('c2'), pg_temp.id('c3')));
select pg_temp.nl_as(pg_temp.id('c1'));
select lives_ok($$select public.nl_withdraw_team('Exams')$$, '[R3.reinstate.admin] (team C withdraws)');
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err(format($$select public.nl_admin_reinstate_team(%L, 'Two members left')$$, pg_temp.team_of('a1'))), 'NL_TEAM_TOO_SMALL',
  '[R3.reinstate.admin] a withdrawn team with 2 members cannot be reinstated');
select pg_temp.nl_as_postgres();
-- Fill the only slot: cap 1 and one other registered team.
update public.nl_event_settings set max_teams = 1 where id = 1;
update public.nl_teams set status = 'registered' where name = 'Team A';
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err(format($$select public.nl_admin_reinstate_team(%L, 'Exam moved')$$, pg_temp.team_of('c1'))), 'NL_REGISTRATION_FULL',
  '[R3.reinstate.admin] reinstating without a free slot is rejected');
select pg_temp.nl_as_postgres();
update public.nl_teams set status = 'withdrawn' where name = 'Team A';
update public.nl_event_settings set max_teams = 40, reinstate_until_at = now() - interval '1 second' where id = 1;
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err(format($$select public.nl_admin_reinstate_team(%L, 'Exam moved')$$, pg_temp.team_of('c1'))), 'NL_REINSTATE_CLOSED',
  '[R3.reinstate.admin] reinstating after 12 Apr is rejected');
select pg_temp.nl_as_postgres();
select pg_temp.nl_windows_open();
select pg_temp.nl_as(pg_temp.id('c1'));
select is(pg_temp.nl_err(format($$select public.nl_admin_reinstate_team(%L, 'Exam moved')$$, pg_temp.team_of('c1'))), 'NL_NOT_ADMIN',
  '[R3.reinstate.admin] only admins reinstate');
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err(format($$select public.nl_admin_reinstate_team(%L, 'Exam moved')$$, pg_temp.team_of('c1'))), 'ok',
  '[R3.reinstate.admin] an admin reinstates with a reason and a free slot');
select is(pg_temp.status_of(pg_temp.team_of('c1')), 'registered', '[R3.reinstate.admin] the team is registered again');
select is((select reason from public.nl_audit_log where action = 'team.reinstate'), 'Exam moved',
  '[R3.reinstate.admin] the reinstatement is in the audit log');

-- ------------------------------------------------ R1.team.auto-register-at-close
-- Forming: D (2 members), E (3, reached 3 first), F (3, later). One slot left.
select pg_temp.nl_as_postgres();
select pg_temp.nl_team('Team D', pg_temp.id('d1'), pg_temp.id('d2'));
select pg_temp.nl_team('Team E', pg_temp.id('e1'), pg_temp.id('e2'), pg_temp.id('e3'));
select pg_temp.nl_team('Team F', pg_temp.id('f1'), pg_temp.id('f2'), pg_temp.id('f3'));
update public.nl_teams set min_size_reached_at = now() - interval '2 days' where name = 'Team E';
update public.nl_teams set min_size_reached_at = now() - interval '1 day' where name = 'Team F';
update public.nl_event_settings set max_teams = (select count(*)::int + 1 from public.nl_teams where status = 'registered') where id = 1;
select is(public.nl_close_registration(), 'not_yet', '[R1.team.auto-register-at-close] the job does nothing before the close');
update public.nl_event_settings set registration_closes_at = now() - interval '1 second' where id = 1;
select is(public.nl_close_registration(), 'done', '[R1.team.auto-register-at-close] the job runs after the close');
select is(
  (select string_agg(name || '=' || status || coalesce('/' || registered_via, ''), ', ' order by name)
   from public.nl_teams where name in ('Team D', 'Team E', 'Team F')),
  'Team D=not_participating, Team E=registered/auto_at_close, Team F=not_participating',
  '[R1.team.auto-register-at-close] the earliest team to reach 3 takes the last slot; the rest are not participating'
);
select is(public.nl_close_registration(), 'already_done', '[R1.team.auto-register-at-close] running the job again changes nothing');
select is((select count(*)::int from public.nl_team_members m join public.nl_teams t on t.id = m.team_id
           where t.status = 'not_participating'), 6,
  '[R1.team.auto-register-at-close] members of not-participating teams keep their team, so they are not in the matching pool');
select is(public.nl_registered_count(), (select max_teams from public.nl_event_settings), '[R1.team.cap-40] the close never exceeds the cap');
select is((select count(*)::int from cron.job where jobname in ('nl-close-registration', 'nl-matching-tick')), 2,
  '[R1.team.auto-register-at-close] the closing job and the matching job are scheduled every minute');

-- ------------------------------------------------ R3.withdraw.members-can-leave (after close)
select pg_temp.nl_as(pg_temp.id('a2'));
select is(pg_temp.nl_err($$select public.nl_leave_team(false)$$), 'NL_REGISTRATION_CLOSED',
  '[R3.withdraw.members-can-leave] after the close nobody can leave a withdrawn team');
select pg_temp.nl_as_postgres();

select * from finish();
rollback;
