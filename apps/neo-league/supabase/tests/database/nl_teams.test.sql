-- NEO League teams: create, join, leave, captaincy, commit, cap, close.
begin;
\ir _helpers.psql

select plan(60);

select pg_temp.nl_clean();
select pg_temp.nl_windows_open();

create temp table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;
insert into ids values
  ('nobody', pg_temp.nl_user('nobody@gmail.com')),
  ('admin', pg_temp.nl_admin('admin@gmail.com'));
insert into ids select n, pg_temp.nl_participant(n || '@gmail.com')
from unnest(array['a1','a2','a3','a4','a5','b1','b2','b3','c1','c2','c3','d1','d2','d3','e1']) n;

create or replace function pg_temp.id(p text) returns uuid language sql as $$ select id from ids where name = p $$;
create or replace function pg_temp.team_of(p text) returns uuid language sql security definer as $$
  select team_id from public.nl_team_members where user_id = pg_temp.id(p) $$;
create or replace function pg_temp.status_of(p_team uuid) returns text language sql security definer as $$
  select status::text from public.nl_teams where id = p_team $$;
create or replace function pg_temp.count_of(p_team uuid) returns int language sql security definer as $$
  select count(*)::int from public.nl_team_members where team_id = p_team $$;

-- ------------------------------------------------ R1.profile.required-before-anything
select pg_temp.nl_as(pg_temp.id('nobody'));
select is(pg_temp.nl_err($$select public.nl_create_team('Ghosts')$$), 'NL_PROFILE_REQUIRED',
  '[R1.profile.required-before-anything] a user without a profile cannot create a team');
select is(pg_temp.nl_err($$select public.nl_join_team('NEO-2345')$$), 'NL_PROFILE_REQUIRED',
  '[R1.profile.required-before-anything] a user without a profile cannot join a team');
select is(pg_temp.nl_err($$select * from public.nl_finder_list_people()$$), 'NL_PROFILE_REQUIRED',
  '[R1.profile.required-before-anything] a user without a profile cannot use Team Finder');

-- ------------------------------------------------ R1.team.create
select pg_temp.nl_as(pg_temp.id('a1'));
select is(pg_temp.nl_err($$select public.nl_create_team('  Neo   Coders ')$$), 'ok',
  '[R1.team.create] a participant without a team creates a team');
select is(
  (select name || '|' || status || '|' || (invite_code ~ '^NEO-[2-9A-HJKMNP-Z]{8}$')::text from public.nl_teams),
  'Neo Coders|forming|true',
  '[R1.team.create] the team is forming, its name is tidied and its code looks like NEO-7KQ2M9XH without 0/O/1/I/L'
);
select is((select member_role::text from public.nl_team_members where user_id = auth.uid()), 'captain',
  '[R1.team.create] the creator becomes captain');
select is(pg_temp.nl_err($$select public.nl_create_team('AB')$$), 'NL_ALREADY_IN_TEAM',
  '[R1.team.one-team-per-person] a member cannot create a second team');

-- ------------------------------------------------ R1.team.name-unique
select pg_temp.nl_as(pg_temp.id('b1'));
select is(pg_temp.nl_err($$select public.nl_create_team('neo coders')$$), 'NL_TEAM_NAME_TAKEN:name',
  '[R1.team.name-unique] "neo coders" is rejected when "Neo  Coders" exists');
select is(pg_temp.nl_err($$select public.nl_create_team('AB')$$), 'NL_INVALID_FIELD:name',
  '[R1.team.create] a 2-character team name is rejected');
select is(pg_temp.nl_err($$select public.nl_create_team('Byte Club')$$), 'ok',
  '[R1.team.name-unique] a different name is accepted');

-- ------------------------------------------------ R1.team.join-by-code
select pg_temp.nl_as_postgres();
create temp table codes as select name, invite_code from public.nl_teams;
grant select on codes to authenticated;
select pg_temp.nl_as(pg_temp.id('a2'));
select is(pg_temp.nl_err($$select public.nl_join_team('NEO-0000')$$), 'NL_INVALID_CODE',
  '[R1.team.join-by-code] an unknown code is rejected');
select is(pg_temp.nl_err($$select public.nl_join_team((select lower(invite_code) from codes where name = 'Neo Coders'))$$), 'ok',
  '[R1.team.join-by-code] a participant joins with the code (any case)');
select is(pg_temp.nl_err($$select public.nl_join_team((select invite_code from codes where name = 'Byte Club'))$$), 'NL_ALREADY_IN_TEAM',
  '[R1.team.one-team-per-person] a member cannot join a second team');
select pg_temp.nl_as(pg_temp.id('a3'));
select lives_ok($$select public.nl_join_team((select invite_code from codes where name = 'Neo Coders'))$$,
  '[R1.team.join-by-code] a third person joins');
select pg_temp.nl_as(pg_temp.id('a4'));
select lives_ok($$select public.nl_join_team((select invite_code from codes where name = 'Neo Coders'))$$,
  '[R1.team.max-4] a fourth person joins');

-- ------------------------------------------------ R1.team.max-4
select pg_temp.nl_as(pg_temp.id('a5'));
select is(pg_temp.nl_err($$select public.nl_join_team((select invite_code from codes where name = 'Neo Coders'))$$), 'NL_TEAM_FULL',
  '[R1.team.max-4] a fifth person is rejected');
select pg_temp.nl_as_postgres();
select is(pg_temp.nl_err(format($$select public.nl_add_member(%L, %L, 'matching')$$, pg_temp.team_of('a1'), pg_temp.id('a5'))),
  'NL_TEAM_FULL', '[R1.team.max-4] every route (here matching) respects the maximum');

-- ------------------------------------------------ R1.team.invite-code-regenerate
select pg_temp.nl_as(pg_temp.id('a2'));
select is(pg_temp.nl_err($$select public.nl_regenerate_invite_code()$$), 'NL_NOT_CAPTAIN',
  '[R1.team.invite-code-regenerate] only the captain can regenerate the code');
select pg_temp.nl_as(pg_temp.id('b1'));
select ok(public.nl_regenerate_invite_code() <> (select invite_code from codes where name = 'Byte Club'),
  '[R1.team.invite-code-regenerate] the captain gets a new code');
select pg_temp.nl_as(pg_temp.id('b2'));
select is(pg_temp.nl_err($$select public.nl_join_team((select invite_code from codes where name = 'Byte Club'))$$), 'NL_INVALID_CODE',
  '[R1.team.invite-code-regenerate] the old code no longer works');

-- ------------------------------------------------ R1.team.commit / R1.team.cap-40
select pg_temp.nl_as_postgres();
select pg_temp.nl_team('Small Team', pg_temp.id('c1'), pg_temp.id('c2'));
select pg_temp.nl_as(pg_temp.id('c2'));
select is(pg_temp.nl_err($$select public.nl_commit_team(true)$$), 'NL_NOT_CAPTAIN',
  '[R1.team.commit] a non-captain cannot commit');
select pg_temp.nl_as(pg_temp.id('c1'));
select is(pg_temp.nl_err($$select public.nl_commit_team(true)$$), 'NL_TEAM_TOO_SMALL',
  '[R1.team.commit] a team of 2 cannot commit');
select pg_temp.nl_as(pg_temp.id('a1'));
select is(pg_temp.nl_err($$select public.nl_commit_team(false)$$), 'NL_COMMITMENT_REQUIRED:commitment',
  '[R1.team.commit] the commitment must be ticked');
select is(pg_temp.nl_err($$select public.nl_commit_team(true)$$), 'ok',
  '[R1.team.commit] a team of 4 commits');
select ok((select status = 'registered' and committed_at is not null and committed_by = auth.uid() and registered_via = 'commit'
           from public.nl_teams where id = pg_temp.team_of('a1')),
  '[R1.team.commit] the team is registered with the commitment time and captain stored');
select is((select state from public.nl_registration_status()), 'open',
  '[R1.team.registration-status] registration shows as open');

select pg_temp.nl_as_postgres();
update public.nl_event_settings set max_teams = 1 where id = 1;
select pg_temp.nl_team('Third Team', pg_temp.id('d1'), pg_temp.id('d2'), pg_temp.id('d3'));
select pg_temp.nl_as(pg_temp.id('d1'));
select is(pg_temp.nl_err($$select public.nl_commit_team(true)$$), 'NL_REGISTRATION_FULL',
  '[R1.team.cap-40] a commit beyond the cap is rejected');
select pg_temp.nl_as_anon();
select is((select registered || '/' || max_teams || ' ' || state from public.nl_registration_status()), '1/1 full',
  '[R1.team.registration-status] a visitor sees the count and that registration is full');
select is((select count(*)::int from information_schema.columns
           where table_schema = 'public' and table_name = 'nl_registration_status'), 0,
  '[R1.team.registration-status] the counter is a function returning no team names');
select pg_temp.nl_as_postgres();
select is((select default_value from (select column_default as default_value from information_schema.columns
           where table_name = 'nl_event_settings' and column_name = 'max_teams') x), '40',
  '[R1.team.cap-40] the cap is 40 teams by default');
select pg_temp.nl_as(pg_temp.id('a5'));
select is(pg_temp.nl_err($$select public.nl_join_team((select invite_code from public.nl_teams where false))$$), 'NL_INVALID_CODE',
  '[R1.team.join-by-code] an empty code is rejected');

-- ------------------------------------------------ R1.team.drop-below-3 (D3, D4)
select pg_temp.nl_as_postgres();
update public.nl_event_settings set max_teams = 40 where id = 1;
select pg_temp.nl_register(pg_temp.team_of('d1'));
update public.nl_event_settings set max_teams = 2 where id = 1;
select pg_temp.nl_as(pg_temp.id('a5'));
select is(pg_temp.nl_err(format($$select public.nl_join_team(%L)$$, (select invite_code from codes where name = 'Neo Coders'))), 'NL_TEAM_FULL',
  '[R1.team.cap-40] (full team stays full)');
select pg_temp.nl_as_postgres();
select pg_temp.nl_as(pg_temp.id('e1'));
select is(pg_temp.nl_err(format($$select public.nl_join_team(%L)$$, (select invite_code from public.nl_teams where name = 'Third Team'))), 'NL_INVALID_CODE',
  '[R1.team.join-by-code] (participants cannot read other teams'' codes)');
select pg_temp.nl_as_postgres();
create temp table code3 as select invite_code from public.nl_teams where name = 'Third Team';
grant select on code3 to authenticated;
select pg_temp.nl_as(pg_temp.id('e1'));
select is(pg_temp.nl_err($$select public.nl_join_team((select invite_code from code3))$$), 'ok',
  '[R1.team.cap-40] a registered team of 3 can still add a 4th member when the cap is full (D3)');
select pg_temp.nl_as(pg_temp.id('e1'));
select lives_ok($$select public.nl_leave_team(false)$$, '[R1.team.leave-and-remove] a member leaves');
select is(pg_temp.team_of('e1'), null, '[R1.team.leave-and-remove] the leaver is teamless');
select pg_temp.nl_as(pg_temp.id('d1'));
select lives_ok(format($$select public.nl_remove_member(%L)$$, pg_temp.id('d3')),
  '[R1.team.drop-below-3] the captain removes a member of a registered team of 3');
select is(pg_temp.status_of(pg_temp.team_of('d1')), 'forming',
  '[R1.team.drop-below-3] the team returns to forming and loses its slot');
select ok((select committed_at is null from public.nl_teams where id = pg_temp.team_of('d1')),
  '[R1.team.drop-below-3] the commitment is cleared');
select pg_temp.nl_as(pg_temp.id('d3'));
select is(pg_temp.nl_err($$select public.nl_create_team('Fresh Start')$$), 'ok',
  '[R1.team.leave-and-remove] a removed member may join or create another team');

-- ------------------------------------------------ R1.team.transfer-captain
select pg_temp.nl_as(pg_temp.id('a2'));
select is(pg_temp.nl_err(format($$select public.nl_transfer_captain(%L)$$, pg_temp.id('a3'))), 'NL_NOT_CAPTAIN',
  '[R1.team.transfer-captain] a non-captain cannot hand over the captaincy');
select pg_temp.nl_as(pg_temp.id('a1'));
select is(pg_temp.nl_err(format($$select public.nl_transfer_captain(%L)$$, pg_temp.id('b1'))), 'NL_NOT_A_MEMBER',
  '[R1.team.transfer-captain] the new captain must be in the team');
select is(pg_temp.nl_err(format($$select public.nl_transfer_captain(%L)$$, pg_temp.id('a2'))), 'ok',
  '[R1.team.transfer-captain] the captain hands the captaincy to a member');
select is((select string_agg(member_role::text, ',' order by member_role) from public.nl_team_members
           where user_id in (pg_temp.id('a1'), pg_temp.id('a2'))), 'captain,member',
  '[R1.team.transfer-captain] roles swap in one step');
select is(pg_temp.status_of(pg_temp.team_of('a1')), 'registered',
  '[R1.team.transfer-captain] the team keeps its state and slot');
select pg_temp.nl_as(pg_temp.id('a2'));
select is(pg_temp.nl_err($$select public.nl_leave_team(false)$$), 'NL_ROLE_CHANGED',
  '[R1.team.transfer-captain] a leave started before the hand-over fails cleanly instead of dissolving the team');
select is(pg_temp.nl_err(format($$select public.nl_transfer_captain(%L)$$, pg_temp.id('a1'))), 'ok',
  '[R1.team.transfer-captain] the new captain can hand it on again');
select pg_temp.nl_as_postgres();
select is((select count(*)::int from public.nl_audit_log where action = 'team.transfer_captain'), 2,
  '[R1.team.transfer-captain] each hand-over is in the audit log');

-- ------------------------------------------------ R1.team.captain-leaves-dissolves
select pg_temp.nl_as(pg_temp.id('a1'));
select lives_ok($$select public.nl_leave_team(true)$$, '[R1.team.captain-leaves-dissolves] the captain leaves');
select pg_temp.nl_as_postgres();
select is((select count(*)::int from public.nl_teams where name = 'Neo Coders'), 0,
  '[R1.team.captain-leaves-dissolves] the team is deleted and its slot is freed');
select is((select count(*)::int from public.nl_team_members where user_id in (pg_temp.id('a2'), pg_temp.id('a3'), pg_temp.id('a4'))), 0,
  '[R1.team.captain-leaves-dissolves] every member is teamless');
select is((select count(*)::int from public.nl_audit_log where action = 'team.dissolve'), 1,
  '[R1.team.captain-leaves-dissolves] the dissolution is in the audit log');

-- ------------------------------------------------ R1.team.admin-edit-after-lock
update public.nl_event_settings set registration_closes_at = now() - interval '1 second' where id = 1;
select pg_temp.nl_as(pg_temp.id('a2'));
select is(pg_temp.nl_err($$select public.nl_create_team('Too Late')$$), 'NL_REGISTRATION_CLOSED',
  '[R1.team.registration-close] creating after the close is rejected');
select pg_temp.nl_as(pg_temp.id('d2'));
select is(pg_temp.nl_err($$select public.nl_leave_team(false)$$), 'NL_REGISTRATION_CLOSED',
  '[R1.team.registration-close] leaving after the close is rejected');
select pg_temp.nl_as(pg_temp.id('d1'));
select is(pg_temp.nl_err($$select public.nl_commit_team(true)$$), 'NL_REGISTRATION_CLOSED',
  '[R1.team.registration-close] committing after the close is rejected');
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err(format($$select public.nl_admin_add_member(%L, %L, '')$$, pg_temp.team_of('d1'), pg_temp.id('a2'))),
  'NL_REASON_REQUIRED:reason', '[R1.team.admin-edit-after-lock] an admin change needs a reason');
select is(pg_temp.nl_err(format($$select public.nl_admin_add_member(%L, %L, 'Moved after phone call')$$, pg_temp.team_of('d1'), pg_temp.id('a2'))),
  'ok', '[R1.team.admin-edit-after-lock] an admin adds a member after the lock');
select is(pg_temp.nl_err(format($$select public.nl_admin_add_member(%L, %L, 'Second team')$$, pg_temp.team_of('b1'), pg_temp.id('a2'))),
  'NL_ALREADY_IN_TEAM', '[R1.team.admin-edit-after-lock] one team per person still applies to admins');
select is(pg_temp.nl_err(format($$select public.nl_admin_set_captain(%L, %L, 'Captain unreachable')$$, pg_temp.team_of('d1'), pg_temp.id('a2'))),
  'ok', '[R1.team.admin-edit-after-lock] an admin changes the captain with a reason');
select is((select after->>'captain' from public.nl_audit_log where action = 'team.captain.set'), pg_temp.id('a2')::text,
  '[R1.team.admin-edit-after-lock] the audit log has before and after values');

select * from finish();
rollback;
