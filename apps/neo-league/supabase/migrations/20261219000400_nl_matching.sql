-- NEO League automatic matching (R2.match.*), run after registration closes
-- (D12): draft at match_draft_at → admin edits and publishes → each person
-- accepts with the commitment until match_accept_until_at → groups with 3+
-- acceptances become registered teams.

create type public.nl_match_run_status as enum ('draft', 'published', 'discarded');
create type public.nl_proposal_status as enum ('proposed', 'accepted', 'declined', 'expired');

create table public.nl_match_runs (
  id uuid primary key default gen_random_uuid(),
  status public.nl_match_run_status not null default 'draft',
  params jsonb not null default '{}',
  summary jsonb not null default '{}',
  created_by uuid,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  published_by uuid,
  finalized_at timestamptz
);

create unique index nl_match_runs_one_published
  on public.nl_match_runs ((true)) where status = 'published';

create table public.nl_match_proposals (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.nl_match_runs (id) on delete cascade,
  user_id uuid not null references public.nl_profiles (user_id) on delete cascade,
  group_no int not null check (group_no > 0),
  status public.nl_proposal_status not null default 'proposed',
  responded_at timestamptz,
  commitment_accepted_at timestamptz,
  unique (run_id, user_id)
);

-- ---------------------------------------------------------------- sizing

-- Team sizes for N people and F free slots (R2.match.new-teams-balanced).
create function public.nl_match_sizes(p_n int, p_f int)
returns int[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_t int := ceil(greatest(p_n, 0) / 4.0)::int;
  v_f int := greatest(p_f, 0);
  v_sizes int[] := '{}';
begin
  if p_n < 3 or v_f = 0 then
    return v_sizes;
  end if;
  if v_t > v_f then
    return array_fill(4, array[v_f]);
  end if;
  if p_n >= 3 * v_t then
    return array_fill(4, array[p_n - 3 * v_t]) || array_fill(3, array[v_t - (p_n - 3 * v_t)]);
  end if;
  -- Only N = 5 reaches here.
  return array[4];
end;
$$;

-- Assign people to groups: returns (user_id, group_no) for the placed people.
-- Input order is the priority order (earliest profile first).
create function public.nl_match_assign(p_tech uuid[], p_other uuid[], p_sizes int[])
returns table (user_id uuid, group_no int)
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_g int := coalesce(array_length(p_sizes, 1), 0);
  v_cap int := 0;
  v_need_t int;
  v_need_o int;
  v_tech_natural int := 0;
  v_tech_sel int;
  v_tech uuid[];
  v_other uuid[];
  v_count int[];
  v_tcount int[];
  v_ocount int[];
  v_best int;
  v_person uuid;
  v_is_tech boolean;
  v_i int;
  v_all uuid[];
begin
  if v_g = 0 then
    return;
  end if;
  select sum(s)::int into v_cap from unnest(p_sizes) s;
  v_need_t := least(v_g, coalesce(array_length(p_tech, 1), 0));
  v_need_o := least(v_g, coalesce(array_length(p_other, 1), 0));

  -- Who is placed: the earliest v_cap people, adjusted so that every team can
  -- get one Tech and one non-Tech member when the pool has enough of each.
  v_all := array(
    select x.u from (
      select u, ord, true as t from unnest(p_tech) with ordinality a(u, ord)
      union all
      select u, ord, false from unnest(p_other) with ordinality b(u, ord)
    ) x
    order by x.ord, x.t desc
  );
  select count(*) filter (where u = any (p_tech))::int into v_tech_natural
  from unnest(v_all[1:v_cap]) u;
  v_tech_sel := least(greatest(v_tech_natural, v_need_t), v_cap - v_need_o,
                      coalesce(array_length(p_tech, 1), 0));
  v_tech := coalesce(p_tech[1:v_tech_sel], '{}');
  v_other := coalesce(p_other[1:(v_cap - v_tech_sel)], '{}');

  v_count := array_fill(0, array[v_g]);
  v_tcount := array_fill(0, array[v_g]);
  v_ocount := array_fill(0, array[v_g]);

  -- Phase A: one Tech, then one non-Tech, per team while available.
  for v_i in 1..least(v_g, coalesce(array_length(v_tech, 1), 0)) loop
    user_id := v_tech[v_i]; group_no := v_i;
    v_count[v_i] := v_count[v_i] + 1; v_tcount[v_i] := 1;
    return next;
  end loop;
  for v_i in 1..least(v_g, coalesce(array_length(v_other, 1), 0)) loop
    user_id := v_other[v_i]; group_no := v_i;
    v_count[v_i] := v_count[v_i] + 1; v_ocount[v_i] := 1;
    return next;
  end loop;

  -- Phase B: the rest, Tech first, each into the team with the fewest of
  -- their group (ties: fewest members, then lowest number) that has room.
  for v_person, v_is_tech in
    select z.u, z.t from (
      select a.u, true as t, 1 as k, a.ord from unnest(v_tech[(v_g + 1):]) with ordinality a(u, ord)
      union all
      select b.u, false, 2, b.ord from unnest(v_other[(v_g + 1):]) with ordinality b(u, ord)
    ) z
    order by z.k, z.ord
  loop
    v_best := null;
    for v_i in 1..v_g loop
      continue when v_count[v_i] >= p_sizes[v_i];
      if v_best is null
         or (case when v_is_tech then v_tcount[v_i] < v_tcount[v_best] else v_ocount[v_i] < v_ocount[v_best] end)
         or ((case when v_is_tech then v_tcount[v_i] = v_tcount[v_best] else v_ocount[v_i] = v_ocount[v_best] end)
             and v_count[v_i] < v_count[v_best]) then
        v_best := v_i;
      end if;
    end loop;
    exit when v_best is null;
    user_id := v_person; group_no := v_best;
    v_count[v_best] := v_count[v_best] + 1;
    if v_is_tech then v_tcount[v_best] := v_tcount[v_best] + 1; else v_ocount[v_best] := v_ocount[v_best] + 1; end if;
    return next;
  end loop;
end;
$$;

-- ---------------------------------------------------------------- draft

create function public.nl_build_match_draft()
returns public.nl_match_runs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.nl_event_settings;
  v_run public.nl_match_runs;
  v_tech uuid[];
  v_other uuid[];
  v_n int;
  v_f int;
  v_sizes int[];
begin
  if auth.uid() is not null then
    perform public.nl_require_admin();
  end if;
  select * into v_settings from public.nl_event_settings where id = 1 for update;
  if v_settings.registration_closed_processed_at is null then
    perform public.nl_raise('NL_REGISTRATION_NOT_CLOSED');
  end if;
  if now() < v_settings.match_draft_at then
    perform public.nl_raise('NL_MATCHING_NOT_OPEN');
  end if;
  if exists (select 1 from public.nl_match_runs r where r.status = 'published') then
    perform public.nl_raise('NL_MATCHING_PUBLISHED');
  end if;
  update public.nl_match_runs set status = 'discarded' where status = 'draft';

  -- Pool: everyone with a profile and no team (R2.match.preview).
  select
    coalesce(array_agg(p.user_id order by p.created_at, p.user_id) filter (where p.background = 'tech'), '{}'),
    coalesce(array_agg(p.user_id order by p.created_at, p.user_id) filter (where p.background <> 'tech'), '{}'),
    count(*)::int
  into v_tech, v_other, v_n
  from public.nl_profiles p
  where not exists (select 1 from public.nl_team_members m where m.user_id = p.user_id)
    and not exists (select 1 from public.nl_staff s where s.user_id = p.user_id);

  v_f := greatest(v_settings.max_teams - public.nl_registered_count(), 0);
  v_sizes := public.nl_match_sizes(v_n, v_f);

  insert into public.nl_match_runs (status, params, created_by)
  values ('draft', jsonb_build_object('pool', v_n, 'free_slots', v_f, 'sizes', to_jsonb(v_sizes)), auth.uid())
  returning * into v_run;

  insert into public.nl_match_proposals (run_id, user_id, group_no)
  select v_run.id, a.user_id, a.group_no from public.nl_match_assign(v_tech, v_other, v_sizes) a;

  update public.nl_match_runs set summary = jsonb_build_object(
    'leftover', coalesce((
      select jsonb_agg(u) from unnest(v_tech || v_other) u
      where not exists (select 1 from public.nl_match_proposals x where x.run_id = v_run.id and x.user_id = u)
    ), '[]'::jsonb)
  )
  where id = v_run.id
  returning * into v_run;

  perform public.nl_audit('matching.draft', 'nl_match_runs', v_run.id::text, null, v_run.params, null);
  return v_run;
end;
$$;

-- Admin edits a draft: put a pool person in a group, or (null) take them out.
create function public.nl_admin_set_match_group(p_run_id uuid, p_user_id uuid, p_reason text, p_group_no int default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_before int;
begin
  perform 1 from public.nl_match_runs r where r.id = p_run_id and r.status = 'draft' for update;
  if not found then
    perform public.nl_raise('NL_MATCH_NOT_DRAFT');
  end if;
  if public.nl_team_id_of(p_user_id) is not null
     or not exists (select 1 from public.nl_profiles p where p.user_id = p_user_id) then
    perform public.nl_raise('NL_PERSON_NOT_AVAILABLE');
  end if;
  select x.group_no into v_before from public.nl_match_proposals x
  where x.run_id = p_run_id and x.user_id = p_user_id;
  if p_group_no is null then
    delete from public.nl_match_proposals where run_id = p_run_id and user_id = p_user_id;
  else
    if (select count(*) from public.nl_match_proposals x
        where x.run_id = p_run_id and x.group_no = p_group_no and x.user_id <> p_user_id) >= 4 then
      perform public.nl_raise('NL_TEAM_FULL');
    end if;
    insert into public.nl_match_proposals (run_id, user_id, group_no)
    values (p_run_id, p_user_id, p_group_no)
    on conflict (run_id, user_id) do update set group_no = excluded.group_no;
  end if;
  perform public.nl_audit('matching.edit', 'nl_match_runs', p_run_id::text,
    jsonb_build_object('user_id', p_user_id, 'group_no', v_before),
    jsonb_build_object('user_id', p_user_id, 'group_no', p_group_no), v_reason);
end;
$$;

create function public.nl_admin_discard_match_run(p_run_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
begin
  update public.nl_match_runs set status = 'discarded' where id = p_run_id and status = 'draft';
  if not found then
    perform public.nl_raise('NL_MATCH_NOT_DRAFT');
  end if;
  perform public.nl_audit('matching.discard', 'nl_match_runs', p_run_id::text, null, null, v_reason);
end;
$$;

create function public.nl_admin_publish_match_run(p_run_id uuid, p_reason text)
returns public.nl_match_runs
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_settings public.nl_event_settings;
  v_run public.nl_match_runs;
  v_groups int;
begin
  select * into v_settings from public.nl_event_settings where id = 1 for update;
  if now() > v_settings.match_accept_until_at then
    perform public.nl_raise('NL_MATCH_ACCEPT_CLOSED');
  end if;
  select * into v_run from public.nl_match_runs where id = p_run_id for update;
  if v_run.id is null or v_run.status <> 'draft' then
    perform public.nl_raise('NL_MATCH_NOT_DRAFT');
  end if;
  if exists (
    select 1 from public.nl_match_proposals x where x.run_id = p_run_id
    group by x.group_no having count(*) not between 3 and 4
  ) then
    perform public.nl_raise('NL_MATCH_INVALID', 'group_size');
  end if;
  select count(distinct x.group_no) into v_groups from public.nl_match_proposals x where x.run_id = p_run_id;
  if v_groups > greatest(v_settings.max_teams - public.nl_registered_count(), 0) then
    perform public.nl_raise('NL_MATCH_INVALID', 'free_slots');
  end if;
  update public.nl_match_runs set status = 'published', published_at = now(), published_by = v_admin
  where id = p_run_id
  returning * into v_run;
  perform public.nl_audit('matching.publish', 'nl_match_runs', p_run_id::text, null,
    jsonb_build_object('groups', v_groups), v_reason);
  return v_run;
end;
$$;

-- ---------------------------------------------------------------- participants

create function public.nl_match_run_published(p_run_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.nl_match_runs r where r.id = p_run_id and r.status = 'published');
$$;

create function public.nl_respond_match_proposal(p_proposal_id uuid, p_accept boolean, p_commitment boolean)
returns public.nl_match_proposals
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_row public.nl_match_proposals;
begin
  if now() > (select s.match_accept_until_at from public.nl_event_settings s where s.id = 1) then
    perform public.nl_raise('NL_MATCH_ACCEPT_CLOSED');
  end if;
  select * into v_row from public.nl_match_proposals x
  where x.id = p_proposal_id and x.user_id = v_uid
  for update;
  if v_row.id is null or not public.nl_match_run_published(v_row.run_id) then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if v_row.status <> 'proposed' then
    perform public.nl_raise('NL_ALREADY_RESPONDED');
  end if;
  if p_accept and coalesce(p_commitment, false) is false then
    perform public.nl_raise('NL_COMMITMENT_REQUIRED', 'commitment');
  end if;
  update public.nl_match_proposals set
    status = case when p_accept then 'accepted' else 'declined' end::public.nl_proposal_status,
    responded_at = clock_timestamp(),
    commitment_accepted_at = case when p_accept then clock_timestamp() end
  where id = v_row.id
  returning * into v_row;
  return v_row;
end;
$$;

-- The caller's proposal in the published run, with safe teammate data.
create function public.nl_my_match_proposal()
returns table (
  proposal_id uuid, status public.nl_proposal_status, group_no int,
  accept_until timestamptz, commitment_text text, teammates jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
begin
  return query
    select x.id, x.status, x.group_no, s.match_accept_until_at, s.commitment_text,
      (select coalesce(jsonb_agg(jsonb_build_object(
          'full_name', p.full_name, 'university', p.university, 'background', p.background,
          'status', y.status) order by p.full_name), '[]'::jsonb)
       from public.nl_match_proposals y
       join public.nl_profiles p on p.user_id = y.user_id
       where y.run_id = x.run_id and y.group_no = x.group_no and y.user_id <> v_uid)
    from public.nl_match_proposals x
    join public.nl_match_runs r on r.id = x.run_id and r.status = 'published'
    cross join public.nl_event_settings s
    where x.user_id = v_uid and s.id = 1;
end;
$$;

-- ---------------------------------------------------------------- finalize

create function public.nl_finalize_matching()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.nl_event_settings;
  v_run public.nl_match_runs;
  v_group record;
  v_team uuid;
  v_name text;
  v_person record;
  v_first boolean;
  v_created int := 0;
begin
  select * into v_settings from public.nl_event_settings where id = 1 for update;
  if now() <= v_settings.match_accept_until_at then
    return 'not_yet';
  end if;
  select * into v_run from public.nl_match_runs r where r.status = 'published' for update;
  if v_run.id is null or v_run.finalized_at is not null then
    return 'nothing_to_do';
  end if;
  update public.nl_match_proposals set status = 'expired'
  where run_id = v_run.id and status = 'proposed';

  for v_group in
    select x.group_no from public.nl_match_proposals x
    where x.run_id = v_run.id and x.status = 'accepted'
      and not exists (select 1 from public.nl_team_members m where m.user_id = x.user_id)
    group by x.group_no
    having count(*) >= v_settings.min_team_size
    order by x.group_no
  loop
    exit when public.nl_registered_count() >= v_settings.max_teams;
    v_name := 'Matched Team ' || v_group.group_no;
    if exists (select 1 from public.nl_teams t where t.name_key = public.nl_team_name_key(v_name)) then
      v_name := v_name || ' ' || substr(public.nl_new_invite_code(), 5);
    end if;
    insert into public.nl_teams (name, name_key, invite_code, is_matched)
    values (v_name, public.nl_team_name_key(v_name), public.nl_new_invite_code(), true)
    returning id into v_team;
    v_first := true;
    for v_person in
      select x.user_id from public.nl_match_proposals x
      where x.run_id = v_run.id and x.group_no = v_group.group_no and x.status = 'accepted'
        and not exists (select 1 from public.nl_team_members m where m.user_id = x.user_id)
      order by x.responded_at, x.user_id
      limit 4
    loop
      perform public.nl_add_member(v_team, v_person.user_id, 'matching',
        case when v_first then 'captain' else 'member' end::public.nl_member_role);
      v_first := false;
    end loop;
    update public.nl_teams set
      status = 'registered', registered_via = 'matching', registered_at = now(),
      committed_at = now(), open_to_members = false, updated_at = now()
    where id = v_team;
    v_created := v_created + 1;
  end loop;

  update public.nl_match_runs set finalized_at = now(),
    summary = summary || jsonb_build_object('teams_created', v_created)
  where id = v_run.id;
  perform public.nl_audit('matching.finalize', 'nl_match_runs', v_run.id::text, null,
    jsonb_build_object('teams_created', v_created), null);
  return 'done';
end;
$$;

-- Scheduler: build the draft once at match_draft_at, finalize after the window.
create function public.nl_matching_tick()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.nl_event_settings;
begin
  select * into v_settings from public.nl_event_settings where id = 1;
  if now() >= v_settings.match_draft_at
     and v_settings.registration_closed_processed_at is not null
     and not exists (select 1 from public.nl_match_runs) then
    perform public.nl_build_match_draft();
    return 'draft_built';
  end if;
  return public.nl_finalize_matching();
end;
$$;

-- ---------------------------------------------------------------- RLS

alter table public.nl_match_runs enable row level security;
alter table public.nl_match_proposals enable row level security;

create policy nl_match_runs_read on public.nl_match_runs
  for select to authenticated using (public.nl_is_admin());

create policy nl_match_proposals_read on public.nl_match_proposals
  for select to authenticated
  using ((user_id = auth.uid() and public.nl_match_run_published(run_id)) or public.nl_is_admin());

revoke insert, update, delete, truncate on public.nl_match_runs, public.nl_match_proposals
  from anon, authenticated;
grant select on public.nl_match_runs, public.nl_match_proposals to authenticated;

grant execute on function
  public.nl_build_match_draft(),
  public.nl_admin_set_match_group(uuid, uuid, text, int),
  public.nl_admin_discard_match_run(uuid, text),
  public.nl_admin_publish_match_run(uuid, text),
  public.nl_match_run_published(uuid),
  public.nl_respond_match_proposal(uuid, boolean, boolean),
  public.nl_my_match_proposal()
  to authenticated;

select cron.schedule('nl-matching-tick', '* * * * *', 'select public.nl_matching_tick()');
