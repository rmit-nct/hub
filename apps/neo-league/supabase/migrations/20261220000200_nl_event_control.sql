-- NEO League Hackathon Day control (R4.control.*, R5.control.rubric-config,
-- R8.control.*). Checkpoint windows and the rubric are rows, not code, so
-- admins change them without a migration. Windows are half-open
-- [opens_at, closes_at): a submission at the closing second is late (D14).

-- ---------------------------------------------------------------- settings

alter table public.nl_event_settings
  add column checkin_opens_at timestamptz not null default '2027-04-17 00:00:00+07',
  add column checkin_closes_at timestamptz not null default '2027-04-17 23:59:59+07',
  -- R3.checkin.qr: personal codes are shown from 13 Apr, after withdrawals close.
  add column qr_visible_from timestamptz not null default '2027-04-13 00:00:00+07';

-- Same as before, plus the Hackathon Day columns.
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
    if v_key in ('id', 'registration_closed_processed_at', 'updated_at', 'updated_by') then
      perform public.nl_raise('NL_INVALID_FIELD', v_key);
    end if;
  end loop;
  update public.nl_event_settings s
  set (
    registration_opens_at, registration_closes_at, finder_opens_at, finder_closes_at,
    withdraw_deadline_at, reinstate_until_at, match_draft_at, match_accept_until_at,
    max_teams, commitment_text, consent_version, universities,
    checkin_opens_at, checkin_closes_at, qr_visible_from, updated_at, updated_by
  ) = (
    select r.registration_opens_at, r.registration_closes_at, r.finder_opens_at, r.finder_closes_at,
      r.withdraw_deadline_at, r.reinstate_until_at, r.match_draft_at, r.match_accept_until_at,
      r.max_teams, r.commitment_text, r.consent_version, r.universities,
      r.checkin_opens_at, r.checkin_closes_at, r.qr_visible_from, now(), v_admin
    from jsonb_populate_record(v_before, p_patch) r
  )
  where s.id = 1
  returning * into v_row;
  if v_row.checkin_closes_at <= v_row.checkin_opens_at then
    perform public.nl_raise('NL_INVALID_FIELD', 'checkin_closes_at');
  end if;
  perform public.nl_audit('settings.update', 'nl_event_settings', '1', to_jsonb(v_before), to_jsonb(v_row), v_reason);
  return v_row;
end;
$$;

-- ---------------------------------------------------------------- checkpoints

create type public.nl_checkpoint_key as enum ('cp1', 'cp2', 'cp3');

create table public.nl_checkpoints (
  key public.nl_checkpoint_key primary key,
  title text not null,
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  max_score int not null check (max_score > 0),
  judging_closed_at timestamptz,
  updated_at timestamptz not null default now(),
  check (closes_at > opens_at),
  -- R8.control.adjust-window: two checkpoints are never open at the same time.
  constraint nl_checkpoints_no_overlap
    exclude using gist (tstzrange(opens_at, closes_at, '[)') with &&)
);

insert into public.nl_checkpoints (key, title, opens_at, closes_at, max_score) values
  ('cp1', 'Problem Statement', '2027-04-17 09:30:00+07', '2027-04-17 12:00:00+07', 25),
  ('cp2', 'Solution & Pitch Deck', '2027-04-17 12:00:00+07', '2027-04-17 15:30:00+07', 25),
  ('cp3', 'AI-built Demo', '2027-04-17 15:30:00+07', '2027-04-17 18:00:00+07', 35);

create table public.nl_rubric_criteria (
  id uuid primary key default gen_random_uuid(),
  checkpoint_key public.nl_checkpoint_key not null references public.nl_checkpoints (key),
  position int not null check (position between 1 and 6),
  label text not null check (char_length(label) between 2 and 60 and label = btrim(label)),
  max_points int not null check (max_points between 1 and 50),
  unique (checkpoint_key, position)
);

-- Draft rubric (R5.control.rubric-config); the program team may change it.
insert into public.nl_rubric_criteria (checkpoint_key, position, label, max_points) values
  ('cp1', 1, 'Insight', 10), ('cp1', 2, 'Target users', 8), ('cp1', 3, 'Relevance', 7),
  ('cp2', 1, 'Logic', 10), ('cp2', 2, 'Feasibility', 8), ('cp2', 3, 'Deck clarity', 7),
  ('cp3', 1, 'Functionality', 15), ('cp3', 2, 'Usability', 10), ('cp3', 3, 'Solves the problem', 10);

-- ---------------------------------------------------------------- helpers

-- R4.control.windows: the window is half-open, so the closing instant itself
-- is already late.
create function public.nl_checkpoint_accepts(p_opens_at timestamptz, p_closes_at timestamptz, p_at timestamptz)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_at >= p_opens_at and p_at < p_closes_at;
$$;

-- R4.control.windows: the checkpoint, if it accepts submissions at this
-- statement's server time, else NL_CHECKPOINT_CLOSED. The row is locked FOR
-- SHARE so an admin's Close now waits for submissions in progress, and a
-- submission that waited for a Close now sees the new closing time.
create function public.nl_require_checkpoint_open(p_key public.nl_checkpoint_key)
returns public.nl_checkpoints
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cp public.nl_checkpoints;
begin
  select * into v_cp from public.nl_checkpoints where key = p_key for share;
  if v_cp.key is null or not public.nl_checkpoint_accepts(v_cp.opens_at, v_cp.closes_at, clock_timestamp()) then
    perform public.nl_raise('NL_CHECKPOINT_CLOSED', p_key::text);
  end if;
  return v_cp;
end;
$$;

-- R8.control.close-judging: judges may score a checkpoint only after it has
-- closed for submissions (D21) and until an admin closes judging.
create function public.nl_require_judging_open(p_key public.nl_checkpoint_key)
returns public.nl_checkpoints
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cp public.nl_checkpoints;
begin
  select * into v_cp from public.nl_checkpoints where key = p_key;
  if v_cp.key is null or clock_timestamp() < v_cp.closes_at then
    perform public.nl_raise('NL_CHECKPOINT_STILL_OPEN', p_key::text);
  end if;
  if v_cp.judging_closed_at is not null then
    perform public.nl_raise('NL_JUDGING_CLOSED', p_key::text);
  end if;
  return v_cp;
end;
$$;

-- True once any judge score exists for the checkpoint. Phase 2 judging
-- replaces this when it adds the scores table.
create function public.nl_checkpoint_has_scores(p_key public.nl_checkpoint_key)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select false;
$$;

-- R4.control.status-banner: what the banner shows, from the same server
-- clock as the submission gate.
create function public.nl_event_status()
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  with t as (select clock_timestamp() as at),
  s as (select * from public.nl_event_settings where id = 1),
  open_cp as (
    select c.key, c.title, c.closes_at from public.nl_checkpoints c, t
    where public.nl_checkpoint_accepts(c.opens_at, c.closes_at, t.at)
  ),
  next_cp as (
    select c.key, c.title, c.opens_at from public.nl_checkpoints c, t
    where c.opens_at > t.at order by c.opens_at limit 1
  )
  select jsonb_build_object(
    'server_now', t.at,
    'day_active', t.at >= s.checkin_opens_at and t.at <= s.checkin_closes_at,
    'open', (select to_jsonb(o) from open_cp o),
    'next', (select to_jsonb(n) from next_cp n)
  )
  from s, t;
$$;

-- ---------------------------------------------------------------- admin RPCs

-- R8.control.adjust-window: open now, close now, or set the times; with a reason.
create function public.nl_admin_adjust_checkpoint(
  p_key public.nl_checkpoint_key,
  p_op text,
  p_opens_at timestamptz,
  p_closes_at timestamptz,
  p_reason text
)
returns public.nl_checkpoints
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_before public.nl_checkpoints;
  v_opens timestamptz;
  v_closes timestamptz;
  v_row public.nl_checkpoints;
begin
  select * into v_before from public.nl_checkpoints where key = p_key for update;
  if v_before.key is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  v_opens := v_before.opens_at;
  v_closes := v_before.closes_at;
  -- Open now / Close now use the same clock as the submission gate.
  case p_op
    when 'open_now' then
      v_opens := clock_timestamp();
      v_closes := coalesce(p_closes_at, v_closes);
    when 'close_now' then
      if not public.nl_checkpoint_accepts(v_before.opens_at, v_before.closes_at, clock_timestamp()) then
        perform public.nl_raise('NL_CHECKPOINT_NOT_OPEN', p_key::text);
      end if;
      v_closes := clock_timestamp();
    when 'set_times' then
      v_opens := coalesce(p_opens_at, v_opens);
      v_closes := coalesce(p_closes_at, v_closes);
    else
      perform public.nl_raise('NL_INVALID_FIELD', 'op');
  end case;
  if v_closes <= v_opens then
    perform public.nl_raise('NL_INVALID_FIELD', 'closes_at');
  end if;
  begin
    update public.nl_checkpoints
      set opens_at = v_opens, closes_at = v_closes, updated_at = now()
      where key = p_key
      returning * into v_row;
  exception when exclusion_violation then
    perform public.nl_raise('NL_CHECKPOINT_OVERLAP', p_key::text);
  end;
  perform public.nl_audit('checkpoint.' || p_op, 'nl_checkpoints', p_key::text,
    to_jsonb(v_before), to_jsonb(v_row), v_reason);
  return v_row;
end;
$$;

-- R8.control.close-judging: after the checkpoint closed; reason optional.
create function public.nl_admin_close_judging(p_key public.nl_checkpoint_key, p_reason text default null)
returns public.nl_checkpoints
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_cp public.nl_checkpoints;
begin
  select * into v_cp from public.nl_checkpoints where key = p_key for update;
  if v_cp.key is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if clock_timestamp() < v_cp.closes_at then
    perform public.nl_raise('NL_CHECKPOINT_STILL_OPEN', p_key::text);
  end if;
  if v_cp.judging_closed_at is not null then
    perform public.nl_raise('NL_JUDGING_CLOSED', p_key::text);
  end if;
  update public.nl_checkpoints set judging_closed_at = now(), updated_at = now()
    where key = p_key returning * into v_cp;
  perform public.nl_audit('judging.close', 'nl_checkpoints', p_key::text, null,
    jsonb_build_object('judging_closed_at', v_cp.judging_closed_at),
    nullif(btrim(coalesce(p_reason, '')), ''));
  return v_cp;
end;
$$;

create function public.nl_admin_reopen_judging(p_key public.nl_checkpoint_key, p_reason text)
returns public.nl_checkpoints
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_cp public.nl_checkpoints;
  v_closed_at timestamptz;
begin
  select * into v_cp from public.nl_checkpoints where key = p_key for update;
  if v_cp.key is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if v_cp.judging_closed_at is null then
    perform public.nl_raise('NL_JUDGING_NOT_CLOSED', p_key::text);
  end if;
  v_closed_at := v_cp.judging_closed_at;
  update public.nl_checkpoints set judging_closed_at = null, updated_at = now()
    where key = p_key returning * into v_cp;
  perform public.nl_audit('judging.reopen', 'nl_checkpoints', p_key::text,
    jsonb_build_object('judging_closed_at', v_closed_at), null, v_reason);
  return v_cp;
end;
$$;

-- R5.control.rubric-config: replace a checkpoint's sub-criteria. p_criteria is
-- [{"label": "...", "max_points": n}, ...] in display order.
create function public.nl_admin_update_rubric(
  p_key public.nl_checkpoint_key,
  p_criteria jsonb,
  p_reason text
)
returns setof public.nl_rubric_criteria
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_cp public.nl_checkpoints;
  v_before jsonb;
  v_item jsonb;
  v_label text;
  v_points int;
  v_total int := 0;
  v_pos int := 0;
begin
  select * into v_cp from public.nl_checkpoints where key = p_key for update;
  if v_cp.key is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if public.nl_checkpoint_has_scores(p_key) then
    perform public.nl_raise('NL_RUBRIC_IN_USE', p_key::text);
  end if;
  if jsonb_typeof(p_criteria) is distinct from 'array'
     or jsonb_array_length(p_criteria) not between 1 and 6 then
    perform public.nl_raise('NL_INVALID_FIELD', 'criteria');
  end if;
  select jsonb_agg(jsonb_build_object('label', r.label, 'max_points', r.max_points) order by r.position)
    into v_before from public.nl_rubric_criteria r where r.checkpoint_key = p_key;
  delete from public.nl_rubric_criteria where checkpoint_key = p_key;
  for v_item in select value from jsonb_array_elements(p_criteria) loop
    v_pos := v_pos + 1;
    v_label := regexp_replace(btrim(coalesce(v_item ->> 'label', '')), '\s+', ' ', 'g');
    if char_length(v_label) not between 2 and 60 then
      perform public.nl_raise('NL_INVALID_FIELD', 'label_' || v_pos);
    end if;
    if coalesce(v_item ->> 'max_points', '') !~ '^[0-9]{1,2}$'
       or (v_item ->> 'max_points')::int not between 1 and 50 then
      perform public.nl_raise('NL_INVALID_FIELD', 'max_points_' || v_pos);
    end if;
    v_points := (v_item ->> 'max_points')::int;
    v_total := v_total + v_points;
    insert into public.nl_rubric_criteria (checkpoint_key, position, label, max_points)
      values (p_key, v_pos, v_label, v_points);
  end loop;
  if v_total <> v_cp.max_score then
    perform public.nl_raise('NL_RUBRIC_TOTAL', v_cp.max_score::text);
  end if;
  perform public.nl_audit('rubric.update', 'nl_checkpoints', p_key::text, v_before, p_criteria, v_reason);
  return query select * from public.nl_rubric_criteria r where r.checkpoint_key = p_key order by r.position;
end;
$$;

-- ---------------------------------------------------------------- RLS

alter table public.nl_checkpoints enable row level security;
alter table public.nl_rubric_criteria enable row level security;

-- Everyone signed in sees the day's plan and the rubric.
create policy nl_checkpoints_read on public.nl_checkpoints
  for select to authenticated using (true);
create policy nl_rubric_criteria_read on public.nl_rubric_criteria
  for select to authenticated using (true);

revoke insert, update, delete, truncate on public.nl_checkpoints, public.nl_rubric_criteria
  from anon, authenticated;
grant select on public.nl_checkpoints, public.nl_rubric_criteria to authenticated;

grant execute on function
  public.nl_event_status(),
  public.nl_admin_adjust_checkpoint(public.nl_checkpoint_key, text, timestamptz, timestamptz, text),
  public.nl_admin_close_judging(public.nl_checkpoint_key, text),
  public.nl_admin_reopen_judging(public.nl_checkpoint_key, text),
  public.nl_admin_update_rubric(public.nl_checkpoint_key, jsonb, text)
  to authenticated;
