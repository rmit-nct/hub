-- NEO League live board (R7.board.freeze, reveal, movement, feed, countdown,
-- realtime) and the Final Lock (R8.control.final-lock).
--
-- Realtime carries no data: pages listen to nl_live_ticks (a topic and a
-- counter) and then reload through the SECURITY DEFINER functions below,
-- which decide what each viewer may see (so the Freeze cannot leak).

-- ---------------------------------------------------------------- settings

alter table public.nl_event_settings
  add column freeze_at timestamptz not null default '2027-04-17 17:30:00+07',
  add column reveal_at timestamptz not null default '2027-04-17 19:40:00+07',
  add column final_locked_at timestamptz;

-- Admins may move the freeze and reveal times with the usual settings RPC.
create or replace function public.nl_admin_update_settings(p_patch jsonb, p_reason text)
returns public.nl_event_settings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_before public.nl_event_settings;
  v_row public.nl_event_settings;
  v_key text;
begin
  select * into v_before from public.nl_event_settings where id = 1 for update;
  for v_key in select jsonb_object_keys(coalesce(p_patch, '{}'::jsonb)) loop
    if v_key in ('id', 'registration_closed_processed_at', 'updated_at', 'updated_by',
                 'final_locked_at') then
      perform public.nl_raise('NL_INVALID_FIELD', v_key);
    end if;
  end loop;
  update public.nl_event_settings s
  set (
    registration_opens_at, registration_closes_at, finder_opens_at, finder_closes_at,
    withdraw_deadline_at, reinstate_until_at, match_draft_at, match_accept_until_at,
    max_teams, commitment_text, consent_version, universities,
    checkin_opens_at, checkin_closes_at, qr_visible_from, freeze_at, reveal_at,
    updated_at, updated_by
  ) = (
    select r.registration_opens_at, r.registration_closes_at, r.finder_opens_at, r.finder_closes_at,
      r.withdraw_deadline_at, r.reinstate_until_at, r.match_draft_at, r.match_accept_until_at,
      r.max_teams, r.commitment_text, r.consent_version, r.universities,
      r.checkin_opens_at, r.checkin_closes_at, r.qr_visible_from, r.freeze_at, r.reveal_at,
      now(), v_admin
    from jsonb_populate_record(v_before, p_patch) r
  )
  where s.id = 1
  returning * into v_row;
  if v_row.checkin_closes_at <= v_row.checkin_opens_at then
    perform public.nl_raise('NL_INVALID_FIELD', 'checkin_closes_at');
  end if;
  if v_row.reveal_at <= v_row.freeze_at then
    perform public.nl_raise('NL_INVALID_FIELD', 'reveal_at');
  end if;
  if (v_row.freeze_at, v_row.reveal_at) is distinct from (v_before.freeze_at, v_before.reveal_at) then
    if v_before.final_locked_at is not null then
      perform public.nl_raise('NL_FINAL_LOCKED');
    end if;
    -- A moved Freeze takes a new snapshot at the new time.
    if v_row.freeze_at is distinct from v_before.freeze_at then
      delete from public.nl_board_snapshots where kind = 'freeze';
    end if;
  end if;
  perform public.nl_audit('settings.update', 'nl_event_settings', '1', to_jsonb(v_before), to_jsonb(v_row), v_reason);
  return v_row;
end;
$$;

-- ---------------------------------------------------------------- tables

-- R7.board.realtime: one row per change, holding only the topic. Inserts
-- never wait on each other, so many submissions at a deadline are not
-- serialised; old rows are cleaned up every minute.
create table public.nl_live_ticks (
  id bigint generated always as identity primary key,
  topic text not null check (topic in ('board', 'queue', 'admin')),
  at timestamptz not null default now()
);

-- R7.board.freeze: the ranking as it was at the freeze time.
create table public.nl_board_snapshots (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('freeze')),
  taken_at timestamptz not null default now(),
  rows jsonb not null
);
create unique index nl_board_snapshots_one_freeze on public.nl_board_snapshots (kind) where kind = 'freeze';

-- R7.board.reveal: how far the Reveal has gone (step 0 = not started).
create table public.nl_reveal_state (
  id int primary key default 1 check (id = 1),
  step int not null default 0 check (step >= 0),
  started_at timestamptz,
  finished_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.nl_reveal_state (id) values (1);

-- R7.board.movement: last known rank per team and when it changed.
create table public.nl_board_ranks (
  team_id uuid primary key references public.nl_teams (id) on delete cascade,
  rank int not null,
  prev_rank int,
  first_seen_at timestamptz not null default now(),
  changed_at timestamptz not null default now()
);

-- R7.board.feed: things that happened, without personal data or scores.
create table public.nl_board_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default clock_timestamp(),
  kind text not null check (kind in ('submitted', 'scored', 'speed_revoked', 'speed_restored')),
  checkpoint_key public.nl_checkpoint_key,
  team_name text not null
);
create index nl_board_events_at on public.nl_board_events (at desc);

-- ---------------------------------------------------------------- live ticks

create function public.nl_tick(p_topic text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.nl_live_ticks (topic) values (p_topic);
$$;

create function public.nl_tick_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_topic text;
begin
  foreach v_topic in array tg_argv loop
    perform public.nl_tick(v_topic);
  end loop;
  return null;
end;
$$;

create trigger nl_tick_versions after insert on public.nl_submission_versions
  for each statement execute function public.nl_tick_trigger('board', 'admin');
create trigger nl_tick_submissions after update on public.nl_submissions
  for each statement execute function public.nl_tick_trigger('board', 'admin');
create trigger nl_tick_scores after insert or update or delete on public.nl_scores
  for each statement execute function public.nl_tick_trigger('board', 'queue', 'admin');
create trigger nl_tick_overrides after insert or update or delete on public.nl_score_overrides
  for each statement execute function public.nl_tick_trigger('board', 'admin');
create trigger nl_tick_assignments after insert or update or delete on public.nl_judge_assignments
  for each statement execute function public.nl_tick_trigger('queue', 'admin');
create trigger nl_tick_checkpoints after update on public.nl_checkpoints
  for each statement execute function public.nl_tick_trigger('board', 'queue', 'admin');
create trigger nl_tick_reveal after update on public.nl_reveal_state
  for each statement execute function public.nl_tick_trigger('board');
create trigger nl_tick_checkins after insert or update on public.nl_checkins
  for each statement execute function public.nl_tick_trigger('admin');
create trigger nl_tick_teams after update of status on public.nl_teams
  for each statement execute function public.nl_tick_trigger('board', 'admin');

-- ---------------------------------------------------------------- feed events

create function public.nl_feed_on_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.nl_board_events (kind, checkpoint_key, team_name)
  select 'submitted', s.checkpoint_key, t.name
  from public.nl_submissions s join public.nl_teams t on t.id = s.team_id
  where s.id = new.submission_id;
  return null;
end;
$$;
create trigger nl_feed_version after insert on public.nl_submission_versions
  for each row execute function public.nl_feed_on_version();

create function public.nl_feed_on_score()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.nl_board_events (kind, checkpoint_key, team_name)
  select 'scored', s.checkpoint_key, t.name
  from public.nl_submissions s join public.nl_teams t on t.id = s.team_id
  where s.id = new.submission_id;
  return null;
end;
$$;
create trigger nl_feed_score after insert on public.nl_scores
  for each row execute function public.nl_feed_on_score();

create function public.nl_feed_on_speed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (old.speed_revoked_at is null) <> (new.speed_revoked_at is null) then
    insert into public.nl_board_events (kind, checkpoint_key, team_name)
    select case when new.speed_revoked_at is null then 'speed_restored' else 'speed_revoked' end,
      new.checkpoint_key, t.name
    from public.nl_teams t where t.id = new.team_id;
  end if;
  return null;
end;
$$;
create trigger nl_feed_speed after update of speed_revoked_at on public.nl_submissions
  for each row execute function public.nl_feed_on_speed();

-- ---------------------------------------------------------------- Final Lock

create function public.nl_is_final_locked()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select final_locked_at is not null from public.nl_event_settings where id = 1;
$$;

-- R8.control.final-lock: nothing that changes scores or ranks after the Lock.
create function public.nl_refuse_when_locked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.nl_is_final_locked() then
    perform public.nl_raise('NL_FINAL_LOCKED');
  end if;
  return coalesce(new, old);
end;
$$;

create trigger nl_lock_scores before insert or update or delete on public.nl_scores
  for each row execute function public.nl_refuse_when_locked();
create trigger nl_lock_overrides before insert or update or delete on public.nl_score_overrides
  for each row execute function public.nl_refuse_when_locked();
create trigger nl_lock_assignments before insert or update or delete on public.nl_judge_assignments
  for each row execute function public.nl_refuse_when_locked();
create trigger nl_lock_speed before update of speed_revoked_at on public.nl_submissions
  for each row execute function public.nl_refuse_when_locked();
create trigger nl_lock_versions before insert on public.nl_submission_versions
  for each row execute function public.nl_refuse_when_locked();
create trigger nl_lock_judging before update of judging_closed_at, opens_at, closes_at on public.nl_checkpoints
  for each row execute function public.nl_refuse_when_locked();

-- Team status changes that move the board (disqualify, reinstate a registered
-- team...) are refused too; no-shows after the day stay possible (3b).
create function public.nl_refuse_status_when_locked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.nl_is_final_locked()
     and (old.status = 'registered' or new.status = 'registered')
     and new.status::text <> 'no_show' then
    perform public.nl_raise('NL_FINAL_LOCKED');
  end if;
  return new;
end;
$$;
create trigger nl_lock_team_status before update of status on public.nl_teams
  for each row when (old.status is distinct from new.status)
  execute function public.nl_refuse_status_when_locked();

create function public.nl_admin_final_lock()
returns public.nl_event_settings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_row public.nl_event_settings;
begin
  select * into v_row from public.nl_event_settings where id = 1 for update;
  if v_row.final_locked_at is not null then
    perform public.nl_raise('NL_FINAL_LOCKED');
  end if;
  if exists (select 1 from public.nl_checkpoints where judging_closed_at is null) then
    perform public.nl_raise('NL_JUDGING_OPEN');
  end if;
  update public.nl_event_settings set final_locked_at = now()
    where id = 1 returning * into v_row;
  perform public.nl_audit('event.final_lock', 'nl_event_settings', '1', null,
    jsonb_build_object('final_locked_at', v_row.final_locked_at), null);
  perform public.nl_tick('board');
  perform public.nl_tick('admin');
  return v_row;
end;
$$;

-- Late assignments after the Lock would only fail on the lock trigger.
create or replace function public.nl_assign_due()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key public.nl_checkpoint_key;
begin
  if public.nl_is_final_locked() then
    return;
  end if;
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

-- ---------------------------------------------------------------- freeze

-- The ranking as the board shows it (rank, team, total, Speed Points).
create function public.nl_board_rows()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'team_id', l.team_id, 'rank', l.rank, 'team_name', l.team_name, 'total', l.total,
      'speed_cp1', l.speed_cp1, 'speed_cp2', l.speed_cp2, 'speed_cp3', l.speed_cp3)
    order by l.rank, l.team_name), '[]'::jsonb)
  from public.nl_v_leaderboard l;
$$;

-- R7.board.freeze: take the freeze snapshot once the freeze time has passed
-- (pg_cron every 5 s and on demand). Returns true while frozen.
create function public.nl_freeze_tick()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_freeze timestamptz := (select freeze_at from public.nl_event_settings where id = 1);
begin
  if now() < v_freeze then
    return false;
  end if;
  if not exists (select 1 from public.nl_board_snapshots where kind = 'freeze') then
    insert into public.nl_board_snapshots (kind, rows)
      values ('freeze', public.nl_board_rows())
      on conflict do nothing;
    perform public.nl_tick('board');
  end if;
  return true;
end;
$$;

-- R7.board.movement: remember rank changes (pg_cron every 5 s and on demand).
create function public.nl_track_ranks()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.nl_board_ranks (team_id, rank)
    select l.team_id, l.rank from public.nl_v_leaderboard l
    on conflict (team_id) do update
      set prev_rank = public.nl_board_ranks.rank, rank = excluded.rank, changed_at = now()
      where public.nl_board_ranks.rank <> excluded.rank;
  delete from public.nl_board_ranks r
    where not exists (select 1 from public.nl_v_leaderboard l where l.team_id = r.team_id);
end;
$$;

-- ---------------------------------------------------------------- status

-- Where the day stands, for every board (no secrets).
create function public.nl_board_state()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.nl_event_settings;
  v_r public.nl_reveal_state;
  v_frozen boolean := public.nl_freeze_tick();
  v_teams int := (select count(*) from public.nl_v_leaderboard);
begin
  select * into v_s from public.nl_event_settings where id = 1;
  select * into v_r from public.nl_reveal_state where id = 1;
  return jsonb_build_object(
    'server_now', clock_timestamp(),
    'frozen', v_frozen and v_r.finished_at is null,
    'freeze_at', v_s.freeze_at,
    'reveal_at', v_s.reveal_at,
    'locked', v_s.final_locked_at is not null,
    'reveal_step', v_r.step,
    'reveal_steps', public.nl_reveal_steps(),
    'reveal_started', v_r.started_at is not null,
    'reveal_finished', v_r.finished_at is not null,
    'teams', v_teams
  );
end;
$$;

-- R7.board.reveal: one step per team outside the Top 5 (rank > 5, so teams
-- tied at 5th all wait for the last step), then one step for the Top 5.
create function public.nl_reveal_steps()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select (select count(*)::int from public.nl_v_leaderboard where rank > 5)
    + case when exists (select 1 from public.nl_v_leaderboard) then 1 else 0 end;
$$;

-- Order of the Reveal: teams outside the Top 5 from the last rank upwards
-- (ties broken by name, so every step uncovers exactly one team).
create function public.nl_reveal_order()
returns table (team_id uuid, pos int)
language sql
stable
security definer
set search_path = ''
as $$
  select l.team_id, (row_number() over (order by l.rank desc, l.team_name desc))::int
  from public.nl_v_leaderboard l where l.rank > 5;
$$;

-- Scores are hidden from teams from the Freeze until the Reveal has finished (D27).
create function public.nl_scores_hidden()
returns boolean
language sql
security definer
set search_path = ''
as $$
  select public.nl_freeze_tick()
    and (select finished_at is null from public.nl_reveal_state where id = 1);
$$;

-- ---------------------------------------------------------------- reveal

-- p_from_step is the step the admin's screen showed: a double press or two
-- admins pressing together move only one step.
create function public.nl_admin_reveal_next(p_from_step int)
returns public.nl_reveal_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_row public.nl_reveal_state;
  v_steps int := public.nl_reveal_steps();
begin
  if not public.nl_is_final_locked() then
    perform public.nl_raise('NL_NOT_LOCKED');
  end if;
  select * into v_row from public.nl_reveal_state where id = 1 for update;
  if v_row.finished_at is not null or v_row.step <> p_from_step then
    return v_row;
  end if;
  update public.nl_reveal_state set
    step = v_row.step + 1,
    started_at = coalesce(started_at, now()),
    finished_at = case when v_row.step + 1 >= v_steps then now() end,
    updated_at = now()
  where id = 1 returning * into v_row;
  if v_row.step = 1 then
    perform public.nl_audit('reveal.start', 'nl_reveal_state', '1', null, null, null);
  end if;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------- boards

-- R7.board.display / freeze / reveal / movement: what the hallway screen shows.
drop function public.nl_display_board(text);
create function public.nl_display_board(p_token text)
returns table (
  rank int, team_name text, total numeric, speed_cp1 int, speed_cp2 int, speed_cp3 int,
  moved int, is_new boolean, hidden boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state jsonb;
  v_finished boolean;
  v_step int;
begin
  if p_token is null or not exists (select 1 from public.nl_display_tokens d where d.token = p_token) then
    perform public.nl_raise('NL_INVALID_DISPLAY');
  end if;
  v_state := public.nl_board_state();
  if (v_state ->> 'reveal_started')::boolean then
    -- Uncover one team per step from the last place; the last step shows
    -- the Top 5. Hidden rows carry nothing but their rank.
    v_finished := (v_state ->> 'reveal_finished')::boolean;
    v_step := (v_state ->> 'reveal_step')::int;
    return query
      with shown as (
        select l.*, v_finished or coalesce(o.pos <= v_step, false) as visible
        from public.nl_v_leaderboard l left join public.nl_reveal_order() o on o.team_id = l.team_id
      )
      select s.rank,
        case when s.visible then s.team_name end,
        case when s.visible then s.total end,
        case when s.visible then s.speed_cp1 end,
        case when s.visible then s.speed_cp2 end,
        case when s.visible then s.speed_cp3 end,
        0, false, not s.visible
      from shown s order by s.rank, s.visible desc, s.team_name;
    return;
  end if;
  if (v_state ->> 'frozen')::boolean then
    return query
      select (r ->> 'rank')::int, r ->> 'team_name', (r ->> 'total')::numeric,
        (r ->> 'speed_cp1')::int, (r ->> 'speed_cp2')::int, (r ->> 'speed_cp3')::int, 0, false, false
      from public.nl_board_snapshots s, jsonb_array_elements(s.rows) r
      where s.kind = 'freeze'
      order by (r ->> 'rank')::int, r ->> 'team_name';
    return;
  end if;
  return query
    select l.rank, l.team_name, l.total, l.speed_cp1, l.speed_cp2, l.speed_cp3,
      case when br.changed_at > now() - interval '1 minute' and br.prev_rank is not null
        then br.prev_rank - l.rank else 0 end,
      coalesce(br.first_seen_at > now() - interval '1 minute' and br.prev_rank is null, false),
      false
    from public.nl_v_leaderboard l
    left join public.nl_board_ranks br on br.team_id = l.team_id
    order by l.rank, l.team_name;
end;
$$;

-- R7.board.feed: the last lines, newest first; on the display it stops at the Freeze.
create function public.nl_feed_lines(p_until timestamptz)
returns table (at timestamptz, line text)
language sql
stable
security definer
set search_path = ''
as $$
  select x.at, x.line from (
    select e.at, case e.kind
        when 'submitted' then e.team_name || ' submitted ' || upper(e.checkpoint_key::text)
        when 'scored' then upper(e.checkpoint_key::text) || ' score in for ' || e.team_name
        when 'speed_revoked' then e.team_name || ': ' || upper(e.checkpoint_key::text) || ' Speed Points revoked'
        else e.team_name || ': ' || upper(e.checkpoint_key::text) || ' Speed Points restored' end as line
    from public.nl_board_events e
    where e.at <= p_until
      and e.at >= (select s.checkin_opens_at from public.nl_event_settings s where s.id = 1)
    union all
    select c.opens_at, upper(c.key::text) || ' ' || c.title || ' opened'
    from public.nl_checkpoints c where c.opens_at <= least(p_until, now())
    union all
    select c.closes_at, upper(c.key::text) || ' closed'
    from public.nl_checkpoints c where c.closes_at <= least(p_until, now())
  ) x
  order by x.at desc
  limit 8;
$$;

create function public.nl_display_feed(p_token text)
returns table (at timestamptz, line text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state jsonb;
begin
  if p_token is null or not exists (select 1 from public.nl_display_tokens d where d.token = p_token) then
    perform public.nl_raise('NL_INVALID_DISPLAY');
  end if;
  v_state := public.nl_board_state();
  return query select * from public.nl_feed_lines(
    case when (v_state ->> 'frozen')::boolean or (v_state ->> 'reveal_started')::boolean
      then (v_state ->> 'freeze_at')::timestamptz else clock_timestamp() end);
end;
$$;

create function public.nl_display_state(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_token is null or not exists (select 1 from public.nl_display_tokens d where d.token = p_token) then
    perform public.nl_raise('NL_INVALID_DISPLAY');
  end if;
  return public.nl_board_state() || jsonb_build_object('event', public.nl_event_status());
end;
$$;

-- Admins: the live board with movement, the feed and the state.
drop function public.nl_admin_leaderboard();
create function public.nl_admin_leaderboard()
returns table (
  team_id uuid, team_name text, rank int, total numeric, cp1 numeric, cp2 numeric, cp3 numeric,
  pending boolean, speed_cp1 int, speed_cp2 int, speed_cp3 int, place_cp1 int, place_cp2 int,
  place_cp3 int, any_revoked boolean, speed_total int, moved int, is_new boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
begin
  perform public.nl_freeze_tick();
  return query
    select l.team_id, l.team_name, l.rank, l.total, l.cp1, l.cp2, l.cp3, l.pending,
      l.speed_cp1, l.speed_cp2, l.speed_cp3, l.place_cp1, l.place_cp2, l.place_cp3,
      l.any_revoked, l.speed_total,
      case when br.changed_at > now() - interval '1 minute' and br.prev_rank is not null
        then br.prev_rank - l.rank else 0 end,
      coalesce(br.first_seen_at > now() - interval '1 minute' and br.prev_rank is null, false)
    from public.nl_v_leaderboard l
    left join public.nl_board_ranks br on br.team_id = l.team_id
    order by l.rank, l.team_name;
end;
$$;

create function public.nl_admin_board_extras()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
begin
  return public.nl_board_state() || jsonb_build_object(
    'feed', (select coalesce(jsonb_agg(to_jsonb(f)), '[]'::jsonb) from public.nl_feed_lines(clock_timestamp()) f));
end;
$$;

-- R7.board.own-scores, paused by the Freeze (D27): nothing until the Reveal has finished.
create or replace function public.nl_my_scores()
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
  if (select now() >= freeze_at from public.nl_event_settings where id = 1)
     and (select finished_at is null from public.nl_reveal_state where id = 1) then
    return;
  end if;
  return query
    select r.checkpoint_key, r.submitted, r.judge_score, r.speed_points, r.speed_place,
      r.speed_revoked, l.total, l.rank, (select count(*)::int from public.nl_v_leaderboard)
    from public.nl_v_checkpoint_results r
    join public.nl_v_leaderboard l on l.team_id = r.team_id
    where r.team_id = v_team
    order by r.checkpoint_key;
end;
$$;

-- Teams and judges: is the board frozen, and where is the Reveal (no scores).
create function public.nl_public_board_state()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_user();
  v_state jsonb := public.nl_board_state();
begin
  return jsonb_build_object(
    'frozen', v_state -> 'frozen', 'reveal_finished', v_state -> 'reveal_finished',
    'scores_hidden', public.nl_scores_hidden(), 'reveal_at', v_state -> 'reveal_at');
end;
$$;

-- ---------------------------------------------------------------- RLS

alter table public.nl_live_ticks enable row level security;
alter table public.nl_board_snapshots enable row level security;
alter table public.nl_reveal_state enable row level security;
alter table public.nl_board_ranks enable row level security;
alter table public.nl_board_events enable row level security;

-- The ticks carry no data, so anyone may listen (the display has no sign-in).
create policy nl_live_ticks_read on public.nl_live_ticks for select to anon, authenticated using (true);
-- The rest is read only through the functions above.

revoke all on public.nl_live_ticks, public.nl_board_snapshots, public.nl_reveal_state,
  public.nl_board_ranks, public.nl_board_events from anon, authenticated;
grant select on public.nl_live_ticks to anon, authenticated;

alter publication supabase_realtime add table public.nl_live_ticks;

grant execute on function
  public.nl_admin_final_lock(),
  public.nl_admin_reveal_next(int),
  public.nl_admin_leaderboard(),
  public.nl_admin_board_extras(),
  public.nl_public_board_state(),
  public.nl_my_scores()
  to authenticated;
grant execute on function
  public.nl_display_board(text),
  public.nl_display_feed(text),
  public.nl_display_state(text)
  to anon, authenticated;

-- ---------------------------------------------------------------- schedule

select cron.schedule('nl-board-tick', '5 seconds', 'select public.nl_freeze_tick(); select public.nl_track_ranks();');
select cron.schedule('nl-live-ticks-cleanup', '* * * * *', $$delete from public.nl_live_ticks where at < now() - interval '10 minutes'$$);

-- D27: Speed Points revocations are not visible to teams through the table
-- (they would show a score change during the Freeze); admins use functions.
revoke select on public.nl_submissions from authenticated;
grant select (id, team_id, checkpoint_key, current_version_id, created_at) on public.nl_submissions to authenticated;
