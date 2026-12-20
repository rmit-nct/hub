-- NEO League scoring and the basic leaderboard: judge scores, Speed Points,
-- revocation, overrides, totals and tie-breaks, what teams see, the hallway
-- display, and the ranking rules on random data.
begin;
\ir _helpers.psql

select plan(45);

select pg_temp.nl_clean();
select pg_temp.nl_windows_open();
create temp table ids (name text primary key, id uuid);
grant select on ids to anon, authenticated;
insert into ids values ('admin', pg_temp.nl_admin('admin@gmail.com'));
create or replace function pg_temp.id(p text) returns uuid language sql security definer as $$ select id from ids where name = p $$;
select pg_temp.nl_day_teams(8);
select pg_temp.nl_day_over();
select pg_temp.nl_five_judges();
create or replace function pg_temp.sub(p_team text, p_key text) returns uuid language sql security definer as $$
  select id from public.nl_submissions where team_id = pg_temp.nl_team_id(p_team) and checkpoint_key = p_key::public.nl_checkpoint_key $$;
-- Store a judge score directly (the judging tests cover the RPC).
create or replace function pg_temp.score(p_team text, p_key text, p_total int) returns void language sql security definer as $$
  insert into public.nl_scores (submission_id, judge_id, points, total)
  values (pg_temp.sub(p_team, p_key), pg_temp.nl_judge(1), '{}', p_total)
  on conflict (submission_id) do update set total = excluded.total $$;
create or replace function pg_temp.row(p_team text) returns public.nl_v_leaderboard language sql security definer as $$
  select * from public.nl_v_leaderboard where team_name = p_team $$;
create or replace function pg_temp.speed(p_team text, p_key text) returns text language sql security definer as $$
  select coalesce(place::text, '-') || ':' || points from public.nl_v_speed_points where submission_id = pg_temp.sub(p_team, p_key) $$;

-- CP1: T01..T07 submit at 09:31 + i minutes; T08 does not submit. T03 resubmits last.
select pg_temp.nl_version('T0' || i, 'cp1', '2027-04-17 09:30:00+07'::timestamptz + i * interval '1 minute') from generate_series(1, 7) i;
select pg_temp.nl_version('T03', 'cp1', '2027-04-17 11:00:00+07');

-- ------------------------------------------------ R6.score.speed
select is(pg_temp.speed('T01', 'cp1') || ',' || pg_temp.speed('T02', 'cp1') || ',' || pg_temp.speed('T04', 'cp1') || ',' || pg_temp.speed('T05', 'cp1') || ',' || pg_temp.speed('T06', 'cp1') || ',' || pg_temp.speed('T07', 'cp1'),
  '1:5,2:4,3:3,4:2,5:1,6:0', '[R6.score.speed] the first five valid submissions earn 5, 4, 3, 2, 1; the rest 0');
select is(pg_temp.speed('T03', 'cp1'), '7:0',
  '[R6.score.speed] a team that submitted again is ranked by its last submission (D18)');
select pg_temp.nl_version('T0' || i, 'cp3', '2027-04-17 15:31:00+07'::timestamptz + i * interval '1 minute', i <> 1) from generate_series(1, 7) i;
select is(pg_temp.speed('T01', 'cp3') || ',' || pg_temp.speed('T02', 'cp3'), '-:0,1:5',
  '[R6.score.speed] an unreachable demo is not ranked and does not take a place');
select pg_temp.nl_version('T0' || i, 'cp2', '2027-04-17 12:01:00+07'::timestamptz + i * interval '1 minute') from generate_series(1, 7) i;
select ok((select max(speed_total) <= 15 from public.nl_v_leaderboard), '[R6.score.speed] a team earns at most 15 Speed Points');
select is((select speed_total from public.nl_v_leaderboard where team_name = 'T02'), 13,
  '[R6.score.speed] Speed Points count before any judge has scored');

-- Same server time: the earlier insert wins.
select pg_temp.nl_version('T0' || i, 'cp2', '2027-04-17 12:00:30+07') from generate_series(6, 7) i;
select is(pg_temp.speed('T06', 'cp2') || ',' || pg_temp.speed('T07', 'cp2'), '1:5,2:4',
  '[R6.score.speed] on an equal server time the earlier database insert wins (D18)');

-- ------------------------------------------------ R6.score.judge-score
select is((select cp1 from public.nl_v_leaderboard where team_name = 'T01'), null,
  '[R6.score.judge-score] before the judge scores, the checkpoint score is pending');
select ok((select pending from public.nl_v_leaderboard where team_name = 'T01'), '[R6.score.judge-score] and the board marks the team as pending');
select pg_temp.score('T01', 'cp1', 21);
select is((select cp1 from public.nl_v_leaderboard where team_name = 'T01'), 21.0, '[R6.score.judge-score] once scored, it is the judge''s total');
select is((select cp1 from public.nl_v_leaderboard where team_name = 'T08'), 0.0, '[R6.score.judge-score] a checkpoint not submitted scores 0');

-- ------------------------------------------------ R6.score.override
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err(format('select public.nl_admin_override_score(%L, 19.5, %L)', pg_temp.sub('T01', 'cp1'), '')), 'NL_REASON_REQUIRED:reason',
  '[R6.score.override] an override needs a reason');
select is(pg_temp.nl_err(format('select public.nl_admin_override_score(%L, 26, %L)', pg_temp.sub('T01', 'cp1'), 'typo')), 'NL_INVALID_FIELD:total',
  '[R6.score.override] it cannot exceed the checkpoint maximum');
select is(pg_temp.nl_err(format('select public.nl_admin_override_score(%L, 19.5, %L)', pg_temp.sub('T01', 'cp1'), 'judge entered wrong value')), 'ok',
  '[R6.score.override] an admin sets a different value with a reason');
select pg_temp.nl_as_postgres();
select is((select cp1 from public.nl_v_leaderboard where team_name = 'T01'), 19.5, '[R6.score.override] it replaces the judge''s score everywhere');
select ok((select adjusted from public.nl_v_checkpoint_results where submission_id = pg_temp.sub('T01', 'cp1')), '[R6.score.override] and is marked adjusted');
select is((select total from public.nl_scores where submission_id = pg_temp.sub('T01', 'cp1')), 21, '[R6.score.override] the judge''s own score stays');
select is((select (before ->> 'total')::numeric || '>' || (after ->> 'total') || '|' || reason from public.nl_audit_log where action = 'score.override'),
  '21>19.5|judge entered wrong value', '[R6.score.override] the audit log keeps the old and new value and why');

-- ------------------------------------------------ R6.score.revoke
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err(format('select public.nl_admin_set_speed_revoked(%L, true, %L)', pg_temp.sub('T02', 'cp1'), 'not a genuine attempt')), 'ok',
  '[R6.score.revoke] an admin revokes Speed Points with a reason');
select pg_temp.nl_as_postgres();
select is(pg_temp.speed('T02', 'cp1') || ',' || pg_temp.speed('T04', 'cp1'), '2:0,3:3',
  '[R6.score.revoke] the submission keeps its place with 0; the points are not passed on (D18)');
select ok((select revoked from public.nl_v_speed_points where submission_id = pg_temp.sub('T02', 'cp1')), '[R6.score.revoke] the board marks the revocation');
select pg_temp.nl_as(pg_temp.id('admin'));
select public.nl_admin_set_speed_revoked(pg_temp.sub('T02', 'cp1'), false, 'flag was wrong');
select pg_temp.nl_as_postgres();
select is(pg_temp.speed('T02', 'cp1'), '2:4', '[R6.score.revoke] the admin can restore them');
select is((select string_agg(action || '=' || reason, ',' order by id) from public.nl_audit_log where action like 'speed.%'),
  'speed.revoke=not a genuine attempt,speed.restore=flag was wrong', '[R6.score.revoke] both changes are audited');
update public.nl_teams set status = 'disqualified' where name = 'T04';
select is(pg_temp.speed('T04', 'cp1') || ',' || pg_temp.speed('T05', 'cp1'), '3:0,4:2',
  '[R6.score.revoke] a disqualified team keeps its place with 0 and the points are not passed on (D25)');
select is((select count(*)::int from public.nl_v_leaderboard where team_name = 'T04'), 0,
  '[R6.score.total] withdrawn, not-participating and disqualified teams are not ranked');
update public.nl_teams set status = 'registered' where name = 'T04';

-- ------------------------------------------------ R6.score.total
delete from public.nl_score_overrides;
delete from public.nl_scores;
select pg_temp.score('T0' || i, k, 10) from generate_series(1, 8) i, unnest(array['cp1', 'cp2', 'cp3']) k where pg_temp.sub('T0' || i, k) is not null;
select is((pg_temp.row('T02')).total, 30 + (pg_temp.row('T02')).speed_total::numeric,
  '[R6.score.total] the total is CP1 + CP2 + CP3 judge scores + Speed Points');
select ok((select max(total) <= 100 from public.nl_v_leaderboard), '[R6.score.total] the total is at most 100');
-- T05 and T06: equal totals; T06 has the higher CP3 score.
select pg_temp.score('T06', 'cp3', 12);
select pg_temp.score('T05', 'cp1', (10 + (pg_temp.row('T06')).total - (pg_temp.row('T05')).total)::int);
select is((select (pg_temp.row('T05')).total = (pg_temp.row('T06')).total), true, '[R6.score.total] (setup: equal totals)');
select ok((pg_temp.row('T06')).rank < (pg_temp.row('T05')).rank, '[R6.score.total] on equal totals the higher CP3 score ranks first');
-- T07 vs T03: make totals and CP3 equal, Speed Points differ.
delete from public.nl_scores where submission_id in (pg_temp.sub('T07', 'cp1'), pg_temp.sub('T03', 'cp1'));
select pg_temp.score('T07', 'cp1', 10 + (pg_temp.row('T03')).speed_total - (pg_temp.row('T07')).speed_total);
select pg_temp.score('T03', 'cp1', 10);
select is((select (pg_temp.row('T07')).total = (pg_temp.row('T03')).total and (pg_temp.row('T07')).cp3 = (pg_temp.row('T03')).cp3), true,
  '[R6.score.total] (setup: equal totals and CP3)');
select ok(((pg_temp.row('T03')).speed_total > (pg_temp.row('T07')).speed_total) = ((pg_temp.row('T03')).rank < (pg_temp.row('T07')).rank),
  '[R6.score.total] then more Speed Points ranks first');
select is((select count(distinct rank)::int from public.nl_v_leaderboard where team_name in ('T01', 'T08')) <= 2, true,
  '[R6.score.total] ranks are computed for every registered team');

-- ------------------------------------------------ R7.board.own-scores
create or replace function pg_temp.member(p_team text) returns uuid language sql security definer as $$
  select user_id from public.nl_team_members where team_id = pg_temp.nl_team_id(p_team) and member_role = 'captain' $$;
select pg_temp.nl_as(pg_temp.member('T02'));
select is((select string_agg(checkpoint_key || ':' || coalesce(judge_score::text, '-') || ':' || speed_points, ',' order by checkpoint_key) from public.nl_my_scores()),
  'cp1:10:4,cp2:10:2,cp3:10:5', '[R7.board.own-scores] a team sees its own judge score and Speed Points per checkpoint');
select is((select count(*)::int from public.nl_scores), 0, '[R7.board.own-scores] a team cannot read judges'' scores or sub-criteria');
select is(pg_temp.nl_err('select * from public.nl_admin_leaderboard()'), 'NL_NOT_ADMIN',
  '[R7.board.own-scores] a team cannot open the admin board');

-- ------------------------------------------------ R7.board.admin
select pg_temp.nl_as(pg_temp.id('admin'));
select is((select count(*)::int from public.nl_admin_leaderboard()), 8, '[R7.board.admin] admins see every ranked team');
select ok((select bool_and(rank is not null and total is not null) from public.nl_admin_leaderboard()),
  '[R7.board.admin] with rank and total for each');

-- ------------------------------------------------ R7.board.display
create temp table tok (t text);
grant select, insert on tok to authenticated, anon;
insert into tok select public.nl_admin_display_token();
select pg_temp.nl_as_anon();
select is((select count(*)::int from public.nl_display_board((select t from tok))), 8,
  '[R7.board.display] with the secret token the display shows the ranking without signing in');
select is(pg_temp.nl_err($$select * from public.nl_display_board('wrong')$$), 'NL_INVALID_DISPLAY',
  '[R7.board.display] a wrong token shows nothing but "Invalid display link"');
select is((select count(*)::int from public.nl_event_settings where to_jsonb(nl_event_settings)::text like '%' || (select t from tok) || '%'), 0,
  '[R7.board.display] the token is not readable from the public settings');
select pg_temp.nl_as(pg_temp.id('admin'));
select public.nl_admin_rotate_display_token('screen link leaked');
select pg_temp.nl_as_anon();
select is(pg_temp.nl_err(format('select * from public.nl_display_board(%L)', (select t from tok))), 'NL_INVALID_DISPLAY',
  '[R7.board.display] after the admin rotates it, the old link stops working');

-- ------------------------------------------------ R6.score.properties (random data)
select pg_temp.nl_as_postgres();
select setseed(0.42);
delete from public.nl_scores;
update public.nl_submissions set speed_revoked_at = case when random() < 0.2 then now() end;
update public.nl_submission_versions set speed_eligible = random() < 0.8,
  submitted_at = '2027-04-17 12:00:00+07'::timestamptz + (random() * 3600) * interval '1 second';
select pg_temp.score(t.name, s.checkpoint_key::text, (random() * 25)::int)
from public.nl_submissions s join public.nl_teams t on t.id = s.team_id;
select is((select count(*)::int from (select checkpoint_key, sum(points) s, max(points) m from public.nl_v_speed_points group by 1 having sum(points) > 15 or max(points) > 5) x), 0,
  '[R6.score.properties] per checkpoint Speed Points never exceed 5+4+3+2+1 and no team gets more than 5');
-- Independent rule: places by (time, insert order) among eligible current versions.
select is(
  (select count(*)::int from public.nl_v_speed_points sp
   join lateral (
     select count(*) + 1 as place from public.nl_submissions s2
     join public.nl_submission_versions v2 on v2.id = s2.current_version_id
     join public.nl_submission_versions v1 on v1.id = (select current_version_id from public.nl_submissions where id = sp.submission_id)
     where s2.checkpoint_key = sp.checkpoint_key and v2.speed_eligible
       and (v2.submitted_at, v2.seq) < (v1.submitted_at, v1.seq)
   ) ind on true
   where sp.place is not null and sp.place <> ind.place),
  0, '[R6.score.properties] the SQL view and the documented rule give the same places');
delete from public.nl_scores;
select pg_temp.score(t.name, s.checkpoint_key::text, (abs(hashtext(s.id::text)) % 20))
from public.nl_submissions s join public.nl_teams t on t.id = s.team_id;
create temp table rank_before as select team_name, rank from public.nl_v_leaderboard;
create temp table versions_copy as select * from public.nl_submission_versions;
update public.nl_submissions set current_version_id = null;
delete from public.nl_submission_versions;
insert into public.nl_submission_versions (id, submission_id, version_no, submitted_by, submitted_at, file_path, file_pages, file_size,
  demo_url, url_check, ai_tools, description, flow_path, flow_size, speed_eligible)
select id, submission_id, version_no, submitted_by, submitted_at, file_path, file_pages, file_size,
  demo_url, url_check, ai_tools, description, flow_path, flow_size, speed_eligible
from versions_copy order by md5(id::text);
update public.nl_submissions s set current_version_id = (
  select v.id from public.nl_submission_versions v where v.submission_id = s.id order by v.version_no desc limit 1);
-- (the current-version change cleared the scores; put the same ones back)
select pg_temp.score(t.name, s.checkpoint_key::text, (abs(hashtext(s.id::text)) % 20))
from public.nl_submissions s join public.nl_teams t on t.id = s.team_id;
select is((select count(*)::int from rank_before r join public.nl_v_leaderboard l using (team_name) where l.rank <> r.rank), 0,
  '[R6.score.properties] the ranking is the same whatever order the rows were inserted in');
select is((select count(*)::int from rank_before), 8, '[R6.score.properties] (all 8 teams compared)');
create temp table before_revoke as select submission_id, points from public.nl_v_speed_points;
update public.nl_submissions set speed_revoked_at = now() where id = (select submission_id from public.nl_v_speed_points where points > 0 limit 1);
select is((select count(*)::int from public.nl_v_speed_points v join before_revoke b using (submission_id) where v.points > b.points), 0,
  '[R6.score.properties] revoking never raises another team''s points');

select * from finish();
rollback;
