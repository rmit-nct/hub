-- Phase 5 fixes for R8.control.final-lock and R8.control.adjust-window
-- (wording approved by the owner on 2026-12-22):
--   1. the Final Lock is refused while a checkpoint takes submissions again or
--      a ranked team has a submission without a score;
--   2. giving a checkpoint a new closing time that reopens it also reopens its
--      judging, because a resubmission clears the old score;
--   3. a change in progress and the Lock now wait for each other, so nothing
--      can land after the Lock.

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

