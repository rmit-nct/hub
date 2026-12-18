-- NEO League foundation and identity (R1.auth, R1.profile, R1.staff).
-- Design: tables only have SELECT policies; every write goes through a
-- SECURITY DEFINER function that checks role, rules and the server clock in
-- one transaction and raises a stable NL_* error code (message) with the
-- failing field in DETAIL when relevant.

create extension if not exists pgcrypto with schema extensions;

-- Functions are private by default; each migration grants its RPCs explicitly.
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;

-- ---------------------------------------------------------------- enums

create type public.nl_background as enum ('tech', 'business', 'design', 'other');
create type public.nl_staff_role as enum ('admin', 'judge');

-- ---------------------------------------------------------------- settings

create table public.nl_event_settings (
  id int primary key default 1 check (id = 1),
  registration_opens_at timestamptz not null default '2027-02-22 00:00:00+07',
  registration_closes_at timestamptz not null default '2027-04-04 23:59:59+07',
  finder_opens_at timestamptz not null default '2027-02-22 00:00:00+07',
  finder_closes_at timestamptz not null default '2027-04-04 23:59:59+07',
  withdraw_deadline_at timestamptz not null default '2027-04-12 23:59:59+07',
  reinstate_until_at timestamptz not null default '2027-04-12 23:59:59+07',
  match_draft_at timestamptz not null default '2027-04-05 00:00:00+07',
  match_accept_until_at timestamptz not null default '2027-04-07 23:59:59+07',
  max_teams int not null default 40 check (max_teams > 0),
  min_team_size int not null default 3,
  max_team_size int not null default 4,
  commitment_text text not null default
    'Our team commits to attend Hackathon Day on 17 April 2027 and will withdraw on the platform by 12 April if we cannot.',
  consent_version text not null default '2027-1',
  -- University list (D9): supplied by the owner; "Other" is always allowed.
  universities text[] not null default '{}',
  -- Set once by nl_close_registration (D12) so the closing job is idempotent.
  registration_closed_processed_at timestamptz,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

insert into public.nl_event_settings (id) values (1);

-- ---------------------------------------------------------------- profiles

create table public.nl_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null
    check (char_length(full_name) between 2 and 100 and full_name = btrim(full_name)),
  university text not null
    check (char_length(university) between 2 and 120 and university = btrim(university)),
  university_is_other boolean not null default false,
  student_id text not null check (student_id ~ '^[A-Z0-9]{3,20}$'),
  background public.nl_background not null,
  is_adult_confirmed boolean not null check (is_adult_confirmed),
  is_undergrad_confirmed boolean not null check (is_undergrad_confirmed),
  consent_at timestamptz not null,
  consent_version text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- D10: one profile per (university, student ID), ignoring case and spacing.
create unique index nl_profiles_student_key
  on public.nl_profiles (lower(regexp_replace(university, '\s+', ' ', 'g')), student_id);

-- ---------------------------------------------------------------- staff

create table public.nl_staff (
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.nl_staff_role not null,
  granted_by uuid,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.nl_staff_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(btrim(email)) and email like '%@%'),
  role public.nl_staff_role not null,
  invited_by uuid,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  claimed_by uuid
);

create unique index nl_staff_invites_pending_key
  on public.nl_staff_invites (email, role) where claimed_at is null;

-- ---------------------------------------------------------------- audit log

create table public.nl_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  target_table text,
  target_id text,
  before jsonb,
  after jsonb,
  reason text,
  at timestamptz not null default now()
);

create function public.nl_audit_log_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'NL_AUDIT_APPEND_ONLY' using errcode = 'P0001';
end;
$$;

create trigger nl_audit_log_append_only
  before update or delete on public.nl_audit_log
  for each row execute function public.nl_audit_log_append_only();

-- ---------------------------------------------------------------- helpers

create function public.nl_raise(p_code text, p_detail text default null)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_detail is null then
    raise exception '%', p_code using errcode = 'P0001';
  end if;
  raise exception '%', p_code using errcode = 'P0001', detail = p_detail;
end;
$$;

create function public.nl_is_admin(p_user uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.nl_staff s where s.user_id = p_user and s.role = 'admin'
  );
$$;

create function public.nl_is_staff(p_user uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.nl_staff s where s.user_id = p_user);
$$;

create function public.nl_audit(
  p_action text,
  p_target_table text,
  p_target_id text,
  p_before jsonb,
  p_after jsonb,
  p_reason text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.nl_audit_log (actor_id, action, target_table, target_id, before, after, reason)
  values (auth.uid(), p_action, p_target_table, p_target_id, p_before, p_after, p_reason);
$$;

-- Signed-in caller, or NL_NOT_SIGNED_IN.
create function public.nl_require_user()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    perform public.nl_raise('NL_NOT_SIGNED_IN');
  end if;
  return v_uid;
end;
$$;

-- Caller with a participant profile (R1.profile.required-before-anything).
create function public.nl_require_participant()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_user();
begin
  if not exists (select 1 from public.nl_profiles p where p.user_id = v_uid) then
    perform public.nl_raise('NL_PROFILE_REQUIRED');
  end if;
  return v_uid;
end;
$$;

create function public.nl_require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_user();
begin
  if not public.nl_is_admin(v_uid) then
    perform public.nl_raise('NL_NOT_ADMIN');
  end if;
  return v_uid;
end;
$$;

create function public.nl_require_reason(p_reason text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_reason is null or char_length(btrim(p_reason)) < 3 then
    perform public.nl_raise('NL_REASON_REQUIRED', 'reason');
  end if;
  return btrim(p_reason);
end;
$$;

-- Normalised profile fields; raises NL_INVALID_FIELD naming the field.
create function public.nl_validate_profile(
  p_full_name text,
  p_university text,
  p_university_is_other boolean,
  p_student_id text,
  p_background public.nl_background
)
returns table (full_name text, university text, student_id text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_full_name, '')), '\s+', ' ', 'g');
  v_uni text := regexp_replace(btrim(coalesce(p_university, '')), '\s+', ' ', 'g');
  v_sid text := upper(regexp_replace(coalesce(p_student_id, ''), '\s+', '', 'g'));
  v_list text[];
begin
  if char_length(v_name) not between 2 and 100 then
    perform public.nl_raise('NL_INVALID_FIELD', 'full_name');
  end if;
  if char_length(v_uni) not between 2 and 120 then
    perform public.nl_raise('NL_INVALID_FIELD', 'university');
  end if;
  select s.universities into v_list from public.nl_event_settings s where s.id = 1;
  if not coalesce(p_university_is_other, false)
     and cardinality(v_list) > 0
     and not (v_uni = any (v_list)) then
    perform public.nl_raise('NL_INVALID_FIELD', 'university');
  end if;
  if v_sid !~ '^[A-Z0-9]{3,20}$' then
    perform public.nl_raise('NL_INVALID_FIELD', 'student_id');
  end if;
  if p_background is null then
    perform public.nl_raise('NL_INVALID_FIELD', 'background');
  end if;
  return query select v_name, v_uni, v_sid;
end;
$$;

-- ---------------------------------------------------------------- RPCs

-- R1.profile.*: create or update the caller's own profile.
create function public.nl_upsert_profile(
  p_full_name text,
  p_university text,
  p_university_is_other boolean,
  p_student_id text,
  p_background public.nl_background,
  p_is_adult boolean,
  p_is_undergrad boolean,
  p_consent boolean
)
returns public.nl_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_user();
  v_settings public.nl_event_settings;
  v_clean record;
  v_existing public.nl_profiles;
  v_row public.nl_profiles;
begin
  if public.nl_is_staff(v_uid) then
    perform public.nl_raise('NL_STAFF_CANNOT_PARTICIPATE');
  end if;
  select * into v_settings from public.nl_event_settings where id = 1 for share;
  if now() < v_settings.registration_opens_at then
    perform public.nl_raise('NL_REGISTRATION_NOT_OPEN');
  end if;
  if now() > v_settings.registration_closes_at
     or v_settings.registration_closed_processed_at is not null then
    perform public.nl_raise('NL_LOCKED');
  end if;

  select * into v_clean
  from public.nl_validate_profile(p_full_name, p_university, p_university_is_other, p_student_id, p_background);

  if coalesce(p_is_adult, false) is false then
    perform public.nl_raise('NL_INVALID_FIELD', 'is_adult_confirmed');
  end if;
  if coalesce(p_is_undergrad, false) is false then
    perform public.nl_raise('NL_INVALID_FIELD', 'is_undergrad_confirmed');
  end if;

  select * into v_existing from public.nl_profiles where user_id = v_uid;

  begin
    if v_existing.user_id is null then
      if coalesce(p_consent, false) is false then
        perform public.nl_raise('NL_INVALID_FIELD', 'consent');
      end if;
      insert into public.nl_profiles (
        user_id, email, full_name, university, university_is_other, student_id,
        background, is_adult_confirmed, is_undergrad_confirmed, consent_at, consent_version
      )
      select v_uid, lower(u.email), v_clean.full_name, v_clean.university,
        coalesce(p_university_is_other, false), v_clean.student_id, p_background,
        true, true, now(), v_settings.consent_version
      from auth.users u
      where u.id = v_uid
      returning * into v_row;
    else
      update public.nl_profiles set
        full_name = v_clean.full_name,
        university = v_clean.university,
        university_is_other = coalesce(p_university_is_other, false),
        student_id = v_clean.student_id,
        background = p_background,
        updated_at = now()
      where user_id = v_uid
      returning * into v_row;
    end if;
  exception when unique_violation then
    perform public.nl_raise('NL_STUDENT_ID_TAKEN', 'student_id');
  end;

  return v_row;
end;
$$;

-- R1.staff.invite-by-email: apply pending invites for the caller's email.
create function public.nl_claim_staff_invites()
returns setof public.nl_staff_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_user();
  v_email text;
  v_invite public.nl_staff_invites;
begin
  select lower(u.email) into v_email from auth.users u where u.id = v_uid;
  for v_invite in
    select * from public.nl_staff_invites i
    where i.email = v_email and i.claimed_at is null
    for update
  loop
    if exists (select 1 from public.nl_profiles p where p.user_id = v_uid) then
      perform public.nl_raise('NL_STAFF_CANNOT_PARTICIPATE');
    end if;
    insert into public.nl_staff (user_id, role, granted_by)
    values (v_uid, v_invite.role, v_invite.invited_by)
    on conflict do nothing;
    update public.nl_staff_invites
      set claimed_at = now(), claimed_by = v_uid
      where id = v_invite.id;
    perform public.nl_audit(
      'staff.claim', 'nl_staff_invites', v_invite.id::text,
      null, jsonb_build_object('email', v_email, 'role', v_invite.role), null
    );
  end loop;
  return query select s.role from public.nl_staff s where s.user_id = v_uid;
end;
$$;

-- Admin: invite an email as judge or admin.
create function public.nl_admin_invite_staff(
  p_email text,
  p_role public.nl_staff_role,
  p_reason text
)
returns public.nl_staff_invites
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_row public.nl_staff_invites;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    perform public.nl_raise('NL_INVALID_FIELD', 'email');
  end if;
  begin
    insert into public.nl_staff_invites (email, role, invited_by)
    values (v_email, p_role, v_admin)
    returning * into v_row;
  exception when unique_violation then
    perform public.nl_raise('NL_INVITE_EXISTS', 'email');
  end;
  perform public.nl_audit(
    'staff.invite', 'nl_staff_invites', v_row.id::text,
    null, jsonb_build_object('email', v_email, 'role', p_role), v_reason
  );
  return v_row;
end;
$$;

-- Admin: edit a participant's profile at any time (R1.profile.edit-until-lock).
create function public.nl_admin_update_profile(
  p_user_id uuid,
  p_full_name text,
  p_university text,
  p_university_is_other boolean,
  p_student_id text,
  p_background public.nl_background,
  p_reason text
)
returns public.nl_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_clean record;
  v_before public.nl_profiles;
  v_row public.nl_profiles;
begin
  select * into v_before from public.nl_profiles where user_id = p_user_id for update;
  if v_before.user_id is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  select * into v_clean
  from public.nl_validate_profile(p_full_name, p_university, p_university_is_other, p_student_id, p_background);
  begin
    update public.nl_profiles set
      full_name = v_clean.full_name,
      university = v_clean.university,
      university_is_other = coalesce(p_university_is_other, false),
      student_id = v_clean.student_id,
      background = p_background,
      updated_at = now()
    where user_id = p_user_id
    returning * into v_row;
  exception when unique_violation then
    perform public.nl_raise('NL_STUDENT_ID_TAKEN', 'student_id');
  end;
  perform public.nl_audit(
    'profile.admin_update', 'nl_profiles', p_user_id::text,
    to_jsonb(v_before) - 'email', to_jsonb(v_row) - 'email', v_reason
  );
  return v_row;
end;
$$;

-- Admin: change event settings (dates, cap, text, university list).
create function public.nl_admin_update_settings(p_patch jsonb, p_reason text)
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
    max_teams, commitment_text, consent_version, universities, updated_at, updated_by
  ) = (
    select r.registration_opens_at, r.registration_closes_at, r.finder_opens_at, r.finder_closes_at,
      r.withdraw_deadline_at, r.reinstate_until_at, r.match_draft_at, r.match_accept_until_at,
      r.max_teams, r.commitment_text, r.consent_version, r.universities, now(), v_admin
    from jsonb_populate_record(v_before, p_patch) r
  )
  where s.id = 1
  returning * into v_row;
  perform public.nl_audit('settings.update', 'nl_event_settings', '1', to_jsonb(v_before), to_jsonb(v_row), v_reason);
  return v_row;
end;
$$;

-- ---------------------------------------------------------------- RLS

alter table public.nl_event_settings enable row level security;
alter table public.nl_profiles enable row level security;
alter table public.nl_staff enable row level security;
alter table public.nl_staff_invites enable row level security;
alter table public.nl_audit_log enable row level security;

create policy nl_event_settings_read on public.nl_event_settings
  for select to anon, authenticated using (true);

create policy nl_profiles_read on public.nl_profiles
  for select to authenticated
  using (user_id = auth.uid() or public.nl_is_admin());

create policy nl_staff_read on public.nl_staff
  for select to authenticated
  using (user_id = auth.uid() or public.nl_is_admin());

create policy nl_staff_invites_read on public.nl_staff_invites
  for select to authenticated using (public.nl_is_admin());

create policy nl_audit_log_read on public.nl_audit_log
  for select to authenticated using (public.nl_is_admin());

-- ---------------------------------------------------------------- grants

revoke insert, update, delete, truncate on
  public.nl_event_settings, public.nl_profiles, public.nl_staff,
  public.nl_staff_invites, public.nl_audit_log
  from anon, authenticated;

-- Reads are filtered by the RLS policies above.
grant select on public.nl_event_settings to anon, authenticated;
grant select on public.nl_profiles, public.nl_staff, public.nl_staff_invites, public.nl_audit_log
  to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.nl_is_admin(uuid),
  public.nl_is_staff(uuid),
  public.nl_upsert_profile(text, text, boolean, text, public.nl_background, boolean, boolean, boolean),
  public.nl_claim_staff_invites(),
  public.nl_admin_invite_staff(text, public.nl_staff_role, text),
  public.nl_admin_update_profile(uuid, text, text, boolean, text, public.nl_background, text),
  public.nl_admin_update_settings(jsonb, text)
  to authenticated;
