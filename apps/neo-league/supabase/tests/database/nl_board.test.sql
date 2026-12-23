-- NEO League live board: Freeze, Final Lock, Reveal, movement arrows, the
-- feed, the display countdown and the realtime ticks.
begin;
\ir _helpers.psql

select plan(67);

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
create or replace function pg_temp.tick(p text) returns bigint language sql security definer as $$ select count(*) from public.nl_live_ticks where topic = p $$;

select pg_temp.nl_version('T0' || i, k, '2027-04-17 10:00:00+07'::timestamptz + i * interval '1 minute')
from generate_series(1, 8) i, unnest(array['cp1', 'cp2', 'cp3']) k;
select pg_temp.score('T0' || i, k, 10 + i) from generate_series(1, 8) i, unnest(array['cp1', 'cp2', 'cp3']) k;
select public.nl_assign_due();
-- The feed shows the day's events only; this test's day started yesterday.
update public.nl_event_settings set checkin_opens_at = now() - interval '1 day', checkin_closes_at = now() + interval '1 day' where id = 1;

-- ------------------------------------------------ R7.board.realtime
create temp table t0 as select pg_temp.tick('board') b, pg_temp.tick('queue') q;
select pg_temp.score('T01', 'cp1', 20);
select ok(pg_temp.tick('board') > (select b from t0), '[R7.board.realtime] a new score changes the board tick, so open pages update');
select pg_temp.nl_as_anon();
select ok((select count(*) > 0 from public.nl_live_ticks), '[R7.board.realtime] anyone (the display has no sign-in) may listen to the ticks');
select is(pg_temp.nl_err('select count(*) from public.nl_board_events'), 'permission denied for table nl_board_events',
  '[R7.board.realtime] the ticks carry no data; events and scores stay behind the functions');
select ok((select (to_jsonb(t) - 'id' - 'topic' - 'at') = '{}'::jsonb from public.nl_live_ticks t limit 1),
  '[R7.board.realtime] a tick row is only a topic and a time');

-- ------------------------------------------------ R7.board.movement
select pg_temp.score('T01', k, 0) from unnest(array['cp1', 'cp2', 'cp3']) k;
select pg_temp.nl_as(pg_temp.admin());
select count(*) from public.nl_admin_leaderboard();
select pg_temp.nl_as_postgres();
select public.nl_track_ranks();
update public.nl_board_ranks set changed_at = now() - interval '5 minutes', first_seen_at = now() - interval '5 minutes';
select pg_temp.score('T01', k, 25) from unnest(array['cp1', 'cp2']) k;
select pg_temp.score('T01', 'cp3', 35);
select public.nl_track_ranks();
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

-- ------------------------------------------------ R7.board.change-times: before the Freeze
create or replace function pg_temp.times(p_freeze interval, p_reveal interval) returns text language sql as $$
  select pg_temp.nl_err(format('select public.nl_admin_update_settings(%L, %L)',
    jsonb_strip_nulls(jsonb_build_object('freeze_at', now() + p_freeze, 'reveal_at', now() + p_reveal)), 'running late')) $$;
select pg_temp.nl_as(pg_temp.admin());
select pg_temp.nl_as_postgres();
update public.nl_event_settings set withdraw_reminder_at = withdraw_deadline_at - interval '2 days',
  checkin_reminder_at = checkin_opens_at - interval '1 day' where id = 1;
create temp table tick_mark as select coalesce(max(id), 0) as last_id from public.nl_live_ticks;
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.times('2 hours', '4 hours'), 'ok', '[R7.board.change-times] before the Freeze an admin moves both times');
select is((select (e ->> 'reveal_at')::timestamptz from public.nl_admin_board_extras() e), now() + interval '4 hours',
  '[R7.board.change-times] the board and its countdown follow the new time');
select pg_temp.nl_as_postgres();
select ok((select count(*) > 0 from public.nl_live_ticks where topic = 'board' and id > (select last_id from tick_mark)),
  '[R7.board.change-times] open screens are told to reload');
select is((select count(*)::int from public.nl_audit_log where action = 'settings.update' and reason = 'running late'), 1,
  '[R7.board.change-times] the change is audited');
select pg_temp.nl_as(pg_temp.admin());
select pg_temp.nl_as_postgres();
insert into public.nl_board_snapshots (kind, rows) values ('freeze', '[]');
select pg_temp.nl_as(pg_temp.admin());
select count(pg_temp.times('3 hours', '4 hours')) as moved;
select pg_temp.nl_as_postgres();
select is((select count(*)::int from public.nl_board_snapshots where kind = 'freeze'), 0,
  '[R7.board.change-times] a board kept from an earlier Freeze (a rehearsal) is not shown at the new one');
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.times('-1 minute', null), 'NL_INVALID_FIELD:freeze_at', '[R7.board.change-times] a Freeze in the past is refused');
select is(pg_temp.times('5 hours', null), 'NL_INVALID_FIELD:reveal_at', '[R7.board.change-times] the Reveal must be after the Freeze');
select pg_temp.nl_as(pg_temp.member('T02'));
select is(pg_temp.times('3 hours', '5 hours'), 'NL_NOT_ADMIN', '[R7.board.change-times] only admins change the times');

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
select is(pg_temp.times('1 hour', '4 hours'), 'NL_FREEZE_STARTED',
  '[R7.board.change-times] once frozen, a new Freeze time is refused: it would show the live scores');
select is(pg_temp.times(null, '5 hours'), 'ok', '[R7.board.change-times] the Reveal time can still move');
select ok((public.nl_admin_board_extras() ->> 'frozen')::boolean and exists (select 1 from frozen_board),
  '[R7.board.change-times] and the display stays frozen');
select is(pg_temp.times(null, '-1 minute'), 'NL_INVALID_FIELD:reveal_at', '[R7.board.change-times] a Reveal in the past is refused');
select pg_temp.nl_as(pg_temp.member('T02'));
select is((select count(*)::int from public.nl_my_scores()), 0,
  '[R7.board.freeze] teams see neither their scores nor their rank during the Freeze (D27)');
select ok((public.nl_public_board_state() ->> 'scores_hidden')::boolean,
  '[R7.board.freeze] their Scores page knows the scores are hidden until the Reveal');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set checkin_opens_at = now() - interval '1 day' where id = 1;
select pg_temp.nl_version('T03', 'cp3', now());
select pg_temp.nl_as(pg_temp.admin());
select ok((select bool_or(e ->> 'line' = 'T03 submitted CP3') from jsonb_array_elements(public.nl_admin_board_extras() -> 'feed') e),
  '[R7.board.feed] (setup: a submission after the Freeze is in the admin feed)');
select pg_temp.nl_as_anon();
select ok((select count(*) = 0 from public.nl_display_feed(pg_temp.token()) where line = 'T03 submitted CP3'),
  '[R7.board.feed] on the display the feed stops at the Freeze');
select pg_temp.nl_as(pg_temp.member('T02'));
select is(pg_temp.nl_err('select speed_revoked_at from public.nl_submissions'), 'permission denied for table nl_submissions',
  '[R7.board.freeze] teams cannot see Speed Points revocations during the Freeze (D27)');
select pg_temp.nl_as_postgres();
select pg_temp.score('T03', 'cp3', 30);

-- ------------------------------------------------ R8.control.final-lock
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err('select public.nl_admin_reveal_next(0)'), 'NL_NOT_LOCKED',
  '[R7.board.reveal] the Reveal cannot start before the Final Lock');
select is(pg_temp.nl_err('select public.nl_admin_final_lock()'), 'NL_JUDGING_OPEN',
  '[R8.control.final-lock] the Lock is refused while judging is open for a checkpoint');
select public.nl_admin_close_judging(k::public.nl_checkpoint_key) from unnest(array['cp1', 'cp2', 'cp3']) k;
select pg_temp.nl_as(pg_temp.member('T01'));
select is(pg_temp.nl_err('select public.nl_admin_final_lock()'), 'NL_NOT_ADMIN', '[R8.control.final-lock] only admins lock');
select pg_temp.nl_as(pg_temp.admin());
-- A submission nobody scored blocks the Lock (owner, 2026-12-22).
select pg_temp.nl_as_postgres();
create temp table cp3_before as select opens_at, closes_at from public.nl_checkpoints where key = 'cp3';
create temp table kept_scores as select * from public.nl_scores
  where submission_id in (pg_temp.sub('T05', 'cp1'), pg_temp.sub('T05', 'cp3'), pg_temp.sub('T06', 'cp1'));
delete from public.nl_scores where submission_id in (select submission_id from kept_scores);
update public.nl_teams set status = 'disqualified' where name = 'T06';
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err('select public.nl_admin_final_lock()'), 'NL_LOCK_UNSCORED:CP1: 1, CP3: 1',
  '[R8.control.final-lock] the Lock is refused while a ranked team has an unscored submission, naming each checkpoint and how many');
select public.nl_admin_override_score(pg_temp.sub('T05', 'cp1'), 12, 'judge was ill');
select is(pg_temp.nl_err('select public.nl_admin_final_lock()'), 'NL_LOCK_UNSCORED:CP3: 1',
  '[R8.control.final-lock] a score entered by an admin counts as scored');
select public.nl_admin_override_score(pg_temp.sub('T05', 'cp1'), null, 'undo');
select pg_temp.nl_as_postgres();
update public.nl_teams set status = 'registered' where name = 'T06';
insert into public.nl_scores select * from kept_scores;

-- Reopening a checkpoint reopens its judging (owner, 2026-12-22).
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err($$select public.nl_admin_adjust_checkpoint('cp3', 'set_times', null, now() - interval '1 second', 'fix the record')$$), 'ok',
  '[R8.control.adjust-window] (setup: times of a checkpoint that stays closed)');
select isnt((select judging_closed_at from public.nl_checkpoints where key = 'cp3'), null,
  '[R8.control.adjust-window] judging stays closed when the checkpoint stays closed');
select is(pg_temp.nl_err($$select public.nl_admin_adjust_checkpoint('cp3', 'set_times', null, now() + interval '1 hour', 'Wi-Fi outage')$$), 'ok',
  '[R8.control.adjust-window] a checkpoint whose judging was closed can be reopened');
select is((select judging_closed_at from public.nl_checkpoints where key = 'cp3'), null,
  '[R8.control.adjust-window] reopening a checkpoint reopens its judging');
select is((select count(*)::int from public.nl_audit_log where action = 'judging.reopen' and target_id = 'cp3' and reason = 'Wi-Fi outage'), 1,
  '[R8.control.adjust-window] the reopened judging is in the audit log');
select is(pg_temp.nl_err('select public.nl_admin_final_lock()'), 'NL_LOCK_CHECKPOINT_OPEN:CP3',
  '[R8.control.final-lock] the Lock is refused while a checkpoint is open again, naming it');
select pg_temp.nl_as_postgres();
update public.nl_checkpoints set opens_at = b.opens_at, closes_at = b.closes_at from cp3_before b where key = 'cp3';
select pg_temp.nl_as(pg_temp.admin());
select count(*) from (select public.nl_admin_close_judging('cp3')) x;
select is(pg_temp.nl_err('select public.nl_admin_final_lock()'), 'ok', '[R8.control.final-lock] an admin locks once judging is closed everywhere');
select is(pg_temp.nl_err(format('select public.nl_admin_override_score(%L, 3, %L)', pg_temp.sub('T03', 'cp1'), 'late fix')), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] after the Lock no score can be overridden');
select is(pg_temp.nl_err(format('select public.nl_admin_set_speed_revoked(%L, true, %L)', pg_temp.sub('T01', 'cp1'), 'late')), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] no Speed Points can be revoked');
select is(pg_temp.nl_err(format('select public.nl_admin_disqualify_team(%L, %L)', pg_temp.nl_team_id('T01'), 'late')), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] no team can be disqualified');
select is(pg_temp.nl_err(format('select public.nl_admin_reopen_judging(%L, %L)', 'cp1', 'late')), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] judging cannot be reopened');
select is(pg_temp.nl_err(format('select public.nl_admin_move_submission(%L, 2, %L, true)', pg_temp.sub('T02', 'cp2'), 'late')), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] no submission can be moved');
select is(pg_temp.nl_err($$select public.nl_admin_adjust_checkpoint('cp3', 'set_times', null, now() + interval '1 day', 'late')$$), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] no checkpoint can be reopened');
select is(pg_temp.nl_err($$select public.nl_admin_update_settings('{"freeze_at":"2027-04-17T18:00:00+07:00"}', 'late')$$), 'NL_FREEZE_STARTED',
  '[R7.board.change-times] after the Final Lock the Freeze time still cannot move');
select is(pg_temp.times(null, '6 hours'), 'ok', '[R7.board.change-times] the Reveal time can move after the Final Lock');
select pg_temp.nl_as_postgres();
select is(pg_temp.nl_err(format('insert into public.nl_submission_versions (submission_id, version_no, submitted_by, speed_eligible) select %L, 9, %L, true',
  pg_temp.sub('T04', 'cp1'), pg_temp.member('T04'))), 'NL_FINAL_LOCKED', '[R8.control.final-lock] no new submission gets in');
select is(pg_temp.nl_err(format('update public.nl_scores set total = 1 where submission_id = %L', pg_temp.sub('T02', 'cp2'))), 'NL_FINAL_LOCKED',
  '[R8.control.final-lock] not even a direct database change of a score gets through');
select is((select count(*)::int from public.nl_audit_log where action = 'event.final_lock'), 1, '[R8.control.final-lock] the Lock is audited');

-- ------------------------------------------------ R7.board.reveal
select pg_temp.nl_as(pg_temp.admin());
select public.nl_admin_reveal_next(0);
select public.nl_admin_reveal_next(0);
select is((select step from public.nl_admin_reveal_next(5)), 1,
  '[R7.board.reveal] a double press, or two admins pressing together, moves only one step');
select is(pg_temp.times(null, '7 hours'), 'NL_REVEAL_STARTED', '[R7.board.change-times] once the Reveal has started its time is fixed');
select pg_temp.nl_as_anon();
select is((select string_agg(coalesce(team_name, '?'), ',' order by rank) from public.nl_display_board(pg_temp.token())),
  '?,?,?,?,?,?,?,' || pg_temp.last_team(),
  '[R7.board.reveal] the first step uncovers only the last place');
select pg_temp.nl_as(pg_temp.admin());
select public.nl_admin_reveal_next(1);
select public.nl_admin_reveal_next(2);
select pg_temp.nl_as_anon();
select is((select count(*)::int from public.nl_display_board(pg_temp.token()) where hidden), 5,
  '[R7.board.reveal] one team per step from the last rank upwards, until only the Top 5 are hidden');
select pg_temp.nl_as(pg_temp.member('T02'));
select is((select count(*)::int from public.nl_my_scores()), 0, '[R7.board.reveal] teams still see nothing before the last step');
select pg_temp.nl_as_anon();
select is((select count(*)::int from public.nl_display_board(pg_temp.token()) where hidden and (team_name is not null or speed_cp1 is not null)), 0,
  '[R7.board.reveal] hidden rows carry nothing but their rank');
select pg_temp.nl_as(pg_temp.admin());
select public.nl_admin_reveal_next(3);
select pg_temp.nl_as_anon();
select is((select count(*)::int from public.nl_display_board(pg_temp.token()) where hidden), 0,
  '[R7.board.reveal] the last step shows the Top 5 together');
select pg_temp.nl_as(pg_temp.member('T02'));
select is((select count(*)::int from public.nl_my_scores()), 3, '[R7.board.freeze] once the Reveal has finished every team sees its scores and rank again');

-- ------------------------------------------------ R7.board.reveal with ties
select pg_temp.nl_as_postgres();
update public.nl_event_settings set final_locked_at = null where id = 1;
update public.nl_scores set total = 0 where submission_id in (pg_temp.sub('T06', 'cp1'), pg_temp.sub('T06', 'cp2'), pg_temp.sub('T06', 'cp3'),
  pg_temp.sub('T07', 'cp1'), pg_temp.sub('T07', 'cp2'), pg_temp.sub('T07', 'cp3'));
update public.nl_submissions set speed_revoked_at = now() where team_id in (pg_temp.nl_team_id('T06'), pg_temp.nl_team_id('T07'));
update public.nl_submission_versions v set submitted_at = '2027-04-17 16:00:00+07'
  from public.nl_submissions s where v.id = s.current_version_id and s.checkpoint_key = 'cp3'
    and s.team_id in (pg_temp.nl_team_id('T06'), pg_temp.nl_team_id('T07'));
select ok((select count(*) = 2 and count(distinct rank) = 1 from public.nl_v_leaderboard where team_name in ('T06', 'T07')),
  '[R7.board.reveal] (setup: two teams tied for last place)');
select is(public.nl_reveal_steps(), (select count(*)::int from public.nl_v_leaderboard where rank > 5) + 1,
  '[R7.board.reveal] steps = teams outside the Top 5 + 1, whatever the ties');
select is((select count(distinct pos)::int from public.nl_reveal_order()), (select count(*)::int from public.nl_v_leaderboard where rank > 5),
  '[R7.board.reveal] tied teams still get one step each');

-- ------------------------------------------------ no-show after the Lock (D31)
update public.nl_event_settings set final_locked_at = now() where id = 1;
create temp table board_before as select team_name, rank, total from public.nl_v_leaderboard;
update public.nl_teams set status = 'no_show' where name = 'T07';
select is((select count(*)::int from public.nl_v_leaderboard l join board_before b using (team_name) where l.rank <> b.rank or l.total <> b.total)
  + abs((select count(*)::int from public.nl_v_leaderboard) - (select count(*)::int from board_before)), 0,
  '[R8.control.final-lock] marking a no-show after the Lock changes nothing on the board');

-- ------------------------------------------------ R7.board.countdown
select pg_temp.nl_as_anon();
select ok((public.nl_display_state(pg_temp.token()) ? 'event') and (public.nl_display_state(pg_temp.token()) ? 'reveal_at'),
  '[R7.board.countdown] the display gets the open checkpoint and the Reveal time from server time');

select * from finish();
rollback;
