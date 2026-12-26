-- NEO League checkpoint submissions (R4.submit.*). A team has one submission
-- per checkpoint with up to three versions; the last version counts (D15).
-- The official time is the database clock at insert (R4.submit.timestamp).
-- Checks that need the outside world (PDF pages, demo URL) run in the app
-- server, which alone may call nl_submit_checkpoint (service role), so the
-- browser can never claim a file or URL is valid.

-- ---------------------------------------------------------------- storage

-- Private bucket; Storage itself also refuses non-PDF and > 20 MB uploads.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nl-submissions', 'nl-submissions', false, 20971520, array['application/pdf'])
on conflict (id) do update set
  public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------- tables

create table public.nl_submissions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.nl_teams (id) on delete cascade,
  checkpoint_key public.nl_checkpoint_key not null references public.nl_checkpoints (key),
  current_version_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  speed_revoked_at timestamptz,
  speed_revoked_by uuid,
  speed_revoke_reason text,
  unique (team_id, checkpoint_key)
);

create table public.nl_submission_versions (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.nl_submissions (id) on delete cascade,
  version_no int not null check (version_no between 1 and 3),
  submitted_by uuid not null references public.nl_profiles (user_id),
  -- Official time: the moment the database stored it, to the microsecond.
  submitted_at timestamptz not null default clock_timestamp(),
  file_path text,
  file_pages int check (file_pages > 0),
  file_size int check (file_size between 1 and 20971520),
  demo_url text check (demo_url ~ '^https?://'),
  url_check jsonb,
  ai_tools text,
  description text,
  flow_path text,
  flow_size int check (flow_size between 1 and 20971520),
  speed_eligible boolean not null,
  unique (submission_id, version_no)
);

alter table public.nl_submissions
  add constraint nl_submissions_current_fk
  foreign key (current_version_id) references public.nl_submission_versions (id);

-- ---------------------------------------------------------------- helpers

create function public.nl_word_count(p_text text)
returns int
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_length(regexp_split_to_array(btrim(coalesce(p_text, '')), '\s+'), 1), 0)
    - case when btrim(coalesce(p_text, '')) = '' then 1 else 0 end;
$$;

-- The caller's team when it may submit now (R4.submit.gate), else an error.
create function public.nl_require_submitting_team(p_user uuid)
returns public.nl_teams
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_team public.nl_teams;
begin
  if not exists (select 1 from public.nl_profiles p where p.user_id = p_user) then
    perform public.nl_raise('NL_PROFILE_REQUIRED');
  end if;
  select t.* into v_team from public.nl_teams t
    join public.nl_team_members m on m.team_id = t.id
    where m.user_id = p_user;
  if v_team.id is null or v_team.status <> 'registered' then
    perform public.nl_raise('NL_TEAM_NOT_REGISTERED');
  end if;
  if not public.nl_team_is_checked_in(v_team.id) then
    perform public.nl_raise('NL_TEAM_NOT_CHECKED_IN');
  end if;
  return v_team;
end;
$$;

-- Who may open a stored file: the caller's own team, the judges of its
-- submission (Phase 2c extends this) and admins (R4.submit.files-private).
-- It only ever answers about the caller.
create function public.nl_can_read_submission_file(p_path text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_team uuid;
begin
  if v_user is null then
    return false;
  end if;
  if public.nl_is_admin(v_user) then
    return true;
  end if;
  begin
    v_team := split_part(p_path, '/', 1)::uuid;
  exception when invalid_text_representation then
    return false;
  end;
  return public.nl_team_id_of(v_user) = v_team;
end;
$$;

-- Storage upload rule: into the caller's team folder, for a checkpoint that
-- is open right now, while the team may still submit it (R4.submit.gate).
create function public.nl_can_upload_submission_file(p_path text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_team public.nl_teams;
  v_cp public.nl_checkpoints;
begin
  if v_user is null or array_length(string_to_array(p_path, '/'), 1) <> 3 then
    return false;
  end if;
  select t.* into v_team from public.nl_teams t
    join public.nl_team_members m on m.team_id = t.id where m.user_id = v_user;
  if v_team.id is null or v_team.status <> 'registered' or split_part(p_path, '/', 1) <> v_team.id::text
     or not public.nl_team_is_checked_in(v_team.id) then
    return false;
  end if;
  select * into v_cp from public.nl_checkpoints c where c.key::text = split_part(p_path, '/', 2);
  if v_cp.key is null or not public.nl_checkpoint_accepts(v_cp.opens_at, v_cp.closes_at, clock_timestamp()) then
    return false;
  end if;
  return (select count(*) from public.nl_submission_versions v
            join public.nl_submissions s on s.id = v.submission_id
            where s.team_id = v_team.id and s.checkpoint_key = v_cp.key) < 3;
end;
$$;

-- ---------------------------------------------------------------- RPCs

-- Before an upload: may the caller's team submit this checkpoint now, and
-- where does its file go? Returns the team id (the folder of its files).
create function public.nl_submission_prepare(p_key public.nl_checkpoint_key)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_team public.nl_teams := public.nl_require_submitting_team(v_uid);
begin
  perform public.nl_require_checkpoint_open(p_key);
  if (select count(*) from public.nl_submission_versions v
        join public.nl_submissions s on s.id = v.submission_id
        where s.team_id = v_team.id and s.checkpoint_key = p_key) >= 3 then
    perform public.nl_raise('NL_SUBMISSION_LIMIT');
  end if;
  return v_team.id;
end;
$$;

-- R4.submit.*: store a version. Called only by the app server (service role)
-- after it checked the file and the demo URL; p_user is the signed-in member.
create function public.nl_submit_checkpoint(
  p_user uuid,
  p_key public.nl_checkpoint_key,
  p_file_path text,
  p_file_pages int,
  p_file_size int,
  p_demo_url text,
  p_url_check jsonb,
  p_ai_tools text,
  p_description text,
  p_flow_path text,
  p_flow_size int
)
returns public.nl_submission_versions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team public.nl_teams := public.nl_require_submitting_team(p_user);
  v_sub public.nl_submissions;
  v_count int;
  v_reachable boolean;
  v_row public.nl_submission_versions;
  v_words int;
  v_cp public.nl_checkpoints;
  v_at timestamptz;
begin
  perform public.nl_require_checkpoint_open(p_key);

  -- Files must sit in the team's own folder for this checkpoint.
  if p_file_path is not null and p_file_path not like v_team.id::text || '/' || p_key::text || '/%' then
    perform public.nl_raise('NL_INVALID_FIELD', 'file');
  end if;
  if p_flow_path is not null and p_flow_path not like v_team.id::text || '/' || p_key::text || '/%' then
    perform public.nl_raise('NL_INVALID_FIELD', 'flow_file');
  end if;

  if p_key in ('cp1', 'cp2') and p_flow_path is not null then
    perform public.nl_raise('NL_INVALID_FIELD', 'flow_file');
  end if;
  if p_key = 'cp3' and p_file_path is not null then
    perform public.nl_raise('NL_INVALID_FIELD', 'file');
  end if;

  if p_key in ('cp1', 'cp2') then
    if p_file_path is null or p_file_size is null or p_file_pages is null then
      perform public.nl_raise('NL_FIELD_REQUIRED', 'file');
    end if;
    if p_key = 'cp2' and p_file_pages < 5 then
      perform public.nl_raise('NL_TOO_FEW_PAGES', 'file');
    end if;
    v_reachable := true;
  else
    if coalesce(p_demo_url, '') !~ '^https?://[^\s/]+' then
      perform public.nl_raise('NL_FIELD_REQUIRED', 'demo_url');
    end if;
    if coalesce(p_url_check ->> 'allowed', 'false') <> 'true' then
      perform public.nl_raise('NL_URL_NOT_ALLOWED', 'demo_url');
    end if;
    if btrim(coalesce(p_ai_tools, '')) = '' then
      perform public.nl_raise('NL_FIELD_REQUIRED', 'ai_tools');
    end if;
    v_words := public.nl_word_count(p_description);
    if v_words < 100 or v_words > 300 then
      perform public.nl_raise('NL_WORD_COUNT', 'description');
    end if;
    v_reachable := coalesce(p_url_check ->> 'reachable', 'false') = 'true';
  end if;

  -- One row per team and checkpoint, locked so two phones cannot both take
  -- the last of the three attempts.
  insert into public.nl_submissions (team_id, checkpoint_key)
    values (v_team.id, p_key)
    on conflict (team_id, checkpoint_key) do nothing;
  select * into v_sub from public.nl_submissions
    where team_id = v_team.id and checkpoint_key = p_key
    for update;
  -- The official time is read once, after the locks: the window check and
  -- submitted_at use the same instant, so nothing is stamped after the close.
  select * into v_cp from public.nl_checkpoints where key = p_key for share;
  v_at := clock_timestamp();
  if not public.nl_checkpoint_accepts(v_cp.opens_at, v_cp.closes_at, v_at) then
    perform public.nl_raise('NL_CHECKPOINT_CLOSED', p_key::text);
  end if;
  select count(*) into v_count from public.nl_submission_versions where submission_id = v_sub.id;
  if v_count >= 3 then
    perform public.nl_raise('NL_SUBMISSION_LIMIT');
  end if;

  insert into public.nl_submission_versions (
    submission_id, version_no, submitted_by, submitted_at, file_path, file_pages, file_size,
    demo_url, url_check, ai_tools, description, flow_path, flow_size, speed_eligible
  ) values (
    v_sub.id, v_count + 1, p_user, v_at, p_file_path, p_file_pages, p_file_size,
    case when p_key = 'cp3' then btrim(p_demo_url) end,
    case when p_key = 'cp3' then p_url_check end,
    case when p_key = 'cp3' then btrim(p_ai_tools) end,
    case when p_key = 'cp3' then btrim(p_description) end,
    p_flow_path, p_flow_size, v_reachable
  ) returning * into v_row;
  update public.nl_submissions set current_version_id = v_row.id where id = v_sub.id;
  return v_row;
end;
$$;

-- ---------------------------------------------------------------- RLS

alter table public.nl_submissions enable row level security;
alter table public.nl_submission_versions enable row level security;

-- R4.submit.timestamp / status: every member sees the team's submissions.
create policy nl_submissions_read on public.nl_submissions
  for select to authenticated
  using (team_id = public.nl_team_id_of(auth.uid()) or public.nl_is_admin());

create policy nl_submission_versions_read on public.nl_submission_versions
  for select to authenticated
  using (exists (
    select 1 from public.nl_submissions s
    where s.id = submission_id
      and (s.team_id = public.nl_team_id_of(auth.uid()) or public.nl_is_admin())
  ));

-- Storage: a member uploads into the team folder only while the team may
-- submit; reads follow nl_can_read_submission_file (R4.submit.files-private).
create policy nl_submission_files_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'nl-submissions'
    and public.nl_can_upload_submission_file(name)
  );

create policy nl_submission_files_read on storage.objects
  for select to authenticated
  using (bucket_id = 'nl-submissions' and public.nl_can_read_submission_file(name));

revoke insert, update, delete, truncate on public.nl_submissions, public.nl_submission_versions
  from anon, authenticated;
grant select on public.nl_submissions, public.nl_submission_versions to authenticated;

grant execute on function
  public.nl_submission_prepare(public.nl_checkpoint_key),
  public.nl_can_read_submission_file(text),
  public.nl_can_upload_submission_file(text)
  to authenticated;

-- Only the app server (service role) records submissions.
grant execute on function
  public.nl_submit_checkpoint(uuid, public.nl_checkpoint_key, text, int, int, text, jsonb, text, text, text, int)
  to service_role;
