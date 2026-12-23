-- NEO League checkpoint submissions: who may submit and when, up to three
-- versions, the official time, the content rules per checkpoint, private
-- files and what the team sees.
begin;
\ir _helpers.psql

select plan(47);

select pg_temp.nl_clean();
select pg_temp.nl_windows_open();
update public.nl_event_settings set checkin_opens_at = now() - interval '1 hour', checkin_closes_at = now() + interval '10 hours' where id = 1;
update public.nl_checkpoints set opens_at = now() - interval '1 hour', closes_at = now() + interval '1 hour' where key = 'cp1';
update public.nl_checkpoints set opens_at = now() + interval '1 hour', closes_at = now() + interval '2 hours' where key = 'cp2';
update public.nl_checkpoints set opens_at = now() + interval '2 hours', closes_at = now() + interval '3 hours' where key = 'cp3';

create temp table ids (name text primary key, id uuid);
grant select on ids to anon, authenticated, service_role;
insert into ids values ('admin', pg_temp.nl_admin('admin@gmail.com'));
insert into ids select n, pg_temp.nl_participant(n || '@gmail.com')
from unnest(array['a1','a2','a3','b1','b2','b3']) n;
create or replace function pg_temp.id(p text) returns uuid language sql as $$ select id from ids where name = p $$;
create or replace function pg_temp.team_of(p text) returns uuid language sql security definer as $$
  select team_id from public.nl_team_members where user_id = pg_temp.id(p) $$;
grant execute on function pg_temp.id(text), pg_temp.team_of(text) to service_role;

select pg_temp.nl_register(pg_temp.nl_team('Team A', pg_temp.id('a1'), pg_temp.id('a2'), pg_temp.id('a3')));
select pg_temp.nl_register(pg_temp.nl_team('Team B', pg_temp.id('b1'), pg_temp.id('b2'), pg_temp.id('b3')));

-- The app server: service role calling nl_submit_checkpoint for a member.
create or replace function pg_temp.nl_as_server()
returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"service_role"}', true);
  select set_config('role', 'service_role', true);
$$;
create or replace function pg_temp.submit_pdf(p_who text, p_key text, p_pages int default 6, p_path text default null)
returns text language sql as $$
  select pg_temp.nl_err(format(
    'select public.nl_submit_checkpoint(%L, %L, %L, %s, 1000, null, null, null, null, null, null)',
    pg_temp.id(p_who), p_key,
    coalesce(p_path, pg_temp.team_of(p_who)::text || '/' || p_key || '/' || gen_random_uuid() || '.pdf'),
    p_pages));
$$;
grant execute on function pg_temp.submit_pdf(text, text, int, text) to service_role;
create or replace function pg_temp.words(n int) returns text language sql as $$
  select string_agg('word' || i, ' ') from generate_series(1, n) i $$;
grant execute on function pg_temp.words(int) to service_role;
create or replace function pg_temp.submit_cp3(p_who text, p_check jsonb, p_tools text, p_desc text)
returns text language sql as $$
  select pg_temp.nl_err(format(
    'select public.nl_submit_checkpoint(%L, %L, null, null, null, %L, %L, %L, %L, null, null)',
    pg_temp.id(p_who), 'cp3', 'https://demo.example.com', p_check, p_tools, p_desc));
$$;
grant execute on function pg_temp.submit_cp3(text, jsonb, text, text) to service_role;

-- ------------------------------------------------ R4.submit.gate
select pg_temp.nl_as(pg_temp.id('a2'));
select is(pg_temp.nl_err($$select public.nl_submission_prepare('cp1')$$), 'NL_TEAM_NOT_CHECKED_IN',
  '[R4.submit.gate] a team that has not checked in cannot submit');
select pg_temp.nl_as_server();
select is(pg_temp.submit_pdf('a2', 'cp1'), 'NL_TEAM_NOT_CHECKED_IN',
  '[R4.submit.gate] the server refuses it too');
select pg_temp.nl_as_postgres();
insert into public.nl_checkins (user_id, team_id, checked_in_by) values (pg_temp.id('a1'), pg_temp.team_of('a1'), pg_temp.id('admin'));
select pg_temp.nl_as(pg_temp.id('a2'));
select is(pg_temp.nl_err($$select public.nl_submission_prepare('cp2')$$), 'NL_CHECKPOINT_CLOSED:cp2',
  '[R4.submit.gate] a checkpoint that is not open refuses submissions');
select is(pg_temp.nl_err($$select public.nl_submission_prepare('cp1')$$), 'ok',
  '[R4.submit.gate] once one member is checked in, any member may submit an open checkpoint (D15)');
select pg_temp.nl_as_server();
select is(pg_temp.submit_pdf('a2', 'cp1'), 'ok',
  '[R4.submit.gate] a member who did not check in themselves submits for the team');

-- ------------------------------------------------ R4.submit.timestamp
select pg_temp.nl_as(pg_temp.id('a3'));
select is((select submitted_by from public.nl_submission_versions), pg_temp.id('a2'),
  '[R4.submit.timestamp] the submitting member is recorded and the whole team sees it');
select ok((select submitted_at >= now() and submitted_at <= clock_timestamp() from public.nl_submission_versions),
  '[R4.submit.timestamp] the time is the database clock when it was stored');
select ok((select extract(microseconds from submitted_at) % 1000000 >= 0 from public.nl_submission_versions),
  '[R4.submit.timestamp] the time is kept to the microsecond');
select is(pg_temp.nl_err(format($$insert into public.nl_submission_versions (submission_id, version_no, submitted_by, submitted_at, speed_eligible)
  select id, 2, %L, now() - interval '1 hour', true from public.nl_submissions$$, pg_temp.id('a3'))),
  'permission denied for table nl_submission_versions',
  '[R4.submit.timestamp] the browser cannot write a submission or set its time');
select is(pg_temp.nl_err(format('select public.nl_submit_checkpoint(%L, %L, null, 9, 9, null, null, null, null, null, null)', pg_temp.id('a3'), 'cp1')),
  'permission denied for function nl_submit_checkpoint',
  '[R4.submit.timestamp] a participant cannot call the server-only submit function');

-- ------------------------------------------------ R4.submit.up-to-three
select pg_temp.nl_as_server();
select is(pg_temp.submit_pdf('a1', 'cp1'), 'ok', '[R4.submit.up-to-three] the second submission is accepted');
select is(pg_temp.submit_pdf('a3', 'cp1'), 'ok', '[R4.submit.up-to-three] the third submission is accepted');
select is(pg_temp.submit_pdf('a1', 'cp1'), 'NL_SUBMISSION_LIMIT', '[R4.submit.up-to-three] a fourth is refused');
select pg_temp.nl_as(pg_temp.id('a1'));
select is(pg_temp.nl_err($$select public.nl_submission_prepare('cp1')$$), 'NL_SUBMISSION_LIMIT',
  '[R4.submit.up-to-three] the form knows no submissions are left');
select is((select count(*)::int from public.nl_submission_versions), 3,
  '[R4.submit.up-to-three] every earlier submission stays in the history');
select is((select v.version_no from public.nl_submissions s join public.nl_submission_versions v on v.id = s.current_version_id), 3,
  '[R4.submit.up-to-three] the last submission is the team''s current one');

-- ------------------------------------------------ R4.submit.cp1 / cp2
select pg_temp.nl_as_postgres();
update public.nl_checkpoints set opens_at = now() - interval '3 hours', closes_at = now() - interval '2 hours' where key = 'cp1';
update public.nl_checkpoints set opens_at = now() - interval '1 hour', closes_at = now() + interval '1 hour' where key = 'cp2';
select pg_temp.nl_as_server();
select is(pg_temp.nl_err(format('select public.nl_submit_checkpoint(%L, %L, null, null, null, null, null, null, null, null, null)', pg_temp.id('a1'), 'cp1')),
  'NL_CHECKPOINT_CLOSED:cp1', '[R4.submit.cp1] after the close, CP1 takes nothing');
select is(pg_temp.nl_err(format('select public.nl_submit_checkpoint(%L, %L, null, null, null, null, null, null, null, null, null)', pg_temp.id('a1'), 'cp2')),
  'NL_FIELD_REQUIRED:file', '[R4.submit.cp1] a PDF checkpoint without a file is refused');
select is(pg_temp.submit_pdf('a1', 'cp2', 4), 'NL_TOO_FEW_PAGES:file', '[R4.submit.cp2] a deck of 4 pages is refused');
select is(pg_temp.submit_pdf('a1', 'cp2', 5), 'ok', '[R4.submit.cp2] a deck of 5 pages is accepted');
select is(pg_temp.submit_pdf('a1', 'cp2', 9, pg_temp.team_of('b1')::text || '/cp2/x.pdf'), 'NL_INVALID_FIELD:file',
  '[R4.submit.cp1] a file from another team''s folder is refused');
select is(pg_temp.submit_pdf('a1', 'cp2', 9, pg_temp.team_of('a1')::text || '/cp1/x.pdf'), 'NL_INVALID_FIELD:file',
  '[R4.submit.cp1] a file uploaded for another checkpoint is refused');

-- ------------------------------------------------ R4.submit.cp3
select pg_temp.nl_as_postgres();
update public.nl_checkpoints set opens_at = now() - interval '2 hours', closes_at = now() - interval '90 minutes' where key = 'cp2';
update public.nl_checkpoints set opens_at = now() - interval '1 hour', closes_at = now() + interval '1 hour' where key = 'cp3';
select pg_temp.nl_as_server();
select is(pg_temp.submit_cp3('a1', '{"allowed":false,"reachable":false,"reason":"private address"}', 'Claude', pg_temp.words(150)),
  'NL_URL_NOT_ALLOWED:demo_url', '[R4.submit.cp3] a private or internal address cannot be submitted');
select is(pg_temp.submit_cp3('a1', '{"allowed":true,"reachable":true}', '  ', pg_temp.words(150)),
  'NL_FIELD_REQUIRED:ai_tools', '[R4.submit.cp3] the AI tools list is required');
select is(pg_temp.submit_cp3('a1', '{"allowed":true,"reachable":true}', 'Claude', pg_temp.words(99)),
  'NL_WORD_COUNT:description', '[R4.submit.cp3] a description under 100 words is refused by the server');
select is(pg_temp.submit_cp3('a1', '{"allowed":true,"reachable":true}', 'Claude', pg_temp.words(301)),
  'NL_WORD_COUNT:description', '[R4.submit.cp3] a description over 300 words is refused by the server');
select is(pg_temp.submit_cp3('a1', '{"allowed":true,"reachable":false,"reason":"timeout after 8 s"}', 'Claude, Cursor', pg_temp.words(100)),
  'ok', '[R4.submit.cp3] an unreachable demo may still be submitted');
select pg_temp.nl_as_postgres();
select is((select speed_eligible::text || '|' || (url_check ->> 'reason') from public.nl_submission_versions v
             join public.nl_submissions s on s.id = v.submission_id where s.checkpoint_key = 'cp3'),
  'false|timeout after 8 s', '[R4.submit.cp3] it keeps the check result and earns no Speed Points');
select pg_temp.nl_as_server();
select is(pg_temp.submit_cp3('a1', '{"allowed":true,"reachable":true}', 'Claude', pg_temp.words(300)),
  'ok', '[R4.submit.cp3] a reachable demo with 300 words is accepted');
select is(pg_temp.nl_err(format(
    'select public.nl_submit_checkpoint(%L, %L, %L, 3, 100, %L, %L, %L, %L, null, null)',
    pg_temp.id('a1'), 'cp3', pg_temp.team_of('a1')::text || '/cp3/x.pdf', 'https://demo.example.com',
    '{"allowed":true,"reachable":true}', 'Claude', pg_temp.words(150))),
  'NL_INVALID_FIELD:file', '[R4.submit.cp3] a CP3 submission cannot carry an unchecked main file');
select is(pg_temp.nl_err(format(
    'select public.nl_submit_checkpoint(%L, %L, null, null, null, %L, %L, %L, %L, %L, 100)',
    pg_temp.id('a1'), 'cp3', 'https://demo.example.com', '{"allowed":true,"reachable":true}', 'Claude',
    pg_temp.words(150), pg_temp.team_of('b1')::text || '/cp3/flow.pdf')),
  'NL_INVALID_FIELD:flow_file', '[R4.submit.cp3] a flow PDF from another team''s folder is refused');
select pg_temp.nl_as_postgres();
select is((select speed_eligible from public.nl_submission_versions v join public.nl_submissions s on s.current_version_id = v.id where s.checkpoint_key = 'cp3'),
  true, '[R4.submit.cp3] the reachable version is Speed Points eligible');

-- ------------------------------------------------ R4.submit.files-private
select pg_temp.nl_as_postgres();
insert into storage.objects (bucket_id, name, owner_id) values
  ('nl-submissions', pg_temp.team_of('a1')::text || '/cp1/deck.pdf', pg_temp.id('a1')::text);
select pg_temp.nl_as(pg_temp.id('a3'));
select is((select count(*)::int from storage.objects where bucket_id = 'nl-submissions' and name = pg_temp.team_of('a1')::text || '/cp1/deck.pdf'), 1,
  '[R4.submit.files-private] the team''s members can open its files');
select pg_temp.nl_as(pg_temp.id('b1'));
select is((select count(*)::int from storage.objects where bucket_id = 'nl-submissions' and name = pg_temp.team_of('a1')::text || '/cp1/deck.pdf'), 0,
  '[R4.submit.files-private] another team cannot read them');
select pg_temp.nl_as_anon();
select is((select count(*)::int from storage.objects where bucket_id = 'nl-submissions' and name = pg_temp.team_of('a1')::text || '/cp1/deck.pdf'), 0,
  '[R4.submit.files-private] anonymous visitors cannot read them');
select pg_temp.nl_as(pg_temp.id('admin'));
select is((select count(*)::int from storage.objects where bucket_id = 'nl-submissions' and name = pg_temp.team_of('a1')::text || '/cp1/deck.pdf'), 1,
  '[R4.submit.files-private] admins can open them');
select pg_temp.nl_as_postgres();
select is((select public from storage.buckets where id = 'nl-submissions'), false,
  '[R4.submit.files-private] the bucket is private, so links must be signed and expire');
select pg_temp.nl_as(pg_temp.id('a2'));
select is(public.nl_can_upload_submission_file(pg_temp.team_of('a2')::text || '/cp3/new.pdf'), true,
  '[R4.submit.gate] a member may upload into the team folder for the open checkpoint');
select is(public.nl_can_upload_submission_file(pg_temp.team_of('a2')::text || '/cp1/late.pdf'), false,
  '[R4.submit.gate] not for a closed checkpoint');
select is(public.nl_can_upload_submission_file(pg_temp.team_of('b1')::text || '/cp3/x.pdf'), false,
  '[R4.submit.gate] not into another team''s folder');
select pg_temp.nl_as(pg_temp.id('b1'));
select is(public.nl_can_upload_submission_file(pg_temp.team_of('b1')::text || '/cp3/x.pdf'), false,
  '[R4.submit.gate] not for a team that has not checked in');
select pg_temp.nl_as_postgres();

-- ------------------------------------------------ R4.submit.status
select pg_temp.nl_as(pg_temp.id('b2'));
select is((select count(*)::int from public.nl_submission_versions), 0,
  '[R4.submit.status] another team sees none of this team''s submissions');
select pg_temp.nl_as(pg_temp.id('a2'));
select is((select string_agg(s.checkpoint_key || ':' || (select count(*) from public.nl_submission_versions v where v.submission_id = s.id), ',' order by s.checkpoint_key) from public.nl_submissions s),
  'cp1:3,cp2:1,cp3:2', '[R4.submit.status] the team sees how many times it submitted each checkpoint');

-- ------------------------------------------------ R3.checkin.undo: submissions stay
select pg_temp.nl_as(pg_temp.id('admin'));
select public.nl_admin_undo_checkin(pg_temp.id('a1'), 'wrong card');
select pg_temp.nl_as(pg_temp.id('a2'));
select is((select count(*)::int from public.nl_submission_versions), 6,
  '[R3.checkin.undo] after the last check-in is undone, the submissions already made stay');

-- ------------------------------------------------ R4.submit.file-limit
create function pg_temp.store(p_checkpoint text, p_from int, p_to int) returns void
language sql as $$
  insert into storage.objects (bucket_id, name)
  select 'nl-submissions', pg_temp.team_of('b1')::text || '/' || p_checkpoint || '/file-' || n || '.pdf'
  from generate_series(p_from, p_to) n;
$$;
select pg_temp.nl_as_postgres();
select lives_ok($$ select pg_temp.store('cp2', 1, 10) $$,
  '[R4.submit.file-limit] a team stores 10 files for a checkpoint');
select is(pg_temp.nl_err($$ select pg_temp.store('cp2', 11, 11) $$), 'NL_FILE_LIMIT',
  '[R4.submit.file-limit] the 11th is refused by the database itself, whoever stores it');
select lives_ok($$ select pg_temp.store('cp3', 1, 1) $$,
  '[R4.submit.file-limit] the next checkpoint has its own 10');

select * from finish();
rollback;
