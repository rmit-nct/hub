-- NEO League Hackathon Day control: checkpoint windows, admin adjustments,
-- closing judging, the rubric and the status banner.
begin;
\ir _helpers.psql

select plan(38);

select pg_temp.nl_clean();

create temp table ids (name text primary key, id uuid);
grant select on ids to authenticated;
insert into ids values ('admin', pg_temp.nl_admin('admin@gmail.com'));
insert into ids values ('p1', pg_temp.nl_participant('p1@gmail.com'));
create or replace function pg_temp.id(p text) returns uuid language sql as $$ select id from ids where name = p $$;
-- The gates other RPCs use internally (not callable by users), run as owner.
create or replace function pg_temp.accepts(p text) returns text language plpgsql security definer as $$
begin return pg_temp.nl_err(format('select public.nl_require_checkpoint_open(%L)', p)); end $$;
create or replace function pg_temp.judging(p text) returns text language plpgsql security definer as $$
begin return pg_temp.nl_err(format('select public.nl_require_judging_open(%L)', p)); end $$;

-- Defaults follow D14.
select is(
  (select string_agg(key || ' ' || to_char(opens_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI') || '-'
     || to_char(closes_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI'), ', ' order by key) from public.nl_checkpoints),
  'cp1 09:30-12:00, cp2 12:00-15:30, cp3 15:30-18:00',
  '[R4.control.windows] the default windows are CP1 09:30–12:00, CP2 12:00–15:30, CP3 15:30–18:00 (D14)');

-- Move the day so CP1 is open now, CP2 opens at CP1's close.
update public.nl_checkpoints set opens_at = now() - interval '1 hour', closes_at = now() + interval '1 hour' where key = 'cp1';
update public.nl_checkpoints set opens_at = now() + interval '1 hour', closes_at = now() + interval '2 hours' where key = 'cp2';
update public.nl_checkpoints set opens_at = now() + interval '2 hours', closes_at = now() + interval '3 hours' where key = 'cp3';

-- ------------------------------------------------ R4.control.windows
select is(pg_temp.accepts('cp1'), 'ok',
  '[R4.control.windows] the open checkpoint accepts submissions');
select is(pg_temp.accepts('cp2'), 'NL_CHECKPOINT_CLOSED:cp2',
  '[R4.control.windows] the next checkpoint does not accept submissions before it opens');
update public.nl_checkpoints set closes_at = now() where key = 'cp1';
select is(pg_temp.accepts('cp1'), 'NL_CHECKPOINT_CLOSED:cp1',
  '[R4.control.windows] a submission at the closing second is refused, whatever the browser clock shows');
select is(public.nl_checkpoint_accepts('2027-04-17 09:30+07', '2027-04-17 12:00+07', '2027-04-17 12:00:00+07'), false,
  '[R4.control.windows] exactly at the closing second (12:00:00.000000) a submission is late');
select is(public.nl_checkpoint_accepts('2027-04-17 09:30+07', '2027-04-17 12:00+07', '2027-04-17 11:59:59.999999+07'), true,
  '[R4.control.windows] one microsecond before the close it still counts');
update public.nl_checkpoints set opens_at = now() - interval '2 hours', closes_at = now() - interval '1 microsecond' where key = 'cp1';
update public.nl_checkpoints set opens_at = now() - interval '1 microsecond', closes_at = now() + interval '1 hour' where key = 'cp2';
select is(pg_temp.accepts('cp2'), 'ok',
  '[R4.control.windows] the next checkpoint opens at the same second the previous one stops');

-- ------------------------------------------------ R8.control.adjust-window
select pg_temp.nl_as(pg_temp.id('p1'));
select is(pg_temp.nl_err($$select public.nl_admin_adjust_checkpoint('cp2', 'close_now', null, null, 'test')$$), 'NL_NOT_ADMIN',
  '[R8.control.adjust-window] a participant cannot change a checkpoint');
select is(pg_temp.nl_err($$update public.nl_checkpoints set closes_at = now() where key = 'cp2'$$), 'permission denied for table nl_checkpoints',
  '[R8.control.adjust-window] nobody but the RPC writes the checkpoints table');
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err($$select public.nl_admin_adjust_checkpoint('cp2', 'close_now', null, null, '  ')$$), 'NL_REASON_REQUIRED:reason',
  '[R8.control.adjust-window] a change without a reason is rejected');
select is(pg_temp.nl_err($$select public.nl_admin_adjust_checkpoint('cp2', 'set_times', null, now() + interval '150 minutes', 'run late')$$), 'NL_CHECKPOINT_OVERLAP:cp2',
  '[R8.control.adjust-window] extending into the next checkpoint is rejected');
select is(pg_temp.nl_err($$select public.nl_admin_adjust_checkpoint('cp3', 'open_now', null, null, 'start early')$$), 'NL_CHECKPOINT_OVERLAP:cp3',
  '[R8.control.adjust-window] opening a checkpoint while another is open is rejected');
select is(pg_temp.nl_err($$select public.nl_admin_adjust_checkpoint('cp2', 'set_times', null, now() + interval '121 minutes', 'Wi-Fi outage')$$), 'NL_CHECKPOINT_OVERLAP:cp2',
  '[R8.control.adjust-window] even a one-minute overlap is rejected');
select is(pg_temp.nl_err($$select public.nl_admin_adjust_checkpoint('cp2', 'set_times', null, now() + interval '2 hours', 'Wi-Fi outage')$$), 'ok',
  '[R8.control.adjust-window] extending up to the next opening is accepted');
select is((select closes_at from public.nl_checkpoints where key = 'cp2'), now() + interval '2 hours',
  '[R8.control.adjust-window] the checkpoint follows the new closing time at once');
select is(pg_temp.nl_err($$select public.nl_admin_adjust_checkpoint('cp2', 'close_now', null, null, 'all teams done')$$), 'ok',
  '[R8.control.adjust-window] Close now is accepted');
select is(pg_temp.accepts('cp2'), 'NL_CHECKPOINT_CLOSED:cp2',
  '[R8.control.adjust-window] after Close now the checkpoint refuses submissions');
select is(pg_temp.nl_err($$select public.nl_admin_adjust_checkpoint('cp1', 'open_now', null, null, 'reopen')$$), 'NL_INVALID_FIELD:closes_at',
  '[R8.control.adjust-window] reopening a closed checkpoint needs a new closing time');
select is(pg_temp.nl_err($$select public.nl_admin_adjust_checkpoint('cp3', 'open_now', null, null, 'start early')$$), 'ok',
  '[R8.control.adjust-window] Open now is accepted once no other checkpoint is open');
select is(pg_temp.accepts('cp3'), 'ok',
  '[R8.control.adjust-window] after Open now the checkpoint accepts submissions');
select pg_temp.nl_as_postgres();
select is((select count(*)::int from public.nl_audit_log where action like 'checkpoint.%' and reason is not null), 3,
  '[R8.control.adjust-window] every change is in the audit log with its reason');

-- ------------------------------------------------ R8.control.close-judging
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err($$select public.nl_admin_close_judging('cp3')$$), 'NL_CHECKPOINT_STILL_OPEN:cp3',
  '[R8.control.close-judging] judging cannot be closed while the checkpoint still takes submissions');
select is(pg_temp.judging('cp3'), 'NL_CHECKPOINT_STILL_OPEN:cp3',
  '[R8.control.close-judging] judges cannot score a checkpoint that is still open (D21)');
select is(pg_temp.judging('cp2'), 'ok',
  '[R8.control.close-judging] judges can score a closed checkpoint until judging closes');
select pg_temp.nl_as(pg_temp.id('p1'));
select is(pg_temp.nl_err($$select public.nl_admin_close_judging('cp2')$$), 'NL_NOT_ADMIN',
  '[R8.control.close-judging] only admins close judging');
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err($$select public.nl_admin_close_judging('cp2')$$), 'ok',
  '[R8.control.close-judging] an admin closes judging for a closed checkpoint');
select is(pg_temp.judging('cp2'), 'NL_JUDGING_CLOSED:cp2',
  '[R8.control.close-judging] afterwards judges can no longer score or edit (NL_JUDGING_CLOSED)');
select is(pg_temp.nl_err($$select public.nl_admin_reopen_judging('cp2', '')$$), 'NL_REASON_REQUIRED:reason',
  '[R8.control.close-judging] reopening needs a reason');
select is(pg_temp.nl_err($$select public.nl_admin_reopen_judging('cp2', 'one score missing')$$), 'ok',
  '[R8.control.close-judging] the admin can reopen judging with a reason');
select pg_temp.nl_as_postgres();
select is((select string_agg(action || '=' || coalesce(reason, '-'), ',' order by id) from public.nl_audit_log where action like 'judging.%'),
  'judging.close=-,judging.reopen=one score missing',
  '[R8.control.close-judging] closing and reopening are both audited');

-- ------------------------------------------------ R5.control.rubric-config
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err($$select public.nl_admin_update_rubric('cp1', '[{"label":"Insight","max_points":10},{"label":"Users","max_points":10}]', 'program team')$$),
  'NL_RUBRIC_TOTAL:25',
  '[R5.control.rubric-config] sub-criteria that do not add up to the checkpoint maximum are rejected');
select is(pg_temp.nl_err($$select public.nl_admin_update_rubric('cp1', '[{"label":"Insight","max_points":10},{"label":"Target users","max_points":8},{"label":"Why it matters","max_points":7}]', 'program team')$$),
  'ok',
  '[R5.control.rubric-config] an admin renames a sub-criterion without a migration');
select is((select string_agg(label || ' ' || max_points, ', ' order by position) from public.nl_rubric_criteria where checkpoint_key = 'cp1'),
  'Insight 10, Target users 8, Why it matters 7',
  '[R5.control.rubric-config] the judge form reads the new rubric');
select pg_temp.nl_as(pg_temp.id('p1'));
select is(pg_temp.nl_err($$select public.nl_admin_update_rubric('cp1', '[{"label":"All","max_points":25}]', 'mine')$$), 'NL_NOT_ADMIN',
  '[R5.control.rubric-config] only admins change the rubric');

-- ------------------------------------------------ R4.control.status-banner
select pg_temp.nl_as_postgres();
update public.nl_event_settings set checkin_opens_at = now() - interval '5 hours', checkin_closes_at = now() + interval '5 hours' where id = 1;
select pg_temp.nl_as(pg_temp.id('p1'));
select is((select public.nl_event_status() #>> '{open,key}'), 'cp3',
  '[R4.control.status-banner] on Hackathon Day the banner names the open checkpoint');
select is((select (public.nl_event_status() #>> '{open,closes_at}')::timestamptz), (select closes_at from public.nl_checkpoints where key = 'cp3'),
  '[R4.control.status-banner] and counts down to its closing time from server time');
select pg_temp.nl_as_postgres();
update public.nl_checkpoints set opens_at = now() + interval '4 hours', closes_at = now() + interval '5 hours' where key = 'cp3';
select pg_temp.nl_as(pg_temp.id('p1'));
select is((select public.nl_event_status() #>> '{next,key}'), 'cp3',
  '[R4.control.status-banner] between checkpoints it shows the next opening time');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set checkin_opens_at = now() + interval '10 days', checkin_closes_at = now() + interval '11 days' where id = 1;
select pg_temp.nl_as(pg_temp.id('p1'));
select is((select (public.nl_event_status() ->> 'day_active')::boolean), false,
  '[R4.control.status-banner] before or after the day the banner shows nothing about checkpoints');

select * from finish();
rollback;
