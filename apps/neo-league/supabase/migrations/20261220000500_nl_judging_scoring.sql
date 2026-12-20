-- NEO League judging, scoring and the basic leaderboard (R5.judge.*,
-- R6.score.*, R7.board.*). Five fixed one-judge panels (D19, owner
-- 2026-12-20); a checkpoint's teams are split evenly when it closes. Scores
-- are views, never stored totals; admins and the hallway display read them
-- through SECURITY DEFINER functions that check who is asking.

-- ---------------------------------------------------------------- tables

-- D18: "the earlier database insert wins" needs an insert order.
alter table public.nl_submission_versions
  add column seq bigint generated always as identity;

create table public.nl_judge_panels (
  panel_no int primary key check (panel_no between 1 and 5),
  judge_id uuid unique references auth.users (id),
  updated_at timestamptz not null default now()
);

insert into public.nl_judge_panels (panel_no) select generate_series(1, 5);

create table public.nl_judge_assignments (
  submission_id uuid primary key references public.nl_submissions (id) on delete cascade,
  panel_no int not null references public.nl_judge_panels (panel_no),
  assigned_at timestamptz not null default now()
);

create table public.nl_scores (
  submission_id uuid primary key references public.nl_submissions (id) on delete cascade,
  judge_id uuid not null references auth.users (id),
  points jsonb not null,
  total int not null check (total >= 0),
  not_genuine boolean not null default false,
  not_genuine_note text check (char_length(not_genuine_note) <= 500),
  scored_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.nl_score_overrides (
  submission_id uuid primary key references public.nl_submissions (id) on delete cascade,
  total numeric(4, 1) not null check (total >= 0),
  reason text not null,
  by_admin uuid not null,
  at timestamptz not null default now()
);

-- R7.board.display: the hallway screen's secret, kept apart from the
-- settings row (which everyone may read).
create table public.nl_display_tokens (
  id int primary key default 1 check (id = 1),
  token text not null default encode(extensions.gen_random_bytes(24), 'hex'),
  rotated_at timestamptz not null default now()
);

insert into public.nl_display_tokens (id) values (1);

-- ---------------------------------------------------------------- helpers

-- Team numbers: registered teams in registration order (R5.judge.assign).
create function public.nl_team_numbers()
returns table (team_id uuid, team_no int)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, (row_number() over (order by t.registered_at, t.created_at, t.id))::int
  from public.nl_teams t
  where t.status in ('registered', 'disqualified', 'withdrawn')
    and t.registered_at is not null;
$$;

-- Rubric is read-only once a judge has scored the checkpoint (replaces the stub).
create or replace function public.nl_checkpoint_has_scores(p_key public.nl_checkpoint_key)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.nl_scores sc
    join public.nl_submissions s on s.id = sc.submission_id
    where s.checkpoint_key = p_key
  );
$$;

create function public.nl_is_judge(p_user uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return exists (select 1 from public.nl_staff s where s.user_id = p_user and s.role::text = 'judge');
end;
$$;

-- The judge of a submission's panel, once its checkpoint has closed (and
-- only while that person still has the judge role).
create function public.nl_submission_judge(p_submission uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.judge_id
  from public.nl_judge_assignments a
  join public.nl_judge_panels p on p.panel_no = a.panel_no
  join public.nl_submissions s on s.id = a.submission_id
  join public.nl_checkpoints c on c.key = s.checkpoint_key
  where a.submission_id = p_submission and clock_timestamp() >= c.closes_at
    and public.nl_is_judge(p.judge_id);
$$;

-- R4.submit.files-private + R5.judge.viewer: the assigned judge may open the
-- team's files for that checkpoint once it has closed.
create or replace function public.nl_can_read_submission_file(p_path text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p_user uuid := auth.uid();
  v_team uuid;
  v_key text := split_part(p_path, '/', 2);
begin
  if p_user is null then
    return false;
  end if;
  if public.nl_is_admin(p_user) then
    return true;
  end if;
  begin
    v_team := split_part(p_path, '/', 1)::uuid;
  exception when invalid_text_representation then
    return false;
  end;
  if public.nl_team_id_of(p_user) = v_team then
    return true;
  end if;
  -- The judge sees only the files of the team's last submission.
  return exists (
    select 1 from public.nl_submissions s
    join public.nl_submission_versions v on v.id = s.current_version_id
    where s.team_id = v_team and s.checkpoint_key::text = v_key
      and p_path in (v.file_path, v.flow_path)
      and public.nl_submission_judge(s.id) = p_user
  );
end;
$$;

-- ---------------------------------------------------------------- assignment

-- R5.judge.assign: split the teams that submitted a closed checkpoint into
-- five consecutive groups in team-number order (extra teams on the lowest
-- panels), starting one group further on for each later checkpoint, then
-- swap where needed so no team meets a judge it already had. Idempotent;
-- submissions that arrive after a reopened checkpoint go to the least
-- loaded panel.
create function public.nl_assign_checkpoint(p_key public.nl_checkpoint_key)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cp public.nl_checkpoints;
  v_subs uuid[];
  v_teams uuid[];
  v_panels int[];
  v_n int;
  v_k int := case p_key when 'cp1' then 0 when 'cp2' then 1 else 2 end;
  v_base int;
  v_extra int;
  v_start int;
  v_pos int;
  v_p int;
  v_bound int;
  v_tmp int;
  v_done int := 0;
  v_sub uuid;
begin
  select * into v_cp from public.nl_checkpoints where key = p_key for update;
  if v_cp.key is null or clock_timestamp() < v_cp.closes_at then
    return 0;
  end if;

  if exists (select 1 from public.nl_judge_assignments a join public.nl_submissions s on s.id = a.submission_id
             where s.checkpoint_key = p_key) then
    for v_sub in
      select s.id from public.nl_submissions s
      left join public.nl_judge_assignments a on a.submission_id = s.id
      where s.checkpoint_key = p_key and a.submission_id is null
    loop
      -- Least loaded panel, preferring one the team has not met before.
      insert into public.nl_judge_assignments (submission_id, panel_no)
      select v_sub, p.panel_no from public.nl_judge_panels p
      order by exists (
          select 1 from public.nl_judge_assignments a2 join public.nl_submissions s2 on s2.id = a2.submission_id
          where s2.team_id = (select team_id from public.nl_submissions where id = v_sub)
            and s2.checkpoint_key <> p_key and a2.panel_no = p.panel_no),
        (select count(*) from public.nl_judge_assignments a join public.nl_submissions s on s.id = a.submission_id
         where s.checkpoint_key = p_key and a.panel_no = p.panel_no), p.panel_no
      limit 1;
      v_done := v_done + 1;
    end loop;
    return v_done;
  end if;

  select array_agg(s.id order by n.team_no), array_agg(s.team_id order by n.team_no)
    into v_subs, v_teams
  from public.nl_submissions s
  join public.nl_team_numbers() n on n.team_id = s.team_id
  where s.checkpoint_key = p_key and s.current_version_id is not null;
  v_n := coalesce(array_length(v_subs, 1), 0);
  if v_n = 0 then
    return 0;
  end if;

  v_base := v_n / 5;
  v_extra := v_n % 5;
  v_start := (v_k * (v_base + case when v_extra > 0 then 1 else 0 end)) % v_n;
  v_panels := array_fill(0, array[v_n]);
  for i in 1..v_n loop
    -- position of team i in the list that starts v_start teams further on
    v_pos := ((i - 1 - v_start) % v_n + v_n) % v_n;
    v_bound := 0;
    for p in 1..5 loop
      v_bound := v_bound + v_base + case when p <= v_extra then 1 else 0 end;
      if v_pos < v_bound then
        v_panels[i] := p;
        exit;
      end if;
    end loop;
  end loop;

  -- Repair: a team that would meet a judge (panel) it already had swaps with
  -- a team on another panel when neither then repeats; loads stay the same.
  for i in 1..v_n loop
    if exists (select 1 from public.nl_judge_assignments a join public.nl_submissions s on s.id = a.submission_id
               where s.team_id = v_teams[i] and s.checkpoint_key <> p_key and a.panel_no = v_panels[i]) then
      for j in 1..v_n loop
        if v_panels[j] <> v_panels[i]
           and not exists (select 1 from public.nl_judge_assignments a join public.nl_submissions s on s.id = a.submission_id
                           where s.team_id = v_teams[i] and s.checkpoint_key <> p_key and a.panel_no = v_panels[j])
           and not exists (select 1 from public.nl_judge_assignments a join public.nl_submissions s on s.id = a.submission_id
                           where s.team_id = v_teams[j] and s.checkpoint_key <> p_key and a.panel_no = v_panels[i]) then
          v_tmp := v_panels[i];
          v_panels[i] := v_panels[j];
          v_panels[j] := v_tmp;
          exit;
        end if;
      end loop;
    end if;
  end loop;

  insert into public.nl_judge_assignments (submission_id, panel_no)
  select v_subs[i], v_panels[i] from generate_series(1, v_n) i;
  perform public.nl_audit('judging.assign', 'nl_checkpoints', p_key::text, null,
    jsonb_build_object('teams', v_n), null);
  return v_n;
end;
$$;

-- Every closed checkpoint gets its split (pg_cron every 5 s, and on demand).
create function public.nl_assign_due()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key public.nl_checkpoint_key;
begin
  for v_key in
    select c.key from public.nl_checkpoints c
    where clock_timestamp() >= c.closes_at
      and exists (
        select 1 from public.nl_submissions s
        left join public.nl_judge_assignments a on a.submission_id = s.id
        where s.checkpoint_key = c.key and a.submission_id is null and s.current_version_id is not null
      )
  loop
    perform public.nl_assign_checkpoint(v_key);
  end loop;
end;
$$;

-- ---------------------------------------------------------------- views

-- R6.score.speed (D18): places among each checkpoint's valid current
-- versions by server time, insert order on a tie. Revoked submissions and
-- disqualified teams keep their place but get 0; points are not passed on.
create view public.nl_v_speed_points with (security_invoker = true) as
with cur as (
  select s.id as submission_id, s.team_id, s.checkpoint_key, v.submitted_at, v.seq,
    v.speed_eligible, s.speed_revoked_at, t.status as team_status
  from public.nl_submissions s
  join public.nl_submission_versions v on v.id = s.current_version_id
  join public.nl_teams t on t.id = s.team_id
),
placed as (
  select cur.*, row_number() over (partition by checkpoint_key order by submitted_at, seq)::int as place
  from cur where speed_eligible
)
select cur.submission_id, cur.team_id, cur.checkpoint_key, cur.submitted_at,
  p.place,
  case
    when p.place is null or p.place > 5 then 0
    when cur.speed_revoked_at is not null or cur.team_status = 'disqualified' then 0
    else 6 - p.place
  end as points,
  cur.speed_revoked_at is not null as revoked
from cur left join placed p on p.submission_id = cur.submission_id;

-- R6.score.judge-score / override: one row per team and checkpoint.
create view public.nl_v_checkpoint_results with (security_invoker = true) as
select t.id as team_id, c.key as checkpoint_key, s.id as submission_id,
  s.id is not null as submitted,
  case
    when s.id is null then 0::numeric
    when o.submission_id is not null then o.total
    else sc.total::numeric
  end as judge_score,
  o.submission_id is not null as adjusted,
  coalesce(sp.points, 0) as speed_points,
  sp.place as speed_place,
  coalesce(sp.revoked, false) as speed_revoked,
  sp.submitted_at
from public.nl_teams t
cross join public.nl_checkpoints c
left join public.nl_submissions s on s.team_id = t.id and s.checkpoint_key = c.key and s.current_version_id is not null
left join public.nl_scores sc on sc.submission_id = s.id
left join public.nl_score_overrides o on o.submission_id = s.id
left join public.nl_v_speed_points sp on sp.submission_id = s.id
where t.status = 'registered';

-- R6.score.total (D22): total, then CP3, then Speed Points, then the
-- earlier CP3 submission; teams equal on all of these share the rank.
create view public.nl_v_leaderboard with (security_invoker = true) as
with per_team as (
  select r.team_id,
    max(r.judge_score) filter (where r.checkpoint_key = 'cp1') as cp1,
    max(r.judge_score) filter (where r.checkpoint_key = 'cp2') as cp2,
    max(r.judge_score) filter (where r.checkpoint_key = 'cp3') as cp3,
    bool_or(r.submitted and r.judge_score is null) as pending,
    max(r.speed_points) filter (where r.checkpoint_key = 'cp1') as speed_cp1,
    max(r.speed_points) filter (where r.checkpoint_key = 'cp2') as speed_cp2,
    max(r.speed_points) filter (where r.checkpoint_key = 'cp3') as speed_cp3,
    max(r.speed_place) filter (where r.checkpoint_key = 'cp1') as place_cp1,
    max(r.speed_place) filter (where r.checkpoint_key = 'cp2') as place_cp2,
    max(r.speed_place) filter (where r.checkpoint_key = 'cp3') as place_cp3,
    bool_or(r.speed_revoked) as any_revoked,
    sum(r.speed_points)::int as speed_total,
    max(r.submitted_at) filter (where r.checkpoint_key = 'cp3') as cp3_at
  from public.nl_v_checkpoint_results r
  group by r.team_id
)
select pt.*, t.name as team_name,
  coalesce(pt.cp1, 0) + coalesce(pt.cp2, 0) + coalesce(pt.cp3, 0) + pt.speed_total as total,
  rank() over (order by
    coalesce(pt.cp1, 0) + coalesce(pt.cp2, 0) + coalesce(pt.cp3, 0) + pt.speed_total desc,
    coalesce(pt.cp3, 0) desc, pt.speed_total desc, pt.cp3_at asc nulls last)::int as rank
from per_team pt join public.nl_teams t on t.id = pt.team_id;

-- ---------------------------------------------------------------- admin RPCs

-- R5.judge.panels: put an invited judge on a panel. Replacing a judge whose
-- scores exist needs p_delete_scores (R5.judge.reassign); old scores are audited.
create function public.nl_admin_set_panel_judge(
  p_panel_no int,
  p_judge_id uuid,
  p_reason text,
  p_delete_scores boolean default false
)
returns public.nl_judge_panels
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_before public.nl_judge_panels;
  v_row public.nl_judge_panels;
  v_old jsonb;
begin
  select * into v_before from public.nl_judge_panels where panel_no = p_panel_no for update;
  if v_before.panel_no is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if p_judge_id is null then
    perform public.nl_raise('NL_PANEL_SIZE', 'judge');
  end if;
  if not public.nl_is_judge(p_judge_id) then
    perform public.nl_raise('NL_NOT_A_JUDGE', 'judge');
  end if;
  if v_before.judge_id is not null and v_before.judge_id <> p_judge_id then
    select jsonb_agg(to_jsonb(sc)) into v_old
    from public.nl_scores sc
    join public.nl_judge_assignments a on a.submission_id = sc.submission_id
    where a.panel_no = p_panel_no and sc.judge_id = v_before.judge_id;
    if v_old is not null and not coalesce(p_delete_scores, false) then
      perform public.nl_raise('NL_SCORES_EXIST');
    end if;
    delete from public.nl_scores sc using public.nl_judge_assignments a
      where a.submission_id = sc.submission_id and a.panel_no = p_panel_no and sc.judge_id = v_before.judge_id;
  end if;
  begin
    update public.nl_judge_panels set judge_id = p_judge_id, updated_at = now()
      where panel_no = p_panel_no returning * into v_row;
  exception when unique_violation then
    perform public.nl_raise('NL_JUDGE_IN_PANEL', 'judge');
  end;
  perform public.nl_audit('panel.set_judge', 'nl_judge_panels', p_panel_no::text,
    jsonb_build_object('judge_id', v_before.judge_id, 'deleted_scores', v_old),
    jsonb_build_object('judge_id', p_judge_id), v_reason);
  return v_row;
end;
$$;

-- R5.judge.reassign: move one submission to another panel.
create function public.nl_admin_move_submission(
  p_submission_id uuid,
  p_panel_no int,
  p_reason text,
  p_delete_score boolean default false
)
returns public.nl_judge_assignments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_before public.nl_judge_assignments;
  v_row public.nl_judge_assignments;
  v_old public.nl_scores;
begin
  select * into v_before from public.nl_judge_assignments where submission_id = p_submission_id for update;
  if v_before.submission_id is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if not exists (select 1 from public.nl_judge_panels where panel_no = p_panel_no) then
    perform public.nl_raise('NL_INVALID_FIELD', 'panel');
  end if;
  select * into v_old from public.nl_scores where submission_id = p_submission_id for update;
  if v_old.submission_id is not null then
    if not coalesce(p_delete_score, false) then
      perform public.nl_raise('NL_SCORES_EXIST');
    end if;
    delete from public.nl_scores where submission_id = p_submission_id;
  end if;
  update public.nl_judge_assignments set panel_no = p_panel_no, assigned_at = now()
    where submission_id = p_submission_id returning * into v_row;
  perform public.nl_audit('assignment.move', 'nl_judge_assignments', p_submission_id::text,
    jsonb_build_object('panel_no', v_before.panel_no, 'deleted_score', to_jsonb(v_old)),
    jsonb_build_object('panel_no', p_panel_no), v_reason);
  return v_row;
end;
$$;

-- R6.score.revoke
create function public.nl_admin_set_speed_revoked(p_submission_id uuid, p_revoked boolean, p_reason text)
returns public.nl_submissions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_row public.nl_submissions;
begin
  select * into v_row from public.nl_submissions where id = p_submission_id for update;
  if v_row.id is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  update public.nl_submissions set
    speed_revoked_at = case when p_revoked then now() end,
    speed_revoked_by = case when p_revoked then v_admin end,
    speed_revoke_reason = case when p_revoked then v_reason end
  where id = p_submission_id returning * into v_row;
  perform public.nl_audit(case when p_revoked then 'speed.revoke' else 'speed.restore' end,
    'nl_submissions', p_submission_id::text, null, null, v_reason);
  return v_row;
end;
$$;

-- R6.score.override: replaces the judge's score everywhere; judges' own
-- scores stay. p_total null removes the override.
create function public.nl_admin_override_score(p_submission_id uuid, p_total numeric, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_max int;
  v_before numeric;
  v_judge numeric;
begin
  select c.max_score into v_max from public.nl_submissions s
    join public.nl_checkpoints c on c.key = s.checkpoint_key where s.id = p_submission_id;
  if v_max is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if p_total is not null and (p_total < 0 or p_total > v_max or p_total * 10 <> trunc(p_total * 10)) then
    perform public.nl_raise('NL_INVALID_FIELD', 'total');
  end if;
  select total into v_before from public.nl_score_overrides where submission_id = p_submission_id for update;
  select total into v_judge from public.nl_scores where submission_id = p_submission_id;
  if p_total is null then
    delete from public.nl_score_overrides where submission_id = p_submission_id;
  else
    insert into public.nl_score_overrides (submission_id, total, reason, by_admin)
      values (p_submission_id, p_total, v_reason, v_admin)
      on conflict (submission_id) do update
        set total = excluded.total, reason = excluded.reason, by_admin = excluded.by_admin, at = now();
  end if;
  perform public.nl_audit('score.override', 'nl_submissions', p_submission_id::text,
    jsonb_build_object('total', coalesce(v_before, v_judge)), jsonb_build_object('total', p_total), v_reason);
end;
$$;

create function public.nl_admin_rotate_display_token(p_reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  update public.nl_display_tokens set token = v_token, rotated_at = now() where id = 1;
  perform public.nl_audit('display.rotate', 'nl_display_tokens', '1', null, null, v_reason);
  return v_token;
end;
$$;

create function public.nl_admin_display_token()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
begin
  return (select token from public.nl_display_tokens where id = 1);
end;
$$;

-- Admin judging overview: every submission of closed checkpoints with its
-- panel, judge, score, override, flag and Speed Points.
create function public.nl_admin_judging_overview()
returns table (
  submission_id uuid, checkpoint_key public.nl_checkpoint_key, team_id uuid, team_name text,
  team_no int, panel_no int, judge_email text, judge_total int, override_total numeric,
  not_genuine boolean, not_genuine_note text, speed_points int, speed_place int, speed_revoked boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
begin
  perform public.nl_assign_due();
  return query
    select s.id, s.checkpoint_key, t.id, t.name, n.team_no, a.panel_no, lower(u.email)::text,
      sc.total, o.total, coalesce(sc.not_genuine, false), sc.not_genuine_note,
      coalesce(sp.points, 0), sp.place, s.speed_revoked_at is not null
    from public.nl_submissions s
    join public.nl_teams t on t.id = s.team_id
    left join public.nl_team_numbers() n on n.team_id = t.id
    left join public.nl_judge_assignments a on a.submission_id = s.id
    left join public.nl_judge_panels p on p.panel_no = a.panel_no
    left join auth.users u on u.id = p.judge_id
    left join public.nl_scores sc on sc.submission_id = s.id
    left join public.nl_score_overrides o on o.submission_id = s.id
    left join public.nl_v_speed_points sp on sp.submission_id = s.id
    where s.current_version_id is not null
    order by s.checkpoint_key, a.panel_no nulls first, n.team_no;
end;
$$;

-- R7.board.admin
create function public.nl_admin_leaderboard()
returns setof public.nl_v_leaderboard
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
begin
  return query select * from public.nl_v_leaderboard order by rank, team_name;
end;
$$;

-- ---------------------------------------------------------------- judge RPCs

-- R5.judge.queue: the caller's submissions of closed checkpoints; team
-- name and time only, never member names or emails.
create function public.nl_judge_queue()
returns table (
  submission_id uuid, checkpoint_key public.nl_checkpoint_key, checkpoint_title text,
  team_name text, submitted_at timestamptz, scored boolean, total int,
  judging_closed boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_user();
begin
  if not public.nl_is_judge(v_uid) then
    perform public.nl_raise('NL_NOT_A_JUDGE');
  end if;
  perform public.nl_assign_due();
  return query
    select s.id, s.checkpoint_key, c.title, t.name, v.submitted_at,
      sc.submission_id is not null, sc.total, c.judging_closed_at is not null
    from public.nl_judge_assignments a
    join public.nl_judge_panels p on p.panel_no = a.panel_no
    join public.nl_submissions s on s.id = a.submission_id
    join public.nl_submission_versions v on v.id = s.current_version_id
    join public.nl_checkpoints c on c.key = s.checkpoint_key
    join public.nl_teams t on t.id = s.team_id
    left join public.nl_scores sc on sc.submission_id = s.id
    where p.judge_id = v_uid and clock_timestamp() >= c.closes_at
    order by s.checkpoint_key, t.name;
end;
$$;

-- R5.judge.viewer: the team's last submission, for its judge only.
create function public.nl_judge_submission(p_submission_id uuid)
returns table (
  submission_id uuid, checkpoint_key public.nl_checkpoint_key, checkpoint_title text,
  team_name text, submitted_at timestamptz, version_id uuid, file_pages int,
  has_file boolean, has_flow boolean, demo_url text, url_check jsonb, ai_tools text,
  description text, points jsonb, total int, not_genuine boolean, not_genuine_note text,
  judging_closed boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_user();
begin
  if public.nl_submission_judge(p_submission_id) is distinct from v_uid then
    perform public.nl_raise('NL_NOT_ASSIGNED');
  end if;
  return query
    select s.id, s.checkpoint_key, c.title, t.name, v.submitted_at, v.id, v.file_pages,
      v.file_path is not null, v.flow_path is not null, v.demo_url, v.url_check, v.ai_tools,
      v.description, sc.points, sc.total, coalesce(sc.not_genuine, false), sc.not_genuine_note,
      c.judging_closed_at is not null
    from public.nl_submissions s
    join public.nl_submission_versions v on v.id = s.current_version_id
    join public.nl_checkpoints c on c.key = s.checkpoint_key
    join public.nl_teams t on t.id = s.team_id
    left join public.nl_scores sc on sc.submission_id = s.id
    where s.id = p_submission_id;
end;
$$;

-- The file path of a judge's submission (for a signed link made by the app).
create function public.nl_judge_file_path(p_submission_id uuid, p_which text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_user();
begin
  if public.nl_submission_judge(p_submission_id) is distinct from v_uid then
    perform public.nl_raise('NL_NOT_ASSIGNED');
  end if;
  return (
    select case when p_which = 'flow' then v.flow_path else v.file_path end
    from public.nl_submissions s join public.nl_submission_versions v on v.id = s.current_version_id
    where s.id = p_submission_id
  );
end;
$$;

-- R5.judge.score + R5.judge.flag: whole points 0..max for every
-- sub-criterion (D23); editable until judging closes (D21).
create function public.nl_save_score(
  p_submission_id uuid,
  p_points jsonb,
  p_not_genuine boolean default false,
  p_note text default null
)
returns public.nl_scores
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_user();
  v_key public.nl_checkpoint_key;
  v_crit public.nl_rubric_criteria;
  v_val text;
  v_total int := 0;
  v_clean jsonb := '{}'::jsonb;
  v_row public.nl_scores;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  -- Lock the assignment and its panel, so an admin's move or judge change
  -- waits for this save (or this save sees the change and is refused).
  perform 1 from public.nl_judge_assignments a
    join public.nl_judge_panels p on p.panel_no = a.panel_no
    where a.submission_id = p_submission_id
    for no key update of a for share of p;
  if public.nl_submission_judge(p_submission_id) is distinct from v_uid then
    perform public.nl_raise('NL_NOT_ASSIGNED');
  end if;
  select s.checkpoint_key into v_key from public.nl_submissions s where s.id = p_submission_id;
  perform 1 from public.nl_checkpoints c where c.key = v_key for share;
  perform public.nl_require_judging_open(v_key);
  for v_crit in select * from public.nl_rubric_criteria r where r.checkpoint_key = v_key order by r.position loop
    v_val := p_points ->> v_crit.id::text;
    if v_val is null or v_val !~ '^[0-9]{1,2}$' or v_val::int > v_crit.max_points then
      perform public.nl_raise('NL_SCORE_INVALID', v_crit.label);
    end if;
    v_total := v_total + v_val::int;
    v_clean := v_clean || jsonb_build_object(v_crit.id::text, v_val::int);
  end loop;
  if coalesce(p_not_genuine, false) and v_note is null then
    perform public.nl_raise('NL_FIELD_REQUIRED', 'note');
  end if;
  insert into public.nl_scores (submission_id, judge_id, points, total, not_genuine, not_genuine_note)
    values (p_submission_id, v_uid, v_clean, v_total, coalesce(p_not_genuine, false),
      case when coalesce(p_not_genuine, false) then v_note end)
    on conflict (submission_id) do update set
      judge_id = excluded.judge_id, points = excluded.points, total = excluded.total,
      not_genuine = excluded.not_genuine, not_genuine_note = excluded.not_genuine_note,
      updated_at = now()
    returning * into v_row;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------- team and display

-- R7.board.own-scores (D20): the caller's team only; no sub-criteria,
-- flags or judge.
create function public.nl_my_scores()
returns table (
  checkpoint_key public.nl_checkpoint_key, submitted boolean, judge_score numeric,
  speed_points int, speed_place int, speed_revoked boolean, total numeric, rank int,
  ranked_teams int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_team uuid := public.nl_team_id_of(public.nl_require_participant());
begin
  return query
    select r.checkpoint_key, r.submitted, r.judge_score, r.speed_points, r.speed_place,
      r.speed_revoked, l.total, l.rank, (select count(*)::int from public.nl_v_leaderboard)
    from public.nl_v_checkpoint_results r
    join public.nl_v_leaderboard l on l.team_id = r.team_id
    where r.team_id = v_team
    order by r.checkpoint_key;
end;
$$;

-- R7.board.display: the public ranking for the hallway screen, only with
-- the current secret; no personal data.
create function public.nl_display_board(p_token text)
returns table (
  rank int, team_name text, total numeric, speed_cp1 int, speed_cp2 int, speed_cp3 int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_token is null or not exists (select 1 from public.nl_display_tokens d where d.token = p_token) then
    perform public.nl_raise('NL_INVALID_DISPLAY');
  end if;
  return query
    select l.rank, l.team_name, l.total, l.speed_cp1, l.speed_cp2, l.speed_cp3
    from public.nl_v_leaderboard l order by l.rank, l.team_name;
end;
$$;

-- R5.judge.score / D21: if an admin reopens a checkpoint and a team submits
-- again, the score of the earlier version no longer applies: it is removed
-- (audited) so the new last submission is judged.
create function public.nl_clear_stale_score()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.nl_scores;
  v_override public.nl_score_overrides;
begin
  if new.current_version_id is distinct from old.current_version_id then
    delete from public.nl_scores where submission_id = new.id returning * into v_old;
    delete from public.nl_score_overrides where submission_id = new.id returning * into v_override;
    if v_old.submission_id is not null or v_override.submission_id is not null then
      perform public.nl_audit('score.cleared_by_resubmission', 'nl_submissions', new.id::text,
        jsonb_build_object('score', to_jsonb(v_old), 'override', to_jsonb(v_override)), null, null);
    end if;
  end if;
  return new;
end;
$$;

create trigger nl_submissions_clear_stale_score
  after update of current_version_id on public.nl_submissions
  for each row execute function public.nl_clear_stale_score();

-- ---------------------------------------------------------------- RLS

alter table public.nl_judge_panels enable row level security;
alter table public.nl_judge_assignments enable row level security;
alter table public.nl_scores enable row level security;
alter table public.nl_score_overrides enable row level security;
alter table public.nl_display_tokens enable row level security;

create policy nl_judge_panels_read on public.nl_judge_panels
  for select to authenticated using (public.nl_is_admin() or judge_id = auth.uid());
create policy nl_judge_assignments_read on public.nl_judge_assignments
  for select to authenticated using (public.nl_is_admin());
-- A judge reads only their own scores; participants never read this table.
create policy nl_scores_read on public.nl_scores
  for select to authenticated using (public.nl_is_admin() or judge_id = auth.uid());
create policy nl_score_overrides_read on public.nl_score_overrides
  for select to authenticated using (public.nl_is_admin());
-- No policy on nl_display_tokens: only the functions above read it.

revoke all on public.nl_judge_panels, public.nl_judge_assignments, public.nl_scores,
  public.nl_score_overrides, public.nl_display_tokens from anon, authenticated;
grant select on public.nl_judge_panels, public.nl_judge_assignments, public.nl_scores,
  public.nl_score_overrides to authenticated;
revoke all on public.nl_v_speed_points, public.nl_v_checkpoint_results, public.nl_v_leaderboard
  from anon, authenticated;
-- Read only through the SECURITY DEFINER functions above (admins, the
-- team's own scores, the display); not granted to users directly.

grant execute on function
  public.nl_admin_set_panel_judge(int, uuid, text, boolean),
  public.nl_admin_move_submission(uuid, int, text, boolean),
  public.nl_admin_set_speed_revoked(uuid, boolean, text),
  public.nl_admin_override_score(uuid, numeric, text),
  public.nl_admin_rotate_display_token(text),
  public.nl_admin_display_token(),
  public.nl_admin_judging_overview(),
  public.nl_admin_leaderboard(),
  public.nl_judge_queue(),
  public.nl_judge_submission(uuid),
  public.nl_judge_file_path(uuid, text),
  public.nl_save_score(uuid, jsonb, boolean, text),
  public.nl_my_scores()
  to authenticated;
grant execute on function public.nl_display_board(text) to anon, authenticated;

-- ---------------------------------------------------------------- schedule

select cron.schedule('nl-assign-judging', '5 seconds', 'select public.nl_assign_due()');
