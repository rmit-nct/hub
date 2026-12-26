-- NEO League teams and Team Finder (R1.team.*, R2.finder.*).
-- Lock order everywhere: nl_event_settings row, then the team row. Member
-- counts are computed under the team lock, never stored.

create type public.nl_team_status as enum ('forming', 'registered', 'withdrawn', 'disqualified', 'not_participating');
create type public.nl_member_role as enum ('captain', 'member');
create type public.nl_join_source as enum ('create', 'code', 'request', 'invite', 'matching', 'admin');
create type public.nl_request_direction as enum ('user_to_team', 'team_to_user');
create type public.nl_request_status as enum ('pending', 'accepted', 'declined', 'cancelled');
create type public.nl_registration_route as enum ('commit', 'auto_at_close', 'matching');

-- ---------------------------------------------------------------- tables

create table public.nl_teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 40 and name = btrim(name)),
  name_key text not null unique,
  invite_code text not null unique check (invite_code ~ '^NEO-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$'),
  status public.nl_team_status not null default 'forming',
  open_to_members boolean not null default false,
  looking_for text check (char_length(looking_for) <= 200),
  is_matched boolean not null default false,
  registered_via public.nl_registration_route,
  min_size_reached_at timestamptz,
  committed_at timestamptz,
  committed_by uuid,
  registered_at timestamptz,
  withdrawn_at timestamptz,
  withdrawn_by uuid,
  withdraw_reason text,
  captain_since timestamptz not null default now(),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.nl_team_members (
  team_id uuid not null references public.nl_teams (id) on delete cascade,
  user_id uuid not null unique references public.nl_profiles (user_id) on delete cascade,
  member_role public.nl_member_role not null default 'member',
  joined_via public.nl_join_source not null,
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create unique index nl_team_members_one_captain
  on public.nl_team_members (team_id) where member_role = 'captain';

create table public.nl_finder_cards (
  user_id uuid primary key references public.nl_profiles (user_id) on delete cascade,
  intro text not null default '' check (char_length(intro) <= 140),
  is_published boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.nl_team_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.nl_teams (id) on delete cascade,
  user_id uuid not null references public.nl_profiles (user_id) on delete cascade,
  direction public.nl_request_direction not null,
  status public.nl_request_status not null default 'pending',
  message text check (char_length(message) <= 280),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  responded_by uuid,
  responded_at timestamptz
);

create unique index nl_team_requests_one_pending
  on public.nl_team_requests (team_id, user_id) where status = 'pending';

-- ---------------------------------------------------------------- helpers

create function public.nl_team_id_of(p_user uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.team_id from public.nl_team_members m where m.user_id = p_user;
$$;

create function public.nl_member_count(p_team uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.nl_team_members m where m.team_id = p_team;
$$;

create function public.nl_registered_count()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.nl_teams t where t.status = 'registered';
$$;

-- Locks the settings row FOR SHARE: the closing job (FOR UPDATE) waits for
-- in-flight registration writes, and a write that waited for the closing job
-- sees registration_closed_processed_at and is rejected, even when its
-- transaction (and so now()) started before the deadline.
create function public.nl_require_registration_open()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.nl_event_settings;
begin
  select * into v from public.nl_event_settings where id = 1 for share;
  if now() < v.registration_opens_at then
    perform public.nl_raise('NL_REGISTRATION_NOT_OPEN');
  end if;
  if now() > v.registration_closes_at or v.registration_closed_processed_at is not null then
    perform public.nl_raise('NL_REGISTRATION_CLOSED');
  end if;
end;
$$;

create function public.nl_require_finder_open()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.nl_event_settings;
begin
  select * into v from public.nl_event_settings where id = 1;
  if now() < v.finder_opens_at or now() > v.finder_closes_at then
    perform public.nl_raise('NL_FINDER_CLOSED');
  end if;
end;
$$;

create function public.nl_new_invite_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_bytes bytea;
  v_code text;
begin
  loop
    v_bytes := extensions.gen_random_bytes(4);
    v_code := 'NEO-';
    for i in 0..3 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 31) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.nl_teams t where t.invite_code = v_code);
  end loop;
  return v_code;
end;
$$;

create function public.nl_team_name_key(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(btrim(p_name), '\s+', ' ', 'g'));
$$;

-- The caller's team, locked; the caller must be its captain.
create function public.nl_lock_own_team_as_captain()
returns public.nl_teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_team public.nl_teams;
begin
  select t.* into v_team
  from public.nl_teams t
  where t.id = public.nl_team_id_of(v_uid)
  for update;
  if v_team.id is null then
    perform public.nl_raise('NL_NOT_A_MEMBER');
  end if;
  if not exists (
    select 1 from public.nl_team_members m
    where m.team_id = v_team.id and m.user_id = v_uid and m.member_role = 'captain'
  ) then
    perform public.nl_raise('NL_NOT_CAPTAIN');
  end if;
  return v_team;
end;
$$;

-- Finder side effects after someone joins (team-lifecycle "Side effects").
create function public.nl_after_join(p_team uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int := public.nl_member_count(p_team);
begin
  update public.nl_finder_cards set is_published = false, updated_at = now()
    where user_id = p_user;
  update public.nl_team_requests set status = 'cancelled', responded_at = now()
    where user_id = p_user and status = 'pending';
  if v_count = 3 then
    update public.nl_teams set min_size_reached_at = now() where id = p_team;
  end if;
  if v_count >= 4 then
    update public.nl_teams set open_to_members = false, updated_at = now() where id = p_team;
    update public.nl_team_requests set status = 'cancelled', responded_at = now()
      where team_id = p_team and status = 'pending';
  end if;
end;
$$;

-- Add a member under the team lock with every join rule (R1.team.max-4,
-- R1.team.one-team-per-person). The caller has already checked windows.
create function public.nl_add_member(
  p_team uuid,
  p_user uuid,
  p_source public.nl_join_source,
  p_role public.nl_member_role default 'member'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.nl_teams;
begin
  select * into v_team from public.nl_teams where id = p_team for update;
  if v_team.id is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if public.nl_team_id_of(p_user) is not null then
    perform public.nl_raise('NL_ALREADY_IN_TEAM');
  end if;
  if v_team.status not in ('forming', 'registered') and p_source <> 'admin' then
    perform public.nl_raise('NL_TEAM_NOT_JOINABLE');
  end if;
  if public.nl_member_count(p_team) >= 4 then
    perform public.nl_raise('NL_TEAM_FULL');
  end if;
  begin
    insert into public.nl_team_members (team_id, user_id, member_role, joined_via)
    values (p_team, p_user, p_role, p_source);
  exception when unique_violation then
    perform public.nl_raise('NL_ALREADY_IN_TEAM');
  end;
  perform public.nl_after_join(p_team, p_user);
end;
$$;

-- After someone leaves or is removed (R1.team.drop-below-3, D4).
create function public.nl_after_member_left(p_team uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.nl_member_count(p_team) < 3 then
    update public.nl_teams set
      status = 'forming', committed_at = null, committed_by = null,
      registered_via = null, registered_at = null, updated_at = now()
    where id = p_team and status = 'registered';
  end if;
end;
$$;

-- Delete the team; members become teamless (R1.team.captain-leaves-dissolves).
create function public.nl_dissolve_team(p_team uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before jsonb;
begin
  select to_jsonb(t) || jsonb_build_object(
    'members', (select jsonb_agg(m.user_id) from public.nl_team_members m where m.team_id = t.id)
  ) into v_before
  from public.nl_teams t where t.id = p_team;
  delete from public.nl_teams where id = p_team;
  perform public.nl_audit('team.dissolve', 'nl_teams', p_team::text, v_before, null, p_reason);
end;
$$;

-- ---------------------------------------------------------------- team RPCs

create function public.nl_create_team(p_name text)
returns public.nl_teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_team public.nl_teams;
begin
  perform public.nl_require_registration_open();
  if public.nl_team_id_of(v_uid) is not null then
    perform public.nl_raise('NL_ALREADY_IN_TEAM');
  end if;
  if char_length(v_name) not between 3 and 40 then
    perform public.nl_raise('NL_INVALID_FIELD', 'name');
  end if;
  begin
    insert into public.nl_teams (name, name_key, invite_code, created_by)
    values (v_name, public.nl_team_name_key(v_name), public.nl_new_invite_code(), v_uid)
    returning * into v_team;
  exception when unique_violation then
    perform public.nl_raise('NL_TEAM_NAME_TAKEN', 'name');
  end;
  perform public.nl_add_member(v_team.id, v_uid, 'create', 'captain');
  return v_team;
end;
$$;

create function public.nl_join_team(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_team_id uuid;
begin
  perform public.nl_require_registration_open();
  select t.id into v_team_id from public.nl_teams t
  where t.invite_code = upper(btrim(coalesce(p_code, '')));
  if v_team_id is null then
    perform public.nl_raise('NL_INVALID_CODE');
  end if;
  perform public.nl_add_member(v_team_id, v_uid, 'code');
  return v_team_id;
end;
$$;

-- p_as_captain: the role the UI showed. If a captain hand-over landed in
-- between, the leave fails (NL_ROLE_CHANGED) instead of dissolving the team.
create function public.nl_leave_team(p_as_captain boolean default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_team public.nl_teams;
  v_role public.nl_member_role;
begin
  perform public.nl_require_registration_open();
  select t.* into v_team from public.nl_teams t
  where t.id = public.nl_team_id_of(v_uid)
  for update;
  -- Re-read membership under the lock: a captain hand-over may have just landed.
  select m.member_role into v_role from public.nl_team_members m
  where m.team_id = v_team.id and m.user_id = v_uid;
  if v_team.id is null or v_role is null then
    perform public.nl_raise('NL_NOT_A_MEMBER');
  end if;
  if p_as_captain is not null and p_as_captain <> (v_role = 'captain') then
    perform public.nl_raise('NL_ROLE_CHANGED');
  end if;
  if v_team.status not in ('forming', 'registered', 'withdrawn') then
    perform public.nl_raise('NL_TEAM_LOCKED');
  end if;
  if v_role = 'captain' then
    perform public.nl_dissolve_team(v_team.id, null);
    return;
  end if;
  delete from public.nl_team_members where team_id = v_team.id and user_id = v_uid;
  perform public.nl_after_member_left(v_team.id);
end;
$$;

create function public.nl_remove_member(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.nl_teams;
begin
  perform public.nl_require_registration_open();
  v_team := public.nl_lock_own_team_as_captain();
  if v_team.status not in ('forming', 'registered') then
    perform public.nl_raise('NL_TEAM_LOCKED');
  end if;
  if not exists (
    select 1 from public.nl_team_members m
    where m.team_id = v_team.id and m.user_id = p_user_id and m.member_role = 'member'
  ) then
    perform public.nl_raise('NL_NOT_A_MEMBER');
  end if;
  delete from public.nl_team_members where team_id = v_team.id and user_id = p_user_id;
  perform public.nl_after_member_left(v_team.id);
end;
$$;

create function public.nl_transfer_captain(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_team public.nl_teams;
begin
  if now() > (select s.withdraw_deadline_at from public.nl_event_settings s where s.id = 1) then
    perform public.nl_raise('NL_TRANSFER_CLOSED');
  end if;
  v_team := public.nl_lock_own_team_as_captain();
  if v_team.status not in ('forming', 'registered') then
    perform public.nl_raise('NL_TEAM_LOCKED');
  end if;
  if p_user_id = v_uid or not exists (
    select 1 from public.nl_team_members m where m.team_id = v_team.id and m.user_id = p_user_id
  ) then
    perform public.nl_raise('NL_NOT_A_MEMBER');
  end if;
  update public.nl_team_members set member_role = 'member'
    where team_id = v_team.id and user_id = v_uid;
  update public.nl_team_members set member_role = 'captain'
    where team_id = v_team.id and user_id = p_user_id;
  update public.nl_teams set captain_since = now(), updated_at = now() where id = v_team.id;
  perform public.nl_audit(
    'team.transfer_captain', 'nl_teams', v_team.id::text,
    jsonb_build_object('captain', v_uid), jsonb_build_object('captain', p_user_id), null
  );
end;
$$;

create function public.nl_regenerate_invite_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.nl_teams;
  v_code text;
begin
  perform public.nl_require_registration_open();
  v_team := public.nl_lock_own_team_as_captain();
  v_code := public.nl_new_invite_code();
  update public.nl_teams set invite_code = v_code, updated_at = now() where id = v_team.id;
  return v_code;
end;
$$;

create function public.nl_commit_team(p_commitment boolean)
returns public.nl_teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_settings public.nl_event_settings;
  v_team public.nl_teams;
  v_count int;
begin
  -- Settings first, FOR UPDATE before any FOR SHARE (no lock upgrade):
  -- serialises every commit/reinstate against the 40 cap and the close.
  select * into v_settings from public.nl_event_settings where id = 1 for update;
  perform public.nl_require_registration_open();
  v_team := public.nl_lock_own_team_as_captain();
  if v_team.status <> 'forming' then
    perform public.nl_raise('NL_TEAM_NOT_FORMING');
  end if;
  if coalesce(p_commitment, false) is false then
    perform public.nl_raise('NL_COMMITMENT_REQUIRED', 'commitment');
  end if;
  v_count := public.nl_member_count(v_team.id);
  if v_count < v_settings.min_team_size then
    perform public.nl_raise('NL_TEAM_TOO_SMALL');
  end if;
  if public.nl_registered_count() >= v_settings.max_teams then
    perform public.nl_raise('NL_REGISTRATION_FULL');
  end if;
  update public.nl_teams set
    status = 'registered', committed_at = now(), committed_by = v_uid,
    registered_at = now(), registered_via = 'commit', updated_at = now()
  where id = v_team.id
  returning * into v_team;
  return v_team;
end;
$$;

-- R1.team.auto-register-at-close: run by pg_cron every minute; does nothing
-- before the close and only once after it.
create function public.nl_close_registration()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.nl_event_settings;
  v_free int;
  v_team record;
begin
  select * into v_settings from public.nl_event_settings where id = 1 for update;
  if now() <= v_settings.registration_closes_at then
    return 'not_yet';
  end if;
  if v_settings.registration_closed_processed_at is not null then
    return 'already_done';
  end if;
  v_free := greatest(v_settings.max_teams - public.nl_registered_count(), 0);
  for v_team in
    select t.id, public.nl_member_count(t.id) as members
    from public.nl_teams t
    where t.status = 'forming'
    order by t.min_size_reached_at nulls last, t.created_at, t.id
    for update of t
  loop
    if v_team.members >= v_settings.min_team_size and v_free > 0 then
      update public.nl_teams set
        status = 'registered', registered_via = 'auto_at_close',
        registered_at = now(), updated_at = now()
      where id = v_team.id;
      v_free := v_free - 1;
    else
      update public.nl_teams set status = 'not_participating', open_to_members = false, updated_at = now()
      where id = v_team.id;
    end if;
  end loop;
  update public.nl_team_requests set status = 'cancelled', responded_at = now() where status = 'pending';
  update public.nl_finder_cards set is_published = false, updated_at = now() where is_published;
  update public.nl_event_settings set registration_closed_processed_at = now() where id = 1;
  perform public.nl_audit('registration.close', 'nl_event_settings', '1', null,
    jsonb_build_object('registered', public.nl_registered_count()), null);
  return 'done';
end;
$$;

-- R1.team.registration-status: public counter, no team data.
create function public.nl_registration_status()
returns table (registered int, max_teams int, state text, opens_at timestamptz, closes_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.nl_registered_count(),
    s.max_teams,
    case
      when now() < s.registration_opens_at then 'not_open'
      when now() > s.registration_closes_at then 'closed'
      when public.nl_registered_count() >= s.max_teams then 'full'
      else 'open'
    end,
    s.registration_opens_at,
    s.registration_closes_at
  from public.nl_event_settings s
  where s.id = 1;
$$;

-- R1.profile.privacy: teammates see only safe columns.
create function public.nl_team_roster(p_team_id uuid)
returns table (
  user_id uuid, full_name text, university text,
  background public.nl_background, member_role public.nl_member_role, joined_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.nl_team_id_of(auth.uid()) = p_team_id or public.nl_is_admin()) then
    perform public.nl_raise('NL_NOT_A_MEMBER');
  end if;
  return query
    select p.user_id, p.full_name, p.university, p.background, m.member_role, m.joined_at
    from public.nl_team_members m
    join public.nl_profiles p on p.user_id = m.user_id
    where m.team_id = p_team_id
    order by m.member_role, m.joined_at;
end;
$$;

-- ---------------------------------------------------------------- admin team edits

create function public.nl_admin_add_member(p_team_id uuid, p_user_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
begin
  if not exists (select 1 from public.nl_profiles p where p.user_id = p_user_id) then
    perform public.nl_raise('NL_PROFILE_REQUIRED');
  end if;
  perform public.nl_add_member(p_team_id, p_user_id, 'admin');
  perform public.nl_audit('team.member.add', 'nl_teams', p_team_id::text,
    null, jsonb_build_object('user_id', p_user_id), v_reason);
end;
$$;

create function public.nl_admin_remove_member(p_team_id uuid, p_user_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_role public.nl_member_role;
begin
  perform 1 from public.nl_teams where id = p_team_id for update;
  select m.member_role into v_role from public.nl_team_members m
  where m.team_id = p_team_id and m.user_id = p_user_id;
  if v_role is null then
    perform public.nl_raise('NL_NOT_A_MEMBER');
  end if;
  if v_role = 'captain' then
    perform public.nl_raise('NL_CANNOT_REMOVE_CAPTAIN');
  end if;
  delete from public.nl_team_members where team_id = p_team_id and user_id = p_user_id;
  if now() <= (select s.registration_closes_at from public.nl_event_settings s where s.id = 1) then
    perform public.nl_after_member_left(p_team_id);
  end if;
  perform public.nl_audit('team.member.remove', 'nl_teams', p_team_id::text,
    jsonb_build_object('user_id', p_user_id), null, v_reason);
end;
$$;

create function public.nl_admin_move_member(p_user_id uuid, p_to_team_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_from uuid := public.nl_team_id_of(p_user_id);
begin
  if v_from is null then
    perform public.nl_raise('NL_NOT_A_MEMBER');
  end if;
  if exists (select 1 from public.nl_team_members m
             where m.user_id = p_user_id and m.member_role = 'captain') then
    perform public.nl_raise('NL_CANNOT_REMOVE_CAPTAIN');
  end if;
  -- Lock both teams in id order to avoid deadlocks between two moves.
  perform 1 from public.nl_teams where id in (v_from, p_to_team_id) order by id for update;
  delete from public.nl_team_members where team_id = v_from and user_id = p_user_id;
  perform public.nl_add_member(p_to_team_id, p_user_id, 'admin');
  if now() <= (select s.registration_closes_at from public.nl_event_settings s where s.id = 1) then
    perform public.nl_after_member_left(v_from);
  end if;
  perform public.nl_audit('team.member.move', 'nl_team_members', p_user_id::text,
    jsonb_build_object('team_id', v_from), jsonb_build_object('team_id', p_to_team_id), v_reason);
end;
$$;

create function public.nl_admin_set_captain(p_team_id uuid, p_user_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_old uuid;
begin
  perform 1 from public.nl_teams where id = p_team_id for update;
  if not exists (select 1 from public.nl_team_members m where m.team_id = p_team_id and m.user_id = p_user_id) then
    perform public.nl_raise('NL_NOT_A_MEMBER');
  end if;
  select m.user_id into v_old from public.nl_team_members m
  where m.team_id = p_team_id and m.member_role = 'captain';
  update public.nl_team_members set member_role = 'member' where team_id = p_team_id and member_role = 'captain';
  update public.nl_team_members set member_role = 'captain' where team_id = p_team_id and user_id = p_user_id;
  update public.nl_teams set captain_since = now(), updated_at = now() where id = p_team_id;
  perform public.nl_audit('team.captain.set', 'nl_teams', p_team_id::text,
    jsonb_build_object('captain', v_old), jsonb_build_object('captain', p_user_id), v_reason);
end;
$$;

-- ---------------------------------------------------------------- Team Finder

create function public.nl_set_team_openness(p_open boolean, p_looking_for text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.nl_teams;
  v_text text := nullif(btrim(coalesce(p_looking_for, '')), '');
begin
  perform public.nl_require_finder_open();
  v_team := public.nl_lock_own_team_as_captain();
  if v_team.status not in ('forming', 'registered') then
    perform public.nl_raise('NL_TEAM_LOCKED');
  end if;
  if char_length(v_text) > 200 then
    perform public.nl_raise('NL_INVALID_FIELD', 'looking_for');
  end if;
  if p_open and public.nl_member_count(v_team.id) >= 4 then
    perform public.nl_raise('NL_TEAM_FULL');
  end if;
  update public.nl_teams set open_to_members = coalesce(p_open, false), looking_for = v_text, updated_at = now()
  where id = v_team.id;
end;
$$;

create function public.nl_save_finder_card(p_intro text, p_published boolean)
returns public.nl_finder_cards
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_intro text := btrim(coalesce(p_intro, ''));
  v_row public.nl_finder_cards;
begin
  perform public.nl_require_finder_open();
  if public.nl_team_id_of(v_uid) is not null then
    perform public.nl_raise('NL_ALREADY_IN_TEAM');
  end if;
  if char_length(v_intro) > 140 then
    perform public.nl_raise('NL_INVALID_FIELD', 'intro');
  end if;
  insert into public.nl_finder_cards (user_id, intro, is_published, updated_at)
  values (v_uid, v_intro, coalesce(p_published, false), now())
  on conflict (user_id) do update
    set intro = excluded.intro, is_published = excluded.is_published, updated_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

create function public.nl_finder_list_people()
returns table (
  user_id uuid, full_name text, university text,
  background public.nl_background, intro text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
begin
  perform public.nl_require_finder_open();
  return query
    select p.user_id, p.full_name, p.university, p.background, c.intro
    from public.nl_finder_cards c
    join public.nl_profiles p on p.user_id = c.user_id
    where c.is_published
      and c.user_id <> v_uid
      and not exists (select 1 from public.nl_team_members m where m.user_id = c.user_id)
    order by c.updated_at desc;
end;
$$;

create function public.nl_finder_list_teams()
returns table (
  team_id uuid, name text, member_count int,
  backgrounds public.nl_background[], looking_for text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.nl_require_participant();
  perform public.nl_require_finder_open();
  return query
    select t.id, t.name, count(m.user_id)::int,
      array_agg(p.background order by p.background), t.looking_for
    from public.nl_teams t
    join public.nl_team_members m on m.team_id = t.id
    join public.nl_profiles p on p.user_id = m.user_id
    where t.open_to_members and t.status in ('forming', 'registered')
    group by t.id
    having count(m.user_id) < 4
    order by t.updated_at desc;
end;
$$;

create function public.nl_send_team_request(p_team_id uuid default null, p_user_id uuid default null, p_message text default null)
returns public.nl_team_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_msg text := nullif(btrim(coalesce(p_message, '')), '');
  v_team public.nl_teams;
  v_row public.nl_team_requests;
begin
  perform public.nl_require_finder_open();
  perform public.nl_require_registration_open();
  if char_length(v_msg) > 280 then
    perform public.nl_raise('NL_INVALID_FIELD', 'message');
  end if;
  if p_team_id is not null then
    -- A solo asks to join an open team (R2.finder.request-to-join).
    if public.nl_team_id_of(v_uid) is not null then
      perform public.nl_raise('NL_ALREADY_IN_TEAM');
    end if;
    select * into v_team from public.nl_teams where id = p_team_id;
    if v_team.id is null or not v_team.open_to_members
       or v_team.status not in ('forming', 'registered') then
      perform public.nl_raise('NL_TEAM_NOT_OPEN');
    end if;
    if public.nl_member_count(v_team.id) >= 4 then
      perform public.nl_raise('NL_TEAM_FULL');
    end if;
    begin
      insert into public.nl_team_requests (team_id, user_id, direction, message, created_by)
      values (v_team.id, v_uid, 'user_to_team', v_msg, v_uid)
      returning * into v_row;
    exception when unique_violation then
      perform public.nl_raise('NL_REQUEST_EXISTS');
    end;
  else
    -- A captain invites a published solo (R2.finder.invite-solo).
    v_team := public.nl_lock_own_team_as_captain();
    if v_team.status not in ('forming', 'registered') then
      perform public.nl_raise('NL_TEAM_LOCKED');
    end if;
    if public.nl_member_count(v_team.id) >= 4 then
      perform public.nl_raise('NL_TEAM_FULL');
    end if;
    if not exists (
      select 1 from public.nl_finder_cards c
      where c.user_id = p_user_id and c.is_published
    ) or public.nl_team_id_of(p_user_id) is not null then
      perform public.nl_raise('NL_PERSON_NOT_AVAILABLE');
    end if;
    begin
      insert into public.nl_team_requests (team_id, user_id, direction, message, created_by)
      values (v_team.id, p_user_id, 'team_to_user', v_msg, v_uid)
      returning * into v_row;
    exception when unique_violation then
      perform public.nl_raise('NL_REQUEST_EXISTS');
    end;
  end if;
  return v_row;
end;
$$;

create function public.nl_respond_team_request(p_request_id uuid, p_accept boolean)
returns public.nl_team_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_req public.nl_team_requests;
  v_is_captain boolean;
begin
  perform public.nl_require_finder_open();
  if p_accept then
    perform public.nl_require_registration_open();
  end if;
  -- Lock order settings → team → request, the same as joining by code
  -- (nl_add_member locks the team, then nl_after_join updates requests).
  perform 1 from public.nl_teams t
  where t.id = (select r.team_id from public.nl_team_requests r where r.id = p_request_id)
  for update;
  select * into v_req from public.nl_team_requests where id = p_request_id for update;
  if v_req.id is null or v_req.status <> 'pending' then
    perform public.nl_raise('NL_REQUEST_NOT_PENDING');
  end if;
  v_is_captain := exists (
    select 1 from public.nl_team_members m
    where m.team_id = v_req.team_id and m.user_id = v_uid and m.member_role = 'captain'
  );
  if (v_req.direction = 'user_to_team' and not v_is_captain)
     or (v_req.direction = 'team_to_user' and v_req.user_id <> v_uid) then
    perform public.nl_raise('NL_NOT_ALLOWED');
  end if;
  update public.nl_team_requests set
    status = case when p_accept then 'accepted' else 'declined' end::public.nl_request_status,
    responded_by = v_uid, responded_at = now()
  where id = v_req.id
  returning * into v_req;
  if p_accept then
    perform public.nl_add_member(
      v_req.team_id, v_req.user_id,
      case when v_req.direction = 'user_to_team' then 'request' else 'invite' end::public.nl_join_source
    );
  end if;
  return v_req;
end;
$$;

create function public.nl_cancel_team_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
begin
  update public.nl_team_requests set status = 'cancelled', responded_by = v_uid, responded_at = now()
  where id = p_request_id and created_by = v_uid and status = 'pending';
  if not found then
    perform public.nl_raise('NL_REQUEST_NOT_PENDING');
  end if;
end;
$$;

-- Requests involving the caller or the caller's team, with safe display data.
create function public.nl_my_team_requests()
returns table (
  id uuid, direction public.nl_request_direction, status public.nl_request_status,
  team_id uuid, team_name text, user_id uuid, full_name text, university text,
  background public.nl_background, message text, created_at timestamptz, is_mine boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_team uuid := public.nl_team_id_of(v_uid);
begin
  return query
    select r.id, r.direction, r.status, r.team_id, t.name, r.user_id, p.full_name,
      p.university, p.background, r.message, r.created_at, r.created_by = v_uid
    from public.nl_team_requests r
    join public.nl_teams t on t.id = r.team_id
    join public.nl_profiles p on p.user_id = r.user_id
    where r.status = 'pending' and (r.user_id = v_uid or r.team_id = v_team)
    order by r.created_at desc;
end;
$$;

-- ---------------------------------------------------------------- RLS

alter table public.nl_teams enable row level security;
alter table public.nl_team_members enable row level security;
alter table public.nl_finder_cards enable row level security;
alter table public.nl_team_requests enable row level security;

create policy nl_teams_read on public.nl_teams
  for select to authenticated
  using (id = public.nl_team_id_of(auth.uid()) or public.nl_is_admin());

create policy nl_team_members_read on public.nl_team_members
  for select to authenticated
  using (user_id = auth.uid() or team_id = public.nl_team_id_of(auth.uid()) or public.nl_is_admin());

create policy nl_finder_cards_read on public.nl_finder_cards
  for select to authenticated
  using (user_id = auth.uid() or public.nl_is_admin());

create policy nl_team_requests_read on public.nl_team_requests
  for select to authenticated
  using (user_id = auth.uid() or team_id = public.nl_team_id_of(auth.uid()) or public.nl_is_admin());

revoke insert, update, delete, truncate on
  public.nl_teams, public.nl_team_members, public.nl_finder_cards, public.nl_team_requests
  from anon, authenticated;
grant select on
  public.nl_teams, public.nl_team_members, public.nl_finder_cards, public.nl_team_requests
  to authenticated;

-- ---------------------------------------------------------------- grants

grant execute on function
  public.nl_team_id_of(uuid),
  public.nl_create_team(text),
  public.nl_join_team(text),
  public.nl_leave_team(boolean),
  public.nl_remove_member(uuid),
  public.nl_transfer_captain(uuid),
  public.nl_regenerate_invite_code(),
  public.nl_commit_team(boolean),
  public.nl_team_roster(uuid),
  public.nl_admin_add_member(uuid, uuid, text),
  public.nl_admin_remove_member(uuid, uuid, text),
  public.nl_admin_move_member(uuid, uuid, text),
  public.nl_admin_set_captain(uuid, uuid, text),
  public.nl_set_team_openness(boolean, text),
  public.nl_save_finder_card(text, boolean),
  public.nl_finder_list_people(),
  public.nl_finder_list_teams(),
  public.nl_send_team_request(uuid, uuid, text),
  public.nl_respond_team_request(uuid, boolean),
  public.nl_cancel_team_request(uuid),
  public.nl_my_team_requests()
  to authenticated;

grant execute on function public.nl_registration_status() to anon, authenticated;

-- ---------------------------------------------------------------- schedule

create extension if not exists pg_cron;

select cron.schedule('nl-close-registration', '* * * * *', 'select public.nl_close_registration()');
