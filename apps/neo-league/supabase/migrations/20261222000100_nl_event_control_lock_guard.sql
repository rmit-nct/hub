-- Phase 5 fixes for R8.control.final-lock and R8.control.adjust-window
-- (wording approved by the owner on 2026-12-22):
--   1. the Final Lock is refused while a checkpoint takes submissions again or
--      a ranked team has a submission without a score;
--   2. giving a checkpoint a new closing time that reopens it also reopens its
--      judging, because a resubmission clears the old score;
--   3. a change in progress and the Lock now wait for each other, so nothing
--      can land after the Lock;
--   4. every function that may change a team's status locks the settings row
--      before the team, like the closing job and reinstatement do, so two
--      admins working on the same team cannot deadlock.

CREATE OR REPLACE FUNCTION public.nl_refuse_when_locked()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Shared with other changes; only the Lock (FOR UPDATE) waits for it.
  perform 1 from public.nl_event_settings where id = 1 for share;
  if public.nl_is_final_locked() then
    perform public.nl_raise('NL_FINAL_LOCKED');
  end if;
  return coalesce(new, old);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.nl_refuse_status_when_locked()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Shared with other changes; only the Lock (FOR UPDATE) waits for it.
  perform 1 from public.nl_event_settings where id = 1 for share;
  if public.nl_is_final_locked()
     and (old.status::text in ('registered', 'no_show') or new.status::text in ('registered', 'no_show'))
     and not (old.status::text = 'registered' and new.status::text = 'no_show') then
    perform public.nl_raise('NL_FINAL_LOCKED');
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.nl_admin_final_lock()
 RETURNS nl_event_settings
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_admin uuid := public.nl_require_admin();
  v_row public.nl_event_settings;
  v_open text;
  v_unscored text;
begin
  select * into v_row from public.nl_event_settings where id = 1 for update;
  if v_row.final_locked_at is not null then
    perform public.nl_raise('NL_FINAL_LOCKED');
  end if;
  select string_agg(upper(c.key::text), ', ' order by c.key) into v_open
    from public.nl_checkpoints c
    where public.nl_checkpoint_accepts(c.opens_at, c.closes_at, clock_timestamp());
  if v_open is not null then
    perform public.nl_raise('NL_LOCK_CHECKPOINT_OPEN', v_open);
  end if;
  if exists (select 1 from public.nl_checkpoints where judging_closed_at is null) then
    perform public.nl_raise('NL_JUDGING_OPEN');
  end if;
  -- Ranked teams only: the view leaves out withdrawn and disqualified teams.
  select string_agg(upper(u.checkpoint_key::text) || ': ' || u.n, ', ' order by u.checkpoint_key) into v_unscored
    from (select r.checkpoint_key, count(*) as n from public.nl_v_checkpoint_results r
          where r.submitted and r.judge_score is null group by r.checkpoint_key) u;
  if v_unscored is not null then
    perform public.nl_raise('NL_LOCK_UNSCORED', v_unscored);
  end if;
  update public.nl_event_settings set final_locked_at = now()
    where id = 1 returning * into v_row;
  perform public.nl_audit('event.final_lock', 'nl_event_settings', '1', null,
    jsonb_build_object('final_locked_at', v_row.final_locked_at), null);
  perform public.nl_tick('board');
  perform public.nl_tick('admin');
  return v_row;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.nl_admin_adjust_checkpoint(p_key nl_checkpoint_key, p_op text, p_opens_at timestamp with time zone, p_closes_at timestamp with time zone, p_reason text)
 RETURNS nl_checkpoints
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_before public.nl_checkpoints;
  v_opens timestamptz;
  v_closes timestamptz;
  v_row public.nl_checkpoints;
  v_reopens boolean;
begin
  select * into v_before from public.nl_checkpoints where key = p_key for update;
  if v_before.key is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  v_opens := v_before.opens_at;
  v_closes := v_before.closes_at;
  -- Open now / Close now use the same clock as the submission gate.
  case p_op
    when 'open_now' then
      v_opens := clock_timestamp();
      v_closes := coalesce(p_closes_at, v_closes);
    when 'close_now' then
      if not public.nl_checkpoint_accepts(v_before.opens_at, v_before.closes_at, clock_timestamp()) then
        perform public.nl_raise('NL_CHECKPOINT_NOT_OPEN', p_key::text);
      end if;
      v_closes := clock_timestamp();
    when 'set_times' then
      v_opens := coalesce(p_opens_at, v_opens);
      v_closes := coalesce(p_closes_at, v_closes);
    else
      perform public.nl_raise('NL_INVALID_FIELD', 'op');
  end case;
  if v_closes <= v_opens then
    perform public.nl_raise('NL_INVALID_FIELD', 'closes_at');
  end if;
  v_reopens := v_before.judging_closed_at is not null and v_closes > clock_timestamp();
  begin
    update public.nl_checkpoints
      set opens_at = v_opens, closes_at = v_closes, updated_at = now(),
        judging_closed_at = case when v_reopens then null else judging_closed_at end
      where key = p_key
      returning * into v_row;
  exception when exclusion_violation then
    perform public.nl_raise('NL_CHECKPOINT_OVERLAP', p_key::text);
  end;
  perform public.nl_audit('checkpoint.' || p_op, 'nl_checkpoints', p_key::text,
    to_jsonb(v_before), to_jsonb(v_row), v_reason);
  if v_reopens then
    perform public.nl_audit('judging.reopen', 'nl_checkpoints', p_key::text,
      jsonb_build_object('judging_closed_at', v_before.judging_closed_at), null, v_reason);
  end if;
  return v_row;
end;
$function$
;


CREATE OR REPLACE FUNCTION public.nl_admin_disqualify_team(p_team_id uuid, p_reason text)
 RETURNS nl_teams
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_before public.nl_teams;
  v_team public.nl_teams;
begin
  -- Settings first, then the team: one lock order everywhere.
  perform 1 from public.nl_event_settings where id = 1 for share;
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
$function$;

CREATE OR REPLACE FUNCTION public.nl_admin_mark_no_show(p_team_id uuid, p_reason text)
 RETURNS nl_teams
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_team public.nl_teams;
begin
  -- Settings first, then the team: one lock order everywhere.
  perform 1 from public.nl_event_settings where id = 1 for share;
  select * into v_team from public.nl_teams where id = p_team_id for update;
  if v_team.id is null then
    perform public.nl_raise('NL_NOT_FOUND');
  end if;
  if now() <= (select checkin_closes_at from public.nl_event_settings where id = 1)
     or v_team.status <> 'registered'
     or exists (select 1 from public.nl_checkins c where c.team_id = p_team_id and c.undone_at is null)
     or exists (select 1 from public.nl_submissions s where s.team_id = p_team_id and s.current_version_id is not null) then
    perform public.nl_raise('NL_NOT_NO_SHOW');
  end if;
  update public.nl_teams set status = 'no_show', no_show_at = now(), no_show_by = v_admin,
    no_show_reason = v_reason, updated_at = now()
  where id = p_team_id returning * into v_team;
  perform public.nl_audit('team.no_show', 'nl_teams', p_team_id::text,
    jsonb_build_object('status', 'registered'), jsonb_build_object('status', 'no_show'), v_reason);
  return v_team;
end;
$function$;

CREATE OR REPLACE FUNCTION public.nl_admin_withdraw_team(p_team_id uuid, p_reason text)
 RETURNS nl_teams
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_team public.nl_teams;
begin
  -- Settings first, then the team: one lock order everywhere.
  perform 1 from public.nl_event_settings where id = 1 for share;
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
$function$;

CREATE OR REPLACE FUNCTION public.nl_withdraw_team(p_reason text)
 RETURNS nl_teams
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := public.nl_require_participant();
  v_team public.nl_teams;
begin
  -- Settings first, then the team: one lock order everywhere.
  perform 1 from public.nl_event_settings where id = 1 for share;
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
$function$;

CREATE OR REPLACE FUNCTION public.nl_admin_remove_member(p_team_id uuid, p_user_id uuid, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_role public.nl_member_role;
begin
  -- Settings first, then the team: one lock order everywhere.
  perform 1 from public.nl_event_settings where id = 1 for share;
  perform 1 from public.nl_teams where id = p_team_id for update;
  select m.member_role into v_role from public.nl_team_members m
  where m.team_id = p_team_id and m.user_id = p_user_id;
  if v_role is null then
    perform public.nl_raise('NL_NOT_A_MEMBER');
  end if;
  if v_role = 'captain' then
    perform public.nl_raise('NL_CANNOT_REMOVE_CAPTAIN');
  end if;
  delete from public.nl_team_members where team_id = p_team_id and user_id = p_user_id;
  if now() <= (select s.registration_closes_at from public.nl_event_settings s where s.id = 1) then
    perform public.nl_after_member_left(p_team_id);
  end if;
  perform public.nl_audit('team.member.remove', 'nl_teams', p_team_id::text,
    jsonb_build_object('user_id', p_user_id), null, v_reason);
end;
$function$;

CREATE OR REPLACE FUNCTION public.nl_admin_move_member(p_user_id uuid, p_to_team_id uuid, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_admin uuid := public.nl_require_admin();
  v_reason text := public.nl_require_reason(p_reason);
  v_from uuid := public.nl_team_id_of(p_user_id);
begin
  -- Settings first, then the team: one lock order everywhere.
  perform 1 from public.nl_event_settings where id = 1 for share;
  if v_from is null then
    perform public.nl_raise('NL_NOT_A_MEMBER');
  end if;
  if exists (select 1 from public.nl_team_members m
             where m.user_id = p_user_id and m.member_role = 'captain') then
    perform public.nl_raise('NL_CANNOT_REMOVE_CAPTAIN');
  end if;
  -- Lock both teams in id order to avoid deadlocks between two moves.
  perform 1 from public.nl_teams where id in (v_from, p_to_team_id) order by id for update;
  delete from public.nl_team_members where team_id = v_from and user_id = p_user_id;
  perform public.nl_add_member(p_to_team_id, p_user_id, 'admin');
  if now() <= (select s.registration_closes_at from public.nl_event_settings s where s.id = 1) then
    perform public.nl_after_member_left(v_from);
  end if;
  perform public.nl_audit('team.member.move', 'nl_team_members', p_user_id::text,
    jsonb_build_object('team_id', v_from), jsonb_build_object('team_id', p_to_team_id), v_reason);
end;
$function$;
