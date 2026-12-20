-- NEO League live board: Freeze, Final Lock, Reveal, movement arrows, the
-- feed, the display countdown and the realtime ticks.
begin;
\ir _helpers.psql

select plan(33);

select pg_temp.nl_clean();
select pg_temp.nl_windows_open();
insert into public.nl_staff (user_id, role) values (pg_temp.nl_admin('admin@gmail.com'), 'admin') on conflict do nothing;
create or replace function pg_temp.admin() returns uuid language sql security definer as $$ select id from auth.users where email = 'admin@gmail.com' $$;
select pg_temp.nl_day_teams(8);
select pg_temp.nl_day_over();
select pg_temp.nl_five_judges();
create or replace function pg_temp.sub(p_team text, p_key text) returns uuid language sql security definer as $$
  select id from public.nl_submissions where team_id = pg_temp.nl_team_id(p_team) and checkpoint_key = p_key::public.nl_checkpoint_key $$;
create or replace function pg_temp.score(p_team text, p_key text, p_total int) returns void language sql security definer as $$
  insert into public.nl_scores (submission_id, judge_id, points, total)
  values (pg_temp.sub(p_team, p_key), pg_temp.nl_judge(1), '{}', p_total)
  on conflict (submission_id) do update set total = excluded.total $$;
create or replace function pg_temp.member(p_team text) returns uuid language sql security definer as $$
  select user_id from public.nl_team_members where team_id = pg_temp.nl_team_id(p_team) and member_role = 'captain' $$;
create or replace function pg_temp.last_team() returns text language sql security definer as $$
  select team_name from public.nl_v_leaderboard order by rank desc limit 1 $$;
create or replace function pg_temp.token() returns text language sql security definer as $$ select token from public.nl_display_tokens $$;
create or replace function pg_temp.tick(p text) returns bigint language sql security definer as $$ select n from public.nl_live_ticks where topic = p $$;

select pg_temp.nl_version('T0' || i, k, '2027-04-17 10:00:00+07'::timestamptz + i * interval '1 minute')
from generate_series(1, 8) i, unnest(array['cp1', 'cp2', 'cp3']) k;
select pg_temp.score('T0' || i, k, 10 + i) from generate_series(1, 8) i, unnest(array['cp1', 'cp2', 'cp3']) k;

-- ------------------------------------------------ R7.board.realtime
create temp table t0 as select pg_temp.tick('board') b, pg_temp.tick('queue') q;
select pg_temp.score('T01', 'cp1', 20);
select ok(pg_temp.tick('board') > (select b from t0), '[R7.board.realtime] a new score changes the board tick, so open pages update');
select pg_temp.nl_as_anon();
select is((select count(*)::int from public.nl_live_ticks), 3, '[R7.board.realtime] anyone (the display has no sign-in) may listen to the ticks');
select is(pg_temp.nl_err('select count(*) from public.nl_board_events'), 'permission denied for table nl_board_events',
  '[R7.board.realtime] the ticks carry no data; events and scores stay behind the functions');
select ok((select (to_jsonb(t) - 'topic' - 'n' - 'at') = '{}'::jsonb from public.nl_live_ticks t limit 1),
  '[R7.board.realtime] a tick row is only a topic, a counter and a time');

-- ------------------------------------------------ R7.board.movement
select pg_temp.score('T01', k, 0) from unnest(array['cp1', 'cp2', 'cp3']) k;
select pg_temp.nl_as(pg_temp.admin());
select count(*) from public.nl_admin_leaderboard();
select pg_temp.nl_as_postgres();
update public.nl_board_ranks set changed_at = now() - interval '5 minutes', first_seen_at = now() - interval '5 minutes';
select pg_temp.score('T01', k, 25) from unnest(array['cp1', 'cp2']) k;
select pg_temp.score('T01', 'cp3', 35);
select pg_temp.nl_as(pg_temp.admin());
select is((select moved from public.nl_admin_leaderboard() where team_name = 'T01'), 7,
  '[R7.board.movement] a team that climbs shows an up arrow with the number of places');
select ok((select moved < 0 from public.nl_admin_leaderboard() where team_name = 'T08'),
  '[R7.board.movement] a team that drops shows a down arrow');
select pg_temp.nl_as_postgres();
update public.nl_board_ranks set changed_at = now() - interval '2 minutes';
select pg_temp.nl_as(pg_temp.admin());
select is((select moved from public.nl_admin_leaderboard() where team_name = 'T01'), 0,
  '[R7.board.movement] the arrow goes away after a minute');

-- ------------------------------------------------ R7.board.feed
select is((select count(*)::int from jsonb_array_elements(public.nl_admin_board_extras() -> 'feed')), 8,
  '[R7.board.feed] the feed shows at most 8 lines, newest first');
select ok((select bool_and(e ->> 'line' !~ '\d+\.\d|points:|@') from jsonb_array_elements(public.nl_admin_board_extras() -> 'feed') e),
  '[R7.board.feed] feed lines name teams and checkpoints only: no scores or personal data');
select ok((select bool_or(e ->> 'line' like '%score in for%') from jsonb_array_elements(public.nl_admin_board_extras() -> 'feed') e),
  '[R7.board.feed] a published score appears as a line without its value');

-- ------------------------------------------------ R7.board.freeze
select pg_temp.nl_as_postgres();
update public.nl_event_settings set freeze_at = now() - interval '1 second' where id = 1;
select pg_temp.nl_as_anon();
select is((select (public.nl_display_state(pg_temp.token()) ->> 'frozen')::boolean), true,
  '[R7.board.freeze] from the freeze time the display says "Leaderboard frozen"');
create temp table frozen_board as select * from public.nl_display_board(pg_temp.token());
grant select on frozen_board to anon, authenticated;
select pg_temp.nl_as_postgres();
select pg_temp.score('T08', k, 25) from unnest(array['cp1', 'cp2']) k;
select pg_temp.score('T08', 'cp3', 35);
select pg_temp.nl_as_anon();
select is((select count(*)::int from public.nl_display_board(pg_temp.token()) d join frozen_board f using (team_name) where d.rank <> f.rank or d.total <> f.total), 0,
  '[R7.board.freeze] the display keeps the ranking of the freeze time while scoring goes on');
select pg_temp.nl_as(pg_temp.admin());
select ok((select total from public.nl_admin_leaderboard() where team_name = 'T08') > (select total from frozen_board where team_name = 'T08'),
  '[R7.board.freeze] admins always see the live board');
select ok((public.nl_admin_board_extras() ->> 'frozen')::boolean, '[R7.board.freeze] and it tells them the display is frozen');
select pg_temp.nl_as(pg_temp.member('T02'));
select is((select count(*)::int from public.nl_my_scores()), 0,
  '[R7.board.freeze] teams see neither their scores nor their rank during the Freeze (D27)');
select ok((public.nl_public_board_state() ->> 'scores_hidden')::boolean,
  '[R7.board.freeze] their Scores page knows the scores are hidden until the Reveal');
select pg_temp.nl_as_anon();
select ok((select max(at) <= (select freeze_at from public.nl_event_settings) from public.nl_display_feed(pg_temp.token())),
  '[R7.board.feed] on the display the feed stops at the Freeze');

-- ------------------------------------------------ R8.control.final-lock
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err('select public.nl_admin_reveal_next()'), 'NL_NOT_LOCKED',
  '[R7.board.reveal] the Reveal cannot start before the Final Lock');
select is(pg_temp.nl_err('select public.nl_admin_final_lock()'), 'NL_JUDGING_OPEN',
  '[R8.control.final-lock] the Lock is refused while judging is open for a checkpoint');
select public.nl_admin_close_judging(k::public.nl_checkpoint_key) from unnest(array['cp1', 'cp2', 'cp3']) k;
select pg_temp.nl_as(pg_temp.member('T01'));
select is(pg_temp.nl_err('select public.nl_admin_final_lock()'), 'NL_NOT_ADMIN', '[R8.control.final-lock] only admins lock');
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err('select public.nl_admin_final_lock()'), 'ok', '[R8.control.final-lock] an admin locks once judging is closed everywhere');
select is(pg_temp.nl_err(format('select public.nl_admin_override_score(%L, 3, %L)', pg_temp.sub('T03', 'cp1'), 'late fix')), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] after the Lock no score can be overridden');
select is(pg_temp.nl_err(format('select public.nl_admin_set_speed_revoked(%L, true, %L)', pg_temp.sub('T01', 'cp1'), 'late')), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] no Speed Points can be revoked');
select is(pg_temp.nl_err(format('select public.nl_admin_disqualify_team(%L, %L)', pg_temp.nl_team_id('T01'), 'late')), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] no team can be disqualified');
select is(pg_temp.nl_err(format('select public.nl_admin_reopen_judging(%L, %L)', 'cp1', 'late')), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] judging cannot be reopened');
select pg_temp.nl_as_postgres();
select is(pg_temp.nl_err(format('update public.nl_scores set total = 1 where submission_id = %L', pg_temp.sub('T02', 'cp2'))), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] not even a direct database change of a score gets through');
select is((select count(*)::int from public.nl_audit_log where action = 'event.final_lock'), 1, '[R8.control.final-lock] the Lock is audited');

-- ------------------------------------------------ R7.board.reveal
select pg_temp.nl_as(pg_temp.admin());
select public.nl_admin_reveal_next();
select pg_temp.nl_as_anon();
select is((select string_agg(coalesce(team_name, '?'), ',' order by rank) from public.nl_display_board(pg_temp.token())),
  '?,?,?,?,?,?,?,' || pg_temp.last_team(),
  '[R7.board.reveal] the first step uncovers only the last place');
select pg_temp.nl_as(pg_temp.admin());
select public.nl_admin_reveal_next(), public.nl_admin_reveal_next();
select pg_temp.nl_as_anon();
select is((select count(*)::int from public.nl_display_board(pg_temp.token()) where hidden), 5,
  '[R7.board.reveal] one team per step from the last rank upwards, until only the Top 5 are hidden');
select pg_temp.nl_as(pg_temp.member('T02'));
select is((select count(*)::int from public.nl_my_scores()), 0, '[R7.board.reveal] teams still see nothing before the last step');
select pg_temp.nl_as(pg_temp.admin());
select public.nl_admin_reveal_next();
select pg_temp.nl_as_anon();
select is((select count(*)::int from public.nl_display_board(pg_temp.token()) where hidden), 0,
  '[R7.board.reveal] the last step shows the Top 5 together');
select pg_temp.nl_as(pg_temp.member('T02'));
select is((select count(*)::int from public.nl_my_scores()), 3, '[R7.board.freeze] once the Reveal has finished every team sees its scores and rank again');

-- ------------------------------------------------ R7.board.countdown
select pg_temp.nl_as_anon();
select ok((public.nl_display_state(pg_temp.token()) ? 'event') and (public.nl_display_state(pg_temp.token()) ? 'reveal_at'),
  '[R7.board.countdown] the display gets the open checkpoint and the Reveal time from server time');

select * from finish();
rollback;
