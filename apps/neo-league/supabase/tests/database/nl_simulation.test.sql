-- NEO League Hackathon Day simulation (R6.score.simulation): 27 teams and
-- 5 judges go through check-in, the three checkpoints (with resubmissions,
-- late, invalid and unreachable cases), judging and closing; the final
-- ranking is compared with a ranking computed here independently of the
-- scoring views.
begin;
\ir _helpers.psql

select plan(10);

select pg_temp.nl_clean();
select pg_temp.nl_windows_open();
select setseed(0.17);
select pg_temp.nl_day_teams(27);
select pg_temp.nl_five_judges();
create or replace function pg_temp.admin() returns uuid language sql security definer as $$
  select id from auth.users where email = 'admin@gmail.com' $$;
select pg_temp.nl_admin('admin@gmail.com');

create temp table attempts (team text, key text, outcome text);
grant select, insert on attempts to service_role, authenticated;

-- Open one checkpoint "now" and every other one later (the fake clock).
create or replace function pg_temp.open_only(p_key text) returns void language plpgsql as $$
declare
  v_at timestamptz := clock_timestamp();
  v_i int := case p_key when 'cp1' then 0 when 'cp2' then 1 else 2 end;
  v_k int;
begin
  -- Park every window far away first, so no step overlaps another.
  update public.nl_checkpoints set opens_at = '2100-01-01'::timestamptz + (case key when 'cp1' then 0 when 'cp2' then 2 else 4 end) * interval '1 day',
    closes_at = '2100-01-01'::timestamptz + (case key when 'cp1' then 1 when 'cp2' then 3 else 5 end) * interval '1 day';
  for v_k in 0..2 loop
    update public.nl_checkpoints set
      opens_at = case when v_k < v_i then v_at - (20 - v_k) * interval '1 hour'
                      when v_k = v_i then v_at - interval '1 hour'
                      else v_at + (10 + v_k) * interval '1 hour' end,
      closes_at = case when v_k < v_i then v_at - (19 - v_k) * interval '1 hour'
                       when v_k = v_i then v_at + interval '1 hour'
                       else v_at + (11 + v_k) * interval '1 hour' end
    where key::text = 'cp' || (v_k + 1);
  end loop;
end $$;
create or replace function pg_temp.close_now(p_key text) returns void language sql as $$
  update public.nl_checkpoints set closes_at = clock_timestamp() where key::text = p_key $$;

-- Submit as the app server for the team's captain; record the outcome.
create or replace function pg_temp.try_submit(p_team text, p_key text, p_pages int default 6, p_reachable boolean default true)
returns void language plpgsql as $$
declare
  v_team uuid := pg_temp.nl_team_id(p_team);
  v_user uuid := (select user_id from public.nl_team_members where team_id = v_team and member_role = 'captain');
  v_sql text;
begin
  v_sql := case when p_key = 'cp3' then format(
      'select public.nl_submit_checkpoint(%L, %L, null, null, null, %L, %L, %L, %L, null, null)',
      v_user, p_key, 'https://' || lower(p_team) || '.example.com',
      jsonb_build_object('allowed', true, 'reachable', p_reachable), 'Claude', repeat('word ', 120))
    else format('select public.nl_submit_checkpoint(%L, %L, %L, %s, 1000, null, null, null, null, null, null)',
      v_user, p_key, v_team || '/' || p_key || '/' || gen_random_uuid() || '.pdf', p_pages) end;
  perform set_config('role', 'service_role', true);
  insert into attempts values (p_team, p_key, pg_temp.nl_err(v_sql));
  perform set_config('role', 'postgres', true);
end $$;

-- ---------------------------------------------------------------- the day
-- CP1: everyone; teams 5 and 9 submit three times; team 9 tries a fourth.
select pg_temp.open_only('cp1');
select pg_temp.try_submit('T' || lpad(i::text, 2, '0'), 'cp1') from generate_series(1, 27) i;
select pg_temp.try_submit('T05', 'cp1'), pg_temp.try_submit('T09', 'cp1'), pg_temp.try_submit('T09', 'cp1'), pg_temp.try_submit('T09', 'cp1');
select pg_temp.close_now('cp1');
select pg_temp.try_submit('T12', 'cp1');                       -- late
-- CP2: teams 3 and 20 skip; team 7 sends a 4-page deck first (invalid).
select pg_temp.open_only('cp2');
select pg_temp.try_submit('T07', 'cp2', 4);
select pg_temp.try_submit('T' || lpad(i::text, 2, '0'), 'cp2') from generate_series(1, 27) i where i not in (3, 20);
select pg_temp.close_now('cp2');
-- CP3: every third team's demo is unreachable; team 11 resubmits reachable.
select pg_temp.open_only('cp3');
select pg_temp.try_submit('T' || lpad(i::text, 2, '0'), 'cp3', 6, i % 3 <> 0) from generate_series(1, 27) i;
select pg_temp.try_submit('T12', 'cp3', 6, true);
select pg_temp.close_now('cp3');
select public.nl_assign_due();

-- Judges score everything they were given (whole points within the rubric).
do $$
declare
  r record;
  v_points jsonb;
begin
  for r in
    select s.id, s.checkpoint_key, p.judge_id
    from public.nl_submissions s
    join public.nl_judge_assignments a on a.submission_id = s.id
    join public.nl_judge_panels p on p.panel_no = a.panel_no
  loop
    select jsonb_object_agg(c.id::text, floor(random() * (c.max_points + 1))::int) into v_points
    from public.nl_rubric_criteria c where c.checkpoint_key = r.checkpoint_key;
    perform set_config('request.jwt.claims', json_build_object('sub', r.judge_id, 'role', 'authenticated')::text, true);
    perform set_config('role', 'authenticated', true);
    perform public.nl_save_score(r.id, v_points);
    perform set_config('role', 'postgres', true);
  end loop;
end $$;
select pg_temp.nl_as(pg_temp.admin());
select public.nl_admin_close_judging(k::public.nl_checkpoint_key) from unnest(array['cp1', 'cp2', 'cp3']) k;
select pg_temp.nl_as_postgres();

-- ---------------------------------------------------------------- checks
select is((select string_agg(outcome, ',' order by outcome) from (select distinct outcome from attempts where outcome <> 'ok') x),
  'NL_CHECKPOINT_CLOSED:cp1,NL_SUBMISSION_LIMIT,NL_TOO_FEW_PAGES:file',
  '[R6.score.simulation] late, fourth and invalid attempts were refused for the right reason');
select is((select count(*)::int from (select submission_id from public.nl_submission_versions group by 1 having count(*) > 3) x), 0,
  '[R6.score.simulation] no team has more than three submissions per checkpoint');
select is((select count(*)::int from public.nl_submissions s left join public.nl_judge_assignments a on a.submission_id = s.id
           left join public.nl_judge_panels p on p.panel_no = a.panel_no where p.judge_id is null), 0,
  '[R6.score.simulation] every submission has one judge');
select is((select count(*)::int from (
  select s.checkpoint_key, max(c) - min(c) as spread,
    bool_and(c >= coalesce(next_c, c)) as extras_low
  from (select s.checkpoint_key, a.panel_no, count(*) c,
          lead(count(*)) over (partition by s.checkpoint_key order by a.panel_no) as next_c
        from public.nl_judge_assignments a join public.nl_submissions s on s.id = a.submission_id
        group by 1, 2) s
  group by 1) x where spread > 1 or not extras_low), 0,
  '[R6.score.simulation] panel loads differ by at most one, with the extra teams on the lowest panels');
select is((select count(*)::int from (
  select s.team_id from public.nl_judge_assignments a join public.nl_submissions s on s.id = a.submission_id
  group by s.team_id having count(*) = 3 and count(distinct a.panel_no) < 3) x), 0,
  '[R6.score.simulation] no team that submitted every checkpoint has the same judge twice');
select is((select count(*)::int from public.nl_submissions where checkpoint_key = 'cp2'), 25,
  '[R6.score.simulation] teams that skipped a checkpoint have no submission for it');
select is((select count(*)::int from public.nl_scores), (select count(*)::int from public.nl_submissions),
  '[R6.score.simulation] every submission was scored');

-- Independent ranking: Speed Points from places among eligible last
-- versions, judge totals straight from nl_scores, then the D22 order.
create temp table expected as
with cur as (
  select s.team_id, s.checkpoint_key, v.submitted_at, v.seq, v.speed_eligible
  from public.nl_submissions s join public.nl_submission_versions v on v.id = s.current_version_id
),
places as (
  select a.team_id, a.checkpoint_key,
    (select count(*) from cur b where b.checkpoint_key = a.checkpoint_key and b.speed_eligible
       and (b.submitted_at < a.submitted_at or (b.submitted_at = a.submitted_at and b.seq < a.seq))) + 1 as place
  from cur a where a.speed_eligible
),
speed as (
  select team_id, sum(case when place <= 5 then 6 - place else 0 end) as pts from places group by 1
),
judge as (
  select s.team_id,
    sum(sc.total) as total,
    coalesce(sum(sc.total) filter (where s.checkpoint_key = 'cp3'), 0) as cp3,
    max(v.submitted_at) filter (where s.checkpoint_key = 'cp3') as cp3_at
  from public.nl_submissions s join public.nl_scores sc on sc.submission_id = s.id
  join public.nl_submission_versions v on v.id = s.current_version_id
  group by 1
),
teams as (
  select t.id, t.name, coalesce(j.total, 0) + coalesce(sp.pts, 0) as total,
    coalesce(j.cp3, 0) as cp3, coalesce(sp.pts, 0) as pts, j.cp3_at
  from public.nl_teams t left join judge j on j.team_id = t.id left join speed sp on sp.team_id = t.id
  where t.status = 'registered'
)
select a.name, 1 + (select count(*) from teams b where
    b.total > a.total
    or (b.total = a.total and b.cp3 > a.cp3)
    or (b.total = a.total and b.cp3 = a.cp3 and b.pts > a.pts)
    or (b.total = a.total and b.cp3 = a.cp3 and b.pts = a.pts and b.cp3_at < a.cp3_at)
    or (b.total = a.total and b.cp3 = a.cp3 and b.pts = a.pts and b.cp3_at is not null and a.cp3_at is null)) as rank,
  a.total
from teams a;
select is((select count(*)::int from expected e join public.nl_v_leaderboard l on l.team_name = e.name
           where l.rank <> e.rank or l.total <> e.total), 0,
  '[R6.score.simulation] the final ranking equals the independently computed ranking');
select is((select count(*)::int from public.nl_v_leaderboard), 27, '[R6.score.simulation] all 27 teams are ranked');
select pg_temp.nl_as(pg_temp.admin());
select is((select count(*)::int from public.nl_admin_judging_overview() where judge_total is null), 0,
  '[R6.score.simulation] admins see every submission scored after judging closed');

select * from finish();
rollback;
