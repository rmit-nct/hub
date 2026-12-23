-- NEO League judging: five one-judge panels, the even split when a
-- checkpoint closes, moving submissions, the judge queue and viewer, mobile
-- scoring and the "not a genuine attempt" flag.
begin;
\ir _helpers.psql

select plan(60);

select pg_temp.nl_clean();
select pg_temp.nl_windows_open();
insert into public.nl_staff (user_id, role) values (pg_temp.nl_admin('admin@gmail.com'), 'admin') on conflict do nothing;
create or replace function pg_temp.admin() returns uuid language sql security definer as $$ select id from auth.users where email = 'admin@gmail.com' $$;
select pg_temp.nl_day_teams(27);
create or replace function pg_temp.sub_of(p_team text, p_key text) returns uuid language sql security definer as $$
  select id from public.nl_submissions where team_id = pg_temp.nl_team_id(p_team) and checkpoint_key = p_key::public.nl_checkpoint_key $$;
create or replace function pg_temp.points(p_key text, p_vals int[]) returns jsonb language sql security definer as $$
  select jsonb_object_agg(r.id::text, p_vals[r.position]) from public.nl_rubric_criteria r where r.checkpoint_key = p_key::public.nl_checkpoint_key $$;
create or replace function pg_temp.judge_of(p_team text, p_key text) returns uuid language sql security definer as $$
  select public.nl_submission_judge(pg_temp.sub_of(p_team, p_key)) $$;

-- CP1 is still open; every team submits it, in team order.
update public.nl_checkpoints set opens_at = now() - interval '1 hour', closes_at = now() + interval '1 hour' where key = 'cp1';
update public.nl_checkpoints set opens_at = now() + interval '1 hour', closes_at = now() + interval '2 hours' where key = 'cp2';
update public.nl_checkpoints set opens_at = now() + interval '2 hours', closes_at = now() + interval '3 hours' where key = 'cp3';
select pg_temp.nl_version('T' || lpad(i::text, 2, '0'), 'cp1', now() - interval '30 minutes' + i * interval '1 second')
from generate_series(1, 27) i;

-- ------------------------------------------------ R5.judge.panels
select is((select count(*)::int from public.nl_judge_panels), 5,
  '[R5.judge.panels] there are always exactly five panels');
select pg_temp.nl_five_judges();
select pg_temp.nl_as_postgres();
insert into auth.users (id, email, aud, role, email_confirmed_at)
  values (gen_random_uuid(), 'judge6@gmail.com', 'authenticated', 'authenticated', now());
insert into public.nl_staff (user_id, role) select id, 'judge' from auth.users where email = 'judge6@gmail.com';
create or replace function pg_temp.judge6() returns uuid language sql security definer as $$ select id from auth.users where email = 'judge6@gmail.com' $$;
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err(format('select public.nl_admin_set_panel_judge(2, %L, %L)', pg_temp.nl_judge(1), 'swap')), 'NL_JUDGE_IN_PANEL:judge',
  '[R5.judge.panels] a judge cannot be in two panels');
select is(pg_temp.nl_err($$select public.nl_admin_set_panel_judge(2, null, 'empty')$$), 'NL_PANEL_SIZE:judge',
  '[R5.judge.panels] a panel cannot be left without a judge');
select is(pg_temp.nl_err(format('select public.nl_admin_set_panel_judge(2, %L, %L)', pg_temp.admin(), 'not a judge')), 'NL_NOT_A_JUDGE:judge',
  '[R5.judge.panels] only an invited judge can sit on a panel');
select pg_temp.nl_as(pg_temp.nl_judge(1));
select is(pg_temp.nl_err(format('select public.nl_admin_set_panel_judge(2, %L, %L)', pg_temp.judge6(), 'x')), 'NL_NOT_ADMIN',
  '[R5.judge.panels] only admins set panels');

-- ------------------------------------------------ R5.judge.queue: hidden while open
select pg_temp.nl_as(pg_temp.nl_judge(1));
select is((select count(*)::int from public.nl_judge_queue()), 0,
  '[R5.judge.queue] while CP1 is open, its submissions stay hidden from judges');
select pg_temp.nl_as_postgres();
select is((select count(*)::int from public.nl_judge_assignments), 0,
  '[R5.judge.assign] nothing is assigned before the checkpoint closes');

-- ------------------------------------------------ R5.judge.assign: CP1 closes
update public.nl_checkpoints set closes_at = now() - interval '1 second', opens_at = now() - interval '2 hours' where key = 'cp1';
select public.nl_assign_due();
select is((select string_agg(c::text, ',' order by panel_no) from (select panel_no, count(*) c from public.nl_judge_assignments group by panel_no) x),
  '6,6,5,5,5', '[R5.judge.assign] 27 teams split 6, 6, 5, 5, 5: the extra teams go to the lowest panels');
select is((select string_agg(t.name, ',' order by t.name) from public.nl_judge_assignments a
           join public.nl_submissions s on s.id = a.submission_id join public.nl_teams t on t.id = s.team_id where a.panel_no = 1),
  'T01,T02,T03,T04,T05,T06', '[R5.judge.assign] panel 1 gets the first teams in team-number order');
select is((select string_agg(t.name, ',' order by t.name) from public.nl_judge_assignments a
           join public.nl_submissions s on s.id = a.submission_id join public.nl_teams t on t.id = s.team_id where a.panel_no = 5),
  'T23,T24,T25,T26,T27', '[R5.judge.assign] the groups are consecutive');
select is(public.nl_assign_checkpoint('cp1'), 0, '[R5.judge.assign] running the split again changes nothing');

-- CP2 and CP3: every team submits, then they close.
select pg_temp.nl_version('T' || lpad(i::text, 2, '0'), 'cp2', now() - interval '20 minutes' + i * interval '1 second') from generate_series(1, 27) i;
select pg_temp.nl_version('T' || lpad(i::text, 2, '0'), 'cp3', now() - interval '10 minutes' + i * interval '1 second') from generate_series(1, 27) i;
select pg_temp.nl_day_over();
select public.nl_assign_due();
select is((select string_agg(x.c::text, ',' order by x.k, x.panel_no) from (
  select s.checkpoint_key k, a.panel_no, count(*) c from public.nl_judge_assignments a join public.nl_submissions s on s.id = a.submission_id
  where s.checkpoint_key in ('cp2', 'cp3') group by 1, 2) x),
  '6,6,5,5,5,6,6,5,5,5', '[R5.judge.assign] every checkpoint keeps the 6, 6, 5, 5, 5 split');
select is((select count(*)::int from (
  select s.team_id from public.nl_judge_assignments a join public.nl_submissions s on s.id = a.submission_id
  group by s.team_id having count(distinct a.panel_no) < 3) x), 0,
  '[R5.judge.assign] a team that submits every checkpoint meets a different judge each time');
select is((select string_agg(a.panel_no::text, ',' order by s.checkpoint_key) from public.nl_judge_assignments a
           join public.nl_submissions s on s.id = a.submission_id where s.team_id = pg_temp.nl_team_id('T01')),
  '1,4,3', '[R5.judge.assign] each later checkpoint starts one group further on');

-- Unassigned when a panel has no judge.
select pg_temp.nl_as(pg_temp.admin());
select ok((select bool_and(judge_email is not null) from public.nl_admin_judging_overview()),
  '[R5.judge.assign] admins see the split with every submission''s judge before judging starts');
select pg_temp.nl_as_postgres();
update public.nl_judge_panels set judge_id = null where panel_no = 5;
select pg_temp.nl_as(pg_temp.admin());
select is((select count(*)::int from public.nl_admin_judging_overview() where judge_email is null and panel_no = 5), 15,
  '[R5.judge.assign] a panel without a judge shows its submissions as unassigned');
select pg_temp.nl_as_postgres();
update public.nl_judge_panels set judge_id = pg_temp.nl_judge(5) where panel_no = 5;

-- ------------------------------------------------ R5.judge.queue
select pg_temp.nl_as(pg_temp.nl_judge(1));
select is((select count(*)::int from public.nl_judge_queue()), 18,
  '[R5.judge.queue] a judge sees only the submissions assigned to them (6 per checkpoint on panel 1)');
select is((select count(*)::int from public.nl_judge_queue() where scored), 0, '[R5.judge.queue] each starts as "to score"');
select is((select count(*)::int from public.nl_profiles), 0, '[R5.judge.queue] a judge cannot read participant profiles');
select is((select count(*)::int from public.nl_submission_versions), 0,
  '[R5.judge.queue] a judge cannot list submissions or their submitters directly');

-- ------------------------------------------------ R5.judge.viewer
select is((select team_name || '|' || has_file::text from public.nl_judge_submission(pg_temp.sub_of('T01', 'cp1'))), 'T01|true',
  '[R5.judge.viewer] the assigned judge opens the team''s last submission');
select is(pg_temp.nl_err(format('select * from public.nl_judge_submission(%L)', pg_temp.sub_of('T27', 'cp1'))), 'NL_NOT_ASSIGNED',
  '[R5.judge.viewer] a submission assigned to another judge is refused');
select is((select count(*)::int from storage.objects where bucket_id = 'nl-submissions'), 0,
  '[R5.judge.viewer] no stray files are visible to the judge');
select is(public.nl_can_read_submission_file(pg_temp.nl_team_id('T01') || '/cp1/f1.pdf'), true,
  '[R5.judge.viewer] the assigned judge may open that team''s CP1 file');
select is(public.nl_can_read_submission_file(pg_temp.nl_team_id('T27') || '/cp1/f1.pdf'), false,
  '[R5.judge.viewer] but not another team''s file');

-- ------------------------------------------------ R5.judge.score
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L)', pg_temp.sub_of('T01', 'cp1'), pg_temp.points('cp1', array[10, 8]))),
  'NL_SCORE_INVALID:Relevance', '[R5.judge.score] a missing sub-criterion is refused and named');
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L)', pg_temp.sub_of('T01', 'cp1'), pg_temp.points('cp1', array[11, 8, 7]))),
  'NL_SCORE_INVALID:Insight', '[R5.judge.score] a value above the maximum is refused');
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L)', pg_temp.sub_of('T01', 'cp1'), pg_temp.points('cp1', array[9, 6, 5]))),
  'ok', '[R5.judge.score] whole points 0..max for every sub-criterion are saved');
select is((select total from public.nl_scores where submission_id = pg_temp.sub_of('T01', 'cp1')), 20,
  '[R5.judge.score] the total is stored with the score');
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L)', pg_temp.sub_of('T01', 'cp1'), pg_temp.points('cp1', array[10, 6, 5]))),
  'ok', '[R5.judge.score] the judge may edit their score while judging is open');
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L)', pg_temp.sub_of('T27', 'cp1'), pg_temp.points('cp1', array[1, 1, 1]))),
  'NL_NOT_ASSIGNED', '[R5.judge.score] a judge cannot score another panel''s submission');
select pg_temp.nl_as(pg_temp.admin());
select public.nl_admin_close_judging('cp1');
select pg_temp.nl_as(pg_temp.nl_judge(1));
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L)', pg_temp.sub_of('T01', 'cp1'), pg_temp.points('cp1', array[1, 1, 1]))),
  'NL_JUDGING_CLOSED:cp1', '[R5.judge.score] after judging closes the score can no longer change');
select is((select count(*)::int from public.nl_judge_queue() where scored), 1, '[R5.judge.queue] the "scored" filter has the scored submission');

-- ------------------------------------------------ R5.judge.flag
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L, true, %L)', pg_temp.sub_of('T02', 'cp2'), pg_temp.points('cp2', array[0, 0, 0]), 'blank slides')),
  'NL_NOT_ASSIGNED', '[R5.judge.flag] only the assigned judge can flag');
select pg_temp.nl_as(pg_temp.judge_of('T02', 'cp2'));
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L, true, null)', pg_temp.sub_of('T02', 'cp2'), pg_temp.points('cp2', array[0, 0, 0]))),
  'NL_FIELD_REQUIRED:note', '[R5.judge.flag] the flag needs a reason');
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L, true, %L)', pg_temp.sub_of('T02', 'cp2'), pg_temp.points('cp2', array[0, 0, 0]), 'blank slides')),
  'ok', '[R5.judge.flag] the judge flags "not a genuine attempt" with a reason');
select pg_temp.nl_as(pg_temp.admin());
select is((select not_genuine_note from public.nl_admin_judging_overview() where submission_id = pg_temp.sub_of('T02', 'cp2')), 'blank slides',
  '[R5.judge.flag] admins see the flag and the note');
select is((select speed_points from public.nl_admin_judging_overview() where submission_id = pg_temp.sub_of('T02', 'cp2')), 4,
  '[R5.judge.flag] the flag alone changes no points');

-- ------------------------------------------------ R5.judge.reassign
select is(pg_temp.nl_err(format('select public.nl_admin_move_submission(%L, 2, %L)', pg_temp.sub_of('T02', 'cp2'), 'conflict of interest')),
  'NL_SCORES_EXIST', '[R5.judge.reassign] moving a scored submission needs the admin to confirm the score is deleted');
select is(pg_temp.nl_err(format('select public.nl_admin_move_submission(%L, 1, %L, true)', pg_temp.sub_of('T02', 'cp2'), 'conflict of interest')),
  'ok', '[R5.judge.reassign] with the confirmation it moves');
select pg_temp.nl_as_postgres();
select is((select (before -> 'deleted_score' ->> 'total')::int from public.nl_audit_log where action = 'assignment.move'), 0,
  '[R5.judge.reassign] the move is audited with the old score');
select pg_temp.nl_as(pg_temp.nl_judge(1));
select ok((select count(*) = 1 from public.nl_judge_queue() where submission_id = pg_temp.sub_of('T02', 'cp2')),
  '[R5.judge.reassign] the new judge sees it in their queue');

-- ------------------------------------------------ R5.judge.score: reopen + resubmit
select pg_temp.nl_as_postgres();
select pg_temp.nl_version('T27', 'cp3', now());
select is((select count(*)::int from public.nl_scores where submission_id = pg_temp.sub_of('T27', 'cp3')), 0,
  '[R5.judge.score] a new last submission after a reopened checkpoint clears the earlier version''s score, so it is judged again');
select pg_temp.nl_as(pg_temp.judge_of('T27', 'cp3'));
select is(public.nl_can_read_submission_file(pg_temp.nl_team_id('T27') || '/cp3/f1.pdf'), false,
  '[R5.judge.viewer] the judge opens only the files of the team''s last submission, not earlier versions');
select is(public.nl_can_read_submission_file(pg_temp.nl_team_id('T27') || '/cp3/f2.pdf'), true,
  '[R5.judge.viewer] the last submission''s file opens');

-- ------------------------------------------------ R5.judge.replace
select pg_temp.nl_as_postgres();
update public.nl_checkpoints set judging_closed_at = null,
  opens_at = now() - interval '30 days' + (case key when 'cp1' then 0 when 'cp2' then 2 else 4 end) * interval '1 hour',
  closes_at = now() - interval '30 days' + (case key when 'cp1' then 1 when 'cp2' then 3 else 5 end) * interval '1 hour';
delete from public.nl_scores;
create temp table panel3 as
  select a.submission_id, s.checkpoint_key::text as key, row_number() over (partition by s.checkpoint_key order by s.id) as n
  from public.nl_judge_assignments a join public.nl_submissions s on s.id = a.submission_id where a.panel_no = 3;
grant select on panel3 to public;
create or replace function pg_temp.p3(p_key text, p_n int) returns uuid language sql security definer as $$
  select submission_id from panel3 where key = p_key and n = p_n $$;
insert into public.nl_scores (submission_id, judge_id, points, total)
  values (pg_temp.p3('cp1', 1), pg_temp.nl_judge(3), pg_temp.points('cp1', array[1, 1, 1]), 3),
         (pg_temp.p3('cp2', 1), pg_temp.nl_judge(3), pg_temp.points('cp2', array[1, 1, 1]), 3);
update public.nl_checkpoints set judging_closed_at = now() where key = 'cp1';
create temp table queue_mark as select coalesce(max(id), 0) as last_id from public.nl_live_ticks;
create temp table old_panel6 as select judge_id from public.nl_judge_panels where judge_id = pg_temp.judge6();
select is((select count(*)::int from old_panel6), 0, '[R5.judge.replace] the spare judge has no panel yet');
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err(format('select public.nl_admin_set_panel_judge(3, %L, %L)', pg_temp.judge6(), 'judge 3 went home')), 'ok',
  '[R5.judge.replace] a judge who has scored can be replaced');
select pg_temp.nl_as_postgres();
select ok((select count(*) > 0 from public.nl_live_ticks where topic = 'queue' and id > (select last_id from queue_mark)),
  '[R5.judge.replace] both judges'' open lists are told to reload');
select pg_temp.nl_as(pg_temp.admin());
select is((select sum(total)::int from public.nl_scores where judge_id = pg_temp.nl_judge(3)), 6,
  '[R5.judge.replace] the scores already given stay, also in a checkpoint whose judging is closed');
select is((select count(*)::int from public.nl_audit_log where action = 'panel.set_judge' and reason = 'judge 3 went home'), 1,
  '[R5.judge.replace] the change is audited');
select is((select scored_by from public.nl_admin_judging_overview() where submission_id = pg_temp.p3('cp2', 1)), 'judge3@gmail.com',
  '[R5.judge.replace] admins see who gave each score');
select pg_temp.nl_as(pg_temp.judge6());
select is((select string_agg(distinct scored_by_other::text || ':' || coalesce(total::text, '-'), ',') from public.nl_judge_queue()
           where submission_id in (pg_temp.p3('cp1', 1), pg_temp.p3('cp2', 1))), 'true:-',
  '[R5.judge.replace] the new judge sees them as scored by the previous judge, without the points');
select ok((select points is null and total is null and scored_by_other from public.nl_judge_submission(pg_temp.p3('cp2', 1))),
  '[R5.judge.replace] opening one does not show the previous judge''s points either');
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L)', pg_temp.p3('cp2', 1), pg_temp.points('cp2', array[2, 2, 2]))), 'NL_SCORED_BY_OTHER',
  '[R5.judge.replace] the new judge cannot change a score of the previous judge');
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L)', pg_temp.p3('cp2', 2), pg_temp.points('cp2', array[2, 2, 2]))), 'ok',
  '[R5.judge.replace] the new judge scores the rest');
select pg_temp.nl_as(pg_temp.nl_judge(3));
select is(pg_temp.nl_err(format('select * from public.nl_judge_submission(%L)', pg_temp.p3('cp2', 1))), 'NL_NOT_ASSIGNED',
  '[R5.judge.replace] the replaced judge can no longer open a submission');
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L)', pg_temp.p3('cp2', 1), pg_temp.points('cp2', array[2, 2, 2]))), 'NL_NOT_ASSIGNED',
  '[R5.judge.replace] nor score it');
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err(format('select public.nl_admin_override_score(%L, 5, %L)', pg_temp.p3('cp2', 1), 'checked again')), 'ok',
  '[R5.judge.replace] an admin can still set that score');
select is(pg_temp.nl_err(format('select public.nl_admin_move_submission(%L, 3, %L, true)', pg_temp.p3('cp2', 1), 'same panel'))
    || (select ' ' || count(*) from public.nl_scores where submission_id = pg_temp.p3('cp2', 1)), 'NL_SAME_PANEL 1',
  '[R5.judge.reassign] moving a submission to the panel it is on is refused and keeps its score');
select pg_temp.nl_as_postgres();
delete from public.nl_scores where submission_id = pg_temp.p3('cp2', 1);
select pg_temp.nl_as(pg_temp.judge6());
select is(pg_temp.nl_err(format('select public.nl_save_score(%L, %L)', pg_temp.p3('cp2', 1), pg_temp.points('cp2', array[2, 2, 2]))), 'ok',
  '[R5.judge.replace] once the old score is gone (the team submitted again), the current judge scores it');

select * from finish();
rollback;
