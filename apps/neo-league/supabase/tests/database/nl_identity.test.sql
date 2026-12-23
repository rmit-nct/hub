-- NEO League identity: profile, consent, privacy, staff roles.
begin;
\ir _helpers.psql

select plan(41);

select pg_temp.nl_clean();
select pg_temp.nl_windows_open();
update public.nl_event_settings set universities = array['RMIT University', 'HCMC University of Technology'] where id = 1;

create temp table ids (name text primary key, id uuid);
grant select on ids to authenticated, anon;
insert into ids values
  ('alice', pg_temp.nl_user('alice@gmail.com')),
  ('bob', pg_temp.nl_user('bob@gmail.com')),
  ('carol', pg_temp.nl_user('Carol@Gmail.com')),
  ('admin', pg_temp.nl_admin('admin@gmail.com')),
  ('judge', pg_temp.nl_user('judge@gmail.com'));

-- ------------------------------------------------ R1.profile.opens-with-registration
update public.nl_event_settings set registration_opens_at = now() + interval '1 day' where id = 1;
select pg_temp.nl_as((select id from ids where name = 'alice'));
select is(
  pg_temp.nl_err($$select public.nl_upsert_profile('Alice Nguyen', 'RMIT University', false, 's1234567', 'tech', true, true, true)$$),
  'NL_REGISTRATION_NOT_OPEN',
  '[R1.profile.opens-with-registration] a participant cannot create a profile before 22 Feb 00:00'
);
select pg_temp.nl_as_postgres();
insert into public.nl_staff_invites (email, role) values ('judge@gmail.com', 'judge');
select pg_temp.nl_as((select id from ids where name = 'judge'));
select is(
  (select array_agg(r)::text from public.nl_claim_staff_invites() r),
  '{judge}',
  '[R1.profile.opens-with-registration] invited staff can sign in and claim their role before registration opens'
);
select pg_temp.nl_as_postgres();
select pg_temp.nl_windows_open();

-- ------------------------------------------------ R1.profile.fields
select pg_temp.nl_as((select id from ids where name = 'alice'));
select is(pg_temp.nl_err($$select public.nl_upsert_profile('A', 'RMIT University', false, 's1234567', 'tech', true, true, true)$$),
  'NL_INVALID_FIELD:full_name', '[R1.profile.fields] a 1-character full name is rejected and the field is named');
select is(pg_temp.nl_err($$select public.nl_upsert_profile('Alice Nguyen', 'Unknown Uni', false, 's1234567', 'tech', true, true, true)$$),
  'NL_INVALID_FIELD:university', '[R1.profile.fields] a university outside the list is rejected unless "Other" is chosen');
select is(pg_temp.nl_err($$select public.nl_upsert_profile('Alice Nguyen', 'RMIT University', false, 's1-23', 'tech', true, true, true)$$),
  'NL_INVALID_FIELD:student_id', '[R1.profile.fields] a student ID with symbols is rejected');
select is(pg_temp.nl_err($$select public.nl_upsert_profile('Alice Nguyen', 'RMIT University', false, 's1234567', null, true, true, true)$$),
  'NL_INVALID_FIELD:background', '[R1.profile.fields] background is required');
select is(pg_temp.nl_err($$select public.nl_upsert_profile('Alice Nguyen', 'RMIT University', false, 's1234567', 'tech', false, true, true)$$),
  'NL_INVALID_FIELD:is_adult_confirmed', '[R1.profile.fields] the "18 or older" tick is required');
select is(pg_temp.nl_err($$select public.nl_upsert_profile('Alice Nguyen', 'RMIT University', false, 's1234567', 'tech', true, false, true)$$),
  'NL_INVALID_FIELD:is_undergrad_confirmed', '[R1.profile.fields] the undergraduate tick is required');
select is(pg_temp.nl_err($$insert into public.nl_profiles (user_id, email, full_name, university, student_id, background, is_adult_confirmed, is_undergrad_confirmed, consent_at, consent_version) values (auth.uid(), 'x@x.com', 'Alice', 'RMIT University', 'S1234567', 'tech', true, true, now(), 'v')$$),
  'permission denied for table nl_profiles', '[R1.profile.fields] participants cannot write the table directly, only through the RPC');
select pg_temp.nl_as_postgres();
select throws_ok(
  $$insert into public.nl_profiles (user_id, email, full_name, university, student_id, background, is_adult_confirmed, is_undergrad_confirmed, consent_at, consent_version)
    values ((select id from ids where name = 'bob'), 'b@x.com', 'Bob', 'RMIT University', 'S7654321', 'tech', false, true, now(), 'v')$$,
  '23514', null,
  '[R1.profile.fields] the database itself rejects a profile without the 18+ tick'
);

-- ------------------------------------------------ R1.profile.consent-recorded
select pg_temp.nl_as((select id from ids where name = 'alice'));
select is(pg_temp.nl_err($$select public.nl_upsert_profile('Alice Nguyen', 'RMIT University', false, 's1234567', 'tech', true, true, false)$$),
  'NL_INVALID_FIELD:consent', '[R1.profile.consent-recorded] a profile cannot be created without consent');
select is(pg_temp.nl_err($$select public.nl_upsert_profile('  Alice   Nguyen ', 'RMIT University', false, 's 1234567', 'tech', true, true, true)$$),
  'ok', '[R1.profile.fields] a valid profile is saved');
select ok(
  (select consent_at is not null and consent_version = '2027-1' from public.nl_profiles where user_id = auth.uid()),
  '[R1.profile.consent-recorded] the server stores the consent time and notice version'
);
select is(
  (select full_name || '|' || student_id || '|' || email from public.nl_profiles where user_id = auth.uid()),
  'Alice Nguyen|S1234567|alice@gmail.com',
  '[R1.profile.fields] names and student IDs are normalised; email comes from the Google account'
);
select pg_temp.nl_as_postgres();
select throws_ok(
  $$insert into public.nl_profiles (user_id, email, full_name, university, student_id, background, is_adult_confirmed, is_undergrad_confirmed, consent_version)
    values ((select id from ids where name = 'bob'), 'b@x.com', 'Bob', 'RMIT University', 'S7654321', 'tech', true, true, 'v')$$,
  '23502', null,
  '[R1.profile.consent-recorded] a profile row without a consent time cannot exist'
);

-- ------------------------------------------------ R1.profile.unique-student
select pg_temp.nl_as((select id from ids where name = 'bob'));
select is(pg_temp.nl_err($$select public.nl_upsert_profile('Bob Tran', 'RMIT  University', false, 'S1234567', 'business', true, true, true)$$),
  'NL_STUDENT_ID_TAKEN:student_id', '[R1.profile.unique-student] the same university with extra spaces and the same student ID is rejected');
select is(pg_temp.nl_err($$select public.nl_upsert_profile('Bob Tran', 'rmit   university', true, 's1234567', 'business', true, true, true)$$),
  'NL_STUDENT_ID_TAKEN:student_id', '[R1.profile.unique-student] the same university and student ID, in another case and spacing, is rejected');
select is(pg_temp.nl_err($$select public.nl_upsert_profile('Bob Tran', 'HCMC University of Technology', false, 's1234567', 'business', true, true, true)$$),
  'ok', '[R1.profile.unique-student] the same student ID at another university is allowed');

-- ------------------------------------------------ R1.profile.privacy
select is(
  (select count(*)::int from public.nl_profiles),
  1,
  '[R1.profile.privacy] a participant reads only their own profile row'
);
select is(
  (select count(*)::int from public.nl_profiles where user_id = (select id from ids where name = 'alice')),
  0,
  '[R1.profile.privacy] a participant can never read another participant''s email or student ID'
);
select pg_temp.nl_as_anon();
select is(pg_temp.nl_err($$select count(*) from public.nl_profiles$$), 'permission denied for table nl_profiles',
  '[R1.profile.privacy] visitors cannot read profiles at all');
select pg_temp.nl_as_postgres();

-- ------------------------------------------------ R1.profile.edit-until-lock
select pg_temp.nl_as((select id from ids where name = 'alice'));
select is(pg_temp.nl_err($$select public.nl_upsert_profile('Alice N', 'RMIT University', false, 's1234567', 'design', true, true, true)$$),
  'ok', '[R1.profile.edit-until-lock] a participant edits their profile before the close');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set registration_closes_at = now() - interval '1 second' where id = 1;
select pg_temp.nl_as((select id from ids where name = 'alice'));
select is(pg_temp.nl_err($$select public.nl_upsert_profile('Alice X', 'RMIT University', false, 's1234567', 'design', true, true, true)$$),
  'NL_LOCKED', '[R1.profile.edit-until-lock] editing after registration closes is rejected with NL_LOCKED');
select pg_temp.nl_as((select id from ids where name = 'admin'));
select is(
  pg_temp.nl_err(format($$select public.nl_admin_update_profile(%L, 'Alice Y', 'RMIT University', false, 's1234567', 'design', '')$$, (select id from ids where name = 'alice'))),
  'NL_REASON_REQUIRED:reason', '[R1.profile.edit-until-lock] an admin edit needs a reason'
);
select is(
  pg_temp.nl_err(format($$select public.nl_admin_update_profile(%L, 'Alice Y', 'RMIT University', false, 's1234567', 'design', 'Typo reported by email')$$, (select id from ids where name = 'alice'))),
  'ok', '[R1.profile.edit-until-lock] an admin can still edit after the close'
);
select is(
  (select reason || '|' || (before->>'full_name') || '|' || (after->>'full_name') from public.nl_audit_log where action = 'profile.admin_update'),
  'Typo reported by email|Alice N|Alice Y',
  '[R1.profile.edit-until-lock] the admin edit is in the audit log with before, after and reason'
);
select pg_temp.nl_as_postgres();
select pg_temp.nl_windows_open();

-- ------------------------------------------------ R1.staff.invite-by-email
select pg_temp.nl_as((select id from ids where name = 'bob'));
select is(pg_temp.nl_err($$select public.nl_admin_invite_staff('carol@gmail.com', 'admin', 'please')$$),
  'NL_NOT_ADMIN', '[R1.staff.invite-by-email] a participant cannot invite staff');
select pg_temp.nl_as((select id from ids where name = 'admin'));
select is(pg_temp.nl_err($$select public.nl_admin_invite_staff(' CAROL@gmail.com ', 'judge', 'Judge for Hackathon Day')$$),
  'ok', '[R1.staff.invite-by-email] an admin invites an email as judge');
select pg_temp.nl_as((select id from ids where name = 'carol'));
select is((select array_agg(r)::text from public.nl_claim_staff_invites() r), '{judge}',
  '[R1.staff.invite-by-email] the invited person gets the role when they first open NEO League');
select is(pg_temp.nl_err($$select public.nl_upsert_profile('Carol Le', 'RMIT University', false, 's5555555', 'tech', true, true, true)$$),
  'NL_STAFF_CANNOT_PARTICIPATE', '[R1.staff.invite-by-email] staff cannot create a participant profile');
select pg_temp.nl_as_postgres();
select is(
  (select string_agg(action, ',' order by id) from public.nl_audit_log where action like 'staff.%'),
  'staff.claim,staff.invite,staff.claim',
  '[R1.staff.invite-by-email] the invite and the claim are both in the audit log'
);

-- ------------------------------------------------ R1.auth.one-account-per-email
insert into ids values ('dan', pg_temp.nl_unconfirmed_user('dan@example.com'));
select pg_temp.nl_as((select id from ids where name = 'admin'));
select is(pg_temp.nl_err($$select public.nl_admin_invite_staff('dan@example.com', 'judge', 'Judge for Hackathon Day')$$),
  'ok', '[R1.auth.one-account-per-email] an admin invites an email address');
select pg_temp.nl_as((select id from ids where name = 'dan'));
select is((select count(*)::int from public.nl_claim_staff_invites()), 0,
  '[R1.auth.one-account-per-email] an account whose email is not confirmed cannot claim the invite');
select pg_temp.nl_as_postgres();
update auth.users set email_confirmed_at = now() where id = (select id from ids where name = 'dan');
select pg_temp.nl_as((select id from ids where name = 'dan'));
select is((select array_agg(r)::text from public.nl_claim_staff_invites() r), '{judge}',
  '[R1.auth.one-account-per-email] once the email is confirmed, the same account claims the role');
select pg_temp.nl_as_postgres();

-- ------------------------------------------------ R1.staff.first-admin
select pg_temp.nl_as((select id from ids where name = 'bob'));
select is(pg_temp.nl_err(format($$insert into public.nl_staff (user_id, role) values (%L, 'admin')$$, (select id from ids where name = 'bob'))),
  'permission denied for table nl_staff', '[R1.staff.first-admin] there is no self-service way to become admin');
select pg_temp.nl_as_postgres();

-- ------------------------------------------------ R1.auth.sign-in-limit
select pg_temp.nl_as_postgres();
select is((select string_agg(public.nl_sign_in_try('Limit@Test.local')::text, ',') from generate_series(1, 11)),
  repeat('true,', 10) || 'false', '[R1.auth.sign-in-limit] the 11th try within 15 minutes is refused');
select ok(public.nl_sign_in_try('other@test.local'),
  '[R1.auth.sign-in-limit] another email is not affected');
update public.nl_sign_in_tries set started_at = now() - interval '15 minutes';
select ok(public.nl_sign_in_try('limit@test.local'),
  '[R1.auth.sign-in-limit] after 15 minutes the person can try again');
select public.nl_sign_in_try('limit@test.local') from generate_series(1, 10);
select public.nl_sign_in_settle('limit@test.local', true);
select ok(public.nl_sign_in_try('limit@test.local'),
  '[R1.auth.sign-in-limit] a new password lets the person in at once');
select public.nl_sign_in_settle('limit@test.local', false);
select is((select min(tries) from public.nl_sign_in_tries), 0,
  '[R1.auth.sign-in-limit] a try the sign-in service could not answer is given back');
select ok(not has_function_privilege('anon', 'public.nl_sign_in_settle(text, boolean)', 'execute')
    and not has_function_privilege('authenticated', 'public.nl_sign_in_settle(text, boolean)', 'execute'),
  '[R1.auth.sign-in-limit] visitors cannot clear the count themselves');

select * from finish();
rollback;
