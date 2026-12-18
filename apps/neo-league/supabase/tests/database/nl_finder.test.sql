-- NEO League Team Finder: cards, open teams, requests, invites, cleanup.
begin;
\ir _helpers.psql

select plan(37);

select pg_temp.nl_clean();
select pg_temp.nl_windows_open();

create temp table ids (name text primary key, id uuid);
grant select on ids to authenticated;
insert into ids select n, pg_temp.nl_participant(n || '@gmail.com', b::public.nl_background)
from (values ('solo1','tech'), ('solo2','business'), ('solo3','design'), ('cap','tech'), ('m1','business'), ('m2','other'), ('cap2','tech')) v(n, b);

create or replace function pg_temp.id(p text) returns uuid language sql as $$ select id from ids where name = p $$;
create or replace function pg_temp.team_of(p text) returns uuid language sql security definer as $$
  select team_id from public.nl_team_members where user_id = pg_temp.id(p) $$;

select pg_temp.nl_team('Open Team', pg_temp.id('cap'), pg_temp.id('m1'));
select pg_temp.nl_team('Closed Team', pg_temp.id('cap2'));

-- ------------------------------------------------ R2.finder.window
update public.nl_event_settings set finder_opens_at = now() + interval '1 hour' where id = 1;
select pg_temp.nl_as(pg_temp.id('solo1'));
select is(pg_temp.nl_err($$select public.nl_save_finder_card('Hi', true)$$), 'NL_FINDER_CLOSED',
  '[R2.finder.window] publishing a card before 22 Feb is rejected');
select is(pg_temp.nl_err($$select * from public.nl_finder_list_teams()$$), 'NL_FINDER_CLOSED',
  '[R2.finder.window] listing teams before 22 Feb is rejected');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set finder_opens_at = now() - interval '2 days', finder_closes_at = now() - interval '1 second' where id = 1;
select pg_temp.nl_as(pg_temp.id('solo1'));
select is(pg_temp.nl_err($$select * from public.nl_finder_list_people()$$), 'NL_FINDER_CLOSED',
  '[R2.finder.window] listing people after 4 Apr is rejected');
select pg_temp.nl_as_postgres();
select pg_temp.nl_windows_open();

-- ------------------------------------------------ R2.finder.solo-card
select pg_temp.nl_as(pg_temp.id('solo1'));
select is(pg_temp.nl_err(format($$select public.nl_save_finder_card(%L, true)$$, repeat('x', 141))), 'NL_INVALID_FIELD:intro',
  '[R2.finder.solo-card] an intro over 140 characters is rejected');
select lives_ok($$select public.nl_save_finder_card('Backend dev, loves IoT', true)$$,
  '[R2.finder.solo-card] a solo publishes a card');
select pg_temp.nl_as(pg_temp.id('solo2'));
select lives_ok($$select public.nl_save_finder_card('Pitch and finance', true)$$, '[R2.finder.solo-card] a second solo publishes');
select is(
  (select string_agg(full_name || '/' || university || '/' || background || '/' || intro, ';') from public.nl_finder_list_people()),
  'Solo1/RMIT University/tech/Backend dev, loves IoT',
  '[R2.finder.solo-card] others see full name, university, background and intro'
);
select is(
  (select array_agg(a.attname order by a.attnum)::text
   from pg_proc p, unnest(p.proargnames) with ordinality a(attname, attnum)
   where p.proname = 'nl_finder_list_people'),
  '{user_id,full_name,university,background,intro}',
  '[R2.finder.solo-card] the list never returns email or student ID'
);
select pg_temp.nl_as(pg_temp.id('cap'));
select is(pg_temp.nl_err($$select public.nl_save_finder_card('I have a team', true)$$), 'NL_ALREADY_IN_TEAM',
  '[R2.finder.solo-card] only people without a team publish cards');

-- ------------------------------------------------ R2.finder.open-team
select is(pg_temp.nl_err(format($$select public.nl_set_team_openness(true, %L)$$, repeat('x', 201))), 'NL_INVALID_FIELD:looking_for',
  '[R2.finder.open-team] "looking for" over 200 characters is rejected');
select lives_ok($$select public.nl_set_team_openness(true, 'A designer')$$,
  '[R2.finder.open-team] the captain opens the team');
select pg_temp.nl_as(pg_temp.id('solo1'));
select is(
  (select name || '|' || member_count || '|' || backgrounds::text || '|' || looking_for from public.nl_finder_list_teams()),
  'Open Team|2|{tech,business}|A designer',
  '[R2.finder.open-team] the finder shows name, member count, backgrounds and "looking for"'
);
select is(
  (select array_agg(a.attname order by a.attnum)::text
   from pg_proc p, unnest(p.proargnames) with ordinality a(attname, attnum)
   where p.proname = 'nl_finder_list_teams'),
  '{team_id,name,member_count,backgrounds,looking_for}',
  '[R2.finder.open-team] the finder never returns the invite code or member names'
);

-- ------------------------------------------------ R2.finder.request-to-join / one-pending
select is(pg_temp.nl_err(format($$select public.nl_send_team_request(%L, null, 'Can I join?')$$, pg_temp.team_of('cap2'))),
  'NL_TEAM_NOT_OPEN', '[R2.finder.request-to-join] a team that is not open cannot be asked');
select lives_ok(format($$select public.nl_send_team_request(%L, null, 'Can I join?')$$, pg_temp.team_of('cap')),
  '[R2.finder.request-to-join] a solo asks to join an open team');
select is(pg_temp.nl_err(format($$select public.nl_send_team_request(%L, null, 'Again')$$, pg_temp.team_of('cap'))),
  'NL_REQUEST_EXISTS', '[R2.finder.one-pending] a second pending request is rejected');
select pg_temp.nl_as(pg_temp.id('cap'));
select is(pg_temp.nl_err(format($$select public.nl_send_team_request(null, %L, 'Join us')$$, pg_temp.id('solo1'))),
  'NL_REQUEST_EXISTS', '[R2.finder.one-pending] the other side cannot add a duplicate invite either');
select is((select count(*)::int from public.nl_my_team_requests() where full_name = 'Solo1' and direction = 'user_to_team'), 1,
  '[R2.finder.request-to-join] the captain sees the request');
select pg_temp.nl_as(pg_temp.id('m1'));
select is(pg_temp.nl_err(format($$select public.nl_respond_team_request(%L, true)$$, (select id from public.nl_my_team_requests() limit 1))),
  'NL_NOT_ALLOWED', '[R2.finder.request-to-join] only the captain can accept a request');

-- ------------------------------------------------ R2.finder.invite-solo
select pg_temp.nl_as(pg_temp.id('cap'));
select is(pg_temp.nl_err(format($$select public.nl_send_team_request(null, %L, null)$$, pg_temp.id('solo3'))),
  'NL_PERSON_NOT_AVAILABLE', '[R2.finder.invite-solo] only people with a published card can be invited');
select lives_ok(format($$select public.nl_send_team_request(null, %L, 'We need a business person')$$, pg_temp.id('solo2')),
  '[R2.finder.invite-solo] the captain invites a published solo');
select pg_temp.nl_as(pg_temp.id('solo2'));
select is((select team_name from public.nl_my_team_requests()), 'Open Team',
  '[R2.finder.invite-solo] the invited person sees the invite with the team name');
select is(pg_temp.nl_err(format($$select public.nl_cancel_team_request(%L)$$, (select id from public.nl_my_team_requests()))),
  'NL_REQUEST_NOT_PENDING', '[R2.finder.one-pending] the receiver cannot cancel someone else''s invite');
select pg_temp.nl_as_postgres();
select is((select status::text from public.nl_team_requests where user_id = pg_temp.id('solo2')), 'pending',
  '[R2.finder.one-pending] the invite is still pending');
select pg_temp.nl_as(pg_temp.id('solo2'));
select lives_ok(format($$select public.nl_respond_team_request(%L, true)$$, (select id from public.nl_my_team_requests())),
  '[R2.finder.invite-solo] the invited person accepts and joins');
select pg_temp.nl_as_postgres();
select is(pg_temp.team_of('solo2'), pg_temp.team_of('cap'), '[R2.finder.invite-solo] they are now in the team');

-- ------------------------------------------------ R2.finder.cleanup-on-join
select is((select is_published from public.nl_finder_cards where user_id = pg_temp.id('solo2')), false,
  '[R2.finder.cleanup-on-join] the joiner''s card is unpublished');
select pg_temp.nl_as(pg_temp.id('cap'));
select lives_ok(format($$select public.nl_respond_team_request(%L, true)$$,
  (select id from public.nl_my_team_requests() where full_name = 'Solo1')),
  '[R2.finder.request-to-join] the captain accepts the request; the solo joins');
select pg_temp.nl_as_postgres();
select is((select count(*)::int from public.nl_team_members where team_id = pg_temp.team_of('cap')), 4,
  '[R2.finder.request-to-join] the team now has 4 members');
select is((select open_to_members from public.nl_teams where id = pg_temp.team_of('cap')), false,
  '[R2.finder.cleanup-on-join] a team that reaches 4 is no longer open');
select pg_temp.nl_as(pg_temp.id('solo3'));
select lives_ok($$select public.nl_save_finder_card('Designer', true)$$, '[R2.finder.cleanup-on-join] (another solo publishes)');
select pg_temp.nl_as(pg_temp.id('cap2'));
select lives_ok($$select public.nl_set_team_openness(true, 'Anyone')$$, '[R2.finder.cleanup-on-join] (another team opens)');
select lives_ok(format($$select public.nl_send_team_request(null, %L, null)$$, pg_temp.id('solo3')),
  '[R2.finder.cleanup-on-join] (that team invites the solo)');
select lives_ok($$select public.nl_cancel_team_request((select id from public.nl_my_team_requests()))$$,
  '[R2.finder.one-pending] the sender cancels their own pending invite');
select lives_ok(format($$select public.nl_send_team_request(null, %L, null)$$, pg_temp.id('solo3')),
  '[R2.finder.one-pending] after cancelling, a new invite can be sent');
select pg_temp.nl_as_postgres();
select pg_temp.nl_team('Third Team', pg_temp.id('solo3'));
select is((select count(*)::int from public.nl_team_requests where user_id = pg_temp.id('solo3') and status = 'pending'), 0,
  '[R2.finder.cleanup-on-join] joining any team cancels the person''s other pending invites');
select pg_temp.nl_as(pg_temp.id('cap'));
select is(pg_temp.nl_err($$select public.nl_set_team_openness(true, 'More')$$), 'NL_TEAM_FULL',
  '[R2.finder.open-team] a full team cannot be opened');

select * from finish();
rollback;
