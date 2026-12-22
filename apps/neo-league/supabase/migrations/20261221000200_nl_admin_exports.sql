-- NEO League admin dashboard and alerts (R8.admin.*), no-shows, CSV exports
-- and automatic snapshots (R8.export.*). Exports are built here from the
-- same tables and views as the app; the server turns them into CSV.

-- ---------------------------------------------------------------- no-show

alter table public.nl_teams
  add column no_show_at timestamptz,
  add column no_show_by uuid,
  add column no_show_reason text;

-- R8.admin.no-show (D31): after the day, a registered team that never checked in.
create function public.nl_admin_mark_no_show(p_team_id uuid, p_reason text)
returns public.nl_teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_team public.nl_teams;
begin
  select * into v_team from public.nl_teams where id = p_team_id for update;
  if v_team.id is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if now() <= (select checkin_closes_at from public.nl_event_settings where id = 1)
     or v_team.status <> 'registered'
     or exists (select 1 from public.nl_checkins c where c.team_id = p_team_id and c.undone_at is null)
     or exists (select 1 from public.nl_submissions s where s.team_id = p_team_id and s.current_version_id is not null) then
    perform public.nl_raise('NL_NOT_NO_SHOW');
  end if;
  update public.nl_teams set status = 'no_show', no_show_at = now(), no_show_by = v_admin,
    no_show_reason = v_reason, updated_at = now()
  where id = p_team_id returning * into v_team;
  perform public.nl_audit('team.no_show', 'nl_teams', p_team_id::text,
    jsonb_build_object('status', 'registered'), jsonb_build_object('status', 'no_show'), v_reason);
  return v_team;
end;
$$;

-- D31: marking a no-show changes nothing on the board (the team stays
-- ranked with its 0 points), so it is safe after the Final Lock.
create or replace view public.nl_v_checkpoint_results with (security_invoker = true) as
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
where t.status::text in ('registered', 'no_show');

-- After the Lock, the only status change on a ranked team is registered →
-- no_show (D31); a no-show cannot then be disqualified or reinstated.
create or replace function public.nl_refuse_status_when_locked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.nl_is_final_locked()
     and (old.status::text in ('registered', 'no_show') or new.status::text in ('registered', 'no_show'))
     and not (old.status::text = 'registered' and new.status::text = 'no_show') then
    perform public.nl_raise('NL_FINAL_LOCKED');
  end if;
  return new;
end;
$$;

-- A no-show keeps its team number, so later teams are not renumbered.
create or replace function public.nl_team_numbers()
returns table (team_id uuid, team_no int)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, (row_number() over (order by t.registered_at, t.created_at, t.id))::int
  from public.nl_teams t
  where t.status::text in ('registered', 'disqualified', 'withdrawn', 'no_show')
    and t.registered_at is not null;
$$;

-- An alert about panels clears as soon as a judge is put on the panel.
create trigger nl_tick_panels after insert or update or delete on public.nl_judge_panels
  for each statement execute function public.nl_tick_trigger('admin');

-- ---------------------------------------------------------------- dashboard

-- R8.admin.dashboard + R8.admin.capacity-alerts (D33).
create function public.nl_admin_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_registered int := (select count(*) from public.nl_teams where status = 'registered');
  v_alerts jsonb := '[]'::jsonb;
  v_r record;
begin
  if v_registered >= 40 then
    v_alerts := v_alerts || jsonb_build_object('kind', 'full', 'text', 'Registration is full: 40 teams are registered.');
  elsif v_registered >= 35 then
    v_alerts := v_alerts || jsonb_build_object('kind', 'rooms',
      'text', format('%s teams are registered: update catering and rooms.', v_registered));
  end if;
  for v_r in
    select s.checkpoint_key, a.panel_no, count(*) as n
    from public.nl_judge_assignments a join public.nl_submissions s on s.id = a.submission_id
    where s.current_version_id is not null
    group by 1, 2 having count(*) > 8
    order by 1, 2
  loop
    v_alerts := v_alerts || jsonb_build_object('kind', 'judge_load',
      'text', format('Panel %s has %s %s submissions to score (more than 8).', v_r.panel_no, v_r.n, upper(v_r.checkpoint_key::text)));
  end loop;
  for v_r in
    select s.checkpoint_key, count(*) as n
    from public.nl_submissions s
    join public.nl_checkpoints c on c.key = s.checkpoint_key
    left join public.nl_judge_assignments a on a.submission_id = s.id
    left join public.nl_judge_panels p on p.panel_no = a.panel_no
    where now() >= c.closes_at and s.current_version_id is not null and p.judge_id is null
    group by 1 order by 1
  loop
    v_alerts := v_alerts || jsonb_build_object('kind', 'unassigned',
      'text', format('%s: %s submissions have no judge. Put a judge on every panel.', upper(v_r.checkpoint_key::text), v_r.n));
  end loop;

  return jsonb_build_object(
    'teams_by_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
                        from (select status::text, count(*) n from public.nl_teams group by 1) x),
    'withdrawn_7_days', (select count(*) from public.nl_teams where withdrawn_at > now() - interval '7 days'),
    'checked_in_teams', (select count(distinct team_id) from public.nl_checkins where undone_at is null),
    'checked_in_people', (select count(*) from public.nl_checkins where undone_at is null),
    'submissions', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (
        select c.key::text k, count(s.id) n from public.nl_checkpoints c
        left join public.nl_submissions s on s.checkpoint_key = c.key and s.current_version_id is not null
        group by 1) x),
    'judging', (select coalesce(jsonb_agg(jsonb_build_object(
        'panel_no', p.panel_no, 'judge', lower(u.email),
        'assigned', (select count(*) from public.nl_judge_assignments a where a.panel_no = p.panel_no),
        'scored', (select count(*) from public.nl_judge_assignments a join public.nl_scores sc on sc.submission_id = a.submission_id
                   where a.panel_no = p.panel_no)) order by p.panel_no), '[]'::jsonb)
        from public.nl_judge_panels p left join auth.users u on u.id = p.judge_id),
    'alerts', v_alerts
  );
end;
$$;

-- ---------------------------------------------------------------- exports

create function public.nl_vn_time(p_at timestamptz)
returns text
language sql
immutable
set search_path = ''
as $$
  select to_char(p_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS');
$$;

-- R8.export.csv (D32): one export as {columns: [...], rows: [[...], ...]};
-- internal (no access check), used by the admin RPC and the snapshots.
create function public.nl_export_data(p_kind text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cols text[];
  v_rows jsonb;
begin
  case p_kind
  when 'registrations' then
    v_cols := array['Full name', 'Email', 'University', 'Student ID', 'Background', 'Team', 'Team status', 'Role', 'Profile created'];
    select coalesce(jsonb_agg(jsonb_build_array(p.full_name, p.email, p.university, p.student_id, p.background,
        t.name, t.status, m.member_role, public.nl_vn_time(p.created_at)) order by t.name nulls last, p.full_name), '[]')
      into v_rows
    from public.nl_profiles p
    left join public.nl_team_members m on m.user_id = p.user_id
    left join public.nl_teams t on t.id = m.team_id;
  when 'guest_list' then
    v_cols := array['Full name', 'University', 'Student ID', 'Team'];
    select coalesce(jsonb_agg(jsonb_build_array(p.full_name, p.university, p.student_id, t.name)
        order by t.name, p.full_name), '[]')
      into v_rows
    from public.nl_teams t
    join public.nl_team_members m on m.team_id = t.id
    join public.nl_profiles p on p.user_id = m.user_id
    where t.status = 'registered';
  when 'checkins' then
    v_cols := array['Team', 'Team status', 'Full name', 'Student ID', 'Checked in at', 'Checked in by', 'Undone at', 'Undo reason'];
    select coalesce(jsonb_agg(jsonb_build_array(t.name, t.status, p.full_name, p.student_id,
        public.nl_vn_time(c.checked_in_at), lower(u.email), public.nl_vn_time(c.undone_at), c.undo_reason)
        order by t.name, c.checked_in_at), '[]')
      into v_rows
    from public.nl_checkins c
    join public.nl_teams t on t.id = c.team_id
    join public.nl_profiles p on p.user_id = c.user_id
    left join auth.users u on u.id = c.checked_in_by;
  when 'submissions' then
    v_cols := array['Checkpoint', 'Team', 'Version', 'Judged', 'Submitted at', 'Submitted by', 'PDF pages', 'Demo link', 'Demo reachable', 'AI tools', 'Speed eligible'];
    select coalesce(jsonb_agg(jsonb_build_array(upper(s.checkpoint_key::text), t.name, v.version_no,
        v.id = s.current_version_id, public.nl_vn_time(v.submitted_at), p.full_name, v.file_pages, v.demo_url,
        v.url_check ->> 'reachable', v.ai_tools, v.speed_eligible)
        order by s.checkpoint_key, t.name, v.version_no), '[]')
      into v_rows
    from public.nl_submission_versions v
    join public.nl_submissions s on s.id = v.submission_id
    join public.nl_teams t on t.id = s.team_id
    join public.nl_profiles p on p.user_id = v.submitted_by;
  when 'judge_scores' then
    v_cols := array['Checkpoint', 'Team', 'Panel', 'Judge', 'Criterion', 'Points', 'Max', 'Judge total', 'Override', 'Not genuine', 'Scored at'];
    select coalesce(jsonb_agg(jsonb_build_array(upper(s.checkpoint_key::text), t.name, a.panel_no, lower(u.email),
        r.label, (sc.points ->> r.id::text)::int, r.max_points, sc.total, o.total, sc.not_genuine,
        public.nl_vn_time(sc.updated_at))
        order by s.checkpoint_key, t.name, r.position), '[]')
      into v_rows
    from public.nl_scores sc
    join public.nl_submissions s on s.id = sc.submission_id
    join public.nl_teams t on t.id = s.team_id
    join public.nl_rubric_criteria r on r.checkpoint_key = s.checkpoint_key
    left join public.nl_judge_assignments a on a.submission_id = s.id
    left join auth.users u on u.id = sc.judge_id
    left join public.nl_score_overrides o on o.submission_id = s.id;
  when 'leaderboard' then
    v_cols := array['Rank', 'Team', 'CP1', 'CP2', 'CP3', 'Speed CP1', 'Speed CP2', 'Speed CP3', 'Total'];
    select coalesce(jsonb_agg(jsonb_build_array(l.rank, l.team_name, l.cp1, l.cp2, l.cp3,
        l.speed_cp1, l.speed_cp2, l.speed_cp3, l.total) order by l.rank, l.team_name), '[]')
      into v_rows
    from public.nl_v_leaderboard l;
  else
    perform public.nl_raise('NL_INVALID_FIELD', 'kind');
  end case;
  return jsonb_build_object('columns', to_jsonb(v_cols), 'rows', v_rows);
end;
$$;

create function public.nl_admin_export(p_kind text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_data jsonb := public.nl_export_data(p_kind);
begin
  perform public.nl_audit('export.download', 'exports', p_kind, null,
    jsonb_build_object('rows', jsonb_array_length(v_data -> 'rows')), null);
  return v_data;
end;
$$;

-- ---------------------------------------------------------------- snapshots

create table public.nl_export_snapshots (
  id bigint generated always as identity primary key,
  label text not null unique,
  -- what the snapshot is of ('cp1-closed', 'final-lock') and the moment it
  -- marks (the checkpoint's close, the Lock); a new moment gets a new one
  base text not null,
  source_at timestamptz not null,
  taken_at timestamptz not null default now(),
  data jsonb not null
);

-- Built only for a new moment, so the job costs nothing once taken. A
-- reopened checkpoint or re-set Lock is saved again as '<base>-2', '-3'…
create function public.nl_take_snapshot(p_base text, p_source_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  if exists (select 1 from public.nl_export_snapshots s
             where s.base = p_base and s.source_at = p_source_at) then
    return;
  end if;
  select count(*) into v_n from public.nl_export_snapshots s where s.base = p_base;
  insert into public.nl_export_snapshots (label, base, source_at, data)
  select p_base || case when v_n = 0 then '' else '-' || (v_n + 1) end, p_base, p_source_at,
    jsonb_object_agg(k, public.nl_export_data(k))
  from unnest(array['registrations', 'guest_list', 'checkins', 'submissions', 'judge_scores', 'leaderboard']) k
  on conflict (label) do nothing;
end;
$$;

-- R8.export.snapshots: after each checkpoint closes and at the Final Lock
-- (pg_cron every minute), on Hackathon Day.
create function public.nl_snapshot_tick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cp public.nl_checkpoints;
  v_s public.nl_event_settings;
begin
  select * into v_s from public.nl_event_settings where id = 1;
  if now() < v_s.checkin_opens_at or now() > v_s.checkin_closes_at + interval '1 day' then
    return;
  end if;
  for v_cp in select * from public.nl_checkpoints where closes_at <= now()
                and closes_at >= v_s.checkin_opens_at order by key loop
    perform public.nl_take_snapshot(v_cp.key::text || '-closed', v_cp.closes_at);
  end loop;
  if v_s.final_locked_at is not null then
    perform public.nl_take_snapshot('final-lock', v_s.final_locked_at);
  end if;
end;
$$;

create function public.nl_admin_snapshots()
returns table (id bigint, label text, taken_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
begin
  return query select s.id, s.label, s.taken_at from public.nl_export_snapshots s order by s.taken_at desc;
end;
$$;

create function public.nl_admin_snapshot_export(p_id bigint, p_kind text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_data jsonb;
begin
  select s.data -> p_kind into v_data from public.nl_export_snapshots s where s.id = p_id;
  if v_data is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  perform public.nl_audit('export.snapshot_download', 'nl_export_snapshots', p_id::text, null,
    jsonb_build_object('kind', p_kind), null);
  return v_data;
end;
$$;

-- ---------------------------------------------------------------- RLS

alter table public.nl_export_snapshots enable row level security;
revoke all on public.nl_export_snapshots from anon, authenticated;

grant execute on function
  public.nl_admin_mark_no_show(uuid, text),
  public.nl_admin_dashboard(),
  public.nl_admin_export(text),
  public.nl_admin_snapshots(),
  public.nl_admin_snapshot_export(bigint, text)
  to authenticated;

select cron.schedule('nl-export-snapshots', '* * * * *', 'select public.nl_snapshot_tick()');
