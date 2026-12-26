-- NEO League matching: sizing, balancing, draft, publish, accept, finalize.
begin;
\ir _helpers.psql

select plan(47);

-- ------------------------------------------------ R2.match.new-teams-balanced: sizing table
select is(public.nl_match_sizes(6, 2), array[3, 3], '[R2.match.new-teams-balanced] 6 people, 2 slots → 3 + 3 (not 4 + 2)');
select is(public.nl_match_sizes(7, 5), array[4, 3], '[R2.match.new-teams-balanced] 7 people, 5 slots → 4 + 3');
select is(public.nl_match_sizes(9, 5), array[3, 3, 3], '[R2.match.new-teams-balanced] 9 people, 5 slots → 3 + 3 + 3 (not 4 + 4 + 1)');
select is(public.nl_match_sizes(12, 5), array[4, 4, 4], '[R2.match.new-teams-balanced] 12 people, 5 slots → 4 + 4 + 4');
select is(public.nl_match_sizes(14, 3), array[4, 4, 4], '[R2.match.respects-cap] 14 people, 3 slots → 4 + 4 + 4 and 2 stay in the pool');
select is(public.nl_match_sizes(5, 3), array[4], '[R2.match.new-teams-balanced] 5 people → one team of 4, 1 stays in the pool');
select is(public.nl_match_sizes(2, 3), '{}'::int[], '[R2.match.new-teams-balanced] 2 people → no team');
select is(public.nl_match_sizes(10, 0), '{}'::int[], '[R2.match.respects-cap] no free slot → no team');

-- Every N 0..60 and F 0..15: sizes are 3 or 4, at most F teams, nobody twice,
-- and the number of teams is the smallest possible with teams of 4.
select is_empty(
  $$
    select n, f from generate_series(0, 60) n, generate_series(0, 15) f,
      lateral (select public.nl_match_sizes(n, f) s) x
    where exists (select 1 from unnest(x.s) v where v not in (3, 4))
       or coalesce(array_length(x.s, 1), 0) > f
       or (select coalesce(sum(v), 0) from unnest(x.s) v) > n
       or (n >= 3 and f > 0 and coalesce(array_length(x.s, 1), 0)
           <> least(f, case when n = 5 then 1 else ceil(n / 4.0)::int end))
       or (n - (select coalesce(sum(v), 0) from unnest(x.s) v) > 2 and coalesce(array_length(x.s, 1), 0) < f)
  $$,
  '[R2.match.new-teams-balanced] for every pool size and free-slot count the sizing rules hold'
);

-- ------------------------------------------------ R2.match.new-teams-balanced: balancing
create temp table pool as
select gen_random_uuid() as u, g, i from (values ('t', 4), ('o', 8)) v(g, c), generate_series(1, v.c) i;
select is_empty(
  $$
    select a.group_no from public.nl_match_assign(
      (select array_agg(u order by i) from pool where g = 't'),
      (select array_agg(u order by i) from pool where g = 'o'),
      public.nl_match_sizes(12, 5)) a
    join pool p on p.u = a.user_id
    group by a.group_no
    having count(*) filter (where p.g = 't') = 0 or count(*) filter (where p.g = 'o') = 0
  $$,
  '[R2.match.new-teams-balanced] with enough of each, every team has a Tech and a non-Tech member'
);
-- 10 Tech and 2 others with 3 teams: the others are kept for teams even if they signed up late.
create temp table pool2 as
select gen_random_uuid() as u, g, i from (values ('t', 10), ('o', 2)) v(g, c), generate_series(1, v.c) i;
select is(
  (select count(distinct a.group_no) filter (where p.g = 'o')::int || '/' || count(*)::int
   from public.nl_match_assign(
     (select array_agg(u order by i) from pool2 where g = 't'),
     (select array_agg(u order by i) from pool2 where g = 'o'),
     array[4, 4]) a
   join pool2 p on p.u = a.user_id),
  '2/8',
  '[R2.match.new-teams-balanced] when slots are short, non-Tech people are still placed so each team gets one'
);
select is(
  (select count(*)::int from public.nl_match_assign(array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()], '{}', array[3])),
  3,
  '[R2.match.new-teams-balanced] an all-Tech pool still fills the team'
);

-- ------------------------------------------------ full flow
select pg_temp.nl_clean();
select pg_temp.nl_windows_open();
create temp table ids (name text primary key, id uuid);
grant select on ids to authenticated;
insert into ids values ('admin', pg_temp.nl_admin('admin@gmail.com'));
insert into ids select n, pg_temp.nl_participant(n || '@gmail.com', b::public.nl_background)
from (values ('p1','tech'), ('p2','business'), ('p3','tech'), ('p4','design'), ('p5','other'),
             ('p6','tech'), ('p7','business'), ('r1','tech'), ('r2','tech'), ('r3','tech')) v(n, b);
create or replace function pg_temp.id(p text) returns uuid language sql as $$ select id from ids where name = p $$;
select pg_temp.nl_register(pg_temp.nl_team('Registered', pg_temp.id('r1'), pg_temp.id('r2'), pg_temp.id('r3')));
update public.nl_event_settings set max_teams = 3 where id = 1;

-- R2.match.preview
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err($$select public.nl_build_match_draft()$$), 'NL_REGISTRATION_NOT_CLOSED',
  '[R2.match.preview] matching waits for the closing job');
select pg_temp.nl_as_postgres();
update public.nl_event_settings set registration_closes_at = now() - interval '2 hours',
  match_draft_at = now() - interval '1 hour' where id = 1;
select public.nl_close_registration();
select is(public.nl_matching_tick(), 'draft_built', '[R2.match.preview] the scheduler builds the draft at 5 Apr 00:00');
select is(public.nl_matching_tick(), 'not_yet', '[R2.match.preview] the scheduler does not build a second draft');
select is(
  (select params::text from public.nl_match_runs where status = 'draft'),
  '{"pool": 7, "sizes": [4, 3], "free_slots": 2}',
  '[R2.match.preview] the draft uses everyone with a profile and no team, and the free slots'
);
select is((select count(*)::int from public.nl_match_proposals x join public.nl_match_runs r on r.id = x.run_id where r.status = 'draft'), 7,
  '[R2.match.respects-cap] 7 people in 2 new teams (4 + 3), nobody placed twice');
select pg_temp.nl_as(pg_temp.id('p1'));
select is((select count(*)::int from public.nl_match_proposals), 0, '[R2.match.preview] participants cannot see the draft');
select is((select count(*)::int from public.nl_my_match_proposal()), 0, '[R2.match.preview] nor their own proposal before it is published');
select is(pg_temp.nl_err($$select public.nl_build_match_draft()$$), 'NL_NOT_ADMIN', '[R2.match.preview] participants cannot run matching');

select pg_temp.nl_as(pg_temp.id('admin'));
create temp table run as select id from public.nl_match_runs where status = 'draft';
grant select on run to authenticated;
-- Group 1 has 4 people (sizes [4, 3]); moving someone from group 2 into it would make 5.
select is(pg_temp.nl_err($$select public.nl_admin_set_match_group((select id from run), (select user_id from public.nl_match_proposals where run_id = (select id from run) and group_no = 2 limit 1), 'balance', 1)$$),
  'NL_TEAM_FULL', '[R2.match.preview] the admin cannot make a group of 5');
select is(pg_temp.nl_err(format($$select public.nl_admin_set_match_group((select id from run), %L, 'test', 9)$$, pg_temp.id('r1'))),
  'NL_PERSON_NOT_AVAILABLE', '[R2.match.preview] people already in a team cannot be placed');
select is(pg_temp.nl_err($$select public.nl_admin_publish_match_run((select id from run), '')$$), 'NL_REASON_REQUIRED:reason',
  '[R2.match.preview] publishing needs a reason');
select is(pg_temp.nl_err($$select public.nl_admin_set_match_group((select id from run), (select user_id from public.nl_match_proposals where run_id = (select id from run) and group_no = 2 limit 1), 'Asked to be left out', null)$$),
  'ok', '[R2.match.preview] the admin can take someone out of a group');
select is(pg_temp.nl_err($$select public.nl_admin_publish_match_run((select id from run), 'Publish')$$), 'NL_MATCH_INVALID:group_size',
  '[R2.match.new-teams-balanced] a group of 2 cannot be published');
select pg_temp.nl_as_postgres();
select is(pg_temp.nl_err($$select public.nl_build_match_draft()$$), 'ok', '[R2.match.preview] an admin (or the scheduler) can run it again');
select is((select count(*)::int from public.nl_match_runs where status = 'discarded'), 1, '[R2.match.preview] the old draft is discarded');
select pg_temp.nl_as(pg_temp.id('admin'));
select is(pg_temp.nl_err($$select public.nl_admin_publish_match_run((select id from public.nl_match_runs where status = 'draft'), 'Reviewed with the team')$$),
  'ok', '[R2.match.accept-window] the admin publishes the result');

-- ------------------------------------------------ R2.match.accept-window
-- Group of 4 (p1..): three accept → registered; group of 3: two accept → dropped.
select pg_temp.nl_as_postgres();
create temp table props as
select x.id, x.user_id, x.group_no, row_number() over (partition by x.group_no order by p.created_at) as k
from public.nl_match_proposals x join public.nl_profiles p on p.user_id = x.user_id
join public.nl_match_runs r on r.id = x.run_id and r.status = 'published';
grant select on props to authenticated;
create or replace function pg_temp.respond(p_group int, p_k int, p_accept boolean, p_commit boolean) returns text
language plpgsql as $$
declare v uuid; p uuid;
begin
  select user_id, id into v, p from props where group_no = p_group and k = p_k;
  perform pg_temp.nl_as(v);
  return pg_temp.nl_err(format('select public.nl_respond_match_proposal(%L, %L, %L)', p, p_accept, p_commit));
end $$;

select is(pg_temp.respond(1, 2, true, false), 'NL_COMMITMENT_REQUIRED:commitment',
  '[R2.match.accept-window] accepting requires ticking the commitment');
select is(pg_temp.respond(1, 2, true, true), 'ok', '[R2.match.accept-window] a matched participant accepts with the commitment');
select is((select jsonb_array_length(teammates) from public.nl_my_match_proposal()), 3,
  '[R2.match.accept-window] they see their proposed teammates');
select is((select teammates->0 ? 'email' or teammates->0 ? 'student_id' from public.nl_my_match_proposal()), false,
  '[R2.match.accept-window] teammates are shown without email or student ID');
select is(pg_temp.respond(1, 2, false, false), 'NL_ALREADY_RESPONDED', '[R2.match.accept-window] an answer is final');
select is(pg_temp.respond(1, 1, true, true), 'ok', '[R2.match.accept-window] a second member accepts');
select is(pg_temp.respond(1, 3, true, true), 'ok', '[R2.match.accept-window] a third member accepts');
select is(pg_temp.respond(1, 4, false, false), 'ok', '[R2.match.accept-window] the fourth declines');
select is(pg_temp.respond(2, 1, true, true), 'ok', '[R2.match.accept-window] group 2: one accepts');
select is(pg_temp.respond(2, 2, true, true), 'ok', '[R2.match.accept-window] group 2: a second accepts');
select pg_temp.nl_as_postgres();
select is(public.nl_finalize_matching(), 'not_yet', '[R2.match.accept-window] nothing is finalised before 7 Apr 23:59:59');
update public.nl_event_settings set match_accept_until_at = now() - interval '1 second' where id = 1;
select is(pg_temp.respond(2, 3, true, true), 'NL_MATCH_ACCEPT_CLOSED', '[R2.match.accept-window] accepting after the window is rejected');
select pg_temp.nl_as_postgres();
select is(public.nl_matching_tick(), 'done', '[R2.match.accept-window] the scheduler finalises after the window');
select is(
  (select string_agg(t.status || '/' || t.registered_via || '/' || public.nl_member_count(t.id), ',') from public.nl_teams t where t.is_matched),
  'registered/matching/3',
  '[R2.match.accept-window] the group with 3 acceptances becomes a registered team; the group with 2 does not'
);
select is(
  (select m.user_id from public.nl_team_members m join public.nl_teams t on t.id = m.team_id where t.is_matched and m.member_role = 'captain'),
  (select user_id from props where group_no = 1 and k = 2),
  '[R2.match.accept-window] the member who accepted first is captain'
);
select is((select count(*)::int from public.nl_team_members m join props p on p.user_id = m.user_id where p.group_no = 2), 0,
  '[R2.match.accept-window] nobody in a group under 3 acceptances is placed');
select is((select state from public.nl_registration_status()), 'closed',
  '[R2.match.accept-window] the unused slot stays free (only an admin reinstatement can use it)');
select is(public.nl_registered_count(), 2, '[R2.match.respects-cap] registered teams stay within the cap');
select is(public.nl_finalize_matching(), 'nothing_to_do', '[R2.match.accept-window] finalising twice changes nothing');

select * from finish();
rollback;
