-- NEO League emails (outbox, withdrawn/dissolved, reminders) and one-time
-- login codes on Hackathon Day.
begin;
\ir _helpers.psql

select plan(33);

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
select ok(public.nl_send_due_emails() > 0, '[R9.notify.outbox] with the key, waiting emails are sent');
select is((select count(*)::int from public.nl_email_outbox where request_id is not null and attempts = 1),
  (select count(*)::int from public.nl_email_outbox), '[R9.notify.outbox] each email gets one request');
select is(public.nl_send_due_emails(), 0, '[R9.notify.outbox] running the job again before an answer sends nothing twice');
select ok((select bool_and((r.headers ->> 'Idempotency-Key') = o.id::text) from public.nl_email_outbox o join net.http_request_queue r on r.id = o.request_id),
  '[R9.notify.outbox] every request carries the email id as the idempotency key');
-- Answers: one accepted, one refused.
create temp table two as select id, request_id from public.nl_email_outbox order by created_at limit 2;
delete from net.http_request_queue;
insert into net._http_response (id, status_code, content) select request_id, 200, '{"id":"x"}' from two order by id limit 1;
insert into net._http_response (id, status_code, content) select request_id, 422, '{"message":"invalid to"}' from two order by id desc limit 1;
delete from vault.secrets where name = 'resend_api_key';
select public.nl_send_due_emails();
select is((select count(*)::int from public.nl_email_outbox where sent_at is not null), 1, '[R9.notify.outbox] the send time is stored');
select is((select error from public.nl_email_outbox where id = (select id from two order by id desc limit 1)), 'HTTP 422: {"message":"invalid to"}',
  '[R9.notify.outbox] the error is stored');
select pg_temp.nl_as(pg_temp.admin());
select is((select count(*)::int from public.nl_admin_failed_emails()), 1, '[R9.notify.outbox] admins see failed emails');
select is(public.nl_admin_retry_emails(), 1, '[R9.notify.outbox] and can retry them');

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
select is(pg_temp.nl_err(format('select public.nl_redeem_login_code(%L)', (select code from codes))), 'permission denied for function nl_redeem_login_code',
  '[R3.checkin.one-time-code] the browser cannot redeem a code directly');
select pg_temp.nl_as_postgres();
create temp table expected as select lower(email) email from auth.users where id = pg_temp.member('T03');
grant select on expected to service_role;
select pg_temp.nl_as_server();
select is(public.nl_redeem_login_code(lower((select code from codes))), (select email from expected),
  '[R3.checkin.one-time-code] the code signs the participant in to their own account');
select is(pg_temp.nl_err(format('select public.nl_redeem_login_code(%L)', (select code from codes))), 'NL_CODE_INVALID',
  '[R3.checkin.one-time-code] it works only once');
select is(pg_temp.nl_err($$select public.nl_redeem_login_code('ZZZZZZZZ')$$), 'NL_CODE_INVALID',
  '[R3.checkin.one-time-code] a wrong code gets the same single message');
select pg_temp.nl_as_postgres();
select is((select string_agg(action, ',' order by id) from public.nl_audit_log where action like 'login_code.%'), 'login_code.issue,login_code.use',
  '[R3.checkin.one-time-code] issuing and using a code are both audited');

select * from finish();
rollback;
