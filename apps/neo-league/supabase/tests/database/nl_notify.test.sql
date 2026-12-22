-- NEO League emails (outbox, withdrawn/dissolved, reminders) and one-time
-- login codes on Hackathon Day.
begin;
\ir _helpers.psql

select plan(52);

select pg_temp.nl_clean();
select pg_temp.nl_windows_open();
insert into public.nl_staff (user_id, role) values (pg_temp.nl_admin('admin@gmail.com'), 'admin') on conflict do nothing;
create or replace function pg_temp.admin() returns uuid language sql security definer as $$ select id from auth.users where email = 'admin@gmail.com' $$;
select pg_temp.nl_day_teams(3);
create or replace function pg_temp.member(p_team text, p_role text default 'captain') returns uuid language sql security definer as $$
  select user_id from public.nl_team_members where team_id = pg_temp.nl_team_id(p_team) and member_role::text = p_role limit 1 $$;
create or replace function pg_temp.email(p_user uuid) returns text language sql security definer as $$ select email from auth.users where id = p_user $$;
create or replace function pg_temp.outbox(p_template text) returns int language sql security definer as $$
  select count(*)::int from public.nl_email_outbox where template = p_template $$;
create or replace function pg_temp.nl_as_server() returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"service_role"}', true);
  select set_config('role', 'service_role', true);
$$;

-- ------------------------------------------------ R3.withdraw.email-members
select pg_temp.nl_as(pg_temp.member('T01'));
select public.nl_withdraw_team('cannot come');
select pg_temp.nl_as_postgres();
select is(pg_temp.outbox('team_withdrawn'), 3, '[R3.withdraw.email-members] every member is emailed when the team withdraws');
select ok((select bool_and(body_html like '%T01 was withdrawn%' and body_html like '%by T01-A%') from public.nl_email_outbox where template = 'team_withdrawn'),
  '[R3.withdraw.email-members] the email says the team was withdrawn, by whom and when');
select public.nl_enqueue_email(dedupe_key, pg_temp.member('T01'), 'team_withdrawn', '{"team":"T01"}') from public.nl_email_outbox where template = 'team_withdrawn';
select is(pg_temp.outbox('team_withdrawn'), 3, '[R3.withdraw.email-members] a retried request does not queue the email twice');

-- ------------------------------------------------ R1.notify.team-dissolved
update public.nl_teams set status = 'forming', registered_at = null where name = 'T02';
create temp table t2 as select pg_temp.member('T02') captain;
select pg_temp.nl_as((select captain from t2));
select public.nl_leave_team(true);
select pg_temp.nl_as_postgres();
select is(pg_temp.outbox('team_dissolved'), 2, '[R1.notify.team-dissolved] the two other members are emailed when the captain dissolves the team');
select is((select count(*)::int from public.nl_email_outbox e join auth.users u on lower(u.email) = e.to_email
           where e.template = 'team_dissolved' and u.id = (select captain from t2)), 0,
  '[R1.notify.team-dissolved] the captain is not');
select ok((select bool_and(body_html like '%join or create another team%') from public.nl_email_outbox where template = 'team_dissolved'),
  '[R1.notify.team-dissolved] it tells them they can join or create another team');

-- ------------------------------------------------ R3.notify.withdraw-reminders
select pg_temp.nl_day_teams_more(4, 5);
update public.nl_teams set status = 'disqualified' where name = 'T05';
update public.nl_event_settings set withdraw_reminder_at = now() + interval '1 hour' where id = 1;
select public.nl_enqueue_reminders();
select is(pg_temp.outbox('withdraw_reminder'), 0, '[R3.notify.withdraw-reminders] nothing before 11 April 09:00');
update public.nl_event_settings set withdraw_reminder_at = now() - interval '1 minute' where id = 1;
select public.nl_enqueue_reminders();
select public.nl_enqueue_reminders();
select is(pg_temp.outbox('withdraw_reminder'), 6, '[R3.notify.withdraw-reminders] one email to each member of a registered team, once, even if the job runs twice');
select is((select count(*)::int from public.nl_email_outbox e where template = 'withdraw_reminder'
           and e.to_email in (select lower(u.email) from auth.users u join public.nl_team_members m on m.user_id = u.id
                              where m.team_id in (pg_temp.nl_team_id('T01'), pg_temp.nl_team_id('T05')))), 0,
  '[R3.notify.withdraw-reminders] members of withdrawn or disqualified teams get none');
select ok((select bool_and(body_html like '%/team%' and body_html like '%may face consequences%') from public.nl_email_outbox where template = 'withdraw_reminder'),
  '[R3.notify.withdraw-reminders] it links to the team page and repeats the deterrent notice');
update public.nl_event_settings set withdraw_deadline_at = now() - interval '1 second' where id = 1;
delete from public.nl_email_outbox where template = 'withdraw_reminder';
select public.nl_enqueue_reminders();
select is(pg_temp.outbox('withdraw_reminder'), 0, '[R3.notify.withdraw-reminders] no reminder once the withdrawal deadline has passed');

-- ------------------------------------------------ R3.notify.checkin-reminder
update public.nl_event_settings set checkin_reminder_at = now() - interval '1 minute', checkin_opens_at = now() + interval '1 day',
  checkin_closes_at = now() + interval '2 days', checkin_place = 'Building 2, Hall A' where id = 1;
select public.nl_enqueue_reminders();
select is(pg_temp.outbox('checkin_reminder'), 6, '[R3.notify.checkin-reminder] every member of a registered team gets the check-in reminder');
select ok((select bool_and(body_html like '%Building 2, Hall A%' and body_html like '%/team%') from public.nl_email_outbox where template = 'checkin_reminder'),
  '[R3.notify.checkin-reminder] with the place and a link to the personal QR code on the team page');
select ok((select bool_and(body_html !~ '[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-?[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}' and body_html not like '%<img%')
           from public.nl_email_outbox where template = 'checkin_reminder'),
  '[R3.notify.checkin-reminder] no QR image or code, so a forwarded email cannot check anyone in');

-- ------------------------------------------------ R9.notify.outbox
select is(public.nl_send_due_emails(), 0, '[R9.notify.outbox] without the Resend key in Vault (local and test) nothing is sent');
select is((select count(*)::int from public.nl_email_outbox where request_id is not null), 0, '[R9.notify.outbox] and no request is made');
select vault.create_secret('re_test_key', 'resend_api_key');
select is(public.nl_send_due_emails(), 1, '[R9.notify.outbox] with the key, one waiting email is sent per run (within Resend''s rate limit)');
select public.nl_send_due_emails() from generate_series(1, 3);
select is((select count(*)::int from public.nl_email_outbox where request_id is not null), 4, '[R9.notify.outbox] each run sends the next one');
select is((select max(attempts) from public.nl_email_outbox), 1, '[R9.notify.outbox] no email is requested twice while waiting for an answer');
select ok((select bool_and((r.headers ->> 'Idempotency-Key') = o.id::text) from public.nl_email_outbox o join net.http_request_queue r on r.id = o.request_id),
  '[R9.notify.outbox] every request carries the email id as the idempotency key');
-- Answers: accepted, refused, busy, and one lost.
create temp table four as select id, request_id, row_number() over (order by created_at) n from public.nl_email_outbox where request_id is not null;
delete from net.http_request_queue;
delete from vault.secrets where name = 'resend_api_key';
insert into net._http_response (id, status_code, content) select request_id, 200, '{"id":"x"}' from four where n = 1;
insert into net._http_response (id, status_code, content) select request_id, 422, '{"message":"invalid to"}' from four where n = 2;
insert into net._http_response (id, status_code, content) select request_id, 429, '{"message":"slow down"}' from four where n = 3;
update public.nl_email_outbox set requested_at = now() - interval '6 minutes' where id = (select id from four where n = 4);
select public.nl_send_due_emails();
select is((select count(*)::int from public.nl_email_outbox where sent_at is not null), 1, '[R9.notify.outbox] the send time is stored');
select is((select error || '|' || (failed_at is not null) from public.nl_email_outbox where id = (select id from four where n = 2)), 'HTTP 422: {"message":"invalid to"}|true',
  '[R9.notify.outbox] a refusal is stored and final');
select is((select (failed_at is null and request_id is null)::text from public.nl_email_outbox where id = (select id from four where n = 3)), 'true',
  '[R9.notify.outbox] a busy answer (429) is tried again');
select is((select error || '|' || (request_id is null) from public.nl_email_outbox where id = (select id from four where n = 4)), 'No answer from Resend|true',
  '[R9.notify.outbox] a request with no answer after 5 minutes is tried again, never stuck');
select pg_temp.nl_as(pg_temp.admin());
select is((select count(*)::int from public.nl_admin_failed_emails()), 1, '[R9.notify.outbox] admins see failed emails');
select is(public.nl_admin_retry_emails(), 1, '[R9.notify.outbox] and can retry them');
select pg_temp.nl_as_postgres();

-- D34: moving the reminder after it went out sends nothing again.
update public.nl_event_settings set withdraw_deadline_at = now() + interval '3 days', withdraw_reminder_at = now() - interval '1 day' where id = 1;
select public.nl_enqueue_reminders();
create temp table rem as select count(*)::int n from public.nl_email_outbox where template = 'withdraw_reminder';
update public.nl_event_settings set withdraw_reminder_at = now() - interval '2 hours' where id = 1;
select public.nl_enqueue_reminders();
select is((select count(*)::int from public.nl_email_outbox where template = 'withdraw_reminder'), (select n from rem),
  '[R3.notify.withdraw-reminders] one reminder only, even if an admin moves its time afterwards');

-- R3.withdraw.email-members when an admin withdraws the team.
select pg_temp.nl_as(pg_temp.admin());
select public.nl_admin_withdraw_team(pg_temp.nl_team_id('T03'), 'organiser decision');
select pg_temp.nl_as_postgres();
select is((select count(*)::int from public.nl_email_outbox where template = 'team_withdrawn' and body_html like '%T03 was withdrawn%'), 3,
  '[R3.withdraw.email-members] members are emailed when an admin withdraws the team too');
update public.nl_teams set status = 'registered', withdrawn_at = null, withdrawn_by = null where name = 'T03';

-- ------------------------------------------------ R3.checkin.one-time-code
select pg_temp.nl_as_postgres();
create temp table codes (code text);
grant select, insert on codes to authenticated, service_role;
update public.nl_event_settings set checkin_opens_at = now() + interval '1 day', checkin_closes_at = now() + interval '2 days' where id = 1;
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err(format('select public.nl_admin_issue_login_code(%L, %L)', pg_temp.email(pg_temp.member('T03')), 'lost phone')), 'NL_CHECKIN_CLOSED',
  '[R3.checkin.one-time-code] codes are issued on Hackathon Day only');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set checkin_opens_at = now() - interval '1 hour', checkin_closes_at = now() + interval '10 hours' where id = 1;
select pg_temp.nl_as(pg_temp.member('T04'));
select is(pg_temp.nl_err(format('select public.nl_admin_issue_login_code(%L, %L)', pg_temp.email(pg_temp.member('T03')), 'mine')), 'NL_NOT_ADMIN',
  '[R3.checkin.one-time-code] only admins issue codes');
select pg_temp.nl_as(pg_temp.admin());
insert into codes select public.nl_admin_issue_login_code(upper(pg_temp.email(pg_temp.member('T03'))), 'lost phone');
select matches((select code from codes), '^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$', '[R3.checkin.one-time-code] the admin sees an 8-character code once');
select is(pg_temp.nl_err('select count(*) from public.nl_login_codes'), 'permission denied for table nl_login_codes',
  '[R3.checkin.one-time-code] nobody can read stored codes (they are kept hashed)');
select is(pg_temp.nl_err(format('select public.nl_redeem_login_code(%L, ''203.0.113.1'')', (select code from codes))), 'permission denied for function nl_redeem_login_code',
  '[R3.checkin.one-time-code] the browser cannot redeem a code directly');
select pg_temp.nl_as_postgres();
create temp table expected as select lower(email) email from auth.users where id = pg_temp.member('T03');
grant select on expected to service_role;
select pg_temp.nl_as_server();
select is(public.nl_redeem_login_code(lower((select code from codes)), '203.0.113.1'), (select email from expected),
  '[R3.checkin.one-time-code] the code signs the participant in to their own account');
select is(public.nl_redeem_login_code((select code from codes), '203.0.113.1'), null,
  '[R3.checkin.one-time-code] it works only once');
select is(public.nl_redeem_login_code('ZZZZZZZZ', '203.0.113.1'), null,
  '[R3.checkin.one-time-code] a wrong code gets the same single answer');
select is(pg_temp.nl_err(format('select public.nl_release_login_code(%L)', (select code from codes))), 'ok',
  '[R3.checkin.one-time-code] if signing in then fails, the server gives the code back');
select is(public.nl_redeem_login_code((select code from codes), '203.0.113.1'), (select email from expected),
  '[R3.checkin.one-time-code] so the code still works for another try');
select pg_temp.nl_as_postgres();
update public.nl_login_codes set used_at = now() - interval '6 minutes' where user_id = pg_temp.member('T03');
select pg_temp.nl_as_server();
select public.nl_release_login_code((select code from codes));
select is(public.nl_redeem_login_code((select code from codes), '203.0.113.1'), null,
  '[R3.checkin.one-time-code] a code used minutes ago (a real sign-in) cannot be given back');
select pg_temp.nl_as(pg_temp.member('T04'));
select is(pg_temp.nl_err(format('select public.nl_release_login_code(%L)', (select code from codes))), 'permission denied for function nl_release_login_code',
  '[R3.checkin.one-time-code] the browser cannot give a code back');
select pg_temp.nl_as_server();
select pg_temp.nl_as_postgres();
truncate codes;
select pg_temp.nl_as(pg_temp.admin());
insert into codes select public.nl_admin_issue_login_code(pg_temp.email(pg_temp.member('T04')), 'lost phone');
select pg_temp.nl_as_postgres();
update public.nl_login_codes set expires_at = now() - interval '1 second' where user_id = pg_temp.member('T04');
select pg_temp.nl_as_server();
select is(public.nl_redeem_login_code((select code from codes), '203.0.113.1'), null,
  '[R3.checkin.one-time-code] a code no longer works after 30 minutes');
-- 10 wrong codes from one network within 5 minutes lock that network out.
select pg_temp.nl_as_postgres();
update public.nl_login_codes set expires_at = now() + interval '10 minutes' where user_id = pg_temp.member('T04');
select is((select count(*)::int from public.nl_login_code_attempts where ip = '203.0.113.1'), 1,
  '[R3.checkin.one-time-code] only codes that do not exist count as wrong (a used or expired code typed again does not)');
delete from public.nl_login_code_attempts;
create temp table expected4 as select lower(email) email from auth.users where id = pg_temp.member('T04');
grant select on expected4 to service_role;
select pg_temp.nl_as_server();
select count(public.nl_redeem_login_code('WRONG' || i, '198.51.100.7')) from generate_series(1, 9) i;
select is(public.nl_redeem_login_code((select code from codes), '198.51.100.7'), (select email from expected4),
  '[R3.checkin.one-time-code] fewer than 10 wrong codes do not block a network');
select pg_temp.nl_as_postgres();
update public.nl_login_codes set used_at = null where user_id = pg_temp.member('T04');
select pg_temp.nl_as_server();
select count(public.nl_redeem_login_code('WRONG' || i, '198.51.100.7')) from generate_series(10, 10) i;
select is(pg_temp.nl_err(format('select public.nl_redeem_login_code(%L, ''198.51.100.7'')', (select code from codes))), 'NL_CODE_RATE_LIMITED',
  '[R3.checkin.one-time-code] after 10 wrong codes in 5 minutes the network is refused, even with a right code');
select pg_temp.nl_as_postgres();
select is((select used_at from public.nl_login_codes where user_id = pg_temp.member('T04')), null,
  '[R3.checkin.one-time-code] a refused try does not use the code up');
select pg_temp.nl_as_server();
select is(pg_temp.nl_err($$select public.nl_redeem_login_code('ZZZZZZZZ', '192.0.2.44')$$), 'ok',
  '[R3.checkin.one-time-code] other networks are not blocked');
select pg_temp.nl_as_postgres();
insert into public.nl_login_code_attempts (ip, at) select '192.0.2.99', now() - i * interval '40 seconds' from generate_series(0, 9) i;
select pg_temp.nl_as_server();
select is(pg_temp.nl_err($$select public.nl_redeem_login_code('ZZZZZZZZ', '192.0.2.99')$$), 'ok',
  '[R3.checkin.one-time-code] 10 wrong codes spread over more than 5 minutes do not block');
select pg_temp.nl_as_postgres();
update public.nl_login_code_attempts set at = at - interval '4 minutes' where ip = '198.51.100.7';
select pg_temp.nl_as_server();
select is(pg_temp.nl_err($$select public.nl_redeem_login_code('ZZZZZZZZ', '198.51.100.7')$$), 'NL_CODE_RATE_LIMITED',
  '[R3.checkin.one-time-code] the network stays refused for 5 minutes');
select pg_temp.nl_as_postgres();
update public.nl_login_code_attempts set at = at - interval '61 seconds' where ip = '198.51.100.7';
select pg_temp.nl_as_server();
select is(public.nl_redeem_login_code((select code from codes), '198.51.100.7'), (select email from expected4),
  '[R3.checkin.one-time-code] and works again after 5 minutes');
select pg_temp.nl_as(pg_temp.admin());
select is(pg_temp.nl_err('select count(*) from public.nl_login_code_attempts'), 'permission denied for table nl_login_code_attempts',
  '[R3.checkin.one-time-code] nobody can read the failed tries');
select pg_temp.nl_as_postgres();
update public.nl_login_codes set used_at = null, expires_at = now() + interval '10 minutes' where user_id = pg_temp.member('T04');
update public.nl_event_settings set checkin_closes_at = now() - interval '1 second' where id = 1;
select pg_temp.nl_as_server();
select is(public.nl_redeem_login_code((select code from codes), '203.0.113.1'), null,
  '[R3.checkin.one-time-code] nor once Hackathon Day is over');
select pg_temp.nl_as_postgres();
select is((select string_agg(action, ',' order by id) from public.nl_audit_log where action like 'login_code.%' and target_id = pg_temp.member('T03')::text), 'login_code.issue,login_code.use,login_code.release,login_code.use',
  '[R3.checkin.one-time-code] issuing, using and giving back a code are all audited');

select * from finish();
rollback;
