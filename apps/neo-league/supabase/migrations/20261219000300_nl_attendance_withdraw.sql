-- NEO League withdrawal and reinstatement (R3.withdraw.*, R3.reinstate.admin).
-- Members leaving a withdrawn team is handled by nl_leave_team (teams).

create function public.nl_withdraw_team(p_reason text)
returns public.nl_teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.nl_require_participant();
  v_team public.nl_teams;
begin
  if now() > (select s.withdraw_deadline_at from public.nl_event_settings s where s.id = 1) then
    perform public.nl_raise('NL_WITHDRAW_CLOSED');
  end if;
  v_team := public.nl_lock_own_team_as_captain();
  if v_team.status <> 'registered' then
    perform public.nl_raise('NL_TEAM_NOT_REGISTERED');
  end if;
  update public.nl_teams set
    status = 'withdrawn', withdrawn_at = now(), withdrawn_by = v_uid,
    withdraw_reason = nullif(btrim(coalesce(p_reason, '')), ''),
    open_to_members = false, updated_at = now()
  where id = v_team.id
  returning * into v_team;
  update public.nl_team_requests set status = 'cancelled', responded_at = now()
    where team_id = v_team.id and status = 'pending';
  perform public.nl_audit('team.withdraw', 'nl_teams', v_team.id::text,
    jsonb_build_object('status', 'registered'), jsonb_build_object('status', 'withdrawn'), v_team.withdraw_reason);
  return v_team;
end;
$$;

-- Admin withdraws (for example when the captain cannot be reached).
create function public.nl_admin_withdraw_team(p_team_id uuid, p_reason text)
returns public.nl_teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_team public.nl_teams;
begin
  select * into v_team from public.nl_teams where id = p_team_id for update;
  if v_team.id is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if v_team.status <> 'registered' then
    perform public.nl_raise('NL_TEAM_NOT_REGISTERED');
  end if;
  update public.nl_teams set
    status = 'withdrawn', withdrawn_at = now(), withdrawn_by = v_admin,
    withdraw_reason = v_reason, open_to_members = false, updated_at = now()
  where id = v_team.id
  returning * into v_team;
  update public.nl_team_requests set status = 'cancelled', responded_at = now()
    where team_id = v_team.id and status = 'pending';
  perform public.nl_audit('team.withdraw', 'nl_teams', v_team.id::text,
    jsonb_build_object('status', 'registered'), jsonb_build_object('status', 'withdrawn'), v_reason);
  return v_team;
end;
$$;

create function public.nl_admin_reinstate_team(p_team_id uuid, p_reason text)
returns public.nl_teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_settings public.nl_event_settings;
  v_team public.nl_teams;
  v_count int;
begin
  select * into v_settings from public.nl_event_settings where id = 1 for update;
  if now() > v_settings.reinstate_until_at then
    perform public.nl_raise('NL_REINSTATE_CLOSED');
  end if;
  select * into v_team from public.nl_teams where id = p_team_id for update;
  if v_team.id is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if v_team.status <> 'withdrawn' then
    perform public.nl_raise('NL_TEAM_NOT_WITHDRAWN');
  end if;
  v_count := public.nl_member_count(v_team.id);
  if v_count < v_settings.min_team_size or v_count > v_settings.max_team_size then
    perform public.nl_raise('NL_TEAM_TOO_SMALL');
  end if;
  if public.nl_registered_count() >= v_settings.max_teams then
    perform public.nl_raise('NL_REGISTRATION_FULL');
  end if;
  update public.nl_teams set
    status = 'registered', registered_at = now(),
    withdrawn_at = null, withdrawn_by = null, withdraw_reason = null, updated_at = now()
  where id = v_team.id
  returning * into v_team;
  perform public.nl_audit('team.reinstate', 'nl_teams', v_team.id::text,
    jsonb_build_object('status', 'withdrawn'), jsonb_build_object('status', 'registered'), v_reason);
  return v_team;
end;
$$;

create function public.nl_admin_disqualify_team(p_team_id uuid, p_reason text)
returns public.nl_teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_before public.nl_teams;
  v_team public.nl_teams;
begin
  select * into v_before from public.nl_teams where id = p_team_id for update;
  if v_before.id is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  update public.nl_teams set status = 'disqualified', open_to_members = false, updated_at = now()
  where id = p_team_id
  returning * into v_team;
  perform public.nl_audit('team.disqualify', 'nl_teams', p_team_id::text,
    jsonb_build_object('status', v_before.status), jsonb_build_object('status', 'disqualified'), v_reason);
  return v_team;
end;
$$;

grant execute on function
  public.nl_withdraw_team(text),
  public.nl_admin_withdraw_team(uuid, text),
  public.nl_admin_reinstate_team(uuid, text),
  public.nl_admin_disqualify_team(uuid, text)
  to authenticated;
