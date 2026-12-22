-- NEO League emails (R3.withdraw.email-members, R3.notify.*, R1.notify.*,
-- R9.notify.outbox) and one-time login codes (R3.checkin.one-time-code).
--
-- Emails are written to an outbox in the same transaction as the event and
-- sent from the database with pg_net to the Resend API. The API key lives in
-- Supabase Vault (secret 'resend_api_key', added by the owner in the
-- dashboard); without it nothing is ever sent, so local and test databases
-- cannot email anyone. Each email carries its outbox id as Resend's
-- Idempotency-Key, so a retry never sends it twice.

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------- settings

alter table public.nl_event_settings
  add column withdraw_reminder_at timestamptz not null default '2027-04-11 09:00:00+07',
  add column checkin_reminder_at timestamptz not null default '2027-04-16 18:00:00+07',
  add column checkin_place text not null default 'RMIT University Vietnam, Saigon South campus (the room is announced on the team page)',
  add column site_url text not null default 'https://rmitneoleague.com';

-- Settings RPC: the same, plus the reminder times, the place and the site URL.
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
    if v_key in ('id', 'registration_closed_processed_at', 'updated_at', 'updated_by', 'final_locked_at') then
      perform public.nl_raise('NL_INVALID_FIELD', v_key);
    end if;
  end loop;
  update public.nl_event_settings s
  set (
    registration_opens_at, registration_closes_at, finder_opens_at, finder_closes_at,
    withdraw_deadline_at, reinstate_until_at, match_draft_at, match_accept_until_at,
    max_teams, commitment_text, consent_version, universities,
    checkin_opens_at, checkin_closes_at, qr_visible_from, freeze_at, reveal_at,
    withdraw_reminder_at, checkin_reminder_at, checkin_place, site_url,
    updated_at, updated_by
  ) = (
    select r.registration_opens_at, r.registration_closes_at, r.finder_opens_at, r.finder_closes_at,
      r.withdraw_deadline_at, r.reinstate_until_at, r.match_draft_at, r.match_accept_until_at,
      r.max_teams, r.commitment_text, r.consent_version, r.universities,
      r.checkin_opens_at, r.checkin_closes_at, r.qr_visible_from, r.freeze_at, r.reveal_at,
      r.withdraw_reminder_at, r.checkin_reminder_at, r.checkin_place, r.site_url,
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
    if v_row.freeze_at is distinct from v_before.freeze_at then
      delete from public.nl_board_snapshots where kind = 'freeze';
    end if;
  end if;
  if v_row.withdraw_reminder_at >= v_row.withdraw_deadline_at then
    perform public.nl_raise('NL_INVALID_FIELD', 'withdraw_reminder_at');
  end if;
  if v_row.checkin_reminder_at >= v_row.checkin_opens_at then
    perform public.nl_raise('NL_INVALID_FIELD', 'checkin_reminder_at');
  end if;
  if v_row.site_url !~ '^https?://[A-Za-z0-9.-]+(:[0-9]+)?$' then
    perform public.nl_raise('NL_INVALID_FIELD', 'site_url');
  end if;
  perform public.nl_audit('settings.update', 'nl_event_settings', '1', to_jsonb(v_before), to_jsonb(v_row), v_reason);
  return v_row;
end;
$$;

-- ---------------------------------------------------------------- outbox

create table public.nl_email_outbox (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  to_email text not null,
  template text not null check (template in ('team_withdrawn', 'team_dissolved', 'withdraw_reminder', 'checkin_reminder')),
  subject text not null,
  body_html text not null,
  created_at timestamptz not null default now(),
  request_id bigint,
  requested_at timestamptz,
  sent_at timestamptz,
  error text,
  attempts int not null default 0,
  -- Set when the outbox gives up (a refusal, or too many tries); admins see
  -- these and can retry them.
  failed_at timestamptz
);
create index nl_email_outbox_pending on public.nl_email_outbox (created_at) where sent_at is null;

create function public.nl_html(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(replace(replace(replace(coalesce(p, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;');
$$;

-- The email for a template; every value is escaped, and links point to the site.
create function public.nl_email_content(p_template text, p_data jsonb)
returns table (subject text, body_html text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_s public.nl_event_settings;
  v_team text := public.nl_html(p_data ->> 'team');
  v_foot text := '<p>NEO League, RMIT NEO Culture Technology Club. Questions: neoculturetechclub.sgs@rmit.edu.vn</p>';
begin
  select * into v_s from public.nl_event_settings where id = 1;
  case p_template
  when 'team_withdrawn' then
    return query select 'Your NEO League team was withdrawn'::text,
      format('<h2>%s was withdrawn</h2><p>Your team %s was withdrawn from NEO League by %s on %s (Vietnam time). Its slot is now free for another team.</p><p>If this is a mistake, contact the organisers before %s.</p>%s',
        v_team, v_team, public.nl_html(p_data ->> 'by'), public.nl_html(p_data ->> 'at'),
        public.nl_html(public.nl_vn_time(v_s.reinstate_until_at)), v_foot);
  when 'team_dissolved' then
    return query select 'Your NEO League team was dissolved'::text,
      format('<h2>%s was dissolved</h2><p>The captain left, so the team %s no longer exists. You can join or create another team while registration is open: <a href="%s/team">%s/team</a>.</p>%s',
        v_team, v_team, v_s.site_url, v_s.site_url, v_foot);
  when 'withdraw_reminder' then
    return query select 'NEO League: can your team still come on 17 April?'::text,
      format('<h2>Hackathon Day is on 17 April</h2><p>Your team %s is registered. If you cannot attend, the captain can withdraw the team on the platform until %s (Vietnam time): <a href="%s/team">%s/team</a>.</p><p>Teams that do not attend without withdrawing may face consequences in future club events.</p>%s',
        v_team, public.nl_html(public.nl_vn_time(v_s.withdraw_deadline_at)), v_s.site_url, v_s.site_url, v_foot);
  when 'checkin_reminder' then
    return query select 'NEO League: check-in tomorrow'::text,
      format('<h2>See you at Hackathon Day</h2><p>Check-in for %s opens at %s at %s. Bring your student card and open your personal QR code on the team page: <a href="%s/team">%s/team</a>.</p><p>One member checking in checks in the whole team.</p>%s',
        v_team, public.nl_html(public.nl_vn_time(v_s.checkin_opens_at)), public.nl_html(v_s.checkin_place),
        v_s.site_url, v_s.site_url, v_foot);
  else
    perform public.nl_raise('NL_INVALID_FIELD', 'template');
  end case;
end;
$$;

-- Queue one email; a second call with the same key does nothing.
create function public.nl_enqueue_email(p_key text, p_user uuid, p_template text, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := (select lower(u.email) from auth.users u where u.id = p_user);
  v_c record;
begin
  if v_email is null then
    return;
  end if;
  select * into v_c from public.nl_email_content(p_template, p_data);
  insert into public.nl_email_outbox (dedupe_key, to_email, template, subject, body_html)
    values (p_key, v_email, p_template, v_c.subject, v_c.body_html)
    on conflict (dedupe_key) do nothing;
end;
$$;

-- R3.withdraw.email-members: every member, when the team becomes withdrawn.
create function public.nl_email_on_withdraw()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid;
  v_by text := coalesce(
    (select p.full_name from public.nl_profiles p where p.user_id = new.withdrawn_by),
    'an organiser');
begin
  for v_member in select m.user_id from public.nl_team_members m where m.team_id = new.id loop
    perform public.nl_enqueue_email(
      'team_withdrawn:' || new.id || ':' || v_member || ':' || coalesce(new.withdrawn_at::text, ''),
      v_member, 'team_withdrawn',
      jsonb_build_object('team', new.name, 'by', v_by, 'at', public.nl_vn_time(new.withdrawn_at)));
  end loop;
  return null;
end;
$$;
create trigger nl_email_withdraw after update of status on public.nl_teams
  for each row when (old.status = 'registered' and new.status = 'withdrawn')
  execute function public.nl_email_on_withdraw();

-- R1.notify.team-dissolved: former members except the captain.
create or replace function public.nl_dissolve_team(p_team uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before jsonb;
  v_name text;
  v_member uuid;
begin
  select to_jsonb(t) || jsonb_build_object(
    'members', (select jsonb_agg(m.user_id) from public.nl_team_members m where m.team_id = t.id)
  ), t.name into v_before, v_name
  from public.nl_teams t where t.id = p_team;
  for v_member in select m.user_id from public.nl_team_members m
                  where m.team_id = p_team and m.member_role <> 'captain' loop
    perform public.nl_enqueue_email('team_dissolved:' || p_team || ':' || v_member,
      v_member, 'team_dissolved', jsonb_build_object('team', v_name));
  end loop;
  delete from public.nl_teams where id = p_team;
  perform public.nl_audit('team.dissolve', 'nl_teams', p_team::text, v_before, null, p_reason);
end;
$$;

-- R3.notify.withdraw-reminders / checkin-reminder: once each, at their time,
-- to members of registered teams (pg_cron every minute).
create function public.nl_enqueue_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.nl_event_settings;
  v_r record;
begin
  select * into v_s from public.nl_event_settings where id = 1;
  if now() >= v_s.withdraw_reminder_at and now() < v_s.withdraw_deadline_at then
    for v_r in select m.user_id, t.name from public.nl_teams t join public.nl_team_members m on m.team_id = t.id
               where t.status = 'registered' loop
      perform public.nl_enqueue_email('withdraw_reminder:' || v_r.user_id,
        v_r.user_id, 'withdraw_reminder', jsonb_build_object('team', v_r.name));
    end loop;
  end if;
  if now() >= v_s.checkin_reminder_at and now() < v_s.checkin_closes_at then
    for v_r in select m.user_id, t.name from public.nl_teams t join public.nl_team_members m on m.team_id = t.id
               where t.status = 'registered' loop
      perform public.nl_enqueue_email('checkin_reminder:' || v_r.user_id,
        v_r.user_id, 'checkin_reminder', jsonb_build_object('team', v_r.name));
    end loop;
  end if;
end;
$$;

-- R9.notify.outbox: send due emails (pg_cron every second, one email per run,
-- within Resend's 2 requests a second). Only with the Vault secret; each row
-- has one request at a time and its outbox id as the Idempotency-Key, so
-- Resend sends it once even if a request is repeated.
create function public.nl_send_due_emails()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
  v_row public.nl_email_outbox;
  v_res record;
  v_n int := 0;
  v_transient boolean;
begin
  -- 1. Record the answers of earlier requests. No answer after 5 minutes
  -- (pg_net lost it) counts as a failed try, so nothing is stuck.
  for v_res in
    select o.id, o.attempts, r.id as response_id, r.status_code, r.content, r.error_msg
    from public.nl_email_outbox o
    left join net._http_response r on r.id = o.request_id
    where o.sent_at is null and o.request_id is not null
      and (r.id is not null or o.requested_at < now() - interval '5 minutes')
    for update of o skip locked
  loop
    if v_res.status_code between 200 and 299 then
      update public.nl_email_outbox set sent_at = now(), error = null, request_id = null where id = v_res.id;
      continue;
    end if;
    -- Busy (429), server errors and lost answers are tried again; any other
    -- refusal (a bad address, a bad key) is final.
    v_transient := v_res.response_id is null or v_res.status_code is null
      or v_res.status_code = 429 or v_res.status_code >= 500;
    update public.nl_email_outbox set request_id = null,
      error = case when v_res.response_id is null then 'No answer from Resend'
        else coalesce(v_res.error_msg, 'HTTP ' || v_res.status_code || ': ' || left(coalesce(v_res.content, ''), 300)) end,
      failed_at = case when not v_transient or v_res.attempts >= 8 then now() end
    where id = v_res.id;
  end loop;

  select ds.decrypted_secret into v_key from vault.decrypted_secrets ds where ds.name = 'resend_api_key';
  if v_key is null or v_key = '' then
    return 0;
  end if;

  -- 2. Send the next waiting email.
  for v_row in
    select * from public.nl_email_outbox
    where sent_at is null and request_id is null and failed_at is null
    order by created_at limit 1
    for update skip locked
  loop
    update public.nl_email_outbox set
      request_id = net.http_post(
        url := 'https://api.resend.com/emails',
        headers := jsonb_build_object(
          'Authorization', 'Bearer ' || v_key,
          'Content-Type', 'application/json',
          'Idempotency-Key', v_row.id::text),
        body := jsonb_build_object(
          'from', 'NEO League <no-reply@rmitneoleague.com>',
          'to', jsonb_build_array(v_row.to_email),
          'subject', v_row.subject,
          'html', v_row.body_html)),
      requested_at = now(), attempts = attempts + 1
    where id = v_row.id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

-- Admins: failed emails, and retry them.
create function public.nl_admin_failed_emails()
returns table (id uuid, to_email text, template text, created_at timestamptz, attempts int, error text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
begin
  return query select o.id, o.to_email, o.template, o.created_at, o.attempts, o.error
    from public.nl_email_outbox o where o.sent_at is null and o.failed_at is not null
    order by o.created_at desc limit 100;
end;
$$;

create function public.nl_admin_retry_emails()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_n int;
begin
  update public.nl_email_outbox set attempts = 0, error = null, failed_at = null
    where sent_at is null and failed_at is not null and request_id is null;
  get diagnostics v_n = row_count;
  perform public.nl_audit('email.retry', 'nl_email_outbox', null, null, jsonb_build_object('emails', v_n), null);
  return v_n;
end;
$$;

-- ---------------------------------------------------------------- one-time codes

create table public.nl_login_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null unique,
  issued_by uuid not null,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

-- R3.checkin.one-time-code (D30): an admin issues a code for one participant
-- on Hackathon Day; it is shown once, works once, for 30 minutes.
create function public.nl_admin_issue_login_code(p_email text, p_reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_s public.nl_event_settings;
  v_code text;
  v_user uuid;
begin
  select * into v_s from public.nl_event_settings where id = 1;
  if now() < v_s.checkin_opens_at or now() > v_s.checkin_closes_at then
    perform public.nl_raise('NL_CHECKIN_CLOSED');
  end if;
  select p.user_id into v_user from public.nl_profiles p join auth.users u on u.id = p.user_id
    where lower(u.email) = lower(trim(p_email));
  if v_user is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  v_code := public.nl_new_checkin_code();
  insert into public.nl_login_codes (user_id, code_hash, issued_by, expires_at)
    values (v_user, encode(extensions.digest(v_code, 'sha256'), 'hex'), v_admin,
            least(now() + interval '30 minutes', v_s.checkin_closes_at));
  perform public.nl_audit('login_code.issue', 'nl_login_codes', v_user::text, null, null, v_reason);
  return v_code;
end;
$$;

-- Wrong codes by network, so guessing is cut off (10 per 5 minutes).
create table public.nl_login_code_attempts (
  id bigint generated always as identity primary key,
  ip text not null,
  at timestamptz not null default now()
);
create index nl_login_code_attempts_ip_at on public.nl_login_code_attempts (ip, at desc);

-- Called only by the app server (service role) when someone types a code:
-- the account's email, or null whatever went wrong (null rather than an
-- error, so the failed try is kept). A network with 10 codes that do not
-- exist within 5 minutes is refused for 5 minutes after the last one, right
-- code or not.
create function public.nl_redeem_login_code(p_code text, p_ip text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.nl_login_codes;
  v_s public.nl_event_settings;
  v_first timestamptz;
  v_last timestamptz;
  v_n int;
begin
  -- one network at a time, so wrong codes sent together cannot slip past
  perform pg_advisory_xact_lock(hashtext('nl_login_code:' || p_ip));
  select count(*), min(a.at), max(a.at) into v_n, v_first, v_last
  from (select at from public.nl_login_code_attempts
        where ip = p_ip and at > now() - interval '10 minutes'
        order by at desc limit 10) a;
  if v_n = 10 and v_last - v_first <= interval '5 minutes' and now() < v_last + interval '5 minutes' then
    perform public.nl_raise('NL_CODE_RATE_LIMITED');
  end if;
  select * into v_s from public.nl_event_settings where id = 1;
  select * into v_row from public.nl_login_codes
    where code_hash = encode(extensions.digest(public.nl_normalise_checkin_code(p_code), 'sha256'), 'hex')
    for update;
  if v_row.id is null then
    delete from public.nl_login_code_attempts where at < now() - interval '1 day';
    insert into public.nl_login_code_attempts (ip) values (p_ip);
    return null;
  end if;
  -- a real code typed again (used, expired, another day) is not a guess
  if v_row.used_at is not null or now() > v_row.expires_at
     or now() < v_s.checkin_opens_at or now() > v_s.checkin_closes_at then
    return null;
  end if;
  update public.nl_login_codes set used_at = now() where id = v_row.id;
  insert into public.nl_audit_log (actor_id, action, target_table, target_id)
    values (v_row.user_id, 'login_code.use', 'nl_login_codes', v_row.user_id::text);
  return (select lower(u.email) from auth.users u where u.id = v_row.user_id);
end;
$$;

-- The app server gives a code back when signing in failed right after the
-- code was accepted; a code used more than a few minutes ago stays used.
create function public.nl_release_login_code(p_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  update public.nl_login_codes set used_at = null
    where code_hash = encode(extensions.digest(public.nl_normalise_checkin_code(p_code), 'sha256'), 'hex')
      and used_at > now() - interval '5 minutes'
    returning user_id into v_user;
  if v_user is not null then
    insert into public.nl_audit_log (actor_id, action, target_table, target_id)
      values (v_user, 'login_code.release', 'nl_login_codes', v_user::text);
  end if;
end;
$$;

-- ---------------------------------------------------------------- RLS

alter table public.nl_email_outbox enable row level security;
alter table public.nl_login_codes enable row level security;
alter table public.nl_login_code_attempts enable row level security;
revoke all on public.nl_email_outbox, public.nl_login_codes, public.nl_login_code_attempts from anon, authenticated;

grant execute on function
  public.nl_admin_failed_emails(),
  public.nl_admin_retry_emails(),
  public.nl_admin_issue_login_code(text, text)
  to authenticated;
grant execute on function public.nl_redeem_login_code(text, text), public.nl_release_login_code(text) to service_role;

select cron.schedule('nl-email-reminders', '* * * * *', 'select public.nl_enqueue_reminders()');
select cron.schedule('nl-email-send', '1 seconds', 'select public.nl_send_due_emails()');
