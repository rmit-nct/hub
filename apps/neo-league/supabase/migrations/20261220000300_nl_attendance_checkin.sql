-- NEO League Hackathon Day check-in (R3.checkin.*). Each participant gets a
-- random personal code; check-in staff (D24) or admins scan it. A team counts
-- as checked in while at least one member is (R3.checkin.team-status).

create table public.nl_checkin_codes (
  user_id uuid primary key references public.nl_profiles (user_id) on delete cascade,
  code text not null unique check (code ~ '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$'),
  created_at timestamptz not null default now()
);

create table public.nl_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.nl_profiles (user_id) on delete cascade,
  team_id uuid not null references public.nl_teams (id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  checked_in_by uuid not null,
  undone_at timestamptz,
  undone_by uuid,
  undo_reason text
);

-- One active check-in per person; an undone one stays as history.
create unique index nl_checkins_one_active on public.nl_checkins (user_id) where undone_at is null;
create index nl_checkins_team on public.nl_checkins (team_id) where undone_at is null;

-- ---------------------------------------------------------------- helpers

create function public.nl_is_checkin_staff(p_user uuid default auth.uid())
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return exists (
    select 1 from public.nl_staff s
    where s.user_id = p_user and s.role::text in ('checkin', 'admin')
  );
end;
$$;

create function public.nl_require_checkin_staff()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_user();
begin
  if not public.nl_is_checkin_staff(v_uid) then
    perform public.nl_raise('NL_NOT_CHECKIN_STAFF');
  end if;
  return v_uid;
end;
$$;

-- Typed codes may have spaces, dashes or lower case.
create function public.nl_normalise_checkin_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g'));
$$;

create function public.nl_new_checkin_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alphabet text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_bytes bytea;
  v_code text;
begin
  loop
    v_bytes := extensions.gen_random_bytes(8);
    v_code := '';
    for i in 0..7 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 31) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.nl_checkin_codes c where c.code = v_code);
  end loop;
  return v_code;
end;
$$;

-- R3.checkin.team-status (internal: not callable by users with any team id)
create function public.nl_team_is_checked_in(p_team uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.nl_checkins c where c.team_id = p_team and c.undone_at is null
  );
$$;

-- For RLS policies: is the caller check-in staff, is the caller's team
-- checked in. They only ever answer about the caller.
create function public.nl_am_checkin_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.nl_is_checkin_staff(auth.uid());
$$;

create function public.nl_my_team_is_checked_in()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.nl_team_is_checked_in(public.nl_team_id_of(auth.uid()));
$$;

-- ---------------------------------------------------------------- RPCs

-- R3.checkin.qr: the caller's code, or null when none is shown (before
-- 13 Apr, after the day, or the team is not registered).
create function public.nl_my_checkin_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_settings public.nl_event_settings;
  v_team public.nl_teams;
  v_code text;
begin
  select * into v_settings from public.nl_event_settings where id = 1;
  if now() < v_settings.qr_visible_from or now() > v_settings.checkin_closes_at then
    return null;
  end if;
  select t.* into v_team from public.nl_teams t
    join public.nl_team_members m on m.team_id = t.id
    where m.user_id = v_uid;
  if v_team.id is null or v_team.status <> 'registered' then
    return null;
  end if;
  select c.code into v_code from public.nl_checkin_codes c where c.user_id = v_uid;
  if v_code is null then
    insert into public.nl_checkin_codes (user_id, code)
      values (v_uid, public.nl_new_checkin_code())
      on conflict (user_id) do nothing;
    select c.code into v_code from public.nl_checkin_codes c where c.user_id = v_uid;
  end if;
  return v_code;
end;
$$;

-- R3.checkin.scan: who the code belongs to, for staff to compare with the
-- student card. Works for any team status so the scanner can say why not.
create function public.nl_checkin_lookup(p_code text)
returns table (
  user_id uuid,
  full_name text,
  university text,
  student_id text,
  team_id uuid,
  team_name text,
  team_status public.nl_team_status,
  checked_in_at timestamptz,
  checked_in_by_email text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_staff uuid := public.nl_require_checkin_staff();
  v_user uuid;
begin
  select c.user_id into v_user from public.nl_checkin_codes c
    where c.code = public.nl_normalise_checkin_code(p_code);
  if v_user is null then
    perform public.nl_raise('NL_CHECKIN_CODE_UNKNOWN', 'code');
  end if;
  return query
    select p.user_id, p.full_name, p.university, p.student_id, t.id, t.name, t.status,
      ci.checked_in_at, lower(u.email)::text
    from public.nl_profiles p
    left join public.nl_team_members m on m.user_id = p.user_id
    left join public.nl_teams t on t.id = m.team_id
    left join public.nl_checkins ci on ci.user_id = p.user_id and ci.undone_at is null
    left join auth.users u on u.id = ci.checked_in_by
    where p.user_id = v_user;
end;
$$;

-- R3.checkin.scan / window / team-status: record the check-in. Scanning an
-- already checked-in person changes nothing and says when and by whom.
create function public.nl_check_in(p_code text)
returns table (
  user_id uuid,
  checked_in_at timestamptz,
  checked_in_by_email text,
  already boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff uuid := public.nl_require_checkin_staff();
  v_settings public.nl_event_settings;
  v_user uuid;
  v_team public.nl_teams;
  v_existing public.nl_checkins;
  v_row public.nl_checkins;
  v_already boolean := false;
begin
  select * into v_settings from public.nl_event_settings where id = 1;
  if now() < v_settings.checkin_opens_at or now() > v_settings.checkin_closes_at then
    perform public.nl_raise('NL_CHECKIN_CLOSED');
  end if;
  select c.user_id into v_user from public.nl_checkin_codes c
    where c.code = public.nl_normalise_checkin_code(p_code);
  if v_user is null then
    perform public.nl_raise('NL_CHECKIN_CODE_UNKNOWN', 'code');
  end if;
  -- Lock the team so a withdrawal or disqualification cannot race the scan.
  select t.* into v_team from public.nl_teams t
    join public.nl_team_members m on m.team_id = t.id
    where m.user_id = v_user
    for update of t;
  if v_team.id is null or v_team.status <> 'registered' then
    perform public.nl_raise('NL_TEAM_NOT_REGISTERED');
  end if;
  -- Locked, so an admin's undo of this row cannot slip in between.
  select * into v_existing from public.nl_checkins c
    where c.user_id = v_user and c.undone_at is null
    for update;
  if v_existing.id is not null then
    v_row := v_existing;
    v_already := true;
  else
    begin
      insert into public.nl_checkins (user_id, team_id, checked_in_by)
        values (v_user, v_team.id, v_staff)
        returning * into v_row;
    exception when unique_violation then
      select * into v_row from public.nl_checkins c
        where c.user_id = v_user and c.undone_at is null;
      v_already := true;
    end;
  end if;
  return query
    select v_row.user_id, v_row.checked_in_at, lower(u.email)::text, v_already
    from auth.users u where u.id = v_row.checked_in_by;
end;
$$;

-- R3.checkin.team-status: counts for the scanner page.
create function public.nl_checkin_counts()
returns table (teams_checked_in int, people_checked_in int, registered_teams int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_staff uuid := public.nl_require_checkin_staff();
begin
  return query select
    (select count(distinct c.team_id)::int from public.nl_checkins c where c.undone_at is null),
    (select count(*)::int from public.nl_checkins c where c.undone_at is null),
    (select count(*)::int from public.nl_teams t where t.status = 'registered');
end;
$$;

-- R3.checkin.undo: admins only, with a reason; submissions already made stay.
create function public.nl_admin_undo_checkin(p_user_id uuid, p_reason text)
returns public.nl_checkins
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_row public.nl_checkins;
begin
  select * into v_row from public.nl_checkins c
    where c.user_id = p_user_id and c.undone_at is null
    for update;
  if v_row.id is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  update public.nl_checkins set undone_at = now(), undone_by = v_admin, undo_reason = v_reason
    where id = v_row.id returning * into v_row;
  perform public.nl_audit('checkin.undo', 'nl_checkins', v_row.id::text,
    jsonb_build_object('user_id', v_row.user_id, 'checked_in_at', v_row.checked_in_at),
    jsonb_build_object('undone_at', v_row.undone_at), v_reason);
  return v_row;
end;
$$;

-- ---------------------------------------------------------------- RLS

alter table public.nl_checkin_codes enable row level security;
alter table public.nl_checkins enable row level security;

-- A participant reads only their own code; staff look codes up via the RPC.
create policy nl_checkin_codes_read on public.nl_checkin_codes
  for select to authenticated using (user_id = auth.uid() or public.nl_is_admin());

-- Members see their own team's check-ins (R3.checkin.team-status); staff all.
create policy nl_checkins_read on public.nl_checkins
  for select to authenticated
  using (
    team_id = public.nl_team_id_of(auth.uid())
    or public.nl_am_checkin_staff()
  );

revoke insert, update, delete, truncate on public.nl_checkin_codes, public.nl_checkins
  from anon, authenticated;
grant select on public.nl_checkin_codes, public.nl_checkins to authenticated;

grant execute on function
  public.nl_am_checkin_staff(),
  public.nl_my_team_is_checked_in(),
  public.nl_my_checkin_code(),
  public.nl_checkin_lookup(text),
  public.nl_check_in(text),
  public.nl_checkin_counts(),
  public.nl_admin_undo_checkin(uuid, text)
  to authenticated;
