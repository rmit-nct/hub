-- Limits against guessing and flooding (Phase 5 security check).

-- ---------------------------------------------------------------- invite codes
-- R1.team.create: 8 random characters. With 4, a team among 40 was found in
-- about half a minute of guessing.
alter table public.nl_teams drop constraint if exists nl_teams_invite_code_check;

create or replace function public.nl_new_invite_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_bytes bytea;
  v_code text;
begin
  loop
    v_bytes := extensions.gen_random_bytes(8);
    v_code := 'NEO-';
    for i in 0..7 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 31) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.nl_teams t where t.invite_code = v_code);
  end loop;
  return v_code;
end;
$$;

update public.nl_teams set invite_code = public.nl_new_invite_code();
alter table public.nl_teams add constraint nl_teams_invite_code_check
  check (invite_code ~ '^NEO-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$');

-- ---------------------------------------------------------------- uploads
-- R4.submit.file-limit: at most 10 stored files per team and checkpoint. A
-- trigger, because an upload through a signed link skips the row policy.
create function public.nl_limit_submission_files()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_folder text := split_part(new.name, '/', 1) || '/' || split_part(new.name, '/', 2) || '/';
begin
  -- Uploads of one team wait for each other, so the count is exact.
  perform pg_advisory_xact_lock(hashtextextended('nl-submissions/' || v_folder, 0));
  if (select count(*) from storage.objects o
        where o.bucket_id = 'nl-submissions' and starts_with(o.name, v_folder)) >= 10 then
    perform public.nl_raise('NL_FILE_LIMIT');
  end if;
  return new;
end;
$$;

create trigger nl_limit_submission_files
  before insert on storage.objects
  for each row when (new.bucket_id = 'nl-submissions')
  execute function public.nl_limit_submission_files();

-- ---------------------------------------------------------------- sign-in
-- R1.auth.sign-in-limit: 10 wrong passwords per email in 15 minutes. Counted
-- by email, never by address: the venue shares one. Stored as a hash, since
-- people also type addresses that have no account.
create table public.nl_sign_in_tries (
  email_hash text primary key,
  tries int not null,
  started_at timestamptz not null default now()
);
alter table public.nl_sign_in_tries enable row level security;
revoke all on public.nl_sign_in_tries from anon, authenticated;

-- Counts a try before the password is checked, so tries sent together cannot
-- slip past the limit; false when this one is over it.
create function public.nl_sign_in_try(p_email text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old constant timestamptz := now() - interval '15 minutes';
  v_tries int;
begin
  delete from public.nl_sign_in_tries where email_hash in (
    select t.email_hash from public.nl_sign_in_tries t
    where t.started_at <= v_old for update skip locked);
  insert into public.nl_sign_in_tries as t (email_hash, tries)
    values (encode(extensions.digest(lower(btrim(p_email)), 'sha256'), 'hex'), 1)
    on conflict (email_hash) do update set
      tries = case when t.started_at <= v_old then 1 else t.tries + 1 end,
      started_at = case when t.started_at <= v_old then now() else t.started_at end
    returning tries into v_tries;
  return v_tries <= 10;
end;
$$;

-- After the check: signed in (or a new password set) forgets the tries; an
-- answer that says nothing about the password gives this try back.
create function public.nl_sign_in_settle(p_email text, p_signed_in boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text := encode(extensions.digest(lower(btrim(p_email)), 'sha256'), 'hex');
begin
  if p_signed_in then
    delete from public.nl_sign_in_tries where email_hash = v_hash;
  else
    update public.nl_sign_in_tries set tries = greatest(tries - 1, 0) where email_hash = v_hash;
  end if;
end;
$$;

grant execute on function public.nl_sign_in_try(text), public.nl_sign_in_settle(text, boolean)
  to service_role;
